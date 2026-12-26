// THE CLOCK LAYER — pure, and the one place window coordinates are made.
//
// This folder is the SIBLING presentation of the Loaded Context answer: same door, same lanes, a
// different center of gravity. The tenancy ledger's subject is WHEN (one shared age axis, spans
// against it); this surface's subject is the CLOCKS — each row's own staleness, read off the one
// exported equation, `staleGauge` (RFC-100 §3), which this file imports and NEVER re-types. The
// folder suite pins that: `Math.exp` appears nowhere here, because a second spelling of the
// equation is where the drawn curve and the scheduler's grading would start to drift.
//
// ── THE FRAME: WINDOW COORDINATES OUT OF TIME ────────────────────────────────────────────────────
//
// RFC-100's `p` is window position — context consumed as a fraction of the window, 0 at the last
// compaction and 1 at the next boundary. The `Agent.loadedRows` door does not ship it (the usage
// hooks that instrument it live on the other side of the repo line), so this layer builds the
// honest stand-in it CAN build out of the one anchor the answer carries, the cliff:
//
//   · the window OPENED at the cliff — p = 0 is the last compaction, which the door does ship.
//   · the boundary AHEAD has no moment yet, so where now sits inside the window (`p_now`) cannot
//     be read off this answer. It is supplied from outside — the door's own figure when it one day
//     ships one, a dial until then — and the frame treats it as given.
//   · time from the cliff to now maps LINEARLY onto [0, p_now]. Linear and not log, because the
//     gauge's `p` is a fraction of the window and the equation already carries the non-linearity;
//     feeding it log-time would bend the curve twice.
//
// A delivery BEFORE the cliff reads p_d = 0, and that is a fact rather than a clamp artifact: the
// boundary re-delivers what survives it (RFC-100 §3 — "a boundary crossing reads as S wrapped to
// 1", and the re-delivery is why the wrap is safe), so a standing row's window-life began at the
// rule whatever its first acquaintance says. A row whose content did NOT survive the boundary is
// `lost`, and a lost row gets no frame coordinates at all — its clock is stopped, which the view
// says in words. This layer never reads `lost`; the view keeps that precedence.
//
// ── NO FRAME IS A FIRST-CLASS ANSWER ─────────────────────────────────────────────────────────────
//
// With no compaction mark there is no p = 0 and nothing here invents one (a session start is not
// shipped, and testifying is the one thing this surface family never does). `windowFrame` returns
// null and the view reads the clocks in plain age instead — words, not curves.

import { staleGauge } from "../LoadedTenancy/gauge";

// How far inside (0, 1) a supplied p_now is allowed to sit. The boundary itself is excluded from
// both ends: at p_now = 0 the window has no elapsed life to map time onto, and at p_now = 1 every
// gauge reads 1 by construction — both are the frame asserting something the record did not say.
const P_EPS = 0.01;

const clampP = (p) => {
  const v = Number(p);
  if (!Number.isFinite(v)) return null;
  return Math.max(P_EPS, Math.min(1 - P_EPS, v));
};

/**
 * The window frame: window coordinates for the current window, or null when there is no cliff to
 * anchor them to.
 *
 * @param {object} cliff `cliffMark(res)`'s answer — `at` is the anchor, null when there is no mark.
 * @param {number} now   the answer's own clock (`res.now`), the same one the lanes aged against.
 * @param {number} pNow  where now sits in the window, 0..1 — the door's figure or the dial's.
 */
export function windowFrame(cliff, now, pNow) {
  if (!cliff || cliff.at === null || cliff.at === undefined) return null;
  const span = Number(now) - Number(cliff.at);
  if (!Number.isFinite(span) || span <= 0) return null;
  const pn = clampP(pNow);
  if (pn === null) return null;
  return {
    pNow: pn,
    span,
    /**
     * A moment's window position, from its age. `null` in, `null` out — an undated delivery has no
     * position, and 0 would be the most wrong possible one (the cliff itself).
     */
    toPd: (lastAgeMs) => {
      if (lastAgeMs === null || lastAgeMs === undefined) return null;
      const age = Number(lastAgeMs);
      if (!Number.isFinite(age)) return null;
      // Share of the elapsed window that had passed when it was delivered: 0 at (or before) the
      // cliff, approaching 1 just now — then scaled into [0, pNow], because cliff→now is only the
      // part of the window already lived.
      const share = 1 - Math.min(1, Math.max(0, age) / span);
      return pn * share;
    },
  };
}

