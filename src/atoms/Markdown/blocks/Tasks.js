import React, { useMemo, useState } from "react";
import { useMarkdownWrite } from "../context";
import { parseAttrBag } from "../attrBag";
import { matchDirectiveLine } from "../../../shared/docHash";

// `::::tasks` — the task list for the plan-and-execute-directly outcome (his scaffold, the manager
// plan's "TASK LIST block" section; the design argued in reports/2026-12-11-task-list-block…).
//
// An arc tracks through objectives and an RFC through claims; the third outcome had nothing, so its
// work lived in bare checkboxes no surface could read. Here each item is a `::task` LEAF DIRECTIVE —
// the checkbox is presentation, the directive line is the store — so his press and an agent's write
// land on the SAME line through the one writer, exactly the claim-state pattern.
//
// THREE STATES ON ONE ATTRIBUTE, silence first: no attrs = WRITTEN (being defined) ·
// `state=reviewed by= at=` (he read it and it held — deliberately not "approved") ·
// `state=done by= at= became=`. CHECK-OFF IS GATED ON REVIEW at this door: the checkbox simply is
// not offered on an unreviewed item, which is the gate that stops a drafted item being executed as
// a decided one. A raw file edit is not policed — documents stay editable; doors carry obligations.
//
// NO SUMMARY-ONLY STATE (his correction: "at no point should it be a skinny little bar that just
// says tasks"). The block ALWAYS shows its header and every section header; what folds is each
// section's ITEMS. Sections fold on their own — the whole header row is the click — and the
// top-level header opens or closes all of them at once. Default: every section folded, so the
// resting shape is the header plus one definitive row per section.
//
// AGING NAMES THE DEBT: old in written = "never brought to him"; old in reviewed = "agreed, not
// done". Age and check-off pay for each other — age with no door is nagging, a door with no age
// lets an abandoned item hide.
//
// SELF-PARSED from the raw body (the `:::run` pattern): the component holds its own items, and
// grouping — done items folding to their group's tail — is the component rendering itself, never a
// divider somebody maintains. Body lines map 1:1 onto document lines starting at line+1
// (innerSource slices between the fences), which is what makes every press land on the right line.

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
// THE BAG IS FOUND, NOT PATTERN-MATCHED (G-53). `(?:\{([^}]*)\})?` cannot cross a `}` inside a
// quoted value, so a task whose `became=` or `note=` carried one failed the whole line match and the
// item DISAPPEARED from the list — not mis-rendered, absent, with the tracker still reading clean.
const GROUP_RE = /^:{3,}group\[([^\]]*)\]\s*$/;
const CLOSE_RE = /^:{3,}\s*$/;

