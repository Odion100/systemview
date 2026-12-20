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

  // A STAMP WITH NO SIGNATURE. `by=` is written 8 times and `at=` 8 times on real approvals across
  // the repos, `for=` twice, and the block rendered none of them — so a settled approval said
  // "written into the document" without ever saying by whom or when, which is what a reader of one
  // most wants to know. Found by the same attribute diff as the callout's type=.
  it("a settled approval is signed — who gave the verdict, and when", () => {
    const { container } = render(
      <Approval attrs={{ ask: "Approve it", verdict: "approved", by: "systemview-test", at: "2026-12-01" }} line={1} />,
    );
    const who = container.querySelector(".md-approval__stamp-who");
    expect(who).not.toBeNull();
    expect(who.textContent).toContain("systemview-test");
    expect(who.textContent).toMatch(/Dec/);
  });

  // `at=` ARRIVES TWO WAYS and both are the same fact to a reader: epoch milliseconds from a press,
  // a plain day when an agent recorded one by hand.
  it("reads the moment whether it came from a press or a hand", () => {
    const ms = render(<Approval attrs={{ verdict: "approved", at: "1796083200000" }} line={1} />);
    expect(ms.container.querySelector(".md-approval__stamp-who").textContent).toMatch(/\d{4}/);
    const day = render(<Approval attrs={{ verdict: "approved", at: "2026-12-01" }} line={2} />);
    expect(day.container.querySelector(".md-approval__stamp-who").textContent).toMatch(/Dec/);
  });

  it("an unparseable moment is shown as written rather than as Invalid Date", () => {
    const { container } = render(<Approval attrs={{ verdict: "approved", at: "sometime in March" }} line={1} />);
    expect(container.querySelector(".md-approval__stamp-who").textContent).toContain("sometime in March");
    expect(container.textContent).not.toContain("Invalid");
  });

  it("an unsigned verdict still stamps, with no empty signature hanging off it", () => {
    const { container } = render(<Approval attrs={{ verdict: "rejected" }} line={1} />);
    expect(container.querySelector(".md-approval__stamp")).not.toBeNull();
    expect(container.querySelector(".md-approval__stamp-who")).toBeNull();
  });

  // WHO IS BEING ASKED — on a cross-repo RFC that is the whole point of the block.
  it("names the party the approval is addressed to", () => {
    const { container } = render(<Approval attrs={{ ask: "Approve it", for: "buAPI" }} line={1} />);
    expect(container.querySelector(".md-approval__for").textContent).toBe("buAPI");
  });

  it("an approval addressed to nobody renders no empty slot for one", () => {
    const { container } = render(<Approval attrs={{ ask: "Approve it" }} line={1} />);
    expect(container.querySelector(".md-approval__for")).toBeNull();
  });
});
