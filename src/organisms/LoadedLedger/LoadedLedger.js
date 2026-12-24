import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getAgent } from "../../utils/hub";
import {
  WINDOWS,
  PRESENT,
  ABSENT,
  UNREADABLE,
  CLIFF_MARKED,
  CLIFF_NONE_SINCE,
  CLIFF_UNTRACKED,
  CLIFF_UNKNOWN,
  COST_PRESENT,
  COST_FILED,
  cliffState,
  cliffCostState,
  cliffCut,
  enteredAt,
  lastWriteAt,
  rowKey,
  touchedStream,
  fmtFor,
  fmtStamp,
  fmtTokens,
  recordState,
  fields,
} from "./ledger";
import "./styles.scss";

// THE LOADED LEDGER — RFC-097 slices 2 and 3, built as a ledger because a ledger is a thing you
// READ.
//
// His complaint is the shape of this surface: *"I'm supposed to be able to see running context and
// just context."* So the page is two columns under one word, and the columns are not two kinds of
// thing — they are ONE context with OPPOSITE FAILURE MODES, which is the only reason putting them
// together is worth doing:
//
//   STANDING (held)  — billed every turn, present in the composed loop context for as long as its
//                      run is open, and it SURVIVES a compaction. It costs attention.
//   MORTAL (touched) — dialed or absorbed, decaying in a conversation, DELETED when that
//                      conversation compacts. It costs almost nothing and it dies.
//
// THREE DECISIONS THAT MAKE THIS VARIATION WHAT IT IS:
//
// 1. THE SKILLS ARE NOT A THIRD COLUMN. RFC-097's claim is that a skill's row "stands BESIDE its
//    concepts", and a third column beside the other two would answer "what kind of record is this"
//    instead of "what is loaded". So the mortal column is one stream ordered by when each row
//    ENTERED, with a concept and a skill interleaved and each wearing its kind. On the live store
//    that is the column that actually has rows in it.
//
// 2. EVERY ROW OPENS INTO THE DOOR'S OWN RECORD. Press a row and it prints the fields the answer
//    shipped, under the names the answer gave them, nulls included as "—". It is the strongest
//    available form of `c-no-score-before-data`: the expansion is generated FROM the record's keys,
//    so there is no key called `staleness` in the answer and therefore no row for one here, and no
//    future hand can add a derived mark to a row without inventing a field to hang it off.
//
// 3. THE THREE RECORDS ARE PART OF THE SURFACE, NOT ITS PLUMBING. On this machine tonight `held` is
//    empty with `absent: true` and the whole dial log holds about seven entries — so most of what
//    he sees on opening is nothing, and nothing has to EXPLAIN ITSELF or the surface is only honest
//    on a full day. An absent holds file says "a hold rides a worklist, so a machine with no
//    sourced run open never wrote this"; an UNREADABLE one says the group is unknown rather than
//    empty. Those are different facts and they are drawn differently on purpose.
//
// 4. THE CLIFF IS A RULE-OFF, WHICH IS WHAT A LEDGER DOES WHEN A PERIOD CLOSES. Slice 3 decorates
//    the rows slice 2 drew, and in this variation it is not a badge bolted onto each row — it is a
//    RULE DRAWN ACROSS THE MORTAL COLUMN at the moment the conversation holding those rows was
//    replaced by a summary of itself. Everything below the rule entered before it; the greyed ones
//    below are what the compaction COST, which is the claim's re-dial list rendered as position
//    rather than as a sort. The rule sits on the stream's OWN clock (the moment each row entered,
//    which is what the column is ordered by) and the grey comes off the door's `lost` field, never
//    off a comparison made here — so the two can legitimately disagree on a row, and where they do,
//    that row says why: a re-dial AFTER the compaction is the only way a touched row crosses it.
//
// WHAT IS DELIBERATELY NOT HERE: any derived staleness score — no traffic light, no fresh/stale
// word, no colour keyed to age, no bar whose length stands in for one. The row's colour is its
// GROUP, which is a fact about tenancy, not about age; a duration is formatted and never graded.
// The cliff is the one derived mark `d1` allows, and it is keyed to a COMPACTION MOMENT and not to
// age: two rows hours apart on the same side of the rule are drawn identically.
//
// IT WRITES NOTHING. `Agent.loadedRows` is the only call in this folder; there is no second door
// and no save path to misuse (`c-the-surfaces-never-write`).

// The records are written continuously while an agent works — a hold lands, a dial appends, a run's
// items move — so the ledger re-reads on a dial. That is what makes a hold or a drop appear and
// leave with no other write: nothing pushes, the reader simply asks again.
const POLL_MS = 5000;
// The ages tick between reads so a duration is a live fact rather than one frozen at fetch.
const TICK_MS = 1000;

