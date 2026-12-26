// THE GAUGE — the one place the staleness equation is written (d-staleness-curve,
// reports/2026-12-25-held-context-staleness-planning.md).
//
// Attention-cost density rises exponentially with window position: c(p) = e^(λp). A raw area under
// that curve would inflate every hold together as the window nears the cliff — a burst of
// injections right before a boundary that re-delivers everything anyway — so the gauge is each
// hold's spent fraction of ITS OWN possible life, normalized from where it was absorbed:
//
//   S = ∫c from p_d to p_now  ÷  ∫c from p_d to 1
//     = (e^(λ·p_now) − e^(λ·p_d)) / (e^λ − e^(λ·p_d))        — 0 to 1, per hold
//
// The delta is RELATIVE — starting point to ending point — which is his requirement in his words:
// walking toward a compaction never triggers an injection storm, because nothing jumps to 1 by
// position alone. At λ→0 the exponential flattens and S degrades to the plain relative delta
// (p_now − p_d)/(1 − p_d).
//
// ONE EQUATION, ONE HOME. The curve the LoadedTenancy timeline draws, the 0-to-1 a row will one day
// display, and the budget the delivery scheduler will spend all read THIS function — nothing
// retypes the formula. That is also why `Math.exp` is allowed in this file and nowhere else in the
// folder (ruler.test.js pins it): a second spelling of the equation is where the two halves drift.

const clamp01 = (n) => {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
};

/**
 * The per-hold staleness gauge, 0 to 1.
 *
 * @param {number} lambda     λ — the one knob. His dial; defaults to 3 on the surface.
 * @param {number} pDelivered p_d — window position (0..1) at the hold's last delivery/absorption.
 * @param {number} pNow       p_now — window position (0..1) at the moment of reading.
 */
export function staleGauge(lambda, pDelivered, pNow) {
  const l = Number(lambda);
  const pd = clamp01(pDelivered);
  const pn = clamp01(pNow);
  // Delivered at (or somehow after) now: nothing of its life is spent. And a hold absorbed AT the
  // boundary has no life left to spend a fraction of — read as fully fresh, not as 0/0.
  if (pn <= pd || pd >= 1) return 0;
  // λ = 0 (or unusable) is the flat-cost limit: the plain relative delta.
  if (!Number.isFinite(l) || l === 0) return (pn - pd) / (1 - pd);
  const floor = Math.exp(l * pd);
  const den = Math.exp(l) - floor;
  if (den === 0) return (pn - pd) / (1 - pd);
  return Math.max(0, Math.min(1, (Math.exp(l * pn) - floor) / den));
}
