import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { fillStyle } from "../../meterWidth";

// `:::walkthrough` — a GUIDED WALK, the human-facing sibling of `:::instructions`. Where instructions
// is a procedure of things to RUN, this is a procedure of places to GO: the agent did the research
// and knows exactly where you need to be and what to do there. You walk it — click a step's number
// to tick it off, and it dims so your eye lands on what's left. Nothing runs; no commands. For "do
// this for my launch: go here, then here".
//
// TWO FORMS, ONE BLOCK. A walk can be written two ways and the component picks from the source:
//
//   TERSE — one `[instruction](url "cta") note` per body line. The whole walk is a handful of lines,
//   which is the right weight for a pure link-walk. Parsed from `src`; children are ignored.
//
//   NESTED — the body holds `::::walkstep` blocks, each carrying a destination (`to=`/`cta=`) AND
//   arbitrary nested markdown: a `:::cmd`, a `:::callout`, a `::file` chip, several paragraphs. A walk
//   step that is more than one line. This is the merge of the walk UX (go-button, copy, checkable
//   badge) with real nesting, and it only became buildable once the CHAT parser went depth-aware
//   (a `:::cmd` inside a `::::walkstep` inside a `:::::walkthrough` nests in the chat now, same as it
//   always did in a document) — before that a walk HAD to be one self-parsing block.
//
//   :::::walkthrough{title="Launch day" sub="Everything to do, in order"}
//   ::::walkstep[Point the domain]{to=https://dash.cloudflare.com cta="Open Cloudflare"}
//   Add an A record for `@` and a CNAME for `www`, then:
//   :::cmd
//   dig +short yourdomain.com
//   :::
//   ::::
//   ::::walkstep[Call the bank]
//   Confirm the first payout cleared.          ← a step with no destination is just an instruction
//   ::::
//   :::::
//
// The colon count is the same rule instructions nests by: a `walkstep` holding a 3-colon `:::cmd`
// takes 4, and the `walkthrough` holding 4-colon steps takes 5. A terse walkthrough has no block
// children, so `:::` (3) is enough.
//
// PROGRESS PERSISTS — you tick a walk off over time, close the app, reopen, and the ticks are still
// there (his report: checking off, then "I close the app and open it back up and my progress is
// gone"). The done-set is PER-READER UI state, not a document fact — your place in a checklist is
// not a claim the document asserts to everyone, and writing it into a shared report's source would
// commit one reader's progress for all of them. So it lives in localStorage keyed by the walk's own
// CONTENT (title + body), which means the same walk restores its progress whether it was rendered in
// the chat or in a document, and nothing is written back to the file. Reset clears it.
const hashKey = (s) => {
  let h = 5381;
  const str = String(s || "");
  for (let i = 0; i < str.length; i += 1) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};
const walkKey = (title, src) => `sv-walk:${hashKey(`${title || ""}\n${src || ""}`)}`;
const loadDone = (key) => {
  try {
    const arr = JSON.parse(window.localStorage.getItem(key) || "[]");
    const m = {};
    if (Array.isArray(arr)) arr.forEach((i) => { m[i] = true; });
    return m;
  } catch (_) {
    return {};
  }
};
const saveDone = (key, done) => {
  try {
    const arr = Object.keys(done).filter((k) => done[k]).map(Number);
    if (arr.length) window.localStorage.setItem(key, JSON.stringify(arr));
    else window.localStorage.removeItem(key);
  } catch (_) {}
};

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

// The destination row — the navigate button and, just outside it on the right, the copy-link icon.
// Shared by both forms: a terse step builds it from the parsed line, a nested walkstep from `to=`.
function Destination({ url, cta }) {
  if (!url) return null;
  return (
    <div className="md-walk__dest">
      <a className="md-walk__go" href={url} target="_blank" rel="noopener noreferrer">
        <span className="md-walk__go-label">{cta || prettyDomain(url)}</span>
        <span className="md-walk__go-arrow" aria-hidden="true">↗</span>
      </a>
      <CopyLink url={url} />
    </div>
  );
}

// The checkable number badge + its dimming on done — identical in both forms.
function StepNum({ done, onToggle }) {
  return (
    <button
      type="button"
      className="md-walk__num"
      aria-pressed={done}
      aria-label={done ? "Mark this step not done" : "Mark this step done"}
      title={done ? "Done — click to undo" : "Click to mark done"}
      onClick={onToggle}
    />
  );
}

// A TERSE step — one parsed `[label](url) note` line. Its note renders the small inline subset.
function TerseStep({ step, done, onToggle }) {
  return (
    <div className={`md-walk__step${done ? " md-walk__step--done" : ""}`}>
      <StepNum done={done} onToggle={onToggle} />
      <div className="md-walk__body">
        {step.label ? <div className="md-walk__head">{renderInline(step.label, "h")}</div> : null}
        {step.note ? <div className="md-walk__content">{renderInline(step.note, "n")}</div> : null}
        <Destination url={step.url} cta={step.cta} />
      </div>
    </div>
  );
}

