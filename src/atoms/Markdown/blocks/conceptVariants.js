// THE THREE-VARIATION SEAM — rfc-execution §2.5, his standing procedure: a UI surface is built
// three ways by three subagents, brought in SWITCHABLE so he converges by eye in the live window,
// and the losers are deleted after the pick. This module is that switch, and it is TEMPORARY by
// design: when he picks, the winner's implementation is inlined into Concept.js / Ontology.js and
// this file goes with the losers.
//
// Pure module state + localStorage so the pick survives a reload and every card on a page agrees.
// No context, no provider — the switch is scaffolding, not architecture.

const KEY = "sv-concept-variant";
const VARIANTS = ["A", "B", "C"];

let current = null;
const listeners = new Set();

export function getVariant() {
  if (current) return current;
  try {
    const saved = window.localStorage.getItem(KEY);
    current = VARIANTS.includes(saved) ? saved : "A";
  } catch {
    current = "A";
  }
  return current;
}

export function setVariant(v) {
  if (!VARIANTS.includes(v)) return;
  current = v;
  try {
    window.localStorage.setItem(KEY, v);
  } catch {
    /* storage unavailable — the in-memory pick still holds for this page */
  }
  listeners.forEach((fn) => fn(v));
}

export function onVariant(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export { VARIANTS };
