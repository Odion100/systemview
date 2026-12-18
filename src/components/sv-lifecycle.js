import React from "react";
import { defineReactComponent } from "./boundary";
import { readLifecycle } from "./lifecycle/shape";
import { renderDisplay, DISPLAYS } from "./lifecycle/displays";

// <sv-lifecycle> — a lifecycle you DECLARE, drawn by a display you pick.
//
// His ask, 2026-12-17: *"What exists was created for a specific purpose. What I want is something
// generic, agnostic, where you can define the lifecycle as other details about it… But what if it's
// something that actually goes in a cycle? And I think that's maybe a matter of display."*
//
// So: the declaration is a directed graph (states + edges, both annotated), the SHAPE is derived
// from it rather than asserted, and `display=` picks the layout. A display states which shapes it
// can draw and refuses the rest, which is the one rule that keeps this from becoming decoration —
// the trail it replaces, handed a cycle, draws every lap identically because a line has nowhere to
// put "again".
//
// Place it anywhere a catalogued component goes, including a chat message:
//   ::component[sv-lifecycle]{display=wheel props={...}}
const STYLES = `
  :host { display: block; font: 12px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          color: var(--sv-text, #46506a); }
  .lc { background: var(--sv-surface, #fff); border: 1px solid var(--sv-border, #d7dbe6);
        border-radius: 10px; padding: 13px 15px 15px; }
  .lc__head { display: flex; align-items: baseline; gap: 8px; margin-bottom: 11px; }
  .lc__name { font-size: 11.5px; color: var(--sv-text-strong, #3b4460); font-weight: 600; }
  .lc__shape { font-size: 9.5px; letter-spacing: .5px; text-transform: uppercase;
               color: var(--sv-text-faint, #97a0b8); }
  .lc__empty { font-size: 11px; color: var(--sv-text-faint, #97a0b8); font-style: italic; }

  .lc-node { display: inline-flex; flex-direction: column; align-items: center; gap: 4px; width: 88px; }
  .lc-node__ring { width: 19px; height: 19px; border-radius: 50%; display: inline-grid; place-items: center;
                   font-size: 9px; border: 1px solid var(--sv-border, #d7dbe6);
                   color: var(--sv-text-faint, #97a0b8); background: var(--sv-surface, #fff); }
  .lc-node--done .lc-node__ring, .lc-node--done > .lc-node__ring { border-color: var(--sv-accent, #6a74c4); color: var(--sv-accent, #6a74c4); }
  .lc-node--at .lc-node__ring, .lc-node--at.lc-node__ring { border-color: var(--sv-accent, #6a74c4);
      background: var(--sv-accent, #6a74c4); color: #fff; }
  .lc-node__name { font-size: 10.5px; color: var(--sv-text-muted, #8b93a7); }
  .lc-node--at .lc-node__name { color: var(--sv-text-strong, #3b4460); font-weight: 600; }
  .lc-node--ahead .lc-node__name { color: var(--sv-text-faint, #97a0b8); }

  .lc-line { display: flex; align-items: flex-start; }
  .lc-line__seg { flex: 1 1 auto; min-width: 14px; height: 1px; margin-top: 9px;
                  background: var(--sv-border, #d7dbe6); }
  .lc-line__seg--on { background: var(--sv-accent, #6a74c4); }

  .lc-wheel { display: flex; align-items: center; gap: 22px; }
  .lc-wheel__arc { fill: none; stroke: var(--sv-border, #d7dbe6); stroke-width: 1.4; stroke-dasharray: 3 3; }
  .lc-wheel__arc--on { stroke: var(--sv-accent, #6a74c4); stroke-dasharray: none; }
  .lc-wheel__dot { fill: var(--sv-surface, #fff); stroke: var(--sv-border, #d7dbe6); }
  .lc-wheel__dot--done { stroke: var(--sv-accent, #6a74c4); }
  .lc-wheel__dot--at { fill: var(--sv-accent, #6a74c4); stroke: var(--sv-accent, #6a74c4); }
  .lc-wheel__glyph { font-size: 8px; fill: var(--sv-text-faint, #97a0b8); }
  .lc-wheel__dot--done + .lc-wheel__glyph { fill: var(--sv-accent, #6a74c4); }
  .lc-wheel__dot--at + .lc-wheel__glyph { fill: #fff; }
  .lc-wheel__label { font-size: 10px; fill: var(--sv-text-muted, #8b93a7); }
  .lc-wheel__label--at { fill: var(--sv-text-strong, #3b4460); font-weight: 600; }
  .lc-wheel__label--ahead { fill: var(--sv-text-faint, #97a0b8); }
  .lc-wheel__laps { font-size: 10px; fill: var(--sv-text-faint, #97a0b8); }
  .lc-wheel__exits { display: flex; flex-direction: column; gap: 3px; }
  .lc-wheel__exits-head { font-size: 9.5px; text-transform: uppercase; letter-spacing: .5px;
                          color: var(--sv-text-faint, #97a0b8); }
  .lc-wheel__exit { font-size: 11px; color: var(--sv-text-strong, #3b4460); }

  .lc-laps { display: flex; flex-direction: column; gap: 6px; }
  .lc-laps__row { display: flex; align-items: center; gap: 7px; }
  .lc-laps__n { font-size: 9.5px; color: var(--sv-text-faint, #97a0b8); width: 44px;
                font-family: "SF Mono", Menlo, monospace; }
  .lc-laps__cell { width: 84px; height: 20px; border-radius: 5px; display: grid; place-items: center;
                   font-size: 9.5px; border: 1px solid var(--sv-border-soft, #e6e9f0);
                   color: var(--sv-text-faint, #97a0b8); background: var(--sv-inset, #eef1f7); }
  .lc-laps__cell--done { border-color: var(--sv-accent, #6a74c4); color: var(--sv-accent, #6a74c4);
                         background: transparent; }
  .lc-laps__cell--at { border-color: var(--sv-accent, #6a74c4); background: var(--sv-accent, #6a74c4); color: #fff; }
  .lc-laps__cell--skip { border-style: dashed; background: transparent; }

  .lc-ladder { display: flex; flex-direction: column; }
  .lc-ladder__rung { display: flex; gap: 10px; }
  .lc-ladder__spine { display: flex; flex-direction: column; align-items: center; width: 20px; flex: none; }
  .lc-ladder__bar { width: 1px; flex: 1 1 auto; min-height: 14px; background: var(--sv-border, #d7dbe6); }
  .lc-ladder__bar--on { background: var(--sv-accent, #6a74c4); }
  .lc-ladder__body { display: flex; flex-direction: column; padding-bottom: 9px; }
  .lc-ladder__name { font-size: 11.5px; color: var(--sv-text, #46506a); }
  .lc-ladder__name--at { color: var(--sv-text-strong, #3b4460); font-weight: 600; }
  .lc-ladder__gate { font-size: 10px; color: var(--sv-text-faint, #97a0b8); font-style: italic; margin-top: 1px; }
  .lc-ladder__return { font-size: 10px; color: var(--sv-amber, #c88a2e); margin-top: 2px; }
  .lc-ladder__ev { font-family: "SF Mono", Menlo, monospace; font-size: 9.5px; margin-top: 3px;
                   color: var(--sv-text-muted, #8b93a7); border: 1px solid var(--sv-border-soft, #e6e9f0);
                   border-radius: 4px; padding: 0 5px; align-self: flex-start; }

  /* A REFUSAL IS A RENDERING. Handed a shape it cannot say, a display says so — it does not draw a
     flattened version and let the reader believe it. */
  .lc-refusal { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px;
                border: 1px dashed var(--sv-amber, #c88a2e); border-radius: 8px;
                background: color-mix(in srgb, var(--sv-amber, #c88a2e) 7%, transparent); }
  .lc-refusal__head { font-size: 11px; color: var(--sv-amber, #c88a2e); font-weight: 600; }
  .lc-refusal__why { font-size: 10.5px; color: var(--sv-text-muted, #8b93a7); line-height: 1.5; }
  .lc-refusal__shape { font-size: 9.5px; color: var(--sv-text-faint, #97a0b8);
                       font-family: "SF Mono", Menlo, monospace; }
`;

