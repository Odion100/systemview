import React from "react";
import { render, fireEvent } from "@testing-library/react";
import Claims from "./Claims";
import { MarkdownMembersProvider, MarkdownWriteProvider } from "../context";

// THE LENS — one grouping for the links row, and the DEFAULT follows the document's phase. These
// tests discriminate: against a bar that always groups by signature (the old behaviour), the
// fresh-contract and in-flight cases both fail, because their chips would all gather under one
// "unchecked" tail instead of under their kinds and owners.

const mount = (source) =>
  render(
    <MarkdownMembersProvider value={{ projectCode: "systemview-test", source }}>
      <Claims />
    </MarkdownMembersProvider>,
  );

const groupWords = (container) =>
  [...container.querySelectorAll(".md-claims__who")].map((e) => e.textContent);

const lensWord = (container) => container.querySelector(".md-claims__lens-word")?.textContent;

const FRESH = [
  "::claim[When a user saves, the row updates]{id=c-one kind=contractual}",
  "::claim[When a user runs the suite, it passes]{id=c-two kind=behavioral}",
  "::claim[Look at the page, it reads clean]{id=c-three kind=experiential}",
].join("\n\n");

describe("the lens defaults by phase", () => {
  it("a fresh contract reads BY KIND, in the law's own descent", () => {
    const { container } = mount(FRESH);
    expect(lensWord(container)).toBe("kind");
    // the law's words, in the descent's order — not first-appearance, not the attribute spelling
    expect(groupWords(container)).toEqual(["contractual", "behavioural", "experiential"]);
  });

  it("work in flight reads BY OWNER, undeclared gathering last under the header's own word", () => {
    const src = [
      "::claim[When a user saves, the row updates]{id=c-one kind=contractual owner=buapi state=met by=buapi-7 at=1}",
      "::claim[When a user asks, the hub answers]{id=c-two kind=behavioral owner=buapi}",
      "::claim[Look at the page]{id=c-three kind=experiential}",
    ].join("\n\n");
    const { container } = mount(src);
    expect(lensWord(container)).toBe("owner");
    expect(groupWords(container)).toEqual(["buapi", "owner?"]);
  });

  it("a finished document reads BY CHECKED — the first signature, countersigns relocating nothing", () => {
    // ALL MET in the bar's own strict sense: each mark carries its note and its kind's proof in
    // the fold, because `met` is never just the state word.
    const src = [
      '::::claim[When a user saves, the row updates]{id=c-one kind=behavioral state=met by=sv-3|him at=1 note="ran it"}',
      ":::cmd",
      "echo ok",
      ":::",
      "::::",
      "",
      '::::claim[When a user asks, the hub answers]{id=c-two kind=behavioral state=met by=buapi-7 at=1 note="ran it"}',
      ":::cmd",
      "echo ok",
      ":::",
      "::::",
    ].join("\n");
    const { container } = mount(src);
    expect(lensWord(container)).toBe("checked");
    expect(groupWords(container)).toEqual(["sv-3", "buapi-7"]);
  });
});

describe("the nudge", () => {
  it("re-keys the same chips without changing what exists", () => {
    const { container } = mount(FRESH);
    const chips = () => [...container.querySelectorAll(".md-claims__link")].map((e) => e.textContent);
    const before = chips().sort();
    fireEvent.click(container.querySelector('[aria-label="next grouping"]'));
    expect(lensWord(container)).toBe("owner"); // kind → owner
    expect(chips().sort()).toEqual(before);
    fireEvent.click(container.querySelector('[aria-label="next grouping"]'));
    expect(lensWord(container)).toBe("checked"); // owner → by
    expect(groupWords(container)).toEqual(["unchecked"]); // nothing signed in a fresh contract
    fireEvent.click(container.querySelector('[aria-label="previous grouping"]'));
    expect(lensWord(container)).toBe("owner"); // and back
  });
});

