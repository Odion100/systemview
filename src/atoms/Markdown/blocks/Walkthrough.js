import React, { useState, useRef, useEffect } from "react";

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

// Inline markdown INSIDE a step — because a step's note carries the things to copy: a DNS value, an
// env key, a record. Rendered as plain text they show their literal backticks and look broken (and a
// value you must copy is unreadable). So `code`, **bold** and *italic* render here. Deliberately
// small — a walk step is one instruction, not a document; code is the one that earns its place,
// because a copyable value is the whole point of a walk. (A copy affordance on the code span is the
// obvious next step if he wants it.) Code is matched FIRST and its insides are never re-parsed, so a
// `**` inside a value stays literal.
const INLINE_RE = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*]+\*)/g;
export function renderInline(text, keyBase = "i") {
  const s = String(text || "");
  const out = [];
  let last = 0;
  let m;
  let n = 0;
  while ((m = INLINE_RE.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    if (m[1]) out.push(<code key={`${keyBase}${n++}`} className="md-walk__code">{m[1].slice(1, -1)}</code>);
    else if (m[2]) out.push(<strong key={`${keyBase}${n++}`}>{m[2].slice(2, -2)}</strong>);
    else if (m[3]) out.push(<em key={`${keyBase}${n++}`}>{m[3].slice(1, -1)}</em>);
    last = INLINE_RE.lastIndex;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

const LinkIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
    <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
  </svg>
);
const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

// Copy the URL to the clipboard, with a fallback for a context the async clipboard API is not granted.
async function copyText(text) {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) {}
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch (_) {
    return false;
  }
}

// The link icon that sits just OUTSIDE the destination button, to its right: the button NAVIGATES,
// this COPIES the URL — for when you'd rather paste it (a value's target, a link into a form) than
// open a tab. Flips to a ✓ for a moment so the copy is acknowledged.
function CopyLink({ url }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const onCopy = async () => {
    const ok = await copyText(url);
    if (!ok) return;
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1200);
  };
  return (
    <button
      type="button"
      className={`md-walk__copy${copied ? " md-walk__copy--copied" : ""}`}
      onClick={onCopy}
      aria-label={copied ? "Link copied" : "Copy the link"}
      title={copied ? "Copied!" : "Copy the link"}
    >
      {copied ? <CheckIcon /> : <LinkIcon />}
    </button>
  );
}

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
        {step.label ? <div className="md-walk__head">{renderInline(step.label, "h")}</div> : null}
        {step.note ? <div className="md-walk__content">{renderInline(step.note, "n")}</div> : null}
        {step.url ? (
          <div className="md-walk__dest">
            <a className="md-walk__go" href={step.url} target="_blank" rel="noopener noreferrer">
              <span className="md-walk__go-label">{step.cta || prettyDomain(step.url)}</span>
              <span className="md-walk__go-arrow" aria-hidden="true">↗</span>
            </a>
            <CopyLink url={step.url} />
          </div>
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