// A DECLARATION ARRIVING THROUGH AN ATTRIBUTE COMES WRAPPED. The markdown attribute bag cannot
// hold bare JSON — braces and spaces make the bag unparseable and the whole directive falls
// through as plain text (measured 2026-12-18, which is exactly what it did). Single-quoting the
// value is the form that parses, and the quotes then arrive as part of the string, so they are
// stripped here rather than in every caller.
const unwrap = (v) => {
  const t = String(v).trim();
  if (t.length > 1 && ((t[0] === "'" && t.endsWith("'")) || (t[0] === "`" && t.endsWith("`")))) {
    return t.slice(1, -1);
  }
  return t;
};

const parse = (v, fallback) => {
  if (v == null || v === "") return fallback;
  if (typeof v === "object") return v;
  try { return JSON.parse(unwrap(v)); } catch { return fallback; }
};

const DEFAULT_DISPLAY = { linear: "line", cyclic: "wheel", split: "laps" };

function SvLifecycle(props) {
  const lc = readLifecycle(parse(props.lifecycle, parse(props.props, {})));
  // NO DISPLAY DECLARED IS NOT A MISSING DISPLAY. The shape is derived from the edges, so the
  // drawing that can honestly carry it is derivable too: a cycle defaults to the wheel and a live
  // split to the laps, because a line handed either draws every lap identically. An explicit
  // `display=` overrides this and gets a refusal when it cannot say what the declaration says.
  const display = String(props.display || DEFAULT_DISPLAY[lc.shape] || "line");
  if (!lc.states.length)
    return React.createElement("div", { className: "lc" },
      React.createElement("span", { className: "lc__empty" },
        "no states declared — a lifecycle is states and the edges between them"));
  return React.createElement("div", { className: "lc" },
    React.createElement("div", { className: "lc__head" },
      lc.name ? React.createElement("span", { className: "lc__name" }, lc.name) : null,
      React.createElement("span", { className: "lc__shape" }, `${display} · ${lc.shape}`)),
    renderDisplay(display, lc));
}

defineReactComponent("sv-lifecycle", SvLifecycle, {
  styles: STYLES,
  props: {
    display: { type: "string", default: "line", label: "Display", options: Object.keys(DISPLAYS) },
    lifecycle: { type: "string", default: "", label: "Declaration (JSON)" },
  },
});

export default SvLifecycle;
