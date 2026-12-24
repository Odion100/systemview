import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ConceptVariantC, { layoutGraph, direction, parseAddress, harvest, textOf } from "./conceptVariantC";
import Concept from "./Concept";
import Relation from "./Relation";
import Uses from "./Uses";
import { setVariant } from "./conceptVariants";

// VARIATION C — THE NODE. What is checked here is what makes it not a card:
//   · the verb's DIRECTION is the geometry (is-a above the hub, has-part below, lateral flanking)
//   · every edge is a drawn wire with a pressable node, not a row of text
//   · an edge OPENS onto its own four fields, unwritten ones included and named as unwritten
//   · the hub opens the concept's whole 13-field record, with a state on every field
//   · nothing that used to show stops showing: body, Why, relationship text, docs=/from= all stay
//   · the one refusal rule stays in Relation.js — a non-concept `to=` keeps its own row, no node

const EDGES = (
  <>
    <Relation attrs={{ verb: "is-a", to: "concept:registered-document", relationship: "an RFC registers by its leaf" }} kind="leaf" />
    <Relation attrs={{ verb: "has-part", to: "concept:claim", relationship: "the design is reduced to claims" }} kind="leaf" />
    <Relation attrs={{ verb: "has-part", to: "concept:press", relationship: "the verdict's press is the mandate" }} kind="leaf" />
    <Relation attrs={{ verb: "governed-by", to: "concept:run", relationship: "execution is held by a run", why: "the reason lives at neither end" }} kind="leaf" />
  </>
);

// The nodes are in TIER order in the dom (up, lateral, down) because that is the order they are
// laid out in, so they are reached by name here rather than by index.
const nodeFor = (container, id) =>
  Array.from(container.querySelectorAll(".md-cvc-node")).find((g) => g.textContent === id);

const rfc = (extra = {}) => (
  <ConceptVariantC
    attrs={{ id: "rfc", docs: "corpus:how-we-work:rfcs.md#What makes a document an RFC", from: "RFC-078|buAPI:G-91", ...extra }}
    label="RFC"
    kind="container"
  >
    <p>A design argued out BEFORE the code, approved by a press.</p>
    <p>
      <strong>Why:</strong> so what was agreed is checkable later against what was built.
    </p>
    {EDGES}
  </ConceptVariantC>
);

describe("conceptVariantC — the direction grammar — verb= carries position and nothing else", () => {
  it("places is-a and kind-of up, has-part down, every other verb lateral", () => {
    expect(direction("is-a")).toBe("up");
    expect(direction("kind-of")).toBe("up");
    expect(direction("has-part")).toBe("down");
    expect(direction("governed-by")).toBe("side");
    expect(direction("loaded-by")).toBe("side");
    expect(direction("uses")).toBe("side");
    expect(direction("")).toBe("side");
  });

  it("reads both address forms — scoped and scope-qualified", () => {
    expect(parseAddress("concept:claim")).toEqual({ address: "concept:claim", id: "claim", scope: "" });
    expect(parseAddress("concept:project:systemlynx:client")).toEqual({
      address: "concept:project:systemlynx:client",
      id: "client",
      scope: "project:systemlynx",
    });
  });
});

