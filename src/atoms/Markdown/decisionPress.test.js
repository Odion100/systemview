import { pressState, pressCosign, signersOf, deciderOf, cosignersOf } from "./decisionPress";

// HIS REPORT, 2026-12-22: *"I see some decision blocks, doesn't say by who."* The press wrote
// `state` and `at` and never `by`, so a decision made by pressing the button was made by nobody.
describe("deciding is signing", () => {
  test("the first press names the presser", () => {
    expect(pressState({ state: "decided", by: "", who: "you", now: 5 })).toEqual({
      state: "decided",
      at: "5",
      by: "you",
    });
  });

  test("a second party deciding is APPENDED — the order is the record, not a set", () => {
    expect(pressState({ state: "decided", by: "systemview-test", who: "you", now: 5 }).by).toBe("systemview-test|you");
  });

  test("re-deciding something you already signed does not move you to the end", () => {
    expect(pressState({ state: "decided", by: "you|buapi-a9", who: "you", now: 5 }).by).toBe("you|buapi-a9");
  });

  // "This is what WAS decided" is a sentence about somebody. Erasing the names would leave a
  // reversal nobody can attribute.
  test("reversing keeps the signatures and writes nothing else", () => {
    expect(pressState({ state: "reversed", by: "you|buapi-a9", who: "you" })).toEqual({ state: "reversed" });
  });

  test("reopening clears them — a signer list on an undecided decision is a contradiction", () => {
    expect(pressState({ state: "open", by: "you", who: "you" })).toEqual({ state: "open", by: null, at: null });
  });
});

// *"I can come by, see it, and I can co-sign it. Maybe that means there's always another button."*
// It needs its own button because this block's main press is a CYCLE — pressing "decided" means
// reverse, so agreeing with somebody else's decision had nowhere to go.
describe("co-signing somebody else's decision", () => {
  test("adds you after the decider", () => {
    expect(pressCosign({ by: "systemview-test", who: "you" })).toEqual({ by: "systemview-test|you" });
  });

  test("pressing it again takes your name back off", () => {
    expect(pressCosign({ by: "systemview-test|you", who: "you" })).toEqual({ by: "systemview-test" });
  });

  // Withdrawal is not reversal. Decided-and-unsigned is exactly the state his documents are in
  // today, so it has to be representable; undeciding stays the state button's job.
  test("taking the LAST signature off leaves the decision decided and unsigned", () => {
    expect(pressCosign({ by: "you", who: "you" })).toEqual({ by: null });
  });

  test("an unsigned decision can be signed by the first person who comes along", () => {
    expect(pressCosign({ by: "", who: "you" })).toEqual({ by: "you" });
  });
});

describe("who decided it and who agreed", () => {
  test("the first name decided; the rest co-signed", () => {
    expect(deciderOf("buapi-a9|you|manager-b5")).toBe("buapi-a9");
    expect(cosignersOf("buapi-a9|you|manager-b5")).toEqual(["you", "manager-b5"]);
  });

  test("nobody written down is nobody, not an empty name", () => {
    expect(deciderOf("")).toBe("");
    expect(cosignersOf("you")).toEqual([]);
    expect(signersOf(" a , b |c ")).toEqual(["a", "b", "c"]);
  });
});
