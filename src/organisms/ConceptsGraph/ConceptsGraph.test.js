import React from "react";
import { render, fireEvent, screen, waitFor } from "@testing-library/react";
import ConceptsGraph from "./ConceptsGraph";

// WHAT THE SURFACE OWES HIM — "a place where I could see all the concepts", drawn as a graph.
//
// The assertions are deliberately about REACHABILITY and HONESTY rather than about pixels: every
// concept the registry knows is on the canvas, a relation's target is a press away whatever scope
// it lives in, a field that exists and is empty still prints, and the three unhappy answers the
// door can give — no door, unreadable registry, readable and empty — never render as each other.

let mockAgent;
jest.mock("../../utils/hub", () => ({ getAgent: () => mockAgent }));

const concept = (scope, id, relations = [], over = {}) => ({
  id,
  scope,
  label: id,
  body: `the body of ${id}`,
  why: `why ${id} exists`,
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
const rel = (verb, scope, id, over = {}) => ({
  verb,
  to: `concept:${scope}:${id}`,
  relationship: `${verb}, substantively`,
  why: "",
  target: { scope, id },
  refused: false,
  ...over,
});

const PAYLOAD = {
  reachable: true,
  total: 5,
  returned: 5,
  scopes: [
    { name: "system", concepts: 3 },
    { name: "project:systemlynx", concepts: 2 },
  ],
  fields: ["id", "scope", "label", "body", "why", "docs", "from", "uses", "aliases", "relations", "observations", "at", "home"],
  file: "/tmp/concepts.json",
  concepts: [
    concept("system", "rfc", [
      rel("has-part", "system", "claim"),
      // The cross-scope hop — the browser has to walk this one too.
      rel("applies-to", "project:systemlynx", "client"),
      { verb: "mentions", to: "corpus:how-we-work:rfcs.md#Shape", relationship: "", why: "", target: null, refused: true },
    ]),
    concept("system", "claim", [], { aliases: ["Claim"], docs: ["corpus:how-we-work:claims.md#What a claim is"] }),
    concept("system", "the-lonely-one", []),
    concept("project:systemlynx", "client", []),
    concept("project:systemlynx", "http-client", []),
  ],
};

const mount = async (payload = PAYLOAD) => {
  mockAgent = { concepts: jest.fn().mockResolvedValue(payload) };
  const r = render(<ConceptsGraph />);
  await waitFor(() => expect(r.container.querySelector(".cg-svg")).toBeTruthy());
  return r;
};

const node = (container, name) => [...container.querySelectorAll(".cg-node")].find((g) => (g.getAttribute("aria-label") || "").startsWith(`${name} —`));
// The scope's name is written twice on purpose — once as the filter chip and once, hugely and
// faintly, behind its cluster — so a query by text alone would be ambiguous.
const chip = (container, kind, label) =>
  [...container.querySelectorAll(`.cg-chip--${kind}`)].find((b) => b.textContent.startsWith(label));

describe("the concepts graph", () => {
  it("draws every concept the registry knows, across every scope", async () => {
    const { container } = await mount();
    ["rfc", "claim", "the-lonely-one", "client", "http-client"].forEach((id) => {
      expect(node(container, id)).toBeTruthy();
    });
    expect(container.querySelectorAll(".cg-node").length).toBeGreaterThanOrEqual(5);
  });

  it("states the counts, the rim and the refused edge in the bar", async () => {
    const { container } = await mount();
    const bar = container.querySelector(".cg-bar__counts").textContent;
    expect(bar).toContain("5");
    expect(bar).toContain("concepts");
    // `the-lonely-one` and `http-client` have no edge either way; `client` is pointed AT, so it is
    // not on the rim — being a target counts.
    expect(container.querySelector(".cg-bar__rim").textContent).toMatch(/2 on the rim/);
    expect(container.querySelector(".cg-bar__refused").textContent).toMatch(/1 refused/);
  });

  it("shows an unconnected concept as a rim node rather than hiding it", async () => {
    const { container } = await mount();
    expect(node(container, "the-lonely-one").className.baseVal).toContain("cg-node--rim");
    expect(node(container, "rfc").className.baseVal).not.toContain("cg-node--rim");
  });

  it("opens a concept where its node stood, with its body, its why and its edges", async () => {
    const { container } = await mount();
    fireEvent.click(node(container, "rfc"));
    const card = container.querySelector(".cg-open__card");
    expect(card).toBeTruthy();
    expect(card.textContent).toContain("the body of rfc");
    expect(card.textContent).toContain("why rfc exists");
    expect(card.textContent).toContain("concept:system:rfc");
    expect([...card.querySelectorAll(".cg-sentence__verb")].map((e) => e.textContent)).toEqual(
      expect.arrayContaining(["has-part", "applies-to"]),
    );
  });

  it("prints a field that exists and is empty, so an empty field is not an absent one", async () => {
    const { container } = await mount();
    fireEvent.click(node(container, "claim"));
    const fields = [...container.querySelectorAll(".cg-field")].map((f) => f.textContent);
    expect(fields.some((t) => t.startsWith("aliases") && t.includes("Claim"))).toBe(true);
    expect(fields.some((t) => t.startsWith("from") && t.includes("—"))).toBe(true);
    expect(fields.some((t) => t.startsWith("observations"))).toBe(true);
  });

  it("walks a relation to its target, across a scope boundary, and keeps the trail", async () => {
    const { container } = await mount();
    fireEvent.click(node(container, "rfc"));
    const hop = [...container.querySelectorAll(".cg-sentence")].find((b) => b.textContent.includes("client"));
    fireEvent.click(hop);
    expect(container.querySelector(".cg-open__addr").textContent).toBe("concept:project:systemlynx:client");
    expect(container.querySelector(".cg-trail__here").textContent).toBe("client");
    // Back up the trail, then out to everything.
    fireEvent.click(container.querySelector(".cg-trail__back"));
    expect(container.querySelector(".cg-open__addr").textContent).toBe("concept:system:rfc");
    fireEvent.click(container.querySelector(".cg-trail__out"));
    expect(container.querySelector(".cg-open__card")).toBe(null);
  });

  it("walks to a neighbour by pressing its node in the ring", async () => {
    const { container } = await mount();
    fireEvent.click(node(container, "rfc"));
    fireEvent.click(node(container, "claim"));
    expect(container.querySelector(".cg-open__addr").textContent).toBe("concept:system:claim");
  });

  it("shows a refused target as a node of its own, never as silence", async () => {
    const { container } = await mount();
    const refused = [...container.querySelectorAll(".cg-node--refused")];
    expect(refused).toHaveLength(1);
    expect(refused[0].getAttribute("aria-label")).toContain("corpus:how-we-work:rfcs.md#Shape");
    fireEvent.click(refused[0]);
    expect(container.querySelector(".cg-open__warn").textContent).toMatch(/not a concept address/i);
  });

  it("dims what does not match a search and opens the match on Enter", async () => {
    const { container } = await mount();
    fireEvent.change(screen.getByLabelText("find a concept"), { target: { value: "lonely" } });
    expect(node(container, "the-lonely-one").className.baseVal).toContain("cg-node--hit");
    expect(node(container, "rfc").className.baseVal).toContain("cg-node--dim");
    fireEvent.keyDown(screen.getByLabelText("find a concept"), { key: "Enter" });
    expect(container.querySelector(".cg-open__addr").textContent).toBe("concept:system:the-lonely-one");
  });

  it("takes a scope out of the picture without moving what stays", async () => {
    const { container } = await mount();
    const before = node(container, "rfc").getAttribute("transform");
    fireEvent.click(chip(container, "scope", "project:systemlynx"));
    expect(node(container, "client")).toBeFalsy();
    expect(node(container, "rfc").getAttribute("transform")).toBe(before);
  });

  it("takes a verb out of the picture", async () => {
    const { container } = await mount();
    const edges = container.querySelectorAll(".cg-edge").length;
    fireEvent.click(chip(container, "verb", "has-part"));
    expect(container.querySelectorAll(".cg-edge").length).toBe(edges - 1);
  });

  it("never writes — the only door it touches is the read", async () => {
    await mount();
    expect(mockAgent.concepts).toHaveBeenCalledWith({});
    expect(Object.keys(mockAgent)).toEqual(["concepts"]);
  });

  it("says an unreadable registry is unreadable, not empty", async () => {
    mockAgent = { concepts: jest.fn().mockResolvedValue({ reachable: false, total: 0, concepts: [], scopes: [], file: "/tmp/concepts.json" }) };
    render(<ConceptsGraph />);
    await waitFor(() => expect(screen.getByText(/could not be read/i)).toBeTruthy());
    expect(screen.queryByText(/readable and empty/i)).toBe(null);
  });

  it("says a readable empty registry is empty, not broken", async () => {
    mockAgent = { concepts: jest.fn().mockResolvedValue({ reachable: true, total: 0, concepts: [], scopes: [] }) };
    render(<ConceptsGraph />);
    await waitFor(() => expect(screen.getByText(/readable and empty/i)).toBeTruthy());
  });

  it("says so when the hub serves no concepts door at all", async () => {
    mockAgent = {};
    render(<ConceptsGraph />);
    await waitFor(() => expect(screen.getByText(/No concepts door on this hub/i)).toBeTruthy());
  });

  it("reports an erroring door with its message", async () => {
    mockAgent = { concepts: jest.fn().mockRejectedValue(new Error("registry on fire")) };
    render(<ConceptsGraph />);
    await waitFor(() => expect(screen.getByText(/registry on fire/)).toBeTruthy());
  });
});
