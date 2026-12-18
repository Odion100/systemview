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

// THE CHECK BESIDE EACH CLAIM — his ask: *"get a little check next to the claims and the list. If I
// check them off, I will easily track them."* Walking the contract from the bar instead of
// scrolling to each card.
describe("the check in the links row", () => {
  const MIXED = [
    "::claim[When a user presses the check, the signature lands]{id=c-one kind=contractual state=met by=systemview-test at=111 note=walked}",
    "::claim[When the hub is asked for a missing record, it says so]{id=c-two kind=contractual}",
    "::claim[When a proof does not run, no chip reads as a pass]{id=c-three kind=behavioral state=unmet by=you at=222 note=masked}",
  ].join("\n\n");

  const writable = (source, setAttr) =>
    render(
      <MarkdownWriteProvider value={{ editable: true, setAttr }}>
        <MarkdownMembersProvider value={{ projectCode: "systemview-test", source }}>
          <Claims />
        </MarkdownMembersProvider>
      </MarkdownWriteProvider>,
    );

  it("every claim carries one, and only the MET ones are on", () => {
    const { container } = mount(MIXED);
    const checks = [...container.querySelectorAll(".md-claims__check")];
    expect(checks).toHaveLength(3);
    expect(checks.filter((b) => b.className.includes("is-on"))).toHaveLength(1);
  });

  // IT IS THE CARD'S BUTTON, not a lookalike — the class is what makes the glyph, the size and the
  // green one definition instead of two that drift.
  it("wears the card's own class", () => {
    const { container } = mount(MIXED);
    const check = container.querySelector(".md-claims__check");
    expect(check.className).toContain("md-claim__btn");
    expect(check.className).toContain("md-claim__btn--met");
    expect(check.textContent).toBe("✓");
  });

  it("pressing an unchecked claim writes the mark on ITS line", () => {
    const writes = [];
    const { container } = writable(MIXED, (line, pairs) => writes.push({ line, pairs }));
    const checks = [...container.querySelectorAll(".md-claims__check")];
    const two = checks.find((b) => (b.nextElementSibling || {}).textContent === "c-two");
    fireEvent.click(two);
    expect(writes).toHaveLength(1);
    expect(writes[0].pairs.state).toBe("met");
    expect(writes[0].pairs.by).toBe("you");
    // the line is the CLAIM's, not the roll-up's — a press from the bar edits the card
    expect(writes[0].line).toBeGreaterThan(1);
  });

  // THE PRESS IS THE CARD'S PRESS. Pressing a claim somebody else marked met is agreement, not an
  // overwrite — the behaviour `claimPress` holds and the whole reason it was extracted.
  it("pressing an already-met claim COUNTERSIGNS rather than overwriting", () => {
    const writes = [];
    const { container } = writable(MIXED, (line, pairs) => writes.push({ line, pairs }));
    const one = [...container.querySelectorAll(".md-claims__check")].find(
      (b) => (b.nextElementSibling || {}).textContent === "c-one",
    );
    fireEvent.click(one);
    expect(writes[0].pairs).toEqual({ by: "systemview-test|you" });
  });

  it("is disabled where the document cannot be written", () => {
    const { container } = mount(MIXED);
    expect(container.querySelector(".md-claims__check").disabled).toBe(true);
  });
});