/**
 * THE SMALL CLOCK's anchor — ms since the row's content last reached the conversation.
 *
 * RFC-100 §1's `deliveredAt[]` ledger has not landed in this door, so the last RECORDED moment
 * stands in, named per group rather than guessed:
 *
 *   held     the latest `deliveredAt[]` entry where the door ships one (read defensively, so the
 *            ledger is adopted the day it lands with no change here) — else `heldAt`, the one
 *            meeting the row records today.
 *   concept  the latest dial (`endAge` — lanes.js already aged it). The dials ALREADY carry two
 *            clocks: `at` is the last meeting and `firstAt` the first.
 *   skill    the run's last write — the last recorded moment the procedure was walked — else the
 *            open moment the prose arrived at.
 */
export function lastMet(lane, now) {
  const row = (lane && lane.row) || {};
  if (lane.group === "held") {
    if (Array.isArray(row.deliveredAt) && row.deliveredAt.length) {
      const ats = row.deliveredAt.map((d) => Number(d && d.at)).filter((n) => Number.isFinite(n) && n > 0);
      if (ats.length) return Math.max(0, Number(now) - Math.max(...ats));
    }
    return lane.startAge;
  }
  if (lane.group === "skill") {
    const written = Number(row.updatedAt);
    if (Number.isFinite(written) && written > 0) return Math.max(0, Number(now) - written);
    return lane.startAge;
  }
  return lane.endAge;
}

/** THE BIG CLOCK's anchor — ms since first acquaintance: `heldAt`, `firstAt`, `openedAt`. The lane
 * layer already resolved each of those into `startAge`, so this is a read and not a second join. */
export function firstMet(lane) {
  return lane && lane.startAge !== null && lane.startAge !== undefined ? lane.startAge : null;
}

/**
 * WEIGHT IS THE ROT SPEED, NEVER THE SHAPE (RFC-100 §3). `weight=` is authored per reference and
 * does not exist in this door yet; this reads it defensively so the geometry accepts it the day it
 * ships, and renders w = 1 until then. Anything unusable — absent, torn, zero, negative — is 1,
 * because a weight is a multiplier and the identity is the only honest default.
 */
export function weightOf(row) {
  if (!row || row.weight === null || row.weight === undefined) return 1;
  const w = Number(row.weight);
  return Number.isFinite(w) && w > 0 ? w : 1;
}

/**
 * The row's reading: S_row = min(1, w · S), S off the one exported gauge. Weight multiplies the
 * READING and never the exponent — a heavy hold reads more rotten at every position while the
 * curve's profile stays λ's — and it never touches the sort (see `clockOrder`), because a weight
 * that jumps the queue is how storms return.
 */
export function rowGauge(frame, lambda, pd, weight) {
  if (!frame || pd === null || pd === undefined) return null;
  const w = Number.isFinite(Number(weight)) && Number(weight) > 0 ? Number(weight) : 1;
  return Math.min(1, w * staleGauge(lambda, pd, frame.pNow));
}

/**
 * THE SORT IS THE SCHEDULER'S — least recently delivered first (RFC-100 §4), the ranking under ANY
 * rising cost curve, so it cannot storm and needs no constant. λ reshapes every reading and moves
 * no row; weight steepens a reading and moves no row. Undated rows sink to the bottom — they cannot
 * be ranked, and ranking them as newest would hide exactly the rows most worth noticing. Ties and
 * the undated keep the door's own order, so two answers that differ only in arrival order render
 * identically.
 */
export function clockOrder(lanes, now) {
  return (lanes || [])
    .map((lane, i) => ({ lane, i, last: lastMet(lane, now) }))
    .sort((a, b) => {
      const an = a.last === null || a.last === undefined;
      const bn = b.last === null || b.last === undefined;
      if (an !== bn) return an ? 1 : -1;
      if (an && bn) return a.i - b.i;
      if (b.last !== a.last) return b.last - a.last;
      return a.i - b.i;
    })
    .map((e) => e.lane);
}

// The per-curve sample count. Enough that the exponential reads as a curve and the suite can check
// a midpoint against the imported equation; few enough that forty rows stay cheap.
export const SAMPLES = 16;

/**
 * One row's own curve, as SVG polyline points in a 0..100 × 0..100 viewBox — x is window position
 * (p × 100), y is the weighted reading with 1% headroom each side so neither end clips (the same
 * convention the tenancy ledger's axis curve drew with). Sampled from `from` to `to`, so the view
 * can draw the SPENT stretch (p_d → now) and the stretch AHEAD (now → the boundary) as two
 * strokes of one curve. Every y is `min(1, w · staleGauge(λ, p_d, p))` — the imported equation,
 * weighted at the reading, exactly as the row's printed figure is.
 */
export function curvePoints(lambda, pd, weight, from, to, n = SAMPLES) {
  const w = Number.isFinite(Number(weight)) && Number(weight) > 0 ? Number(weight) : 1;
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const p = from + (i / n) * (to - from);
    const s = Math.min(1, w * staleGauge(lambda, pd, p));
    pts.push(`${(p * 100).toFixed(2)},${(100 - s * 98 - 1).toFixed(2)}`);
  }
  return pts.join(" ");
}
