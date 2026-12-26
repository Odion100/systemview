// THE INTERLEAVE — the one transform this variation adds on top of the ledger's own lane layer.
//
// LoadedRows is a SIBLING presentation of LoadedTenancy's data: same door, same lane objects, same
// honesty rules — a different center of gravity. The tenancy ledger optimizes for the GEOMETRY (one
// axis, spans, the rule falling through every band); this surface optimizes for READING THE ROWS:
// every hold, dial and skill run in ONE list on ONE age-at-entry order, so the eye sweeps everything
// an agent is standing on in a single top-to-bottom pass. The registers' identities stay legible —
// each row wears its register's word — but nothing is split into bands.
//
// NOTHING HERE RE-DERIVES WHAT lanes.js ALREADY DERIVED. The lanes are built by the imported
// `buildBands` and used as-is: `lost` stays the door's boolean copied by the lane layer, `open` and
// `reachesNow` stay the record's own facts, and this module only ORDERS them. The one thing it adds
// is the per-row gauge reading below, which is a COMPOSITION of the exported `staleGauge` — the
// equation keeps its one home in gauge.js and is never re-typed here (no `Math.exp` in this folder;
// the folder test pins it, the same way the ledger's does).

import { buildBands } from "../LoadedTenancy/lanes";
import { staleGauge } from "../LoadedTenancy/gauge";

/**
 * Every lane from every band, flattened into ONE list ordered by age at entry — newest entry first,
 * because "what am I standing on" is read from the freshest footing downward. Undated lanes are
 * returned apart: a row with no moment cannot be PLACED in an order built out of moments, and
 * slotting it anywhere would be the surface inventing the one fact the record did not carry.
 *
 * The sort key is ENTRY (startAge) and not last activity, for the same reason the ledger's axis is
 * labelled "age at entry": entry is the moment the thing came into the context, which is what the
 * compaction divider divides. A held row entered six hours ago sorts BELOW a divider thirty minutes
 * old and stays ungreyed there — the standing/mortal asymmetry, drawn in sort order instead of in
 * span geometry.
 */
export function interleave(res) {
  const { bands } = buildBands(res);
  const all = bands.flatMap((b) => b.lanes);
  // Array.prototype.sort is stable, so lanes that entered at the same age keep the band order they
  // arrived in (held, concepts, skills) rather than shuffling per render.
  const rows = all.filter((l) => !l.undated).sort((a, b) => a.startAge - b.startAge);
  const undated = all.filter((l) => l.undated);
  return { rows, undated, bands };
}

/**
 * WHEN A ROW'S PAYLOAD LAST LANDED, which is the moment its gauge reads from.
 *
 *   held     `heldAt` — the moment it was taken up. (The hold machinery re-injects a hold every
 *            prompt; this surface only has the record's one moment, and says so rather than
 *            pretending to a delivery log it does not have.)
 *   skill    `openedAt` — the prose was absorbed whole when the run opened. The run RECORD is
 *            written continuously, but the record is not the payload: "the run resumes, its prose
 *            does not" is the ledger's own ruling, and the gauge reads the prose's moment.
 *   concept  the LAST dial — a re-dial re-delivers, so the lane's end is the delivery.
 */
export function deliveryAge(lane) {
  return lane.group === "concept" ? lane.endAge : lane.startAge;
}

/**
 * THE PER-ROW READING — and the mapping decision it stands on, stated rather than buried.
 *
 * The gauge's window runs from the last compaction (p = 0) to the NEXT boundary (p = 1), and the
 * next boundary is ahead and unknown — no token-fill figure reaches this surface. The ledger's cost
 * curve already made the working proxy explicit: time since the cliff stands in for window
 * position, with the now edge drawn at p = 1. Under that proxy a reading "at now" of
 * staleGauge(λ, p_d, 1) is 1 for every row — degenerate, because it prices every delivery as if the
 * boundary had already arrived.
 *
 * So the reading this surface shows is the one that EXISTS without inventing the boundary: the
 * λ-weighted share of the window's cost SO FAR that accrued after the row's delivery —
 *
 *   share = 1 − staleGauge(λ, 0, p_d)
 *
 * — a composition of the one exported function, never a second spelling of the equation. It is 1
 * for a row delivered at (or before) the cliff — every token of window-distance since the cliff is
 * on its back — and 0 for a row delivered this instant. When the scheduler lands and a real p_now
 * ships on the answer, the chip swaps to staleGauge(λ, p_d, p_now) without the shape changing.
 *
 * With NO cliff there is no window start, so there is no reading — `null`, not zero, exactly as the
 * ledger draws no curve when there is nothing for the cost to rise toward.
 */
export function gaugeReading(lambda, cliffAgoMs, deliveredAgoMs) {
  if (!Number.isFinite(cliffAgoMs) || cliffAgoMs <= 0) return null;
  if (!Number.isFinite(deliveredAgoMs)) return null;
  const pd = Math.max(0, Math.min(1, 1 - deliveredAgoMs / cliffAgoMs));
  return { pd, share: 1 - staleGauge(lambda, 0, pd) };
}

/**
 * The row's own trajectory, for the chip's sparkline: S(p) = staleGauge(λ, p_d, p) for p from the
 * delivery point to the boundary — how this one row's spent fraction climbs as the window advances.
 * Points are 0..100 in both directions with the same 1-unit headroom the ledger's curve keeps, so
 * neither end clips; every y is read off the exported function.
 */
export function trajectory(lambda, pd, samples = 16) {
  const pts = [];
  for (let i = 0; i <= samples; i += 1) {
    const p = pd + (i / samples) * (1 - pd);
    const x = (i / samples) * 100;
    const y = 100 - staleGauge(lambda, pd, p) * 98 - 1;
    pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return pts.join(" ");
}
