// LOADED — what the selected agent's context actually contains right now, drawn as a tenancy ledger.
//
// RFC-097 slice 2's surface. One hub door, `Agent.loadedRows({ agent, since })`, read the way every
// other reader in this folder tree reads its own door. NOTHING HERE WRITES: there is no second call
// in this file, no hold button, no drop button, and RFC-097's own "what this does NOT add" is what
// makes that binding. The suite beside it asserts the agent module is touched in exactly one place.
//
// ── WHY A LEDGER WITH A SHARED AXIS, AND NOT TWO LISTS ────────────────────────────────────────────
//
// His complaint produced the work: *"I'm supposed to be able to see running context and just
// context."* Two groups under one word, and the reason for putting them together is that they are
// THE SAME CONTEXT WITH OPPOSITE FAILURE MODES — held costs attention and survives a compaction,
// touched is cheap and dies with the conversation. Two lists side by side, each with its own
// implicit scale, would show the two halves and hide the comparison; the comparison is the surface.
//
// So every row — a hold, a dial, a skill run — is drawn against ONE age axis, and the thing the eye
// reads first is whether a row's span reaches the NOW edge. Held reaches it. An open skill run
// reaches it. A closed run stops at its last write. A dial is a single instant that never reaches
// it, because nothing is keeping it there. That is the standing/mortal distinction rendered as
// geometry, out of fields the door already ships — `open`, `heldAt`, `updatedAt`, `refreshed` — and
// not out of any age threshold.
//
// ── NO DERIVED STALENESS SCORE (`d1`, `c-no-score-before-data`) ───────────────────────────────────
//
// Nothing on this surface changes with age except POSITION, which is the timestamp rendered — the
// same act as writing "26m ago". No colour varies with age: tone is carried by GROUP (which record
// a row came from) and by OPEN/CLOSED (a boolean the door ships). There is no traffic light, no
// band, no percentage, and no word placing a row on a curve. The door ships `score: null` and this
// surface is the first thing producing the data that curve would need.
//
// ── MEASURED BEFORE IT WAS DESIGNED, 2026-12-24 ──────────────────────────────────────────────────
//
// On the live records: `held` is EMPTY with `absent: true`, touched concepts is ONE row, and skills
// is the populated band with five runs for this agent — one of them an arc-planning run opened
// twenty days ago and still open. A surface that only looks right when full is wrong on the day it
// ships, so the empty bands are built first-class: each band states which of the four things its
// record is saying, in its own words, and an empty band with a reason is a finished band.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { getAgent } from "../../utils/hub";
import { pctStyle } from "../../atoms/meterWidth";
import { buildBands, recordState } from "./lanes";
import { makeRuler, humanAge, clockOf, MOMENT_KEYS, DURATION_KEYS, HOUR, DAY } from "./ruler";
import "./styles.scss";

// All three records are written continuously while an agent works, and they are small. A stale copy
// is how a surface stops reflecting a live session with nobody able to work out why.
const REREAD_MS = 15000;

// The door's `since` is a floor on the TOUCHED halves only — a hold is either standing or it is not,
// so it has no floor to apply. The control says so rather than leaving him to notice.
const WINDOWS = [
  ["all", 0],
  ["24h", DAY],
  ["6h", 6 * HOUR],
  ["1h", HOUR],
];

const BAND = {
  held: {
    word: "held",
    record: "~/.autobot/context/concept-holds.json",
    recordName: "the holds file",
    unit: "hold",
    absent:
      "No holds file exists. That is the ORDINARY state and not a breakage: a hold rides a worklist, so a machine with no sourced run open has never written the file. Nothing is held.",
    empty: "The holds file is readable and carries no hold for this agent.",
    unreadable:
      "The holds file could not be read. That is a different fact from nothing being held — nothing has been counted here, so the emptiness below means nothing at all.",
  },
  concepts: {
    word: "concepts",
    record: "~/.autobot/context/concept-usage.jsonl",
    recordName: "the dial log",
    unit: "dialed concept",
    absent: "The dial log does not exist yet. The file is absent, which means no concept has ever been dialed on this machine.",
    empty: "The dial log is readable and carries no dial by this agent inside the window.",
    unreadable:
      "The dial log could not be read. Nothing has been counted from it, so neither the emptiness below nor the torn-line count means anything.",
  },
  skills: {
    word: "skills",
    record: "~/.autobot/worklists/",
    recordName: "the run records",
    unit: "skill run",
    absent: "The worklists directory does not exist. No run has ever been opened on this machine, so no skill has been taken up.",
    empty: "The worklists directory is readable and holds no run sourced to a skill for this agent inside the window.",
    unreadable:
      "The worklists directory could not be read. Nothing has been counted from it, so the emptiness below is not a statement about what this agent has absorbed.",
  },
};

