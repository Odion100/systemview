import React from "react";
import { render, fireEvent, screen, waitFor, within } from "@testing-library/react";
import ConceptTable from "./ConceptTable";

// HIS ASK, VERBATIM: *"a table of objects. That looks like rows that can be expanded. So they just
// say a concept and then you could expand them and see more… it's not enough to see the graph.
// You've got to also see a regular table."*
//
// So the assertions are about the two things only a TABLE can be wrong about — that a row collapses
// to the concept and expands to the whole record, and that the columns mean the same thing all the
// way down — plus the honesty rules this surface shares with the graph: a field that exists and is
// EMPTY still prints, a broken edge stays broken on screen, and the four unhappy answers the door
// can give never render as each other.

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

const FIELDS = ["id", "scope", "label", "body", "why", "docs", "from", "uses", "aliases", "relations", "observations", "at", "home"];

const edge = (verb, to, over = {}) => ({
  verb,
  to,
  relationship: `${verb} reads as a sentence`,
  why: "",
  target: null,
  refused: false,
  ...over,
});

const ARC = concept("system", "arc", [
  edge("has-part", "concept:objective", { target: { scope: "system", id: "objective" } }),
  edge("documents", "docs/API.md", { target: null, refused: true, relationship: "not an edge at all" }),
  edge("mirrors", "concept:ghost", { target: { scope: "system", id: "ghost" } }),
], { aliases: ["an arc", "objective set"], docs: ["corpus:how-we-work:arcs.md#What an arc is"] });

const OBJECTIVE = concept("system", "objective", []);
const CLIENT = concept("project:systemlynx", "client", [], { why: "", at: null });

const ANSWER = {
  reachable: true,
  total: 3,
  returned: 3,
  file: "/Users/x/.autobot/context/concepts.json",
  fields: FIELDS,
  scopes: [
    { name: "system", concepts: 2 },
    { name: "project:systemlynx", concepts: 1 },
  ],
  concepts: [ARC, OBJECTIVE, CLIENT],
};

const serve = (answer) => {
  mockAgent = { concepts: jest.fn().mockResolvedValue(answer) };
};

beforeEach(() => {
  serve(ANSWER);
});

// THE CITIZEN SPLIT (c-the-table-splits-by-citizen) made this surface THREE tables — definitions,
// memories, chunk records — so the single-table queries scope to the definitions part, which is
// where every kindless fixture row lands (silence means definition).
const defTable = () => document.querySelector(".ctbl__part--definition table");
const ready = async () => {
  render(<ConceptTable />);
  await waitFor(() => expect(defTable()).toBeInTheDocument());
};

test("IT IS A REGULAR TABLE — a header whose columns mean the same thing all the way down, one row per concept", async () => {
  await ready();
  const heads = within(defTable()).getAllByRole("columnheader").map((h) => h.textContent.trim());
  // NO TIME COLUMN — his instruction 2026-12-25, *"all the times, the two sets of times"*. Asserted
  // as the exact list rather than as a contains, so adding one back fails here.
  expect(heads).toEqual(["", "concept", "scope", "out", "in", "aliases"]);
  // three concepts, three rows — the header row is not one of them
  expect(screen.getAllByRole("row").filter((r) => r.classList.contains("ctbl__row"))).toHaveLength(3);
});

test("A ROW SAYS THE CONCEPT AND NOTHING MORE until it is expanded — the body is not in the collapsed row", async () => {
  await ready();
  expect(screen.queryByText("the body of arc")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Expand arc/ }));
  expect(screen.getByText("the body of arc")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Collapse arc/ }));
  expect(screen.queryByText("the body of arc")).toBeNull();
});

test("EXPANDING PRINTS EVERY FIELD THE DOOR SHIPS BUT TWO, and both exclusions are deliberate — including the fields that exist and are EMPTY, which is the distinction the cards were missing", async () => {
  await ready();
  fireEvent.click(screen.getByRole("button", { name: /Expand arc/ }));
  // every field except `relations`, which gets its own table below, and `at`, which went with the
  // times on his instruction. Driven off FIELDS so a field added upstream appears here by itself.
  for (const f of FIELDS.filter((x) => x !== "relations" && x !== "at")) {
    expect(document.querySelector(`[data-field="${f}"]`)).toBeTruthy();
  }
  // an empty list is drawn AS an empty list, never omitted and never confused with an unset scalar
  const uses = document.querySelector('[data-field="uses"]');
  expect(uses.className).toContain("ctbl__field--empty");
  expect(within(uses).getByText("declared, empty list")).toBeInTheDocument();
});

