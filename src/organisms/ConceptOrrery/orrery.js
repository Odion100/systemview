// THE ORRERY'S MATHS — everything geometric about the concepts graph, with no React in it.
//
// RFC-097's browser is a GRAPH, and the shape it is drawn in is the scope ladder itself: `system`
// is the innermost ring, projects next, agents outside them — the order `conceptRegistry` already
// returns, because the ladder is the order a lookup resolves in. References flow UP the ladder, so
// a cross-scope edge on this canvas visibly travels INWARD, toward the shared level. That is the
// one thing a free-floating force layout cannot say: in a force graph the ladder is invisible, and
// the ladder is the first fact about a concept after its body.
//
// WHY THE ANGLES ARE RELAXED AND THE SPACING IS NOT. Two jobs fight in a ring layout — neighbours
// want to be near each other, and 26 labelled nodes want to be evenly spread. Running both as
// forces gives you clumps and collisions. So they are separated: a force pass decides the ORDER
// around the ring, then every node is snapped back to a perfectly even seat in that order. Repeat,
// with a decaying rate. The result is deterministic (no random seeding — the same registry draws
// the same dial every time, which is what makes it something he can learn), clump-free, and still
// groups what is connected.
//
// AND THE UNMOORED ARC IS A DECISION, NOT A LEFTOVER. Six of the fifty-two live concepts have no
// edge in or out. A layout that assumes neighbours either hides them or scatters them as noise;
// both lie. Here a scope's ring is SPLIT: a bound span carrying everything with at least one edge,
// a break, then an unmoored span carrying the rest — and the ring's own stroke goes dotted across
// that span. The circle thins exactly where nothing holds it together, so "this scope is mostly
// unconnected" is read off the geometry before a single label is.

const TAU = Math.PI * 2;

// The hole in the middle is the BLOOM'S room — a focused concept travels to the centre and opens
// there, so the inner radius is a layout constant, not a taste one.
export const GEOM = {
  hole: 224,
  gap: 118,
  minArc: 58, // arc-length per node a ring must afford before it is pushed outward
  gapAngle: 0.13, // the break between a ring's bound span and its unmoored span
  bloom: 208, // the RIM — where a focused concept's edges re-anchor. Geometry, not a panel size.
  // THE BALLOON — the readable panel, and it is deliberately BIGGER THAN THE RIM. His catch,
  // 2026-12-24, reading the element off his own window: *"The only thing wrong with the orrery
  // graph is the circle. The thing in the middle that shows the data when you click on the node.
  // So small… maybe you just have space to grow. It's currently 416 by 416 … or a balloon."*
  //
  // THE MEASUREMENT BEHIND THE FIX: a disc of radius 208 is 416×416, but text clipped by a circle
  // has to live in the INSCRIBED SQUARE — 277×277 — so 44% of the footprint was readable and the
  // rest was round corner. A balloon spends its whole box. 660×470 is 310,200 usable against
  // 76,729, which is why the change is a shape change first and a size change second.
  //
  // The rim stays 208 so every edge still reaches exactly where it reached before.
  //
  // SMALLER, AND STILL AT THE CENTRE — his instruction was one thing and one thing only: *"I can
  // see it being a little smaller."* An earlier version of this shrank it AND moved it off-centre,
  // which he rejected in the same breath as both a wrong call and an unasked-for one: *"Why would
  // you move it out of the center, even if you was gonna shrink it… Shrinking it could have been
  // the solution, that's it."* Moving it did not remove the occlusion, it relocated it — and it
  // made the shrink unmeasurable, because he could no longer tell which change had done what.
  //
  // 420×360 is 151,200 usable against the old disc's 76,729 — still twice the readable area of the
  // circle it replaced, at 40% of the balloon's footprint. The inner scrolls, because the text
  // sizes went up in the same breath and a smaller card with bigger type must not clip what it
  // holds. THE REMAINING OPTIONS ARE HIS AND HE NAMED THEM: movable, or shrinkable by hand.
  // Neither is built speculatively.
  balloon: { w: 420, h: 360 },
};

export const ADDRESS = /^concept:(?:(system|project:[A-Za-z0-9._-]+|agent:[A-Za-z0-9._-]+):)?([a-z0-9][\w-]*)$/;

export const keyOf = (scope, id) => `${scope}:${id}`;

const norm = (a) => ((a % TAU) + TAU) % TAU;

// Shortest signed way round from a to b — the only correct "difference" on a circle.
export const delta = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

