// THE AGE RULER — the one measurement this surface makes, and it makes no judgment.
//
// Every row the `Agent.loadedRows` door ships carries a moment: a hold's `heldAt`, a dial's `at`
// and `firstAt`, a run's `openedAt` and `updatedAt`. The only thing they all share is a position in
// time, so time is the axis and every row is drawn against the SAME one. That is what makes the two
// halves comparable by eye rather than by reading two tables and doing arithmetic.
//
// THIS IS FORMATTING, NOT SCORING (RFC-097 `d1`, claim `c-no-score-before-data`). A position on a
// time axis is the timestamp rendered, exactly as "26m ago" is the timestamp rendered — it says
// WHEN, never whether when is too long ago. Nothing in this module takes a threshold, returns a
// band, or names a row fresh or otherwise; the only inputs are an age in milliseconds and the
// largest age on screen.
//
// WHY LOG AND NOT LINEAR. Measured on the live records 2026-12-24: the oldest row is an arc-planning
// run opened 20 days ago and the rest were opened in the last hour. On a linear axis the whole
// working session collapses into the last 0.2% of the track and reads as one blob — the surface
// would be legible only on data nobody has. On a log age axis the ancient run sits far left, the
// session spreads across the right-hand half, and the GAP between them is itself the fact.

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
export const WEEK = 7 * DAY;

// Every tick is a REAL DURATION with its own name. There is no unlabelled gradation, because an
// unlabelled gradation is where a reader starts inventing a scale.
const LADDER = [
  [MINUTE, "1m"],
  [5 * MINUTE, "5m"],
  [15 * MINUTE, "15m"],
  [HOUR, "1h"],
  [6 * HOUR, "6h"],
  [DAY, "1d"],
  [3 * DAY, "3d"],
  [WEEK, "1w"],
  [4 * WEEK, "4w"],
  [26 * WEEK, "6mo"],
  [52 * WEEK, "1y"],
];

/**
 * A ruler over `[0, span]`, where 0 is NOW and span is the next named duration ABOVE the oldest row.
 *
 * `pct(age)` is a percentage FROM THE LEFT, so now is the right edge (100) and the oldest moment is
 * near the left. Past to the left is the direction every other clock on this machine runs.
 */
export function makeRuler(maxAgeMs) {
  const want = Math.max(0, Number(maxAgeMs) || 0);
  // The step ABOVE the oldest row, never the one equal to it — a row pinned to the left edge reads
  // as "off the end of the chart" rather than as a measurement.
  const step = LADDER.find(([ms]) => ms > want);
  const span = step ? step[0] : LADDER[LADDER.length - 1][0];
  const denom = Math.log1p(span / MINUTE) || 1;
  const frac = (age) => {
    const a = Math.max(0, Math.min(span, Number(age) || 0));
    return Math.min(1, Math.log1p(a / MINUTE) / denom);
  };
  const pct = (age) => Math.max(0, Math.min(100, (1 - frac(age)) * 100));
  const ticks = [{ age: 0, label: "now", pct: 100, now: true }].concat(
    LADDER.filter(([ms]) => ms <= span).map(([ms, label]) => ({ age: ms, label, pct: pct(ms), now: false })),
  );
  return { span, pct, ticks };
}

/** An elapsed duration, in the coarsest two units that still say something. */
export function humanAge(ms) {
  const n = Number(ms);
  if (ms === null || ms === undefined || !Number.isFinite(n)) return "—";
  const v = Math.max(0, n);
  if (v < MINUTE) return `${Math.round(v / SECOND)}s`;
  if (v < HOUR) return `${Math.floor(v / MINUTE)}m`;
  if (v < DAY) {
    const h = Math.floor(v / HOUR);
    const m = Math.round((v % HOUR) / MINUTE);
    if (m >= 60) return `${h + 1}h`;
    return m ? `${h}h ${m}m` : `${h}h`;
  }
  const d = Math.floor(v / DAY);
  const h = Math.round((v % DAY) / HOUR);
  if (h >= 24) return `${d + 1}d`;
  return h ? `${d}d ${h}h` : `${d}d`;
}

/** The moment itself, because an age is a derived convenience and the timestamp is the record. */
export function clockOf(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return "—";
  return new Date(n).toLocaleString();
}

// THE FIELD NAMES THE DOOR SHIPS THAT ARE MOMENTS, so the detail can print each one as both the
// timestamp it is and the elapsed time a reader wanted anyway. Anything not on these lists prints as
// itself — which is the point: the detail is driven off the row object's own keys, so a field the
// door gains appears there without this surface being taught about it.
export const MOMENT_KEYS = ["heldAt", "at", "firstAt", "openedAt", "updatedAt"];
export const DURATION_KEYS = ["heldForMs", "ageMs"];
