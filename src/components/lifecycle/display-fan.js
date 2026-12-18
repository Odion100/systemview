import React from "react";

// ── FAN ──────────────────────────────────────────────────────────────────────
// The layout that reads the EDGES as the structure. The other four lay their states out in
// DECLARATION ORDER and use the edges for annotation; a fan puts a state in a column derived from
// how far down the graph it sits, so two states that share a predecessor land side by side in the
// same column — which is the drawing of a fork, and the one thing an ordered list cannot make.
//
// It also colours from REACHABILITY rather than from position, and that is the sentence it is for.
// `standingOf` is index arithmetic: a state declared before the current one is `done`. On a branched
// graph that marks the road NOT taken as walked — `rejected`, declared before `approved`, comes back
// `done` while nothing ever went through it. Here a state is `behind` only when a forward path runs
// from it to somewhere currently live, `ahead` only when one runs the other way, and ASIDE when
// neither does: the branch the walk did not take and can no longer reach.
//
// Refuses `cyclic` on purpose. A returning edge makes every state reach every other, so `aside`
// empties out and the column depth has no answer — the two things this layout says would both go
// quiet while the picture still looked confident.

const h = React.createElement;

const NODE_W = 104, NODE_H = 32, ROW_GAP = 18, COL_GAP = 58, PAD_X = 14, PAD_Y = 16;

const GLYPH = { at: "◆", behind: "✓", ahead: "◦", aside: "✕" };

/** Forward and reverse adjacency, keyed by state id. */
const adjacency = (edges) => {
  const out = new Map(), into = new Map();
  edges.forEach((e) => {
    if (!out.has(e.from)) out.set(e.from, []);
    out.get(e.from).push(e.to);
    if (!into.has(e.to)) into.set(e.to, []);
    into.get(e.to).push(e.from);
  });
  return { out, into };
};

/** Everything the seeds reach along `adj`, seeds excluded. */
const reachable = (seeds, adj) => {
  const seen = new Set();
  const queue = [...seeds];
  while (queue.length) {
    (adj.get(queue.shift()) || []).forEach((n) => {
      if (!seen.has(n)) { seen.add(n); queue.push(n); }
    });
  }
  return seen;
};

/**
 * A state's column: the LONGEST path from any entry, so a state waits for its slowest predecessor
 * and alternatives share a column. A state no edge touches has no graph position at all and falls
 * back to its declaration index, which is the only ordering a bare list of states carries.
 */
const columnsOf = (states, edges, into) => {
  const touched = new Set();
  edges.forEach((e) => { touched.add(e.from); touched.add(e.to); });
  const memo = new Map();
  const depth = (id) => {
    if (memo.has(id)) return memo.get(id);
    memo.set(id, 0);
    const ps = (into.get(id) || []).filter((p) => p !== id);
    const d = ps.length ? Math.max(...ps.map((p) => depth(p) + 1)) : 0;
    memo.set(id, d);
    return d;
  };
  const index = new Map(states.map((s, i) => [s.id, touched.has(s.id) ? depth(s.id) : i]));
  const keys = [...new Set(states.map((s) => index.get(s.id)))].sort((a, b) => a - b);
  return keys.map((k) => states.filter((s) => index.get(s.id) === k));
};

