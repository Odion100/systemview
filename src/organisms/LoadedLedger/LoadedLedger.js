import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getAgent } from "../../utils/hub";
import { WINDOWS, PRESENT, ABSENT, UNREADABLE, enteredAt, lastWriteAt, rowKey, touchedStream, fmtFor, fmtStamp, recordState, fields } from "./ledger";
import "./styles.scss";

// THE LOADED LEDGER — RFC-097 slice 2, built as a ledger because a ledger is a thing you READ.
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
// WHAT IS DELIBERATELY NOT HERE: any derived staleness score — no traffic light, no fresh/stale
// word, no colour keyed to age, no bar whose length stands in for one. The row's colour is its
// GROUP, which is a fact about tenancy, not about age; a duration is formatted and never graded.
// And the cliff is not here either: greying touched-not-held rows at a compaction is a later slice
// and is not stubbed.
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
function Fact({ name, children, title }) {
  if (children === null || children === undefined || children === false) return null;
  return (
    <span className="ldgr-fact" title={title || undefined}>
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
function Row({ row, group, now, open, onToggle }) {
  const key = rowKey(row);
  const entered = enteredAt(row);
  const last = lastWriteAt(row);
  const age = entered ? Math.max(0, now - entered) : null;
  const sinceWrite = last ? Math.max(0, now - last) : null;
  const skill = row.kind === "skill";
  const name = skill ? row.name : row.address || `${row.scope}:${row.id}`;

  return (
    <li className={cx("ldgr-row", `ldgr-row--${group}`, open && "ldgr-row--open")} data-row={key} data-kind={row.kind}>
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
              {stream.map((r) => (
                <Row key={rowKey(r)} row={r} group="touched" now={now} open={open.has(rowKey(r))} onToggle={toggle} />
              ))}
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
        {/* THE ONE FACT THE CLAIM ASKS FOR THAT THE RECORD DOES NOT CARRY. Saying so is honest;
            computing it from something else would be the window inventing a measurement. */}
        <p className="ldgr__gap">
          Tokens-since is not in any of the three records, so no row shows one. Ages are the durations the timestamps give, and
          nothing here grades them.
        </p>
      </footer>
    </div>
  );
}
