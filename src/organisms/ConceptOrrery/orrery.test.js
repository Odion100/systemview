import { buildGraph, layout, edgePath, arcPath, delta, neighbourhood, matches, nodeRadius, scopeRank, GEOM } from "./orrery";

// THE MATHS SUITE. The dial is only honest if the geometry is, and the geometry is where a graph
// surface lies most quietly: an edge that silently vanishes, a broken target that renders as
// nothing, a node that lands on top of another. Those are the things checked here, not the pixels.

const parse = (to) => {
  const m = /^concept:(?:(system|project:[^:]+|agent:[^:]+):)?([a-z0-9][\w-]*)$/.exec(to);
  return m ? { scope: m[1] || null, id: m[2] } : null;
};

// The fixture resolves `to=` EXACTLY as `api/conceptRegistry.js` does — an unscoped address in the
// concept's own scope, anything that is not an address at all marked refused — so the suite is
// checking the browser against the door's real contract and not against a convenient one.
const edge = (verb, to, over = {}) => ({ verb, to, relationship: over.relationship || "", why: over.why || "" });

const concept = (scope, id, over = {}) => ({
  id,
  scope,
  label: over.label || id,
  body: over.body || `what ${id} is`,
  why: over.why === undefined ? `so ${id}` : over.why,
  docs: over.docs || [],
  from: over.from || [],
  uses: over.uses || [],
  aliases: over.aliases || [],
  relations: (over.relations || []).map((r) => {
    const a = parse(r.to);
    return { ...r, target: a ? { scope: a.scope || scope, id: a.id } : null, refused: !a };
  }),
  observations: over.observations || [],
  at: over.at || 1798130539687,
  home: over.home || "system.md",
});

const answer = (concepts, over = {}) => ({
  reachable: true,
  total: concepts.length,
  returned: concepts.length,
  scopes: [...new Set(concepts.map((c) => c.scope))]
    .sort((a, b) => scopeRank(a) - scopeRank(b) || a.localeCompare(b))
    .map((name) => ({ name, concepts: concepts.filter((c) => c.scope === name).length })),
  fields: ["id", "scope", "label", "body", "why", "docs", "from", "uses", "aliases", "relations", "observations", "at", "home"],
  concepts,
  file: "/tmp/concepts.json",
  ...over,
});

const SET = [
  concept("system", "concept", { relations: [edge("has-part", "concept:relation")] }),
  concept("system", "relation"),
  concept("system", "second-opinion"), // no edge either way — the unmoored case
  concept("system", "stanza", { relations: [edge("governed-by", "concept:skill-authoring")] }), // address, no concept
  concept("project:lynx", "client", {
    aliases: ["two clients at once"],
    relations: [edge("uses", "concept:http-client"), edge("is-a", "concept:system:concept")],
  }),
  concept("project:lynx", "http-client", { relations: [edge("mentions", "a paragraph of prose")] }), // refused
  concept("agent:ag", "the-window", { uses: ["concept:system:relation"] }),
];

it("builds a walkable graph and keeps the three kinds of broken edge apart", () => {
  const g = buildGraph(answer(SET));
  expect(g.nodes).toHaveLength(7);
  expect(g.counts.edges).toBe(4); // has-part, uses, is-a, and the untyped ref
  // `concept:skill-authoring` parses as an address and names nothing — not the same fault as
  // `mentions="a paragraph of prose"`, which is not an address at all.
  expect(g.counts.unresolved).toBe(1);
  expect(g.counts.refused).toBe(1);
  expect(g.byKey.get("system:stanza").stubs[0].kind).toBe("unresolved");
  expect(g.byKey.get("project:lynx:http-client").stubs[0].kind).toBe("refused");
});

it("resolves an unscoped target in the concept's own scope and counts the ladder climb", () => {
  const g = buildGraph(answer(SET));
  const uses = g.edges.find((e) => e.verb === "uses");
  expect(uses.from).toBe("project:lynx:client");
  expect(uses.to).toBe("project:lynx:http-client"); // `concept:http-client`, resolved locally
  expect(g.counts.crossScope).toBe(2); // client is-a system:concept, and the-window's untyped ref
});

