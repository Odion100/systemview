import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import ConceptOrrery from "./ConceptOrrery";
import { setHub } from "../../utils/hub";

// THE SURFACE SUITE. Three things it is actually here to hold:
//
//  1. EVERY CONCEPT IS REACHABLE and nothing is quietly dropped — including the ones with no edge
//     at all and the edges that point at nothing, which are the two cases a graph surface is most
//     tempted to tidy away.
//  2. AN EDGE IS WALKABLE WHATEVER SCOPE IT LIVES IN (RFC-097 c-every-concept-is-reachable) —
//     pressing a relation lands on the target even when the target is a ring away.
//  3. IT WRITES NOTHING (c-the-surfaces-never-write). The door is stubbed with ONE method, so any
//     write path would be a thrown TypeError rather than a silent pass.

const parse = (to) => {
  const m = /^concept:(?:(system|project:[^:]+|agent:[^:]+):)?([a-z0-9][\w-]*)$/.exec(to);
  return m ? { scope: m[1] || null, id: m[2] } : null;
};

const concept = (scope, id, over = {}) => ({
  id,
  scope,
  label: over.label || id,
  body: over.body || `what ${id} is`,
  why: over.why === undefined ? `so that ${id} has a reason` : over.why,
  docs: over.docs || [],
  from: over.from || [],
  uses: over.uses || [],
  aliases: over.aliases || [],
  relations: (over.relations || []).map((r) => {
    const a = parse(r.to);
    return { verb: r.verb, to: r.to, relationship: r.relationship || "", why: r.why || "", target: a ? { scope: a.scope || scope, id: a.id } : null, refused: !a };
  }),
  observations: over.observations || [],
  at: over.at || Date.now() - 86400e3,
  home: over.home || "system.md",
});

const FIELDS = ["id", "scope", "label", "body", "why", "docs", "from", "uses", "aliases", "relations", "observations", "at", "home"];

const CONCEPTS = [
  concept("system", "concept", {
    label: "Concept",
    docs: ["corpus:meta-ontology:the-concept-grammar.md#What a concept is"],
    from: ["RFC-085"],
    observations: ["a-note-id-77di"],
    relations: [{ verb: "has-part", to: "concept:relation", relationship: "the typed edges it carries" }],
  }),
  concept("system", "relation", { label: "Relation" }),
  concept("system", "second-opinion", { label: "second opinion", why: "" }),
  concept("system", "stanza", { label: "Stanza", relations: [{ verb: "governed-by", to: "concept:skill-authoring", relationship: "the foot's shape" }] }),
  concept("project:lynx", "client", {
    label: "Client",
    aliases: ["two clients at once"],
    relations: [
      { verb: "is-a", to: "concept:system:concept", relationship: "a concept in the system's sense" },
      { verb: "uses", to: "concept:http-client", relationship: "it calls the transport" },
    ],
  }),
  concept("project:lynx", "http-client", { label: "HttpClient", relations: [{ verb: "mentions", to: "a paragraph of prose" }] }),
];

const ANSWER = {
  reachable: true,
  total: CONCEPTS.length,
  returned: CONCEPTS.length,
  scopes: [
    { name: "system", concepts: 4 },
    { name: "project:lynx", concepts: 2 },
  ],
  fields: FIELDS,
  concepts: CONCEPTS,
  file: "/home/u/.autobot/context/concepts.json",
};

let calls = [];
const door = (answer) => {
  calls = [];
  setHub({
    Agent: {
      concepts: (args) => {
        calls.push(args);
        return Promise.resolve(answer);
      },
    },
  });
};

afterEach(() => setHub(null));

const dial = async (answer = ANSWER) => {
  door(answer);
  const out = render(<ConceptOrrery />);
  await waitFor(() => expect(out.container.querySelectorAll("[data-node]").length).toBeGreaterThan(0));
  return out;
};

it("seats every concept the registry knows, unmoored ones included", async () => {
  const { container } = await dial();
  expect(container.querySelectorAll("[data-node]")).toHaveLength(6);
  // `second-opinion` has no edge in or out; it is still on its ring, marked for what it is.
  const lone = container.querySelector('[data-node="system:second-opinion"]');
  expect(lone.getAttribute("class")).toContain("orrery__node--unmoored");
  expect(container.querySelector('[data-node="system:concept"]').getAttribute("class")).not.toContain("--unmoored");
});

it("counts the census off the door rather than recounting it", async () => {
  const { container } = await dial();
  const census = container.querySelector(".orrery__census").textContent;
  expect(census).toContain("6 concepts");
  expect(census).toContain("3 edges"); // has-part, is-a, uses — the refused one is not an edge
  // `stanza` counts too: its one relation names a concept that does not exist, so nothing holds it
  expect(census).toContain("2 unmoored");
  expect(census).toContain("2 edges reach nothing"); // the refused mention, and skill-authoring
  expect(census).toContain("1 cross-scope");
});

