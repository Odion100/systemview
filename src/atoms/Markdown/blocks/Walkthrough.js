import React, { useState } from "react";

// `:::walkthrough` — a GUIDED WALK, the human-facing sibling of `:::instructions`. Where instructions
// is a procedure of things to RUN, this is a procedure of places to GO: the agent did the research
// and knows exactly where you need to be and what to do there. You walk it — click a step's number
// to tick it off, and it dims so your eye lands on what's left. Nothing runs; no commands. For "do
// this for my launch: go here, then here".
//
// IT RENDERS IN THE CHAT, which is the whole point, so it is a SINGLE container block that parses its
// OWN body (like `:::run`) rather than a nest of sub-directives: the chat's parser only reaches 2–3
// colons and wraps every directive in its own box, so a counted list of child directives can neither
// be written nor laid out there. One block, one `src`, parsed here — identical in the chat and in a
// document. Each non-empty body line is one step, written as an ordinary markdown link plus a note:
//
//   :::walkthrough{title="Launch day" sub="Everything to do, in order"}
//   [Point the domain](https://dash.cloudflare.com "Open Cloudflare") Add an A record for @ and a CNAME for www.
//   [Flip billing live](https://dashboard.stripe.com/settings) Toggle the account out of test mode, add your bank.
//   Call the bank to confirm the first payout cleared.          ← a step with no link is just an instruction
//   :::
//
// The link title ("Open Cloudflare") overrides the button text; without one the button shows the bare
// hostname. Text after the link is the step's note. A leading "-", "*" or "1." is tolerated so it can
// be written as a list. `done` state is LOCAL — a walk is done once, in a sitting, not reopened later.

// label, url, optional "cta" (the link title), then the rest as a note. A leading list marker is eaten.
const LINK_RE = /^(?:[-*]|\d+[.)])?\s*\[([^\]]+)\]\(\s*([^)\s"]+)(?:\s+"([^"]*)")?\s*\)\s*(.*)$/;
const PLAIN_RE = /^(?:[-*]|\d+[.)])?\s*(.+?)\s*$/;

export function parseSteps(src) {
  const steps = [];
  for (const raw of String(src || "").split("\n")) {
    if (!raw.trim()) continue;
    const m = raw.match(LINK_RE);
    if (m) {
      steps.push({ label: m[1].trim(), url: m[2].trim(), cta: (m[3] || "").trim(), note: stripLead(m[4]) });
    } else {
      const p = raw.match(PLAIN_RE);
      steps.push({ label: p ? p[1].trim() : raw.trim(), url: "", cta: "", note: "" });
    }
  }
  return steps;
}
// A note often opens with a dash the author meant as a separator ("… ") — drop it so it doesn't
// render as a stray bullet.
const stripLead = (s) => String(s || "").replace(/^\s*[—–-]\s*/, "").trim();

const prettyDomain = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

function WalkStep({ step, done, onToggle }) {
  return (
    <div className={`md-walk__step${done ? " md-walk__step--done" : ""}`}>
      <button
        type="button"
        className="md-walk__num"
        aria-pressed={done}
        aria-label={done ? "Mark this step not done" : "Mark this step done"}
        title={done ? "Done — click to undo" : "Click to mark done"}
        onClick={onToggle}
      />
      <div className="md-walk__body">
        {step.label ? <div className="md-walk__head">{step.label}</div> : null}
        {step.note ? <div className="md-walk__content">{step.note}</div> : null}
        {step.url ? (
          <a className="md-walk__go" href={step.url} target="_blank" rel="noopener noreferrer">
            <span className="md-walk__go-label">{step.cta || prettyDomain(step.url)}</span>
            <span className="md-walk__go-arrow" aria-hidden="true">↗</span>
          </a>
        ) : null}
      </div>
    </div>
  );
}

// `src` is the raw body (the document renderer passes it as `dsrc`, the chat as `src` — one block,
// both renderers). `children` (the rendered body) is deliberately ignored: we parse the source so a
// line like `[go](url) note` becomes a destination, not a literal markdown link in the prose.
export const Walkthrough = ({ attrs = {}, label, src = "" }) => {
  const title = label || attrs.title || "";
  const sub = attrs.sub || attrs.subtitle || "";
  const steps = parseSteps(src);
  const [done, setDone] = useState({});
  const toggle = (i) => setDone((d) => ({ ...d, [i]: !d[i] }));
  const doneCount = steps.reduce((n, _s, i) => (done[i] ? n + 1 : n), 0);
  return (
    <div className="md-walk">
      <div className="md-walk__header">
        {title ? <div className="md-walk__title">{title}</div> : null}
        {steps.length ? (
          <div className="md-walk__progress">
            {doneCount} of {steps.length} done
          </div>
        ) : null}
      </div>
      {sub ? <div className="md-walk__sub">{sub}</div> : null}
      <div className="md-walk__list">
        {steps.map((s, i) => (
          <WalkStep key={i} step={s} done={!!done[i]} onToggle={() => toggle(i)} />
        ))}
      </div>
    </div>
  );
};

export default Walkthrough;
