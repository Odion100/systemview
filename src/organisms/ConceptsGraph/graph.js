// THE GRAPH MODEL — the door's payload turned into nodes and edges, and nothing else.
//
// Kept pure and separate from the view for one reason: the hard facts about this graph are facts
// about the DATA, not about the drawing. Eighteen of fifty-two concepts have no edge at all, two
// relation targets name a concept that is not registered, and a `to=` that is not a concept address
// is refused by the grammar — a renderer that meets each of those in the middle of a layout pass
// hides them by accident. Here they are named, counted and testable before a pixel is drawn.
//
// THE DOOR ALREADY RESOLVED THE ADDRESSES. Every relation arrives with `target:{scope,id}` and
// `refused`, so this file does NOT re-parse `to=` — re-deriving a resolution the door performed is
// how two halves of one surface end up disagreeing about where an edge lands. The one thing it
// does parse is `uses`, the untyped reference, which the door passes through as written.

// `uses` entries are authored as bare addresses (or as `{ref}` objects). This is the ONLY parser
// here, and it is the grammar's one address shape: `concept:<id>` or `concept:<scope>:<id>`.
const ADDRESS = /^concept:(?:(system|project:[A-Za-z0-9._-]+|agent:[A-Za-z0-9._-]+):)?([a-z0-9][\w-]*)$/;

export const keyOf = (scope, id) => `${scope}|${id}`;

// VERB FAMILIES — direction, which is the only thing `verb=` carries. The families are what the
// layout reads (up goes above the focus, down below, lateral to the sides) and what the legend
// groups by, so the mapping lives with the model instead of in two stylesheets.
export const familyOf = (verb) => {
  const v = String(verb || "").toLowerCase();
  if (v === "is-a" || v === "kind-of") return "up";
  if (v === "has-part") return "down";
  return "lateral";
};

const text = (v) => (v === null || v === undefined ? "" : String(v));
const arr = (v) => (Array.isArray(v) ? v : v === null || v === undefined || v === "" ? [] : [v]);

/**
 * Build the drawable graph from `Agent.concepts()`'s answer.
 *
 * Nodes come in three kinds and the surface draws all three:
 *  - `concept` — a registered row
 *  - `ghost`   — a relation target that is a well-formed address naming nothing registered. Two are
 *                live right now (`concept:skill-authoring`, from two different concepts). They are
 *                NOT refused: the address is legal, the concept is simply absent, and a graph that
 *                dropped the edge would make a `governed-by` pointer look like it was never written.
 *  - `refused` — a `to=` that is not a concept address at all. The grammar refuses these visibly
 *                and so does this: the raw string becomes a node of its own, so the edge still has
 *                somewhere to land and the reader sees exactly what was written.
 */