// THE CHECK BESIDE EACH CLAIM AND EACH ROW — his ask: *"get a little check next to the claims and
// the list. If I check them off, I will easily track them."*
//
// REWRITTEN AFTER HE SAW THE FIRST ONE, and both corrections are pinned here because I made each of
// them against an explicit warning:
//   · *"why the fuck did you put any design around the check? Why isn't it just a check? Very
//     subtle. Text right next to text."* — it had a border, a fill and a radius
//   · *"I said use the check that's used to check off in claims, but I saw that there was two checks
//     and I knew you was going to be lazy."* — the card has two, and I took the corner button that
//     ASSERTS a state instead of the signer badge that CHECKS OFF
describe("the check in the links row", () => {
  const MIXED = [
    "::claim[When a user presses the check, the signature lands]{id=c-one kind=contractual state=met by=systemview-test at=111 note=walked}",
    "::claim[When the hub is asked for a missing record, it says so]{id=c-two kind=contractual}",
    "::claim[When a proof does not run, no chip reads as a pass]{id=c-three kind=behavioral state=unmet by=you at=222 note=masked}",
  ].join("\n\n");

  const writable = (source, write) =>
    render(
      <MarkdownWriteProvider value={{ editable: true, setAttr: write.setAttr, setAttrs: write.setAttrs }}>
        <MarkdownMembersProvider value={{ projectCode: "systemview-test", source }}>
          <Claims />
        </MarkdownMembersProvider>
      </MarkdownWriteProvider>,
    );

  const checkFor = (container, id) =>
    [...container.querySelectorAll(".md-claims__check")].find(
      (b) => (b.nextElementSibling || {}).textContent === id,
    );

  it("is JUST A CHECK — it carries no button class of its own", () => {
    const { container } = mount(MIXED);
    const check = container.querySelector(".md-claims__check");
    // `md-claim__btn` is the card's CORNER control. Borrowing it is what put a box in the list.
    expect(check.className).not.toContain("md-claim__btn");
    expect(check.textContent).toBe("✓");
  });

  // FILLED MEANS YOU SIGNED, not that the claim is met — the signer badge's grammar. c-one is met
  // by somebody else, so the row's question ("have I checked it off") is still unanswered.
  it("is hollow for a claim somebody ELSE marked", () => {
    const { container } = mount(MIXED);
    expect(checkFor(container, "c-one").className).not.toContain("is-on");
    expect(checkFor(container, "c-three").className).toContain("is-on");
  });

  // THE GLYPH SAYS WHAT IS BEING SIGNED. On an unmet claim a check-off signs "not met, and I
  // checked" — so it wears the ✗, exactly as the card's badges do.
  it("wears ✗ on an unmet claim", () => {
    const { container } = mount(MIXED);
    expect(checkFor(container, "c-three").textContent).toBe("✗");
    expect(checkFor(container, "c-three").className).toContain("md-claims__check--unmet");
  });

  it("checking off an unmarked claim writes the mark on ITS line", () => {
    const writes = [];
    const { container } = writable(MIXED, { setAttr: (line, pairs) => writes.push({ line, pairs }) });
    fireEvent.click(checkFor(container, "c-two"));
    expect(writes).toHaveLength(1);
    expect(writes[0].pairs.state).toBe("met");
    expect(writes[0].pairs.by).toBe("you");
    expect(writes[0].line).toBeGreaterThan(1);
  });

  // THE DIFFERENCE BETWEEN THE TWO CHECKS, and the reason the lazy one was wrong: checking off an
  // UNMET claim AGREES with unmet. The corner button would have flipped it to met — turning "I have
  // looked at this" into "this works", from a list.
  it("checking off an unmet claim AGREES with unmet — it does not flip it", () => {
    const UNSIGNED_UNMET = "::claim[When a proof does not run, no chip reads as a pass]{id=c-x kind=behavioral state=unmet by=buAPI at=222 note=masked}";
    const writes = [];
    const { container } = writable(UNSIGNED_UNMET, { setAttr: (line, pairs) => writes.push({ line, pairs }) });
    fireEvent.click(checkFor(container, "c-x"));
    expect(writes[0].pairs).toEqual({ by: "buAPI|you" });
    expect(writes[0].pairs.state).toBeUndefined();
  });

  it("pressing a claim you already signed steps your signature off", () => {
    const writes = [];
    const { container } = writable(MIXED, { setAttr: (line, pairs) => writes.push({ line, pairs }) });
    fireEvent.click(checkFor(container, "c-three"));
    expect(writes[0].pairs).toEqual({ state: null, by: null, at: null });
  });

  it("is disabled where the document cannot be written", () => {
    const { container } = mount(MIXED);
    expect(container.querySelector(".md-claims__check").disabled).toBe(true);
  });
});

// *"I guess each person listed is no one special, huh? I mean, it still has to remain agnostic."*
// He asked for a check next to the claims AND next to the list; the rows got nothing.
describe("the row's own check", () => {
  const BY_OWNER = [
    "::claim[a]{id=a1 owner=buAPI}",
    "::claim[b]{id=a2 owner=buAPI}",
    "::claim[c]{id=b1 owner=work-manager state=met by=you at=1}",
  ].join("\n\n");

  const rowCheck = (container, who) =>
    [...container.querySelectorAll(".md-claims__group")].find(
      (g) => (g.querySelector(".md-claims__who") || {}).textContent === who,
    ).querySelector(".md-claims__check--row");

  const writable = (source, setAttrs) =>
    render(
      <MarkdownWriteProvider value={{ editable: true, setAttr: () => {}, setAttrs }}>
        <MarkdownMembersProvider value={{ projectCode: "systemview-test", source }}>
          <Claims />
        </MarkdownMembersProvider>
      </MarkdownWriteProvider>,
    );

  it("every row carries one, whatever the row IS — this is the agnostic part", () => {
    const { container } = mount(BY_OWNER);
    const rows = [...container.querySelectorAll(".md-claims__group")];
    expect(rows.length).toBeGreaterThan(1);
    rows.forEach((g) => expect(g.querySelector(".md-claims__check--row")).toBeTruthy());
  });

  // ONE SAVE, NOT N. Sequential setAttr calls each start from the source as it was before the save
  // and clobber each other — a row of two would land one.
  it("signs every unsigned claim in the row in ONE write", () => {
    let got = null;
    const { container } = writable(BY_OWNER, (writes) => (got = writes));
    fireEvent.click(rowCheck(container, "buAPI"));
    expect(got).toHaveLength(2);
    expect(got.map((w) => w.pairs.by)).toEqual(["you", "you"]);
    expect(new Set(got.map((w) => w.line)).size).toBe(2);
  });

  it("is filled once you have signed everything under it, and then presses nothing", () => {
    let got = null;
    const { container } = writable(BY_OWNER, (writes) => (got = writes));
    const done = rowCheck(container, "work-manager");
    expect(done.className).toContain("is-on");
    fireEvent.click(done);
    expect(got).toBe(null);
  });
});