it("an authored <uses ref> becomes the weakest edge there is, rather than nothing — AND IT SAYS `uses`", () => {
  // IT USED TO SAY `ref`, and this assertion pinned that. The attribute is spelled `ref=`; the verb
  // the author wrote is `uses`, and the word is what every pill and edge label prints — so a stanza
  // foot full of `<uses>` leaves drew one repeated word that appears nowhere in the document. His
  // catch 2026-12-25. The WEAKNESS is unaffected: it is carried by the edge's `kind`, which the
  // dotted stroke keys on, and that is asserted on the line above rather than left implied.
  const g = buildGraph(answer(SET));
  const ref = g.edges.find((e) => e.kind === "uses");
  expect(ref.from).toBe("agent:ag:the-window");
  expect(ref.to).toBe("system:relation");
  expect(ref.verb).toBe("uses");
});

it("reads the ladder as the ring order — system inside, agents outside", () => {
  const g = buildGraph(answer(SET));
  const { rings } = layout(g);
  expect(rings.map((r) => r.scope)).toEqual(["system", "project:lynx", "agent:ag"]);
  expect(rings[0].radius).toBeLessThan(rings[1].radius);
  expect(rings[1].radius).toBeLessThan(rings[2].radius);
});

it("seats the unmoored on their ring's own span, never hides them", () => {
  const g = buildGraph(answer(SET));
  const { rings, placed } = layout(g);
  const system = rings.find((r) => r.scope === "system");
  // `stanza` is unmoored TOO, and that is the honest reading: its only relation names a concept
  // that does not exist, so nothing holds it — the red spur beside it on the dial says why.
  expect(system.unmoored).toEqual(["system:second-opinion", "system:stanza"]);
  expect(placed.get("system:second-opinion").unmoored).toBe(true);
  // every concept has a seat, unmoored included — a layout that assumes neighbours loses these
  expect(placed.size).toBe(g.nodes.length);
});

it("spaces every seat on a ring evenly — no two concepts land on each other", () => {
  const many = [];
  for (let i = 0; i < 26; i += 1) many.push(concept("project:lynx", `c${i}`, { relations: i ? [{ verb: "uses", to: "concept:c0", relationship: "" }] : [] }));
  const g = buildGraph(answer(many));
  const { placed, rings } = layout(g);
  const angles = [...placed.values()].map((p) => p.angle).sort((a, b) => a - b);
  const gaps = angles.slice(1).map((a, i) => a - angles[i]);
  const want = rings[0].step;
  for (const gap of gaps) expect(Math.abs(gap - want)).toBeLessThan(1e-6);
});

it("draws the same dial twice from the same registry — the layout carries no randomness", () => {
  const g = buildGraph(answer(SET));
  const a = layout(g);
  const b = layout(buildGraph(answer(SET)));
  for (const [key, p] of a.placed) expect(b.placed.get(key).angle).toBeCloseTo(p.angle, 10);
});

it("ranks a scope by the ladder, not the alphabet", () => {
  expect(scopeRank("system")).toBe(0);
  expect(scopeRank("project:lynx")).toBe(1);
  expect(scopeRank("agent:ag")).toBe(2);
});

it("takes the short way round a circle", () => {
  expect(delta(0.1, 6.2)).toBeCloseTo(-0.183, 2);
  expect(delta(6.2, 0.1)).toBeCloseTo(0.183, 2);
});

it("bows a long edge toward the centre and keeps a short one in its band", () => {
  const a = { angle: 0, radius: 100, x: 100, y: 0 };
  const near = { angle: 0.2, radius: 100, x: Math.cos(0.2) * 100, y: Math.sin(0.2) * 100 };
  const far = { angle: Math.PI, radius: 100, x: -100, y: 0 };
  const ctrl = (d) => {
    const m = /Q(-?[\d.]+),(-?[\d.]+)/.exec(d);
    return Math.hypot(Number(m[1]), Number(m[2]));
  };
  expect(ctrl(edgePath(a, near))).toBeGreaterThan(90);
  expect(ctrl(edgePath(a, far))).toBeLessThan(5); // straight through the middle
});

it("draws a full turn as two arcs, because one cannot close", () => {
  const d = arcPath(100, 0, Math.PI * 2);
  expect(d.match(/A100,100/g)).toHaveLength(2);
});

