// THE TWO LAYOUTS — the constellation (every concept at once) and the ego ring (one concept and
// its neighbourhood). Both are PURE and DETERMINISTIC: same graph in, same coordinates out, every
// time. That is not tidiness, it is the difference between a map and a lava lamp — a graph whose
// nodes land somewhere new on each mount cannot be learned, and the whole point of seeing all the
// concepts is that the shape becomes familiar.
//
// No physics library and no animation loop. The relaxation runs to completion in one synchronous
// pass (52 nodes, 80 edges — microseconds), the view transitions between the two layouts with CSS,
// and nothing re-simulates while he is reading.

import { rings } from "./graph";

// The golden angle, which is how the seeds get spread: consecutive nodes land maximally apart on a
// spiral, so the relaxation starts from something already legible instead of from a random blob
// that needs a hundred iterations just to stop overlapping.
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

// WORLD UNITS ARE CHOSEN AGAINST THE TYPE, not the other way round. An SVG viewBox maps the world
// onto the canvas, so a font-size is in world units too: at the measured fit (a ~3300-wide world in
// a ~1300px canvas) a 12-unit label renders at four pixels. Everything here — spacing, radii, and
// the type in the stylesheet — is sized so the whole constellation is READABLE at fit, and zoom is
// for reading a crowd rather than for reading at all.
export const SCOPE_GAP = 170; // clear space between one scope's cluster and the next
// NO TWO NODES CLOSER THAN THIS. The floor is set by the LABEL, not the disc: a name is printed
// under every node at 30 world units, so two discs 106 apart had their names written across each
// other — measured in a render of the live registry before this number was raised.
export const MIN_SEP = 200;
// The ego ring is an ELLIPSE, flattened vertically, because a canvas is wide and a circle's height
// is what decides how far the whole picture has to shrink to fit.
export const EGO_RING = [0, 560, 920];
export const EGO_SQUASH = 0.42;
// The scope's own name, written behind its cluster. Both numbers are shared with the component:
// it draws the text, this file reserves the room — one definition, or the fit crops the name.
export const SCOPE_NAME_SIZE = 110;
export const SCOPE_NAME_OFFSET = 120;

/**
 * Scope anchors, laid out along the LADDER — system left, projects next, agents last.
 *
 * SPACED BY SIZE, not evenly. A fixed gap put a 26-concept project and an 8-concept agent scope the
 * same distance apart, which read as one crowded blob beside one empty field; each scope now books
 * room proportional to how many concepts it holds, and the gap between two clusters is the same
 * everywhere.
 */
export const scopeReach = (count) => 140 + 115 * Math.sqrt(Math.max(3, count || 3));

export function anchors(scopes) {
  const reach = scopes.map((s) => scopeReach(s.concepts));
  const xs = [];
  let x = 0;
  reach.forEach((r, i) => {
    if (i) x += reach[i - 1] + r + SCOPE_GAP;
    xs.push(x);
  });
  const mid = xs.length ? (xs[0] + xs[xs.length - 1]) / 2 : 0;
  const out = new Map();
  scopes.forEach((s, i) => {
    // A gentle vertical stagger as well as the horizontal march: three clusters on one baseline
    // put every cross-scope edge through the middle of the neighbouring cluster.
    out.set(s.name, { x: xs[i] - mid, y: (i % 2 === 0 ? -1 : 1) * 70 });
  });
  return out;
}

/**
 * THE CONSTELLATION — all 52, clustered by scope, relaxed by force.
 *
 * The isolated nodes are the decision worth reading. Nine of the eighteen system concepts have no
 * OUTBOUND edge and six nodes in the live registry have no edge in either direction, so a plain
 * force layout would fling them wherever the repulsion ran out and they would read as noise — a
 * half-connected graph is what this layout actually meets. Instead they are taken
 * OUT of the simulation and seated on their scope's RIM: a ring just outside the connected cluster,
 * in id order, hollow in the drawing. Unconnected is then a position with a meaning — "registered,
 * nothing pointing at it yet" — and he can see at a glance how much of each scope is still rim.
 */