const Fan = ({ lc }) => {
  const { out, into } = adjacency(lc.edges);
  const behind = reachable(lc.at, into);
  const ahead = reachable(lc.at, out);
  const standing = (id) => {
    if (lc.at.includes(id)) return "at";
    if (!lc.at.length) return "ahead";
    if (behind.has(id)) return "behind";
    if (ahead.has(id)) return "ahead";
    return "aside";
  };

  const columns = columnsOf(lc.states, lc.edges, into);
  const rows = columns.reduce((m, c) => Math.max(m, c.length), 1);
  const height = PAD_Y * 2 + rows * NODE_H + (rows - 1) * ROW_GAP;
  const width = PAD_X * 2 + columns.length * NODE_W + Math.max(columns.length - 1, 0) * COL_GAP;
  const mid = height / 2;

  // EVERY COLUMN IS CENTRED ON ONE MIDLINE, so a fork opens symmetrically about the state it leaves.
  const place = new Map();
  columns.forEach((col, c) => {
    const span = col.length * NODE_H + (col.length - 1) * ROW_GAP;
    col.forEach((st, j) => place.set(st.id, {
      x: PAD_X + c * (NODE_W + COL_GAP),
      y: mid - span / 2 + j * (NODE_H + ROW_GAP),
    }));
  });

  const walked = (id) => standing(id) === "at" || standing(id) === "behind";
  const linkClass = (e) => {
    if (standing(e.from) === "aside" || standing(e.to) === "aside") return "aside";
    return walked(e.from) && walked(e.to) ? "on" : "open";
  };

  const aside = lc.states.filter((st) => standing(st.id) === "aside");

  return h("div", { className: "lc-fan" },
    h("svg", { width, height, viewBox: `0 0 ${width} ${height}`, className: "lc-fan__svg" },
      lc.edges.map((e, i) => {
        const a = place.get(e.from), b = place.get(e.to);
        if (!a || !b) return null;
        const x1 = a.x + NODE_W, y1 = a.y + NODE_H / 2;
        const x2 = b.x, y2 = b.y + NODE_H / 2;
        const bend = Math.max((x2 - x1) / 2, 14);
        return h(React.Fragment, { key: `link-${i}` },
          h("path", {
            d: `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`,
            className: `lc-fan__link lc-fan__link--${linkClass(e)}`,
          }),
          // THE CONDITION SITS ON THE EDGE THAT CARRIES IT. A fork's two ways out differ only by
          // their labels, and a list that shows one outgoing edge per state cannot show the pair.
          e.label ? h("text", {
            x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 5, textAnchor: "middle",
            className: "lc-fan__edge-label",
          }, e.label) : null);
      }),
      columns.map((col, c) => {
        const live = col.filter((st) => lc.at.includes(st.id));
        if (live.length < 2) return null;
        const ys = live.map((st) => place.get(st.id).y);
        const x = PAD_X + c * (NODE_W + COL_GAP) - 9;
        return h("g", { key: `tie-${c}`, className: "lc-fan__tie-group" },
          h("path", {
            d: `M ${x} ${Math.min(...ys) + NODE_H / 2} L ${x} ${Math.max(...ys) + NODE_H / 2}`,
            className: "lc-fan__tie",
          }),
          h("text", {
            x: x + 4, y: Math.min(...ys) - 6, className: "lc-fan__tie-note",
          }, live.length === 2 ? "both at once" : `${live.length} at once`));
      }),
      lc.states.map((st) => {
        const pos = place.get(st.id);
        const s = standing(st.id);
        return h("g", {
          key: st.id, className: `lc-fan__node lc-fan__node--${s}`,
          "data-state": st.id, "data-standing": s,
        },
          h("title", null, st.note || st.label || st.id),
          h("rect", { x: pos.x, y: pos.y, width: NODE_W, height: NODE_H, rx: 7, className: "lc-fan__box" }),
          h("text", { x: pos.x + 12, y: pos.y + NODE_H / 2 + 3.5, className: "lc-fan__glyph" }, GLYPH[s]),
          h("text", { x: pos.x + 26, y: pos.y + NODE_H / 2 + 3.5, className: "lc-fan__name" }, st.label || st.id));
      })),
    aside.length
      ? h("div", { className: "lc-fan__key" },
          h("span", { className: "lc-fan__key-head" }, aside.length > 1 ? "branches not taken" : "the branch not taken"),
          aside.map((st) => h("span", { key: st.id, className: "lc-fan__key-name" }, st.label || st.id)))
      : null);
};

Fan.accepts = ["linear", "split"];
Fan.label = "fan";

export default Fan;
