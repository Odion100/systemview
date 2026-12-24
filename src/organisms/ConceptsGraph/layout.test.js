import { buildGraph, keyOf } from "./graph";
import { anchors, constellation, ego, EGO_RING, EGO_SQUASH, MIN_SEP } from "./layout";

// The ring is an ellipse (flattened vertically so a wide canvas is used), so "on ring n" is read
// off the ellipse rather than off a plain distance.
const onRing = (p, n) => Math.hypot(p.x / EGO_RING[n], p.y / (EGO_RING[n] * EGO_SQUASH));

// WHAT THE LAYOUT OWES, as opposed to how pretty it is.
//
// A force layout is easy to break in ways nobody notices for weeks: a seed that moves, a cluster
// that collapses onto its neighbour, an isolated node flung where no one looks. These assert the
// three things the drawing is actually claiming — determinism, scope clustering, and a seat on the
// rim for every unconnected concept — plus the ego ring's one real rule, that direction decides
// which side of the focus a neighbour lands on.

const concept = (scope, id, relations = []) => ({
  id,
  scope,
  label: id,
  body: "",
  why: "",
  docs: [],
  from: [],
  uses: [],
  aliases: [],
  observations: [],
  at: 0,
  home: "",
  relations,
});
const rel = (verb, scope, id) => ({ verb, to: `concept:${id}`, relationship: "", why: "", target: { scope, id }, refused: false });

const fixture = () =>
  buildGraph({
    reachable: true,
    scopes: [
      { name: "system", concepts: 5 },
      { name: "project:systemlynx", concepts: 3 },
      { name: "agent:tester", concepts: 2 },
    ],
    concepts: [
      concept("system", "rfc", [rel("is-a", "system", "registered-document"), rel("has-part", "system", "claim")]),
      concept("system", "registered-document", []),
      concept("system", "claim", [rel("proved-by", "system", "spec")]),
      concept("system", "spec", []),
      concept("system", "alone-one", []),
      concept("project:systemlynx", "client", [rel("uses", "project:systemlynx", "http-client")]),
      concept("project:systemlynx", "http-client", []),
      concept("project:systemlynx", "alone-two", []),
      concept("agent:tester", "the-window", [rel("applies-to", "system", "rfc")]),
      concept("agent:tester", "alone-three", []),
    ],
  });

describe("anchors", () => {
  it("marches the scopes along the ladder, system first", () => {
    const g = fixture();
    const a = anchors(g.scopes);
    expect(a.get("system").x).toBeLessThan(a.get("project:systemlynx").x);
    expect(a.get("project:systemlynx").x).toBeLessThan(a.get("agent:tester").x);
  });
});

describe("constellation", () => {
  it("is deterministic — the same graph lands in the same place every time", () => {
    const a = constellation(fixture());
    const b = constellation(fixture());
    [...a.positions.keys()].forEach((k) => {
      expect(b.positions.get(k).x).toBeCloseTo(a.positions.get(k).x, 6);
      expect(b.positions.get(k).y).toBeCloseTo(a.positions.get(k).y, 6);
    });
  });

  it("places every node, connected or not", () => {
    const g = fixture();
    const { positions } = constellation(g);
    expect(positions.size).toBe(g.nodes.length);
    g.nodes.forEach((n) => {
      const p = positions.get(n.key);
      expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
    });
  });

  it("keeps a scope together — a concept sits nearer its own anchor than the next scope's", () => {
    const g = fixture();
    const { positions } = constellation(g);
    const a = anchors(g.scopes);
    const p = positions.get(keyOf("project:systemlynx", "client"));
    const own = Math.hypot(p.x - a.get("project:systemlynx").x, p.y - a.get("project:systemlynx").y);
    const other = Math.hypot(p.x - a.get("system").x, p.y - a.get("system").y);
    expect(own).toBeLessThan(other);
  });

  it("seats the unconnected on their scope's rim, outside its connected nodes", () => {
    const g = fixture();
    const { positions, rim } = constellation(g);
    const a = anchors(g.scopes);
    expect(rim.has(keyOf("system", "alone-one"))).toBe(true);
    expect(rim.has(keyOf("project:systemlynx", "alone-two"))).toBe(true);
    expect(rim.has(keyOf("agent:tester", "alone-three"))).toBe(true);
    expect(rim.has(keyOf("system", "rfc"))).toBe(false);

    const centre = a.get("system");
    const rimAt = positions.get(keyOf("system", "alone-one"));
    const rimR = Math.hypot(rimAt.x - centre.x, rimAt.y - centre.y);
    g.nodes
      .filter((n) => n.scope === "system" && n.degree > 0)
      .forEach((n) => {
        const p = positions.get(n.key);
        expect(Math.hypot(p.x - centre.x, p.y - centre.y)).toBeLessThan(rimR);
      });
  });

  // THE FLOOR, NOT THE SHAPE. Measured on the live registry before the separation pass existed:
  // the closest pair sat 28 world units apart with discs of 40 and their labels on top of each
  // other. The forces decide the arrangement; this is the promise that it can be read.
  it("never puts two nodes closer than the separation floor", () => {
    const g = fixture();
    const { positions } = constellation(g);
    const all = [...positions.values()];
    for (let i = 0; i < all.length; i += 1) {
      for (let j = i + 1; j < all.length; j += 1) {
        expect(Math.hypot(all[i].x - all[j].x, all[i].y - all[j].y)).toBeGreaterThan(MIN_SEP * 0.9);
      }
    }
  });
});

describe("ego", () => {
  const g = fixture();
  const { positions, hop } = ego(g, keyOf("system", "rfc"));

  it("puts the focus at the centre and its neighbours one ring out", () => {
    expect(positions.get(keyOf("system", "rfc"))).toEqual({ x: 0, y: 0 });
    const kind = positions.get(keyOf("system", "registered-document"));
    expect(onRing(kind, 1)).toBeCloseTo(1, 5);
    expect(hop.get(keyOf("system", "registered-document"))).toBe(1);
  });

  it("spends the verb's direction on the drawing — kinds above, parts below", () => {
    // `rfc is-a registered-document` — up. `rfc has-part claim` — down. Screen y grows downward.
    expect(positions.get(keyOf("system", "registered-document")).y).toBeLessThan(0);
    expect(positions.get(keyOf("system", "claim")).y).toBeGreaterThan(0);
  });

  it("puts a lateral neighbour to the side, inbound and outbound on opposite sides", () => {
    // `the-window applies-to rfc` is INBOUND and lateral, so it sits left of the focus.
    expect(positions.get(keyOf("agent:tester", "the-window")).x).toBeLessThan(0);
  });

  it("carries the second hop out along its own branch", () => {
    const spec = positions.get(keyOf("system", "spec"));
    expect(hop.get(keyOf("system", "spec"))).toBe(2);
    expect(onRing(spec, 2)).toBeCloseTo(1, 5);
  });

  it("holds nothing beyond two hops, which is how the density is kept down", () => {
    expect(positions.has(keyOf("project:systemlynx", "http-client"))).toBe(false);
    expect(positions.has(keyOf("system", "alone-one"))).toBe(false);
  });
});
