import React, { useMemo, useState } from "react";
import { useMarkdownWrite } from "../context";
import { parseAttrBag } from "../attrBag";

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
// AGING NAMES THE DEBT: old in written = "never brought to him"; old in reviewed = "agreed, not
// done". Age and check-off pay for each other — age with no door is nagging, a door with no age
// lets an abandoned item hide.
//
// SELF-PARSED from the raw body (the `:::run` pattern): the component holds its own items, and
// grouping — done items folding to their group's tail — is the component rendering itself, never a
// divider somebody maintains. Body lines map 1:1 onto document lines starting at line+1
// (innerSource slices between the fences), which is what makes every press land on the right line.

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const TASK_RE = /^::task\[([^\]]*)\]\s*(?:\{([^}]*)\})?\s*$/;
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
    const t = line.match(TASK_RE);
    if (!t) return;
    const attrs = attrsOf(t[2]);
    current.items.push({
      label: t[1],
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
      <button
        type="button"
        className="md-tasks__check"
        disabled={!editable || state === "written"}
        onClick={check}
        title={
          state === "written"
            ? "Unreviewed — review gates check-off: a drafted item cannot be executed as a decided one"
            : state === "done"
            ? "Click to un-check (back to reviewed)"
            : "Check off — writes state=done onto this line"
        }
      >
        {state === "done" ? "☑" : "☐"}
      </button>
      <span className="md-tasks__label">{label}</span>
      {attrs.from && <code className="md-tasks__ref" title="the decision this came from">{attrs.from}</code>}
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
  const [open, setOpen] = useState(false); // collapsed by default — "it needs to be needed"
  const now = Date.now();
  const groups = useMemo(() => parseTasks(src, line), [src, line]);
  const counts = useMemo(() => countOf(groups), [groups]);
  const total = counts.done + counts.reviewed + counts.written;
  const overdue = groups.some((g) => g.items.some((it) => debtOf(it, now)));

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
    <div className={`md-tasks${open ? " md-tasks--open" : ""}`}>
      <button type="button" className="md-tasks__head" onClick={() => setOpen((o) => !o)}>
        <span className="md-tasks__caret">{open ? "▾" : "▸"}</span>
        <span className="md-tasks__kind">tasks</span>
        {attrs.label && <span className="md-tasks__title">{attrs.label}</span>}
        <span className="md-tasks__counts">
          {counts.done} done · {counts.reviewed} reviewed · {counts.written} written
          {total === 0 && " — empty"}
        </span>
        {overdue && !open && <span className="md-tasks__debt">aging items inside</span>}
      </button>
      {open && (
        <div className="md-tasks__body">
          {groups.map((g, gi) => {
            // done items fold to the group's tail — authored order within each half
            const live = g.items.filter((it) => it.state !== "done");
            const done = g.items.filter((it) => it.state === "done");
            const unreviewed = g.items.filter((it) => it.state === "written").length;
            return (
              <div key={g.name || `g${gi}`} className="md-tasks__group">
                {g.name && (
                  <div className="md-tasks__group-head">
                    <span className="md-tasks__group-name">{g.name}</span>
                    {unreviewed > 0 && (
                      <button
                        type="button"
                        className="md-tasks__review-all"
                        disabled={!editable}
                        onClick={() => reviewGroup(g)}
                        title={`Writes state=reviewed onto ${unreviewed} item line${unreviewed > 1 ? "s" : ""} in one save`}
                      >
                        I reviewed this entire section
                      </button>
                    )}
                  </div>
                )}
                {live.map((it) => (
                  <Item key={it.line} item={it} now={now} editable={editable} setAttr={setAttr} />
                ))}
                {done.map((it) => (
                  <Item key={it.line} item={it} now={now} editable={editable} setAttr={setAttr} />
                ))}
              </div>
            );
          })}
        </div>
      )}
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