export function constellation(graph) {
  const anchor = anchors(graph.scopes);
  const fallback = { x: 0, y: 0 };
  const at = (scope) => anchor.get(scope) || fallback;

  const connected = graph.nodes.filter((n) => n.degree > 0);
  const isolated = graph.nodes.filter((n) => n.degree === 0);

  // ── seeds ──────────────────────────────────────────────────────────────────────────────────
  const pos = new Map();
  const perScope = new Map();
  connected.forEach((n) => {
    const i = perScope.get(n.scope) || 0;
    perScope.set(n.scope, i + 1);
    const a = at(n.scope);
    const r = 40 + 44 * Math.sqrt(i + 1);
    pos.set(n.key, { x: a.x + r * Math.cos(i * GOLDEN), y: a.y + r * Math.sin(i * GOLDEN) });
  });

  // ── relaxation ─────────────────────────────────────────────────────────────────────────────
  // Three forces and no more: repulsion so nodes do not sit on each other, springs so an edge is
  // short, and scope gravity so a cluster stays a cluster. Cross-scope edges pull two clusters
  // toward each other and the gravity resists — which is exactly the tension that should decide
  // where a sibling-hop edge sits.
  const keys = connected.map((n) => n.key);
  const scopeOf = new Map(graph.nodes.map((n) => [n.key, n.scope]));
  const edges = graph.edges.filter((e) => pos.has(e.source) && pos.has(e.target) && e.source !== e.target);
  const REPEL = 33000;
  const SPRING = 180;
  const STIFF = 0.08;
  // GRAVITY HAS TO BEAT THE CROSS-SCOPE SPRINGS, and at 0.012 it did not: in a render of the live
  // registry the three agent-scope concepts with edges had been dragged bodily into the middle of
  // the project cluster, leaving their own scope as a ring of rim nodes around nothing. A scope is
  // a place on this map; an edge out of it bends the cluster, it does not move it.
  const GRAVITY = 0.05;
  // The same fact from the edge's side: a cross-scope edge pulls at a third strength. It still
  // turns both clusters to face each other, which is the honest rendering of a sibling hop.
  const CROSS = 0.3;

  for (let step = 0; step < 420; step += 1) {
    const cool = 1 - step / 420;
    const fx = new Map(keys.map((k) => [k, 0]));
    const fy = new Map(keys.map((k) => [k, 0]));

    for (let i = 0; i < keys.length; i += 1) {
      const a = pos.get(keys[i]);
      for (let j = i + 1; j < keys.length; j += 1) {
        const b = pos.get(keys[j]);
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 1) {
          // Two nodes exactly on top of each other have no direction to push apart along; the
          // golden-angle seeding makes this rare, and a fixed nudge keeps it deterministic.
          dx = 1;
          dy = 0;
          d2 = 1;
        }
        const d = Math.sqrt(d2);
        const f = REPEL / d2;
        fx.set(keys[i], fx.get(keys[i]) + (dx / d) * f);
        fy.set(keys[i], fy.get(keys[i]) + (dy / d) * f);
        fx.set(keys[j], fx.get(keys[j]) - (dx / d) * f);
        fy.set(keys[j], fy.get(keys[j]) - (dy / d) * f);
      }
    }

    edges.forEach((e) => {
      const a = pos.get(e.source);
      const b = pos.get(e.target);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      // HOOKE, AND NOTHING EXTRA. This line used to carry a `* d * 0.5` on top of the displacement,
      // which made a spring grow with the SQUARE of its length — at two thousand units a single
      // cross-scope edge pulled two hundred times harder than the gravity holding its node in its
      // own scope, and the agent cluster was dragged bodily into the project's. A long edge should
      // pull harder; it should not win an argument with the map.
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = (d - SPRING) * STIFF * (scopeOf.get(e.source) === scopeOf.get(e.target) ? 1 : CROSS);
      fx.set(e.source, fx.get(e.source) + (dx / d) * f);
      fy.set(e.source, fy.get(e.source) + (dy / d) * f);
      fx.set(e.target, fx.get(e.target) - (dx / d) * f);
      fy.set(e.target, fy.get(e.target) - (dy / d) * f);
    });

    connected.forEach((n) => {
      const p = pos.get(n.key);
      const a = at(n.scope);
      fx.set(n.key, fx.get(n.key) + (a.x - p.x) * GRAVITY);
      fy.set(n.key, fy.get(n.key) + (a.y - p.y) * GRAVITY);
    });

    const cap = 40 * cool + 2;
    keys.forEach((k) => {
      const p = pos.get(k);
      const dx = Math.max(-cap, Math.min(cap, fx.get(k) * 0.08));
      const dy = Math.max(-cap, Math.min(cap, fy.get(k) * 0.08));
      pos.set(k, { x: p.x + dx, y: p.y + dy });
    });
  }

  // ── separation ─────────────────────────────────────────────────────────────────────────────
  // THE RELAXATION IS NOT ENOUGH ON ITS OWN. Measured on the live registry: the closest pair after
  // 420 force steps was 28 world units apart — two discs with their labels printed on top of each
  // other. The forces decide the SHAPE; this pass decides the floor, by pushing any pair inside
  // MIN_SEP apart by half the overlap each until nothing is too close. It is deterministic, it
  // barely moves anything the forces got right, and it is the reason a label can be read at all.
  for (let pass = 0; pass < 80; pass += 1) {
    let worst = 0;
    for (let i = 0; i < keys.length; i += 1) {
      for (let j = i + 1; j < keys.length; j += 1) {
        const a = pos.get(keys[i]);
        const b = pos.get(keys[j]);
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= MIN_SEP) continue;
        if (d < 0.001) {
          dx = 1;
          dy = 0;
          d = 1;
        }
        const push = (MIN_SEP - d) / 2;
        worst = Math.max(worst, push);
        pos.set(keys[i], { x: a.x - (dx / d) * push, y: a.y - (dy / d) * push });
        pos.set(keys[j], { x: b.x + (dx / d) * push, y: b.y + (dy / d) * push });
      }
    }
    if (worst < 0.5) break;
  }

  // ── the rim ────────────────────────────────────────────────────────────────────────────────
  // WHERE A CLUSTER ACTUALLY ENDED UP, which is not where its anchor is. Gravity holds a scope
  // near its anchor and cross-scope edges lean it to one side, so the rim and the scope's name are
  // hung off the CENTROID of the connected nodes and sized by their spread around it. Measured
  // off the anchor instead, the agent scope's five rim nodes were flung across a third of the
  // canvas because its three connected concepts had leaned four hundred units toward the project.
  const centre = new Map();
  const core = new Map();
  graph.scopes.forEach(({ name }) => {
    const own = connected.filter((n) => n.scope === name).map((n) => pos.get(n.key));
    const a = at(name);
    const c = own.length
      ? { x: own.reduce((s, p) => s + p.x, 0) / own.length, y: own.reduce((s, p) => s + p.y, 0) / own.length }
      : { x: a.x, y: a.y };
    centre.set(name, c);
    let r = 150;
    own.forEach((p) => {
      r = Math.max(r, Math.hypot(p.x - c.x, p.y - c.y));
    });
    core.set(name, r);
  });

  const rimOrder = new Map();
  [...isolated]
    .sort((x, y) => x.scope.localeCompare(y.scope) || x.id.localeCompare(y.id))
    .forEach((n) => {
      const seat = rimOrder.get(n.scope) || [];
      seat.push(n.key);
      rimOrder.set(n.scope, seat);
    });

  // A SHELF ALONG THE BOTTOM OF THE CLUSTER, not a full ring. The ring was the first shape and a
  // render of the live registry killed it: one unconnected system concept sat alone at the top of
  // a 500-unit circle, half a screen of nothing between it and the cluster it belongs to, and the
  // whole picture had to shrink to hold the emptiness. An arc under the cluster keeps the meaning
  // — outside the connected graph, still unmistakably in this scope — and costs no empty sky.
  const ARC_FROM = Math.PI * 0.18;
  const ARC_TO = Math.PI * 0.82;
  rimOrder.forEach((seats, scope) => {
    const a = centre.get(scope) || at(scope);
    const base = (core.get(scope) || 300) + 110;
    const perLap = Math.max(4, Math.floor(((ARC_TO - ARC_FROM) * base) / MIN_SEP));
    seats.forEach((key, i) => {
      const lap = Math.floor(i / perLap);
      const seat = i % perLap;
      const n = Math.min(perLap, seats.length - lap * perLap);
      const t = n === 1 ? 0.5 : seat / (n - 1);
      const angle = ARC_FROM + t * (ARC_TO - ARC_FROM);
      // A RIM SEAT IS A RADIUS AND AN ANGLE, and the angle is kept. The shelf is measured from the
      // cluster's widest point, so a seat can still land beside a node that happens to lie out
      // that way; it steps further out along its own spoke until it is clear. (Measured: one seat
      // landed 94 units from a neighbour, inside the floor.)
      let r = base + lap * MIN_SEP;
      for (let push = 0; push < 8; push += 1) {
        const p = { x: a.x + r * Math.cos(angle), y: a.y + r * Math.sin(angle) };
        const clash = [...pos.values()].some((q) => Math.hypot(q.x - p.x, q.y - p.y) < MIN_SEP);
        if (!clash) break;
        r += 30;
      }
      pos.set(key, { x: a.x + r * Math.cos(angle), y: a.y + r * Math.sin(angle) });
    });
  });

  // THE SCOPE NAMES ARE PART OF THE PICTURE, so the fit has to know about them. They are the
  // widest thing drawn — "agent:systemview-test" at 150 units a glyph runs well past the cluster
  // it belongs to, and a viewBox fitted to the nodes alone cropped it clean off the right edge.
  // Their corners ride into the bounds as points; nothing else about them is a node.
  // WHERE THE NAME GOES: the anchor's x, the cluster's own top. Hung off the centroid in both
  // axes, two names overlapped the moment a cluster leaned sideways — the anchors are spaced by
  // scope SIZE and never collide, so x comes from there and only the height follows the cluster.
  const nameAt = new Map();
  const frame = new Map(pos);
  graph.scopes.forEach(({ name }, i) => {
    const c = centre.get(name) || at(name);
    // Alternating heights, because two long names on one line still touch when their clusters are
    // neighbours: "project:systemlynx" and "agent:systemview-test" did exactly that.
    const p = { x: at(name).x, y: c.y - (core.get(name) || 300) - SCOPE_NAME_OFFSET - (i % 2 ? 0 : 130) };
    nameAt.set(name, p);
    const half = (SCOPE_NAME_SIZE * 0.62 * name.length) / 2;
    frame.set(`label-left|${name}`, { x: p.x - half, y: p.y - SCOPE_NAME_SIZE });
    frame.set(`label-right|${name}`, { x: p.x + half, y: p.y });
  });

  return {
    positions: pos,
    rim: new Set(isolated.map((n) => n.key)),
    // Where each cluster ACTUALLY sits — its centroid, not the anchor it was pulled toward. The
    // scope's name is written off this, so the name hangs over the cluster and not over the hole
    // the cluster leaned away from.
    centres: centre,
    // Exactly where each scope's name is drawn — computed here because the fit has to reserve the
    // room, and two places deciding that independently is how a name gets cropped.
    names: nameAt,
    // How far each cluster reaches — the scope's own name is written above it, and a fixed offset
    // would sit inside a big cluster and miles above a small one. Measured over the connected
    // nodes, because the rim hangs below and must not push the name into the sky.
    reach: core,
    bounds: boundsOf(frame),
  };
}

