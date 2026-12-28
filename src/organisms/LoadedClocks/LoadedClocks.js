// LOADED, READ AS CLOCKS — the staleness-first sibling of the tenancy ledger.
//
// SAME ANSWER, OPPOSITE CENTER OF GRAVITY. `LoadedTenancy` draws WHEN: one shared age axis, every
// row a span against it, and the one curve it carries belongs to the axis. This surface draws the
// CLOCKS: every row's attention rotting individually — its own curve rising from ITS OWN last
// delivery, read off the one exported equation (`staleGauge`, RFC-100 §3) through `clocks.js`,
// never re-typed. It is a drop-in SIBLING behind a switch rail, not a replacement: same prop
// (`{agent}`), same one door (`Agent.loadedRows`), nothing written, and the rulings the ledger
// measured are kept — the registers' words are his and stay, the compaction is an event mark, the
// grey rows are the re-dial list, the `since` floor says so when it hides the cliff's cost.
//
// ── THE GEOMETRY: WINDOW COORDINATES, NOT THE AGE AXIS ───────────────────────────────────────────
//
// Every row's strip is the SAME window, 0 to 1: the left edge is the last compaction (the window's
// birth — the cliff drawn as the frame itself, which is the event mark this presentation keeps),
// the right edge is the NEXT boundary, and now sits between them at p_now. The door does not ship
// window position yet (RFC-100 instruments it on the other side), so p_now is supplied: the door's
// own figure the day it ships one (`res.window.p`, read defensively, and then the dial locks), a
// dial until then — stated as a stand-in on the surface, because a position nobody shipped must
// never read as one somebody did.
//
// Each row then draws min(1, w·staleGauge(λ, p_d, p)) from its own p_d to the boundary — solid up
// to now (spent), faint past it (ahead) — and prints its reading at now. Weight is ROT SPEED,
// never shape and never order (RFC-100 §3): it multiplies the reading, the exponent stays λ's, and
// the sort — least recently delivered first, the scheduler's own unbribable order (§4) — consults
// neither. No weight ships in this door today, so every row renders w = 1; the geometry accepts
// `row.weight` the day the stanzas' figures reach the answer.
//
// ── WHAT A STOPPED CLOCK IS ──────────────────────────────────────────────────────────────────────
//
// A `lost` row's content left the conversation at the cliff — nothing of it is rotting, because
// nothing of it is loaded. So a lost row draws NO curve: its clock is STOPPED, the row greys off
// the door's own boolean (copied, never recomputed from an age), and the words say how each kind
// restarts — a re-dial reloads a concept, a run resumes without its prose. The grey rows are still
// the re-dial list; this presentation adds that their clocks only restart at the re-dial.
//
// ── TWO CLOCKS PER ROW (RFC-100 §5) ──────────────────────────────────────────────────────────────
//
// The small clock is time since the LAST delivery; the big clock since FIRST acquaintance. The
// dials already carry both (`at` / `firstAt`); holds carry one meeting until §1's `deliveredAt[]`
// ledger lands (read defensively in clocks.js, adopted the day it ships); a run's last write
// stands in for its last walk. The re-absorb bar (§5's `reabsorbBar`) is drawn across every strip
// ONLY when the door ships one — a bar nobody shipped would be this surface inventing the one
// threshold the design keeps out of it.
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { getAgent } from "../../utils/hub";
import { buildBands, cliffMark, recordState } from "../LoadedTenancy/lanes";
import RowText from "../LoadedTenancy/RowText";
import { humanAge, clockOf, MOMENT_KEYS, DURATION_KEYS, HOUR, DAY } from "../LoadedTenancy/ruler";
import { windowFrame, lastMet, firstMet, weightOf, rowGauge, clockOrder, curvePoints } from "./clocks";
import { useExplainerVariant } from "../LoadedTenancy/explainers";
import "./styles.scss";

// The records are written continuously while an agent works; a stale copy is how a surface stops
// reflecting a live session. Same cadence as the sibling, so flipping the rail changes nothing.
const REREAD_MS = 15000;

// The door's `since` is a floor on the TOUCHED halves only — a hold is standing or it is not.
const WINDOWS = [
  ["all", 0],
  ["24h", DAY],
  ["6h", 6 * HOUR],
  ["1h", HOUR],
];

// The four things each record can be saying, in this surface's own words — kept as FOUR, because
// "nothing is held" and "nothing could be counted" are different facts and rendering them the same
// way lies about one of them. (The ledger's suite pins the same discipline on its own copy.)
const BAND = {
  held: {
    word: "held",
    record: "~/.autobot/context/concept-holds.json",
    recordName: "the holds file",
    unit: "hold",
    absent:
      "No holds file exists — the ORDINARY state, not a breakage: a hold rides a worklist, so a machine with no sourced run open has never written the file. Nothing is held, so no clock here is running.",
    empty: "The holds file is readable and carries no hold for this agent. No clock to read.",
    unreadable:
      "The holds file could not be read. That is a different fact from nothing being held — nothing was counted, so the emptiness below means nothing at all.",
  },
  concepts: {
    word: "concepts",
    record: "~/.autobot/context/concept-usage.jsonl",
    recordName: "the dial log",
    unit: "dialed concept",
    absent: "The dial log does not exist yet — no concept has ever been dialed on this machine.",
    empty: "The dial log is readable and carries no dial by this agent inside the window.",
    unreadable:
      "The dial log could not be read. Nothing was counted from it, so neither the emptiness below nor the torn-line count means anything.",
  },
  skills: {
    word: "skills",
    record: "~/.autobot/worklists/",
    recordName: "the run records",
    unit: "skill run",
    absent: "The worklists directory does not exist — no run has ever been opened on this machine.",
    empty: "The worklists directory is readable and holds no run sourced to a skill for this agent inside the window.",
    unreadable:
      "The worklists directory could not be read. Nothing was counted, so the emptiness below is not a statement about what this agent has absorbed.",
  },
};

