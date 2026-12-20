import React from "react";
import { render } from "@testing-library/react";
import Decision from "./Decision";

// AUDITED 2026-12-20, not reported: ten decision blocks across five real documents carry `title=`
// with no `label=`, and this block read only the lifted `label`. Every one of those decisions
// rendered with no heading — the one line saying what was being decided, invisible.

describe("a decision shows its heading whichever word was used", () => {
  it("renders the lifted label, as it always did", () => {
    const { container } = render(<Decision label="Which store wins" line={1} />);
    expect(container.textContent).toContain("Which store wins");
  });

  it("renders title= too — the spelling ten live documents actually use", () => {
    const { container } = render(<Decision attrs={{ title: "A forum notification has no destination" }} line={1} />);
    expect(container.textContent).toContain("A forum notification has no destination");
  });

  it("prefers the lifted label when a block carries both, since that is the canonical one", () => {
    const { container } = render(<Decision label="the label" attrs={{ title: "the title" }} line={1} />);
    expect(container.textContent).toContain("the label");
    expect(container.textContent).not.toContain("the title");
  });

  it("draws no heading row at all when neither is given", () => {
    const { container } = render(<Decision line={1} />);
    expect(container.querySelector(".md-decision__question")).toBeNull();
  });

  it("treats a whitespace-only title as absent rather than drawing an empty heading", () => {
    const { container } = render(<Decision attrs={{ title: "   " }} line={1} />);
    expect(container.querySelector(".md-decision__question")).toBeNull();
  });
});