export const scopeRank = (name) => (name === "system" ? 0 : String(name).startsWith("project:") ? 1 : 2);

/**
 * Turn the door's answer into a walkable graph.
 *
 * THREE KINDS OF BROKEN EDGE, AND THEY ARE DIFFERENT FACTS. `refused` is the door's own word: a
 * `to=` that is not a concept address at all — documentation dressed as an edge, which the grammar
 * refuses visibly because silence would teach it. `unresolved` is a well-formed address pointing at
 * a concept that does not exist (two live ones, both `concept:skill-authoring`). And a `uses` entry
 * is the UNTYPED reference — weaker than a relation, and until now rendered by nothing. All three
 * stay on the node and all three get drawn; none of them is quietly dropped.
 */
export function buildGraph(res) {
  const answer = res || {};
  const rows = Array.isArray(answer.concepts) ? answer.concepts : [];
  const nodes = [];
  const byKey = new Map();

  for (const row of rows) {
    const node = {
      ...row,
      key: keyOf(row.scope, row.id),
      docs: row.docs || [],
      from: row.from || [],
      uses: row.uses || [],
      aliases: row.aliases || [],
      observations: row.observations || [],
      relations: row.relations || [],
      out: [],
      in: [],
      stubs: [],
      deg: 0,
    };
    nodes.push(node);
    byKey.set(node.key, node);
  }

  const edges = [];
  const push = (from, to, rel, kind) => {
    const e = {
      key: `${from}>${to}#${rel.verb}#${edges.length}`,
      from,
      to,
      verb: rel.verb,
      relationship: rel.relationship || "",
      why: rel.why || "",
      address: rel.to,
      kind,
    };
    edges.push(e);
    byKey.get(from).out.push(e);
    byKey.get(to).in.push(e);
    return e;
  };

  for (const node of nodes) {
    for (const rel of node.relations) {
      if (rel.refused || !rel.target) {
        node.stubs.push({ ...rel, kind: "refused" });
        continue;
      }
      const target = keyOf(rel.target.scope, rel.target.id);
      if (!byKey.has(target)) {
        node.stubs.push({ ...rel, kind: "unresolved" });
        continue;
      }
      if (target === node.key) {
        node.stubs.push({ ...rel, kind: "self" });
        continue;
      }
      push(node.key, target, rel, "relation");
    }
    // `<uses ref=…>` — the authored untyped reference. Same address grammar, so it resolves the
    // same way and is drawn as the weaker edge it is.
    //
    // ITS VERB IS `uses`, WHICH IS WHAT THE AUTHOR WROTE. It used to be `ref` — the ATTRIBUTE name
    // leaking into the verb slot — so every one of these pills and labels read "ref" while the
    // document said `<uses>`, and a stanza foot is mostly `<uses>` leaves, which is why the dial
    // looked like one word repeated. His catch 2026-12-25: *"all of these say ref … why don't they
    // just say exactly what it is?"* NOTHING ABOUT THE DRAWING CHANGES: the dotted, faded stroke
    // keys on the edge's KIND (`orrery__edge--uses`), never on this word, so the untyped edge still
    // reads as the weaker thing it is.
    // THE STORE'S SHAPE IS `{ref, relationship}` — measured off the live store 2026-12-25: 4 rows
    // carried object-shaped uses, 0 carried bare strings, so the String(ref) this loop used to do
    // was written against a shape that never shipped. Every uses edge drew as a refused
    // "[object Object]" stub, and the author's sentence — the half "press an edge to read what it
    // says" exists for — was discarded even when the address would have parsed. Bare strings stay
    // accepted: a cheaper writer may reasonably send only the address.
    for (const u of node.uses) {
      const addr = String((u && typeof u === "object" ? u.ref : u) || "").trim();
      const relationship = u && typeof u === "object" ? String(u.relationship || "") : "";
      const m = ADDRESS.exec(addr);
      const target = m ? keyOf(m[1] || node.scope, m[2]) : null;
      if (!target || !byKey.has(target) || target === node.key) {
        node.stubs.push({ verb: "uses", to: addr || String(u), relationship, why: "", kind: m ? "unresolved" : "refused" });
        continue;
      }
      push(node.key, target, { verb: "uses", to: addr, relationship, why: "" }, "uses");
    }
  }

  for (const node of nodes) node.deg = node.out.length + node.in.length;

  const verbTally = new Map();
  let crossScope = 0;
  for (const e of edges) {
    verbTally.set(e.verb, (verbTally.get(e.verb) || 0) + 1);
    if (byKey.get(e.from).scope !== byKey.get(e.to).scope) crossScope += 1;
  }

  // The door already ranks scopes in ladder order; it is re-ranked here so a graph built from a
  // narrowed answer (one scope asked for) still knows where that scope sits on the ladder.
  const scopes = (answer.scopes && answer.scopes.length
    ? answer.scopes
    : [...new Set(nodes.map((n) => n.scope))].map((name) => ({
        name,
        concepts: nodes.filter((n) => n.scope === name).length,
      }))
  )
    .slice()
    .sort((a, b) => scopeRank(a.name) - scopeRank(b.name) || String(a.name).localeCompare(String(b.name)));

  return {
    reachable: answer.reachable !== false,
    total: typeof answer.total === "number" ? answer.total : nodes.length,
    returned: nodes.length,
    file: answer.file || "",
    fields: answer.fields || [],
    scopes,
    nodes,
    byKey,
    edges,
    verbs: [...verbTally.entries()]
      .map(([verb, count]) => ({ verb, count }))
      .sort((a, b) => b.count - a.count || a.verb.localeCompare(b.verb)),
    counts: {
      edges: edges.length,
      crossScope,
      stubs: nodes.reduce((n, x) => n + x.stubs.length, 0),
      refused: nodes.reduce((n, x) => n + x.stubs.filter((s) => s.kind === "refused").length, 0),
      unresolved: nodes.reduce((n, x) => n + x.stubs.filter((s) => s.kind === "unresolved").length, 0),
      unmoored: nodes.filter((n) => n.deg === 0).length,
      sinks: nodes.filter((n) => n.deg > 0 && n.out.length === 0).length,
      sources: nodes.filter((n) => n.deg > 0 && n.in.length === 0).length,
    },
  };
}