it("a scope is a ring, drawn in ladder order with its own dotted unmoored span", async () => {
  const { container } = await dial();
  const rings = [...container.querySelectorAll(".orrery__ring")];
  expect(rings.map((r) => r.querySelector(".orrery__ring-name").textContent)).toEqual(["system", "project:lynx"]);
  // system holds the one unmoored concept, so its ring carries a dotted span; lynx's does not.
  expect(rings[0].querySelector(".orrery__band--unmoored")).toBeTruthy();
  expect(rings[1].querySelector(".orrery__band--unmoored")).toBeFalsy();
});

it("an edge that reaches nothing is drawn as a spur, never hidden", async () => {
  const { container } = await dial();
  expect(container.querySelector('[data-node="project:lynx:http-client"] .orrery__stub')).toBeTruthy();
  expect(container.querySelector('[data-node="system:stanza"] .orrery__stub')).toBeTruthy();
  expect(container.querySelector('[data-node="system:relation"] .orrery__stub')).toBeFalsy();
});

it("the field ring shows an EMPTY field as existing-and-empty, not as nothing", async () => {
  const { container } = await dial();
  // `concept` carries docs, from, why and observations but no aliases or uses: six segments either
  // way, four of them lit.
  const segs = [...container.querySelectorAll('[data-node="system:concept"] .orrery__field')];
  expect(segs).toHaveLength(6);
  expect(segs.filter((s) => s.getAttribute("class").includes("--on"))).toHaveLength(4);
});

it("pressing a concept moves it to the centre and opens it there, with every field accounted for", async () => {
  const { container } = await dial();
  fireEvent.click(container.querySelector('[data-node="project:lynx:client"] .orrery__hit'));
  const bloom = await screen.findByText("Client");
  expect(bloom).toBeTruthy();
  expect(container.querySelector(".orrery-bloom__addr").textContent).toBe("concept:project:lynx:client");
  expect(container.querySelector(".orrery-bloom__body").textContent).toContain("what client is");
  expect(container.querySelector(".orrery-bloom__alias").textContent).toBe("two clients at once");
  // its seat stays behind as a socket with a tether, so where it LIVES is never lost
  expect(container.querySelector(".orrery__socket")).toBeTruthy();
  expect(container.querySelector(".orrery__tether")).toBeTruthy();
  // and the empty fields are chips reading none, not absent rows
  const chips = [...container.querySelectorAll(".orrery-bloom__chip")].map((c) => c.textContent);
  expect(chips).toEqual(["docs none", "from none", "aliases 1", "uses none", "observations none"]);
});

it("an empty field expanded says the field exists and this concept carries nothing", async () => {
  const { container } = await dial();
  fireEvent.click(container.querySelector('[data-node="project:lynx:client"] .orrery__hit'));
  await screen.findByText("Client");
  fireEvent.click([...container.querySelectorAll(".orrery-bloom__chip")].find((c) => c.textContent.startsWith("docs")));
  expect(container.querySelector(".orrery-bloom__item--empty").textContent).toContain("the field exists on every concept");
});

it("walks an edge across the ladder — a relation's target is a press away, whatever scope it is in", async () => {
  const { container } = await dial();
  fireEvent.click(container.querySelector('[data-node="project:lynx:client"] .orrery__hit'));
  await screen.findByText("Client");
  const up = [...container.querySelectorAll(".orrery-bloom__rel")].find((b) => b.textContent.includes("is-a"));
  fireEvent.click(up);
  await screen.findByText("Concept");
  expect(container.querySelector(".orrery-bloom__addr").textContent).toBe("concept:system:concept");
});

it("the focused concept's edges leave from the bloom's rim, because the concept moved", async () => {
  const { container } = await dial();
  fireEvent.click(container.querySelector('[data-node="project:lynx:client"] .orrery__hit'));
  await screen.findByText("Client");
  const spokes = [...container.querySelectorAll(".orrery__spoke .orrery__spoke-verb")].map((t) => t.textContent);
  expect(spokes.sort()).toEqual(["is-a", "uses"]);
});

it("reads a relation's own sentence rather than leaving it in the data", async () => {
  const { container } = await dial();
  fireEvent.click(container.querySelector('[data-node="project:lynx:client"] .orrery__hit'));
  await screen.findByText("Client");
  fireEvent.mouseEnter([...container.querySelectorAll(".orrery-bloom__rel")].find((b) => b.textContent.includes("uses")));
  expect(container.querySelector(".orrery-bloom__tape").textContent).toContain("it calls the transport");
});

