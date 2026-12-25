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

const ready = async () => {
  render(<ConceptTable />);
  await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
};

test("IT IS A REGULAR TABLE — a header whose columns mean the same thing all the way down, one row per concept", async () => {
  await ready();
  const heads = screen.getAllByRole("columnheader").map((h) => h.textContent.trim());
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
  expect(screen.getByText(/the registry is fine, the filter is narrow/)).toBeInTheDocument();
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

test("WITH NO AGENT SELECTED THERE IS NO CLIFF COLUMN AND NO SECOND CALL — 'nobody is selected' is not 'loaded by nobody'", async () => {
  mockAgent = { concepts: jest.fn().mockResolvedValue(ANSWER), loadedRows: jest.fn().mockResolvedValue({}) };
  render(<ConceptTable />);
  await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
  const heads = screen.getAllByRole("columnheader").map((h) => h.textContent.trim());
  expect(heads).toEqual(["", "concept", "scope", "out", "in", "aliases"]);
  expect(mockAgent.loadedRows).not.toHaveBeenCalled();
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

// ── THE CLIFF ON EVERY ROW (his instruction, 2026-12-25) ───────────────────────────────────────
//
// *"take the fucking table rows from the loaded page that shows when it falls off a cliff and just
// integrate them into each row of the table that expands… The whole point is I want on the row, on
// each row, to have it."* Which reading, and which style, he left to me. So what is asserted here is
// not a look — it is that the four states stay four different things, that the column is honest
// about being per-agent, and that the set is NOT re-scoped by the agent (RFC-097 d2).

const TENANCY = {
  held: [{ id: "arc", scope: "system", run: "skill:rfc-authoring", heldAt: 1798130000000 }],
  touched: [
    { id: "objective", scope: "system", lost: true, dials: 2, by: "systemview-test" },
    { id: "client", scope: "project:systemlynx", lost: false, dials: 5, by: "systemview-test" },
  ],
};

const servingTenancy = (tenancy = TENANCY) => {
  mockAgent = {
    concepts: jest.fn().mockResolvedValue(ANSWER),
    loadedRows: jest.fn().mockResolvedValue(tenancy),
  };
};

const readyFor = async (agent = "systemview-test", props = {}) => {
  render(<ConceptTable agent={agent} {...props} />);
  await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
};

const cliffOf = (key) => {
  const cell = document.querySelector(`[data-key="${key}"] .ctbl__cliff .ctbl__ten`);
  return cell ? { cls: cell.className, text: cell.textContent.trim() } : null;
};

test("THE FOUR STATES STAY FOUR DIFFERENT THINGS — standing, lost at the cliff, touched, and not loaded at all", async () => {
  servingTenancy();
  await readyFor();
  await waitFor(() => expect(cliffOf("system/arc")).not.toBeNull());
  expect(cliffOf("system/arc").cls).toContain("ctbl__ten--standing");
  expect(cliffOf("system/objective").cls).toContain("ctbl__ten--lost");
  expect(cliffOf("project:systemlynx/client").cls).toContain("ctbl__ten--touched");
  expect(cliffOf("system/objective").text).toBe("lost at the cliff");
});

test("A CONCEPT IN NEITHER RECORD READS `not loaded` RATHER THAN BLANK — an absence stated beats an empty cell", async () => {
  servingTenancy({ held: [], touched: [] });
  await readyFor();
  await waitFor(() => expect(cliffOf("system/arc")).not.toBeNull());
  expect(cliffOf("system/arc").cls).toContain("ctbl__ten--none");
  expect(cliffOf("system/arc").text).toBe("not loaded");
});

test("STANDING WINS WHERE BOTH RECORDS NAME A CONCEPT — a concept sits in ONE group, and holding is the one that survives", async () => {
  servingTenancy({
    held: [{ id: "arc", scope: "system", run: "skill:x" }],
    touched: [{ id: "arc", scope: "system", lost: true, dials: 9 }],
  });
  await readyFor();
  await waitFor(() => expect(cliffOf("system/arc")).not.toBeNull());
  expect(cliffOf("system/arc").cls).toContain("ctbl__ten--standing");
  expect(cliffOf("system/arc").cls).not.toContain("--lost");
});

test("THE COLUMN SAYS WHOSE RECORD IT IS — a per-agent fact rendered as a property of the concept is a false provenance", async () => {
  servingTenancy();
  await readyFor("systemview-test");
  const heads = screen.getAllByRole("columnheader").map((h) => h.textContent.trim());
  expect(heads).toContain("loaded by systemview-test");
});

test("THE AGENT DOES NOT RE-SCOPE THE SET — RFC-097 d2 says this browser is not per-agent, and every concept is still listed", async () => {
  servingTenancy({ held: [], touched: [] });
  await readyFor();
  expect(screen.getAllByRole("row").filter((r) => r.classList.contains("ctbl__row"))).toHaveLength(3);
});

test("COMPACT SHOWS LESS — in the drawer the word collapses to its pip and survives in the label", async () => {
  servingTenancy();
  await readyFor("systemview-test", { compact: true });
  await waitFor(() => expect(cliffOf("system/objective")).not.toBeNull());
  expect(cliffOf("system/objective").text).toBe("");
  const cell = document.querySelector('[data-key="system/objective"] .ctbl__ten');
  expect(cell.getAttribute("aria-label")).toBe("lost at the cliff");
  expect(cell.querySelector(".ctbl__ten-pip")).toBeTruthy();
});

test("A CLIFF READ THAT FAILS LEAVES THE TABLE STANDING — the concepts are the surface, the tenancy is an annotation", async () => {
  mockAgent = {
    concepts: jest.fn().mockResolvedValue(ANSWER),
    loadedRows: jest.fn().mockRejectedValue(new Error("no")),
  };
  await readyFor();
  expect(screen.getAllByRole("row").filter((r) => r.classList.contains("ctbl__row"))).toHaveLength(3);
  expect(document.querySelector(".ctbl__cliff")).toBeNull();
});