// A node's drawn radius carries its DEGREE — the hub shape the grammar says a scope's root honestly
// has ("the root's fan-out is the map a cold reader lands on") is then visible as size, before any
// label is read. Square-rooted, so a 15-edge hub is bigger than a 1-edge leaf without being eight
// times it.
export const nodeRadius = (deg) => 5.5 + Math.min(12.5, Math.sqrt(deg) * 3.6);

// A `label=` is meant to carry the human NAME, but nothing stops an author writing a sentence into
// it, and one live concept does exactly that. On the dial a sentence is not a name — it is a wall
// across its neighbours — so the seat clips it and the full text stays on the node's title and in
// its bloom. Clipping what is drawn, never what is held.
export const LABEL_MAX = 30;
export const shortLabel = (text) => {
  const s = String(text || "");
  return s.length > LABEL_MAX ? `${s.slice(0, LABEL_MAX - 1).trimEnd()}…` : s;
};

function orderBound(keys, byKey) {
  // Walk the intra-set graph so connected runs land contiguously BEFORE relaxation starts — the
  // force pass refines an ordering, it does not discover one from a shuffle.
  const inSet = new Set(keys);
  const seen = new Set();
  const seeds = keys.slice().sort((a, b) => byKey.get(b).deg - byKey.get(a).deg || a.localeCompare(b));
  const groups = [];
  for (const seed of seeds) {
    if (seen.has(seed)) continue;
    const group = [];
    const queue = [seed];
    seen.add(seed);
    while (queue.length) {
      const k = queue.shift();
      group.push(k);
      const n = byKey.get(k);
      const nbrs = [...n.out.map((e) => e.to), ...n.in.map((e) => e.from)]
        .filter((x) => inSet.has(x) && !seen.has(x))
        .sort((a, b) => byKey.get(b).deg - byKey.get(a).deg || a.localeCompare(b));
      for (const nb of nbrs) {
        if (seen.has(nb)) continue;
        seen.add(nb);
        queue.push(nb);
      }
    }
    groups.push(group);
  }
  groups.sort((a, b) => b.length - a.length);
  return groups.reduce((acc, g) => acc.concat(g), []);
}

/**
 * Seat every concept on its scope's ring.
 *
 * Returns the rings (for drawing the bands and their dotted unmoored spans) and a Map of placed
 * nodes carrying `{x, y, angle, radius, r}` — `angle` is the seat, and the dial's rotation is
 * applied at render time so spinning the orrery costs no layout.
 */