// NESTED-MODE PLUMBING. A step can't be read from above — its props and done-state sit behind the
// block dispatch — so each `walkstep` REGISTERS its slot with the parent on mount, exactly how
// tabs/carousel build their bars. Two contexts, split so the register effect depends only on the
// STABLE api and does not re-fire every time a box is ticked: the api (register/toggle) never
// changes identity, the done map does.
const WalkApiCtx = createContext(null);
const WalkDoneCtx = createContext({});
const WalkSlotCtx = createContext(0);

// `::::walkstep[heading]{to=<url> cta="<button text>"}` — one step of a nested walk. The badge NUMBER
// still comes from the CSS counter (same as instructions), so this component never counts; it reports
// its slot up only so the walkthrough header can say "N of M done". The body is whatever markdown was
// nested under it. Outside a `walkthrough` wrapper it degrades to a self-contained checkable step.
export const WalkStep = ({ attrs = {}, label, children }) => {
  const api = useContext(WalkApiCtx);
  const doneMap = useContext(WalkDoneCtx);
  const index = useContext(WalkSlotCtx);
  const [localDone, setLocalDone] = useState(false);
  // api is stable, so this registers once and unregisters on unmount — no churn when a box is ticked.
  useEffect(() => (api ? api.register(index) : undefined), [api, index]);
  const url = attrs.to || attrs.url || attrs.href || attrs.goto || "";
  const cta = attrs.cta || "";
  const title = label || attrs.title || "";
  const done = api ? !!doneMap[index] : localDone;
  const onToggle = () => (api ? api.toggle(index) : setLocalDone((d) => !d));
  return (
    <div className={`md-walk__step${done ? " md-walk__step--done" : ""}`}>
      <StepNum done={done} onToggle={onToggle} />
      <div className="md-walk__body">
        {title ? <div className="md-walk__head">{renderInline(title, "h")}</div> : null}
        {children ? <div className="md-walk__content">{children}</div> : null}
        <Destination url={url} cta={cta} />
      </div>
    </div>
  );
};

// `src` is the raw body (the document renderer passes it as `dsrc`, the chat as `src` — one block,
// both renderers). In TERSE mode `children` is deliberately ignored: we parse the source so a line
// like `[go](url) note` becomes a destination, not a literal markdown link in the prose. In NESTED
// mode (the body carries `::::walkstep` blocks) we render `children` and let each step register.
export const Walkthrough = ({ attrs = {}, label, src = "", children }) => {
  const title = label || attrs.title || "";
  const sub = attrs.sub || attrs.subtitle || "";
  // Decided from the raw source so the chat and a document pick the same form.
  const nested = /^\s*:{2,}walkstep\b/m.test(String(src || ""));

  // Keyed by the walk's content, so the same walk restores its ticks in either surface. Loaded on
  // first render and whenever the walk's identity changes; saved on every change.
  const storeKey = walkKey(title, src);
  const [done, setDone] = useState(() => loadDone(storeKey));
  useEffect(() => {
    setDone(loadDone(storeKey));
  }, [storeKey]);
  useEffect(() => {
    saveDone(storeKey, done);
  }, [storeKey, done]);
  const toggle = useCallback((i) => setDone((d) => ({ ...d, [i]: !d[i] })), []);
  const reset = useCallback(() => setDone({}), []);
  // Registered slots (nested mode). An array so total = length and removal is clean on unmount.
  const [ids, setIds] = useState([]);
  const register = useCallback((index) => {
    setIds((cur) => (cur.includes(index) ? cur : [...cur, index]));
    return () => setIds((cur) => cur.filter((x) => x !== index));
  }, []);
  const api = useMemo(() => ({ register, toggle }), [register, toggle]);

  const steps = nested ? [] : parseSteps(src);
  const total = nested ? ids.length : steps.length;
  const slots = nested ? ids : steps.map((_s, i) => i);
  const doneCount = slots.reduce((n, i) => (done[i] ? n + 1 : n), 0);

  const header = (
    <>
      <div className="md-walk__header">
        {title ? <div className="md-walk__title">{title}</div> : null}
        {total ? (
          <div className="md-walk__meter">
            <span className="md-walk__bar" aria-hidden="true">
              <i className="is-done" style={fillStyle(doneCount, total)} />
            </span>
            <span className="md-walk__progress">
              {doneCount} of {total} done
            </span>
            {doneCount ? (
              <button
                type="button"
                className="md-walk__reset"
                onClick={reset}
                title="Reset this walk — clear every tick"
              >
                reset
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {sub ? <div className="md-walk__sub">{sub}</div> : null}
    </>
  );

  if (nested) {
    const kids = React.Children.toArray(children).filter((k) => React.isValidElement(k));
    return (
      <div className="md-walk">
        {header}
        <WalkApiCtx.Provider value={api}>
          <WalkDoneCtx.Provider value={done}>
            <div className="md-walk__list">
              {kids.map((k, i) => (
                <WalkSlotCtx.Provider key={i} value={i}>
                  {k}
                </WalkSlotCtx.Provider>
              ))}
            </div>
          </WalkDoneCtx.Provider>
        </WalkApiCtx.Provider>
      </div>
    );
  }

  return (
    <div className="md-walk">
      {header}
      <div className="md-walk__list">
        {steps.map((s, i) => (
          <TerseStep key={i} step={s} done={!!done[i]} onToggle={() => toggle(i)} />
        ))}
      </div>
    </div>
  );
};

export default Walkthrough;
