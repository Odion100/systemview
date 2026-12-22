import React from "react";

// `:::::instructions` / `::::step` — a step-numbered instruction LAYOUT, and the first dogfood of
// RFC-080 ("drop formatted UI in the chat", the build-it-live loop at its smallest). A formatted
// procedure whose steps keep counting while runnable `:::cmd`s, `::file` chips and `:::callout`s
// live inside each step and render as ordinary nested markdown.
//
// IT IS A LAYOUT BLOCK, NOT A LIBRARY COMPONENT (RFC-080 slice 1). Same class as
// callout/columns/tabs/carousel: a line in registry.js, carrying no state, changing nothing in
// autobot's registry. The library proper starts at slice 2.
//
// NUMBERING IS A CSS COUNTER, NOT JS. A container can't read which of its children are steps (the
// block dispatch hides their type — the same opacity tabs/carousel work around with upward
// registration). A CSS counter on the list, incremented per `.md-steps__step`, sidesteps it
// entirely: steps number themselves 1..N in document order, contiguous and robust to any prose
// sitting between them — which is exactly what "keep counting" means. The styles live in
// styles.scss (.md-steps*). jsdom does not compute counters, so the badge NUMBER is verified live
// in the window, not in jest; the suite checks structure and nesting.

// NOTE THE COLON COUNT. instructions wraps steps, and a step wraps `:::cmd`/`:::callout` (3 colons
// each), so step needs 4 and instructions needs 5 — the outer container always takes one more
// colon than what it holds (same rule columns/tabs nest by). `::file` is a leaf (2 colons) and
// drops in at any depth.
//
//   :::::instructions{title="Rebuild the bundle"}
//   ::::step[Build it]
//   Run this:
//   :::cmd
//   yarn build
//   :::
//   ::::
//   ::::step[Check the artifact]
//   ::file[build/static/js/main.js]
//   :::callout
//   A green suite is not a green build.
//   :::
//   ::::
//   :::::
// A LEAF HAS NO STEPS — ITS CHILDREN *ARE* ITS TITLE. `::instructions[x]` parses the bracket
// content into the node's children while `label` is that same content flattened, so drawing both
// drew the title and then an identical step under it. Measured 2026-12-22 on the real render path.
export const Instructions = ({ attrs = {}, kind = "container", label, children }) => {
  const title = label || attrs.title || "";
  return (
    <div className="md-steps">
      {title ? <div className="md-steps__title">{title}</div> : null}
      {kind === "container" ? <div className="md-steps__list">{children}</div> : null}
    </div>
  );
};

// One step. Its number comes from the CSS counter, not this component — so a step is the same
// element wherever it sits, and a lone `::::step` outside an `instructions` wrapper still renders
// its content (it just has no counter to draw a number from). The optional label/title is the
// step's heading; the body is whatever markdown was nested under it.
export const Step = ({ attrs = {}, kind = "container", label, children }) => {
  const title = label || attrs.title || "";
  return (
    <div className="md-steps__step">
      <span className="md-steps__num" aria-hidden="true" />
      <div className="md-steps__body">
        {title ? <div className="md-steps__head">{title}</div> : null}
        {kind === "container" ? <div className="md-steps__content">{children}</div> : null}
      </div>
    </div>
  );
};

export default Instructions;