const valueOf = (key, v, now) => {
  if (v === null || v === undefined || v === "") return "—";
  if (Array.isArray(v)) return v.length ? v.join(", ") : "(none)";
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (MOMENT_KEYS.includes(key)) return `${clockOf(v)}  ·  ${humanAge(now - Number(v))} ago`;
  if (DURATION_KEYS.includes(key)) return humanAge(v);
  return String(v);
};

// THE DETAIL IS DRIVEN OFF THE ROW OBJECT'S OWN KEYS, never off a list written here. Two reasons,
// both learned from surfaces that drifted: a field the door gains shows up without this component
// being taught about it, and a reader can see that what is printed IS the record rather than a
// selection somebody made. `kind` is the only thing dropped — the band it sits in already says it.
const Detail = ({ lane, now }) => (
  <dl className="lt-detail">
    {Object.entries(lane.row)
      .filter(([k]) => k !== "kind")
      .map(([k, v]) => (
        <div className="lt-detail__pair" key={k}>
          <dt>{k}</dt>
          <dd>{valueOf(k, v, now)}</dd>
        </div>
      ))}
  </dl>
);

const Lane = ({ lane, ruler, now, open, onToggle }) => {
  const left = lane.undated ? 0 : ruler.pct(lane.startAge);
  const right = ruler.pct(lane.endAge || 0);
  const width = Math.max(0, right - left);
  // THE SEGMENT FLOOR IS `atoms/meterWidth`'s, not one invented here — a span that exists must be
  // visible. Measured on the live records: a run that opened 1h27m ago and closed 1h23m ago is
  // 0.46% of the track, which is under three pixels and says nothing about something that is not
  // nothing. `nonZero` is the honest half of it: a single dial has GENUINELY no extent, so it keeps
  // a floor of zero and lets its pip carry it.
  //
  // The floor grows a span rightward, and that is safe here rather than lucky: the log axis has its
  // highest resolution at the now edge (one minute is ~6% of the track there), so a span narrow
  // enough to hit the floor is by construction nowhere near it.
  const style = { left: `${left}%`, ...pctStyle(width, { nonZero: lane.hasSpan }) };
  return (
    <div className={`lt-lane lt-lane--${lane.group}${open ? " lt-lane--open" : ""}`}>
      <button
        type="button"
        className="lt-lane__press"
        aria-expanded={open}
        aria-label={`${lane.name} — ${lane.facts.join(" · ")}`}
        onClick={() => onToggle(lane.key)}
      >
        <span className="lt-lane__label">
          <span className="lt-lane__name">{lane.name}</span>
          <span className="lt-lane__sub">{lane.sub}</span>
        </span>

        <span className="lt-lane__track">
          {lane.undated ? (
            <span className="lt-lane__undated">no moment in the record — nothing to place</span>
          ) : (
            <span
              className={`lt-span lt-span--${lane.group}${lane.reachesNow ? " lt-span--now" : ""}${
                lane.hasSpan ? "" : " lt-span--point"
              }`}
              style={style}
              data-start-age={lane.startAge}
              data-end-age={lane.endAge}
              data-reaches-now={lane.reachesNow ? "yes" : "no"}
            >
              <i className="lt-span__entry" />
              {lane.reachesNow ? <i className="lt-span__edge" /> : <i className="lt-span__last" />}
            </span>
          )}
        </span>

        <span className="lt-lane__facts">
          {lane.facts.map((f) => (
            <span className="lt-fact" key={f}>
              {f}
            </span>
          ))}
        </span>
      </button>
      {open ? <Detail lane={lane} now={now} /> : null}
    </div>
  );
};

const Band = ({ band, ruler, now, paths, openKey, onToggle, extra }) => {
  const copy = BAND[band.id];
  const state = recordState(band.source, band.lanes.length);
  return (
    <div className={`lt-band lt-band--${band.id} lt-band--${state}`}>
      <div className="lt-band__head">
        <span className="lt-band__word">{copy.word}</span>
        <span className="lt-band__count">
          {band.count} {copy.unit}
          {band.count === 1 ? "" : "s"}
        </span>
        <span className="lt-band__record" title={copy.record}>
          off {copy.recordName}
        </span>
        {extra}
      </div>

      {state === "ok" ? null : (
        <p className={`lt-record lt-record--${state}`} role="note">
          {state === "unknown" ? "The answer carried no record state for this band, so nothing here can be vouched for." : copy[state]}
        </p>
      )}
      {paths && band.source ? (
        <code className="lt-band__path">{band.source.file || band.source.dir}</code>
      ) : null}

      {band.lanes.length ? (
        <div className="lt-lanes">
          <span className="lt-grid" aria-hidden="true">
            {ruler.ticks.map((t) => (
              <i key={t.label} className={`lt-grid__line${t.now ? " lt-grid__line--now" : ""}`} style={{ left: `${t.pct}%` }} />
            ))}
          </span>
          {band.lanes.map((lane) => (
            <Lane key={lane.key} lane={lane} ruler={ruler} now={now} open={openKey === lane.key} onToggle={onToggle} />
          ))}
        </div>
      ) : null}
    </div>
  );
};

