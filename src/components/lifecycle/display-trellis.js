import React from "react";
import { returningEdges, walked } from "./shape";

// ── TRELLIS ──────────────────────────────────────────────────────────────────
// The display where the GRAPH IS THE DRAWING. The other four impose a sequence on the declaration
// — a row, a ring, a grid of laps, one vertical spine — so two states that are ALTERNATIVES come
// out looking exactly like two that are successors, and the `branch` edge kind is a word nothing
// draws. Here position is read off the edges: rank is how far along the paths a state sits, lane
// is which strand it is on. A fork physically forks, the strands run side by side, and a merge
// brings them back into one column.
//
// That is also what lets it carry a live split without lying. Every dot lights on its own, and the
// FRONT — the dashed thread through every current state — is the drawing of "it is in these places
// at once", ragged wherever one strand has run further than another.

const h = React.createElement;

const COL = 118, ROW = 68, R = 9, TOP = 32, DROP = 32, BACK_STEP = 11;

const glyphOf = (standing) => (standing === "at" ? "◆" : standing === "done" ? "✓" : "◦");

/**
 * Rank, lane and standing, all read off the edges.
 *
 * RANK IS THE LONGEST PATH IN, relaxed rather than topologically sorted: a forward edge only ever
 * points at a later-declared state — that is precisely what makes the rest returning — so the
 * forward set is a DAG and the relaxation terminates inside `states.length` passes.
 *
 * LANE IS INHERITED FROM THE PARENT AND PUSHED DOWN ON COLLISION, which is what makes a fan read
 * as a fan: the first child continues the parent's strand, each further child takes the next free
 * lane below instead of landing on top of it.
 *
 * STANDING IS WALKED BACKWARDS ALONG THE EDGES rather than taken off the declared order, because
 * on a fork the declared order is not a walk — the sibling of the branch that was taken is declared
 * before where the thing is, and has not been passed. An ancestor of a current state is done;
 * everything else is still ahead.
 */
const layout = (lc) => {
  const returning = new Set(returningEdges(lc.states, lc.edges));
  const forward = lc.edges.filter((e) => !returning.has(e));
  const back = lc.edges.filter((e) => returning.has(e));

  const rank = new Map(lc.states.map((s) => [s.id, 0]));
  for (let pass = 0; pass < lc.states.length; pass += 1) {
    let moved = false;
    forward.forEach((e) => {
      if (!rank.has(e.from) || !rank.has(e.to)) return;
      if (rank.get(e.to) < rank.get(e.from) + 1) { rank.set(e.to, rank.get(e.from) + 1); moved = true; }
    });
    if (!moved) break;
  }

  const lane = new Map();
  [...new Set(rank.values())].sort((a, b) => a - b).forEach((r) => {
    const taken = new Set();
    lc.states.filter((s) => rank.get(s.id) === r).forEach((st) => {
      const parent = forward.find((e) => e.to === st.id && lane.has(e.from));
      let want = parent ? lane.get(parent.from) : 0;
      while (taken.has(want)) want += 1;
      taken.add(want);
      lane.set(st.id, want);
    });
  });

  const done = new Set();
  const seen = new Set();
  const stack = [...lc.at];
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    forward.forEach((e) => {
      if (e.to !== id) return;
      if (!lc.at.includes(e.from)) done.add(e.from);
      stack.push(e.from);
    });
  }

  const standing = (id) => (lc.at.includes(id) ? "at" : done.has(id) ? "done" : "ahead");
  return { forward, back, rank, lane, standing };
};

