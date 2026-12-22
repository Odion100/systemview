import React from "react";
import { render } from "@testing-library/react";
import { Callout } from "./Structure";

// A ONE-LINE CALLOUT DREW AN EMPTY BOX — his report: *"the callout block is not showing text when
// you guys are dropping it in the chat."* `<callout>text</callout>` on one line translates to
// `::callout[text]`, the LABEL form; this component only read `children`, so the mark rendered
// beside nothing. Both forms have to say what they were given.

describe("a callout says what it was given", () => {
  it("renders its LABEL when it has no children — the one-line form", () => {
    const { container } = render(<Callout label="The counts are not on screen yet." />);
    expect(container.textContent).toContain("The counts are not on screen yet.");
  });

  it("still renders CHILDREN — the multi-line container form is unchanged", () => {
    const { container } = render(
      <Callout label="">
        <p>the body as markdown</p>
      </Callout>,
    );
    expect(container.textContent).toContain("the body as markdown");
  });

  // BOTH ARE DRAWN — this test used to assert the opposite, on the assumption that a label beside a
  // body was the same text twice. It is not: `<callout>the lead sentence` folds that sentence into
  // the label and leaves the rest as children, so dropping one lost the author's opening line.
  // Measured 2026-12-20 on two documents already on disk.
  it("draws the label as a lead ABOVE the body when it has both", () => {
    const { container } = render(
      <Callout label="the lead sentence">
        <p>the body</p>
      </Callout>,
    );
    expect(container.textContent).toContain("the body");
    expect(container.textContent).toContain("the lead sentence");
    expect(container.querySelector(".md-ask__lead").textContent).toBe("the lead sentence");
  });

  it("draws no lead element at all when there is no label to put in it", () => {
    const { container } = render(
      <Callout>
        <p>the body</p>
      </Callout>,
    );
    expect(container.querySelector(".md-ask__lead")).toBeNull();
  });

  it("keeps the label's bold and code when it is the lead rather than the body", () => {
    const { container } = render(
      <Callout label="**Two findings** in `tagGrammar.js`">
        <p>the body</p>
      </Callout>,
    );
    const lead = container.querySelector(".md-ask__lead");
    expect(lead.querySelector("strong").textContent).toBe("Two findings");
    expect(lead.querySelector("code").textContent).toBe("tagGrammar.js");
    expect(lead.textContent).not.toContain("**");
  });

  // THE SMALL INLINE MARKDOWN AN ATTRIBUTE CARRIES — bold and code. Without it a one-line callout
  // prints its own asterisks, which is how most of mine were written.
  it("renders bold and code inside the label rather than printing the marks", () => {
    const { container } = render(<Callout label="**The counts** are not in `build/` yet." />);
    expect(container.querySelector("strong").textContent).toBe("The counts");
    expect(container.querySelector("code").textContent).toBe("build/");
    expect(container.textContent).not.toContain("**");
  });

  it("an empty callout is still a callout, not a crash", () => {
    const { container } = render(<Callout />);
    expect(container.querySelector(".md-ask--note")).not.toBeNull();
  });

  // `type=` WAS DOCUMENTED AND READ BY NOTHING — 30 writes across the repos, zero reads, found by
  // the attribute diff. The component took no `attrs` at all, so every tone rendered the neutral
  // note. The tone is the left rule and the mark; the glyph carries it too, so a reader who cannot
  // separate the colours still gets it.
  it.each([
    ["info", "md-ask--tone-info", "i"],
    ["warn", "md-ask--tone-warn", "!"],
    ["danger", "md-ask--tone-danger", "!"],
    ["success", "md-ask--tone-success", "\u2713"],
  ])("type=%s lands as its own tone, with its own mark", (type, cls, mark) => {
    const { container } = render(<Callout attrs={{ type }} label="a thing to know" />);
    expect(container.querySelector(`.${cls}`)).not.toBeNull();
    expect(container.querySelector(".md-ask__mark").textContent).toBe(mark);
    expect(container.textContent).toContain("a thing to know");
  });

  it("an unknown type is the neutral note rather than a broken one", () => {
    const { container } = render(<Callout attrs={{ type: "sideways" }} label="still readable" />);
    expect(container.querySelector(".md-ask--note")).not.toBeNull();
    expect(container.className).not.toContain("tone-");
    expect(container.querySelector(".md-ask__mark").textContent).toBe("!");
    expect(container.textContent).toContain("still readable");
  });

  // CASE AND SPACING are what a hand-written document actually carries.
  it("reads the type however it was typed", () => {
    const { container } = render(<Callout attrs={{ type: " WARN " }} label="x" />);
    expect(container.querySelector(".md-ask--tone-warn")).not.toBeNull();
  });
});

// THE LEAF FORM, WHICH IS WHERE THIS WENT WRONG AGAIN. `::callout[x]` hands the component BOTH a
// flattened `label` and the parsed label nodes as `children` — so the lead-plus-body rule above,
// correct for a container, drew the same sentence twice. Measured 2026-12-22 by photographing the
// real render path; nothing in jest could see it, because mounting with a label and no children is
// the container shape. These mount the leaf shape on purpose.
describe("a one-line block draws its text ONCE", () => {
  const twice = (el, needle) => el.textContent.split(needle).length - 1;

  it("a leaf callout does not draw its label and its children", () => {
    const { container } = render(
      <Callout kind="leaf" label="CALLOUTZZ">
        CALLOUTZZ
      </Callout>,
    );
    expect(twice(container, "CALLOUTZZ")).toBe(1);
  });

  it("a CONTAINER callout still draws both — the lead his 2026-12-20 fix protects", () => {
    const { container } = render(
      <Callout kind="container" label="the lead sentence">
        <p>the body</p>
      </Callout>,
    );
    expect(container.textContent).toContain("the lead sentence");
    expect(container.textContent).toContain("the body");
  });
});
