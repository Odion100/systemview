import React from "react";
import { render, screen } from "@testing-library/react";
import InlineChip from "./InlineChip";

// WHAT A BLOCK LOOKS LIKE WRITTEN IN A SENTENCE. Rendered, not reasoned about — the failure this
// replaces was raw source on the page, so the one thing worth asserting is that something is drawn
// and that it says which block it is.
describe("the generic inline chip", () => {
  test("names the block and what it points at", () => {
    render(<InlineChip name="commit" attrs={{ sha: "93b970e0", project: "systemview" }} />);
    expect(screen.getByText("commit")).toHaveClass("md-chip__kind");
    expect(screen.getByText("93b970e0")).toBeInTheDocument();
  });

  test("a label beats the attribute bag", () => {
    render(<InlineChip name="test" label="TestService.CLI.probe" attrs={{ id: "t1" }} />);
    expect(screen.getByText("TestService.CLI.probe")).toBeInTheDocument();
  });

  // The author needs to learn WHY their block came out small, and the title is where that is said.
  test("its title says the block has a fuller form on its own line, and lists the bag", () => {
    const { container } = render(<InlineChip name="diff" attrs={{ src: "api/index.js", render: "link" }} />);
    const title = container.querySelector(".md-chip").getAttribute("title");
    expect(title).toContain("on a line of its own");
    expect(title).toContain("src=api/index.js");
    // `render=` is the instruction, not a property of the thing — it does not belong in the summary
    expect(title).not.toContain("render=");
  });

  // A chip that drew nothing would be the blank the whole seam exists to replace.
  test("with nothing to point at it still draws its name", () => {
    const { container } = render(<InlineChip name="task" attrs={{}} />);
    expect(container.querySelector(".md-chip--block")).toBeInTheDocument();
    expect(screen.getByText("task")).toBeInTheDocument();
  });

  test("it presses nothing — it is a span, not a button", () => {
    const { container } = render(<InlineChip name="commit" attrs={{ sha: "abc1234" }} />);
    expect(container.querySelector("button")).toBeNull();
    expect(container.querySelector("a")).toBeNull();
  });
});