test("an unset SCALAR and an empty LIST say different things — one author wrote no value, the other wrote no entries", async () => {
  await ready();
  fireEvent.click(screen.getByRole("button", { name: /Expand client/ }));
  expect(within(document.querySelector('[data-field="why"]')).getByText("declared, no value")).toBeInTheDocument();
  expect(within(document.querySelector('[data-field="docs"]')).getByText("declared, empty list")).toBeInTheDocument();
});

test("A RELATION SHOWS ALL FOUR OF ITS ATTRIBUTES — including the `why` that nothing had ever rendered, which is why no live relation has one", async () => {
  await ready();
  fireEvent.click(screen.getByRole("button", { name: /Expand arc/ }));
  const relTable = document.querySelector(".ctbl__rel-table");
  const heads = within(relTable).getAllByRole("columnheader").map((h) => h.textContent.trim());
  expect(heads).toEqual(["verb", "to", "relationship", "why"]);
  // the empty why is PRESENT and faint, not absent
  expect(within(relTable).getAllByText("declared, no value").length).toBeGreaterThan(0);
});

test("THE THREE SHAPES OF BROKEN EDGE STAY THREE DIFFERENT THINGS — walkable, refused, and a well-formed address naming nothing", async () => {
  await ready();
  fireEvent.click(screen.getByRole("button", { name: /Expand arc/ }));
  // walkable: a button, because pressing it goes somewhere
  expect(screen.getByRole("button", { name: "concept:objective" })).toBeInTheDocument();
  // refused: the offending value survives on screen so he can see WHAT was refused
  expect(screen.getByText("docs/API.md")).toBeInTheDocument();
  expect(screen.getByText(/refused — not a concept address/)).toBeInTheDocument();
  // unresolved: a legal address for a concept that is not registered — not the same failure
  expect(screen.getByText(/naming no registered concept/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "concept:ghost" })).toBeNull();
});

test("WALKING AN EDGE OPENS THE TARGET WHERE IT SITS rather than navigating away — the row he came from stays on screen", async () => {
  await ready();
  fireEvent.click(screen.getByRole("button", { name: /Expand arc/ }));
  fireEvent.click(screen.getByRole("button", { name: "concept:objective" }));
  await waitFor(() => expect(screen.getByText("the body of objective")).toBeInTheDocument());
  // and the concept we walked FROM is still expanded — a trail, not a replacement
  expect(screen.getByText("the body of arc")).toBeInTheDocument();
});

test("IN-DEGREE IS COUNTED ACROSS THE WHOLE SET, because 'what points at me' does not exist in one concept's own record", async () => {
  await ready();
  const rows = screen.getAllByRole("row").filter((r) => r.classList.contains("ctbl__row"));
  const cells = (row) => within(row).getAllByRole("cell").map((c) => c.textContent.trim());
  const arcRow = rows.find((r) => r.dataset.key === "system/arc");
  const objRow = rows.find((r) => r.dataset.key === "system/objective");
  expect(cells(arcRow)[3]).toBe("3"); // out — every declared relation, broken ones included
  expect(cells(arcRow)[4]).toBe("0"); // in — nothing points at arc
  expect(cells(objRow)[4]).toBe("1"); // in — arc's has-part
});

test("a concept nothing points at and that points at nothing is MARKED as a row rather than hiding among its neighbours", async () => {
  await ready();
  const rows = screen.getAllByRole("row").filter((r) => r.classList.contains("ctbl__row"));
  const client = rows.find((r) => r.dataset.key === "project:systemlynx/client");
  expect(client.className).toContain("ctbl__row--unmoored");
  const arc = rows.find((r) => r.dataset.key === "system/arc");
  expect(arc.className).not.toContain("ctbl__row--unmoored");
});

