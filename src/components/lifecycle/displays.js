import React from "react";
import { canDraw, standingOf, returningEdges, walked } from "./shape";
import Braid from "./display-braid";
import Fan from "./display-fan";
import Trellis from "./display-trellis";

// THE DISPLAYS — layouts over one declaration.
//
// Each one says which SHAPES it can draw. That list is the honest part: handed something it cannot
// say, a display renders a refusal naming what is missing instead of a drawing that flattens it.
// The bug this prevents is already in the codebase — today's trail, given a cycle, draws lap 3
// identically to lap 1, because a line has nowhere to put "again".
//
// Adding a display is this file plus one entry in DISPLAYS. It reads the normalised declaration and
// nothing else, which is what lets several of them be written independently without touching the
// parser or each other.

const h = React.createElement;

const Refusal = ({ display, shape, reason }) =>
  h("div", { className: "lc-refusal", role: "note" },
    h("span", { className: "lc-refusal__head" }, `${display} cannot draw this`),
    h("span", { className: "lc-refusal__why" }, reason),
    h("span", { className: "lc-refusal__shape" }, `shape: ${shape}`));

const Node = ({ st, standing }) =>
  h("span", { className: `lc-node lc-node--${standing}`, title: st.note || st.id },
    h("span", { className: "lc-node__ring" }, standing === "at" ? "◆" : standing === "done" ? "✓" : "◦"),
    h("span", { className: "lc-node__name" }, st.label || st.id));

// ── LINE ─────────────────────────────────────────────────────────────────────
// Linear only, and that refusal is the point of the whole seam.
const Line = ({ lc }) =>
  h("div", { className: "lc-line" },
    lc.states.map((st, i) => {
      const standing = standingOf(lc, st.id);
      return h(React.Fragment, { key: st.id },
        i ? h("span", { className: `lc-line__seg${walked(standing) ? " lc-line__seg--on" : ""}` }) : null,
        h(Node, { st, standing }));
    }));
Line.accepts = ["linear"];
Line.label = "line";

// ── WHEEL ────────────────────────────────────────────────────────────────────
// The return is the SHAPE rather than a note. States sit on a ring; anything an `exit` edge points
// at leaves the ring on a spur, because "the way out" is the one thing a circle cannot imply.
const Wheel = ({ lc }) => {
  const exits = new Set(lc.edges.filter((e) => e.kind === "exit").map((e) => e.to));
  const ring = lc.states.filter((s) => !exits.has(s.id));
  const out = lc.states.filter((s) => exits.has(s.id));
  const R = 62, CX = 84, CY = 84;
  const pt = (i) => {
    const a = (i / ring.length) * Math.PI * 2 - Math.PI / 2;
    return [CX + R * Math.cos(a), CY + R * Math.sin(a)];
  };
  const laps = lc.laps.length || null;
  return h("div", { className: "lc-wheel" },
    h("svg", { width: 268, height: 182, viewBox: "-46 0 268 182", className: "lc-wheel__svg" },
      ring.map((st, i) => {
        const [x1, y1] = pt(i);
        const [x2, y2] = pt((i + 1) % ring.length);
        const on = walked(standingOf(lc, st.id)) && walked(standingOf(lc, ring[(i + 1) % ring.length].id));
        return h("path", {
          key: `seg-${st.id}`,
          d: `M ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2}`,
          className: `lc-wheel__arc${on ? " lc-wheel__arc--on" : ""}`,
        });
      }),
      ring.map((st, i) => {
        const [x, y] = pt(i);
        const standing = standingOf(lc, st.id);
        return h("g", { key: st.id },
          h("circle", { cx: x, cy: y, r: standing === "at" ? 10 : 9, className: `lc-wheel__dot lc-wheel__dot--${standing}` }),
          h("text", { x, y: y + 3, textAnchor: "middle", className: "lc-wheel__glyph" }, standing === "at" ? "◆" : standing === "done" ? "✓" : "◦"),
          // THE LABEL LEAVES THE RING RADIALLY. Placing every one above-or-below collided with
          // the node on the left and right of the circle, where "below" is straight through it.
          h("text", {
            x: x + (Math.abs(x - CX) > R * 0.5 ? (x > CX ? 15 : -15) : 0),
            y: Math.abs(x - CX) > R * 0.5 ? y + 3 : (y < CY ? y - 15 : y + 22),
            textAnchor: Math.abs(x - CX) > R * 0.5 ? (x > CX ? "start" : "end") : "middle",
            className: `lc-wheel__label lc-wheel__label--${standing}`,
          }, st.label || st.id));
      }),
      laps ? h("text", { x: CX, y: CY + 3, textAnchor: "middle", className: "lc-wheel__laps" }, `↻ ${laps}`) : null),
    out.length
      ? h("div", { className: "lc-wheel__exits" },
          h("span", { className: "lc-wheel__exits-head" }, out.length > 1 ? "ways out" : "the way out"),
          out.map((st) => h("span", { key: st.id, className: "lc-wheel__exit" }, st.label || st.id)))
      : null);
};
Wheel.accepts = ["linear", "cyclic"];
Wheel.label = "wheel";

