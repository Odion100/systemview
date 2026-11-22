import React from "react";
import { render, fireEvent } from "@testing-library/react";
import Claims from "./Claims";
import { MarkdownMembersProvider } from "../context";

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
    expect(lensWord(container)).toBe("by kind");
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
    expect(lensWord(container)).toBe("by owner");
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
    expect(lensWord(container)).toBe("by checked");
    expect(groupWords(container)).toEqual(["sv-3", "buapi-7"]);
  });
});

describe("the nudge", () => {
  it("re-keys the same chips without changing what exists", () => {
    const { container } = mount(FRESH);
    const chips = () => [...container.querySelectorAll(".md-claims__link")].map((e) => e.textContent);
    const before = chips().sort();
    fireEvent.click(container.querySelector('[aria-label="next grouping"]'));
    expect(lensWord(container)).toBe("by owner"); // kind → owner
    expect(chips().sort()).toEqual(before);
    fireEvent.click(container.querySelector('[aria-label="next grouping"]'));
    expect(lensWord(container)).toBe("by checked"); // owner → by
    expect(groupWords(container)).toEqual(["unchecked"]); // nothing signed in a fresh contract
    fireEvent.click(container.querySelector('[aria-label="previous grouping"]'));
    expect(lensWord(container)).toBe("by owner"); // and back
  });
});