// The fourth record — the call ledger, whose compaction rows are the window's birth. It fails
// independently of the three above and gets the same four answers in its own words.
const CLIFF = {
  record: "~/.autobot/logs/calls-YYYY-MM-DD.jsonl",
  recordName: "the call ledger",
  absent:
    "The call ledger directory does not exist — no day of calls has ever been written on this machine, so no compaction could have been recorded. A statement about the RECORD, not about whether this agent has ever compacted.",
  unreadable:
    "The call ledger could not be read. Nothing was counted from it, so the missing frame below means nothing at all — no clock on this surface should be read as running or stopped.",
  unknown: "The answer carried no record state for the call ledger, so the window's birth cannot be vouched for either way.",
  untold:
    "This answer carries no cliff at all — the door reported none, so nothing here is a statement about compaction, and no clock can be framed. The greying is the door's own `lost` field and there is none in this answer to read.",
};

// What a grey row is, per group — his wordings, kept: the grey is a re-dial list, not a mood. This
// presentation adds the clock sentence: a stopped clock only restarts at the re-dial.
const LOST_SAYS = {
  concept: "lost at the cliff — a re-dial reloads it",
  skill: "lost at the cliff — the run resumes, its prose does not",
};

const TRIGGER_SAYS = {
  manual: "asked for, not forced — this one was deliberate",
  auto: "forced — the valve compacted when the window filled",
};

// A token count, grouped and pinned to one locale; null is the door not having said and prints as
// the em-dash every unsaid field uses — a genuine 0 is a number and takes the number path.
const tokens = (n) => (typeof n === "number" && Number.isFinite(n) ? n.toLocaleString("en-US") : "—");

// ── THE TWO DIALS ────────────────────────────────────────────────────────────────────────────────
// λ — THE SAME KEY THE TENANCY LEDGER USES, deliberately: the two presentations are one surface
// behind a switch rail, and his dial must survive the flip. The folder suite asserts this string
// against the sibling's source, so the two cannot drift apart silently. (It cannot be imported:
// the ledger does not export it, and this folder does not edit that one.)
const LAMBDA_KEY = "sv-loaded-context-lambda";
const LAMBDA_DEFAULT = 3;
// The same range as the ledger's dial — the curve bends both ways (negative λ is
// fast-early-then-flat, 0 the linear limit), and the gauge handles the whole span natively. One
// range everywhere, because the FILE is one home: a floor of 0.5 here would reject a −3 the
// tenancy dial legitimately wrote, and the two presentations would disagree about one number.
const LAMBDA_MIN = -6;
const LAMBDA_MAX = 6;

// THE WINDOW — RFC-101 §3.5, the STORE's clock rather than this page's curve, in whole days. It sits
// beside λ because they are read together and nowhere else: λ shapes what a loaded row COSTS, the
// window decides how long an unreached record LIVES, and he turns both from the same strip.
//
// ZERO IS A POSITION, NOT AN ABSENCE. It means no clock, which is why the floor is 0 and why the
// value is drawn as the word "off" rather than as a 0 somebody has to interpret — "I can stop this"
// is the half of control that matters most and it should be legible without a tooltip.
//
// Bounds retyped from the door (api/staleness.js WINDOW_MIN/WINDOW_MAX) the way λ's are, and pinned
// at both ends by the suites — never imported, because the other end of this is another repo.
const WINDOW_MIN = 0;
const WINDOW_MAX = 365;
const WINDOW_DEFAULT = 0;

// p_now — THIS PRESENTATION'S OWN STAND-IN, named for the surface like λ's so whatever adopts it
// later adopts it as-is. It exists because the door ships no window position yet; the moment
// `res.window.p` arrives, the door's figure is used and the dial locks.
const PNOW_KEY = "sv-loaded-context-pnow";
const PNOW_DEFAULT = 0.5;
const PNOW_MIN = 0.05;
const PNOW_MAX = 0.95;

const readStored = (key, fallback, min, max) => {
  try {
    // ABSENT IS NOT ZERO. `Number(JSON.parse(null))` is 0, and with λ's range now including 0 (it
    // bends both ways), an empty key would silently read as the linear curve instead of the
    // default — the same fault the ledger's readLambda already paid for.
    const stored = window.localStorage.getItem(key);
    if (stored === null) return fallback;
    const raw = Number(JSON.parse(stored));
    if (Number.isFinite(raw) && raw >= min && raw <= max) return raw;
  } catch {
    /* storage off — the default stands */
  }
  return fallback;
};

const valueOf = (key, v, now) => {
  if (v === null || v === undefined || v === "") return "—";
  if (Array.isArray(v)) return v.length ? v.join(", ") : "(none)";
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (MOMENT_KEYS.includes(key)) return `${clockOf(v)}  ·  ${humanAge(now - Number(v))} ago`;
  if (DURATION_KEYS.includes(key)) return humanAge(v);
  return String(v);
};

// The detail is driven off the row object's own keys, never a list written here — a field the door
// gains shows up without this component being taught, and the reader sees the record, not a pick.
const Detail = ({ lane, now }) => (
  <dl className="lc-detail">
    {Object.entries(lane.row)
      .filter(([k]) => k !== "kind")
      .map(([k, v]) => (
        <div className="lc-detail__pair" key={k}>
          <dt>{k}</dt>
          <dd>{valueOf(k, v, now)}</dd>
        </div>
      ))}
  </dl>
);

