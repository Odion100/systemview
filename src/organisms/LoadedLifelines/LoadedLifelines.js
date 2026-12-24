import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getAgent } from "../../utils/hub";
import { pctStyle } from "../../atoms/meterWidth";
import { buildLifelines, buildScale, cliffCost, cliffState, clock, dur, sourceState, sourcePath, tokens } from "./lifelines";
import "./styles.scss";

// THE LOADED LIFELINES — RFC-097 slice 2, variation L.
//
// His complaint: *"I'm supposed to be able to see running context and just context."* The surface
// word is LOADED and there are two groups under it, and the only reason to put them in one place is
// the thing they have in common and the thing they do not: THEY ARE THE SAME CONTEXT WITH OPPOSITE
// FAILURE MODES. A held concept costs attention every turn and survives a compaction. A touched one
// is free and is deleted the moment the conversation compacts. One surface, two bands, and the band
// headers say which is which in words rather than leaving it to a colour.
//
// WHY A LIFELINE AND NOT A ROW OF NUMBERS. Every loaded row's raw facts are two or three MOMENTS —
// when it entered, when it was last written, and now — and a duration between them. Printed as
// numbers in a table, twelve rows of those are twelve arithmetic problems. Drawn as spans on one
// shared duration axis they are a single picture, and comparing "this hold is older than that run"
// stops being work. The axis is logarithmic by default and says so, with its own labelled ticks,
// because the live records span ninety seconds to twenty days in the same frame; `linear` is one
// press away so the shape can always be checked against a true-proportional one.
//
// THERE IS NO DERIVED STALENESS SCORE HERE, AND THAT IS A BOUND, NOT A STYLE (`d1`,
// `c-no-score-before-data`). No traffic light, no fresh/stale word, no colour that stands in for
// one. Colour encodes the GROUP and the KIND — never the age. A bar's LENGTH is a duration, which
// is the same kind of statement as "4m ago": it formats the fact. Nothing in this folder decides
// whether the fact is bad, because that decision needs a curve and this surface is the first thing
// producing the data the curve would be fitted to.
//
// ── THE CUT ─────────────────────────────────────────────────────────────────────────────────────
// THE CLIFF IS A MOMENT, AND IN THIS VARIATION A MOMENT IS A POSITION. Everything else here is
// drawn by placing a time on one shared duration axis, so the compaction gets the same treatment as
// every other time: `cliff.agoMs` goes through the SAME `scale.pos` the bars go through and comes
// out as one vertical line — notched on the ruler, carried straight down through every lane. The
// grey is then not a decoration a reader has to be taught; it is a POSITION a reader can check.
// Every grey row's span lies to the LEFT of the line, every lit row's moment is to its right, and
// the sentence "the conversation that held these was replaced by a summary of itself" is spelled
// out by where the ink is. That is also why this variation is not copying its siblings: they draw
// time differently and a cut can only be a place in a surface whose whole subject is places in time.
//
// THE CUT IS THE RULER'S INK, NOT THE ROW'S. It is drawn in the border/faint family the ticks and
// the lane rule already wear, never in red or amber, because it is a MOMENT on the axis and not a
// verdict on anything — the stylesheet's rule that colour encodes group and kind survives intact.
// `d1` allows exactly one derived mark and this is it; it is derived at the door, once, and this
// folder recomputes none of it.
//
// AND A HELD ROW CROSSES IT AND STAYS LIT. That asymmetry is the feature, not a missing case: a
// hold is HOW a dial survives a compaction, so the held band's spans run straight through the cut
// untouched. Held rows carry no `lost` field at all, deliberately — a field whose only possible
// value is `false` invites the question it answers.
//
// IT WRITES NOTHING. One door — `Agent.loadedRows` — and there is no other call in this folder, no
// hold button, no drop button, no save path to misuse. `c-the-surfaces-never-write`.

// The four records are written continuously while an agent works, so the door is re-read rather
// than read once: a held concept dropped mid-session has to leave the band with no other write
// (`c-held-rows-move`), and a surface read at mount can never show that. Compared by signature
// first, so an unchanged answer does not re-render anything.
const REREAD_MS = 8000;