export default function LoadedTenancy({ agent }) {
  const [res, setRes] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | nodoor | failed
  const [windowIdx, setWindowIdx] = useState(0);
  const [openKey, setOpenKey] = useState(null);
  const [paths, setPaths] = useState(false);

  // ── THE ONE DOOR ─────────────────────────────────────────────────────────────────────────────
  // `agent` is a slot string and may be null before a selection exists. With no selection the door
  // would happily answer across every agent, but the surface word is per-agent — rows attributed to
  // nobody is a worse answer than no rows — so nothing is asked until there is a slot to ask about.
  const span = WINDOWS[windowIdx][1];
  useEffect(() => {
    if (!agent) return undefined;
    const hub = getAgent();
    if (!hub || typeof hub.loadedRows !== "function") {
      setState("nodoor");
      return undefined;
    }
    let alive = true;
    setState((s) => (s === "ready" ? s : "loading"));
    const read = () =>
      Promise.resolve(hub.loadedRows({ agent, since: span ? Date.now() - span : undefined }))
        .then((answer) => {
          if (!alive) return;
          if (!answer || typeof answer !== "object") {
            setState("failed");
            return;
          }
          setRes(answer);
          setState("ready");
        })
        .catch(() => {
          // A read that fails after one succeeded leaves the last answer standing rather than
          // blanking a surface he is mid-read of; the first failure is the one that must say so.
          if (alive) setState((s) => (s === "ready" ? s : "failed"));
        });
    read();
    const timer = setInterval(read, REREAD_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [agent, span]);

  const { bands, maxAge } = useMemo(() => buildBands(res), [res]);
  const ruler = useMemo(() => makeRuler(maxAge), [maxAge]);
  const toggle = useCallback((key) => setOpenKey((k) => (k === key ? null : key)), []);

  const now = res ? Number(res.now) || Date.now() : Date.now();
  const counts = (res && res.counts) || { held: 0, touched: 0, skills: 0, alsoHeld: 0, tornDialLines: 0 };
  const held = bands.find((b) => b.id === "held");
  const concepts = bands.find((b) => b.id === "concepts");
  const skills = bands.find((b) => b.id === "skills");

  // ── THE ANSWERS THAT ARE NOT ROWS, AND ARE NOT EACH OTHER ────────────────────────────────────
  if (!agent)
    return (
      <div className="lt lt--msg lt--noagent">
        <b>No agent is selected.</b>
        <p>
          Loaded is per-agent — every row is attributed to the slot that holds or touched it. Pick an agent and its context
          is read; nothing is asked of the hub until there is a slot to ask about.
        </p>
      </div>
    );
  if (state === "nodoor")
    return (
      <div className="lt lt--msg lt--nodoor">
        <b>The loaded-rows door is not attached to this window.</b>
        <p>
          <code>Agent.loadedRows</code> is the hub&apos;s read-only reader over the three context records. Without the hub
          there is nothing to read, and this surface has no second path to invent one from.
        </p>
      </div>
    );
  if (state === "failed")
    return (
      <div className="lt lt--msg lt--failed">
        <b>The door was reached and the read did not come back.</b>
        <p>
          That is not an empty context — nothing has been counted, so nothing should be believed about what{" "}
          <code>{agent}</code> is running on. The three records each report their own readability, and none of them got to.
        </p>
      </div>
    );
  if (state === "loading" || !res) return <div className="lt lt--msg lt--loading">reading {agent}&apos;s context records…</div>;

  return (
    <div className="lt">
      {/* THE HEAD — the surface word, the slot, and the census the DOOR shipped rather than one
          recounted here, so the strip cannot disagree with the lanes under it. */}
      <div className="lt-head">
        <div className="lt-head__word">
          <span className="lt-head__loaded">Loaded</span>
          <span className="lt-head__agent">{res.agent || agent}</span>
        </div>

        <div className="lt-head__census">
          <span className="lt-census lt-census--held">
            <b>{counts.held}</b> held
          </span>
          <span className="lt-census lt-census--touched">
            <b>{counts.touched + counts.skills}</b> touched
          </span>
          {counts.alsoHeld ? (
            <span className="lt-census lt-census--absorbed" title="a concept sits in one group, never both">
              <b>{counts.alsoHeld}</b> absorbed by the held set
            </span>
          ) : null}
          {counts.tornDialLines ? (
            <span className="lt-census lt-census--torn" title="lines the dial log held that could not be parsed">
              <b>{counts.tornDialLines}</b> torn dial line{counts.tornDialLines === 1 ? "" : "s"} — counted, not hidden
            </span>
          ) : null}
        </div>

        <div className="lt-head__controls">
          <span className="lt-windows" role="group" aria-label="since — a floor on the touched halves">
            <span className="lt-windows__word" title="the door's `since` is a floor on the touched halves only — a hold is standing or it is not, so no floor applies to it">
              since
            </span>
            {WINDOWS.map(([label], i) => (
              <button
                key={label}
                type="button"
                className={`lt-win${i === windowIdx ? " lt-win--on" : ""}`}
                aria-pressed={i === windowIdx}
                onClick={() => setWindowIdx(i)}
              >
                {label}
              </button>
            ))}
          </span>
          <button
            type="button"
            className={`lt-win lt-win--wide${paths ? " lt-win--on" : ""}`}
            aria-pressed={paths}
            onClick={() => setPaths((p) => !p)}
          >
            records
          </button>
        </div>
      </div>

      {/* THE RULER — one axis for every lane below it, so the two halves are compared and not just
          listed. Every tick is a named duration; there is no unlabelled gradation to read a scale
          into. Now is the right edge. */}
      <div className="lt-ruler">
        <span className="lt-ruler__gutter">age at entry</span>
        <span className="lt-ruler__track">
          {ruler.ticks
            .slice()
            .reverse()
            .map((t) => (
              <span key={t.label} className={`lt-tick${t.now ? " lt-tick--now" : ""}`} style={{ left: `${t.pct}%` }}>
                {t.label}
              </span>
            ))}
        </span>
        <span className="lt-ruler__gutter lt-ruler__gutter--right">the raw facts</span>
      </div>

      <div className="lt-registers">
        <section className="lt-register lt-register--standing" aria-label="held — the standing half">
          <h4 className="lt-register__head">
            <span className="lt-register__word">held</span>
            <span className="lt-register__reads">
              the standing half — present in the agent&apos;s composed loop context for as long as its run is open, and it
              survives a compaction
            </span>
          </h4>
          {held ? <Band band={held} ruler={ruler} now={now} paths={paths} openKey={openKey} onToggle={toggle} /> : null}
        </section>

        <section className="lt-register lt-register--mortal" aria-label="touched — the mortal half">
          <h4 className="lt-register__head">
            <span className="lt-register__word">touched</span>
            <span className="lt-register__reads">
              the mortal half — what was dialed as concept or absorbed as procedure, living inside one conversation
            </span>
          </h4>
          {concepts ? (
            <Band
              band={concepts}
              ruler={ruler}
              now={now}
              paths={paths}
              openKey={openKey}
              onToggle={toggle}
              extra={
                counts.alsoHeld ? (
                  <span className="lt-band__note">
                    {counts.alsoHeld} row{counts.alsoHeld === 1 ? "" : "s"} the held set absorbed
                  </span>
                ) : null
              }
            />
          ) : null}
          {skills ? <Band band={skills} ruler={ruler} now={now} paths={paths} openKey={openKey} onToggle={toggle} /> : null}
        </section>
      </div>

      {/* THE LEGEND AND THE BOUND. The legend is here because the geometry carries an argument and
          an argument nobody can read is decoration. The bound is here because the absence of a score
          is a DECISION he made, and a decision that leaves no trace on the surface it shaped gets
          re-litigated by the next person who thinks a traffic light would be nice. */}
      <div className="lt-foot">
        <ul className="lt-legend">
          <li>
            <span className="lt-key lt-key--held" /> a <b>held</b> span runs from the moment it entered to the{" "}
            <b>now edge</b> — it is still in the loop.
          </li>
          <li>
            <span className="lt-key lt-key--skill-open" /> an <b>open</b> skill run reaches the edge too: a procedure
            still being walked.
          </li>
          <li>
            <span className="lt-key lt-key--skill" /> a <b>closed</b> run stops at its last write, because that is where
            it stopped.
          </li>
          <li>
            <span className="lt-key lt-key--concept" /> a <b>dialed</b> concept is one instant, with a hairline back to
            its first touch where a re-dial refreshed it. It never reaches the edge — nothing is keeping it there.
          </li>
        </ul>
        <p className="lt-bound">
          No row carries a derived score. Position is the timestamp rendered and nothing on this surface takes colour from
          age — tone says which record a row came from and whether its run is open, both of which are facts the door
          shipped. The door returns <code>score: null</code>, and this surface is the first thing producing the data a
          curve would need. Read at <b>{clockOf(now)}</b>, re-read every {REREAD_MS / 1000}s.
        </p>
      </div>
    </div>
  );
}
