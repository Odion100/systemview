import React from "react";
import { standingOf, returningEdges, walked } from "./shape";

// ── BRAID ────────────────────────────────────────────────────────────────────
// The layout is read off the EDGES, not off the order the states were written in. A state's column
// is its longest path from a source, so two states that no edge orders relative to each other land
// in the SAME column, side by side as lanes — and the place branches rejoin is a column that several
// edges arrive at.
//
// That is what makes a live split a drawing rather than a list: when two lanes of one column are
// both current, a brace spans them, saying "these are one moment" instead of leaving a reader to
// infer concurrency from two highlighted rows of a sequence.
//
// It does not accept `cyclic`. A column layout gives each state exactly one place, so a second lap
// would be drawn on top of the first — the same flattening the line commits, and declaring the shape
// would be claiming a drawing this has no room for.

const h = React.createElement;

const COLW = 132;
const CHIPW = 100;
const ROWH = 46;
const CHIPH = 28;
const BRACE = 9;

/**
 * Columns by longest path from a source, lanes by arrival order within a column.
 *
 * Returning edges are excluded from the depth walk: an edge that goes backwards against the declared
 * order is the one thing that could make the remaining graph cyclic, and without them `order(to)` is
 * always greater than `order(from)`, which is what makes the memoised recursion terminate. The
 * in-progress `0` is a guard for a declaration that defeats that reasoning anyway.
 */
const layoutOf = (lc) => {
  const back = new Set(returningEdges(lc.states, lc.edges));
  const incoming = new Map(lc.states.map((s) => [s.id, []]));
  lc.edges.forEach((e) => {
    if (!back.has(e) && incoming.has(e.to) && incoming.has(e.from)) incoming.get(e.to).push(e.from);
  });

  const depth = new Map();
  const walk = (id) => {
    if (depth.has(id)) return depth.get(id);
    depth.set(id, 0);
    const from = incoming.get(id) || [];
    const d = from.length ? 1 + Math.max(...from.map(walk)) : 0;
    depth.set(id, d);
    return d;
  };
  lc.states.forEach((s) => walk(s.id));

  const filled = [];
  const place = new Map();
  lc.states.forEach((st) => {
    const col = depth.get(st.id) || 0;
    const lane = filled[col] || 0;
    filled[col] = lane + 1;
    place.set(st.id, {
      st,
      col,
      lane,
      standing: standingOf(lc, st.id),
      joins: (incoming.get(st.id) || []).length,
    });
  });

  const cols = filled.length || 1;
  const maxLanes = Math.max(1, ...filled.map((n) => n || 0));
  // EACH COLUMN IS CENTRED AGAINST THE TALLEST. A branch of two beside a trunk of one reads as the
  // trunk splitting and closing again; top-aligned, it reads as the trunk being the upper branch.
  const top = (col) => ((maxLanes - (filled[col] || 1)) * ROWH) / 2;
  const geom = (p) => ({
    x: p.col * COLW,
    y: top(p.col) + p.lane * ROWH,
    cy: top(p.col) + p.lane * ROWH + CHIPH / 2,
  });

  return { place, back, cols, maxLanes, filled, geom };
};