// THE CLIFF IS IN THE SIGNATURE, and it has to be: a compaction is the one event that changes what
// every row below MEANS without changing a single row's own timestamps. A signature built from the
// rows alone would read the post-compaction answer as unchanged and hold the pre-compaction picture
// on screen — the exact moment this surface exists for, missed by the thing that saves a re-render.
const signature = (r) =>
  !r
    ? "none"
    : [
        r.agent,
        JSON.stringify(r.sources || {}),
        // AND THE COST IS IN IT TOO. A row can GAIN its token counts without its moment moving — a
        // door upgraded under a running window, an event whose counts arrived late — and a
        // signature built from `at` alone would hold "not recorded" on screen in front of a record
        // that now records it.
        r.cliff
          ? `cliff:${r.cliff.at}/${r.cliff.count}/${r.cliff.trackedSince}/${
              r.cliff.cost ? JSON.stringify(r.cliff.cost) : r.cliff.costAbsent || "nocost"
            }`
          : "cliff:none",
        (r.held || []).map((x) => `${x.address}@${x.heldAt}#${x.run}`).join(","),
        (r.touched || []).map((x) => `${x.address}@${x.at}x${x.dials}!${x.lost}`).join(","),
        (r.skills || []).map((x) => `${x.run}@${x.updatedAt}:${x.done}/${x.total}:${x.open}!${x.lost}`).join(","),
      ].join("|");

const Msg = ({ tone, title, children, path }) => (
  <div className={`ll ll--msg ll--${tone}`}>
    <b className="ll-msg__title">{title}</b>
    <div className="ll-msg__body">{children}</div>
    {path ? <code className="ll-msg__path">{path}</code> : null}
  </div>
);

// A LAMP PER RECORD, ALWAYS VISIBLE. Three files fail independently and the reader has to be able to
// tell which one went — the counts below mean something different depending on the answer.
function Lamp({ name, src }) {
  const s = sourceState(src);
  const p = sourcePath(src);
  return (
    <span className={`ll-lamp ll-lamp--${s.state}`} title={`${p || name}\n${s.note || "read"}`}>
      <i className="ll-lamp__dot" aria-hidden="true" />
      {name} <em>{s.word}</em>
      {src && Number(src.torn) > 0 ? <b className="ll-lamp__torn">{src.torn} torn</b> : null}
    </span>
  );
}

// A field the door shipped and left empty must not look like a field this surface declined to show,
// so the expansion prints every key the row carried and writes "—" where there is nothing.
function Raw({ raw }) {
  return (
    <dl className="ll-raw">
      {Object.keys(raw || {}).map((k) => {
        const v = raw[k];
        const list = Array.isArray(v) ? v : [];
        const text = Array.isArray(v) ? (list.length ? list.join(", ") : "—") : v === null || v === undefined || v === "" ? "—" : String(v);
        return (
          <div key={k} className={`ll-raw__pair${text === "—" ? " ll-raw__pair--empty" : ""}`}>
            <dt>{k}</dt>
            <dd>{text}</dd>
          </div>
        );
      })}
    </dl>
  );
}