export function buildGraph(payload) {
  const rows = Array.isArray(payload && payload.concepts) ? payload.concepts : [];
  const nodes = new Map();
  const edges = [];

  for (const row of rows) {
    const key = keyOf(row.scope, row.id);
    nodes.set(key, {
      key,
      id: row.id,
      scope: text(row.scope),
      label: text(row.label) || text(row.id),
      aliases: arr(row.aliases),
      kind: "concept",
      concept: row,
      out: [],
      in: [],
    });
  }

  const stub = (key, scope, id, kind) => {
    if (nodes.has(key)) return;
    nodes.set(key, { key, id, scope, label: id, aliases: [], kind, concept: null, out: [], in: [] });
  };

  const push = (e) => {
    edges.push(e);
    const s = nodes.get(e.source);
    const t = nodes.get(e.target);
    if (s) s.out.push(e.key);
    if (t) t.in.push(e.key);
  };

  rows.forEach((row) => {
    const source = keyOf(row.scope, row.id);

    arr(row.relations).forEach((r, i) => {
      const verb = text(r && r.verb);
      if (!r || r.refused || !r.target) {
        // The raw `to=` is this node's whole identity — there is nothing else true about it.
        const target = `refused|${source}|${i}`;
        stub(target, row.scope, text(r && r.to) || "(empty)", "refused");
        push({
          key: `${source}#${i}`,
          source,
          target,
          verb,
          family: "refused",
          relationship: text(r && r.relationship),
          why: text(r && r.why),
          refused: true,
          dangling: false,
        });
        return;
      }
      const target = keyOf(r.target.scope, r.target.id);
      const dangling = !nodes.has(target);
      if (dangling) stub(target, r.target.scope, r.target.id, "ghost");
      push({
        key: `${source}#${i}`,
        source,
        target,
        verb,
        family: familyOf(verb),
        relationship: text(r.relationship),
        why: text(r.why),
        refused: false,
        dangling,
      });
    });

    // THE UNTYPED REFERENCE — weaker than a relation, stronger than a bare mention. None are
    // authored today; drawn dashed when they are, rather than letting the first one be invisible.
    arr(row.uses).forEach((u, i) => {
      const raw = text(u && typeof u === "object" ? u.ref || u.to : u).trim();
      const m = ADDRESS.exec(raw);
      const target = m ? keyOf(m[1] || row.scope, m[2]) : `refused|uses|${source}|${i}`;
      stub(target, m ? m[1] || row.scope : row.scope, m ? m[2] : raw || "(empty)", m ? "ghost" : "refused");
      push({
        key: `${source}~uses~${i}`,
        source,
        target,
        verb: "uses",
        family: m ? "untyped" : "refused",
        relationship: text(u && typeof u === "object" ? u.relationship : ""),
        why: "",
        refused: !m,
        dangling: !!m,
      });
    });
  });

  const list = [...nodes.values()].map((n) => ({ ...n, degree: n.out.length + n.in.length }));

  // SCOPES RIDE THE ANSWER IN LADDER ORDER — system, then projects, then agents. The door sorted
  // them; the legend, the filters and the layout's anchors all read that one order, so the drawing
  // reads the way a lookup resolves. A scope that appears only as a ghost's home still gets a seat,
  // or an edge would point into a scope the legend denies exists.
  const declared = Array.isArray(payload && payload.scopes) ? payload.scopes : [];
  const seen = new Set(declared.map((s) => s.name));
  const rank = (x) => (x === "system" ? 0 : x.startsWith("project:") ? 1 : 2);
  const extra = [...new Set(list.map((n) => n.scope).filter((s) => s && !seen.has(s)))]
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .map((name) => ({ name, concepts: 0 }));
  const scopes = [...declared, ...extra];

  const verbs = new Map();
  edges.forEach((e) => verbs.set(e.verb, (verbs.get(e.verb) || 0) + 1));

  return {
    reachable: !!(payload && payload.reachable),
    total: Number((payload && payload.total) || 0),
    fields: arr(payload && payload.fields),
    file: text(payload && payload.file),
    scopes,
    nodes: list,
    byKey: new Map(list.map((n) => [n.key, n])),
    edges,
    verbs: [...verbs.entries()]
      .map(([verb, count]) => ({ verb, count, family: familyOf(verb) }))
      .sort((a, b) => b.count - a.count || a.verb.localeCompare(b.verb)),
    // The counts a header can state without anyone re-walking the graph to get them.
    counts: {
      concepts: list.filter((n) => n.kind === "concept").length,
      edges: edges.length,
      isolated: list.filter((n) => n.kind === "concept" && n.out.length + n.in.length === 0).length,
      ghosts: list.filter((n) => n.kind === "ghost").length,
      refused: edges.filter((e) => e.refused).length,
    },
  };
}

/** Neighbours of a node as hop rings — what the egocentric layout and the walk both read. */
export function rings(graph, focusKey, depth = 2) {
  const out = [new Set([focusKey])];
  const seen = new Set([focusKey]);
  for (let d = 1; d <= depth; d += 1) {
    const next = new Set();
    for (const e of graph.edges) {
      const other = out[d - 1].has(e.source) ? e.target : out[d - 1].has(e.target) ? e.source : null;
      if (other && !seen.has(other)) {
        next.add(other);
        seen.add(other);
      }
    }
    out.push(next);
  }
  return out;
}

/** Every edge touching a node, each read as the grammar's sentence: subject — verb — object. */
export function sentences(graph, key) {
  const name = (k) => {
    const n = graph.byKey.get(k);
    return n ? n.label : k;
  };
  return graph.edges
    .filter((e) => e.source === key || e.target === key)
    .map((e) => ({
      ...e,
      outbound: e.source === key,
      other: e.source === key ? e.target : e.source,
      otherLabel: e.source === key ? name(e.target) : name(e.source),
      sentence: `${name(e.source)} — ${e.verb || "?"} — ${name(e.target)}`,
    }));
}

/** Does a node match what he typed — id, label, scope or any alias. */
export function matches(node, q) {
  const s = String(q || "").trim().toLowerCase();
  if (!s) return true;
  return (
    node.id.toLowerCase().includes(s) ||
    node.label.toLowerCase().includes(s) ||
    node.scope.toLowerCase().includes(s) ||
    node.aliases.some((a) => String(a).toLowerCase().includes(s))
  );
}