test("the filter narrows rows and SAYS SO, and an empty result blames the filter rather than reading as an empty registry", async () => {
  await ready();
  fireEvent.change(screen.getByLabelText("Filter concepts"), { target: { value: "objective set" } });
  // matched on an ALIAS, not only on the name
  expect(screen.getAllByRole("row").filter((r) => r.classList.contains("ctbl__row"))).toHaveLength(1);

  fireEvent.change(screen.getByLabelText("Filter concepts"), { target: { value: "zzz-nothing" } });
  expect(screen.getByText(/The registry is fine — the filter or the scope chips are narrow/)).toBeInTheDocument();
});

test("hiding a scope is a state he can SEE — a hidden scope must not look like a scope that does not exist", async () => {
  await ready();
  const chip = screen.getByRole("button", { name: /^systemlynx/ });
  expect(chip).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(chip);
  expect(screen.getByRole("button", { name: /^systemlynx/ })).toHaveAttribute("aria-pressed", "false");
  expect(screen.getAllByRole("row").filter((r) => r.classList.contains("ctbl__row"))).toHaveLength(2);
});

test("NO DOOR ON THIS HUB is its own screen — not an empty table", async () => {
  mockAgent = {};
  render(<ConceptTable />);
  await waitFor(() => expect(screen.getByText(/No concepts door on this hub/)).toBeInTheDocument());
  expect(screen.queryByRole("table")).toBeNull();
});

test("A CALL THAT FAILED is its own screen — something answered, and it answered with an error", async () => {
  mockAgent = { concepts: jest.fn().mockRejectedValue(new Error("boom")) };
  render(<ConceptTable />);
  await waitFor(() => expect(screen.getByText(/the call failed/)).toBeInTheDocument());
});

test("AN UNREADABLE REGISTRY AND AN EMPTY ONE ARE DIFFERENT SCREENS — a surface that renders them identically is lying about one of them", async () => {
  serve({ ...ANSWER, reachable: false, total: 0, concepts: [], scopes: [] });
  render(<ConceptTable />);
  await waitFor(() => expect(screen.getByText(/could not be read/)).toBeInTheDocument());
  expect(screen.getByText(/knows nothing rather than knowing there is nothing/)).toBeInTheDocument();

  serve({ ...ANSWER, reachable: true, total: 0, concepts: [], scopes: [] });
  render(<ConceptTable />);
  await waitFor(() => expect(screen.getByText(/readable, and empty/)).toBeInTheDocument());
});

// NARROWED 2026-12-25, deliberately, when the cliff column added a SECOND read. What this test
// always meant is READ-ONLY — "it calls the one door" was how that was true at the time, not the
// guarantee itself. Asserting the mock had exactly one key would now forbid a second READER, which
// is not the thing worth forbidding. So the assertion is an allowlist: every verb this surface
// reaches for is named here, and anything else — above all anything write-shaped — fails.
const READS = ["concepts", "loadedRows"];

test("THE SURFACE IS A READER — every door it touches is on the read allowlist, however much of it is pressed", async () => {
  await ready();
  fireEvent.click(screen.getByRole("button", { name: /Expand arc/ }));
  fireEvent.click(screen.getByRole("button", { name: "expand all" }));
  fireEvent.click(screen.getByRole("button", { name: "collapse" }));
  fireEvent.click(screen.getByRole("button", { name: /^systemlynx/ }));
  fireEvent.change(screen.getByLabelText("Filter concepts"), { target: { value: "arc" } });
  for (const k of Object.keys(mockAgent)) expect(READS).toContain(k);
  const touched = Object.keys(mockAgent).filter((k) => mockAgent[k].mock && mockAgent[k].mock.calls.length);
  for (const k of touched) expect(READS).toContain(k);
  for (const call of mockAgent.concepts.mock.calls) expect(call[0]).toEqual({});
});