function Lifeline({ row, scale, now, cut, open, onToggle }) {
  const start = row.enteredAt ? scale.pos(now - row.enteredAt) : null;
  const end = row.endsAt ? scale.pos(Math.max(0, now - row.endsAt)) : 1;
  const mark = row.markAt ? scale.pos(Math.max(0, now - row.markAt)) : null;
  const left = start === null ? 0 : Math.min(start, end) * 100;
  const width = start === null ? 100 : Math.max(0, (end - Math.min(start, end)) * 100);
  const lost = row.lost === true;

  return (
    <div
      className={`ll-row ll-row--${row.group} ll-row--${row.kind}${open ? " ll-row--open" : ""}${lost ? " ll-row--lost" : ""}`}
      data-row={row.key}
      data-lost={row.lost === null || row.lost === undefined ? undefined : String(lost)}
    >
      <button
        type="button"
        className="ll-row__head"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={`${row.name} — ${row.kind} — ${dur(row.ageMs)}${lost ? " — before the cut" : ""}`}
      >
        <span className="ll-row__kind" title={row.kind === "skill" ? "absorbed as procedure" : "dialed as concept"}>
          {row.kind}
        </span>
        <span className="ll-row__name">{row.name}</span>
        <span className="ll-row__sub">{row.sub}</span>
      </button>

      <div className="ll-row__lane">
        {/* THE CUT RUNS THROUGH EVERY DATED LANE, including the held band's — a reader can only see
            that a hold crosses it unharmed if the line is actually drawn across the hold. It is NOT
            drawn in an undated lane: that row is explicitly off the axis, and a cut there would
            place it on the axis after the surface has just said it has no place on one. */}
        {cut && !row.undated ? (
          <i
            className="ll-lane__cut"
            aria-hidden="true"
            style={{ left: `${cut.at * 100}%` }}
            title={`the cut — this agent's last compaction, ${clock(cut.atMs)} (${dur(cut.agoMs)} ago)`}
          />
        ) : null}
        {row.undated ? (
          <div className="ll-lane__undated">the record carries no timestamp for this row — it is not placed on the axis</div>
        ) : (
          // THE WIDTH GOES THROUGH `meterWidth`, the one place in src allowed to write a width
          // percentage — and the floor is passed DOWN from its ten pixels rather than taken, because
          // this bar is not a meter. A meter segment's width is a QUANTITY and the ten-pixel floor
          // exists so a small quantity is not read as zero. A LIFELINE'S WIDTH IS A DURATION, and ten
          // pixels on a log axis would state that a two-second run lasted twenty minutes — the floor
          // would be inventing the very fact the surface exists to show. Three pixels is enough to
          // see that something is there and short enough not to read as a length.
          <div
            className={`ll-lane__span${row.openEnded ? " ll-lane__span--open" : ""}`}
            style={{ left: `${left}%`, ...pctStyle(width, { min: 3, nonZero: true }) }}
            // A SHORN SPAN MUST NOT CLAIM THE CUT WAS A WRITE. Its right edge is the compaction, so
            // saying "last written <cut>" here would invent a record entry out of the one derived
            // mark — the exact move this folder exists to refuse.
            title={`entered ${clock(row.enteredAt)}\n${
              row.shorn
                ? `this agent compacted ${clock(row.cutAt)} — ${
                    row.openEnded ? "the run record continues past here, the prose did not" : "its place in the conversation ends here"
                  }`
                : row.openEnded
                  ? "continues"
                  : `last written ${clock(row.endsAt)}`
            }`}
          >
            <i className="ll-lane__entry" aria-hidden="true" />
            {mark !== null ? (
              <i
                className="ll-lane__mark"
                aria-hidden="true"
                style={{ left: `${width > 0 ? ((mark - Math.min(start, end)) / (width / 100)) * 100 : 0}%` }}
              />
            ) : null}
          </div>
        )}
      </div>

      <div className="ll-row__age">
        <b>{dur(row.ageMs)}</b>
        <span className="ll-row__since">{row.kind === "skill" ? "since opened" : row.group === "held" ? "held" : "since latest"}</span>
      </div>

      <div className="ll-row__tags">
        {row.kind === "concept" && row.group === "touched" ? (
          <>
            <span className="ll-tag" title="a re-dial refreshes this row rather than adding one">
              {row.dials} dial{row.dials === 1 ? "" : "s"}
            </span>
            {row.refreshed ? <span className="ll-tag ll-tag--refresh">refreshed</span> : null}
            {(row.how || []).map((h) => (
              <span key={h} className="ll-tag ll-tag--how" title="how it was reached">
                {h}
              </span>
            ))}
          </>
        ) : null}
        {row.kind === "skill" ? (
          <>
            <span className="ll-tag" title="the run's steps, as the record has them">
              {row.total ? `${row.done}/${row.total}` : "no steps"}
            </span>
            <span className={`ll-tag${row.open ? " ll-tag--open" : " ll-tag--closed"}`}>{row.open ? "run open" : "run closed"}</span>
          </>
        ) : null}
        {row.group === "held" && row.raw && row.raw.run ? (
          <span className="ll-tag ll-tag--run" title="the run this hold rides">
            {row.raw.run}
          </span>
        ) : null}
        {/* THE GREY SAYS IT IN WORDS TOO. A reader who has the picture does not need this chip and a
            reader who arrives at one row does — and a surface whose only statement of a fact is a
            reduced opacity has stated it to nobody using a screen reader. "before the cut" is where
            the row is, which is also what happened to it. */}
        {lost ? (
          <span className="ll-tag ll-tag--lost" title="this row's moment falls before the agent's last compaction — the conversation that held it was replaced by a summary of itself">
            before the cut
          </span>
        ) : null}
      </div>

      {open ? (
        <div className="ll-row__detail">
          <div className="ll-row__facts">
            {row.facts.map((f) => (
              <div key={f.label} className="ll-fact" title={f.title || undefined}>
                <span className="ll-fact__label">{f.label}</span>
                <span className="ll-fact__value">{f.value}</span>
              </div>
            ))}
          </div>
          <div className="ll-row__rawhead">every field the door shipped for this row</div>
          <Raw raw={row.raw} />
        </div>
      ) : null}
    </div>
  );
}

