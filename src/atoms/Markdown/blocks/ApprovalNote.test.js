import React from "react";
import { render } from "@testing-library/react";
import Approval from "./Approval";

// HIS REPORT, 2026-12-20, with a screenshot: RFC-057's approval block "is showing as empty… I
// looked at the text and nothing seems wrong." Nothing was wrong with the text. The block is
// self-closing — all of its content lives in attributes — and the component rendered `{children}`
// into a div regardless, so an approval with no body drew a blank gap. The `note=` holding seven
// hundred characters of why it was approved was rendered nowhere at all.
//
// Same family as the one-line callout that drew an empty box (note j7od): a component reading only
// `children` says nothing when the content arrived as an attribute.

const NOTE =
  "APPROVED IN CONVERSATION, 2026-12-20, in these words: 'The design is approved implicitly.'";

describe("an approval says what it was given", () => {
  it("renders the NOTE when the block is self-closing — the RFC-057 case", () => {
    const { container } = render(<Approval attrs={{ ask: "Approve it", verdict: "approved", note: NOTE }} line={1} />);
    expect(container.textContent).toContain("APPROVED IN CONVERSATION");
  });

  it("draws NO body box when there are no children, instead of an empty one", () => {
    const { container } = render(<Approval attrs={{ ask: "Approve it" }} line={1} />);
    expect(container.querySelector(".md-approval__body")).toBeNull();
  });

  it("still renders children when it has them — the container form is unchanged", () => {
    const { container } = render(
      <Approval attrs={{ ask: "Approve it" }} line={1}>
        <p>the proposal</p>
      </Approval>,
    );
    expect(container.querySelector(".md-approval__body")).not.toBeNull();
    expect(container.textContent).toContain("the proposal");
  });

  it("shows BOTH when it has both — the note is not swallowed by a body", () => {
    const { container } = render(
      <Approval attrs={{ ask: "Approve it", note: NOTE }} line={1}>
        <p>the proposal</p>
      </Approval>,
    );
    expect(container.textContent).toContain("the proposal");
    expect(container.textContent).toContain("APPROVED IN CONVERSATION");
  });

  it("shows the note even with no verdict yet — a reason outlives the press", () => {
    const { container } = render(<Approval attrs={{ ask: "Approve it", note: "because of X" }} line={1} />);
    expect(container.textContent).toContain("because of X");
  });

  it("draws no note row for an empty or whitespace note", () => {
    const { container } = render(<Approval attrs={{ ask: "a", note: "   " }} line={1} />);
    expect(container.querySelector(".md-approval__why")).toBeNull();
  });
});