// ── CROSS-SCOPE REACHABILITY — RFC-097 c-every-concept-is-reachable ────────────────────────────
//
// The claim's load-bearing clause is the last one: *"pressing a relation's target lands on that
// concept, WHATEVER SCOPE IT LIVES IN."* The walk case above presses an edge whose target sits in
// the same scope as its source, and that is the half that cannot fail — the row is already drawn,
// already in the same section, already past every filter the source row is past. The cases below
// cross the ladder, in both directions, and pin the two things that can swallow such a walk in
// silence: a scope he has switched OFF, and a filter narrow enough to exclude the target. A
// reachable concept that quietly does not arrive is worse than one that was never drawn.
//
// The fixture mirrors the live registry's own cross-scope shape (read 2026-12-24: ten qualified
// cross-scope edges across three scopes, `system:claim --mentions--> concept:project:systemlynx:systemlynx`
// among them), so the addresses under test are the addresses that exist.
const LADDER = {
  ...ANSWER,
  total: 4,
  returned: 4,
  scopes: [
    { name: "system", concepts: 2 },
    { name: "project:systemlynx", concepts: 1 },
    { name: "agent:systemview-test", concepts: 1 },
  ],
  concepts: [
    concept("system", "claim", [
      edge("mentions", "concept:project:systemlynx:systemlynx", {
        target: { scope: "project:systemlynx", id: "systemlynx" },
      }),
    ]),
    concept("system", "objective", []),
    concept("project:systemlynx", "systemlynx", []),
    concept("agent:systemview-test", "the-hub", [
      edge("mentions", "concept:system:objective", { target: { scope: "system", id: "objective" } }),
    ]),
  ],
};

const ladder = async () => {
  serve(LADDER);
  await ready();
};

const openRows = () => screen.getAllByRole("row").filter((r) => r.classList.contains("ctbl__row--open"));

// THE SCOPE CHIP, NOT THE CONCEPT OF THE SAME NAME. `project:systemlynx` renders its chip as
// `systemlynx` and the fixture also holds a concept with that id, so an unscoped accessible-name
// query matches two controls and the test fails for a reason that has nothing to do with the claim.
// The collision is left standing deliberately — it is the live registry's own shape.
const scopeChip = (re) => within(document.querySelector(".ctbl__scopes")).getByRole("button", { name: re });

test("PRESSING AN EDGE OUT OF system LANDS ON THE TARGET IN ITS PROJECT SCOPE — the `to=` is an address and the walk resolves it across the ladder, which is the half a same-scope walk never exercises", async () => {
  await ladder();
  fireEvent.click(screen.getByRole("button", { name: /Expand claim/ }));
  fireEvent.click(screen.getByRole("button", { name: "concept:project:systemlynx:systemlynx" }));
  await waitFor(() => expect(screen.getByText("the body of systemlynx")).toBeInTheDocument());
  // and it landed on the row that really lives in the other scope, not on a same-named one here
  const landed = openRows().find((r) => r.dataset.key === "project:systemlynx/systemlynx");
  expect(landed).toBeTruthy();
  expect(within(landed).getAllByRole("cell")[2].textContent.trim()).toBe("systemlynx");
});

test("AND DOWN THE LADDER TOO — an agent-scoped concept's edge into `system` lands, so reachability is a property of the address and not of which way the edge happens to point", async () => {
  await ladder();
  fireEvent.click(screen.getByRole("button", { name: /Expand the-hub/ }));
  fireEvent.click(screen.getByRole("button", { name: "concept:system:objective" }));
  await waitFor(() => expect(screen.getByText("the body of objective")).toBeInTheDocument());
  const landed = openRows().find((r) => r.dataset.key === "system/objective");
  expect(landed).toBeTruthy();
  expect(within(landed).getAllByRole("cell")[2].textContent.trim()).toBe("system");
});

test("A SCOPE HE SWITCHED OFF CANNOT SWALLOW A WALK — pressing an edge into a hidden scope brings that scope back and lands, because an address that resolves and then shows nothing is the one failure a reader cannot see", async () => {
  await ladder();
  // switch the target's whole scope off first — the row it names is now not drawn at all
  fireEvent.click(scopeChip(/^systemlynx/));
  expect(screen.getAllByRole("row").filter((r) => r.classList.contains("ctbl__row"))).toHaveLength(3);

  fireEvent.click(screen.getByRole("button", { name: /Expand claim/ }));
  fireEvent.click(screen.getByRole("button", { name: "concept:project:systemlynx:systemlynx" }));
  await waitFor(() => expect(screen.getByText("the body of systemlynx")).toBeInTheDocument());
  // the scope chip is pressed again, so the un-hiding is a state he can SEE rather than a one-row exception
  expect(scopeChip(/^systemlynx/)).toHaveAttribute("aria-pressed", "true");
});