// parseAttrBag answers PAIRS with quoted values (the shared tokenizer); the component wants a map.
const attrsOf = (inner) => {
  const out = {};
  (parseAttrBag(inner || "") || []).forEach(({ key, val }) => {
    if (key) out[key] = typeof val === "string" ? val.replace(/^["']|["']$/g, "") : val;
  });
  return out;
};

export const parseTasks = (body, baseLine) => {
  const groups = [{ name: null, items: [] }]; // index 0 collects the ungrouped
  let current = groups[0];
  (body || "").split("\n").forEach((raw, i) => {
    const line = raw.trim();
    const g = line.match(GROUP_RE);
    if (g) {
      current = { name: g[1], items: [] };
      groups.push(current);
      return;
    }
    if (CLOSE_RE.test(line)) {
      current = groups[0];
      return;
    }
    const t = matchDirectiveLine(line);
    // `::task` is a leaf at exactly two colons, with a label; anything deeper is a container fence.
    if (!t || t[1].length !== 2 || t[2] !== "task" || t[3] == null) return;
    const attrs = attrsOf(t[4]);
    current.items.push({
      label: t[3],
      attrs,
      state: attrs.state === "done" ? "done" : attrs.state === "reviewed" ? "reviewed" : "written",
      line: baseLine + 1 + i, // the document line this item's attributes live on
    });
  });
  return groups.filter((g, i) => i === 0 ? g.items.length : true);
};

const countOf = (groups) => {
  const c = { done: 0, reviewed: 0, written: 0 };
  groups.forEach((g) => g.items.forEach((it) => { c[it.state] += 1; }));
  return c;
};

const debtOf = (item, now) => {
  if (item.state === "done") return null;
  const at = Number(item.attrs.at);
  if (!at || now - at < WEEK_MS) return null;
  const days = Math.floor((now - at) / (24 * 60 * 60 * 1000));
  return item.state === "written"
    ? `${days}d old and never brought to him`
    : `${days}d since agreed — not done`;
};

const Item = ({ item, now, editable, setAttr }) => {
  const { state, label, line, attrs } = item;
  const debt = debtOf(item, now);
  const check = () => {
    if (!editable) return;
    if (state === "reviewed") setAttr(line, { state: "done", by: "you", at: String(Date.now()) });
    else if (state === "done") setAttr(line, { state: "reviewed", by: "you", at: String(Date.now()), became: null }); // "I take that back"
  };
  const review = () => {
    if (!editable) return;
    if (state === "written") setAttr(line, { state: "reviewed", by: "you", at: String(Date.now()) });
    else if (state === "reviewed") setAttr(line, { state: null, by: null, at: String(Date.now()) }); // withdraw the review
  };
  return (
    <div className={`md-tasks__item md-tasks__item--${state}`} data-task-line={line}>
      {/* THE MARKER SWITCHES WITH THE STATE (his call: no grayed-out checkbox before review —
          something else there, proportionate, still marking the point). Written wears a DOT; the
          review is what turns it into a checkbox. Drawn in CSS, not a unicode glyph — the ☐ was
          skinny and dark-on-dark in dark mode. */}
      {state === "written" ? (
        <span
          className="md-tasks__mark md-tasks__mark--dot"
          title="Being defined — review turns this into a checkbox; a drafted item cannot be executed as a decided one"
        />
      ) : (
        <button
          type="button"
          className={`md-tasks__mark md-tasks__mark--box${state === "done" ? " md-tasks__mark--done" : ""}`}
          disabled={!editable}
          onClick={check}
          title={state === "done" ? "Click to un-check (back to reviewed)" : "Check off — writes state=done onto this line"}
        >
          {state === "done" ? "✓" : ""}
        </button>
      )}
      <span className="md-tasks__label">
        {label}
        {/* the decision it came from is a FOOTNOTE, not a chip (his call: "that's not why — it's
            so prominent") — a faint superscript the curious can hover, never a badge competing
            with the sentence */}
        {attrs.from && <sup className="md-tasks__fn" title={`from decision ${attrs.from}`}>{attrs.from}</sup>}
      </span>
      {state === "done" && attrs.became && (
        <code className="md-tasks__ref md-tasks__ref--became" title="what it became">{attrs.became}</code>
      )}
      {debt && <span className="md-tasks__debt">{debt}</span>}
      {state !== "done" && (
        <button
          type="button"
          className={`md-tasks__review${state === "reviewed" ? " is-on" : ""}`}
          disabled={!editable}
          onClick={review}
          title={state === "reviewed" ? "Reviewed — click to withdraw" : "Mark reviewed: read, and it held"}
        >
          {state === "reviewed" ? "reviewed" : "review"}
        </button>
      )}
    </div>
  );
};

const Tasks = ({ attrs = {}, line, src }) => {
  const { editable, setAttr, setAttrs } = useMarkdownWrite();
  // WHAT IS OPEN, per section — nothing else is state. Default: nothing open, every section's
  // header still on screen. The header and section rows never leave; there is no collapsed-to-a-
  // bar state (his correction).
  const [opens, setOpens] = useState({});
  const now = Date.now();
  const groups = useMemo(() => parseTasks(src, line), [src, line]);
  const counts = useMemo(() => countOf(groups), [groups]);
  const total = counts.done + counts.reviewed + counts.written;
  const overdue = groups.some((g) => g.items.some((it) => debtOf(it, now)));
  const keyOf = (g, gi) => g.name || `g${gi}`;
  const anyOpen = groups.some((g, gi) => opens[keyOf(g, gi)]);
  // The top level opens or closes ALL sections at once — the section headers stay either way.
  const toggleAll = () =>
    setOpens(anyOpen ? {} : Object.fromEntries(groups.map((g, gi) => [keyOf(g, gi), true])));
  const toggleOne = (gk) => setOpens((o) => ({ ...o, [gk]: !o[gk] }));

  // ONE PRESS, MANY LINES, ONE SAVE — the section review fans out through setAttrs so the writes
  // never clobber each other. State stays per item: this is a shorthand, never a second state.
  const reviewGroup = (g) => {
    if (!editable || !setAttrs) return;
    const writes = g.items
      .filter((it) => it.state === "written")
      .map((it) => ({ line: it.line, pairs: { state: "reviewed", by: "you", at: String(Date.now()) } }));
    if (writes.length) setAttrs(writes);
  };

  return (
    <div className={`md-tasks${anyOpen ? " md-tasks--open" : ""}`}>
      <button
        type="button"
        className="md-tasks__head"
        onClick={toggleAll}
        title={anyOpen ? "Close every section — each section's own row folds just itself" : "Open every section"}
      >
        <span className="md-tasks__caret">{anyOpen ? "▾" : "▸"}</span>
        <span className="md-tasks__kind">tasks</span>
        {attrs.label && <span className="md-tasks__title">{attrs.label}</span>}
        <span className="md-tasks__counts">
          {counts.done} done · {counts.reviewed} reviewed · {counts.written} written
          {total === 0 && " — empty"}
        </span>
        {overdue && !anyOpen && <span className="md-tasks__debt">aging items inside</span>}
      </button>
      <div className="md-tasks__body">
        {groups.map((g, gi) => {
          // done items fold to the group's tail — authored order within each half
          const live = g.items.filter((it) => it.state !== "done");
          const done = g.items.filter((it) => it.state === "done");
          const unreviewed = g.items.filter((it) => it.state === "written").length;
          const gk = keyOf(g, gi);
          const isOpen = !g.name || !!opens[gk]; // ungrouped items have no header to open — always shown
          const gCounts = countOf([g]);
          return (
            <div key={gk} className={`md-tasks__group${isOpen ? " md-tasks__group--open" : ""}`}>
              {g.name && (
                // THE SECTION HEADER IS DEFINITIVE (his call): always on screen, a rule drawn edge
                // to edge beneath it, and the WHOLE ROW is the fold click — the review press rides
                // on top of it and stops the fold from firing.
                <div
                  className="md-tasks__group-head"
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleOne(gk)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleOne(gk); } }}
                  title={isOpen ? "Fold this section" : "Expand this section"}
                >
                  <span className="md-tasks__group-caret">{isOpen ? "▾" : "▸"}</span>
                  <span className="md-tasks__group-name">{g.name}</span>
                  <span className="md-tasks__group-counts">
                    {gCounts.done}/{g.items.length}
                  </span>
                  {unreviewed > 0 && isOpen && (
                    <button
                      type="button"
                      className="md-tasks__review-all"
                      disabled={!editable}
                      onClick={(e) => { e.stopPropagation(); reviewGroup(g); }}
                      title={`Writes state=reviewed onto ${unreviewed} item line${unreviewed > 1 ? "s" : ""} in one save`}
                    >
                      I reviewed this entire section
                    </button>
                  )}
                </div>
              )}
              {isOpen && live.map((it) => (
                <Item key={it.line} item={it} now={now} editable={editable} setAttr={setAttr} />
              ))}
              {isOpen && done.map((it) => (
                <Item key={it.line} item={it} now={now} editable={editable} setAttr={setAttr} />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// A stray `::task` OUTSIDE a tasks container still reads as a row rather than an "unknown block"
// chip — read-only here, because only the container knows its lines well enough to write.
export const TaskFallback = ({ label, attrs = {} }) => (
  <span className="md-tasks__item md-tasks__item--stray">
    {attrs.state === "done" ? "☑" : "☐"} {label}
  </span>
);

export default Tasks;