function Band({ id, title, nature, rows, scale, now, cut, src, emptyNote, openKeys, onToggle, children }) {
  const s = sourceState(src);
  return (
    <section className={`ll-band ll-band--${id}`} aria-label={title}>
      <header className="ll-band__head">
        <h3 className="ll-band__title">
          {title} <b className="ll-band__count">{rows.length}</b>
        </h3>
        <p className="ll-band__nature">{nature}</p>
        <div className="ll-band__tools">{children}</div>
      </header>

      {s.state === "unreadable" ? (
        <div className="ll-band__unreadable">
          <b>The record behind this band could not be read.</b> That is not the same fact as an empty band — nothing here
          has been counted, so the count above is not a measurement.
          <code>{sourcePath(src)}</code>
        </div>
      ) : rows.length === 0 ? (
        <div className="ll-band__empty">
          <b>{s.state === "empty" ? "Readable, and empty." : "Nothing in this band."}</b> {emptyNote}
          {sourcePath(src) ? <code>{sourcePath(src)}</code> : null}
        </div>
      ) : (
        <div className="ll-band__rows">
          {rows.map((r) => (
            <Lifeline key={r.key} row={r} scale={scale} now={now} cut={cut} open={openKeys.has(r.key)} onToggle={() => onToggle(r.key)} />
          ))}
        </div>
      )}
    </section>
  );
}