const cx = (...xs) => xs.filter(Boolean).join(" ");

// ── one labelled raw fact ───────────────────────────────────────────────────────────────────────
// A FALSY VALUE IS NOT A MISSING ONE: the guard names the three things that mean "no such fact" and
// leaves `0` and `""`-after-formatting alone, because a count of zero is an answer this surface is
// asked to print rather than swallow.
function Fact({ name, children, title, mark }) {
  if (children === null || children === undefined || children === false) return null;
  return (
    <span className="ldgr-fact" data-fact={mark || undefined} title={title || undefined}>
      <b>{name}</b>
      <span>{children}</span>
    </span>
  );
}

// ── a record, and which of its three states it is in ───────────────────────────────────────────
const STATE_WORD = {
  [PRESENT]: "read",
  [ABSENT]: "readable · absent",
  [UNREADABLE]: "UNREADABLE",
};

function SourceLine({ label, src, where }) {
  const state = recordState(src);
  return (
    <div className={cx("ldgr-src", `ldgr-src--${state}`)} data-source={label} data-state={state}>
      <span className="ldgr-src__label">{label}</span>
      <span className="ldgr-src__state">{STATE_WORD[state]}</span>
      <code className="ldgr-src__file">{where || "—"}</code>
      {src && src.torn ? <span className="ldgr-src__torn">{src.torn} torn line{src.torn === 1 ? "" : "s"}</span> : null}
    </div>
  );
}

// WHY A GROUP IS EMPTY IS THE MOST IMPORTANT THING ON THE SURFACE ON A QUIET DAY, and the three
// answers are three different sentences. "Readable and absent" is the common case and is a real
// answer; "unreadable" is NOT an answer and must never read as one.
function Empty({ state, what, where, absentWhy }) {
  if (state === UNREADABLE)
    return (
      <div className="ldgr-empty ldgr-empty--unreadable" data-empty="unreadable">
        <b>The {what} record could not be read.</b>
        <p>
          This group is <b>unknown</b>, not empty — nothing was counted, so nothing missing from it means anything.
        </p>
        {where ? <code>{where}</code> : null}
      </div>
    );
  if (state === ABSENT)
    return (
      <div className="ldgr-empty ldgr-empty--absent" data-empty="absent">
        <b>Readable, and there is no {what} record at all.</b>
        <p>{absentWhy}</p>
        {where ? <code>{where}</code> : null}
      </div>
    );
  return (
    <div className="ldgr-empty ldgr-empty--present" data-empty="present">
      <b>The {what} record was read and holds nothing for this selection.</b>
      <p>The file is there and has lines in it; none of them are this agent's, or none are inside the entered-since window.</p>
      {where ? <code>{where}</code> : null}
    </div>
  );
}