/**
 * THE EGO RING — one concept at the centre, its neighbourhood around it BY DIRECTION.
 *
 * The verb only ever carried direction, so the drawing spends it: what the focus is a KIND OF sits
 * above it, what it is made OF sits below, and the lateral verbs — uses, mirrors, applies-to,
 * governed-by — run out to the sides, outbound right and inbound left. Reading a ring is then
 * reading the grammar, and the second hop keeps the angle of the neighbour it came through so a
 * branch stays a branch.
 */
export function ego(graph, focusKey) {
  const hops = rings(graph, focusKey, 2);
  const pos = new Map([[focusKey, { x: 0, y: 0 }]]);
  const hop = new Map([[focusKey, 0]]);

  const touching = (key) => graph.edges.filter((e) => e.source === key || e.target === key);

  // Which sector a neighbour belongs in, from the edge that connects it to the focus.
  const sectorOf = (edge, outbound) => {
    if (edge.family === "up") return outbound ? "up" : "down";
    if (edge.family === "down") return outbound ? "down" : "up";
    return outbound ? "right" : "left";
  };
  const CENTRE = { up: -Math.PI / 2, down: Math.PI / 2, right: 0, left: Math.PI };
  const SPAN = { up: 1.5, down: 1.5, right: 1.3, left: 1.3 };

  const first = [...hops[1]];
  const grouped = { up: [], down: [], left: [], right: [] };
  first.forEach((key) => {
    const e = touching(focusKey).find((x) => x.source === key || x.target === key);
    const sector = e ? sectorOf(e, e.source === focusKey) : "right";
    grouped[sector].push(key);
  });

  const angleOf = new Map();
  Object.keys(grouped).forEach((sector) => {
    const list = grouped[sector].sort((a, b) => {
      const na = graph.byKey.get(a);
      const nb = graph.byKey.get(b);
      return String(na && na.label).localeCompare(String(nb && nb.label));
    });
    const n = list.length;
    list.forEach((key, i) => {
      // A CROWDED SECTOR OPENS AND ZIGZAGS. The live hub concept has fifteen neighbours, which is
      // not a defect to be paged away — a root IS hub-shaped — so the sector widens with the count
      // and every other seat steps out to a second lap, which doubles the room between labels.
      const span = Math.min(SPAN[sector] * 1.6, SPAN[sector] + 0.1 * Math.max(0, n - 4));
      const t = n === 1 ? 0 : i / (n - 1) - 0.5;
      const angle = CENTRE[sector] + t * span;
      const r = EGO_RING[1] * (n > 5 && i % 2 ? 1.22 : 1);
      angleOf.set(key, angle);
      pos.set(key, { x: r * Math.cos(angle), y: r * EGO_SQUASH * Math.sin(angle) });
      hop.set(key, 1);
    });
  });

  // Second hop: inherit the branch's angle, fanned so siblings do not stack.
  const second = [...hops[2]];
  const byParent = new Map();
  second.forEach((key) => {
    const e = touching(key).find((x) => hops[1].has(x.source) || hops[1].has(x.target));
    const parent = e ? (hops[1].has(e.source) ? e.source : e.target) : null;
    const seat = byParent.get(parent) || [];
    seat.push(key);
    byParent.set(parent, seat);
  });
  byParent.forEach((list, parent) => {
    const base = angleOf.has(parent) ? angleOf.get(parent) : -Math.PI / 2;
    const sorted = list.sort((a, b) => String(a).localeCompare(String(b)));
    const n = sorted.length;
    sorted.forEach((key, i) => {
      const t = n === 1 ? 0 : i / (n - 1) - 0.5;
      const angle = base + t * Math.min(0.9, 0.22 * n);
      pos.set(key, { x: EGO_RING[2] * Math.cos(angle), y: EGO_RING[2] * EGO_SQUASH * Math.sin(angle) });
      hop.set(key, 2);
    });
  });

  return { positions: pos, hop, bounds: boundsOf(pos) };
}

export function boundsOf(positions, extraTop = 0) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  positions.forEach((p) => {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  });
  if (!Number.isFinite(minX)) return { x: -400, y: -300, w: 800, h: 600 };
  const padX = 190;
  const padY = 140;
  // `extraTop` is room for the scope names, which are drawn ABOVE their clusters and are not nodes
  // — without it the ladder's own labels get cropped by the viewBox that was fitted to the nodes.
  return { x: minX - padX, y: minY - padY - extraTop, w: maxX - minX + padX * 2, h: maxY - minY + padY * 2 + extraTop };
}