// ── THE CUT, IN WORDS ──────────────────────────────────────────────────────────────────────────
// The line on the axis is the whole of the PICTURE and none of the CAVEATS, and the caveats here
// are load-bearing enough that flattening them would make the picture worse than no picture at all.
// Three facts the door is careful about and this bar refuses to lose:
//
//   1. NO CUT IS TWO DIFFERENT FACTS. The ledger keeps fourteen days and sweeps a day whole, so an
//      agent that last compacted three weeks ago reads exactly like one that never has.
//      `trackedSince` is the only thing separating them, so it goes in the sentence itself — "none
//      since 2026-12-10" — and not into a tooltip a reader would have to suspect exists.
//   2. THE COST IS THREE NUMBERS OR AN ABSENCE WITH A REASON, and which one is now a property of
//      the ROW rather than of the record. Autobot G-119 was filed from here and shipped: the
//      durable compaction row keeps the event's `preTokens`/`postTokens`/`freed` and its `trigger`.
//      So the bar prints them when they are there — all three, because `freed` is given beside its
//      two inputs precisely so the subtraction can be redone, and showing only the difference would
//      throw away the thing that makes it checkable — and prints `costAbsent` verbatim when they
//      are not, since that sentence names two causes the row itself cannot tell apart. A number put
//      in that space to fill it would be the most believable lie this surface could tell, and so
//      would the sentence "not recorded" standing over a number that is.
//   3. ONE AGENT CAN RUN TWO SESSIONS. The dial log carries no session, so a row can in principle
//      be greyed by the other conversation's compaction. The mark's own session is printed for that
//      reason alone: a reader who knows which conversation cut can discount the line if it was not
//      the one the row came from.
function Cliff({ cliff, state, lost, src }) {
  const c = cliff || {};
  const path = sourcePath(src);
  const counted = Number.isFinite(Number(lost)) ? Number(lost) : null;
  // Read once, by the door's own rule — `in` rather than truthiness — so a compaction that genuinely
  // freed nothing arrives here as three zeroes and not as an absence.
  const cost = cliffCost(cliff);

  return (
    <div className={`ll-cliff ll-cliff--${state.state}`}>
      <span className="ll-cliff__word" title={state.note}>
        <i className="ll-cliff__nib" aria-hidden="true" />
        {state.state === "cut" ? "the cut" : state.word}
      </span>

      <div className="ll-cliff__body">
        {state.state === "cut" ? (
          <>
            <p className="ll-cliff__line">
              This agent's session compacted <b>{dur(c.agoMs)} ago</b>, at {clock(c.at)} — the moment every lane below is cut
              by.{" "}
              {counted === null ? (
                <>The door shipped no count of the rows behind it, so the grey is per row and the total is not stated.</>
              ) : counted === 0 ? (
                <>
                  <b>No row</b> below lies to its left: every touched row on screen was written after it, so this compaction
                  cost nothing that is still here to show.
                </>
              ) : (
                <>
                  <b>
                    {counted} row{counted === 1 ? "" : "s"}
                  </b>{" "}
                  below lie to its left — the conversation that held them was replaced by a summary of itself, and those rows
                  are what it cost. They are also the re-dial list.
                </>
              )}{" "}
              The held band's spans run <b>straight through it</b>: holding is how a dial survives a compaction.
            </p>
            <p className="ll-cliff__caveats">
              <span>
                compacting session <code>{c.session || "—"}</code>
              </span>
              <span>
                {c.count ?? "—"} mark{c.count === 1 ? "" : "s"} retained
                {c.trackedSince ? <> since {c.trackedSince}</> : null}
              </span>
              {/* WHAT IT COST, AND ONLY WHEN THE ROW SAYS SO. Both branches land in the same place on
                  the same line, so a reader never has to learn a second place to look depending on
                  whether the number exists. */}
              {cost.state === "recorded" ? (
                <>
                  <span
                    className="ll-cliff__cost"
                    title="the compaction event's own token positions, as the durable row now keeps them — all three, so the subtraction can be redone against the record"
                  >
                    <b>{tokens(cost.pre)}</b> tokens before, <b>{tokens(cost.post)}</b> after —{" "}
                    <b>{tokens(cost.freed)}</b> freed
                  </span>
                  {/* THE ROW DISAGREEING WITH ITS OWN ARITHMETIC IS ONE MORE FACT, not an error of
                      this surface's to correct: `freed` is the door's number and so are its two
                      inputs, and quietly printing the subtraction instead would be a second opinion
                      on a door's answer — the one move this folder refuses everywhere else. */}
                  {cost.adds === false ? (
                    <span className="ll-cliff__disagree">
                      its freed is not its own subtraction — {tokens(cost.pre)} − {tokens(cost.post)} ={" "}
                      {tokens(cost.pre - cost.post)}; all three are printed as the row has them
                    </span>
                  ) : null}
                  {/* THE TRIGGER IS NOT A LABEL ON THE NUMBERS. The same tokens freed because he
                      asked and because the valve forced it are two different events. */}
                  <span
                    className="ll-cliff__trigger"
                    title="whether this compaction was asked for or forced by the context valve — the same tokens either way, and not the same event"
                  >
                    {cost.trigger === "manual" ? (
                      <>
                        <b>manual</b> — this compaction was asked for
                      </>
                    ) : cost.trigger === "auto" ? (
                      <>
                        <b>auto</b> — the valve forced this compaction
                      </>
                    ) : cost.trigger ? (
                      <>
                        trigger <code>{cost.trigger}</code> — a word this surface does not know, printed as the row has it
                      </>
                    ) : (
                      <>the row carries the counts and no trigger, so whether it was asked for or forced is not stated</>
                    )}
                  </span>
                </>
              ) : (
                <span className="ll-cliff__absent">
                  what it cost in tokens is not recorded —{" "}
                  {cost.state === "absent"
                    ? cost.reason
                    : "and this answer says nothing about why: it carried neither the counts nor a word about their absence, which means the door is older than the fields"}
                </span>
              )}
            </p>
          </>
        ) : null}

        {state.state === "none" ? (
          <p className="ll-cliff__line">
            No compaction for this agent inside the retained window, which begins <b>{c.trackedSince}</b>. Nothing below is
            greyed — and that is <b>not</b> the same statement as "this agent has never compacted". The ledger keeps days and
            sweeps them whole, so an agent that last compacted before {c.trackedSince} reads from here exactly like one that
            never did. This says <em>none since {c.trackedSince}</em>, and says nothing at all about before it.
          </p>
        ) : null}

        {state.state === "untracked" ? (
          <p className="ll-cliff__line">
            The compaction ledger is readable and holds no day at all, so there is no retained window for a compaction to have
            happened inside. Nothing below is greyed and nothing below is a reading: this is an absence of record, not an
            absence of compactions.
          </p>
        ) : null}

        {state.state === "unreadable" ? (
          <p className="ll-cliff__line">
            <b>The compaction ledger could not be read.</b> No row below has been marked, so no row below is unmarked for a
            reason — the ungreyed rows mean nothing here. The cut is not drawn because it is not known, not because there is
            not one.
          </p>
        ) : null}

        {state.state === "unknown" ? (
          <p className="ll-cliff__line">
            This answer carried no compaction mark at all. The rows below render their raw facts and none of them is greyed,
            which here means the question was not asked — not that it was answered no.
          </p>
        ) : null}

        {path && state.state !== "cut" ? <code className="ll-cliff__path">{path}</code> : null}
      </div>
    </div>
  );
}

