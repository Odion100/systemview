// WHAT PRESSING A CLAIM'S ✓ OR ✗ MEANS — pure, so the two surfaces that offer the press cannot
// drift apart. Takes the claim's current mark and the value being pressed; returns the attribute
// pairs to write and the optimistic mark to show until the document is re-parsed.
//
// IT LIVES HERE BECAUSE THERE ARE TWO PRESSES NOW. The `::claim` card has always had one; the
// `::claims` roll-up grew one beside each id chip (his ask: *"get a little check next to the claims
// and the list — if I check them off, I will easily track them"*). Every clause below is a
// correction of his that cost a round to find, and a second copy of them on the roll-up would have
// been right for about a week:
//
//   · press the standing state when you have NOT signed  → you COUNTERSIGN; `by=` gains your name
//     and nothing else moves. His: *"sometimes I click mark-as-met when you already marked it met…
//     let's stop erasing it."*
//   · press it when you HAVE signed                      → your signature comes off; the mark
//     stands while anyone else holds it
//   · the LAST signature comes off                       → unchecked — and the note STAYS IN THE
//     LINE. Withdrawal is not erasure; what somebody saw is a record
//   · press the OTHER state                              → it flips under your name alone, and the
//     outgoing state's other signers are STASHED in `metBy=`/`unmetBy=` so they return if the state
//     does. His: *"why did yours go away just because I said unmet? It better come back when I
//     switch to met."*
//
// There is no note UI on either surface, deliberately (his: *"there's no need for that"*) — a note
// is the statement an agent writes WITH its mark, and changing one is a document edit.

/** `by=` is a |-list the moment anybody countersigns; a comma blob read as one mystery name. */
export const signersOf = (by) =>
  String(by || "")
    .split(/[|,]/)
    .map((s) => s.trim())
    .filter(Boolean);

/**
 * @param mark  the claim's current mark — { state, by, at, note }
 * @param attrs the claim's raw attributes, for the stashed signers (`metBy`, `unmetBy`)
 * @param value the state being pressed — "met" | "unmet"
 * @param who   the signer's name; "you" is the human at the window
 * @returns { pairs, next } — `pairs` for setAttr, `next` for the optimistic local mark
 */
export function pressClaim({ mark = {}, attrs = {}, value, who = "you" }) {
  const signers = signersOf(mark.by);

  if (mark.state === value) {
    if (!signers.includes(who)) {
      const by = [...signers, who].join("|");
      return { pairs: { by }, next: { ...mark, by } };
    }
    if (signers.length > 1) {
      const by = signers.filter((s) => s !== who).join("|");
      return { pairs: { by }, next: { ...mark, by } };
    }
    // THE NOTE IS NOT IN `pairs` — it is never written, only never removed. Clearing state/by/at
    // leaves `note=` exactly as the author wrote it.
    return { pairs: { state: null, by: null, at: null }, next: { state: "", by: "", at: 0, note: mark.note } };
  }

  const stashKey = mark.state === "met" ? "metBy" : mark.state === "unmet" ? "unmetBy" : null;
  const restoreKey = value === "met" ? "metBy" : "unmetBy";
  const restored = signersOf(attrs[restoreKey]).filter((s) => s !== who);
  const by = [...restored, who].join("|");
  const at = Date.now();
  const pairs = { state: value, by, at, [restoreKey]: null };
  if (stashKey) {
    const others = signers.filter((s) => s !== who);
    pairs[stashKey] = others.length ? others.join("|") : null;
  }
  return { pairs, next: { state: value, by, at, note: mark.note } };
}