// ── LAPS ─────────────────────────────────────────────────────────────────────
// A row per time round. The only display that survives a live SPLIT, because a row can light more
// than one cell without claiming they are the same moment — and the only one that can show a SKIP.
const Laps = ({ lc }) => {
  const cols = lc.states.filter((s) => !lc.edges.some((e) => e.kind === "exit" && e.to === s.id));
  const rows = lc.laps.length ? lc.laps : [{ n: 1, done: [], at: lc.at }];
  return h("div", { className: "lc-laps" },
    rows.map((lap, i) => h("div", { className: "lc-laps__row", key: i },
      h("span", { className: "lc-laps__n" }, lap.label || `lap ${lap.n != null ? lap.n : i + 1}`),
      cols.map((st) => {
        const atHere = (lap.at || []).includes(st.id);
        const done = (lap.done || []).includes(st.id);
        const skipped = (lap.skipped || []).includes(st.id);
        const cls = atHere ? "at" : skipped ? "skip" : done ? "done" : "ahead";
        return h("span", { key: st.id, className: `lc-laps__cell lc-laps__cell--${cls}` }, skipped ? "skipped" : (st.label || st.id));
      }))));
};
Laps.accepts = ["linear", "cyclic", "split"];
Laps.label = "laps";

// ── LADDER ───────────────────────────────────────────────────────────────────
// Vertical, so a state can carry what it MEANS and a move can carry its condition. The return edge
// is drawn as a labelled rung rather than left to a caption — a caption claiming an edge the
// drawing does not have is a caption writing a cheque the picture cannot cash.
const Ladder = ({ lc }) => {
  const back = returningEdges(lc.states, lc.edges);
  return h("div", { className: "lc-ladder" },
    lc.states.map((st, i) => {
      const standing = standingOf(lc, st.id);
      const out = lc.edges.find((e) => e.from === st.id);
      const returns = back.find((e) => e.from === st.id);
      return h("div", { className: "lc-ladder__rung", key: st.id },
        h("span", { className: "lc-ladder__spine" },
          h("span", { className: `lc-node__ring lc-node--${standing}` }, standing === "at" ? "◆" : standing === "done" ? "✓" : "◦"),
          i < lc.states.length - 1 ? h("span", { className: `lc-ladder__bar${walked(standing) ? " lc-ladder__bar--on" : ""}` }) : null),
        h("span", { className: "lc-ladder__body" },
          h("span", { className: `lc-ladder__name lc-ladder__name--${standing}` }, st.label || st.id),
          st.gate || out?.label ? h("span", { className: "lc-ladder__gate" }, `→ ${st.gate || out.label}`) : null,
          returns ? h("span", { className: "lc-ladder__return" }, `↩ returns to ${returns.to}${returns.label ? ` — ${returns.label}` : ""}`) : null,
          st.evidence ? h("span", { className: "lc-ladder__ev" }, st.evidence) : null));
    }));
};
Ladder.accepts = ["linear", "cyclic", "split"];
Ladder.label = "ladder";

// ADDING A DISPLAY IS ONE FILE AND ONE ENTRY HERE. Each reads the normalised declaration and
// nothing else, so several can be written independently without touching the parser or each other —
// which is exactly how `braid` and `fan` arrived.
export const DISPLAYS = { line: Line, wheel: Wheel, laps: Laps, ladder: Ladder, braid: Braid, fan: Fan, trellis: Trellis };

export function renderDisplay(name, lc) {
  const D = DISPLAYS[name] || DISPLAYS.line;
  const verdict = canDraw(D.accepts, lc);
  if (!verdict.ok) return h(Refusal, { display: D.label, shape: verdict.shape, reason: verdict.reason });
  return h(D, { lc });
}
