import { buildGraph, familyOf, keyOf, matches, rings, sentences } from "./graph";

// THE MODEL'S OWN FACTS, CHECKED WITHOUT A RENDERER. Everything asserted here is a fact about the
// registry's shape that the drawing then has to honour — an unregistered target, a refused edge, a
// concept with no neighbours — so a layout change can never quietly take one of them away.

const concept = (scope, id, relations = [], over = {}) => ({
  id,
  scope,
  label: id,
  body: `what ${id} is`,
  why: "",
  docs: [],
  from: [],
  uses: [],
  aliases: [],
  observations: [],
  at: 1798130539687,
  home: "system.md",
  relations,
  ...over,
});

// The door's own edge shape: `target` pre-resolved, `refused` already decided.
const rel = (verb, scope, id, over = {}) => ({
  verb,
  to: `concept:${id}`,
  relationship: `${verb} the thing`,
  why: "",
  target: { scope, id },
  refused: false,
  ...over,
});

const payload = {
  reachable: true,
  total: 4,
  returned: 4,
  scopes: [
    { name: "system", concepts: 3 },
    { name: "project:systemlynx", concepts: 1 },
  ],
  fields: ["id", "scope", "label", "body", "why", "docs", "from", "uses", "aliases", "relations", "observations", "at", "home"],
  file: "/tmp/concepts.json",
  concepts: [
    concept("system", "rfc", [
      rel("is-a", "system", "registered-document"),
      rel("has-part", "system", "claim"),
      // A legal address naming nothing registered — live twice in the real store today.
      rel("governed-by", "system", "skill-authoring"),
      // A `to=` that is not a concept address at all.
      { verb: "mentions", to: "corpus:how-we-work:rfcs.md#What makes a document an RFC", relationship: "", why: "", target: null, refused: true },
    ]),
    concept("system", "registered-document", []),
    concept("system", "claim", []),
    concept("project:systemlynx", "client", [rel("uses", "system", "rfc")], { aliases: ["Client"] }),
  ],
};

describe("buildGraph", () => {
  const g = buildGraph(payload);

  it("keeps every registered concept as a node, keyed by scope and id", () => {
    expect(g.counts.concepts).toBe(4);
    expect(g.byKey.get(keyOf("system", "rfc")).label).toBe("rfc");
    expect(g.byKey.get(keyOf("project:systemlynx", "client")).scope).toBe("project:systemlynx");
  });

  it("draws an unregistered relation target as a ghost node rather than dropping the edge", () => {
    const ghost = g.byKey.get(keyOf("system", "skill-authoring"));
    expect(ghost).toBeTruthy();
    expect(ghost.kind).toBe("ghost");
    expect(ghost.concept).toBe(null);
    expect(g.counts.ghosts).toBe(1);
    const edge = g.edges.find((e) => e.target === ghost.key);
    expect(edge.dangling).toBe(true);
    expect(edge.refused).toBe(false);
  });

  it("shows a refused target instead of hiding it, carrying the raw to= as its name", () => {
    expect(g.counts.refused).toBe(1);
    const refused = g.nodes.find((n) => n.kind === "refused");
    expect(refused.label).toBe("corpus:how-we-work:rfcs.md#What makes a document an RFC");
    expect(g.edges.find((e) => e.target === refused.key).family).toBe("refused");
  });

  it("counts a concept with no edge either way as isolated", () => {
    // `claim` is pointed AT, so it is not isolated; nothing touches `registered-document`'s twin
    // case here, so the only isolated row is the one with neither in nor out.
    expect(g.byKey.get(keyOf("system", "claim")).degree).toBe(1);
    const alone = buildGraph({ reachable: true, scopes: [{ name: "system", concepts: 1 }], concepts: [concept("system", "lonely", [])] });
    expect(alone.counts.isolated).toBe(1);
    expect(alone.nodes[0].degree).toBe(0);
  });

  it("keeps the scopes in ladder order and gives a ghost-only scope a seat", () => {
    const g2 = buildGraph({
      ...payload,
      scopes: [{ name: "system", concepts: 3 }],
      concepts: [concept("system", "rfc", [rel("applies-to", "agent:tester", "the-window")])],
    });
    expect(g2.scopes.map((s) => s.name)).toEqual(["system", "agent:tester"]);
  });

  it("counts verbs for the filter chips", () => {
    expect(g.verbs.find((v) => v.verb === "is-a").count).toBe(1);
    expect(g.verbs.map((v) => v.verb)).toContain("mentions");
  });

  it("reports an unreadable registry as unreachable, which is not the same as empty", () => {
    const bad = buildGraph({ reachable: false, total: 0, concepts: [] });
    expect(bad.reachable).toBe(false);
    expect(bad.nodes).toHaveLength(0);
    const empty = buildGraph({ reachable: true, total: 0, concepts: [] });
    expect(empty.reachable).toBe(true);
  });
});

describe("the walk", () => {
  const g = buildGraph(payload);

  it("gives the direction of a verb, which is all a verb carries", () => {
    expect(familyOf("is-a")).toBe("up");
    expect(familyOf("has-part")).toBe("down");
    expect(familyOf("mirrors")).toBe("lateral");
    expect(familyOf("")).toBe("lateral");
  });

  it("rings a focus by hops, following edges in both directions", () => {
    const r = rings(g, keyOf("system", "rfc"), 2);
    expect([...r[0]]).toEqual([keyOf("system", "rfc")]);
    expect(r[1].has(keyOf("system", "claim"))).toBe(true);
    // The consumer points UP at rfc, so it is one hop away even though the edge is inbound.
    expect(r[1].has(keyOf("project:systemlynx", "client"))).toBe(true);
  });

  it("reads each edge as the grammar's sentence and names the other end", () => {
    const s = sentences(g, keyOf("system", "rfc"));
    const isA = s.find((e) => e.verb === "is-a");
    expect(isA.sentence).toBe("rfc — is-a — registered-document");
    expect(isA.outbound).toBe(true);
    const inbound = s.find((e) => !e.outbound);
    expect(inbound.otherLabel).toBe("client");
  });

  it("matches on id, label, alias and scope", () => {
    const client = g.byKey.get(keyOf("project:systemlynx", "client"));
    expect(matches(client, "Client")).toBe(true);
    expect(matches(client, "systemlynx")).toBe(true);
    expect(matches(client, "")).toBe(true);
    expect(matches(client, "rfc")).toBe(false);
  });
});
