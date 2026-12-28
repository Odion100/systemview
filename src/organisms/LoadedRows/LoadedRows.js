// LOADED, AS ROWS — a sibling presentation of the Loaded Context surface, built for scanning.
//
// Same door as LoadedTenancy — `Agent.loadedRows({ agent, since })`, read in exactly one place,
// nothing here writes — and the same honesty rules, carried over whole:
//
//   · grey comes off the door's `lost` boolean and is NEVER recomputed from an age,
//   · a held row carries no `lost` field and so carries no attribute — absent, never "no",
//   · the two ways there is no cliff are two different sentences, and `told: false` is a third,
//   · a `since` floor newer than the cliff is said out loud, because then nothing CAN grey,
//   · a genuine zero in the compaction's cost is a number and renders as one,
//   · the staleness equation lives in gauge.js and is read through its one export, never re-typed.
//
// WHAT IS DIFFERENT IS THE CENTER OF GRAVITY. The tenancy ledger argues by geometry: three bands,
// one axis, spans reaching (or not reaching) the now edge. This surface argues by ORDER: every
// hold, dial and skill run is ONE ROW in ONE list, sorted by age at entry with the newest on top,
// so the eye sweeps everything the agent is standing on in a single pass. The registers' identities
// stay legible — each row wears its register's word (`relevant concepts`, `loaded skills`,
// `context`) as a chip — but nothing is split into bands to be read twice.
//
// THE CLIFF IS A DIVIDER IN THE SORT ORDER. The compaction is an event with an age, and in a list
// ordered by age an event IS a position between two rows — so the rule the ledger drops through its
// lanes becomes a divider row drawn where the compaction falls in the order. Everything above it
// entered after the summary; everything below it entered before. The asymmetry survives the
// translation: a held row sorts below the divider and stays ungreyed there, because holding is how
// a dial survives a compaction, and a mortal row ABOVE the divider can still be grey when the door
// says so — the divider is placed by time, the grey is the door's verdict, and this surface never
// resolves one into the other.
//
// THE PER-ROW GAUGE is this variation's one addition: each dated row shows its own reading off the
// exported `staleGauge` — the λ-weighted share of the window's cost that accrued since its payload
// last landed, plus its own trajectory as a chip-sized sparkline. The mapping decision (and why a
// reading at p_now = 1 would be degenerate) is stated in rows.js where the composition lives. The
// chip takes no colour from its value: it is drawn in the same faint tone for every row, because a
// colour ramp is a traffic light with the number taken off, and the measured rulings on the ledger
// still bind this sibling — tone says which record a row came from, whether its run is open, and
// whether the door marked it lost. Nothing else.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { getAgent } from "../../utils/hub";
import { cliffMark, recordState } from "../LoadedTenancy/lanes";
import RowText from "../LoadedTenancy/RowText";
import { humanAge, clockOf, MOMENT_KEYS, DURATION_KEYS, HOUR, DAY } from "../LoadedTenancy/ruler";
import { interleave, deliveryAge, gaugeReading, trajectory } from "./rows";
import "./styles.scss";

// The records are written continuously while an agent works; a stale copy is how a surface stops
// reflecting a live session. Same cadence as the ledger, for the same reason.
const REREAD_MS = 15000;

// The door's `since` is a floor on the touched halves only — a hold is standing or it is not.
const WINDOWS = [
  ["all", 0],
  ["24h", DAY],
  ["6h", 6 * HOUR],
  ["1h", HOUR],
];

// THE REGISTER EACH ROW BELONGS TO — the words are his, and each row wears its own so the identity
// survives the interleave. Keyed by the lane's `group`, which is the record it came from.
const GROUP = {
  held: { word: "relevant concepts", reads: "standing — it survives a compaction" },
  skill: { word: "loaded skills", reads: "a procedure absorbed whole — its record resumes, its prose does not" },
  concept: { word: "context", reads: "mortal — dialed, living inside one conversation" },
};