it("hiding a verb thins the graph without moving a single seat", async () => {
  const { container } = await dial();
  const before = [...container.querySelectorAll("[data-node]")].map((n) => n.getAttribute("data-node"));
  const edgesBefore = container.querySelectorAll("path.orrery__edge").length;
  fireEvent.click([...container.querySelectorAll(".orrery__verb")].find((b) => b.textContent.startsWith("is-a")));
  expect(container.querySelectorAll("path.orrery__edge").length).toBe(edgesBefore - 1);
  expect([...container.querySelectorAll("[data-node]")].map((n) => n.getAttribute("data-node"))).toEqual(before);
});

it("finds a concept by an alias nobody would guess was its id", async () => {
  const { container } = await dial();
  fireEvent.change(container.querySelector(".orrery__search"), { target: { value: "two clients at once" } });
  expect(container.querySelector(".orrery__hits").textContent).toBe("1 match");
  expect(container.querySelector('[data-node="project:lynx:client"]').getAttribute("class")).toContain("orrery__node--hit");
  expect(container.querySelector('[data-node="system:relation"]').getAttribute("class")).toContain("orrery__node--dim");
});

it("declares where each of the thirteen fields is drawn, so the coverage is not a guess", async () => {
  const { container } = await dial();
  const list = container.querySelector(".orrery__legend-fields--all").textContent;
  for (const f of FIELDS) expect(list).toContain(f);
});

it("an unreadable registry reads as unreadable, never as empty", async () => {
  door({ reachable: false, total: 0, returned: 0, scopes: [], fields: [], concepts: [], file: "/nope/concepts.json" });
  const { container } = render(<ConceptOrrery />);
  await waitFor(() => expect(container.querySelector(".orrery--unreachable")).toBeTruthy());
  expect(container.textContent).toContain("could not be read");
  expect(container.textContent).toContain("not the same fact as an empty ontology");
});

it("a readable but empty registry says so in its own words", async () => {
  door({ reachable: true, total: 0, returned: 0, scopes: [], fields: FIELDS, concepts: [], file: "/ok/concepts.json" });
  const { container } = render(<ConceptOrrery />);
  await waitFor(() => expect(container.textContent).toContain("no concepts"));
  expect(container.querySelector(".orrery--unreachable")).toBeFalsy();
});

it("with no hub at all it says the door is missing instead of drawing an empty dial", () => {
  setHub(null);
  const { container } = render(<ConceptOrrery />);
  expect(container.textContent).toContain("not attached to this window");
});

it("asks the read-only door and nothing else", async () => {
  await dial();
  expect(calls).toEqual([{}]);
});

// ── the key moves ─────────────────────────────────────────────────────────────────────────────
// His ask, verbatim: *"you can move the whole graph around, but why you can't move the key
// around."* It was pinned bottom-right, which is where a dense outer ring lands on a wide pane —
// so the key sat on the part of the dial it was explaining, and panning moved the dial out from
// under it instead of moving it out of the way.
describe("the legend is draggable, and it can always get home", () => {
  // JSDOM HAS NO PointerEvent, so react-testing-library falls back to a bare Event and `clientX`
  // never reaches the handler — a drag test written without this passes zero coordinates and the
  // component correctly refuses to move. Aliasing it to MouseEvent is the standard fix and is what
  // makes these assertions about the DRAG rather than about jsdom's event table.
  let hadPointerEvent;
  beforeAll(() => {
    hadPointerEvent = window.PointerEvent;
    if (!window.PointerEvent) window.PointerEvent = window.MouseEvent;
  });
  afterAll(() => {
    if (hadPointerEvent) window.PointerEvent = hadPointerEvent;
    else delete window.PointerEvent;
  });

  beforeEach(() => window.localStorage.removeItem("sv-orrery-legend"));

  const handle = () => document.querySelector(".orrery__legend-head--grab");

  it("the head is a grab handle and the key starts where it always sat", async () => {
    const { container } = await dial();
    expect(handle()).toBeTruthy();
    expect(handle().textContent).toContain("how to read the dial");
    expect(container.querySelector(".orrery__legend").style.transform).toBe("translate(0px, 0px)");
  });

  it("DRAGGING MOVES IT, and dragging toward the middle of the dial moves it toward the middle — the key hangs off the bottom-right corner, so both axes are inverted", async () => {
    const { container } = await dial();
    const h = handle();
    fireEvent.pointerDown(h, { clientX: 500, clientY: 400, pointerId: 1 });
    fireEvent.pointerMove(h, { clientX: 440, clientY: 370, pointerId: 1 });
    expect(container.querySelector(".orrery__legend").style.transform).toBe("translate(-60px, -30px)");
    fireEvent.pointerUp(h, { pointerId: 1 });
    // and it STAYS — a thing he moved that moves back is worse than one that never moved
    expect(JSON.parse(window.localStorage.getItem("sv-orrery-legend"))).toEqual({ dx: 60, dy: 30 });
  });

  it("a pointer move with no drag in progress does nothing — a hover over the handle must not nudge the key", async () => {
    const { container } = await dial();
    fireEvent.pointerMove(handle(), { clientX: 999, clientY: 999, pointerId: 1 });
    expect(container.querySelector(".orrery__legend").style.transform).toBe("translate(0px, 0px)");
  });

  it("DOUBLE-PRESS PUTS IT BACK — a draggable thing with no way home is a thing you can lose, and losing the key behind the dial is the state this change exists to end", async () => {
    const { container } = await dial();
    const h = handle();
    fireEvent.pointerDown(h, { clientX: 500, clientY: 400, pointerId: 1 });
    fireEvent.pointerMove(h, { clientX: 300, clientY: 200, pointerId: 1 });
    fireEvent.pointerUp(h, { pointerId: 1 });
    expect(container.querySelector(".orrery__legend").style.transform).not.toBe("translate(0px, 0px)");

    fireEvent.doubleClick(h);
    expect(container.querySelector(".orrery__legend").style.transform).toBe("translate(0px, 0px)");
    expect(window.localStorage.getItem("sv-orrery-legend")).toBeNull();
  });

  it("a stored position is restored on the next visit, and junk in storage falls back rather than throwing", async () => {
    window.localStorage.setItem("sv-orrery-legend", JSON.stringify({ dx: 120, dy: 48 }));
    const first = await dial();
    expect(first.container.querySelector(".orrery__legend").style.transform).toBe("translate(-120px, -48px)");
    first.unmount();

    window.localStorage.setItem("sv-orrery-legend", "{not json");
    const second = await dial();
    expect(second.container.querySelector(".orrery__legend").style.transform).toBe("translate(0px, 0px)");
  });
});