describe("conceptVariantC layoutGraph — the geometry IS the semantics", () => {
  const edges = [
    { i: 0, name: "relation", verb: "is-a", dir: "up", target: parseAddress("concept:registered-document") },
    { i: 1, name: "relation", verb: "has-part", dir: "down", target: parseAddress("concept:claim") },
    { i: 2, name: "relation", verb: "governed-by", dir: "side", target: parseAddress("concept:run") },
  ];
  const plan = layoutGraph(edges, { label: "RFC", id: "rfc" });

  it("puts kinship ABOVE the hub and parts BELOW it", () => {
    const up = plan.nodes.find((n) => n.dir === "up");
    const down = plan.nodes.find((n) => n.dir === "down");
    expect(up.y).toBeLessThan(plan.hub.y);
    expect(down.y).toBeGreaterThan(plan.hub.y);
  });

  it("puts a lateral edge beside the hub, level with it", () => {
    const side = plan.nodes.find((n) => n.dir === "side");
    expect(side.y).toBe(plan.hub.y);
    expect(side.x).not.toBe(plan.hub.x);
  });

  it("gives every edge a wire that leaves the hub and lands on the node", () => {
    plan.nodes.forEach((n) => expect(n.d).toMatch(/^M [-\d.]+ [-\d.]+ C /));
    expect(plan.tally).toEqual({ up: 1, down: 1, side: 1 });
  });

  it("a concept with no edges is still a node — degree 0 lays out without throwing", () => {
    const lone = layoutGraph([], { label: "claim", id: "claim" });
    expect(lone.nodes).toEqual([]);
    expect(lone.height).toBeGreaterThan(0);
    expect(lone.tally).toEqual({ up: 0, down: 0, side: 0 });
  });

  // The whole drawing is only worth anything if nothing lands on top of anything else, so the
  // densest real concepts in the live store are laid out and checked for collisions. `client` is
  // the one that caught the bug: one wide lateral on the left and none on the right used to slide
  // the hub (centred on the sheet rather than on its band) straight under it.
  const boxesClash = (a, b) => Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;
  const noCollisions = (verbs, hub) => {
    const plan = layoutGraph(
      verbs.map(([verb, to], i) => ({ i, name: "relation", verb, dir: direction(verb), target: parseAddress(to) })),
      hub,
    );
    plan.nodes.forEach((n, i) => {
      expect(boxesClash(n, plan.hub)).toBe(false);
      plan.nodes.slice(i + 1).forEach((m) => expect(boxesClash(n, m)).toBe(false));
      expect(n.x - n.w / 2).toBeGreaterThanOrEqual(-1);
      expect(n.x + n.w / 2).toBeLessThanOrEqual(plan.width + 1);
      expect(n.y + n.h / 2).toBeLessThanOrEqual(plan.height + 1);
    });
    return plan;
  };

  it("never lands a node on the hub or on another node — the dense live concepts", () => {
    // client: two `uses`, five parts, one `applies-to` — eight edges, the densest in the store
    noCollisions(
      [
        ["uses", "concept:service"],
        ["uses", "concept:namespace-addressing"],
        ["has-part", "concept:load-service"],
        ["has-part", "concept:module"],
        ["has-part", "concept:events"],
        ["has-part", "concept:methods"],
        ["has-part", "concept:reserved-argument-names"],
        ["applies-to", "concept:app"],
      ],
      { label: "Client", id: "client" },
    );
    // systemlynx: eight parts and nothing else — four packed rows below the hub
    noCollisions(
      [
        ["has-part", "concept:client"],
        ["has-part", "concept:service"],
        ["has-part", "concept:server-manager"],
        ["has-part", "concept:socket-dispatcher"],
        ["has-part", "concept:web-socket-server"],
        ["has-part", "concept:namespace-addressing"],
        ["has-part", "concept:reserved-argument-names"],
        ["has-part", "concept:app"],
      ],
      { label: "SystemLynx", id: "systemlynx" },
    );
  });

  it("wraps a wide tier into rows rather than running off the sheet", () => {
    const many = Array.from({ length: 9 }, (_, i) => ({
      i,
      name: "relation",
      verb: "has-part",
      dir: "down",
      target: parseAddress(`concept:part-number-${i}`),
    }));
    const wide = layoutGraph(many, { label: "thing", id: "thing" });
    const ys = new Set(wide.nodes.map((n) => n.y));
    expect(ys.size).toBeGreaterThan(1);
  });
});