// THE THREE RECORDS, each with the four things it can be saying. "Readable and empty" is not
// "absent" is not "unreadable", and an empty register with a reason is a finished register — on
// this surface the reason lives in the sources strip, because an interleaved list has no empty band
// to carry it.
const REGISTER = {
  held: {
    word: "relevant concepts",
    record: "~/.autobot/context/concept-holds.json",
    recordName: "the holds file",
    unit: "hold",
    absent:
      "No holds file exists. That is the ORDINARY state and not a breakage: a hold rides a worklist, so a machine with no sourced run open has never written the file. Nothing is held.",
    empty: "The holds file is readable and carries no hold for this agent.",
    unreadable:
      "The holds file could not be read. That is a different fact from nothing being held — nothing has been counted here.",
  },
  skills: {
    word: "loaded skills",
    record: "~/.autobot/worklists/",
    recordName: "the run records",
    unit: "skill run",
    absent: "The worklists directory does not exist. No run has ever been opened on this machine, so no skill has been taken up.",
    empty: "The worklists directory is readable and holds no run sourced to a skill for this agent inside the window.",
    unreadable: "The worklists directory could not be read. Nothing has been counted from it.",
  },
  concepts: {
    word: "context",
    record: "~/.autobot/context/concept-usage.jsonl",
    recordName: "the dial log",
    unit: "dialed concept",
    absent: "The dial log does not exist yet. The file is absent, which means no concept has ever been dialed on this machine.",
    empty: "The dial log is readable and carries no dial by this agent inside the window.",
    unreadable: "The dial log could not be read. Nothing has been counted from it, so the emptiness below means nothing at all.",
  },
};

// THE FOURTH RECORD — the call ledger, which fails independently of the other three.
const CLIFF = {
  record: "~/.autobot/logs/calls-YYYY-MM-DD.jsonl",
  recordName: "the call ledger",
  unreadable:
    "The call ledger could not be read. Nothing has been counted from it, so the lack of a divider below means nothing at all — no row on this surface should be read as having survived anything.",
  unknown: "The answer carried no record state for the call ledger, so the cliff cannot be vouched for either way.",
  untold:
    "This answer carries no cliff at all — the door reported none, so nothing here is a statement about compaction. The greying is the door's own `lost` field and there is none in this answer to read.",
};

// WHAT A GREY ROW IS, PER GROUP — the words that make the grey a re-dial list rather than a mood.
const LOST_SAYS = {
  concept: "lost at the cliff — a re-dial reloads it",
  skill: "lost at the cliff — the run resumes, its prose does not",
};

// WHY IT COMPACTED, in its own terms rather than a raw token.
const TRIGGER_SAYS = {
  manual: "asked for, not forced — this one was deliberate",
  auto: "forced — the valve compacted when the window filled",
};

// A token count, grouped and locale-pinned; `null` is the door not having said and prints as the
// same em-dash every unsaid field uses. `typeof`, not truthiness — a genuine 0 is a number.
const tokens = (n) => (typeof n === "number" && Number.isFinite(n) ? n.toLocaleString("en-US") : "—");

// λ — THE SAME DIAL, THE SAME KEY. The storage key is the SURFACE's, not a component's
// (`sv-loaded-context-lambda`, named in LoadedTenancy and adopted here as-is), so flipping between
// the two presentations keeps the knob where he left it, and the scheduler reads one value.
const LAMBDA_KEY = "sv-loaded-context-lambda";
const LAMBDA_DEFAULT = 3;
// The same range as the ledger's dial — one range everywhere, because the FILE is one home: a
// floor of 0.5 here would reject a −3 the tenancy dial legitimately wrote, and two presentations
// would disagree about one number. The gauge handles the whole span natively.
const LAMBDA_MIN = -6;
const LAMBDA_MAX = 6;

const readLambda = () => {
  try {
    // ABSENT IS NOT ZERO. `Number(JSON.parse(null))` is 0, and with λ's range now including 0 (it
    // bends both ways), an empty key would silently read as the linear curve instead of the default.
    const stored = window.localStorage.getItem(LAMBDA_KEY);
    if (stored === null) return LAMBDA_DEFAULT;
    const raw = Number(JSON.parse(stored));
    if (Number.isFinite(raw) && raw >= LAMBDA_MIN && raw <= LAMBDA_MAX) return raw;
  } catch {
    /* storage off — the default stands */
  }
  return LAMBDA_DEFAULT;
};

