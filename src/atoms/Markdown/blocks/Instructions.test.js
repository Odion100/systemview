import React from "react";
import { render } from "@testing-library/react";
import { Instructions, Step } from "./Instructions";

// RFC-080 slice 1. These mount the components directly — the markdown renderer can't be imported in
// jest (react-markdown is ESM), and a block is written so it doesn't need to be: it takes
// { attrs, label, children } and returns DOM. jsdom does NOT compute CSS counters or ::before
// content, so the visible step NUMBER is verified live in the window, not here; the suite pins the
// structure the counter hangs off and that nested content survives.

describe(":::::instructions", () => {
  it("draws a title from the label", () => {
    const { container } = render(<Instructions label="Rebuild the bundle" />);
    expect(container.querySelector(".md-steps__title").textContent).toBe("Rebuild the bundle");
  });

  it("draws a title from attrs.title when there is no label", () => {
    const { container } = render(<Instructions attrs={{ title: "Arm the change" }} />);
    expect(container.querySelector(".md-steps__title").textContent).toBe("Arm the change");
  });

  it("with no title draws no title element but still renders its steps", () => {
    const { container } = render(
      <Instructions>
        <div data-x="kid">a step</div>
      </Instructions>
    );
    expect(container.querySelector(".md-steps__title")).toBeNull();
    expect(container.querySelector(".md-steps__list [data-x='kid']").textContent).toBe("a step");
  });

  it("renders the list wrapper the counter resets on", () => {
    const { container } = render(<Instructions />);
    expect(container.querySelector(".md-steps__list")).toBeTruthy();
  });
});

describe("::::step", () => {
  it("renders a number badge the CSS counter fills, plus its content", () => {
    const { container } = render(<Step>do the thing</Step>);
    expect(container.querySelector(".md-steps__num")).toBeTruthy();
    expect(container.querySelector(".md-steps__content").textContent).toBe("do the thing");
  });

  it("draws its heading from the label", () => {
    const { container } = render(<Step label="Build it">body</Step>);
    expect(container.querySelector(".md-steps__head").textContent).toBe("Build it");
  });

  it("draws its heading from attrs.title too", () => {
    const { container } = render(<Step attrs={{ title: "Check the artifact" }}>body</Step>);
    expect(container.querySelector(".md-steps__head").textContent).toBe("Check the artifact");
  });

  it("with no title draws no head but still renders its body", () => {
    const { container } = render(<Step>just a body</Step>);
    expect(container.querySelector(".md-steps__head")).toBeNull();
    expect(container.querySelector(".md-steps__content").textContent).toBe("just a body");
  });

  it("holds nested blocks — a cmd/file/callout lives inside a step as ordinary children", () => {
    const { container } = render(
      <Step label="Run and check">
        <pre data-sv="cmd">yarn build</pre>
        <a data-sv="file">main.js</a>
      </Step>
    );
    expect(container.querySelector(".md-steps__content [data-sv='cmd']").textContent).toBe("yarn build");
    expect(container.querySelector(".md-steps__content [data-sv='file']").textContent).toBe("main.js");
  });

  it("degrades outside an instructions wrapper — a lone step still renders its content", () => {
    const { container } = render(<Step>orphan step</Step>);
    expect(container.querySelector(".md-steps__step")).toBeTruthy();
    expect(container.textContent).toContain("orphan step");
  });
});