describe("conceptVariantC harvest — the edges come OUT of the body", () => {
  it("reads a relation mounted directly and one riding the live block props", () => {
    const edges = [];
    const refused = [];
    const kept = harvest(
      [
        <p key="p">prose</p>,
        <Relation key="r" attrs={{ verb: "is-a", to: "concept:claim", relationship: "kin" }} kind="leaf" />,
        <div key="d" dname="relation" dattrs={JSON.stringify({ verb: "has-part", to: "concept:press" })} />,
      ],
      edges,
      refused,
    );
    expect(edges.map((e) => e.target.id)).toEqual(["claim", "press"]);
    expect(refused).toHaveLength(0);
    expect(kept).toHaveLength(1);
  });

  it("a uses= ref lands as a weak edge, a non-concept ref as a refusal", () => {
    const edges = [];
    const refused = [];
    harvest(
      [
        <Uses key="u" attrs={{ ref: "concept:system:run", relationship: "opens one" }} kind="leaf" />,
        <Uses key="x" attrs={{ ref: "RFC-085" }} kind="leaf" />,
      ],
      edges,
      refused,
    );
    expect(edges).toHaveLength(1);
    expect(edges[0].weak).toBe(true);
    expect(refused).toHaveLength(1);
  });
});

describe("conceptVariantC — the map", () => {
  it("draws one node and one wire per edge, each carrying its target id", () => {
    const { container } = render(rfc());
    const nodes = container.querySelectorAll(".md-cvc-node");
    const wires = container.querySelectorAll(".md-cvc-wire");
    expect(nodes).toHaveLength(4);
    expect(wires).toHaveLength(4);
    // dom order is TIER order — the drawing's own reading order, kinship first and parts last
    expect(Array.from(nodes).map((n) => n.textContent)).toEqual(["registered-document", "run", "claim", "press"]);
  });

  it("positions the nodes by direction — kinship up, parts down, lateral beside", () => {
    const { container } = render(rfc());
    expect(container.querySelectorAll(".md-cvc-node--up")).toHaveLength(1);
    expect(container.querySelectorAll(".md-cvc-node--down")).toHaveLength(2);
    expect(container.querySelectorAll(".md-cvc-node--side")).toHaveLength(1);
  });

  it("the hub wears the concept, and the block is addressable as a graph position", () => {
    const { container } = render(rfc());
    expect(container.querySelector(".md-cvc-hub-label")).toHaveTextContent("RFC");
    expect(container.querySelector(".md-cvc-hub-id")).toHaveTextContent("rfc");
    expect(container.querySelector(".md-cvc").getAttribute("data-concept-id")).toBe("rfc");
    expect(container.querySelector(".md-cvc").getAttribute("data-degree")).toBe("4");
  });

  it("reads the degree out by default and the edge's sentence on hover", () => {
    const { container } = render(rfc());
    expect(container.querySelector(".md-cvc-readout")).toHaveTextContent("degree 4 · 1 up · 2 down · 1 lateral");
    fireEvent.mouseEnter(nodeFor(container, "registered-document"));
    const readout = container.querySelector(".md-cvc-readout");
    expect(readout).toHaveTextContent("RFC — is a — registered-document");
    expect(readout).toHaveTextContent("an RFC registers by its leaf");
  });
});

