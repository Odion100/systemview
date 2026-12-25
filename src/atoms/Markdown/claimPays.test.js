import { paysFrom, claimsOf } from "./claims";

// AN EMPTY PROOF BLOCK PROVED A CLAIM — autobot's finding, 2026-12-25, mirrored here because the
// hole was identical on both sides of the same rule. `proofRe` asks whether a proof-shaped
// directive is present, which is a question about the NAME; that is right for an index and wrong
// for a verdict, because an empty block satisfies it.
//
// THE RULE, in words, and it is the RULE that crossed the repo boundary rather than the code:
// a LEAF pays from a non-empty label or a non-empty attribute; a CONTAINER pays from a non-empty
// body; METADATA IS NOT CONTENT.
//
// HALF OF THIS FILE GUARDS THE FIX RATHER THAN THE BUG, and that is deliberate. Autobot measured
// that the obvious version — "the body must be non-empty" — marks EVERY LEAF PROOF IN THE SYSTEM
// unproved, because a leaf has no body by construction. Those cases are below, and they would have
// been shipped broken by a fix that did not split by form first.

describe("the hole: an empty proof block must not pay", () => {
  it("AN EMPTY CONTAINER PAYS NOTHING — the opening fence is a name, not evidence", () => {
    expect(paysFrom([":::cmd", ":::"], 0)).toBe(false);
    expect(paysFrom([":::run", ":::"], 0)).toBe(false);
    expect(paysFrom([":::run", "   ", "", ":::"], 0)).toBe(false);
  });

  it("METADATA IS NOT CONTENT — naming a project does not turn an empty run into a proof", () => {
    expect(paysFrom([':::run{project=systemview-test}', ":::"], 0)).toBe(false);
  });

  it("but a container with ANYTHING in it pays", () => {
    expect(paysFrom([":::run", "- Math.add(1, 2)", ":::"], 0)).toBe(true);
    expect(paysFrom([":::cmd", "yarn test", ":::"], 0)).toBe(true);
  });

  it("an opener whose closer never arrives still pays from what IS there — a jammed fold must not also unmark the work", () => {
    expect(paysFrom([":::run", "- Service.method()"], 0)).toBe(true);
    expect(paysFrom([":::run"], 0)).toBe(false);
  });
});

describe("the fix's own blast radius: every LEAF form keeps paying", () => {
  it("A BRACKET LABEL IS CONTENT — this is the commonest proof in the live documents", () => {
    expect(paysFrom(["::cmd[yarn test:api]"], 0)).toBe(true);
    expect(paysFrom(["::file[reports/a-thing.md]"], 0)).toBe(true);
  });

  it("AN ATTRIBUTE BAG IS CONTENT — a leaf carries its evidence in the bag, not in a body", () => {
    expect(paysFrom(["::test{ns=Service.Module.method}"], 0)).toBe(true);
  });

  it("A TAG PAYS FROM ITS LABEL, and from an attribute when it has no label", () => {
    expect(paysFrom(["<cmd>yarn verify</cmd>"], 0)).toBe(true);
    expect(paysFrom(['<image src="shot.png"/>'], 0)).toBe(true);
    expect(paysFrom(["<file>docs/thing.md</file>"], 0)).toBe(true);
  });

  it("AND AN EMPTY TAG DOES NOT — the leaf half of the same hole", () => {
    expect(paysFrom(["<run></run>"], 0)).toBe(false);
    expect(paysFrom(["<test></test>"], 0)).toBe(false);
  });

  it("an empty bracket and an empty bag pay nothing either", () => {
    expect(paysFrom(["::cmd[]"], 0)).toBe(false);
    expect(paysFrom(["::test{}"], 0)).toBe(false);
  });
});

describe("an unrecognised shape is PAID, not refused", () => {
  it("because silently unmarking real work is a worse failure than the hole being closed", () => {
    expect(paysFrom(["something nobody has written before"], 0)).toBe(true);
  });
});

describe("end to end, through the count a ::claims block draws", () => {
  // The real shape: a bracket statement, an attribute bag, and a fold whose inner fence is LONGER
  // than the claim's own — the nesting rule this parser and the renderer both hold to.
  const doc = (fold) =>
    [
      ':::claim[The thing is true]{id=c1 kind=contractual state=met by=you note="checked it"}',
      ...fold,
      ":::",
    ].join("\n");

  it("A CLAIM WHOSE ONLY PROOF IS AN EMPTY RUN READS UNPROVED, and is counted in the said-vs-shown gap", () => {
    const c = claimsOf(doc(["::::run", "::::"]));
    expect(c.met).toBe(0);
    expect(c.unproved).toBe(1);
  });

  it("and the same claim with one line in that run reads met", () => {
    const c = claimsOf(doc(["::::run", "- Math.add(1, 2)", "::::"]));
    expect(c.met).toBe(1);
    expect(c.unproved).toBe(0);
  });
});