export function layout(graph, opts = {}) {
  const geom = { ...GEOM, ...(opts.geom || {}) };
  const iterations = opts.iterations === undefined ? 180 : opts.iterations;
  const placed = new Map();
  const rings = [];

  let prev = geom.hole;
  for (let i = 0; i < graph.scopes.length; i += 1) {
    const name = graph.scopes[i].name;
    const mine = graph.nodes.filter((n) => n.scope === name);
    const bound = orderBound(
      mine.filter((n) => n.deg > 0).map((n) => n.key),
      graph.byKey,
    );
    const unmoored = mine
      .filter((n) => n.deg === 0)
      .map((n) => n.key)
      .sort();
    const count = bound.length + unmoored.length;
    const radius = Math.max(prev + geom.gap, (count * geom.minArc) / TAU);
    prev = radius;

    // The break is only spent when there is something on both sides of it.
    const breaks = unmoored.length && bound.length ? 2 : 0;
    const usable = TAU - breaks * geom.gapAngle;
    const share = count ? usable / count : 0;
    const start = -Math.PI / 2;
    const boundSpan = share * bound.length;
    const unmooredStart = start + boundSpan + (breaks ? geom.gapAngle : 0);

    const ring = {
      scope: name,
      rank: scopeRank(name),
      index: i,
      radius,
      count,
      bound,
      unmoored,
      boundStart: start,
      boundEnd: start + boundSpan,
      unmooredStart,
      unmooredEnd: unmooredStart + share * unmoored.length,
      step: share,
    };
    rings.push(ring);

    bound.forEach((key, k) => {
      placed.set(key, { key, scope: name, radius, angle: ring.boundStart + (k + 0.5) * share, unmoored: false, ring: i });
    });
    unmoored.forEach((key, k) => {
      placed.set(key, {
        key,
        scope: name,
        radius,
        angle: ring.unmooredStart + (k + 0.5) * share,
        unmoored: true,
        ring: i,
      });
    });
  }

  // THE TWO-PART PASS: forces decide the order, the snap restores even spacing. Running them
  // together is what produces clumps; alternating them produces a readable dial.
  for (let it = 0; it < iterations; it += 1) {
    const rate = 0.82 * (1 - (0.72 * it) / iterations);
    // THE PULL IS TOWARD THE CIRCULAR MEAN of a node's neighbours, not the sum of its tugs. A
    // summed tug moves a node by a fraction of one seat per pass, which is a bubble sort with a
    // decaying temperature — measured on the live registry it left the median edge still reaching
    // 77 degrees round the ring after 180 passes. The mean can carry a node the whole way across in
    // one pass, so a leaf lands beside the hub it hangs off instead of creeping toward it and
    // running out of iterations.
    const sx = new Map();
    const sy = new Map();
    const add = (key, angle, w) => {
      sx.set(key, (sx.get(key) || 0) + Math.cos(angle) * w);
      sy.set(key, (sy.get(key) || 0) + Math.sin(angle) * w);
    };
    for (const e of graph.edges) {
      const a = placed.get(e.from);
      const b = placed.get(e.to);
      if (!a || !b || a.unmoored || b.unmoored) continue;
      // A cross-ring edge pulls harder: there are few of them and each one wants to read as a
      // radial spoke between the ladder's levels rather than a long diagonal.
      const w = a.ring === b.ring ? 1 : 1.8;
      add(e.from, b.angle, w);
      add(e.to, a.angle, w);
    }
    for (const [key, x] of sx) {
      const y = sy.get(key);
      if (Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9) continue;
      const p = placed.get(key);
      p.angle += delta(p.angle, Math.atan2(y, x)) * rate;
    }
    for (const ring of rings) {
      if (ring.bound.length < 2) continue;
      const span = ring.boundEnd - ring.boundStart;
      const ordered = ring.bound
        .slice()
        .sort((a, b) => norm(placed.get(a).angle - ring.boundStart) - norm(placed.get(b).angle - ring.boundStart));
      ring.bound = ordered;
      ordered.forEach((key, k) => {
        placed.get(key).angle = ring.boundStart + (k + 0.5) * (span / ordered.length);
      });
    }
  }

  for (const [key, p] of placed) {
    p.r = nodeRadius(graph.byKey.get(key).deg);
    p.x = Math.cos(p.angle) * p.radius;
    p.y = Math.sin(p.angle) * p.radius;
  }

  // The canvas has to afford the LABELS, not just the outermost ring. Measured on the live
  // registry: one agent-scope concept is labelled with a whole sentence, and at +74 its name ran
  // off the edge of the dial entirely. Names are clipped to `LABEL_MAX` as well — both halves, or
  // one long label still decides the scale of everything.
  const extent = rings.length ? rings[rings.length - 1].radius + 164 : geom.hole;
  return { rings, placed, geom, extent };
}