export default function LoadedLifelines({ agent }) {
  const [load, setLoad] = useState({ state: "loading", payload: null, error: "" });
  const [readAt, setReadAt] = useState(null);
  const [mode, setMode] = useState("log");
  const [sort, setSort] = useState("entered");
  const [kinds, setKinds] = useState(() => new Set(["concept", "skill"]));
  const [lostOnly, setLostOnly] = useState(false);
  const [openKeys, setOpenKeys] = useState(() => new Set());
  const [clockTick, setClockTick] = useState(() => Date.now());
  const sigRef = useRef("none");

  // ── THE ONE DOOR ──────────────────────────────────────────────────────────────────────────────
  // Read-only, and the only call this component makes anywhere. `agent` is in the dependency list
  // because the page's selection is shared and changing it must re-ask rather than re-label.
  useEffect(() => {
    const hub = getAgent();
    if (!hub || typeof hub.loadedRows !== "function") {
      setLoad({ state: "nodoor", payload: null, error: "" });
      return undefined;
    }
    // NO SELECTION, NO READ. The door would happily answer for every agent at once, and that answer
    // is not this surface's subject — loaded rows are one agent's context, and reading them before
    // a selection exists would put somebody else's holds on screen under his agent's heading.
    if (!agent) {
      setLoad({ state: "noagent", payload: null, error: "" });
      return undefined;
    }
    let dead = false;
    sigRef.current = "none";
    const read = () =>
      Promise.resolve(hub.loadedRows({ agent: agent || undefined }))
        .then((payload) => {
          if (dead) return;
          setReadAt(Date.now());
          const sig = signature(payload);
          if (sig === sigRef.current) return;
          sigRef.current = sig;
          setLoad({ state: "ok", payload: payload || null, error: "" });
        })
        .catch((e) => {
          if (dead) return;
          setLoad((cur) => (cur.state === "ok" ? cur : { state: "failed", payload: null, error: String((e && e.message) || e) }));
        });
    read();
    const timer = setInterval(read, REREAD_MS);
    return () => {
      dead = true;
      clearInterval(timer);
    };
  }, [agent]);

  // THE AGES ON SCREEN ARE MEASURED FROM THE DOOR'S OWN `now`, so every row in one frame is measured
  // from one instant. The second hand below only re-renders the "read Ns ago" line — it must never
  // bump a row's age, or two rows in the same picture would be measured from different moments.
  useEffect(() => {
    const t = setInterval(() => setClockTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const toggle = useCallback((key) => {
    setOpenKeys((cur) => {
      const next = new Set(cur);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const model = useMemo(() => buildLifelines(load.payload, { sort, kinds, lostOnly }), [load.payload, sort, kinds, lostOnly]);
  // The ticks have to be placed by the SAME function that places the bars, or the labels would say
  // one thing and the lengths another — which is the one way a duration axis can actually lie.
  const scale = useMemo(() => buildScale(model.ages, { mode }), [model.ages, mode]);

  if (load.state === "nodoor")
    return (
      <Msg tone="nodoor" title="The loaded-rows door is not attached to this window.">
        <code>Agent.loadedRows</code> is the hub's read-only reader over the held set, the dial log and the runs. Without
        the hub there is nothing to read and nothing worth inventing — this surface has one door and no second path.
      </Msg>
    );

  if (load.state === "noagent" || !agent)
    return (
      <Msg tone="noagent" title="No agent selected.">
        Loaded rows are per-agent: the held set, the dial log and the runs are all filtered by who did the holding, the
        dialing and the walking. Select an agent and its context reads here.
      </Msg>
    );

  if (load.state === "loading") return <div className="ll ll--msg ll--loading">reading the three records…</div>;

  if (load.state === "failed")
    return (
      <Msg tone="failed" title="The door answered with an error.">
        The call itself failed, which is a different fact from any one record being unreadable — none of the three got far
        enough to report on itself.
        <div className="ll-msg__err">{load.error}</div>
      </Msg>
    );

  const { now, held, touched, counts, sources, cliff, cliffAge } = model;

  // THE CUT GOES THROUGH THE SAME `pos` THE BARS GO THROUGH. One function places every moment in
  // this surface, including this one, which is the only way the line and the lengths can agree —
  // and a cut placed by any other arithmetic would be the one way this picture could lie.
  const cstate = cliffState(cliff, sources.compactions);
  const cut = cstate.state === "cut" && cliffAge !== null ? { at: scale.pos(cliffAge), atMs: Number(cliff.at), agoMs: cliffAge } : null;

  return (
    <div className="ll">
      {/* THE STRIP — whose context this is, what was read, and the state of each record it was read
          from. The counts are the door's own, not recounted here. */}
      <div className="ll-strip">
        <div className="ll-strip__who">
          <span className="ll-strip__label">loaded</span>
          <b className="ll-strip__agent">{agent}</b>
          <span className="ll-strip__counts">
            <b>{counts.held ?? held.length}</b> held
            <span className="ll-strip__sep">·</span>
            <b>{counts.touched ?? 0}</b> touched
            <span className="ll-strip__sep">·</span>
            <b>{counts.skills ?? 0}</b> skills
            {counts.alsoHeld ? (
              <>
                <span className="ll-strip__sep">·</span>
                <span title="touched rows the held set absorbed — a concept sits in ONE group, never both">
                  <b>{counts.alsoHeld}</b> absorbed by the held set
                </span>
              </>
            ) : null}
            {counts.tornDialLines ? (
              <>
                <span className="ll-strip__sep">·</span>
                <span className="ll-strip__torn" title="lines the dial log held that could not be parsed — counted, not hidden">
                  <b>{counts.tornDialLines}</b> torn lines
                </span>
              </>
            ) : null}
          </span>
        </div>

        <div className="ll-strip__lamps">
          <Lamp name="holds" src={sources.holds} />
          <Lamp name="dials" src={sources.dials} />
          <Lamp name="runs" src={sources.runs} />
          {/* THE FOURTH RECORD GETS THE FOURTH LAMP. The cliff reads a fourth file — the call
              ledger — and it fails independently of the other three exactly as they fail
              independently of each other. A cut that is absent because the ledger is gone must not
              read as a cut that is absent because nothing compacted. */}
          <Lamp name="compactions" src={sources.compactions} />
          <span className="ll-strip__read" title={`the door's own now = ${now}`}>
            read {readAt ? dur(Math.max(0, clockTick - readAt)) : "—"} ago
          </span>
        </div>
      </div>

      {/* THE AXIS — one duration ruler, shared by both bands, so a hold and a run are compared
          rather than read separately. The ticks carry their own durations; the scale is named. */}
      <div className="ll-axis">
        <div className="ll-axis__gutter">
          time since it entered
          <button type="button" className="ll-axis__mode" onClick={() => setMode(mode === "log" ? "linear" : "log")}>
            {mode === "log" ? "logarithmic" : "linear"} axis
          </button>
        </div>
        <div className="ll-axis__lane">
          {scale.ticks.map((t) => (
            <span key={t.label} className="ll-axis__tick" style={{ left: `${t.at * 100}%` }}>
              <i aria-hidden="true" />
              {t.label}
            </span>
          ))}
          {/* THE CUT IS A RULER FEATURE, so it is labelled up here beside the ticks rather than
              inside a row: it is one moment shared by every lane, and a label repeated per row
              would read as a property of rows. */}
          {cut ? (
            <span className="ll-axis__cut" style={{ left: `${cut.at * 100}%` }} title={`${clock(cut.atMs)} — ${dur(cut.agoMs)} ago`}>
              <b>the cut</b>
              <i aria-hidden="true" />
            </span>
          ) : null}
          <span className="ll-axis__now">now</span>
        </div>
        <div className="ll-axis__pad" />
      </div>

      <Cliff cliff={cliff} state={cstate} lost={counts.lost} src={sources.compactions} />

      <div className="ll-bands">
        <Band
          id="held"
          title="held — the standing half"
          nature="Present in the agent's composed loop context for as long as its run is open. It is billed every turn, and it survives a compaction."
          rows={held}
          scale={scale}
          now={now}
          cut={cut}
          src={sources.holds}
          openKeys={openKeys}
          onToggle={toggle}
          emptyNote="A hold rides a worklist, so an agent with no sourced run open has never written the holds file. Nothing is held — and that is a reading, not a gap."
        />

        <Band
          id="touched"
          title="touched — the mortal half"
          nature="Dialed as concept or absorbed as procedure, now decaying in a conversation. It costs nothing to carry and it is deleted when that conversation compacts."
          rows={touched}
          scale={scale}
          now={now}
          cut={cut}
          src={sources.dials}
          openKeys={openKeys}
          onToggle={toggle}
          emptyNote="Nothing has been dialed or taken up by this agent inside the window the records cover."
        >
          {["concept", "skill"].map((k) => (
            <button
              key={k}
              type="button"
              className={`ll-kind${kinds.has(k) ? " ll-kind--on" : ""}`}
              onClick={() =>
                setKinds((cur) => {
                  const next = new Set(cur);
                  if (next.has(k)) next.delete(k);
                  else next.add(k);
                  return next;
                })
              }
            >
              {k === "concept" ? "concepts" : "skills"}
            </button>
          ))}
          <button type="button" className="ll-kind" onClick={() => setSort(sort === "entered" ? "latest" : "entered")}>
            order: {sort === "entered" ? "by entry" : "by last write"}
          </button>
          {/* THE RE-DIAL LIST, ISOLATED WITHOUT BEING MOVED. It sits with the band's other filters
              because that is what it is — the rows behind the cut are already on screen and already
              grey; this withholds the lit ones so the list stands alone. Offered only when there is
              a cut: a filter for a line that is not drawn would imply one. */}
          {cut ? (
            <button
              type="button"
              className={`ll-kind${lostOnly ? " ll-kind--on" : ""}`}
              onClick={() => setLostOnly((v) => !v)}
              title="show only the rows behind the cut — the returning agent's re-dial list"
            >
              behind the cut
            </button>
          ) : null}
        </Band>
      </div>

      <footer className="ll-foot">
        <span>
          A row shows <b>when it entered</b>, <b>when it was last written</b> and the duration between — the raw facts. The
          cut is the <b>one derived mark</b>, and it is a recorded moment rather than a judgment. There is no staleness score
          here and will not be one until there is data to calibrate a curve.
        </span>
        <span className="ll-foot__ro">read-only — one door, no write path</span>
      </footer>
    </div>
  );
}