const Trellis = ({ lc }) => {
  const { forward, back, rank, lane, standing } = layout(lc);
  const X = (id) => COL / 2 + rank.get(id) * COL;
  const Y = (id) => TOP + lane.get(id) * ROW;
  const maxRank = Math.max(0, ...rank.values());
  const maxLane = Math.max(0, ...lane.values());
  const width = COL * (maxRank + 1);
  const floor = TOP + maxLane * ROW + DROP;
  const height = floor + back.length * BACK_STEP + 16;

  // A RANK HOLDING MORE THAN ONE STATE GETS A GUIDE, because "these two are the same distance in"
  // is the claim the fork is making and a vertical line is the only mark in this drawing that
  // cannot be mistaken for an edge — every edge spans a column.
  const guides = [...new Set(rank.values())]
    .filter((r) => lc.states.filter((s) => rank.get(s.id) === r).length > 1)
    .map((r) => {
      const col = lc.states.filter((s) => rank.get(s.id) === r);
      const lanes = col.map((s) => lane.get(s.id));
      return h("line", {
        key: `guide-${r}`,
        x1: COL / 2 + r * COL, x2: COL / 2 + r * COL,
        y1: TOP + Math.min(...lanes) * ROW, y2: TOP + Math.max(...lanes) * ROW,
        className: "lc-trellis__guide",
      });
    });

  const strands = forward.filter((e) => rank.has(e.from) && rank.has(e.to)).map((e, i) => {
    const x1 = X(e.from) + R + 2, y1 = Y(e.from);
    const x2 = X(e.to) - R - 2, y2 = Y(e.to);
    const mid = (x1 + x2) / 2;
    const on = walked(standing(e.from)) && walked(standing(e.to));
    return h(React.Fragment, { key: `f-${e.from}-${e.to}-${i}` },
      h("path", {
        d: `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`,
        className: `lc-trellis__edge${on ? " lc-trellis__edge--on" : ""}${e.kind === "exit" ? " lc-trellis__edge--exit" : ""}`,
      }),
      e.label
        ? h("text", { x: mid, y: (y1 + y2) / 2 - 5, textAnchor: "middle", className: "lc-trellis__edgelabel" }, e.label)
        : null);
  });

  // THE RETURN LEAVES THE TRELLIS UNDERNEATH AND COMES BACK UP INTO ITS TARGET, one gutter depth per
  // return so two of them cannot be read as one. It carries an arrowhead where a forward edge does
  // not: left-to-right already says which way a strand runs, and this is the edge that disagrees.
  const returns = back.filter((e) => rank.has(e.from) && rank.has(e.to)).map((e, i) => {
    const gy = floor + i * BACK_STEP;
    const x1 = X(e.from), x2 = X(e.to);
    return h(React.Fragment, { key: `b-${e.from}-${e.to}-${i}` },
      h("path", {
        d: `M ${x1} ${Y(e.from) + R} C ${x1} ${gy}, ${x2} ${gy}, ${x2} ${Y(e.to) + R + 5}`,
        className: "lc-trellis__back",
      }),
      h("polygon", {
        points: `${x2 - 4},${Y(e.to) + R + 7} ${x2 + 4},${Y(e.to) + R + 7} ${x2},${Y(e.to) + R + 1}`,
        className: "lc-trellis__arrow",
      }),
      h("text", { x: (x1 + x2) / 2, y: gy + 10, textAnchor: "middle", className: "lc-trellis__backlabel" },
        `↩ ${e.label || `again from ${e.from}`}`));
  });

  const current = lc.states.filter((s) => lc.at.includes(s.id)).sort((a, b) => lane.get(a.id) - lane.get(b.id));
  const front = current.length > 1
    ? h(React.Fragment, null,
        h("polyline", {
          points: current.map((s) => `${X(s.id)},${Y(s.id)}`).join(" "),
          className: "lc-trellis__front",
        }),
        h("text", {
          x: X(current[0].id), y: Y(current[0].id) - R - 8, textAnchor: "middle",
          className: "lc-trellis__front-cap",
        }, `${current.length} at once`))
    : null;

  const nodes = lc.states.map((st) => {
    const x = X(st.id), y = Y(st.id), stand = standing(st.id);
    return h("g", {
      key: st.id,
      className: `lc-trellis__node lc-trellis__node--${stand}`,
      "data-state": st.id, "data-rank": rank.get(st.id), "data-lane": lane.get(st.id),
    },
      h("title", null, st.note || st.gate || st.id),
      h("circle", { cx: x, cy: y, r: stand === "at" ? R + 1 : R, className: `lc-trellis__dot lc-trellis__dot--${stand}` }),
      h("text", { x, y: y + 3, textAnchor: "middle", className: "lc-trellis__glyph" }, glyphOf(stand)),
      h("text", { x, y: y + R + 15, textAnchor: "middle", className: "lc-trellis__label" }, st.label || st.id));
  });

  const laps = lc.laps.length;
  return h("div", { className: "lc-trellis" },
    h("svg", { width, height, viewBox: `0 0 ${width} ${height}`, className: "lc-trellis__svg" },
      guides, strands, returns, front, nodes,
      laps ? h("text", { x: 4, y: floor + 4, className: "lc-trellis__laps" }, `↻ ${laps}`) : null),
    // A TRIGGER IS AN EDGE OUT OF THE LIFECYCLE ENTIRELY, so it gets a rail rather than a strand —
    // a drawing with no second graph in it has nowhere truthful to land the far end.
    lc.triggers.length
      ? h("div", { className: "lc-trellis__triggers" },
          lc.triggers.map((t, i) => h("span", { key: i, className: "lc-trellis__trigger" },
            `⤳ ${t.from || t.on || t.state || "?"} → ${t.to || t.lifecycle || t.target || t.label || "?"}`)))
      : null);
};

Trellis.accepts = ["linear", "cyclic", "split"];
Trellis.label = "trellis";

export default Trellis;
