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

  // CHILDREN WIN. A container whose label is also set must not print the label twice.
  it("prefers children over a label when it somehow has both", () => {
    const { container } = render(
      <Callout label="the label">
        <p>the body</p>
      </Callout>,
    );
    expect(container.textContent).toContain("the body");
    expect(container.textContent).not.toContain("the label");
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
});