test("A NARROW FILTER CANNOT SWALLOW A WALK EITHER — the filter is dropped when an address is pressed, so a target excluded by the text in the box still arrives", async () => {
  await ladder();
  fireEvent.click(screen.getByRole("button", { name: /Expand claim/ }));
  // a filter that matches the SOURCE and excludes the target
  fireEvent.change(screen.getByLabelText("Filter concepts"), { target: { value: "claim" } });
  expect(screen.queryByText("the body of systemlynx")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "concept:project:systemlynx:systemlynx" }));
  await waitFor(() => expect(screen.getByText("the body of systemlynx")).toBeInTheDocument());
  expect(screen.getByLabelText("Filter concepts")).toHaveValue("");
});

// ── the row is the control (his catch, 2026-12-25) ──────────────────────────────────────────────
// *"you should be able to click the row to expand and should show the right cursor instead of just
// fucking clicking the fucking icon."* Two complaints in one sentence: the row did not respond, and
// nothing said it would. The second is CSS and is not testable here; the first is, and so is the
// trap it creates — a row handler plus two nested buttons toggles twice and lands back closed, which
// would read on screen as the press having done nothing at all.

test("CLICKING THE ROW EXPANDS IT — the glyph is an affordance, not the only target", async () => {
  await ready();
  const row = document.querySelector('[data-key="system/arc"]');
  expect(row).toBeTruthy();
  expect(screen.queryByText("the body of arc")).toBeNull();
  fireEvent.click(row);
  expect(screen.getByText("the body of arc")).toBeInTheDocument();
});

test("A PRESS ON THE GLYPH TOGGLES ONCE, not twice — the row handler must not fire behind it", async () => {
  await ready();
  const glyph = screen.getByRole("button", { name: /Expand arc/ });
  fireEvent.click(glyph);
  expect(screen.getByText("the body of arc")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Collapse arc/ }).getAttribute("aria-expanded")).toBe("true");
});

test("AND A PRESS ON THE NAME TOGGLES ONCE TOO — the same trap, the second nested button", async () => {
  await ready();
  const row = document.querySelector('[data-key="system/arc"]');
  fireEvent.click(row.querySelector(".ctbl__name-btn"));
  expect(screen.getByText("the body of arc")).toBeInTheDocument();
});

test("CLICKING AN EXPANDED ROW CLOSES IT — the row is a toggle, not a one-way open", async () => {
  await ready();
  const row = document.querySelector('[data-key="system/arc"]');
  fireEvent.click(row);
  expect(screen.getByText("the body of arc")).toBeInTheDocument();
  fireEvent.click(document.querySelector('[data-key="system/arc"]'));
  expect(screen.queryByText("the body of arc")).toBeNull();
});

// THE SECOND SET OF TIMES — the field inside the expansion, which is the one easy to put back by
// accident, because this surface's own standing rule is that every field the door ships gets
// printed. The exclusion is the exception to that rule and it is his, so it is asserted rather than
// left to a comment: *"you gotta get rid of the times, right? All the times, the two sets of times."*

test("THE `at` FIELD IS GONE FROM THE EXPANSION TOO — the door still ships it, this table has stopped reading it", async () => {
  await ready();
  fireEvent.click(screen.getByRole("button", { name: /Expand arc/ }));
  expect(document.querySelector('[data-field="at"]')).toBeNull();
  // and the door genuinely did ship it, so this is an exclusion rather than an absence upstream
  expect(FIELDS).toContain("at");
  expect(mockAgent.concepts).toHaveBeenCalled();
});

test("NO RENDERED TIMESTAMP ANYWHERE IN AN EXPANDED ROW — the fixture's `at` is a real ms value, so a leak would show", async () => {
  await ready();
  fireEvent.click(screen.getByRole("button", { name: /Expand arc/ }));
  const detail = document.querySelector(".ctbl__detail");
  expect(detail.textContent).not.toContain("1798130539687");
  expect(detail.textContent).not.toContain(new Date(1798130539687).toLocaleString());
});