export const pointAt = (angle, radius, rotation = 0) => ({
  x: Math.cos(angle + rotation) * radius,
  y: Math.sin(angle + rotation) * radius,
});

/**
 * The curve an edge takes.
 *
 * Same-ring edges bow toward the centre in proportion to how far round they reach — a hop to a
 * neighbour hugs the ring, an edge to the far side dives through the middle. That is what keeps
 * eighty edges from reading as a ball of string: the short ones stay in their band and only the
 * genuinely long-range ones cross the field.
 */
export function edgePath(a, b, rotation = 0) {
  const pa = pointAt(a.angle, a.radius, rotation);
  const pb = pointAt(b.angle, b.radius, rotation);
  const d = delta(a.angle, b.angle);
  const mid = a.angle + d / 2 + rotation;
  const r2 = (n) => n.toFixed(2);
  if (a.radius === b.radius) {
    const cr = a.radius * Math.cos(Math.abs(d) / 2) * (1 - 0.34 * (Math.abs(d) / Math.PI));
    return `M${r2(pa.x)},${r2(pa.y)} Q${r2(Math.cos(mid) * cr)},${r2(Math.sin(mid) * cr)} ${r2(pb.x)},${r2(pb.y)}`;
  }
  const mr = ((a.radius + b.radius) / 2) * (1 - 0.06 * (Math.abs(d) / Math.PI));
  return `M${r2(pa.x)},${r2(pa.y)} Q${r2(Math.cos(mid) * mr)},${r2(Math.sin(mid) * mr)} ${r2(pb.x)},${r2(pb.y)}`;
}

// A focused concept has LEFT its seat for the centre, so its edges are re-anchored to the bloom's
// rim and travel out to their neighbours from there. The node moved; its edges came with it.
export function spokePath(target, rotation = 0, bloom = GEOM.bloom) {
  const from = pointAt(target.angle, bloom, rotation);
  const to = pointAt(target.angle, target.radius, rotation);
  return `M${from.x.toFixed(2)},${from.y.toFixed(2)} L${to.x.toFixed(2)},${to.y.toFixed(2)}`;
}

export function arcPath(radius, from, to, rotation = 0) {
  const a = pointAt(from, radius, rotation);
  const b = pointAt(to, radius, rotation);
  const sweep = to - from;
  const large = Math.abs(sweep) > Math.PI ? 1 : 0;
  const r2 = (n) => n.toFixed(2);
  // A full turn cannot be drawn as one arc — the endpoints coincide — so it is drawn as two.
  if (Math.abs(sweep) >= TAU - 1e-6) {
    const h = pointAt(from + Math.PI, radius, rotation);
    return `M${r2(a.x)},${r2(a.y)} A${radius},${radius} 0 1 1 ${r2(h.x)},${r2(h.y)} A${radius},${radius} 0 1 1 ${r2(a.x)},${r2(a.y)}`;
  }
  return `M${r2(a.x)},${r2(a.y)} A${radius},${radius} 0 ${large} ${sweep < 0 ? 0 : 1} ${r2(b.x)},${r2(b.y)}`;
}

/** Everything one hop from a concept, with the edge that got you there. */
export function neighbourhood(graph, key) {
  const node = graph.byKey.get(key);
  if (!node) return { out: [], in: [], keys: new Set() };
  const keys = new Set([key]);
  const out = node.out.map((e) => {
    keys.add(e.to);
    return { edge: e, other: graph.byKey.get(e.to), dir: "out" };
  });
  const incoming = node.in.map((e) => {
    keys.add(e.from);
    return { edge: e, other: graph.byKey.get(e.from), dir: "in" };
  });
  return { out, in: incoming, keys };
}

/** Which concepts a typed query reaches — id, label, aliases and body, so one door answers to several names. */
export function matches(graph, query) {
  const q = String(query || "")
    .trim()
    .toLowerCase();
  if (!q) return null;
  const hit = new Set();
  for (const n of graph.nodes) {
    const hay = [n.id, n.label, n.scope, n.home, ...(n.aliases || [])].join(" ").toLowerCase();
    if (hay.includes(q) || String(n.body || "").toLowerCase().includes(q)) hit.add(n.key);
  }
  return hit;
}