describe("conceptVariantC — the second level — an edge has attributes of its own", () => {
  it("pressing a node unfolds the edge's four fields, naming the direction", () => {
    const { container } = render(rfc());
    fireEvent.click(nodeFor(container, "registered-document"));
    const panel = container.querySelector(".md-cvc-panel--up");
    expect(panel).toBeInTheDocument();
    const keys = Array.from(panel.querySelectorAll(".md-cvc-field-key")).map((k) => k.textContent);
    expect(keys).toEqual(["verb", "to", "relationship", "why"]);
    expect(panel).toHaveTextContent("direction: up");
    expect(panel).toHaveTextContent("an RFC registers by its leaf");
  });

  it("an UNWRITTEN why is drawn as a field that exists and is empty, never omitted", () => {
    const { container } = render(rfc());
    fireEvent.click(nodeFor(container, "claim")); // has-part claim — no why=
    const field = container.querySelector('.md-cvc-panel .md-cvc-field[data-field="why"]');
    expect(field.className).toContain("is-unwritten");
    expect(field).toHaveTextContent(/unwritten/);
  });

  it("a written why= on the edge shows, because this is the surface that renders one", () => {
    const { container } = render(rfc());
    fireEvent.click(nodeFor(container, "run")); // governed-by run — carries why=
    expect(container.querySelector('.md-cvc-panel .md-cvc-field[data-field="why"]').className).toContain("is-written");
    expect(container.querySelector(".md-cvc-panel")).toHaveTextContent("the reason lives at neither end");
  });

  it("a second press closes it, and `every edge` unfolds the lot at once", () => {
    const { container } = render(rfc());
    const node = nodeFor(container, "registered-document");
    fireEvent.click(node);
    expect(container.querySelectorAll(".md-cvc-panel")).toHaveLength(1);
    fireEvent.click(node);
    expect(container.querySelectorAll(".md-cvc-panel")).toHaveLength(0);
    fireEvent.click(screen.getByText("every edge"));
    expect(container.querySelectorAll(".md-cvc-panel")).toHaveLength(4);
  });

  it("a scope-qualified target says it is the sibling hop, and names the scope", () => {
    const { container } = render(
      <ConceptVariantC attrs={{ id: "autobot" }} label="Autobot" kind="container">
        <p>body</p>
        <Relation attrs={{ verb: "uses", to: "concept:project:systemlynx:client", relationship: "consumes it" }} kind="leaf" />
      </ConceptVariantC>,
    );
    fireEvent.click(container.querySelector(".md-cvc-node"));
    expect(container.querySelector(".md-cvc-panel")).toHaveTextContent("scope-qualified — the sibling hop into project:systemlynx");
    expect(screen.getByText("concept:project:systemlynx:client")).toBeInTheDocument();
  });

  it("pressing an edge's address when the target is not on this page REFUSES visibly", () => {
    const { container } = render(rfc());
    fireEvent.click(nodeFor(container, "registered-document"));
    fireEvent.click(screen.getByText("concept:registered-document"));
    expect(container.querySelector(".md-cvc-refusal")).toHaveTextContent(/not on this page/);
  });
});

describe("conceptVariantC — the third level — the concept's whole record", () => {
  it("the hub opens all 13 fields, each with a state", () => {
    const { container } = render(rfc({ scope: "system" }));
    fireEvent.click(container.querySelector(".md-cvc-hub"));
    const panel = container.querySelector(".md-cvc-panel--record");
    const keys = Array.from(panel.querySelectorAll(".md-cvc-field-key")).map((k) => k.textContent);
    expect(keys).toEqual([
      "id",
      "scope",
      "label",
      "body",
      "why",
      "at",
      "home",
      "docs",
      "from",
      "relations",
      "uses",
      "aliases",
      "observations",
    ]);
    expect(panel.querySelector('[data-field="relations"]')).toHaveTextContent("4 — is-a, has-part, has-part, governed-by");
    expect(panel.querySelector('[data-field="aliases"]').className).toContain("is-unwritten");
  });

  it("says which fields live ELSEWHERE rather than pretending they are empty", () => {
    const { container } = render(rfc());
    fireEvent.click(screen.getByText("the record"));
    const panel = container.querySelector(".md-cvc-panel--record");
    expect(panel.querySelector('[data-field="at"]').className).toContain("is-elsewhere");
    expect(panel.querySelector('[data-field="at"]')).toHaveTextContent("stamped by the store");
    expect(panel.querySelector('[data-field="scope"]')).toHaveTextContent("worn by the ontology container");
    expect(panel.querySelector('[data-field="observations"]').className).toContain("is-elsewhere");
  });
});