const Braid = ({ lc }) => {
  const { place, back, cols, maxLanes, filled, geom } = layoutOf(lc);
  const nodes = lc.states.map((s) => place.get(s.id));

  const dips = lc.edges.filter((e) => back.has(e) && place.has(e.from) && place.has(e.to));
  const dip = dips.length ? 26 : 0;
  const width = (cols - 1) * COLW + CHIPW;
  const height = maxLanes * ROWH - (ROWH - CHIPH) + dip;

  // A COLUMN WITH MORE THAN ONE CURRENT LANE IS THE SPLIT ITSELF, so it gets a brace rather than a
  // caption — the one thing the laps grid and the ladder cannot draw, only list.
  const braces = filled
    .map((_, col) => nodes.filter((p) => p.col === col && p.standing === "at"))
    .map((live, col) => {
      if (live.length < 2) return null;
      const ys = live.map((p) => geom(p).cy);
      return { col, y1: Math.min(...ys), y2: Math.max(...ys), n: live.length };
    })
    .filter(Boolean);

  return h("div", { className: "lc-braid" },
    h("div", { className: "lc-braid__field", style: { width: `${width}px`, height: `${height}px` } },
      // THE WIRE LAYER IS WIDER THAN THE FIELD AND SHIFTED LEFT BY THAT MUCH. A brace sits outside
      // its column, so a viewBox starting at 0 would clip it — and starting the viewBox negative
      // without widening the element scales every wire away from the chips it joins.
      h("svg", {
        className: "lc-braid__wires",
        width: width + BRACE + 4,
        height,
        viewBox: `${-BRACE - 4} 0 ${width + BRACE + 4} ${height}`,
        style: { left: `${-BRACE - 4}px` },
      },
        lc.edges.map((e, i) => {
          const a = place.get(e.from);
          const b = place.get(e.to);
          if (!a || !b) return null;
          const ga = geom(a);
          const gb = geom(b);
          const on = walked(a.standing) && walked(b.standing);
          if (back.has(e)) {
            const yb = maxLanes * ROWH - (ROWH - CHIPH) + dip - 4;
            return h("path", {
              key: `e${i}`,
              className: "lc-braid__wire lc-braid__wire--back",
              d: `M ${ga.x + CHIPW / 2} ${ga.y + CHIPH} C ${ga.x + CHIPW / 2} ${yb} ${gb.x + CHIPW / 2} ${yb} ${gb.x + CHIPW / 2} ${gb.y + CHIPH}`,
            });
          }
          const x1 = ga.x + CHIPW;
          const x2 = gb.x;
          const bend = Math.max(14, (x2 - x1) * 0.55);
          return h(React.Fragment, { key: `e${i}` },
            h("path", {
              className: `lc-braid__wire${on ? " lc-braid__wire--on" : ""}${e.kind === "branch" ? " lc-braid__wire--branch" : ""}`,
              d: `M ${x1} ${ga.cy} C ${x1 + bend} ${ga.cy} ${x2 - bend} ${gb.cy} ${x2} ${gb.cy}`,
            }),
            e.label
              ? h("text", {
                  x: (x1 + x2) / 2,
                  y: (ga.cy + gb.cy) / 2 - 4,
                  textAnchor: "middle",
                  className: "lc-braid__wire-label",
                }, e.label)
              : null);
        }),
        braces.map((br) => h("g", { key: `brace-${br.col}`, className: "lc-braid__brace" },
          h("path", {
            className: "lc-braid__brace-line",
            d: `M ${br.col * COLW - 2} ${br.y1} L ${br.col * COLW - BRACE} ${br.y1} L ${br.col * COLW - BRACE} ${br.y2} L ${br.col * COLW - 2} ${br.y2}`,
          }),
          h("text", {
            x: br.col * COLW - BRACE - 3,
            y: (br.y1 + br.y2) / 2 + 3,
            textAnchor: "end",
            className: "lc-braid__brace-n",
          }, `${br.n}`)))),
      nodes.map((p) => {
        const g = geom(p);
        return h("div", {
          key: p.st.id,
          className: `lc-braid__chip lc-braid__chip--${p.standing}${p.joins > 1 ? " lc-braid__chip--join" : ""}`,
          style: { left: `${g.x}px`, top: `${g.y}px`, width: `${CHIPW}px`, height: `${CHIPH}px` },
          title: p.st.note || p.st.id,
          "data-col": p.col,
          "data-lane": p.lane,
        },
          h("span", { className: "lc-braid__glyph" },
            p.standing === "at" ? "◆" : p.standing === "done" ? "✓" : "◦"),
          h("span", { className: "lc-braid__name" }, p.st.label || p.st.id));
      })));
};

Braid.accepts = ["linear", "split"];
Braid.label = "braid";

export default Braid;
