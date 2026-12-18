import { pressClaim, signersOf } from "./claimPress";

// EVERY CLAUSE HERE IS ONE OF HIS CORRECTIONS. The rules used to live inside `Claim.js` as a
// closure, unreachable from a test and uncopyable without drift. Extracted when the `::claims`
// roll-up grew the same press beside each id chip — two surfaces, one definition, and this is where
// it is held to its word.
describe("signersOf", () => {
  test("by= is a |-list; a comma blob is not one mystery name", () => {
    expect(signersOf("you|buAPI")).toEqual(["you", "buAPI"]);
    expect(signersOf("you, buAPI")).toEqual(["you", "buAPI"]);
    expect(signersOf("")).toEqual([]);
    expect(signersOf()).toEqual([]);
  });
});

describe("pressing the state that is already standing", () => {
  // *"sometimes I click mark-as-met when you already marked it met… let's stop erasing it."*
  test("you have not signed → you COUNTERSIGN, and nothing else moves", () => {
    const { pairs, next } = pressClaim({
      mark: { state: "met", by: "systemview-test", at: 111, note: "walked it" },
      value: "met",
    });
    expect(pairs).toEqual({ by: "systemview-test|you" });
    expect(next.state).toBe("met");
    expect(next.note).toBe("walked it");
    expect(pairs.state).toBeUndefined();
    expect(pairs.at).toBeUndefined();
  });

  test("you have signed and others hold it → you step off, the mark stands", () => {
    const { pairs } = pressClaim({ mark: { state: "met", by: "buAPI|you", at: 111 }, value: "met" });
    expect(pairs).toEqual({ by: "buAPI" });
  });

  // WITHDRAWAL IS NOT ERASURE — what somebody saw is a record.
  test("the LAST signature comes off → unchecked, and the note stays in the line", () => {
    const { pairs, next } = pressClaim({ mark: { state: "met", by: "you", at: 111, note: "I saw it" }, value: "met" });
    expect(pairs).toEqual({ state: null, by: null, at: null });
    expect("note" in pairs).toBe(false);
    expect(next.note).toBe("I saw it");
  });
});

describe("flipping to the other state", () => {
  // *"why did yours go away just because I said unmet? It better come back when I switch to met."*
  test("the outgoing state's OTHER signers are stashed, not lost", () => {
    const { pairs } = pressClaim({ mark: { state: "met", by: "buAPI|you", at: 111 }, value: "unmet" });
    expect(pairs.state).toBe("unmet");
    expect(pairs.by).toBe("you");
    expect(pairs.metBy).toBe("buAPI");
    expect(pairs.unmetBy).toBe(null);
  });

  test("and they come BACK when the state returns", () => {
    const { pairs } = pressClaim({
      mark: { state: "unmet", by: "you", at: 222 },
      attrs: { metBy: "buAPI|work-manager" },
      value: "met",
    });
    expect(pairs.by).toBe("buAPI|work-manager|you");
    expect(pairs.metBy).toBe(null);
  });

  test("your own name never comes back twice out of the stash", () => {
    const { pairs } = pressClaim({ mark: { state: "unmet", by: "" }, attrs: { metBy: "you|buAPI" }, value: "met" });
    expect(pairs.by).toBe("buAPI|you");
  });

  // TWO DIFFERENT KEYS AND I HAD THEM BACKWARDS WRITING THIS — which is the reason the rules are
  // out of a closure and under a test at all. The RESTORE key (the state being entered) is always
  // written, as `null`, so a stale stash cannot resurrect signatures that were never re-earned. The
  // STASH key is written only when there is an outgoing state with other signers on it.
  test("from unchecked: the restore key is cleared, and there is nothing to stash", () => {
    const { pairs } = pressClaim({ mark: {}, value: "met" });
    expect(pairs.state).toBe("met");
    expect(pairs.by).toBe("you");
    expect(pairs.metBy).toBe(null);
    expect("unmetBy" in pairs).toBe(false);
  });

  test("a flip from a state only YOU signed stashes nothing — there is nobody to bring back", () => {
    const { pairs } = pressClaim({ mark: { state: "met", by: "you" }, value: "unmet" });
    expect(pairs.metBy).toBe(null);
    expect(pairs.unmetBy).toBe(null);
  });

  test("a flip carries the note across — a mark changes, a record does not", () => {
    const { next } = pressClaim({ mark: { state: "met", by: "you", note: "measured twice" }, value: "unmet" });
    expect(next.note).toBe("measured twice");
  });
});

// The roll-up presses as the same signer the card does; `who` exists so a non-human caller can
// never be mistaken for him by accident.
test("the signer is 'you' unless a caller says otherwise", () => {
  expect(pressClaim({ mark: {}, value: "met" }).pairs.by).toBe("you");
  expect(pressClaim({ mark: {}, value: "met", who: "buAPI" }).pairs.by).toBe("buAPI");
});
