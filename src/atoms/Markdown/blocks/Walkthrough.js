import React, { useState } from "react";

// `:::::walkthrough` / `::::goto` — a GUIDED WALK, the human-facing sibling of `:::instructions`.
// Where `instructions` is a procedure of things to RUN (`:::cmd`s number themselves down the page),
// this is a procedure of places to GO: the agent did the research and knows exactly where you need
// to be and what to do there, and each step is a real DESTINATION you open plus the instruction for
// it. You walk it — click a step's badge to check it off, and it dims so your eye lands on what's
// left. Nothing runs; nothing is a command. It is for "do this for my launch: go here, then here".
//
// A LAYOUT BLOCK (same class as instructions/callout/tabs): a line in registry.js, no state in
// autobot's registry, numbering by a CSS counter not JS. The per-step "done" is LOCAL state — a
// satisfying walk in one sitting, not persisted (a walk is done once, not reopened a week later).
//
//   :::::walkthrough{title="Launch checklist" sub="Everything you need to do, in order"}
//   ::::goto[Point the domain at the host]{url="https://dash.cloudflare.com" cta="Open Cloudflare"}
//   Add an **A record** for `@` pointing at `203.0.113.10`, and a `CNAME` for `www`.
//   :::callout
//   DNS can take a few minutes to propagate — don't panic if it 404s at first.
//   :::
//   ::::
//   ::::goto[Turn on billing]{url="https://dashboard.stripe.com/settings"}
//   Flip the account out of test mode and add your payout bank.
//   ::::
//   :::::

const isTrue = (v) => v === "" || v === "true" || v === true;

// A readable destination label when the author gave no cta — the bare hostname, de-www'd. A URL that
// doesn't parse (a mailto:, a relative path) falls through as-is rather than throwing.
const prettyDomain = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

export const Walkthrough = ({ attrs = {}, label, children }) => {
  const title = label || attrs.title || "";
  const sub = attrs.sub || attrs.subtitle || "";
  return (
    <div className="md-walk">
      {title ? <div className="md-walk__title">{title}</div> : null}
      {sub ? <div className="md-walk__sub">{sub}</div> : null}
      <div className="md-walk__list">{children}</div>
    </div>
  );
};

// One stop on the walk. `url` is the place to go (rendered as a real external link you open in a new
// tab, so the chat stays put); `cta` overrides the button text, otherwise the hostname. `done` seeds
// the checked state. Clicking the numbered badge toggles done — the badge becomes a ✓ and the step
// dims, which is the whole "walk through and tick off" feel. A `goto` with no url is just a plain
// instruction step; the body is whatever markdown was nested under it.
export const Goto = ({ attrs = {}, label, children }) => {
  const [done, setDone] = useState(isTrue(attrs.done));
  const title = label || attrs.title || "";
  const url = attrs.url || attrs.href || "";
  const cta = attrs.cta || attrs.label || (url ? prettyDomain(url) : "");
  return (
    <div className={`md-walk__step${done ? " md-walk__step--done" : ""}`}>
      <button
        type="button"
        className="md-walk__num"
        aria-pressed={done}
        aria-label={done ? "Mark this step not done" : "Mark this step done"}
        title={done ? "Done — click to undo" : "Click to mark done"}
        onClick={() => setDone((d) => !d)}
      />
      <div className="md-walk__body">
        {title ? <div className="md-walk__head">{title}</div> : null}
        {children ? <div className="md-walk__content">{children}</div> : null}
        {url ? (
          <a className="md-walk__go" href={url} target="_blank" rel="noopener noreferrer">
            <span className="md-walk__go-label">{cta}</span>
            <span className="md-walk__go-arrow" aria-hidden="true">↗</span>
          </a>
        ) : null}
      </div>
    </div>
  );
};

export default Walkthrough;
