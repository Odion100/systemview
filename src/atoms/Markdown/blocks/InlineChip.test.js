import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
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

  // THE HONEST DEGRADATION. A caller that could not resolve the name hands no `Block`, and then the
  // chip must not grow a press that opens nothing — a control that cannot act should not be a
  // control. This is the shape every chip had before 2026-12-21.
  test("with no block to open it presses nothing — a span, not a button", () => {
    const { container } = render(<InlineChip name="commit" attrs={{ sha: "abc1234" }} />);
    expect(container.querySelector("button")).toBeNull();
    expect(container.querySelector("a")).toBeNull();
    expect(container.querySelector(".md-chip").getAttribute("title")).toContain("on a line of its own");
  });
});

// ─── THE CHIP THAT OPENS ────────────────────────────────────────────────────────────────────────
//
// His ask: *"the ones that are in line should still have all the same functionality as the ones
// that don't… You gotta click it to bring it up or something, and then when you click out of it, it
// goes away."*
describe("the chip opens the real block", () => {
  const Block = ({ name, kind, attrs, label }) => (
    <div data-testid="the-block">
      {name}/{kind}/{label || ""}/{attrs.sha || ""}
    </div>
  );

  test("it is a button when there is a block behind it, and says so", () => {
    const { container } = render(<InlineChip name="commit" attrs={{ sha: "abc1234" }} Block={Block} />);
    const btn = container.querySelector("button.md-chip--opens");
    expect(btn).toBeInTheDocument();
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    expect(btn.getAttribute("title")).toContain("click to open it here");
  });

  test("closed, the block is not rendered at all — a document can hold dozens of these", () => {
    render(<InlineChip name="commit" attrs={{ sha: "abc1234" }} Block={Block} />);
    expect(screen.queryByTestId("the-block")).toBeNull();
  });

  // THE WHOLE POINT: what opens is the real component, at BLOCK weight, carrying the chip's own
  // attributes — not a summary of it and not a second rendering.
  test("clicking opens the real component at block weight with its attributes", () => {
    const { container } = render(
      <InlineChip name="commit" label="the fix" attrs={{ sha: "abc1234" }} Block={Block} />
    );
    fireEvent.click(container.querySelector("button.md-chip--opens"));
    expect(screen.getByTestId("the-block")).toHaveTextContent("commit/leaf/the fix/abc1234");
    expect(container.querySelector("button.md-chip--opens").getAttribute("aria-expanded")).toBe("true");
  });

  test("clicking it again closes it", () => {
    const { container } = render(<InlineChip name="commit" attrs={{ sha: "abc1234" }} Block={Block} />);
    const btn = container.querySelector("button.md-chip--opens");
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(screen.queryByTestId("the-block")).toBeNull();
  });

  // *"when you click out of it, it goes away"* — and a press INSIDE it must not, or the block's own
  // controls would close the panel they are in before they could act.
  test("a press outside closes it; a press inside does not", () => {
    const { container } = render(<InlineChip name="commit" attrs={{ sha: "abc1234" }} Block={Block} />);
    fireEvent.click(container.querySelector("button.md-chip--opens"));

    fireEvent.mouseDown(screen.getByTestId("the-block"));
    expect(screen.getByTestId("the-block")).toBeInTheDocument();

    fireEvent.mouseDown(document.body);
    expect(screen.queryByTestId("the-block")).toBeNull();
  });

  test("Escape closes it and the focus comes back to the chip", () => {
    const { container } = render(<InlineChip name="commit" attrs={{ sha: "abc1234" }} Block={Block} />);
    const btn = container.querySelector("button.md-chip--opens");
    fireEvent.click(btn);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByTestId("the-block")).toBeNull();
    expect(document.activeElement).toBe(btn);
  });

  // THE PORTAL IS LOAD-BEARING AND EASY TO UNDO. `.markdown` styles `p { overflow: auto }`, and
  // `code-pane` / `system-viewer` are `overflow: hidden` above it — so a panel rendered inside the
  // chip's own span is clipped to the paragraph's line box. Measured in a real browser: a 197px
  // panel painted 3px. This test fails the moment somebody moves it back in.
  test("the panel is portalled out of the chip, not nested inside it", () => {
    const { container } = render(<InlineChip name="commit" attrs={{ sha: "abc1234" }} Block={Block} />);
    fireEvent.click(container.querySelector("button.md-chip--opens"));
    expect(container.querySelector(".md-chip-pop__panel")).toBeNull();
    expect(document.body.querySelector(".md-chip-pop__panel")).toBeInTheDocument();
  });

  // THE SCOPE TRAVELS WITH THE PORTAL, OR THE BLOCK ARRIVES UNSTYLED. Every block's CSS is written
  // inside `.markdown { }`, so a panel on `document.body` with no scope class renders raw markup —
  // *"that's not how commit blocks look at all… maybe the styling ain't getting to it."*
  test("the panel carries the markdown scope copied off the chip's host", () => {
    const { container } = render(
      <div className="markdown markdown--dark">
        <InlineChip name="commit" attrs={{ sha: "aaa" }} Block={Block} />
      </div>
    );
    fireEvent.click(container.querySelector("button.md-chip--opens"));
    const panel = document.body.querySelector(".md-chip-pop__panel");
    expect(panel.className).toContain("markdown");
    expect(panel.className).toContain("markdown--dark");
  });

  // NO `.markdown` ANCESTOR IS THE COMMON CASE, not the edge one — the chat renders prose as
  // `chat-md__p`, so a chip in a bubble finds nothing to copy. Defaulting to the bare light class
  // opened a WHITE panel over his dark window; the fallback is the app's real state.
  test("with no markdown host it still names a scope rather than rendering unscoped", () => {
    const { container } = render(
      <div className="chat-md__p">
        <InlineChip name="commit" attrs={{ sha: "aaa" }} Block={Block} />
      </div>
    );
    fireEvent.click(container.querySelector("button.md-chip--opens"));
    expect(document.body.querySelector(".md-chip-pop__panel").className).toContain("markdown");
  });

  // ONE AT A TIME, ACROSS THE WHOLE PAGE. Each chip only knew its own state, so opening a second
  // left the first standing — *"you just created random pop-ups?"*
  test("opening one closes any other that is open", () => {
    const { container } = render(
      <div>
        <InlineChip name="commit" attrs={{ sha: "aaa" }} Block={Block} />
        <InlineChip name="cmd" attrs={{ id: "bbb" }} Block={Block} />
      </div>
    );
    const [one, two] = container.querySelectorAll("button.md-chip--opens");
    fireEvent.click(one);
    expect(document.body.querySelectorAll(".md-chip-pop__panel").length).toBe(1);
    fireEvent.click(two);
    expect(document.body.querySelectorAll(".md-chip-pop__panel").length).toBe(1);
    expect(one.getAttribute("aria-expanded")).toBe("false");
    expect(two.getAttribute("aria-expanded")).toBe("true");
  });

  // ONE BAD BLOCK IS NOT A BAD DOCUMENT — the same containment the document renderer gives a block
  // on its own line. A directive renders arbitrary component code against attributes a human typed.
  test("a block that throws is contained, and the prose around the chip survives", () => {
    const Boom = () => {
      throw new Error("bad attrs");
    };
    const { container } = render(<InlineChip name="chart" attrs={{ id: "c1" }} Block={Boom} />);
    fireEvent.click(container.querySelector("button.md-chip--opens"));
    // THE PANEL IS PORTALLED TO THE BODY, so it is not under `container` — `.markdown`'s paragraph
    // carries `overflow: auto` and clipped an in-place panel to a 3px sliver (measured in a real
    // browser, 2026-12-21). Querying the container here would pass for the wrong reason.
    expect(document.body.querySelector(".md-chip-pop__panel")).toBeInTheDocument();
    expect(container.querySelector("button.md-chip--opens")).toBeInTheDocument();
  });
});