// ── ONE ROW'S CLOCK FACE ─────────────────────────────────────────────────────────────────────────
// The strip is the whole current window; the curve is this row's own, from its own p_d. Spent and
// ahead are two strokes of ONE curve, split at now — the ahead stroke is what the same λ says the
// rest of its life costs, drawn faint because it has not happened. The bar is drawn only when the
// door shipped one.
const ClockFace = ({ frame, lambda, pd, weight, s, bar }) => {
  const nowX = frame.pNow * 100;
  const barY = typeof bar === "number" ? 100 - bar * 98 - 1 : null;
  return (
    <svg className="lc-face" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {barY === null ? null : <line className="lc-face__bar" x1="0" x2="100" y1={barY} y2={barY} />}
      <line className="lc-face__needle" x1={nowX} x2={nowX} y1="0" y2="100" />
      <polyline
        className="lc-face__curve lc-face__curve--spent"
        points={curvePoints(lambda, pd, weight, pd, frame.pNow)}
        data-pd={pd.toFixed(4)}
        data-w={weight}
        data-lambda={lambda}
        data-s={s.toFixed(4)}
      />
      <polyline className="lc-face__curve lc-face__curve--ahead" points={curvePoints(lambda, pd, weight, frame.pNow, 1)} />
    </svg>
  );
};