const valueOf = (key, v, now) => {
  if (v === null || v === undefined || v === "") return "—";
  if (Array.isArray(v)) return v.length ? v.join(", ") : "(none)";
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (MOMENT_KEYS.includes(key)) return `${clockOf(v)}  ·  ${humanAge(now - Number(v))} ago`;
  if (DURATION_KEYS.includes(key)) return humanAge(v);
  return String(v);
};

// THE DETAIL IS DRIVEN OFF THE ROW OBJECT'S OWN KEYS, never off a list written here — a field the
// door gains shows up without this component being taught, and what is printed IS the record.
const Detail = ({ lane, now }) => (
  <dl className="lr-detail">
    {Object.entries(lane.row)
      .filter(([k]) => k !== "kind")
      .map(([k, v]) => (
        <div className="lr-detail__pair" key={k}>
          <dt>{k}</dt>
          <dd>{valueOf(k, v, now)}</dd>
        </div>
      ))}
  </dl>
);

// THE CHIP — one row's own reading and trajectory, both off the exported gauge. One faint tone for
// every row whatever the value reads: the number is information, a colour for it would be a verdict.
const GaugeChip = ({ lambda, reading }) => (
  <span className="lr-gauge" data-pd={reading.pd.toFixed(4)} data-share={reading.share.toFixed(4)} title="the λ-weighted share of the window's cost accrued since this row's payload last landed — read off staleGauge, steered by λ">
    <svg className="lr-gauge__spark" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <polyline className="lr-gauge__path" points={trajectory(lambda, reading.pd)} data-lambda={lambda} />
    </svg>
    <b className="lr-gauge__share">{reading.share.toFixed(2)}</b>
  </span>
);

const Row = ({ lane, now, lambda, cliffAgoMs, open, onToggle, agent }) => {
  const g = GROUP[lane.group];
  const says = lane.lost ? LOST_SAYS[lane.group] : null;
  // A HELD LANE CARRIES NO `lost` AND SO CARRIES NO ATTRIBUTE — undefined, never "no".
  const lostAttr = lane.lost === undefined ? undefined : lane.lost ? "yes" : "no";
  const reading = lane.undated ? null : gaugeReading(lambda, cliffAgoMs, deliveryAge(lane));
  return (
    <div className={`lr-row lr-row--${lane.group}${open ? " lr-row--open" : ""}${lane.lost ? " lr-row--lost" : ""}${lane.reachesNow ? " lr-row--now" : ""}`}>
      <button
        type="button"
        className="lr-row__press"
        aria-expanded={open}
        aria-label={`${lane.name} — ${g.word} · ${[...lane.facts, says].filter(Boolean).join(" · ")}`}
        onClick={() => onToggle(lane.key)}
        data-group={lane.group}
        data-reaches-now={lane.reachesNow ? "yes" : "no"}
        data-lost={lostAttr}
      >
        <span className={`lr-chip lr-chip--${lane.group}`} title={g.reads}>
          {g.word}
        </span>
        <span className="lr-row__who">
          <span className="lr-row__name">{lane.name}</span>
          <span className="lr-row__sub">{lane.sub}</span>
        </span>
        <span className="lr-row__age" title="age at entry — when this came into the context">
          {lane.undated ? "—" : humanAge(lane.startAge)}
        </span>
        <span className="lr-row__gauge">{reading ? <GaugeChip lambda={lambda} reading={reading} /> : null}</span>
        <span className="lr-row__facts">
          {lane.facts.map((f) => (
            <span className="lr-fact" key={f}>
              {f}
            </span>
          ))}
          {says ? <span className="lr-fact lr-fact--lost">{says}</span> : null}
          {lane.reachesNow ? <i className="lr-row__edge" title="flush to now — still in the loop" /> : null}
        </span>
      </button>
      {open ? (
        <>
          <Detail lane={lane} now={now} />
          {/* §F2 — the text the agent got, beside the detail rather than inside it (the detail is
              the row's own keys, and a guard pins that). */}
          {lane.row && lane.row.kind === "concept" ? <RowText row={lane.row} agent={agent} /> : null}
        </>
      ) : null}
    </div>
  );
};