// ── CROSS-SCOPE REACHABILITY, THE OTHER DIRECTION AND THROUGH A FILTER ─────────────────────────
//
// `walks an edge across the ladder` above presses INWARD — a project concept's `is-a` into
// `system`. That is one direction of one claim clause, and an implementation that resolved an
// unscoped `to=` in the concept's own scope and a qualified one only upward would pass it. These
// press OUTWARD (system → project) and through a verb the reader has switched off, which are the
// two remaining ways "whatever scope it lives in" can be false while the dial looks right.
const OUTWARD = [
  concept("system", "claim", {
    label: "Claim",
    relations: [{ verb: "mentions", to: "concept:project:lynx:client", relationship: "the claim names the client" }],
  }),
  concept("project:lynx", "client", { label: "Client" }),
];

const outwardAnswer = {
  reachable: true,
  total: OUTWARD.length,
  returned: OUTWARD.length,
  scopes: [
    { name: "system", concepts: 1 },
    { name: "project:lynx", concepts: 1 },
  ],
  fields: FIELDS,
  concepts: OUTWARD,
  file: "/home/u/.autobot/context/concepts.json",
};

it("walks an edge OUTWARD across the ladder — a system concept's qualified target in a project scope is one press away, so reachability is a property of the address and not of which way the edge points", async () => {
  const { container } = await dial(outwardAnswer);
  fireEvent.click(container.querySelector('[data-node="system:claim"] .orrery__hit'));
  await screen.findByText("Claim");
  fireEvent.click([...container.querySelectorAll(".orrery-bloom__rel")].find((b) => b.textContent.includes("mentions")));
  await screen.findByText("Client");
  expect(container.querySelector(".orrery-bloom__addr").textContent).toBe("concept:project:lynx:client");
});

it("HIDING A VERB NEVER HIDES A CONCEPT — the edge leaves the drawing and stays pressable in the open card, because a reader thinning the graph has not said anything should become unreachable", async () => {
  const { container } = await dial(outwardAnswer);
  fireEvent.click([...container.querySelectorAll(".orrery__verb")].find((b) => b.textContent.startsWith("mentions")));
  expect(container.querySelectorAll("path.orrery__edge")).toHaveLength(0);

  fireEvent.click(container.querySelector('[data-node="system:claim"] .orrery__hit'));
  await screen.findByText("Claim");
  const rel = [...container.querySelectorAll(".orrery-bloom__rel")].find((b) => b.textContent.includes("mentions"));
  expect(rel).toBeTruthy();
  fireEvent.click(rel);
  await screen.findByText("Client");
  expect(container.querySelector(".orrery-bloom__addr").textContent).toBe("concept:project:lynx:client");
});