// ── a loaded row ───────────────────────────────────────────────────────────────────────────────
// `below` says this row sits under the cliff's rule. It is NOT the same as `lost` and the pair is
// drawn as two marks for that reason: `lost` is the door's testimony about the row, `below` is the
// row's position in the stream's own ordering. A row that is below and not lost was re-dialed after
// the compaction, which is the one way a mortal row crosses a cliff.
function Row({ row, group, now, open, onToggle, below }) {
  const key = rowKey(row);
  const entered = enteredAt(row);
  const last = lastWriteAt(row);
  const age = entered ? Math.max(0, now - entered) : null;
  const sinceWrite = last ? Math.max(0, now - last) : null;
  const skill = row.kind === "skill";
  const name = skill ? row.name : row.address || `${row.scope}:${row.id}`;
  // A HELD ROW HAS NO `lost` FIELD AT ALL and this is where that shows: `row.lost === true` is the
  // only thing that greys, so an undefined one is never a false one. The asymmetry is the feature —
  // holding is HOW a dial survives a compaction — so the held column cannot grow a grey row here,
  // and the expanded record of a held row has no such key to print.
  const lost = row.lost === true;
  const rescued = below === true && row.lost === false;

  return (
    <li
      className={cx("ldgr-row", `ldgr-row--${group}`, open && "ldgr-row--open", lost && "ldgr-row--lost")}
      data-row={key}
      data-kind={row.kind}
      data-lost={row.lost === undefined ? undefined : String(row.lost)}
      data-below-cliff={below === true ? "true" : undefined}
    >
      <button
        type="button"
        className="ldgr-row__press"
        aria-expanded={open}
        onClick={() => onToggle(key)}
        title={open ? "close the record" : "open the record the door shipped"}
      >
        <span className="ldgr-row__head">
          <span className={cx("ldgr-chip", `ldgr-chip--${row.kind}`)}>{row.kind}</span>
          <span className="ldgr-row__name">{name}</span>
          {/* THE GREY IS SAID IN A WORD AS WELL AS IN A COLOUR, for the same reason `run open` is:
              a reader who cannot tell two greys apart must still be able to read the fact. The word
              is the door's own field name, so there is nothing here the record does not say. */}
          {lost ? (
            <span
              className="ldgr-row__lost"
              title={
                skill
                  ? "the run record survives — that is what makes a procedure resumable — but the skill's prose was in a conversation that no longer exists, so it greys on its open moment even while the run is open"
                  : "this row was dialed into a conversation that has since been replaced by a summary of itself"
              }
            >
              lost
            </span>
          ) : null}
          {rescued ? (
            <span className="ldgr-row__rescued" title="it entered before the compaction and was reached again after it — the one way a mortal row crosses the rule">
              re-dialed since
            </span>
          ) : null}
          {skill && row.open ? <span className="ldgr-row__open-run">run open</span> : null}
        </span>
        <span className="ldgr-row__facts">
          {/* ENTERED — the one fact every loaded row has, whatever it is. */}
          <Fact name={skill ? "opened" : group === "held" ? "held since" : "entered"} title={fmtStamp(entered) || undefined}>
            {age === null ? "—" : `${fmtFor(age)} ago`}
          </Fact>
          {/* The hold's own duration, as the door computes it — a hold is one continuous fact and
              has no second timestamp to date. */}
          {group === "held" ? <Fact name="held for">{fmtFor(age === null ? row.heldForMs : age) || "—"}</Fact> : null}
          {/* THE RE-TOUCH, which is the fact `d1` names third. A concept's `at` moves when it is
              dialed again; a skill's `updatedAt` moves when its run is written. */}
          {!skill && group !== "held" ? (
            <Fact name="dials" title={row.refreshed ? "a re-dial refreshed this row rather than adding one" : undefined}>
              {`${row.dials || 1}${row.refreshed ? " · refreshed" : " · first touch"}`}
            </Fact>
          ) : null}
          {!skill && group !== "held" && row.refreshed && sinceWrite !== null ? (
            <Fact name="last reached" title={fmtStamp(last) || undefined}>{`${fmtFor(sinceWrite)} ago`}</Fact>
          ) : null}
          {skill ? <Fact name="last written" title={fmtStamp(last) || undefined}>{sinceWrite === null ? "—" : `${fmtFor(sinceWrite)} ago`}</Fact> : null}
          {skill ? <Fact name="steps">{`${row.done}/${row.total}`}</Fact> : null}
          {!skill && Array.isArray(row.how) && row.how.length ? <Fact name="how">{row.how.filter(Boolean).join(" · ")}</Fact> : null}
          {group === "held" && row.run ? <Fact name="rides run">{row.run}</Fact> : null}
          {skill && row.run ? <Fact name="run">{row.run}</Fact> : null}
          <Fact name="by">{row.by || "—"}</Fact>
        </span>
      </button>
      {/* THE RECORD ITSELF — generated from the answer's keys, which is why no invented mark can
          appear here without a field to hang it off. */}
      {open ? (
        <dl className="ldgr-record">
          {fields(row).map((f) => (
            <div className="ldgr-record__pair" key={f.name} data-field={f.name}>
              <dt>{f.name}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </li>
  );
}

// ── THE RULE-OFF ITSELF, drawn in the stream where the compaction happened ─────────────────────
// A row of the ledger, not a decoration of one: it occupies a line in the list, because the whole
// point is that it has a POSITION among the rows rather than a relationship to each of them.
function CliffRule({ at, now, below }) {
  const ago = at ? Math.max(0, now - at) : null;
  return (
    <li className="ldgr-rule" data-rule="cliff">
      <span className="ldgr-rule__word">compaction</span>
      <span className="ldgr-rule__when" title={fmtStamp(at) || undefined}>
        {ago === null ? "—" : `${fmtFor(ago)} ago`}
      </span>
      <span className="ldgr-rule__bar" aria-hidden="true" />
      <span className="ldgr-rule__below">
        {below
          ? `${below} row${below === 1 ? "" : "s"} below entered before this line`
          : "nothing below — every row in this window entered after it"}
      </span>
    </li>
  );
}

// ── THE CLIFF'S OWN BAND ───────────────────────────────────────────────────────────────────────
// FOUR READINGS AND FOUR DIFFERENT PARAGRAPHS, for the same reason an empty group has three: the
// dangerous one here is UNKNOWN, because an unreadable ledger makes every row's `lost` read false
// and a surface that stays quiet about it has testified that nothing was lost. The other dangerous
// one is NONE-SINCE, which is "no mark in the retained window" and is NOT "never compacted" — the
// ledger keeps about a fortnight, so those two are the same silence unless the date is printed.
function Cliff({ state, cliff, counts, src, agent, now, openSkillLost, below }) {
  const srcState = recordState(src);
  const where = (src && src.dir) || null;
  const lost = counts.lost ?? 0;

  if (state === CLIFF_UNKNOWN)
    return (
      <div className="ldgr-cliff ldgr-cliff--unknown" data-cliff="unknown">
        <b>The compaction record could not be read.</b>
        <p>
          No row below is marked — and that is <b>unknown</b>, not <i>nothing was lost</i>. With no mark to compare a row
          against, every row&apos;s <code>lost</code> reads false, which is precisely the silence this band exists to break.
        </p>
        {where ? <code>{where}</code> : null}
      </div>
    );

  if (state === CLIFF_UNTRACKED)
    return (
      <div className="ldgr-cliff ldgr-cliff--none" data-cliff="untracked">
        <div className="ldgr-cliff__head">
          <span className="ldgr-cliff__word">the cliff</span>
          <span className="ldgr-cliff__when">no retained day to read</span>
        </div>
        <p className="ldgr-cliff__said">
          <b>No ledger day is retained at all</b>, so there is no window for a compaction to be missing from.{" "}
          {srcState === ABSENT
            ? "The call ledger has never been written on this machine — readable, and not there."
            : "The ledger directory is there and holds no day file."}{" "}
          This says <b>nothing</b> about whether this agent has ever compacted, and nothing below is grey because there was
          no mark to grey it with.
        </p>
        {where ? <code>{where}</code> : null}
      </div>
    );

  if (state === CLIFF_NONE_SINCE)
    return (
      <div className="ldgr-cliff ldgr-cliff--none" data-cliff="none-since">
        <div className="ldgr-cliff__head">
          <span className="ldgr-cliff__word">the cliff</span>
          <span className="ldgr-cliff__when">no compaction in the retained window</span>
        </div>
        <p className="ldgr-cliff__said">
          The ledger is readable, holds days, and carries <b>no mark</b> for {agent ? <b>{agent}</b> : "any agent"} since{" "}
          <code>{cliff.trackedSince}</code>. That is <b>not</b> &quot;never compacted&quot; — retention is about a fortnight
          and a swept day is gone, so a compaction older than that date left no row to read. Nothing below is grey, and
          nothing below is claimed to have come through anything.
        </p>
        <div className="ldgr-cliff__facts">
          <Fact name="marks in the window">{String(cliff.count ?? 0)}</Fact>
          <Fact name="tracked since" title="the oldest ledger day still on disk">
            {cliff.trackedSince}
          </Fact>
        </div>
      </div>
    );

  const ago = cliff.at ? Math.max(0, now - cliff.at) : null;
  const costState = cliffCostState(cliff);
  const cost = cliff.cost || {};
  return (
    <div className="ldgr-cliff ldgr-cliff--marked" data-cliff="marked">
      <div className="ldgr-cliff__head">
        <span className="ldgr-cliff__word">the cliff</span>
        <span className="ldgr-cliff__when" title={fmtStamp(cliff.at) || undefined}>
          {ago === null ? "—" : `${fmtFor(ago)} ago`}
        </span>
        <span className="ldgr-cliff__stamp">{fmtStamp(cliff.at) || "—"}</span>
      </div>
      <p className="ldgr-cliff__said">
        {lost ? (
          <>
            A session compacted, and <b>{lost}</b> mortal row{lost === 1 ? "" : "s"} grey{lost === 1 ? "s" : ""} from that
            moment — the conversation holding {lost === 1 ? "it" : "them"} was replaced by a summary of itself. The rule in
            the column below is drawn where it happened: the grey rows under it are <b>what the compaction cost</b>, and they
            are the re-dial list.
          </>
        ) : (
          <>
            A session compacted, and <b>nothing in this window is grey</b> — every row the column holds either entered after
            the mark or was reached again after it. The rule below is still drawn, because where the mark falls is a fact
            whether or not it caught anything.
          </>
        )}
      </p>
      <div className="ldgr-cliff__facts">
        <Fact name="session" title="which conversation compacted">
          {cliff.session || "—"}
        </Fact>
        <Fact name="whose mark">{cliff.agent || "—"}</Fact>
        <Fact name="marks in the window">{String(cliff.count ?? 0)}</Fact>
        <Fact name="tracked since" title="the oldest ledger day still on disk — the window a mark could have been found in">
          {cliff.trackedSince || "—"}
        </Fact>
        <Fact name="below the rule">{String(below)}</Fact>
      </div>
      {/* WHAT THE COMPACTION COST IN TOKENS — the fact this band used to have to file as an absence,
          and which the durable row has carried since autobot G-119. THREE NUMBERS, NOT ONE: `freed`
          is `preTokens − postTokens` and it is printed BESIDE both its inputs rather than in place of
          them, so a reader can redo the subtraction instead of taking it. And a GENUINE ZERO IS A
          NUMBER — a compaction that freed nothing is a real answer, so nothing below tests these
          fields for truthiness; whether the cost is there is decided by the OBJECT's presence, and
          each figure is missing only when the record has no such field.
          WHEN IT IS ABSENT THAT IS NOW A DIFFERENT ABSENCE: not "the record cannot carry this" but
          "this row does not", for one of two reasons the row cannot tell apart — and the door says
          so in its own words, which is printed rather than paraphrased. Our own sentence is left for
          the one case with nothing to print: a door that sends neither field. */}
      <p className="ldgr-cliff__cost" data-cliff-cost={costState === COST_PRESENT ? "present" : "absent"} data-cost-why={costState === COST_PRESENT ? undefined : costState}>
        <b>cost</b>
        {costState === COST_PRESENT ? (
          <>
            <span
              className="ldgr-cliff__sum"
              title="the loop's size on either side of the mark, with the difference beside them rather than instead of them — freed is preTokens − postTokens and the subtraction can be redone here"
            >
              <Fact name="before" mark="pre" title="preTokens — what the composed loop carried going into the compaction">
                {fmtTokens(cost.preTokens) || "—"}
              </Fact>
              <Fact name="after" mark="post" title="postTokens — what the summary that replaced it carries">
                {fmtTokens(cost.postTokens) || "—"}
              </Fact>
              <Fact name="freed" mark="freed" title="freed — the record's own difference, printed beside both the numbers it came from">
                {fmtTokens(cost.freed) || "—"}
              </Fact>
            </span>
            {/* THE TRIGGER IS A DIFFERENT FACT ABOUT THE SAME MOMENT, not a decoration on the
                numbers: a compaction he asked for and one the valve forced cost the same tokens and
                mean entirely different things about the session that lost them. */}
            <Fact
              name="trigger"
              mark="trigger"
              title={
                cost.trigger === "manual"
                  ? "manual — he asked for this compaction; the moment was chosen"
                  : cost.trigger === "auto"
                    ? "auto — the valve forced it; the loop reached its limit and the summary was taken"
                    : "the record's own word for what caused the compaction"
              }
            >
              {cost.trigger === "manual"
                ? "manual · he asked for it"
                : cost.trigger === "auto"
                  ? "auto · the valve forced it"
                  : cost.trigger
                    ? String(cost.trigger)
                    : "—"}
            </Fact>
          </>
        ) : (
          <>
            <span className="ldgr-cliff__dash">—</span>
            <span>
              {costState === COST_FILED
                ? cliff.costAbsent
                : "the record does not carry one, and no reason was given for that either."}
            </span>
          </>
        )}
      </p>
      <p className="ldgr-cliff__limit">
        The count above is rows, never tokens
        {costState === COST_PRESENT ? (
          <>
            {" "}
            — the figures beside <code>cost</code> are the mark&apos;s own and neither count is derived from the other: a row
            can grey without the loop shrinking much, and a large figure can cost no row in this window at all.
          </>
        ) : (
          <>; this row carries no token counts, and nothing on this surface stands in for the ones it does not have.</>
        )}{" "}
        {agent ? (
          <>
            The dial log carries no session, so the grey is this agent&apos;s <b>last</b> mark applied to all of its rows — an
            agent running two conversations at once has rows from one greyed by the other&apos;s compaction. The mark&apos;s
            own session is above so a reader can see which conversation it was.
          </>
        ) : (
          <span data-cliff-note="every-agent">
            No agent is selected, so this is the last compaction by <b>any</b> agent and the grey crosses agents — a
            row&apos;s <code>by</code> and this mark&apos;s <code>whose</code> need not match.
          </span>
        )}
      </p>
      {openSkillLost ? (
        <p className="ldgr-cliff__limit" data-cliff-note="open-skill">
          A skill below the rule greys <b>even while its run is still open</b>: the run record is what resumes, the skill&apos;s
          prose is what the summary replaced. Its steps keep saying the list is still there, because it is.
        </p>
      ) : null}
    </div>
  );
}

export default function LoadedLedger({ agent }) {
  const [win, setWin] = useState("all");
  const [load, setLoad] = useState({ state: "loading", payload: null, error: "" });
  const [open, setOpen] = useState(() => new Set());
  const [, setTick] = useState(0);
  // The door stamps its own `now`; the ages tick against THAT clock plus the time elapsed locally
  // since it answered, so a hub whose clock differs from the window's does not make every row wrong
  // by the difference.
  const baseRef = useRef({ now: 0, local: 0 });

  const read = useCallback(() => {
    const hub = getAgent();
    if (!hub || typeof hub.loadedRows !== "function") {
      setLoad({ state: "nodoor", payload: null, error: "" });
      return Promise.resolve();
    }
    // THE FLOOR MOVES WITH THE READ, not with the press — "entered in the last hour" has to mean
    // the hour before THIS read, or a window picked twenty minutes ago is quietly an eighty-minute
    // one and the surface is answering a question nobody asked.
    const w = WINDOWS.find((x) => x.id === win);
    const since = w && w.ms ? Date.now() - w.ms : 0;
    return Promise.resolve(hub.loadedRows({ agent: agent || undefined, since: since || undefined }))
      .then((payload) => {
        baseRef.current = { now: (payload && payload.now) || Date.now(), local: Date.now() };
        setLoad({ state: "ok", payload: payload || null, error: "" });
      })
      .catch((e) => setLoad({ state: "failed", payload: null, error: String((e && e.message) || e) }));
  }, [agent, win]);

  useEffect(() => {
    let dead = false;
    const go = () => {
      if (!dead) read();
    };
    go();
    const t = setInterval(go, POLL_MS);
    return () => {
      dead = true;
      clearInterval(t);
    };
  }, [read]);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), TICK_MS);
    return () => clearInterval(t);
  }, []);

  const payload = load.payload;
  const now = baseRef.current.now ? baseRef.current.now + (Date.now() - baseRef.current.local) : Date.now();
  const held = useMemo(() => (Array.isArray(payload && payload.held) ? payload.held : []), [payload]);
  const stream = useMemo(() => touchedStream(payload), [payload]);
  const sources = (payload && payload.sources) || {};
  const counts = (payload && payload.counts) || {};
  const cliff = (payload && payload.cliff) || null;
  const kState = cliffState(payload);
  // The rule is placed only where there IS a mark. Everywhere else there is no line to draw, and a
  // line drawn at the top or the bottom "just to show the feature" would be the surface asserting a
  // moment the record does not carry.
  const cut = useMemo(() => cliffCut(stream, kState === CLIFF_MARKED && cliff ? cliff.at : null), [stream, kState, cliff]);
  // Fact 4, said only when it is true of this answer: a skill greys on its open moment even while
  // its run is still being walked.
  const openSkillLost = stream.some((r) => r.kind === "skill" && r.lost === true && r.open === true);

  const toggle = useCallback((key) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  // ── the three unhappy answers, drawn as three different things ───────────────────────────────
  if (load.state === "nodoor")
    return (
      <div className="ldgr ldgr--msg ldgr--nodoor">
        <p>
          <b>The loaded-rows door is not attached to this window.</b> <code>Agent.loadedRows</code> is the hub's read-only
          reader over the hold set, the dial log and the runs — without the hub there is nothing to read and nothing worth
          inventing.
        </p>
      </div>
    );
  if (load.state === "loading") return <div className="ldgr ldgr--msg ldgr--loading">reading the hold set, the dial log and the runs…</div>;
  if (load.state === "failed")
    return (
      <div className="ldgr ldgr--msg ldgr--failed">
        <p>
          <b>The door was there and the read failed.</b> That is not an empty context — nothing was read, so nothing below
          would have been worth drawing.
        </p>
        {load.error ? <code>{load.error}</code> : null}
      </div>
    );

  const holdsState = recordState(sources.holds);
  const dialsState = recordState(sources.dials);
  const runsState = recordState(sources.runs);
  // The mortal column is fed by TWO records, so it can be half-blind: skills present and concepts
  // unknown, or the reverse. A column that just looked short would hide that.
  const halfBlind = stream.length > 0 && (dialsState === UNREADABLE || runsState === UNREADABLE);

  return (
    <div className="ldgr">
      <header className="ldgr__head">
        <div className="ldgr__title">
          <span className="ldgr__word">loaded</span>
          <span className="ldgr__slot">{payload && payload.agent ? payload.agent : "every agent"}</span>
        </div>
        {/* THE COUNTS ARE THE DOOR'S, never recounted here — a surface that counts its own rows can
            disagree with its own data and nobody finds out which half was wrong. */}
        <div className="ldgr__counts">
          <span>
            <b>{counts.held ?? 0}</b> held
          </span>
          <span>
            <b>{counts.touched ?? 0}</b> touched
          </span>
          <span>
            <b>{counts.skills ?? 0}</b> skills
          </span>
          {/* THE COMPACTION'S COUNT, AND THE ONE CASE WHERE ZERO IS NOT AN ANSWER. With the ledger
              unreadable every row's `lost` is false and the door's count is 0 — which would print
              here as "0 lost" and read as a clean conversation. It prints as "—" instead. */}
          <span
            className={cx("ldgr__lost", kState === CLIFF_UNKNOWN && "ldgr__lost--unknown")}
            data-count="lost"
            title={
              kState === CLIFF_UNKNOWN
                ? "unknown — the compaction record could not be read, so no row can be marked either way"
                : "rows greyed by this agent's last compaction, across the touched stream"
            }
          >
            <b>{kState === CLIFF_UNKNOWN ? "—" : counts.lost ?? 0}</b> lost
          </span>
        </div>
        <div className="ldgr__ctl">
          <span className="ldgr__ctl-label" title="the door's own `since` floor, which it applies to the moment a row ENTERED">
            entered since
          </span>
          {WINDOWS.map((w) => (
            <button
              key={w.id}
              type="button"
              className={cx("ldgr__win", win === w.id && "ldgr__win--on")}
              aria-pressed={win === w.id}
              onClick={() => setWin(w.id)}
            >
              {w.label}
            </button>
          ))}
          <button
            type="button"
            className="ldgr__reread"
            onClick={() => read()}
            title="ask the three records again — the only thing this surface does"
          >
            re-read
          </button>
          <span className="ldgr__readat">read {fmtStamp(payload && payload.now) || "—"}</span>
        </div>
      </header>

      {!agent ? (
        <p className="ldgr__note ldgr__note--noselection" data-note="no-selection">
          No agent is selected, so this is <b>every agent's</b> record at once — each row says whose it is under <code>by</code>.
        </p>
      ) : null}
      {counts.alsoHeld ? (
        <p className="ldgr__note" data-note="also-held">
          <b>{counts.alsoHeld}</b> touched row{counts.alsoHeld === 1 ? " was" : "s were"} absorbed by the held set — a concept sits in
          one group, never both, so {counts.alsoHeld === 1 ? "it is" : "they are"} on the left rather than counted twice.
        </p>
      ) : null}
      {counts.tornDialLines ? (
        <p className="ldgr__note ldgr__note--warn" data-note="torn">
          <b>{counts.tornDialLines}</b> line{counts.tornDialLines === 1 ? "" : "s"} of the dial log could not be parsed. They are counted
          here rather than hidden: the touched column is short by at most that many.
        </p>
      ) : null}

      {/* THE CLIFF'S BAND SITS ABOVE BOTH COLUMNS AND NOT INSIDE THE MORTAL ONE, because what it
          says is true of the whole surface: it is the reason one column is grey in places and the
          reason the other cannot be. */}
      <Cliff
        state={kState}
        cliff={cliff || {}}
        counts={counts}
        src={sources.compactions}
        agent={payload && payload.agent}
        now={now}
        openSkillLost={openSkillLost}
        below={cut.below}
      />

      <div className="ldgr__cols">
        {/* ── STANDING ───────────────────────────────────────────────────────────────────────── */}
        <section className="ldgr-grp ldgr-grp--held" data-group="held">
          <h3 className="ldgr-grp__title">
            held <span className="ldgr-grp__n">{counts.held ?? held.length}</span>
          </h3>
          <p className="ldgr-grp__what">
            the standing half — in the composed loop context for as long as its run is open. It is billed every turn and it
            <b> survives a compaction</b>.
          </p>
          {/* THE ASYMMETRY, SAID WHERE IT WOULD OTHERWISE LOOK LIKE AN OMISSION. With a rule drawn
              across the other column, a reader is entitled to ask why none is drawn here. The answer
              is not that this column was spared the check: a held row carries NO `lost` field at
              all, and opening one proves it — there is no such key in the record to print. */}
          {kState === CLIFF_MARKED ? (
            <p className="ldgr-grp__aside" data-note="no-cliff-here">
              the rule does not cross this column — a held row carries <b>no</b> <code>lost</code> field, because holding is{" "}
              <b>how</b> a dial survives a compaction
            </p>
          ) : null}
          {held.length ? (
            <ul className="ldgr-rows">
              {held.map((r) => (
                <Row key={rowKey(r)} row={r} group="held" now={now} open={open.has(rowKey(r))} onToggle={toggle} />
              ))}
            </ul>
          ) : (
            <Empty
              state={holdsState}
              what="hold"
              where={sources.holds && sources.holds.file}
              absentWhy="That is the ordinary answer and it genuinely means nothing is held: a hold rides a worklist, so a machine where no sourced run has ever been open never wrote this file."
            />
          )}
        </section>

        {/* ── MORTAL ─────────────────────────────────────────────────────────────────────────── */}
        <section className="ldgr-grp ldgr-grp--touched" data-group="touched">
          <h3 className="ldgr-grp__title">
            touched <span className="ldgr-grp__n">{(counts.touched ?? 0) + (counts.skills ?? 0)}</span>
          </h3>
          <p className="ldgr-grp__what">
            the mortal half — dialed as concept or absorbed as procedure, decaying in a conversation and <b>deleted when that
            conversation compacts</b>. Concepts and skills in one stream, newest entry first.
          </p>
          {/* The badge above is one number over two records, so the split is written out — otherwise
              the head's "1 touched · 6 skills" and the column's "7" read as a disagreement. Both are
              the door's own counts; neither is a recount of the rows drawn. */}
          <p className="ldgr-grp__split">
            <b>{counts.touched ?? 0}</b> dialed as concept <span>·</span> <b>{counts.skills ?? 0}</b> absorbed as skill
          </p>
          {halfBlind ? (
            <div className="ldgr-blind" data-note="half-blind">
              <b>One of this column's two records could not be read</b> — {dialsState === UNREADABLE ? "the dial log" : "the runs"} is
              unreadable, so the {dialsState === UNREADABLE ? "concept" : "skill"} rows below are <b>missing, not absent</b>.
            </div>
          ) : null}
          {stream.length ? (
            <ul className="ldgr-rows">
              {stream.map((r, i) => (
                <React.Fragment key={rowKey(r)}>
                  {cut.index === i ? <CliffRule at={cliff && cliff.at} now={now} below={cut.below} /> : null}
                  <Row
                    row={r}
                    group="touched"
                    now={now}
                    open={open.has(rowKey(r))}
                    onToggle={toggle}
                    below={cut.index >= 0 && i >= cut.index}
                  />
                </React.Fragment>
              ))}
              {/* A cliff older than every row in the window rules off at the BOTTOM, which is the
                  honest drawing of "nothing here is below it" — including when the `since` floor is
                  what put the mark out of reach. */}
              {cut.index === stream.length ? <CliffRule at={cliff && cliff.at} now={now} below={0} /> : null}
            </ul>
          ) : (
            <Empty
              state={dialsState === UNREADABLE || runsState === UNREADABLE ? UNREADABLE : dialsState === ABSENT && runsState === ABSENT ? ABSENT : PRESENT}
              what={dialsState === UNREADABLE ? "dial log" : runsState === UNREADABLE ? "runs" : "dial log and runs"}
              where={(sources.dials && sources.dials.file) || (sources.runs && sources.runs.dir)}
              absentWhy="Nothing has been dialed and no run has been opened on this machine — the files were never written, which is a real answer and not a failure."
            />
          )}
        </section>
      </div>

      {/* ── THE PROVENANCE, ON THE SURFACE ───────────────────────────────────────────────────── */}
      <footer className="ldgr__sources">
        <SourceLine label="holds" src={sources.holds} where={sources.holds && sources.holds.file} />
        <SourceLine label="dials" src={sources.dials} where={sources.dials && sources.dials.file} />
        <SourceLine label="runs" src={sources.runs} where={sources.runs && sources.runs.dir} />
        {/* THE FOURTH RECORD, WHICH FAILS INDEPENDENTLY OF THE OTHER THREE — the whole mortal column
            can be read perfectly while the thing that greys it is unreadable, and that combination
            is the one a reader would never guess from the rows. */}
        <SourceLine label="compactions" src={sources.compactions} where={sources.compactions && sources.compactions.dir} />
        {/* WHAT THE RECORDS DO AND DO NOT CARRY, kept accurate as they change. Tokens-since is still
            nobody's field; the compaction row's own counts stopped being missing when autobot G-119
            landed, and a note that still said they were would make this footer the stalest thing on
            the surface. Saying what is there is honest; computing it from something else would be the
            window inventing a measurement. */}
        <p className="ldgr__gap">
          Tokens-since is not in any of the four records, so no row shows one — a row&apos;s age is in time, never in tokens.
          The compaction mark is the one place a token figure exists: since autobot G-119 its row carries the loop&apos;s size
          before and after, and the cliff prints those two beside the difference where the row has them. A row that predates
          that fix, or whose event arrived without the counts, says which it is instead of showing a figure. Ages are the
          durations the timestamps give, and nothing here grades them.
        </p>
      </footer>
    </div>
  );
}