const Row = ({ lane, frame, lambda, now, bar, open, onToggle, agent }) => {
  const last = lastMet(lane, now);
  const first = firstMet(lane);
  const weight = weightOf(lane.row);
  // Precedence: LOST stops the clock before the frame is even consulted — nothing of a lost row is
  // loaded, so nothing of it is rotting, and a curve here would claim the opposite.
  const pd = lane.lost || !frame ? null : frame.toPd(last);
  const s = pd === null ? null : rowGauge(frame, lambda, pd, weight);
  const says = lane.lost ? LOST_SAYS[lane.group] : null;
  // A held lane carries no `lost` and so carries no attribute — undefined, never "no": answering
  // for a record that said nothing is the one thing this surface must never do.
  const lostAttr = lane.lost === undefined ? undefined : lane.lost ? "yes" : "no";

  const facts = [
    last === null || last === undefined ? "no moment recorded — nothing to read" : `last met ${humanAge(last)} ago`,
    first !== null && last !== null && first > last ? `first met ${humanAge(first)} ago` : null,
    lane.group === "held" ? (lane.row.run ? `run ${lane.row.run}` : "no run on the hold") : null,
    lane.group === "concept" ? `${lane.row.dials} dial${lane.row.dials === 1 ? "" : "s"}` : null,
    lane.group === "skill" ? (lane.open ? "open — still being walked" : "closed") : null,
    lane.group === "skill" ? (lane.row.total ? `${lane.row.done}/${lane.row.total} steps` : "no steps") : null,
    // The weight chip only where the door SHIPPED one — w = 1 is the default rendered, not a fact
    // to print as if a record carried it.
    lane.row && lane.row.weight !== null && lane.row.weight !== undefined ? `w ${weight}` : null,
    typeof bar === "number" && s !== null && s >= bar ? "past the re-absorb bar — due back whole" : null,
  ].filter(Boolean);

  return (
    <div className={`lc-row lc-row--${lane.group}${open ? " lc-row--open" : ""}${lane.lost ? " lc-row--lost" : ""}`}>
      <button
        type="button"
        className="lc-row__press"
        aria-expanded={open}
        aria-label={`${lane.name} — ${[...facts, says].filter(Boolean).join(" · ")}`}
        onClick={() => onToggle(lane.key)}
      >
        <span className="lc-row__label">
          <span className="lc-row__name">{lane.name}</span>
          <span className="lc-row__sub">{lane.sub}</span>
        </span>

        <span className="lc-row__clock" data-lost={lostAttr} data-reaches-now={lane.reachesNow ? "yes" : "no"}>
          {lane.lost ? (
            <span className="lc-row__stopped">clock stopped at the cliff — it restarts at the re-dial</span>
          ) : !frame ? (
            <span className="lc-row__unframed">no window to place it in — the facts carry its clocks</span>
          ) : pd === null ? (
            <span className="lc-row__unframed">no moment in the record — nothing to place</span>
          ) : (
            <>
              <ClockFace frame={frame} lambda={lambda} pd={pd} weight={weight} s={s} bar={bar} />
              <b className="lc-row__reading" data-s={s.toFixed(2)}>
                S {s.toFixed(2)}
              </b>
            </>
          )}
        </span>

        <span className="lc-row__facts">
          {facts.map((f) => (
            <span className="lc-fact" key={f}>
              {f}
            </span>
          ))}
          {says ? <span className="lc-fact lc-fact--lost">{says}</span> : null}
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

const Band = ({ band, frame, lambda, now, bar, paths, openKey, onToggle, extra, agent }) => {
  const copy = BAND[band.id];
  const state = recordState(band.source, band.lanes.length);
  // THE SORT IS THE SCHEDULER'S (RFC-100 §4): least recently delivered first — the order the budget
  // will spend in, so reading down a band is reading the delivery queue. λ and weight never move a
  // row; clocks.js owns that bound and the suite pins it.
  const ordered = useMemo(() => clockOrder(band.lanes, now), [band.lanes, now]);
  return (
    <div className={`lc-band lc-band--${band.id} lc-band--${state}`}>
      <div className="lc-band__head">
        <span className="lc-band__word">{copy.word}</span>
        <span className="lc-band__count">
          {band.count} {copy.unit}
          {band.count === 1 ? "" : "s"}
        </span>
        <span className="lc-band__record" title={copy.record}>
          off {copy.recordName}
        </span>
        {extra}
      </div>

      {state === "ok" ? null : (
        <p className={`lc-record lc-record--${state}`} role="note">
          {state === "unknown" ? "The answer carried no record state for this band, so nothing here can be vouched for." : copy[state]}
        </p>
      )}
      {paths && band.source ? <code className="lc-band__path">{band.source.file || band.source.dir}</code> : null}

      {ordered.length ? (
        <div className="lc-rows">
          {ordered.map((lane) => (
            <Row key={lane.key} lane={lane} frame={frame} lambda={lambda} now={now} bar={bar} open={openKey === lane.key} onToggle={onToggle} agent={agent} />
          ))}
        </div>
      ) : null}
    </div>
  );
};

export default function LoadedClocks({ agent }) {
  const [res, setRes] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | nodoor | failed
  const [windowIdx, setWindowIdx] = useState(0);
  // ── THE EXPLAINER ROW, ON THIS RAIL TOO ──────────────────────────────────────────────────────
  // The two views are siblings behind a switch, each with its own rail, and `expires` — the one
  // dial the planning decision actually named as system-wide — lives HERE and nowhere else. A row
  // that only existed on the rows rail would answer "where is my control" with the same silence
  // that produced the question.
  const [why, setWhy] = useState(null);
  const pressWhy = useCallback((k) => setWhy((w) => (w === k ? null : k)), []);
  const closeWhy = useCallback(() => setWhy(null), []);
  const [openKey, setOpenKey] = useState(null);
  const [paths, setPaths] = useState(false);
  const { variant, turn: turnVariant, keys: variantKeys, explainer, many: manyVariants } = useExplainerVariant();
  const WhyPress = explainer.Press;
  const WhyRow = explainer.Row;
  const headRef = useRef(null);
  const [caretX, setCaretX] = useState(null);
  useLayoutEffect(() => {
    if (!why || !headRef.current) {
      setCaretX(null);
      return;
    }
    const el = headRef.current.querySelector(`[data-control="${why}"]`);
    // THE SLOT, NOT THE ROW'S OWN CLASS. `.lt-why` is variation A's class name; measuring against
    // it meant the caret silently stopped drawing the moment another variation was selected — a
    // fault that renders as "no caret" rather than as an error. The slot is the same element in
    // every variation, which is the whole reason it exists.
    const row = headRef.current.querySelector(".lt-why-slot");
    if (!el || !row) {
      setCaretX(null);
      return;
    }
    const base = row.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const x = box.left - base.left + box.width / 2;
    setCaretX(Number.isFinite(x) && x > 0 ? Math.round(x) : null);
  }, [why, variant]);
  // Both dials read with the same fallback shape: a stored value is taken only when it is a number
  // the dial could have produced; storage off, torn or out-of-range lands on the default, never NaN.
  // λ's stored value is only the SEED — its home is the staleness file, read through the door below
  // and written through on every turn (RFC-100 slice 7); the localStorage write is retired.
  const [lambda, setLambda] = useState(() => readStored(LAMBDA_KEY, LAMBDA_DEFAULT, LAMBDA_MIN, LAMBDA_MAX));
  const [pNowDial, setPNowDial] = useState(() => readStored(PNOW_KEY, PNOW_DEFAULT, PNOW_MIN, PNOW_MAX));
  // THE WINDOW HAS NO STORED SEED, deliberately, where λ has one. λ is this page's own shape and a
  // seeded guess costs nothing if the hub is down — the curve just draws at 3 until the door answers.
  // The window DELETES, so a seed here would draw a clock the file may not hold: the dial would read
  // "30 days" to him while the store expired nothing, or worse, read a number he never set. With the
  // hub down it draws OFF and says so, which is the only honest thing an unreachable clock can say.
  const [expiryWindow, setExpiryWindow] = useState(WINDOW_DEFAULT);
  const [windowKnown, setWindowKnown] = useState(false);
  useEffect(() => {
    const hub = getAgent();
    if (!hub || typeof hub.staleness !== "function") return undefined;
    let alive = true;
    Promise.resolve(hub.staleness({}))
      .then((r) => {
        if (!alive || !r) return;
        if (typeof r.lambda === "number" && Number.isFinite(r.lambda) && r.lambda >= LAMBDA_MIN && r.lambda <= LAMBDA_MAX) setLambda(r.lambda);
        // THE FILE IS THE WINDOW'S ONLY SOURCE. An ABSENT key is a real answer and it is zero — the
        // field ships off — but it is recorded as KNOWN either way, because "the door answered and
        // the clock is off" and "the door never answered" must not draw the same.
        if (typeof r.window === "number" && Number.isFinite(r.window) && r.window >= WINDOW_MIN && r.window <= WINDOW_MAX) {
          setExpiryWindow(Math.round(r.window));
          setWindowKnown(true);
        } else if (r.reachable !== false) {
          setExpiryWindow(WINDOW_DEFAULT);
          setWindowKnown(true);
        }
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
  // RFC-101 §3.5 — the window writes through the same door, and the value it sends is what the sweep
  // will read on the next arrival. Whole days only: the door refuses a fraction, so rounding here is
  // the dial keeping to its own contract rather than leaning on the refusal.
  const turnWindow = useCallback((v) => {
    const w = Math.max(WINDOW_MIN, Math.min(WINDOW_MAX, Math.round(v)));
    setExpiryWindow(w);
    setWindowKnown(true);
    const hub = getAgent();
    if (hub && typeof hub.staleness === "function") {
      Promise.resolve(hub.staleness({ window: w })).catch(() => {});
    }
  }, []);
  useEffect(() => {
    try {
      window.localStorage.setItem(PNOW_KEY, JSON.stringify(pNowDial));
    } catch {
      /* storage off — same shape as λ's */
    }
  }, [pNowDial]);

  // ── THE ONE DOOR ───────────────────────────────────────────────────────────────────────────────
  // Same discipline as the sibling: nothing is asked until there is a slot to ask about, the first
  // failure says so, and a read that fails after one succeeded leaves the last answer standing.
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
          if (alive) setState((s) => (s === "ready" ? s : "failed"));
        });
    read();
    const timer = setInterval(read, REREAD_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [agent, span]);

  const { bands } = useMemo(() => buildBands(res), [res]);
  const cliff = useMemo(() => cliffMark(res), [res]);
  const toggle = useCallback((key) => setOpenKey((k) => (k === key ? null : key)), []);

  const now = res ? Number(res.now) || Date.now() : Date.now();

  // THE DOOR'S WINDOW POSITION WINS THE MOMENT IT EXISTS. `res.window.p` is read defensively — it
  // is not shipped today — and when it arrives the dial locks, because a dialed guess standing in
  // front of a shipped figure would be the stand-in refusing to stand down.
  const doorP = res && res.window && Number.isFinite(Number(res.window.p)) ? Number(res.window.p) : null;
  const doorPUsable = doorP !== null && doorP > 0 && doorP < 1;
  const pNow = doorPUsable ? doorP : pNowDial;
  const frame = useMemo(() => windowFrame(cliff, now, pNow), [cliff, now, pNow]);

  // THE RE-ABSORB BAR (RFC-100 §5) — drawn only when the door ships one. `reabsorbBar` lives in
  // λ's home file on the scheduler's side; until a hub door serves it, no bar is drawn and the foot
  // says so, because a bar invented here would be the one threshold this surface must not own.
  const shippedBar = res && res.staleness && Number.isFinite(Number(res.staleness.reabsorbBar)) ? Number(res.staleness.reabsorbBar) : null;
  const bar = shippedBar !== null && shippedBar > 0 && shippedBar <= 1 ? shippedBar : null;

  const counts = (res && res.counts) || { held: 0, touched: 0, skills: 0, alsoHeld: 0, tornDialLines: 0, lost: 0, touchedDropped: 0, skillRunsDropped: 0 };
  const held = bands.find((b) => b.id === "held");
  const concepts = bands.find((b) => b.id === "concepts");
  const skills = bands.find((b) => b.id === "skills");
  // The trap the `since` control would otherwise set — kept from the sibling verbatim in spirit:
  // with a floor newer than the cliff nothing in the answer CAN be grey, and a reader just told the
  // grey is the re-dial list would read "nothing was lost" off a window he chose.
  const floorAfterCliff = cliff.at !== null && span > 0 && cliff.agoMs > span;

  // ── THE ANSWERS THAT ARE NOT ROWS, AND ARE NOT EACH OTHER ──────────────────────────────────────
  if (!agent)
    return (
      <div className="lc lc--msg lc--noagent">
        <b>No agent is selected.</b>
        <p>
          The clocks are per-agent — every reading is attributed to the slot that holds or touched it. Pick an agent and its
          context is read; nothing is asked of the hub until there is a slot to ask about.
        </p>
      </div>
    );
  if (state === "nodoor")
    return (
      <div className="lc lc--msg lc--nodoor">
        <b>The loaded-rows door is not attached to this window.</b>
        <p>
          <code>Agent.loadedRows</code> is the hub&apos;s read-only reader over the context records. Without the hub there is
          nothing to read, and this surface has no second path to invent one from.
        </p>
      </div>
    );
  if (state === "failed")
    return (
      <div className="lc lc--msg lc--failed">
        <b>The door was reached and the read did not come back.</b>
        <p>
          That is not an empty context — nothing has been counted, so nothing should be believed about what{" "}
          <code>{agent}</code> is running on, and no clock on this surface has anything to read.
        </p>
      </div>
    );
  if (state === "loading" || !res) return <div className="lc lc--msg lc--loading">reading {agent}&apos;s context records…</div>;

  return (
    <div className="lc">
      {/* THE HEAD — the surface word, the slot, the census the DOOR shipped (never recounted here),
          and the two dials. */}
      <div className="lc-head" ref={headRef}>
        <div className="lc-head__word">
          <span className="lc-head__loaded">Loaded</span>
          <span className="lc-head__agent">{res.agent || agent}</span>
        </div>

        <div className="lc-head__census">
          <span className="lc-census lc-census--held">
            <b>{counts.held}</b> held
          </span>
          <span className="lc-census lc-census--touched">
            <b>{counts.touched + counts.skills}</b> touched
          </span>
          {/* The cost as a count, only where a cliff exists to have cost it — "0 lost" beside no
              mark would read as a compaction that cost nothing. */}
          {cliff.at === null ? null : (
            <span className="lc-census lc-census--lost" title="touched rows that entered before the last compaction — their clocks are stopped">
              <b>{counts.lost || 0}</b> lost at the cliff
            </span>
          )}
          {cliff.at !== null && cliff.cost && cliff.cost.freed !== null ? (
            <span className="lc-census lc-census--freed" title="tokens the compaction freed — the door's own figure, not one recomputed here">
              <b>{tokens(cliff.cost.freed)}</b> tokens freed
            </span>
          ) : null}
          {counts.alsoHeld ? (
            <span className="lc-census lc-census--absorbed" title="a concept sits in one group, never both">
              <b>{counts.alsoHeld}</b> absorbed by the relevant concepts
            </span>
          ) : null}
          {counts.touchedDropped || counts.skillRunsDropped ? (
            <span
              className="lc-census lc-census--dropped"
              title="the bands draw what is standing and a short tail behind it; these older rows are off the page, not hidden behind a control"
            >
              <b>{(counts.touchedDropped || 0) + (counts.skillRunsDropped || 0)}</b> older row
              {(counts.touchedDropped || 0) + (counts.skillRunsDropped || 0) === 1 ? "" : "s"} not drawn
            </span>
          ) : null}
          {counts.tornDialLines ? (
            <span className="lc-census lc-census--torn" title="lines the dial log held that could not be parsed">
              <b>{counts.tornDialLines}</b> torn dial line{counts.tornDialLines === 1 ? "" : "s"} — counted, not hidden
            </span>
          ) : null}
        </div>

        <div className="lc-head__controls">
          <span className="lc-windows" role="group" aria-label="since — a floor on the touched halves">
            <span
              className="lc-windows__word"
              title="the door's `since` is a floor on the touched halves only — a hold is standing or it is not, so no floor applies to it"
            >
              since
            </span>
            {WINDOWS.map(([label], i) => (
              <button
                key={label}
                type="button"
                className={`lc-win${i === windowIdx ? " lc-win--on" : ""}`}
                aria-pressed={i === windowIdx}
                onClick={() => setWindowIdx(i)}
              >
                {label}
              </button>
            ))}
          </span>
          {/* `records` IS NOT AN EXPLAINER PRESS — his correction, 2026-12-27. It keeps the paths
              toggle it has always been until he says what the control his word promises is. */}
          <button type="button" className={`lc-win lc-win--wide${paths ? " lc-win--on" : ""}`} aria-pressed={paths} onClick={() => setPaths((v) => !v)}>
            records
          </button>
          {/* λ — the rot curve's one shape knob, c(p) = e^(λp). Turning it redraws EVERY row's own
              curve live, because the shape is the system's and never a row's (RFC-100 §3) — and
              WRITES THROUGH to the one home file, the same file the scheduler grades from and the
              tenancy ledger's dial writes (RFC-100 c-the-knob-turns-the-system). */}
          <span className="lc-dial" title="λ — the cost curve's steepness: c(p) = e^(λp). One shape for every row; weight only scales a row's reading">
            <WhyPress id="lambda" open={why === "lambda"} onPress={pressWhy} className="lc-dial__word" title="what λ is, and how far it reaches">
              λ
            </WhyPress>
            <input
              id="lc-lambda-dial"
              className="lc-dial__input lc-dial__input--lambda"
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
            <span className="lc-dial__value">{lambda}</span>
          </span>
          {/* THE STORE'S CLOCK — RFC-101 §3.5. Not this page's curve: how many days a record may go
              unreached before the sweep takes it, written through to the file the sweep reads. Zero
              is drawn as "off" because that is what it means, and an unanswered door is drawn as "?"
              rather than as a confident zero — a clock nobody can read must never look switched off. */}
          <span
            className="lc-dial lc-dial--window"
            title={
              windowKnown
                ? "the store's clock — days a record may go unreached before it is swept. 0 means no clock; only a document is safe from it"
                : "the store's clock — the hub has not answered, so this is not the file's value"
            }
          >
            <WhyPress id="expiry" open={why === "expiry"} onPress={pressWhy} className="lc-dial__word" title="what the store's clock is, and how far it reaches">
              expires
            </WhyPress>
            <input
              id="lc-window-dial"
              className="lc-dial__input lc-dial__input--window"
              type="range"
              min={WINDOW_MIN}
              max={WINDOW_MAX}
              step="1"
              value={expiryWindow}
              aria-label="the store's expiry window, in days — 0 means no clock"
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v)) turnWindow(v);
              }}
            />
            <span className="lc-dial__value">
              {!windowKnown ? "?" : expiryWindow === 0 ? "off" : `${expiryWindow}d`}
            </span>
          </span>
          {/* p_now — where now sits in the window. A STAND-IN, said so on its face: the door ships
              no window position yet, and the moment it does (`res.window.p`) the dial locks and the
              door's figure is the one used. */}
          <span
            className="lc-dial lc-dial--pnow"
            title={
              doorPUsable
                ? "now — the door's own window position; the dial is locked while the record speaks"
                : "now — where now sits in the window, 0 to 1. The door does not ship window position yet; this dial stands in until it does"
            }
          >
            <label className="lc-dial__word" htmlFor="lc-pnow-dial">
              now at
            </label>
            <input
              id="lc-pnow-dial"
              className="lc-dial__input lc-dial__input--pnow"
              type="range"
              min={PNOW_MIN}
              max={PNOW_MAX}
              step="0.05"
              value={pNow}
              disabled={doorPUsable}
              aria-label="now — assumed position in the window, a stand-in until the door ships one"
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v)) setPNowDial(Math.max(PNOW_MIN, Math.min(PNOW_MAX, v)));
              }}
            />
            <span className="lc-dial__value">{pNow.toFixed(2)}</span>
          </span>
          {manyVariants ? (
            <span className="lc-windows lt-variants" role="group" aria-label="explainer row — which variation is on screen">
              {variantKeys.map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`lc-win${variant === k ? " lc-win--on" : ""}`}
                  aria-pressed={variant === k}
                  onClick={() => turnVariant(k)}
                >
                  {k}
                </button>
              ))}
            </span>
          ) : null}
        </div>

        {/* THE ROW, under this rail too — same module, same anatomy, so a reader who learned it on
            the rows view does not learn it again here. */}
        <div className="lt-why-slot" id="lt-why-slot">
        {why ? (
          <WhyRow
            id={why}
            caretX={caretX}
            onClose={closeWhy}
            facts={{
              slot: res.agent || agent,
              windowLabel: WINDOWS[windowIdx][0],
              paths,
              draw: "curve",
              lambda,
              expiryWindow,
              windowKnown,
              doorP,
              // NO doorPAt / doorPFresh HERE — this surface never derived them. The row's measured
              // branch is the rows rail's; here `draw: "curve"` is what it actually is, so the row
              // states the stand-in truthfully rather than naming an age nothing on this page knows.
              doorPUsable,
              now,
            }}
          />
        ) : null}
        </div>
      </div>

      {/* THE WINDOW — the frame every clock below shares, drawn once: the cliff is its left edge
          (the event mark, kept — it IS the frame here), now is the needle, the next boundary the
          right edge. One geometry, stated before it is used. */}
      <div className={`lc-frame lc-frame--${frame ? "framed" : cliff.told ? cliff.state : "untold"}`}>
        <div className="lc-frame__line">
          <span className="lc-frame__word">the window</span>
          <span className="lc-frame__track">
            {frame ? (
              <>
                <span className="lc-frame__cliff">
                  <i className="lc-frame__mark" />
                  cliff · {humanAge(cliff.agoMs)} ago
                </span>
                <span className="lc-frame__now" style={{ left: `${frame.pNow * 100}%` }}>
                  <i className="lc-frame__needle" />
                  <b>now</b>
                </span>
                <span className="lc-frame__boundary">next boundary</span>
              </>
            ) : (
              <span className="lc-frame__none">no compaction mark anchors the window — the clocks read in plain age below, and no curve is drawn</span>
            )}
          </span>
          <span className="lc-frame__record" title={CLIFF.record}>
            off {CLIFF.recordName}
          </span>
        </div>

        {paths && res.sources && res.sources.compactions ? <code className="lc-band__path">{res.sources.compactions.dir}</code> : null}

        {cliff.at !== null ? (
          <p className="lc-frame__reads">
            This agent last compacted at <b>{clockOf(cliff.at)}</b>
            {cliff.session ? (
              <>
                , in session <code>{cliff.session}</code>
              </>
            ) : (
              <> in a session the row did not name</>
            )}
            — the window every clock below is read against opened there. Every <b>mortal</b> row that entered before it was
            in the conversation a summary replaced: it is greyed, its clock is <b>stopped</b>, and the grey rows are the
            re-dial list. A <b>standing</b> row carries no <code>lost</code> field to be true — holding is how a dial
            survives a compaction, and the boundary re-delivers it, so its clock restarted at the window&apos;s birth.{" "}
            {cliff.count} mark{cliff.count === 1 ? "" : "s"} in the retained window
            {cliff.trackedSince ? (
              <>
                , which reaches back to <b>{cliff.trackedSince}</b>
              </>
            ) : null}
            .
          </p>
        ) : null}

        {/* THE TWO ABSENCES, KEPT APART — a readable ledger with no mark can only say "none SINCE
            the oldest day still on disk"; no ledger day at all can say nothing either way. */}
        {cliff.told && cliff.at === null && cliff.state === "empty" ? (
          <p className="lc-frame__reads" role="note">
            {cliff.trackedSince ? (
              <>
                No compaction mark for <code>{res.agent || agent}</code> in the retained window — which is NOT the same fact
                as never having compacted. The ledger drops a swept day whole, and what is still on disk begins at{" "}
                <b>{cliff.trackedSince}</b>; read this as <i>none since {cliff.trackedSince}</i>, because about anything
                older the record cannot speak.
              </>
            ) : (
              <>
                No compaction mark, and no ledger day on disk that could have carried one — <code>trackedSince</code> is
                null. So this surface cannot tell never-compacted from the-days-that-held-it-were-swept, and it is not going
                to pick one.
              </>
            )}
          </p>
        ) : null}

        {cliff.told && cliff.at === null && cliff.state !== "empty" ? (
          <p className={`lc-record lc-record--${cliff.state}`} role="note">
            {CLIFF[cliff.state]}
          </p>
        ) : null}

        {cliff.told ? null : (
          <p className="lc-record lc-record--untold" role="note">
            {CLIFF.untold}
          </p>
        )}

        {floorAfterCliff ? (
          <p className="lc-frame__floor" role="note">
            The <b>since</b> floor ({WINDOWS[windowIdx][0]}) is newer than the cliff, so every row in this answer entered
            after it and none of them can be grey. That is the window, not the compaction — widen it to <b>all</b> to see
            what the compaction actually cost.
          </p>
        ) : null}

        {/* The arithmetic, below the frame — the door's own three figures beside each other so the
            subtraction can be redone, and `!== null` throughout so a genuine zero survives. */}
        {cliff.at !== null && cliff.cost !== null ? (
          <p className="lc-frame__cost">
            What it cost in tokens: <b>{tokens(cliff.cost.preTokens)}</b> before it, <b>{tokens(cliff.cost.postTokens)}</b>{" "}
            after it, and <b>{tokens(cliff.cost.freed)}</b> freed — the difference given beside the two numbers it came
            from, never instead of them.{" "}
            {cliff.cost.trigger ? (
              <>
                It was <b>{cliff.cost.trigger}</b> — {TRIGGER_SAYS[cliff.cost.trigger]}.
              </>
            ) : (
              <>The row named no trigger, so whether it was asked for or forced is not something this says.</>
            )}
          </p>
        ) : null}
        {cliff.at !== null && cliff.cost === null ? (
          <p className="lc-frame__cost">
            What it cost in tokens: not on this row. The record CAN carry it, and this row has none —{" "}
            <i>{cliff.costAbsent || "the row carries no counts and gives no reason for having none"}</i>. Stated rather than
            guessed: a number invented at this spot would be the one thing on this surface nothing stands behind.
          </p>
        ) : null}
      </div>

      {/* THE THREE REGISTERS — his words, kept exactly: relevant concepts / loaded skills / context.
          The planning room landed them and nothing in this presentation renames anything. */}
      <div className="lc-registers">
        <section className="lc-register lc-register--standing" aria-label="relevant concepts — the standing half">
          <h4 className="lc-register__head">
            <span className="lc-register__word">relevant concepts</span>
            <span className="lc-register__reads">
              the standing half — it stands for as long as its run is open, and it survives a compaction
              {frame ? <b className="lc-register__crosses"> — nothing in it greys, and every clock here is running</b> : null}
            </span>
          </h4>
          {held ? (
            <Band band={held} frame={frame} lambda={lambda} now={now} bar={bar} paths={paths} openKey={openKey} onToggle={toggle} agent={agent} />
          ) : null}
        </section>

        <section className="lc-register lc-register--skills" aria-label="loaded skills">
          <h4 className="lc-register__head">
            <span className="lc-register__word">loaded skills</span>
            <span className="lc-register__reads">
              procedures absorbed whole — an open run is still being walked; its record resumes a compaction, its prose does not
            </span>
          </h4>
          {skills ? (
            <Band band={skills} frame={frame} lambda={lambda} now={now} bar={bar} paths={paths} openKey={openKey} onToggle={toggle} agent={agent} />
          ) : null}
        </section>

        <section className="lc-register lc-register--mortal" aria-label="context — the mortal half">
          <h4 className="lc-register__head">
            <span className="lc-register__word">context</span>
            <span className="lc-register__reads">the mortal half — what was dialed as concept, living inside one conversation</span>
          </h4>
          {concepts ? (
            <Band
              band={concepts}
              frame={frame}
              lambda={lambda}
              now={now}
              bar={bar}
              paths={paths}
              openKey={openKey}
              onToggle={toggle}
              agent={agent}
              extra={
                counts.alsoHeld ? (
                  <span className="lc-band__note">
                    {counts.alsoHeld} row{counts.alsoHeld === 1 ? "" : "s"} the relevant concepts absorbed
                  </span>
                ) : null
              }
            />
          ) : null}
        </section>
      </div>

      {/* THE LEGEND AND THE BOUNDS — the geometry carries an argument, and the stand-ins are named
          where they stand so nobody reads a dialed guess as a shipped fact. */}
      <div className="lc-foot">
        <ul className="lc-legend">
          <li>
            <span className="lc-key lc-key--frame" /> every strip is the <b>same window</b>: the last compaction at the
            left edge, the <b>next boundary</b> at the right, <b>now</b> the needle between them.
          </li>
          <li>
            <span className="lc-key lc-key--curve" /> each row draws <b>its own curve</b> from its own last delivery —{" "}
            <code>S = staleGauge(λ, p_d, p)</code>, solid for the life already spent, faint for what the same λ says lies
            ahead. The reading beside it is S at now.
          </li>
          <li>
            <span className="lc-key lc-key--weight" /> <b>weight</b> is rot speed, never shape or order:{" "}
            <code>S_row = min(1, w·S)</code>. The door ships no weight yet, so every row reads w = 1; the geometry takes{" "}
            <code>row.weight</code> the day it arrives.
          </li>
          <li>
            <span className="lc-key lc-key--stopped" /> a <b>lost</b> row&apos;s clock is <b>stopped</b> — nothing of it is
            loaded, so nothing of it is rotting. The grey rows are the re-dial list, and a re-dial is what restarts the
            clock.
          </li>
          <li>
            <span className="lc-key lc-key--order" /> rows are ordered <b>least recently delivered first</b> — the
            scheduler&apos;s own unbribable sort. λ reshapes every reading and moves no row; weight steepens one and moves
            no row.
          </li>
        </ul>
        <p className="lc-bound">
          The equation lives once, in <code>gauge.js</code>, and this surface only imports it — the curve drawn here and
          the grading the scheduler will do read the same function, which is the whole reason neither re-types it. Two
          stand-ins are in use and said so: the door ships no <code>deliveredAt[]</code> ledger yet, so each row&apos;s
          last RECORDED moment stands in for its last delivery (a hold&apos;s <code>heldAt</code>, a dial&apos;s latest
          touch, a run&apos;s last write — adopted the day the ledger lands); and the door ships no window position, so{" "}
          <b>now at</b> is a dial until <code>res.window.p</code> exists, at which point the dial locks. The re-absorb bar
          is drawn only when the door ships one — no bar is invented here, because the one cutoff in this design lives in the
          scheduler&apos;s file and not in a view. Tone still takes nothing from age or from any reading: it says
          which record a row came from, whether its run is open, and whether the door marked it <code>lost</code>. Read at{" "}
          <b>{clockOf(now)}</b>, re-read every {REREAD_MS / 1000}s.
        </p>
      </div>
    </div>
  );
}
