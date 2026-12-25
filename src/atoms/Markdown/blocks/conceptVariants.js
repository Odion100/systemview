// THE THREE-VARIATION SEAM — rfc-execution §2.5, his standing procedure: a UI surface is built
// three ways by three subagents, brought in SWITCHABLE so he converges by eye in the live window,
// and the losers are deleted after the pick. This module is that switch, and it is TEMPORARY by
// design: when he picks, the winner's implementation is inlined into Concept.js / Ontology.js and
// this file goes with the losers.
//
// Pure module state + localStorage so the pick survives a reload and every card on a page agrees.
// No context, no provider — the switch is scaffolding, not architecture.

const KEY = "sv-concept-variant";
// WHEN HE PRESSED, not just what he pressed. A convergence ends with the LOSERS BEING DELETED, so
// the pick is the most destructive fact this switch holds — and until this key existed the pick was
// undatable: `setVariant` wrote one letter and nothing anywhere recorded the moment, so a press from
// round one and a press from round two read identically. Measured 2026-12-24 on this very switch:
// storage said "A", the control had demonstrably been pressed (only a press writes), and there was
// no way to tell whether that was the rebuilt A or a leftover from the round he then overruled.
// Deleting two variations on a value you cannot date is not a convergence, it is a guess.
const AT_KEY = "sv-concept-variant-at";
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
    window.localStorage.setItem(AT_KEY, String(Date.now()));
  } catch {
    /* storage unavailable — the in-memory pick still holds for this page */
  }
  listeners.forEach((fn) => fn(v));
}

export function onVariant(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * WHEN the stored pick was pressed, in ms, or null when nothing has been pressed on this build.
 *
 * `null` here is ambiguous in exactly ONE direction and it is worth knowing which: a press made
 * BEFORE this stamp existed wrote the letter and no date, so `getVariant()` can return a real
 * pressed value while this returns null. That reads as "pressed, undatable" and NOT as "never
 * pressed" — which is why the two are separate calls rather than one object pretending to know.
 */
export function getVariantAt() {
  try {
    const raw = window.localStorage.getItem(AT_KEY);
    const n = Number(raw);
    return raw != null && Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

/** Has the control been pressed at all? The LETTER's presence is the only evidence of that, because
 *  `getVariant` defaults to "A" in memory without ever writing it. */
export function wasPressed() {
  try {
    return VARIANTS.includes(window.localStorage.getItem(KEY));
  } catch {
    return false;
  }
}

export { VARIANTS };