// ── THE CLIFF IS NOT HERE, AND THAT IS THE CONTRACT NOW (his instruction, 2026-12-25) ─────────
//
// This block used to defend a per-agent CLIFF COLUMN on every row, asked for on 2026-12-25 and
// withdrawn the same day once he saw it: *"Nobody told you to put Cliff over here. Cliff is about
// what a particular agent has loaded."*
//
// IT IS A CATEGORY CALL AND NOT A LAYOUT ONE, which is why the cases are deleted rather than
// loosened: a concept does not fall off a cliff, an agent's hold on one does. The reading now has a
// page of its own, opened as a `cliff` document tab from the context drawer's icon. What this suite
// owes from here is the NEGATIVE — that the table makes no per-agent read, draws no per-agent
// column, and cannot be re-scoped by a caller that still hands it a selection.

const servingWithTenancyDoorOpen = () => {
  mockAgent = {
    concepts: jest.fn().mockResolvedValue(ANSWER),
    // The door is RIGHT THERE and answering. The assertion is that this surface does not call it —
    // a mock that rejected would prove nothing, because a surface which never calls and a surface
    // whose call failed both end with no column.
    loadedRows: jest.fn().mockResolvedValue({
      held: [{ id: "arc", scope: "system", run: "skill:rfc-authoring", heldAt: 1798130000000 }],
      touched: [{ id: "objective", scope: "system", lost: true, dials: 2, by: "systemview-test" }],
    }),
  };
};

test("THE TABLE NEVER ASKS FOR ONE AGENT'S TENANCY — the door answers, and this surface does not call it, because the set is not per-agent", async () => {
  servingWithTenancyDoorOpen();
  render(<ConceptTable />);
  await waitFor(() => expect(defTable()).toBeInTheDocument());
  expect(mockAgent.concepts).toHaveBeenCalled();
  expect(mockAgent.loadedRows).not.toHaveBeenCalled();
});

test("THERE IS NO CLIFF COLUMN AND NO PER-AGENT HEADER — the columns mean the same thing for every reader", async () => {
  servingWithTenancyDoorOpen();
  render(<ConceptTable />);
  await waitFor(() => expect(defTable()).toBeInTheDocument());
  const heads = within(defTable()).getAllByRole("columnheader").map((h) => h.textContent.trim());
  expect(heads).toEqual(["", "concept", "scope", "out", "in", "aliases"]);
  expect(document.querySelector(".ctbl__cliff")).toBeNull();
  expect(screen.queryByText(/loaded by/i)).toBeNull();
});

test("A CALLER THAT STILL PASSES AN AGENT CANNOT RE-SCOPE THE SET OR BRING THE COLUMN BACK — a stale prop must change nothing rather than half-work", async () => {
  servingWithTenancyDoorOpen();
  render(<ConceptTable agent="systemview-test" />);
  await waitFor(() => expect(defTable()).toBeInTheDocument());
  expect(screen.getAllByRole("row").filter((r) => r.classList.contains("ctbl__row"))).toHaveLength(3);
  expect(mockAgent.loadedRows).not.toHaveBeenCalled();
  expect(document.querySelector(".ctbl__cliff")).toBeNull();
});

// AND A FINDING STATED RATHER THAN A GREEN MANUFACTURED. `compact` only ever shaped the CLIFF CELL
// — `ConceptRows` reads it in exactly two places, both inside that cell — so with the cliff gone the
// prop changes nothing at all, and its one caller (the drawer's `<ConceptTable agent compact />`)
// was deleted in the same change. The first version of this case asserted a `.ctbl--compact` class
// that has never existed; it was a guess, it went red, and asserting a look that is now identical
// either way would have been a green that defends nothing.
//
// The prop is LEFT IN PLACE rather than removed, because deleting it is cleanup nobody asked for and
// a second change riding this one. What is asserted is the truth: compact or not, no row carries a
// tenancy cell, because there is no per-agent reading on this surface to shape.
test("COMPACT CHANGES NOTHING NOW, AND NEITHER SHAPE CARRIES A TENANCY CELL — the prop only ever shaped the cliff, which has left", async () => {
  servingWithTenancyDoorOpen();
  const plain = render(<ConceptTable />);
  await waitFor(() => expect(defTable()).toBeInTheDocument());
  const heads = () => within(defTable()).getAllByRole("columnheader").map((h) => h.textContent.trim());
  const plainHeads = heads();
  expect(document.querySelector(".ctbl__ten")).toBeNull();
  plain.unmount();

  render(<ConceptTable compact />);
  await waitFor(() => expect(defTable()).toBeInTheDocument());
  expect(heads()).toEqual(plainHeads);
  expect(document.querySelector(".ctbl__ten")).toBeNull();
  expect(document.querySelector(".ctbl__cliff")).toBeNull();
});