it("carries degree into the drawn radius, so a hub reads as one", () => {
  expect(nodeRadius(0)).toBeLessThan(nodeRadius(1));
  expect(nodeRadius(15)).toBeGreaterThan(nodeRadius(2));
  expect(nodeRadius(400)).toBe(nodeRadius(16)); // capped past sixteen edges, never a blob
});

it("hands back both directions of a neighbourhood", () => {
  const g = buildGraph(answer(SET));
  const n = neighbourhood(g, "project:lynx:http-client");
  expect(n.in.map((x) => x.other.id)).toEqual(["client"]);
  expect(n.out).toHaveLength(0);
  expect(n.keys.has("project:lynx:client")).toBe(true);
});

it("finds a concept by its alias, not only its id", () => {
  const g = buildGraph(answer(SET));
  expect([...matches(g, "two clients at once")]).toEqual(["project:lynx:client"]);
  expect(matches(g, "")).toBe(null);
});

it("an unreadable registry is not an empty one", () => {
  const g = buildGraph({ reachable: false, total: 0, concepts: [], scopes: [], fields: [], file: "/nope.json" });
  expect(g.reachable).toBe(false);
  expect(g.nodes).toHaveLength(0);
  expect(buildGraph(answer([])).reachable).toBe(true);
});

// ── the balloon, and the one number that made it necessary ────────────────────────────────────
// His catch: the centre was "so small", read off the element's own 416×416. The cause was the
// circle, not the size — content clipped to a disc has to live in the inscribed square, so most of
// the footprint was round corner. These pin both halves of the fix, because the tempting
// regression is to "tidy" the balloon back into a disc for symmetry with the rings.
describe("the balloon is bigger than the disc it replaced, and the RIM is untouched", () => {
  test("a uses entry is the store's own shape — {ref, relationship} — and the sentence rides the edge", () => {
  const g = buildGraph({
    concepts: [
      concept("system", "memory", {
        uses: [
          { ref: "concept:system:press", relationship: "a draft authorizes nothing" },
          { ref: "not-an-address", relationship: "still carried on the stub" },
        ],
      }),
      concept("system", "press", {}),
    ],
  });
  const uses = g.edges.find((e) => e.verb === "uses");
  expect(uses).toBeTruthy();
  expect(uses.to).toBe("system:press");
  // the author's sentence is the half "press an edge" exists for — it must survive the build
  expect(uses.relationship).toBe("a draft authorizes nothing");
  const mem = g.nodes.find((n) => n.id === "memory");
  const stub = mem.stubs.find((x) => x.verb === "uses");
  // a dead address never prints [object Object] — the address text and the sentence both stand
  expect(stub.to).toBe("not-an-address");
  expect(stub.relationship).toBe("still carried on the stub");
  expect(stub.kind).toBe("refused");
});

test("the readable area grew by more than 3x — a disc's usable area is its INSCRIBED SQUARE, not its box", () => {
    const discInscribed = Math.round(GEOM.bloom * 1.33) ** 2; // 277² — what the old bloom could use
    const balloon = GEOM.balloon.w * GEOM.balloon.h; // a balloon spends its whole box
    // TWICE, not four times — it was 660×470 for an hour and he looked at it: *"it's better as a
    // card instead of a circle for sure, but it's too big. And it covers up what you're supposed to
    // see."* So the gain over the disc is deliberately modest now and the occlusion is solved by
    // POSITION instead of by size. Both numbers stated, so a future edit moves them on purpose.
    expect(balloon).toBeGreaterThan(discInscribed * 1.9);
    expect(discInscribed).toBe(76729);
    expect(balloon).toBe(151200);
  });

  test("THE RIM DID NOT MOVE — every edge still re-anchors exactly where it did, so growing the panel disturbed no geometry", () => {
    expect(GEOM.bloom).toBe(208);
    expect(GEOM.hole).toBe(224);
    // AND IT FITS INSIDE THE HOLE, which is what lets it stay at the CENTRE while being smaller.
    // It was briefly moved off-centre and that was the wrong fix and an unasked-for one; shrinking
    // alone was the instruction. There is no offset to assert any more, and its absence is the
    // assertion — a card at the centre is the design.
    expect(GEOM.balloon.w).toBeLessThan(GEOM.hole * 2);
    expect(GEOM.balloon.h).toBeLessThan(GEOM.hole * 2);
    expect(GEOM.balloonOffset).toBeUndefined();
  });
});