describe("conceptVariantC — nothing that used to show stops showing", () => {
  it("the definition and the Why stay visible with nothing pressed", () => {
    const { container } = render(rfc());
    expect(screen.getByText(/A design argued out BEFORE the code/)).toBeInTheDocument();
    const why = container.querySelector(".md-cvc-why");
    expect(why).toHaveTextContent(/so what was agreed is checkable later/);
    expect(why).not.toHaveTextContent(/A design argued out/);
  });

  it("keeps authored order — the Why stays where the author put it", () => {
    const { container } = render(rfc());
    const kids = Array.from(container.querySelector(".md-cvc-inscription").children).map((el) => el.className);
    expect(kids[0]).toBe("");
    expect(kids[1]).toBe("md-cvc-why");
  });

  it("draws docs= and from= as pressable addresses, outside the graph", () => {
    const { container } = render(rfc());
    const prov = container.querySelector(".md-cvc-prov");
    expect(prov).toHaveTextContent("documented by");
    expect(prov).toHaveTextContent("decided by");
    expect(Array.from(prov.querySelectorAll(".md-cvc-addr")).map((b) => b.textContent)).toEqual([
      "corpus:how-we-work:rfcs.md#What makes a document an RFC",
      "RFC-078",
      "buAPI:G-91",
    ]);
    prov.querySelectorAll(".md-cvc-addr").forEach((b) => expect(b.tagName).toBe("BUTTON"));
    // and never as geometry — the handbook is not a node in the graph (G-105)
    expect(container.querySelector(".md-cvc-stage").textContent).not.toMatch(/RFC-078/);
  });

  it("with no provenance there is no provenance rail at all", () => {
    const { container } = render(
      <ConceptVariantC attrs={{ id: "claim" }} label="claim" kind="container">
        <p>body</p>
      </ConceptVariantC>,
    );
    expect(container.querySelector(".md-cvc-prov")).not.toBeInTheDocument();
  });
});

describe("conceptVariantC — the refusal stays in the one file that owns it", () => {
  it("a to= that is not a concept address keeps its own row and draws NO node", () => {
    const { container } = render(
      <ConceptVariantC attrs={{ id: "rfc" }} label="RFC" kind="container">
        <p>body</p>
        <Relation attrs={{ verb: "documented-by", to: "docs/API.md#events", relationship: "…" }} kind="leaf" />
      </ConceptVariantC>,
    );
    expect(container.querySelectorAll(".md-cvc-node")).toHaveLength(0);
    expect(container.querySelector(".md-cvc-refused")).toBeInTheDocument();
    expect(screen.getByText("not an edge")).toBeInTheDocument();
    expect(container.querySelector(".md-cvc").getAttribute("data-degree")).toBe("0");
  });
});

describe("conceptVariantC — the edges of the shape", () => {
  it("a leaf concept is a lone node — no body, no map tiers", () => {
    const { container } = render(<ConceptVariantC attrs={{ id: "run" }} label="" kind="leaf" />);
    expect(container.querySelector(".md-cvc-hub-label")).toHaveTextContent("run");
    expect(container.querySelector(".md-cvc-inscription")).not.toBeInTheDocument();
    expect(container.querySelector(".md-cvc-readout")).toHaveTextContent("degree 0");
  });

  it("registers itself as variant C on the switcher", () => {
    setVariant("C");
    const { container } = render(
      <Concept attrs={{ id: "client" }} label="Client" kind="container">
        <p>body</p>
      </Concept>,
    );
    expect(container.querySelector(".md-cvc")).toBeInTheDocument();
  });
});

describe("conceptVariantC textOf — the Why detector's flattener", () => {
  it("flattens nested elements to their text", () => {
    expect(
      textOf(
        <p>
          <strong>Why:</strong> because <em>reasons</em>
        </p>,
      ),
    ).toBe("Why: because reasons");
  });
});