export default function LoadedRows({ agent }) {
  const [res, setRes] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | nodoor | failed
  const [windowIdx, setWindowIdx] = useState(0);
  const [openKey, setOpenKey] = useState(null);
  const [paths, setPaths] = useState(false);
  // λ's stored value is only the SEED — its home is the staleness file, read through the door on
  // mount and written through on every turn (RFC-100 slice 7); the localStorage write is retired.
  const [lambda, setLambda] = useState(readLambda);
  useEffect(() => {
    const hub = getAgent();
    if (!hub || typeof hub.staleness !== "function") return undefined;
    let alive = true;
    Promise.resolve(hub.staleness({}))
      .then((r) => {
        if (!alive || !r || typeof r.lambda !== "number") return;
        if (Number.isFinite(r.lambda) && r.lambda >= LAMBDA_MIN && r.lambda <= LAMBDA_MAX) setLambda(r.lambda);
      })
      .catch(() => {
        /* hub down — the seeded value stands */
      });
    return () => {
      alive = false;
    };
  }, []);
  const turnLambda = useCallback((v) => {
    setLambda(v);
    const hub = getAgent();
    if (hub && typeof hub.staleness === "function") {
      Promise.resolve(hub.staleness({ lambda: v })).catch(() => {});
    }
  }, []);

  // ── THE ONE DOOR — nothing is asked until there is a slot to ask about. ─────────────────────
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
          // A read that fails after one succeeded leaves the last answer standing.
          if (alive) setState((s) => (s === "ready" ? s : "failed"));
        });
    read();
    const timer = setInterval(read, REREAD_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [agent, span]);

  const { rows, undated, bands } = useMemo(() => interleave(res), [res]);
  const cliff = useMemo(() => cliffMark(res), [res]);
  const toggle = useCallback((key) => setOpenKey((k) => (k === key ? null : key)), []);

  const now = res ? Number(res.now) || Date.now() : Date.now();
  const counts = (res && res.counts) || { held: 0, touched: 0, skills: 0, alsoHeld: 0, tornDialLines: 0, lost: 0 };
  // THE SAME TRAP THE LEDGER NAMES: a `since` floor newer than the cliff means every row in the
  // answer entered after it, nothing can grey, and a reader who has just learned the grey is the
  // re-dial list would read "nothing was lost" off a window he chose.
  const floorAfterCliff = cliff.at !== null && span > 0 && cliff.agoMs > span;

  // WHERE THE DIVIDER FALLS IN THE ORDER. Rows are sorted newest entry first, so the compaction —
  // an event with an age — sits before the first row that entered EARLIER than it did. Placed by
  // time; the grey stays the door's verdict, and the two are allowed to disagree on this surface
  // exactly as the rule and the `lost` field are allowed to on the ledger.
  const dividerIdx = cliff.at === null ? -1 : rows.findIndex((l) => l.startAge > cliff.agoMs);

  if (!agent)
    return (
      <div className="lr lr--msg lr--noagent">
        <b>No agent is selected.</b>
        <p>
          Loaded is per-agent — every row is attributed to the slot that holds or touched it. Pick an agent and its context
          is read; nothing is asked of the hub until there is a slot to ask about.
        </p>
      </div>
    );
  if (state === "nodoor")
    return (
      <div className="lr lr--msg lr--nodoor">
        <b>The loaded-rows door is not attached to this window.</b>
        <p>
          <code>Agent.loadedRows</code> is the hub&apos;s read-only reader over the three context records. Without the hub
          there is nothing to read, and this surface has no second path to invent one from.
        </p>
      </div>
    );
  if (state === "failed")
    return (
      <div className="lr lr--msg lr--failed">
        <b>The door was reached and the read did not come back.</b>
        <p>
          That is not an empty context — nothing has been counted, so nothing should be believed about what{" "}
          <code>{agent}</code> is running on. The three records each report their own readability, and none of them got to.
        </p>
      </div>
    );
  if (state === "loading" || !res) return <div className="lr lr--msg lr--loading">reading {agent}&apos;s context records…</div>;

  const divider =
    cliff.at === null ? null : (
      <div className="lr-divider" role="note" aria-label={`compaction, ${humanAge(cliff.agoMs)} ago`}>
        <i className="lr-divider__rule" />
        <span className="lr-divider__word">compaction</span>
        <b className="lr-divider__ago">{humanAge(cliff.agoMs)} ago</b>
        <span className="lr-divider__reads">rows below entered before the summary — grey is the door&apos;s verdict, per row</span>
        <i className="lr-divider__rule" />
      </div>
    );

  const rowEl = (lane) => (
    <Row key={lane.key} lane={lane} now={now} lambda={lambda} cliffAgoMs={cliff.agoMs} open={openKey === lane.key} onToggle={toggle} agent={agent} />
  );

  return (
    <div className="lr">
      {/* THE HEAD — the surface word, the slot, and the census the DOOR shipped. */}
      <div className="lr-head">
        <div className="lr-head__word">
          <span className="lr-head__loaded">Loaded</span>
          <span className="lr-head__agent">{res.agent || agent}</span>
        </div>

        <div className="lr-head__census">
          <span className="lr-census lr-census--held">
            <b>{counts.held}</b> held
          </span>
          <span className="lr-census lr-census--touched">
            <b>{counts.touched + counts.skills}</b> touched
          </span>
          {/* Only where a cliff exists to have cost it — "0 lost" beside no mark would read as a
              compaction that cost nothing. With a mark, zero is a real answer. */}
          {cliff.at === null ? null : (
            <span className="lr-census lr-census--lost" title="touched rows that entered before the last compaction">
              <b>{counts.lost || 0}</b> lost at the cliff
            </span>
          )}
          {cliff.at !== null && cliff.cost && cliff.cost.freed !== null ? (
            <span className="lr-census lr-census--freed" title="tokens the compaction freed — the door's own figure, not one recomputed here">
              <b>{tokens(cliff.cost.freed)}</b> tokens freed
            </span>
          ) : null}
          {counts.alsoHeld ? (
            <span className="lr-census lr-census--absorbed" title="a concept sits in one group, never both">
              <b>{counts.alsoHeld}</b> absorbed by the relevant concepts
            </span>
          ) : null}
          {counts.tornDialLines ? (
            <span className="lr-census lr-census--torn" title="lines the dial log held that could not be parsed">
              <b>{counts.tornDialLines}</b> torn dial line{counts.tornDialLines === 1 ? "" : "s"} — counted, not hidden
            </span>
          ) : null}
        </div>

        <div className="lr-head__controls">
          <span className="lr-windows" role="group" aria-label="since — a floor on the touched halves">
            <span className="lr-windows__word" title="the door's `since` is a floor on the touched halves only — a hold is standing or it is not, so no floor applies to it">
              since
            </span>
            {WINDOWS.map(([label], i) => (
              <button
                key={label}
                type="button"
                className={`lr-win${i === windowIdx ? " lr-win--on" : ""}`}
                aria-pressed={i === windowIdx}
                onClick={() => setWindowIdx(i)}
              >
                {label}
              </button>
            ))}
          </span>
          <button
            type="button"
            className={`lr-win lr-win--wide${paths ? " lr-win--on" : ""}`}
            aria-pressed={paths}
            onClick={() => setPaths((p) => !p)}
          >
            records
          </button>
          {/* THE SAME λ — the one knob of c(p) = e^(λp), stored under the surface's key so the
              ledger, this list and one day the scheduler all read a single value. */}
          <span className="lr-lambda" title="λ — the cost curve's steepness: c(p) = e^(λp). Turning it re-reads every chip.">
            <label className="lr-lambda__word" htmlFor="lr-lambda-dial">
              λ
            </label>
            <input
              id="lr-lambda-dial"
              className="lr-lambda__dial"
              type="range"
              min={LAMBDA_MIN}
              max={LAMBDA_MAX}
              step="0.5"
              value={lambda}
              aria-label="λ — steepness of the cost curve"
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v)) turnLambda(Math.max(LAMBDA_MIN, Math.min(LAMBDA_MAX, v)));
              }}
            />
            <span className="lr-lambda__value">{lambda}</span>
          </span>
        </div>
      </div>

      {/* THE SOURCES STRIP — three registers, four possible answers each, kept apart. An interleaved
          list has no empty band to carry a record's reason, so the reasons live here, one line per
          register, and an empty register with a reason is a finished register. */}
      <div className="lr-sources">
        {["held", "skills", "concepts"].map((id) => {
          const band = bands.find((b) => b.id === id);
          if (!band) return null;
          const copy = REGISTER[id];
          const st = recordState(band.source, band.lanes.length);
          return (
            <div key={id} className={`lr-source lr-source--${id} lr-source--${st}`}>
              <span className={`lr-chip lr-chip--${id === "held" ? "held" : id === "skills" ? "skill" : "concept"}`}>{copy.word}</span>
              <span className="lr-source__count">
                {band.count} {copy.unit}
                {band.count === 1 ? "" : "s"}
              </span>
              <span className="lr-source__record" title={copy.record}>
                off {copy.recordName}
              </span>
              {paths && band.source ? <code className="lr-source__path">{band.source.file || band.source.dir}</code> : null}
              {st === "ok" ? null : (
                <p className={`lr-record lr-record--${st}`} role="note">
                  {st === "unknown" ? "The answer carried no record state for this register, so nothing here can be vouched for." : copy[st]}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* THE LIST — every row on one order, the divider dropped where the compaction falls in it. */}
      <div className="lr-list">
        <div className="lr-list__head" aria-hidden="true">
          <span className="lr-list__col">register</span>
          <span className="lr-list__col">row</span>
          <span className="lr-list__col lr-list__col--age">entered</span>
          <span className="lr-list__col">gauge</span>
          <span className="lr-list__col lr-list__col--right">the raw facts</span>
        </div>

        {rows.length === 0 && undated.length === 0 ? (
          <p className="lr-list__none">No rows in the window — each register above says what its record said about that.</p>
        ) : null}

        {dividerIdx === 0 ? divider : null}
        {rows.map((lane, i) => (
          <React.Fragment key={lane.key}>
            {i > 0 && i === dividerIdx ? divider : null}
            {rowEl(lane)}
          </React.Fragment>
        ))}
        {cliff.at !== null && dividerIdx === -1 ? divider : null}

        {undated.length ? (
          <div className="lr-undated">
            <p className="lr-undated__word" role="note">
              no moment in the record — nothing to place: these rows carry no entry moment, and slotting them into an order
              built out of moments would invent the one fact their record did not say.
            </p>
            {undated.map(rowEl)}
          </div>
        ) : null}
      </div>

      {/* THE CLIFF'S OWN ACCOUNT — everything about the compaction that is not a position in the
          list: when, in which session, what it cost, and the absences kept apart. */}
      <div className={`lr-cliff lr-cliff--${cliff.at !== null ? "marked" : cliff.told ? cliff.state : "untold"}`}>
        <div className="lr-cliff__line">
          <span className="lr-cliff__word">the cliff</span>
          {cliff.at === null ? <span className="lr-cliff__none">no divider to draw — nothing above is greyed</span> : null}
          <span className="lr-cliff__record" title={CLIFF.record}>
            off {CLIFF.recordName}
          </span>
        </div>
        {paths && res.sources && res.sources.compactions ? <code className="lr-source__path">{res.sources.compactions.dir}</code> : null}

        {cliff.at !== null ? (
          <p className="lr-cliff__reads">
            This agent last compacted at <b>{clockOf(cliff.at)}</b>
            {cliff.session ? (
              <>
                , in session <code>{cliff.session}</code>
              </>
            ) : (
              <> in a session the row did not name</>
            )}
            . Every <b>mortal</b> row that entered before it was in the conversation a summary replaced — it is greyed
            wherever it sits, and the grey rows are the re-dial list. A <b>standing</b> row sorts below the divider and
            never greys, because holding is how a dial survives a compaction: it carries no <code>lost</code> field to be
            true. {cliff.count} mark{cliff.count === 1 ? "" : "s"} in the retained window
            {cliff.trackedSince ? (
              <>
                , which reaches back to <b>{cliff.trackedSince}</b>
              </>
            ) : null}
            .
          </p>
        ) : null}

        {/* THE TWO ABSENCES, KEPT APART — "none since the oldest retained day" is not "never". */}
        {cliff.told && cliff.at === null && cliff.state === "empty" ? (
          <p className="lr-cliff__reads" role="note">
            {cliff.trackedSince ? (
              <>
                No compaction mark for <code>{res.agent || agent}</code> in the retained window — which is NOT the same
                fact as never having compacted. The ledger drops a swept day whole, and what is still on disk begins at{" "}
                <b>{cliff.trackedSince}</b>; read this as <i>none since {cliff.trackedSince}</i>, because about anything
                older the record cannot speak.
              </>
            ) : (
              <>
                No compaction mark, and no ledger day on disk that could have carried one — <code>trackedSince</code> is
                null. So this surface cannot tell never-compacted from the-days-that-held-it-were-swept, and it is not
                going to pick one.
              </>
            )}
          </p>
        ) : null}

        {cliff.told && cliff.at === null && cliff.state !== "empty" ? (
          <p className={`lr-record lr-record--${cliff.state}`} role="note">
            {cliff.state === "absent"
              ? "The call ledger directory does not exist. No day of calls has ever been written on this machine, so no compaction could have been recorded — which is a statement about the RECORD and not about whether this agent has ever compacted."
              : CLIFF[cliff.state]}
          </p>
        ) : null}

        {cliff.told ? null : (
          <p className="lr-record lr-record--untold" role="note">
            {CLIFF.untold}
          </p>
        )}

        {floorAfterCliff ? (
          <p className="lr-cliff__floor" role="note">
            The <b>since</b> floor ({WINDOWS[windowIdx][0]}) is newer than the cliff, so every row in this answer entered
            after it and none of them can be grey. That is the window, not the compaction — widen it to <b>all</b> to see
            what the compaction actually cost.
          </p>
        ) : null}

        {/* THE ARITHMETIC — the two numbers beside their difference, so the subtraction can be
            redone against the record. `!== null`, never truthiness: zero freed is an answer. */}
        {cliff.at !== null ? (
          <p className="lr-cliff__cost">
            What it cost in tokens:{" "}
            {cliff.cost === null ? (
              <>
                not on this row. The record CAN carry it — the compaction row has kept the counts its event declared since
                autobot G-119 — and this row has none, for one of two reasons the row itself cannot tell apart:{" "}
                <i>{cliff.costAbsent || "the row carries no counts and gives no reason for having none"}</i>. Stated rather
                than guessed: a number invented at this spot would be the one thing on this surface that nothing stands
                behind.
              </>
            ) : (
              <>
                <b>{tokens(cliff.cost.preTokens)}</b> before it, <b>{tokens(cliff.cost.postTokens)}</b> after it, and{" "}
                <b>{tokens(cliff.cost.freed)}</b> freed. The difference is given BESIDE the two numbers it came from and
                never instead of them, so the subtraction can be redone against the record rather than taken on trust.{" "}
                {cliff.cost.trigger ? (
                  <>
                    It was <b>{cliff.cost.trigger}</b> — {TRIGGER_SAYS[cliff.cost.trigger]}.
                  </>
                ) : (
                  <>The row named no trigger, so whether it was asked for or forced is not something this says.</>
                )}
              </>
            )}
          </p>
        ) : null}
      </div>

      {/* THE BOUND, WRITTEN WHERE IT WAS OBEYED. */}
      <div className="lr-foot">
        <p className="lr-bound">
          One list, ordered by <b>age at entry</b> — newest on top; the compaction is a divider dropped where its moment
          falls in the order. Grey comes off the door&apos;s <code>lost</code> field and is never recomputed from an age —
          a row may sit above the divider and still be grey, because the divider is placed by time and the grey is the
          door&apos;s verdict. Tone says which record a row came from, whether its run is open, and whether the door
          marked it lost; nothing takes colour from age or from a gauge value. The per-row chip is a reading off{" "}
          <code>staleGauge</code> — the one home of <code>c(p) = e^(λp)</code> — composed, never re-typed, and drawn in
          one tone for every row. Read at <b>{clockOf(now)}</b>, re-read every {REREAD_MS / 1000}s.
        </p>
      </div>
    </div>
  );
}
