// THE DELTA FRAME — the delta state's own axis, in REAL percent of the agent's context window.
//
// His design, converged in conversation 2026-12-26 (it took three rounds, and the rounds are the
// reason this header is explicit):
//
//   · THE AXIS RUNS RIGHT TO LEFT. 0% — the empty window — is the RIGHT edge, and the bar grows
//     LEFTWARD toward the compaction lines: "the foot of the bar is on the right side, growing,
//     moving left towards a compaction… why is zero still on the fucking left side." The first
//     build ran it left-to-right to match the age ruler and he refused it on sight; one
//     time-direction across surfaces was my argument, this chart is a COUNTDOWN and the countdown
//     won. Post-compaction the feet crowd wherever the window actually restarts — "in most cases
//     you'll be at like 10 to 20%" — nothing pins them to zero: "nobody's bar actually starts at
//     zero unless it was born there."
//   · THE CLIFF IS THE AGENT'S AUTO-COMPACTION LINE — `softPct`, config the door reads off the real
//     files. One line per chart; it differs per AGENT, never per row. "Cliff, compaction, who gives
//     a fuck — no confusion": there is no second vocabulary here.
//   · THE CLIFF CAN BE PASSED — "sometimes the compaction goes past it." The soft line is where
//     compaction is SUPPOSED to fire; the hard valve (`hardPct`) is where it is FORCED, so the axis
//     runs past the cliff to the valve plus a margin, and an overshoot draws instead of clipping.
//   · A bar's FOOT is its own injection point and its head is now — the bar IS the delta. A re-dial
//     REPLANTS the foot at the window position of that moment, because the delta measures distance
//     since the content was last fresh in the conversation.
//   · EVERY ROW CARRIES ITS OWN MAX-DELTA MARK, visible before the bar gets there: foot + the base
//     delta pulled down by weight. "The natural delta would be whatever we set, plus how the weight
//     influences it — bring the max delta down."
//
// WHAT IS REAL AND WHAT STANDS IN, named so neither is mistaken for the other: the thresholds are
// REAL (config off disk, shipped by the door). Row positions are real WHERE THE RECORD CARRIES ONE
// (`contextTokens` on a dial, G-122) and a time-share stand-in where it does not. `now` is the
// dial until something durable records the live fill — `res.window.p` locks it the day it ships.

export const BASE_DELTA_PCT = 25; // his number: "a good delta of 25 in a 50-point window"

// ABSENT IS NOT ZERO, BY NAME — `Number(null)` is 0 and 0 is a REAL reading here (a token position
// of 0 is the very start of the window), so null and undefined are excluded before the Number is
// taken. Typed wrong the first time and caught in his window, not in the suite: a tokenless span
// end read as "token position 0" the moment a newest reading existed, and every bar's now-end
// collapsed to the origin. Third appearance of this exact trap on this page in one night — the
// pnow seed, the door's readers, and this — which is why it is a named function with the warning
// ON it rather than an inline cast.
const num = (v) => {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** The row's own max delta, in window points — base pulled down by weight, identity when unsaid. */
export function maxDeltaOf(weight) {
  const w = num(weight);
  return w !== null && w > 0 ? BASE_DELTA_PCT / w : BASE_DELTA_PCT;
}

/**
 * The delta axis, or null when the two lines are not real — a percent axis with invented
 * compaction lines would be testimony, so absence falls back to the normalized frame and says so.
 *
 * @param softPct    the agent's auto-compaction line — THE CLIFF (config, real)
 * @param hardPct    the forced valve (config, real) — the axis runs to it plus a margin
 * @param nowPct     where now sits, in real % of the window — the dial's figure or the door's
 * @param cliffAgoMs ms since the last compaction — the time-share stand-in's span
 * @param newestPos  the newest token position on record — the real feet's denominator
 */
export function deltaAxis({ softPct, hardPct, nowPct, cliffAgoMs, newestPos } = {}) {
  const soft = num(softPct);
  const hard = num(hardPct);
  if (soft === null || hard === null || soft <= 0 || hard <= 0) return null;
  const edgePct = Math.max(hard, soft) + 2; // room past the valve, so an overshoot draws
  const np = Math.min(edgePct - 1, Math.max(1, num(nowPct) === null ? 1 : num(nowPct)));
  // THE AXIS RUNS RIGHT TO LEFT — his direction, said three times and finally heard: "zero
  // percentage" on the RIGHT, the bar growing LEFTWARD into the compaction lines. `len` is a
  // distance in track percent; `x` is a POSITION, mirrored.
  const len = (q) => Math.max(0, Math.min(100, (q / edgePct) * 100));
  const x = (q) => 100 - len(q);
  const span = num(cliffAgoMs);
  const newest = num(newestPos);

  // A moment's position on the axis. REAL where tokens are on the record — now's position scaled
  // by the row's share of the newest reading — and a time-share stand-in otherwise: the share of
  // the elapsed window (cliff → now) that had passed at that age. Pre-cliff clamps to 0 the same
  // way the normalized frame's does: the boundary re-delivered what survived it.
  const posOf = (ageMs, tokens) => {
    const t = num(tokens);
    if (t !== null && newest !== null && newest > 0) return x(np * Math.min(1, t / newest));
    const a = num(ageMs);
    if (a === null) return null;
    // Age zero IS now, by definition — it needs no span to place.
    if (a <= 0) return x(np);
    // No compaction mark means the time-share stand-in has no anchor: an aged moment with no
    // tokens is UNPLACEABLE, and null says so rather than parking it somewhere confident.
    if (span === null || span <= 0) return null;
    const share = 1 - Math.min(1, Math.max(0, a) / span);
    return x(np * share);
  };

  return {
    window: true,
    delta: true,
    mirror: true,
    edgePct,
    soft,
    hard,
    np,
    nowX: x(np),
    x,
    len,
    posOf,
    // Shape-compat with the ruler: a bare age maps through the stand-in, 0 lands on now.
    pct: (ageMs) => {
      const p = posOf(ageMs, null);
      return p === null ? 0 : p;
    },
    ticks: [
      { label: "0%", pct: x(0) },
      ...[25, 50]
        .filter((t) => t < soft - 6 && t < edgePct)
        .map((t) => ({ label: `${t}%`, pct: x(t) })),
      // THE CLIFF — through the lanes, and the VALVE with it: his ask once the bars went past the
      // soft line ("you could also draw a line for the hard line — you're at 47% and based on the
      // line it's way past 50"). Two lines, each its own tone, so where a bar stands between them
      // is readable without the ruler.
      { label: `auto-compact · ${soft}%`, pct: x(soft), boundary: true },
      { label: `hard valve · ${hard}%`, pct: x(hard), hard: true },
      { label: "now", pct: x(np), now: true },
    ],
  };
}