// ── THE CITIZEN SPLIT — c-the-table-splits-by-citizen (RFC-097) ────────────────────────────────
// The store holds three kinds of record under one roof (RFC-099), and one flat list made every
// memory read as a definition — measured live: 56 of 129 rows were memories and the head said
// "129 concepts". These pins are the claim: three parts, each row carrying its own nature's
// fields, and no part's population inflating another's.
describe("the table splits by citizen", () => {
  const KINDED = {
    ...ANSWER,
    total: 5,
    returned: 5,
    concepts: [
      ARC, // kindless — written before kind existed; silence means definition
      concept("system", "claim", [], { kind: "concept" }),
      concept("system", "a-lesson", [], { kind: "memory", by: "systemview-test", at: 1798200000000, pointer: "RFCs/RFC-100.md" }),
      concept("system", "another-lesson", [], { kind: "memory", by: "autobot", at: null }),
      concept("system", "a-passage", [], { kind: "chunk", pointer: "corpus:how-we-work:claims.md#What a claim is" }),
    ],
  };

  it("renders three parts with their own headings, and the head counts each population apart", async () => {
    serve(KINDED);
    render(<ConceptTable />);
    await waitFor(() => expect(defTable()).toBeInTheDocument());
    const parts = [...document.querySelectorAll(".ctbl__part")];
    expect(parts.map((p) => p.querySelector(".ctbl__part-word").textContent)).toEqual([
      "definitions",
      "memories",
      "chunk records",
    ]);
    expect(parts.map((p) => p.querySelector(".ctbl__part-count").textContent)).toEqual(["2", "2", "1"]);
    // the head line counts each citizen apart — a memory can never inflate the definitions count
    const head = document.querySelector(".ctbl__counts").textContent;
    expect(head).toContain("2 definitions");
    expect(head).toContain("2 memories");
    expect(head).toContain("1 chunk records");
  });

  it("a memory row carries its date and author where a definition carries aliases; a chunk row its address", async () => {
    serve(KINDED);
    render(<ConceptTable />);
    await waitFor(() => expect(defTable()).toBeInTheDocument());
    const memPart = document.querySelector(".ctbl__part--memory");
    expect(within(memPart).getAllByRole("columnheader").map((h) => h.textContent.trim())).toContain("when · by");
    const lesson = within(memPart).getAllByText("a-lesson")[0].closest("tr");
    expect(within(lesson).getByText("2026-12-25")).toBeInTheDocument();
    expect(within(lesson).getByText("systemview-test")).toBeInTheDocument();
    // an undated memory says so rather than inventing a moment
    const undated = within(memPart).getAllByText("another-lesson")[0].closest("tr");
    expect(within(undated).getByText("undated")).toBeInTheDocument();

    const chunkPart = document.querySelector(".ctbl__part--chunk");
    expect(within(chunkPart).getByText("corpus:how-we-work:claims.md#What a claim is")).toBeInTheDocument();
  });

  it("an empty chunk part says WHY it is empty — expected until somebody writes on a passage — and never reads as a filter result", async () => {
    serve(ANSWER); // no chunk rows at all
    render(<ConceptTable />);
    await waitFor(() => expect(defTable()).toBeInTheDocument());
    const chunkPart = document.querySelector(".ctbl__part--chunk");
    expect(within(chunkPart).getByText(/No passage has been written on/)).toBeInTheDocument();
  });

  it("a kind this table was never taught gets its OWN part rather than quietly joining the definitions", async () => {
    serve({
      ...ANSWER,
      concepts: [...ANSWER.concepts, concept("system", "a-stranger", [], { kind: "prophecy" })],
    });
    render(<ConceptTable />);
    await waitFor(() => expect(defTable()).toBeInTheDocument());
    const strange = document.querySelector(".ctbl__part--prophecy");
    expect(strange).toBeTruthy();
    expect(within(strange).getAllByText("a-stranger").length).toBeGreaterThan(0);
    // and the definitions count did not grow
    expect(document.querySelector(".ctbl__part--definition .ctbl__part-count").textContent).toBe("3");
  });
});
