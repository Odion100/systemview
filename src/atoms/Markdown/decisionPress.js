// WHAT PRESSING A DECISION MEANS — pure, so the card and anything else that offers the press cannot
// drift apart. The sibling of `claimPress.js`, and deliberately not a copy of it: a claim's press
// TOGGLES between two states, so countersigning rides the same button. A decision's press CYCLES
// (open → decided → reversed → open), so that button is already spoken for and agreeing with a
// decision somebody else made needs a control of its own.
//
// HIS ASK, 2026-12-22: *"that button should apply to the person who made the decision because you
// could put what the decision is by… I guess if no one made the decision, it's the first person to
// decide who the decision is by because I see some decision blocks, doesn't say by who. So when an
// agent makes a decision or if anyone else makes a decision, I can come by, see it, and I can
// co-sign it. Maybe that means there's always another button."*
//
// AND HE WAS REPORTING A REAL ABSENCE, not asking for a feature: the press wrote `state` and `at`
// and never `by` at all, so every decision decided by pressing the button was decided by nobody.
// The attribute was in the block's own doc comment and in the planning skill; nothing wrote it.
//
// ORDER CARRIES WHO DECIDED. `by=` is a |-list and the FIRST name is the decider — his words, "the
// first person to decide" — with everyone after it a co-signer. That is why signing appends and
// never sorts: the list is a record of sequence, not a set.

/** `by=` is a |-list; a comma blob is read as one mystery name, same as a claim's. */
export const signersOf = (by) =>
  String(by || "")
    .split(/[|,]/)
    .map((s) => s.trim())
    .filter(Boolean);

/** The decider is whoever got there first; the rest co-signed. */
export const deciderOf = (by) => signersOf(by)[0] || "";
export const cosignersOf = (by) => signersOf(by).slice(1);

/**
 * The state button — the cycle, now carrying who pressed it.
 *
 * @param state the state being moved TO ("decided" | "reversed" | "open")
 * @param by    the current `by=` value
 * @param who   the presser; "you" is the human at the window
 * @returns the attribute pairs to write
 */
export function pressState({ state, by = "", who = "you", now = Date.now() }) {
  const signers = signersOf(by);
  if (state === "decided") {
    // DECIDING IS SIGNING. Already a signer (re-deciding something you reversed) and the list is
    // left exactly as it was rather than moving you to the end — the order is the record.
    const next = signers.includes(who) ? signers : [...signers, who];
    return { state, at: String(now), by: next.join("|") };
  }
  // REVERSED KEEPS ITS SIGNERS — "this is what WAS decided" is a sentence about somebody, and the
  // block renders it as one. Erasing the names would leave a reversal nobody can attribute.
  if (state === "reversed") return { state };
  // OPEN IS THE EMPTY STATE: nobody has decided it. A signer list on an undecided decision is a
  // contradiction the roll-up would have to explain, so reopening clears it.
  return { state, by: null, at: null };
}

/**
 * The co-sign press — agreeing with a decision somebody else already made, or taking your own
 * agreement back off it.
 *
 * WITHDRAWAL IS NOT REVERSAL. Taking the last signature off leaves the decision DECIDED and unsigned
 * — which is exactly the state his documents are in today, so it has to be representable. Undeciding
 * is the state button's job and stays there.
 *
 * @returns the pairs to write, or null when there is nothing to do
 */
export function pressCosign({ by = "", who = "you" }) {
  const signers = signersOf(by);
  if (!signers.includes(who)) return { by: [...signers, who].join("|") };
  const left = signers.filter((s) => s !== who);
  return { by: left.length ? left.join("|") : null };
}
