// WHAT A PRESS ACTUALLY WROTE — one pair, out of either form of `setAttr`.
//
// `setAttr` has two spellings and always has: `(line, key, value)` is the original door, and
// `(line, {k: v, …})` is the one a block uses when several attributes have to land in a single
// write (`::claim` landing `state= by= at= note=` together — four sequential calls would each
// start from the source as it was BEFORE the save and clobber each other).
//
// `Markdown.js` normalises both in one line. THE CHAT'S RECEIPT PATH NEVER DID, and that is the
// bug this module exists for: the bag arrived as `key`, `value` arrived `undefined`, so every
// press of a block using the bag form reported as a CLEAR of a stringified object —
// "cleared the [object Object]" — measured 2026-12-21 when he answered a `::question` in the chat
// and the receipt said he had cleared it. Six blocks write this way: question/input, decision,
// tasks, claim, claims and thread. All six were reporting the same lie.
//
// WHICH PAIR IS THE SUBJECT. A bag mixes the thing that happened with the bookkeeping that records
// it — `{ answer: "yes", told: null }`, `{ state: "done", by: "you", at: "…" }`. The receipt is
// about the first kind, so the clerical keys are set aside and the first real one wins. A bag of
// nothing but bookkeeping still answers with its first pair rather than nothing, because a press
// that wrote something must not report as a press that wrote nothing.
const CLERICAL = new Set(["at", "ts", "by", "told", "became", "note", "members"]);

export function pressSubject(keyOrBag, value) {
  if (!keyOrBag || typeof keyOrBag !== "object") return { key: keyOrBag, value };
  const pairs = Object.entries(keyOrBag);
  if (!pairs.length) return { key: "", value: undefined };
  const real = pairs.filter(([k]) => !CLERICAL.has(k));
  // A set value beats a cleared one: `{ answer: null, kind: "contractual" }` is a kind being set,
  // not an answer being cleared, and naming the clear would describe the smaller half of the press.
  const pick = real.find(([, v]) => v != null) || real[0] || pairs[0];
  return { key: pick[0], value: pick[1] };
}

export default pressSubject;
