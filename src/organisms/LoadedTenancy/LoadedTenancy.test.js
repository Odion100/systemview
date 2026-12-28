import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import LoadedTenancy from "./LoadedTenancy";
import { staleGauge } from "./gauge";

// WHAT THIS SURFACE OWES, AS OPPOSED TO WHAT THE DOOR OWES.
//
// `api/loadedRows.test.js` already pins the DATA: one group per concept, a re-dial refreshing
// rather than duplicating, the open moment read off the run id, three records failing
// independently, torn lines counted, and no score anywhere in the answer. None of that is re-tested
// here.
//
// What is only true of THIS surface is the argument its geometry makes: every row is drawn against
// ONE age axis, and whether a span reaches the NOW edge is read off `open`/`heldAt`/`updatedAt` and
// never off how old anything is. So the assertions below are about reach, about tone not moving
// when age moves, about the three unhappy answers being three different things PER RECORD, and
// about there being exactly one call in the folder and no write anywhere.

let mockAgent;
jest.mock("../../utils/hub", () => ({ getAgent: () => mockAgent }));

const NOW = 1798147076635;
const MIN = 60000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const held = (id, agoMs, over = {}) => ({
  kind: "concept",
  id,
  scope: "system",
  address: `concept:${id}`,
  run: "rmy21nfwx08",
  by: "systemview-test",
  heldAt: NOW - agoMs,
  heldForMs: agoMs,
  ...over,
});

const touched = (id, agoMs, over = {}) => ({
  kind: "concept",
  id,
  scope: "agent:systemview-test",
  address: `concept:agent:systemview-test:${id}`,
  by: "systemview-test",
  how: ["traverse"],
  at: NOW - agoMs,
  firstAt: NOW - agoMs,
  dials: 1,
  ageMs: agoMs,
  refreshed: false,
  ...over,
});

const skill = (name, openedAgoMs, over = {}) => ({
  kind: "skill",
  name,
  source: `skill:${name}`,
  run: `r${name}`,
  by: "systemview-test",
  session: "session:systemview-test:7225a2d7",
  openedAt: NOW - openedAgoMs,
  updatedAt: NOW - openedAgoMs + 5 * MIN,
  ageMs: openedAgoMs,
  done: 3,
  total: 7,
  open: true,
  ...over,
});

// THE CLIFF AS THE DOOR SHIPS IT, verified against the live answer 2026-12-24: a mark with its
// session, a count over the retained window, and the oldest ledger day still on disk. The DEFAULT
// here is the cost-absent row — autobot G-119 made the durable row keep the counts its event
// declared, so a row with none either predates that fix or had an event that arrived without them,
// and the row cannot tell which. `COST` below is the present case, which is now the ordinary one.
const cliffAt = (agoMs, over = {}) => ({
  at: NOW - agoMs,
  session: "7225a2d7-6b0c-4a1e-9d2f-1c3b5a7e9f04",
  agent: "systemview-test",
  agoMs,
  count: 34,
  trackedSince: "2026-12-10",
  cost: null,
  costAbsent: "this compaction row carries no token counts — it predates autobot G-119's fix, or its event arrived without them",
  ...over,
});

// THE COST AS G-119 SHIPS IT — three real numbers and a trigger, where `freed` is `pre − post` and
// is given BESIDE its inputs rather than instead of them. `costAbsent` is null whenever this is set:
// exactly one of the two is ever true of a row.
const COST = { preTokens: 164231, postTokens: 18044, freed: 146187, trigger: "manual" };

const answer = (over = {}) => ({
  agent: "systemview-test",
  since: null,
  now: NOW,
  held: [],
  touched: [],
  skills: [],
  counts: { held: 0, touched: 0, skills: 0, alsoHeld: 0, tornDialLines: 0 },
  sources: {
    holds: { file: "/home/x/.autobot/context/concept-holds.json", reachable: true, absent: true },
    dials: { file: "/home/x/.autobot/context/concept-usage.jsonl", reachable: true, absent: false, torn: 0 },
    runs: { dir: "/home/x/.autobot/worklists", reachable: true, absent: false },
    compactions: { dir: "/home/x/.autobot/logs", reachable: true, absent: false },
  },
  score: null,
  ...over,
});

const withCounts = (over) => {
  const a = answer(over);
  a.counts = {
    held: a.held.length,
    touched: a.touched.length,
    skills: a.skills.length,
    alsoHeld: a.counts.alsoHeld || 0,
    tornDialLines: a.counts.tornDialLines || 0,
    // Counted the way the door counts it — across touched AND skills — so a fixture can never
    // claim a census the rows under it do not support.
    lost: [...a.touched, ...a.skills].filter((r) => r.lost).length,
    ...(over.counts || {}),
  };
  return a;
};

// THE SHAPE HE WILL ACTUALLY SEE FIRST, measured on the live records 2026-12-24: the holds file is
// absent, touched concepts is one row, and the runs are the populated band — five, one of them
// twenty days old and still open. A surface that only looks right when full is wrong on day one.
const LIVE = withCounts({
  held: [],
  touched: [touched("peer-session", 26 * MIN)],
  skills: [
    skill("gap-processing", 19 * MIN, { done: 6, total: 6, open: false, updatedAt: NOW - 10 * MIN }),
    skill("context-maintenance", 28 * MIN, { done: 10, total: 10, open: false, updatedAt: NOW - 24 * MIN }),
    skill("rfc-execution", 50 * MIN, { done: 3, total: 7, open: true }),
    skill("arc-planning", 20 * DAY + 3 * HOUR, { done: 3, total: 5, open: true }),
  ],
});

// Every write-looking verb the Agent module carries alongside the one door, so "no write path exists
// from this surface" is an assertion and not a reading.
const hubWith = (loadedRows) => ({
  loadedRows,
  // λ's home (RFC-100 slice 7): the mount reads it, a dial turn writes through it. The default
  // world is the common one — the file absent, so no λ arrives and the seed stands.
  staleness: jest.fn().mockResolvedValue({ file: "/h/staleness.json", reachable: true, absent: true }),
  concepts: jest.fn(),
  documentsRegistry: jest.fn(),
  remember: jest.fn(),
  forget: jest.fn(),
  hold: jest.fn(),
  drop: jest.fn(),
});

const mount = async (payload = LIVE, props = {}) => {
  mockAgent = hubWith(jest.fn().mockResolvedValue(payload));
  const r = render(<LoadedTenancy agent="systemview-test" {...props} />);
  await waitFor(() => expect(r.container.querySelector(".lt-ruler")).toBeTruthy());
  return r;
};

const laneNamed = (container, name) =>
  [...container.querySelectorAll(".lt-lane")].find((l) => l.querySelector(".lt-lane__name").textContent === name);
const spanIn = (l) => l.querySelector(".lt-span");
const pctOf = (el, prop) => parseFloat((el.getAttribute("style") || "").match(new RegExp(`${prop}:\\s*([\\d.]+)%`))[1]);

afterEach(() => {
  jest.useRealTimers();
  // The λ dial persists itself — a value one test turned must not become another test's default.
  window.localStorage.clear();
});

// ── the ledger, on the data that actually exists ──────────────────────────────────────────────
describe("the ledger on the lopsided records he has today", () => {
  // CLAIM `c-the-rows-show-both-layers`, its first clause: held BESIDE touched, "each reading as
  // loaded". The surface word is the load-bearing part — one word over both registers is what makes
  // them two readings of ONE context rather than two features that happen to share a page.
  it("stands both registers under the ONE surface word, each saying its own nature in words — held and touched are two readings of one context, not two features", async () => {
    const { container } = await mount();
    expect(container.querySelector(".lt-head__loaded").textContent).toBe("Loaded context");
    const standing = container.querySelector(".lt-register--standing");
    const mortal = container.querySelector(".lt-register--mortal");
    // Both INSIDE the one surface the word heads, not siblings of it.
    expect(container.querySelector(".lt").contains(standing)).toBe(true);
    expect(container.querySelector(".lt").contains(mortal)).toBe(true);
    // ...and each half states its own failure mode, rather than leaving the difference to a tone.
    expect(standing.textContent).toContain("the standing half");
    expect(mortal.textContent).toContain("the mortal half");
  });

  // THE NAMES THE PLANNING ROOM LANDED (2026-12-25, the window-half tasks block), the mortal half
  // RENAMED BY HIS WORD 2026-12-26: it reads LOADED CONTEXT — "context in the table below is
  // showing everything that's loaded over time; the other ones are actually being tracked: skills,
  // relevant concepts" — and the page head reads LOADED CONTEXT with it. That amendment un-struck
  // "loaded context" from the 2025-12-25 struck list; the other struck names for the set stay
  // struck. The discipline is unchanged: every register is named in the word AND in the label a
  // screen reader hears, because a register named only in a visual span is named for some readers
  // only.
  //
  // AND THE PROPERTY-NOT-MECHANISM SENTENCE SURVIVES THE RENAME: the standing half states what is
  // TRUE of the layer — it stands while the run is open and survives a compaction — never how it is
  // delivered, so a commit that changes the delivery cadence cannot falsify it.
  it("names the standing half RELEVANT CONTEXT and the mortal half LOADED CONTEXT, carrying none of the still-struck names", async () => {
    const { container } = await mount();
    const standing = container.querySelector(".lt-register--standing");
    const mortal = container.querySelector(".lt-register--mortal");

    expect(standing.querySelector(".lt-register__word").textContent).toBe("relevant concepts");
    expect(standing.getAttribute("aria-label")).toBe("relevant concepts — the standing half");

    expect(mortal.querySelector(".lt-register__word").textContent).toBe("loaded context");
    expect(mortal.getAttribute("aria-label")).toBe("loaded context — the mortal half");

    // THE PROPERTY, not the mechanism — true today and true after delivery moves to the moments.
    expect(standing.textContent).toContain("it stands for as long as its run is open, and it survives a compaction");

    const page = container.querySelector(".lt").textContent;
    for (const struck of ["the held set", "loop context", "composed loop context"])
      expect(page).not.toContain(struck);
  });

  // THE SKILLS LEFT THE MORTAL REGISTER (the tasks block's third rename). A skill run is not a
  // dialed concept — it is a procedure absorbed whole, whose run record survives the compaction
  // that kills its prose — and filing it under the concepts' head made two kinds of thing read as
  // one. It is now its own group, LOADED SKILLS, standing directly beside relevant concepts; what a
  // skill ROW shows did not change, which the facts assertions below pin.
  it("stands the skills in their own `loaded skills` group, beside relevant concepts and OUTSIDE the context register", async () => {
    const { container } = await mount();
    const skills = container.querySelector(".lt-register--skills");
    expect(skills).toBeTruthy();
    expect(skills.getAttribute("aria-label")).toBe("loaded skills");
    expect(skills.querySelector(".lt-register__word").textContent).toBe("loaded skills");

    // The skills band moved WITH its group — in the new register, out of the mortal one.
    expect(skills.querySelector(".lt-band--skills")).toBeTruthy();
    expect(container.querySelector(".lt-register--mortal .lt-band--skills")).toBeFalsy();
    expect(container.querySelector(".lt-register--mortal .lt-band--concepts")).toBeTruthy();

    // DIRECTLY ADJACENT to relevant concepts — the two groups that survive a compaction stand
    // together, and nothing sits between them.
    expect(container.querySelector(".lt-register--standing").nextElementSibling).toBe(skills);

    // And a skill row says exactly what it said before the move: the rename moved rendering,
    // never content.
    expect(skills.querySelectorAll(".lt-lane")).toHaveLength(4);
    expect(laneNamed(container, "rfc-execution").textContent).toContain("open — still being walked");
    expect(laneNamed(container, "rfc-execution").textContent).toContain("3/7 steps");
    expect(laneNamed(container, "gap-processing").textContent).toContain("closed");
  });

  it("an ABANDONED run wears the honest word, never 'still being walked'", async () => {
    // His catch on his own band: the only skill row it could show was a 22-day-old abandoned run
    // reading 'open — still being walked'. Abandoned is declared, not inferred — the door ships
    // it off the status grammar — and it outranks open in the fact line.
    const { container } = await mount(
      withCounts({ skills: [skill("left-where-it-stopped", 55 * MIN, { open: true, abandoned: true })] }),
    );
    const lane = laneNamed(container, "left-where-it-stopped");
    expect(lane.textContent).toContain("abandoned — left where it stopped");
    expect(lane.textContent).not.toContain("still being walked");
  });

  it("renders both registers and every band even when two of the three are near empty", async () => {
    const { container } = await mount();
    expect(container.querySelector(".lt-register--standing")).toBeTruthy();
    expect(container.querySelector(".lt-register--mortal")).toBeTruthy();
    // The held band is EMPTY and still finished: it states what its record said.
    expect(container.querySelectorAll(".lt-band--held .lt-lane")).toHaveLength(0);
    expect(container.querySelector(".lt-band--held .lt-record--absent")).toBeTruthy();
    expect(container.querySelectorAll(".lt-band--concepts .lt-lane")).toHaveLength(1);
    expect(container.querySelectorAll(".lt-band--skills .lt-lane")).toHaveLength(4);
  });

  it("draws every band against ONE ruler, so the two halves are compared and not merely listed", async () => {
    const { container } = await mount();
    // One ruler on the surface, and its ticks are cast over every band that has lanes.
    expect(container.querySelectorAll(".lt-ruler")).toHaveLength(1);
    const ticks = [...container.querySelectorAll(".lt-tick")].map((t) => t.textContent);
    expect(ticks[ticks.length - 1]).toBe("now");
    const grids = [...container.querySelectorAll(".lt-grid")];
    expect(grids).toHaveLength(2); // the two bands that have lanes
    for (const g of grids) expect(g.querySelectorAll(".lt-grid__line")).toHaveLength(ticks.length);
  });

  it("keeps the working session legible even though one run has been open twenty days", async () => {
    const { container } = await mount();
    const at = (name) => pctOf(spanIn(laneNamed(container, name)), "left");
    // The ancient run is the leftmost thing on the track, which is the fact.
    expect(at("arc-planning")).toBeLessThan(at("rfc-execution"));
    // AND the session does not collapse behind it. Nineteen minutes and fifty minutes are 0.08% of
    // the track apart on a linear axis — one pixel, over the band that is all he has today.
    expect(at("gap-processing") - at("rfc-execution")).toBeGreaterThan(4);
  });
});

// ── THE ARGUMENT THE GEOMETRY MAKES ───────────────────────────────────────────────────────────
describe("reaching the now edge is the standing/mortal distinction, drawn", () => {
  it("a held row and an open run reach the edge; a closed run and a dial do not", async () => {
    const { container } = await mount(
      withCounts({
        held: [held("claim", 3 * HOUR)],
        touched: [touched("peer-session", 4 * MIN)],
        skills: [skill("rfc-execution", 2 * HOUR, { open: true }), skill("gap-processing", 90 * MIN, { open: false })],
      }),
    );
    const reach = (name) => spanIn(laneNamed(container, name)).getAttribute("data-reaches-now");
    expect(reach("claim")).toBe("yes");
    expect(reach("rfc-execution")).toBe("yes");
    expect(reach("gap-processing")).toBe("no");
    expect(reach("peer-session")).toBe("no");
  });

  it("and only a span that reaches it is given a now-edge cap", async () => {
    const { container } = await mount(
      withCounts({ held: [held("claim", 3 * HOUR)], skills: [skill("gap-processing", 90 * MIN, { open: false })] }),
    );
    expect(spanIn(laneNamed(container, "claim")).querySelector(".lt-span__edge")).toBeTruthy();
    expect(spanIn(laneNamed(container, "claim")).querySelector(".lt-span__last")).toBeFalsy();
    expect(spanIn(laneNamed(container, "gap-processing")).querySelector(".lt-span__edge")).toBeFalsy();
    expect(spanIn(laneNamed(container, "gap-processing")).querySelector(".lt-span__last")).toBeTruthy();
  });

  it("a single dial is a POINT and a re-dialed one gains a span back to its first touch", async () => {
    const { container } = await mount(
      withCounts({
        touched: [
          touched("once", 10 * MIN),
          touched("again", 10 * MIN, { firstAt: NOW - 90 * MIN, dials: 4, refreshed: true }),
        ],
      }),
    );
    const once = spanIn(laneNamed(container, "once"));
    const again = spanIn(laneNamed(container, "again"));
    expect(once.className).toContain("lt-span--point");
    expect(again.className).not.toContain("lt-span--point");
    expect(pctOf(again, "width")).toBeGreaterThan(0);
    // And the refresh is said in words as well as drawn, because `refreshed` is one of the raw facts.
    expect(laneNamed(container, "again").textContent).toContain("4 dials");
    // The refresh AND the entry moment it refreshed from — the claim asks for "when it entered" and
    // "whether a re-dial refreshed it", and on a re-dialed row the two are one string.
    expect(laneNamed(container, "again").textContent).toContain("re-dialed · first 1h 30m ago");
    expect(laneNamed(container, "once").textContent).not.toContain("re-dialed");
  });

  // THE FLOOR IS `atoms/meterWidth`'s AND IT IS WIRED. Measured on the live records: a run opened
  // 1h27m ago and closed 1h23m ago is 0.46% of the track — under three pixels, which says nothing
  // about something that is not nothing. And zero stays zero: a single dial has no extent.
  it("a span too narrow to see gets the shared segment floor, and a point does not", async () => {
    const { container } = await mount(
      withCounts({
        touched: [touched("once", 10 * MIN)],
        skills: [skill("brief", 87 * MIN, { open: false, updatedAt: NOW - 83 * MIN }), skill("long", 20 * DAY, { open: true })],
      }),
    );
    const brief = spanIn(laneNamed(container, "brief"));
    expect(pctOf(brief, "width")).toBeLessThan(1);
    expect(brief.style.minWidth).toBe("10px");
    expect(spanIn(laneNamed(container, "once")).style.minWidth).toBe("0");
  });

  it("a row the record left undated is said to be undated, never placed at zero", async () => {
    const { container } = await mount(
      withCounts({ held: [held("ghost", 0, { heldAt: null, heldForMs: null })], skills: [skill("nameless", 0, { ageMs: null, openedAt: null })] }),
    );
    expect(laneNamed(container, "ghost").querySelector(".lt-lane__undated")).toBeTruthy();
    expect(spanIn(laneNamed(container, "ghost"))).toBeFalsy();
    expect(laneNamed(container, "ghost").textContent).toContain("no entry moment recorded");
    expect(laneNamed(container, "nameless").textContent).toContain("run id carries no open moment");
  });
});

// ── THE CLIFF (RFC-097 slice 3, claim `c-the-cliff-greys-the-cost`) ───────────────────────────
//
// In THIS variation the cliff is a rule across the ledger, so what it owes is geometric as well as
// verbal: the rule falls at the compaction's own age, the mortal rows left of it grey, the standing
// rows cross it, and the four facts that must not be flattened each have their own sentence.
describe("the cliff is a rule across the ledger, and the grey is what it cost", () => {
  // 30m cliff: a 50m dial and a 55m run entered BEFORE it, a 10m dial after. Marked the way the
  // door marks them — `lost` is its field, and this surface never recomputes it.
  const COMPACTED = withCounts({
    held: [held("claim", 6 * HOUR)],
    touched: [touched("before", 50 * MIN, { lost: true }), touched("after", 10 * MIN, { lost: false })],
    skills: [
      skill("rfc-execution", 55 * MIN, { open: true, lost: true }),
      skill("gap-processing", 12 * MIN, { open: false, updatedAt: NOW - 2 * MIN, lost: false }),
    ],
    cliff: cliffAt(30 * MIN),
    sources: {
      holds: { file: "/h", reachable: true, absent: false },
      dials: { file: "/d", reachable: true, absent: false, torn: 0 },
      runs: { dir: "/r", reachable: true, absent: false },
      compactions: { dir: "/l", reachable: true, absent: false },
    },
  });

  it("drops the rule through every band at the compaction's own age, and it is not a gridline", async () => {
    const { container } = await mount(COMPACTED);
    const rules = [...container.querySelectorAll(".lt-grid .lt-cliff__rule")];
    // One per band that has lanes — the standing register included, which is the point.
    expect(rules).toHaveLength(3);
    const lefts = rules.map((r) => pctOf(r, "left"));
    expect(new Set(lefts).size).toBe(1); // one axis, one rule, one position
    // A gridline is a named duration and the rule is an EVENT. The count of gridlines is untouched.
    const ticks = container.querySelectorAll(".lt-tick").length;
    for (const g of container.querySelectorAll(".lt-grid")) {
      expect(g.querySelectorAll(".lt-grid__line")).toHaveLength(ticks);
    }
  });

  it("and the rule falls exactly where the greying divides — at it is grey, right of it is not", async () => {
    const { container } = await mount(COMPACTED);
    const rule = pctOf(container.querySelector(".lt-grid .lt-cliff__rule"), "left");
    const at = (name) => pctOf(spanIn(laneNamed(container, name)), "left");
    // WINDOW SPACE: the cliff IS the left edge (p = 0), and a pre-cliff entry sits AT it — "a
    // fact rather than a clamp artifact: the boundary re-delivers what survives it, so a
    // standing row's window-life began at the rule whatever its first acquaintance says"
    // (clocks.js's own doctrine, now this axis's too). The grey is still the door's `lost`.
    expect(rule).toBe(0);
    expect(at("before")).toBe(rule);
    expect(at("after")).toBeGreaterThan(rule);
    expect(spanIn(laneNamed(container, "before")).getAttribute("data-lost")).toBe("yes");
    expect(spanIn(laneNamed(container, "after")).getAttribute("data-lost")).toBe("no");
    expect(laneNamed(container, "before").className).toContain("lt-lane--lost");
    expect(laneNamed(container, "after").className).not.toContain("lt-lane--lost");
    expect(spanIn(laneNamed(container, "before")).className).toContain("lt-span--lost");
  });

  it("the grey rows say how to get each kind back, which is what makes them a re-dial list", async () => {
    const { container } = await mount(COMPACTED);
    expect(laneNamed(container, "before").textContent).toContain("a re-dial reloads it");
    expect(laneNamed(container, "rfc-execution").textContent).toContain("the run resumes, its prose does not");
    expect(laneNamed(container, "after").textContent).not.toContain("lost at the cliff");
    // and the count the grey is there to make visible is said out loud
    expect(container.querySelector(".lt-census--lost").textContent).toContain("2 lost at the cliff");
  });

  // FACT 3 — A HELD ROW CANNOT BE LOST, and the asymmetry is the feature. The rule crosses the
  // standing register and nothing in it greys, because holding is HOW a dial survives a compaction.
  it("a held row crosses the rule, greys nothing, and carries no `lost` field at all", async () => {
    const { container } = await mount(COMPACTED);
    const claim = laneNamed(container, "claim");
    expect(claim.className).not.toContain("lt-lane--lost");
    // Not "no" — ABSENT. "No" would answer a question the standing half does not have.
    expect(spanIn(claim).hasAttribute("data-lost")).toBe(false);
    expect(spanIn(claim).getAttribute("data-reaches-now")).toBe("yes");
    fireEvent.click(claim.querySelector(".lt-lane__press"));
    expect([...container.querySelectorAll(".lt-detail dt")].map((d) => d.textContent)).not.toContain("lost");
    expect(container.querySelector(".lt-register--standing").textContent).toContain("greys nothing in it");
  });

  // FACT 4 — A SKILL GREYS ON ITS OPEN MOMENT EVEN WITH ITS RUN STILL OPEN. Two facts, two marks,
  // neither collapsed into the other: the span is grey AND flush to the now edge.
  it("an open run can be grey and still reach the now edge", async () => {
    const { container } = await mount(COMPACTED);
    const span = spanIn(laneNamed(container, "rfc-execution"));
    expect(span.getAttribute("data-reaches-now")).toBe("yes");
    expect(span.getAttribute("data-lost")).toBe("yes");
    expect(span.querySelector(".lt-span__edge")).toBeTruthy();
    expect(laneNamed(container, "rfc-execution").textContent).toContain("open — still being walked");
  });

  // THE MUTATION THAT WOULD MATTER: greying by comparing an age to the cliff instead of reading the
  // door's boolean. On this payload the OLDER row is not lost and the NEWER one is — only a surface
  // that copies the field gets this right, and a surface that computes it gets it exactly backwards.
  it("greys off the door's `lost` field and never off how old a row is", async () => {
    const { container } = await mount(
      withCounts({
        touched: [touched("old", 3 * HOUR, { lost: false }), touched("recent", 2 * MIN, { lost: true })],
        cliff: cliffAt(30 * MIN),
      }),
    );
    expect(laneNamed(container, "old").className).not.toContain("lt-lane--lost");
    expect(laneNamed(container, "recent").className).toContain("lt-lane--lost");
  });

  // FACT 2a — THE COST IS ABSENT FROM THE ROW, NOT FROM THE RECORD, and that is a different
  // sentence from the one this used to say. Since autobot G-119 the record keeps the counts, so a
  // row with none has none for one of two reasons it cannot tell apart — the door's own words carry
  // that, printed rather than paraphrased, and no number is invented to stand in for them.
  it("says the absence is this ROW's and not the record's, in the door's own words", async () => {
    const { container } = await mount(COMPACTED);
    const cost = container.querySelector(".lt-cliff__cost");
    expect(cost.textContent).toContain("not on this row");
    expect(cost.textContent).toContain("The record CAN carry it");
    // the two reasons, neither picked
    expect(cost.textContent).toContain("predates autobot G-119's fix, or its event arrived without them");
    expect(cost.textContent).not.toMatch(/\d[\d,]*\s*(tokens|freed|before|after)/);
    // and nothing in the census claims a figure the row did not carry
    expect(container.querySelector(".lt-census--freed")).toBeFalsy();
  });

  // FACT 2b — THE COST IS PRESENT. This is the fixture that did not exist, and its absence is why a
  // green suite hid `<b>{String(cliff.cost)}</b>` rendering `[object Object]` on his screen.
  it("renders the three real numbers, keeps `freed` beside its two inputs, and names the trigger", async () => {
    const { container } = await mount(withCounts({ ...COMPACTED, cliff: cliffAt(30 * MIN, { cost: COST, costAbsent: null }) }));
    const cost = container.querySelector(".lt-cliff__cost").textContent;
    expect(cost).not.toContain("[object Object]");
    // all three, so the subtraction can be redone — the difference alone would not be checkable
    expect(cost).toContain("164,231");
    expect(cost).toContain("18,044");
    expect(cost).toContain("146,187");
    // his trim, 2026-12-26: the top SHOWS — facts separated by dots, no article. The doctrine
    // sentences live in the legend now, so the pin here is the facts and their adjacency only.
    expect(cost).toContain("before");
    expect(cost).toContain("after");
    expect(cost).toContain("freed");
    // the trigger is a different fact about the same event and is not dropped
    expect(cost).toContain("manual");
    expect(cost).not.toContain("not on this row");
  });

  // WHERE IT GOES, WHICH IS A DECISION AND NOT AN ACCIDENT. A cost is a magnitude, the axis carries
  // positions; so the headline figure stands in the census beside the row count — the same cost in
  // its other unit — and nothing is hung off the rule.
  it("puts the headline figure in the census beside `lost at the cliff`, and nothing new on the axis", async () => {
    const { container } = await mount(withCounts({ ...COMPACTED, cliff: cliffAt(30 * MIN, { cost: COST, costAbsent: null }) }));
    const freed = container.querySelector(".lt-head__census .lt-census--freed");
    expect(freed).toBeTruthy();
    expect(freed.textContent).toContain("146,187");
    expect(freed.textContent).toContain("tokens freed");
    // the axis strip is still only the moment: one marker, one rule per band, no token count on it
    expect(container.querySelector(".lt-cliff__track").textContent).toBe("30m ago");
    expect(container.querySelectorAll(".lt-cliff__track .lt-census--freed")).toHaveLength(0);
  });

  // A GENUINE ZERO IS A NUMBER. A compaction that freed nothing is a real answer and must not read
  // as a row that carried no counts — `cost.freed && …` anywhere in this view would do exactly that.
  it("renders an all-zero cost as zero and never as absent", async () => {
    const { container } = await mount(
      withCounts({
        ...COMPACTED,
        cliff: cliffAt(30 * MIN, { cost: { preTokens: 0, postTokens: 0, freed: 0, trigger: "auto" }, costAbsent: null }),
      }),
    );
    const cost = container.querySelector(".lt-cliff__cost").textContent;
    expect(cost).toContain("0 before");
    expect(cost).toContain("0 after");
    expect(cost).toContain("0 freed");
    expect(cost).not.toContain("not on this row");
    // and no em-dash standing where a figure belongs — that is what an unsaid field looks like
    expect(cost).not.toMatch(/—\s*(before|after|freed)/);
    // the census says zero out loud too, rather than vanishing
    expect(container.querySelector(".lt-census--freed").textContent).toContain("0 tokens freed");
    // and the other trigger reads as the other fact
    expect(cost).toContain("auto");
  });

  it("says when and in which session, because the mark is attributable", async () => {
    const { container } = await mount(COMPACTED);
    const reads = container.querySelector(".lt-cliff__reads").textContent;
    expect(reads).toContain("7225a2d7");
    expect(reads).toContain("34 marks retained");
    expect(reads).toContain("2026-12-10");
    expect(container.querySelector(".lt-cliff__at").textContent).toContain("30m ago");
  });

  it("names its record, and shows its path under the same toggle as the other three", async () => {
    const { container } = await mount(COMPACTED);
    expect(container.querySelector(".lt-cliff__record").textContent).toContain("the call ledger");
    expect(container.querySelector(".lt-cliff .lt-band__path")).toBeFalsy();
    fireEvent.click(screen.getByRole("button", { name: "records" }));
    expect(container.querySelector(".lt-cliff .lt-band__path").textContent).toBe("/l");
  });

  // WINDOW SPACE: the cliff is not ON the chart — it IS the chart's left edge. However old the
  // compaction, the window it opened starts at 0%, and every row on screen sits to the right of
  // it by construction. (The widen-the-axis behaviour this pin used to hold belongs to the
  // time-axis fallback, which only draws when there is no cliff — and with no cliff there is no
  // rule to place.)
  it("the cliff is the left edge whatever its age — rows sit inside the window it opened", async () => {
    const { container } = await mount(
      withCounts({ touched: [touched("after", 4 * MIN, { lost: false })], cliff: cliffAt(3 * DAY) }),
    );
    const rule = pctOf(container.querySelector(".lt-grid .lt-cliff__rule"), "left");
    expect(rule).toBe(0);
    expect(pctOf(spanIn(laneNamed(container, "after")), "left")).toBeGreaterThan(rule);
  });

  it("and says so when the `since` floor is newer than the cliff, because then nothing CAN grey", async () => {
    const { container } = await mount(
      withCounts({ touched: [touched("after", 4 * MIN, { lost: false })], cliff: cliffAt(3 * DAY) }),
    );
    expect(container.querySelector(".lt-cliff__floor")).toBeFalsy(); // `all` applies no floor
    fireEvent.click(screen.getByRole("button", { name: "1h" }));
    await waitFor(() => expect(container.querySelector(".lt-cliff__floor")).toBeTruthy());
    expect(container.querySelector(".lt-cliff__floor").textContent).toContain("That is the window, not the compaction");
  });
});

// ── FACT 1 — THE TWO WAYS THERE IS NO CLIFF, AND THEY ARE NOT ONE WAY ──────────────────────────
// The ledger keeps 14 days and drops a swept day whole, so an agent that compacted three weeks ago
// reads exactly like one that never has. `trackedSince` is the only thing that tells them apart,
// and "never compacted" is a sentence this surface is not entitled to say.
describe("no cliff is three different answers", () => {
  it("no mark inside the retained window reads as `none since` its oldest day, never as never", async () => {
    const { container } = await mount(
      withCounts({ touched: [touched("peer-session", 4 * MIN)], cliff: cliffAt(0, { at: null, agoMs: null, count: 0, session: null, agent: null }) }),
    );
    const text = container.querySelector(".lt-cliff").textContent;
    expect(text).toContain("NOT the same fact as never having compacted");
    expect(text).toContain("none since 2026-12-10");
    expect(text).toContain("no rule to draw");
    expect(container.querySelector(".lt-grid .lt-cliff__rule")).toBeFalsy();
    // and no census number, because "0 lost" beside no mark reads as a compaction that cost nothing
    expect(container.querySelector(".lt-census--lost")).toBeFalsy();
  });

  it("no ledger day on disk at all says it cannot tell the two apart, and picks neither", async () => {
    const { container } = await mount(
      withCounts({ cliff: cliffAt(0, { at: null, agoMs: null, count: 0, trackedSince: null, session: null }) }),
    );
    const text = container.querySelector(".lt-cliff").textContent;
    expect(text).toContain("cannot tell never-compacted from");
    expect(text).not.toContain("none since");
  });

  it("an unreadable ledger is a third thing, and says nothing below it survived anything", async () => {
    const { container } = await mount(
      withCounts({
        touched: [touched("peer-session", 4 * MIN)],
        cliff: cliffAt(0, { at: null, agoMs: null, count: 0, trackedSince: null, session: null }),
        sources: {
          holds: { file: "/h", reachable: true, absent: false },
          dials: { file: "/d", reachable: true, absent: false, torn: 0 },
          runs: { dir: "/r", reachable: true, absent: false },
          compactions: { dir: "/l", reachable: false, absent: false },
        },
      }),
    );
    const note = container.querySelector(".lt-cliff .lt-record--unreadable");
    expect(note).toBeTruthy();
    expect(note.textContent).toContain("could not be read");
    expect(note.textContent).toContain("means nothing at all");
    // The three bands read fine and still drew their lanes — four records, four independent answers.
    expect(container.querySelectorAll(".lt-band--concepts .lt-lane")).toHaveLength(1);
  });

  it("and an answer carrying no cliff at all is not a statement that nothing compacted", async () => {
    const { container } = await mount(); // LIVE, from the day before the door had a cliff
    const note = container.querySelector(".lt-cliff .lt-record--untold");
    expect(note).toBeTruthy();
    expect(note.textContent).toContain("the door reported none");
    expect(container.querySelector(".lt-census--lost")).toBeFalsy();
    expect(container.querySelector(".lt-grid .lt-cliff__rule")).toBeFalsy();
  });
});

// ── THE CURVE AND HIS DIAL (d-staleness-curve, 2026-12-25) ────────────────────────────────────
// The planning room landed one equation — c(p) = e^(λp), normalized per hold — and this surface is
// where it is SEEN and STEERED in the same place: the curve drawn over the timeline the chart
// already has, the λ dial beside it. The overlay reads `staleGauge`, the one exported function;
// these tests pin that it reads it rather than re-typing it.
describe("the cost curve is drawn over the timeline and λ is his dial", () => {
  const WITH_CLIFF = withCounts({
    held: [held("claim", 6 * HOUR)],
    touched: [touched("before", 50 * MIN, { lost: true })],
    skills: [skill("rfc-execution", 55 * MIN, { open: true, lost: true })],
    cliff: cliffAt(30 * MIN),
    sources: {
      holds: { file: "/h", reachable: true, absent: false },
      dials: { file: "/d", reachable: true, absent: false, torn: 0 },
      runs: { dir: "/r", reachable: true, absent: false },
      compactions: { dir: "/l", reachable: true, absent: false },
    },
  });

  const pathIn = (container) => container.querySelector(".lt-lane__track .lt-curve__path");
  const pointsOf = (el) =>
    el
      .getAttribute("points")
      .split(" ")
      .map((pair) => pair.split(",").map(Number));

  it("EVERY ROW draws the parabola across its own track — rule to now, no band generic", async () => {
    const { container } = await mount(WITH_CLIFF);
    // One path per DATED ROW — his ruling, the SAME curve the band used to draw, per row — and
    // none in the band overlay. Anchoring at the row's entry was measured wrong in his window
    // (four rows crammed at 82.7%): the domain is the WINDOW's, rule to now, in every track.
    expect(container.querySelectorAll(".lt-lane__track .lt-curve__path")).toHaveLength(3);
    expect(container.querySelectorAll(".lt-grid .lt-curve__path")).toHaveLength(0);
    const rule = pctOf(container.querySelector(".lt-grid .lt-cliff__rule"), "left");
    container.querySelectorAll(".lt-lane").forEach((laneEl) => {
      const path = laneEl.querySelector(".lt-curve__path");
      if (!path) return;
      const pts = pointsOf(path);
      expect(pts[0][0]).toBeCloseTo(rule, 1);
      expect(pts[pts.length - 1][0]).toBeCloseTo(100, 1);
      // And the COST RISES toward now: strictly, at every sample (svg y falls as cost climbs).
      for (let i = 1; i < pts.length; i += 1) expect(pts[i][1]).toBeLessThan(pts[i - 1][1]);
    });
  });

  it("reads the one exported equation — the midpoint is staleGauge's own value, never a re-typed one", async () => {
    const { container } = await mount(WITH_CLIFF);
    const pts = pointsOf(pathIn(container));
    const mid = pts[16]; // p = 16/32 = 0.5
    expect(mid[1]).toBeCloseTo(100 - staleGauge(3, 0, 0.5) * 98 - 1, 1);
  });

  it("a HEAVIER ROW IS VISIBLY STEEPER — weight multiplies the reading, min(1, w·S), one convention with the clocks view", async () => {
    const { container } = await mount(
      withCounts({
        held: [held("heavy", 6 * HOUR, { weight: 2 }), held("plain", 6 * HOUR)],
        cliff: cliffAt(30 * MIN),
      }),
    );
    const curveOf = (name) => laneNamed(container, name).querySelector(".lt-curve__path");
    expect(curveOf("heavy").getAttribute("data-w")).toBe("2");
    expect(curveOf("plain").getAttribute("data-w")).toBe("1"); // null weight renders the identity, never a fact
    const midY = (el) => pointsOf(el)[16][1];
    // more spent at every position = lower y in svg space — and the midpoint is the imported
    // equation weighted, never a re-typed formula
    expect(midY(curveOf("heavy"))).toBeLessThan(midY(curveOf("plain")));
    expect(midY(curveOf("heavy"))).toBeCloseTo(100 - Math.min(1, 2 * staleGauge(3, 0, 0.5)) * 98 - 1, 1);
  });

  it("with no cliff the rows still draw their own clocks — the curve is the row's, not the rule's", async () => {
    const { container } = await mount(); // LIVE carries no cliff
    expect(container.querySelectorAll(".lt-lane__track .lt-curve__path").length).toBeGreaterThan(0);
    // the dial still stands — it is the surface's knob, not the cliff's
    expect(container.querySelector(".lt-lambda__dial")).toBeTruthy();
  });

  it("the dial defaults to λ = 3, is bounded −6…6 (it bends both ways), and redraws the curve live", async () => {
    const { container } = await mount(WITH_CLIFF);
    const dial = container.querySelector("#lt-lambda-dial");
    expect(dial.value).toBe("3");
    expect(dial.min).toBe("-6");
    expect(dial.max).toBe("6");
    expect(container.querySelector(".lt-lambda__value").textContent).toBe("3");

    const before = pathIn(container).getAttribute("points");
    fireEvent.change(dial, { target: { value: "5" } });
    expect(pathIn(container).getAttribute("data-lambda")).toBe("5");
    expect(pathIn(container).getAttribute("points")).not.toBe(before);
    // Steeper is a SHAPE, checkable: at the halfway point a λ=5 curve has spent less of its height
    // than λ=3 had — the cost concentrates toward the cliff as λ grows.
    expect(pointsOf(pathIn(container))[16][1]).toBeCloseTo(100 - staleGauge(5, 0, 0.5) * 98 - 1, 1);
    expect(staleGauge(5, 0, 0.5)).toBeLessThan(staleGauge(3, 0, 0.5));
  });

  // ── λ'S HOME IS THE FILE, REACHED THROUGH THE DOOR (RFC-100 slice 7) ─────────────────────────
  it("reads λ from its home on mount — the file's value moves the knob and the curves", async () => {
    mockAgent = hubWith(jest.fn().mockResolvedValue(WITH_CLIFF));
    mockAgent.staleness.mockResolvedValue({ lambda: -2.5, reabsorbBar: 0.75, file: "/h/s.json", reachable: true, absent: false });
    const { container } = render(<LoadedTenancy agent="systemview-test" />);
    await waitFor(() => expect(container.querySelector("#lt-lambda-dial").value).toBe("-2.5"));
    expect(mockAgent.staleness).toHaveBeenCalledWith({});
    expect(pathIn(container).getAttribute("data-lambda")).toBe("-2.5");
  });

  it("a turn WRITES THROUGH the door — the merge is the hub's — and the localStorage write is retired", async () => {
    const { container } = await mount(WITH_CLIFF);
    fireEvent.change(container.querySelector("#lt-lambda-dial"), { target: { value: "4.5" } });
    expect(mockAgent.staleness).toHaveBeenCalledWith({ lambda: 4.5 });
    // THE SECOND COPY IS RETIRED: this surface no longer persists λ itself — the scheduler and the
    // dial read one file, so there is nothing here for them to disagree through.
    expect(window.localStorage.getItem("sv-loaded-context-lambda")).toBe(null);
  });

  it("an absent file leaves the SEED standing — stored value until the door says otherwise, torn seed on the default", async () => {
    // The default staleness world answers absent, with no λ in it — the seed must not be mistaken
    // for a zero (`Number(JSON.parse(null))` is 0, and 0 is now a legal λ).
    window.localStorage.setItem("sv-loaded-context-lambda", "4.5");
    const first = await mount(WITH_CLIFF);
    expect(first.container.querySelector("#lt-lambda-dial").value).toBe("4.5");
    first.unmount();

    window.localStorage.setItem("sv-loaded-context-lambda", "nonsense");
    const second = await mount(WITH_CLIFF);
    expect(second.container.querySelector("#lt-lambda-dial").value).toBe("3");
  });

  it("a door that refuses or dies leaves the drawn value standing — the dial never snaps back", async () => {
    const { container } = await mount(WITH_CLIFF);
    mockAgent.staleness.mockRejectedValue(new Error("hub down"));
    fireEvent.change(container.querySelector("#lt-lambda-dial"), { target: { value: "-4" } });
    await act(async () => {});
    expect(container.querySelector("#lt-lambda-dial").value).toBe("-4");
    expect(pathIn(container).getAttribute("data-lambda")).toBe("-4");
  });
});

// ── THE DRAWING SWITCH — his ask, 2026-12-26 ────────────────────────────────────────────────────
// "You can switch from a curve to a simple delta by just in the UI — boom, switch — and then the
// parabola goes away. That way I can still have this working and then work on the parabola later."
// The switch decides what is DRAWN and nothing else: delta is the bar alone — the window-distance
// itself — and curve lays the parabola over the same bars. λ leaves the screen with the curve,
// because a dial nothing visible reads teaches a reader to ignore dials; its home file keeps its
// value and the scheduler keeps grading from it.
describe("the drawing switch — curve or simple delta", () => {
  const press = (container, word) =>
    fireEvent.click([...container.querySelectorAll(".lt-draw .lt-win")].find((b) => b.textContent === word));

  it("defaults to curve; pressing delta takes every parabola and the λ dial off while the bars stand", async () => {
    const { container } = await mount();
    const curveBtn = [...container.querySelectorAll(".lt-draw .lt-win")].find((b) => b.textContent === "curve");
    expect(curveBtn.getAttribute("aria-pressed")).toBe("true");
    expect(container.querySelectorAll(".lt-curve__path").length).toBeGreaterThan(0);
    const bars = container.querySelectorAll(".lt-span").length;
    expect(bars).toBeGreaterThan(0);

    press(container, "delta");
    expect(container.querySelectorAll(".lt-curve__path")).toHaveLength(0);
    expect(container.querySelector("#lt-lambda-dial")).toBeFalsy();
    // THE GEOMETRY DOES NOT MOVE WITH THE DRAWING — same bars, same count, nothing greyed or grown.
    expect(container.querySelectorAll(".lt-span")).toHaveLength(bars);
  });

  it("the press persists — a window left in delta opens in delta, and curve brings the parabola back", async () => {
    const first = await mount();
    press(first.container, "delta");
    expect(window.localStorage.getItem("sv-loaded-context-draw")).toBe("delta");
    first.unmount();

    const second = await mount();
    const deltaBtn = [...second.container.querySelectorAll(".lt-draw .lt-win")].find((b) => b.textContent === "delta");
    expect(deltaBtn.getAttribute("aria-pressed")).toBe("true");
    expect(second.container.querySelectorAll(".lt-curve__path")).toHaveLength(0);

    press(second.container, "curve");
    expect(second.container.querySelectorAll(".lt-curve__path").length).toBeGreaterThan(0);
    expect(second.container.querySelector("#lt-lambda-dial")).toBeTruthy();
  });
});

// ── THE DELTA STATE'S REAL AXIS — his design, 2026-12-26 ────────────────────────────────────────
// Real percent of the agent's window: 0% is the empty window, THE CLIFF is the agent's own
// auto-compaction line (one per chart, config off the door), bars can pass it (the hard valve is
// the ruler's fact, not a lane line), feet are real where a dial carries `contextTokens`, and
// every live row wears its own max-delta mark — foot + 25 ÷ weight — visible before the bar gets
// there. The arithmetic is delta.test.js's; what is pinned here is that the surface renders it.
describe("the delta state draws the real-percent axis", () => {
  const pressDelta = (container) =>
    fireEvent.click([...container.querySelectorAll(".lt-draw .lt-win")].find((b) => b.textContent === "delta"));

  const REAL = withCounts({
    held: [held("claim", 6 * HOUR), held("heavy", 6 * HOUR, { weight: 2 })],
    touched: [touched("fresh-dial", 10 * MIN, { contextTokens: 450000 })],
    skills: [skill("rfc-execution", 55 * MIN, { open: true })],
    cliff: cliffAt(30 * MIN, { cost: COST, costAbsent: null }),
    window: { p: null, softPct: 50, hardPct: 60, reachable: true, absent: false, override: "none" },
    tokensSinceAsOf: { position: 500000, at: NOW - 2 * MIN, source: "the newest token position on record for this agent" },
  });
  // The frame REAL produces at the default dial (now @ 50%): edge = 62, MIRRORED — his direction,
  // zero on the right, the bar growing leftward into the compaction lines.
  const x = (q) => 100 - (q / 62) * 100;

  it("the max-delta dial is HIS knob — delta-only, persisted, and turning it moves cap and finish line together", async () => {
    // "I should be able to control what the delta is… bring it down to two just to see if they
    // all fire." The dial reads Δ, lives only where it IS the geometry, and the whole frame
    // follows it: the dialed base caps the heavy bar's head and re-places the finish line.
    const { container, unmount } = await mount(REAL);
    expect(container.querySelector("#lt-mdelta-dial")).toBeNull(); // curve mode reads no Δ
    pressDelta(container);
    const dial = container.querySelector("#lt-mdelta-dial");
    expect(dial).toBeTruthy();
    expect(Number(dial.value)).toBe(25);
    fireEvent.change(dial, { target: { value: "2" } });
    // THE TURN WRITES THROUGH THE DOOR (2026-12-26 — Δ's home is the file, λ's shape one field
    // over): the hub merges maxDelta into staleness.json, the same file the fire evaluator reads,
    // so the Δ he dials is the Δ that fires. The localStorage WRITE is retired — asserting its
    // absence is the pin on the retirement, because the old copy was the knob lying (he set Δ=11
    // and the shell graded on nothing).
    expect(mockAgent.staleness).toHaveBeenCalledWith({ maxDelta: 2 });
    expect(window.localStorage.getItem("sv-loaded-context-max-delta")).toBe(null);
    // Only the POSITIONED row wears a finish line in this world (stand-in feet hang none — the
    // born-on-now rule), and its mark carries the knob's arithmetic: the dialed 2 at weight 1.
    const limit = container.querySelector(".lt-lane__limit");
    expect(limit).toBeTruthy();
    expect(limit.getAttribute("data-max-delta")).toBe("2");
    unmount();
    // And it persists THROUGH THE FILE: a fresh mount adopts the door's maxDelta, exactly as λ is
    // adopted — only a value the dial could have produced moves the knob.
    // (wired by hand because mount() builds a fresh mockAgent — the door must answer Δ=2 at the
    // moment the mount effect asks, exactly the λ adoption test's shape)
    mockAgent = hubWith(jest.fn().mockResolvedValue(REAL));
    mockAgent.staleness.mockResolvedValue({ maxDelta: 2, file: "/h/s.json", reachable: true, absent: false });
    const again = render(<LoadedTenancy agent="systemview-test" />);
    await waitFor(() => expect(again.container.querySelector(".lt-ruler")).toBeTruthy());
    pressDelta(again.container);
    await waitFor(() => expect(Number(again.container.querySelector("#lt-mdelta-dial").value)).toBe(2));
    again.unmount();
  });

  it("the cliff is the agent's auto-compaction line, named with its real percent — and the valve stays off the lanes", async () => {
    const { container } = await mount(REAL);
    pressDelta(container);
    const ticks = [...container.querySelectorAll(".lt-tick")].map((t) => t.textContent);
    expect(ticks).toContain("50% · auto-compact"); // percent first, name trailing — the number stays on its mark
    expect(ticks).toContain("60% · hard valve");
    // The boundary line through the lanes is the SOFT line, drawn inside the axis — passable.
    const band = container.querySelector(".lt-band--held .lt-grid");
    const lines = [...band.querySelectorAll(".lt-grid__line")];
    const boundary = band.querySelector(".lt-grid__line--boundary");
    expect(boundary).toBeTruthy();
    expect(pctOf(boundary, "left")).toBeCloseTo(x(50), 0);
    // …and the valve draws through the lanes too, in its own quieter class — his ask once a bar
    // read past the soft line with nothing marking where the forced stop is.
    // Only the lines that mean something — his cut: 25% was decoration, the per-row finish line
    // already carries the 25-DELTA meaning. Origin, cliff, valve, now.
    expect(lines).toHaveLength(4);
    const hardLine = band.querySelector(".lt-grid__line--hard");
    expect(hardLine).toBeTruthy();
    expect(pctOf(hardLine, "left")).toBeCloseTo(x(60), 0);
  });

  it("a held row with a POSITIONED delivery plants its foot there — the ledger's own p; an unplaced row is a NAMED stand-in, capped like any bar", async () => {
    const { container } = await mount(
      withCounts({
        held: [
          held("placed", 6 * HOUR, { pos: { p: 0.3, at: NOW - 10 * MIN, moment: "boundary" }, deliveries: 12 }),
          held("unplaced", 6 * HOUR), // no position in the record → the origin, SAID as a stand-in
        ],
        cliff: cliffAt(30 * MIN, { cost: COST, costAbsent: null }),
        window: { p: null, softPct: 50, hardPct: 60, reachable: true, absent: false, override: "none" },
      }),
    );
    pressDelta(container);
    const placed = spanIn(laneNamed(container, "placed"));
    // Foot at the ledger's 30%, unweighted head aligned with now (dial 50) — mirrored, x(50)..x(30).
    expect(pctOf(placed, "left")).toBeCloseTo(x(50), 0);
    expect(pctOf(placed, "width")).toBeCloseTo((20 / 62) * 100, 0);
    expect(placed.getAttribute("data-foot-standin")).toBeNull();
    // The unplaced row is BORN ON THE NOW LINE and SAYS SO (G-159's rule, replacing the origin
    // stand-in): a width-zero mark at now, not a 25-point span nothing measured — the same lie in
    // held clothing that the skill bar wore on BUApp's chart.
    const unplaced = spanIn(laneNamed(container, "unplaced"));
    expect(unplaced.getAttribute("data-foot-standin")).toBe("yes");
    expect(pctOf(unplaced, "left")).toBeCloseTo(x(50), 0);
    expect(pctOf(unplaced, "width")).toBe(0);
  });

  it("NOTHING MOVES WITH THE CLOCK — his ruling: two mounts an age apart draw byte-identical bars", async () => {
    // The first delta build carried a time-share stand-in and bars DRIFTED at zero context gain —
    // the motion he saw and refused: "I feel like things will move even when you're not gaining
    // context." Same records, cliff 30 minutes old versus 5 hours old: every span identical.
    const geometry = async (cliffAge) => {
      const m = await mount(
        withCounts({
          held: [held("claim", 6 * HOUR), held("placed", 6 * HOUR, { pos: { p: 0.3, at: NOW - 10 * MIN, moment: "boundary" } })],
          skills: [skill("rfc-execution", 55 * MIN, { open: true })],
          cliff: cliffAt(cliffAge, { cost: COST, costAbsent: null }),
          window: { p: null, softPct: 50, hardPct: 60, reachable: true, absent: false, override: "none" },
        }),
      );
      pressDelta(m.container);
      const spans = [...m.container.querySelectorAll(".lt-span")].map((s) => `${s.style.left}|${s.style.width}`);
      const limits = [...m.container.querySelectorAll(".lt-lane__limit")].map((l) => l.style.left);
      m.unmount();
      return { spans, limits };
    };
    const young = await geometry(30 * MIN);
    const old = await geometry(5 * HOUR);
    expect(old.spans).toEqual(young.spans);
    expect(old.limits).toEqual(young.limits);
  });

  it("in delta A MEASUREMENT OWNS NOW — the dial is not rendered, the figure is dated, and a stale one draws WHERE IT WAS MEASURED", async () => {
    // His catch, live: the hand dial's 61% drew the now line past the valve while the ledger held
    // 4% — "the now line is supposed to be moving… but the now line is all the way at the end."
    const fresh = withCounts({
      held: [held("claim", 6 * HOUR)],
      cliff: cliffAt(30 * MIN, { cost: COST, costAbsent: null }),
      window: { p: 0.47, pAt: NOW - 2 * MIN, pMoment: "collection", softPct: 50, hardPct: 60, reachable: true, absent: false, override: "none" },
    });
    const a = await mount(fresh);
    pressDelta(a.container);
    expect(a.container.querySelector("#lt-pnow-dial")).toBeNull();
    expect(a.container.querySelector(".lt-pnow__stale")).toBeFalsy();
    expect(a.container.querySelector(".lt-pnow__dated").textContent).toContain("measured 2m ago");
    // The moving tick says its PERCENTAGE — his ask — in the line's own tone, never the word.
    const nowTick = a.container.querySelector(".lt-tick--now");
    expect(nowTick.textContent).toBe("47%");
    expect(pctOf(nowTick, "left")).toBeCloseTo(x(47), 0);
    a.unmount();

    const stale = withCounts({
      held: [held("claim", 6 * HOUR)],
      cliff: cliffAt(30 * MIN, { cost: COST, costAbsent: null }),
      window: { p: 0.0297, pAt: NOW - 84 * MIN, pMoment: "boundary", softPct: 50, hardPct: 60, reachable: true, absent: false, override: "none" },
    });
    const b = await mount(stale);
    pressDelta(b.container);
    // G-156's claim still rendered: the reading surfaces AS stale — but the stand-in is no longer
    // a hand. The line sits at the stale MEASUREMENT, dated out loud, and no dial draws anything.
    expect(b.container.querySelector("#lt-pnow-dial")).toBeNull();
    const said = b.container.querySelector(".lt-pnow__stale");
    expect(said).toBeTruthy();
    expect(said.textContent).toContain("stale, nothing fresher on record");
    const staleTick = b.container.querySelector(".lt-tick--now");
    expect(staleTick.textContent).toBe("3%");
    expect(pctOf(staleTick, "left")).toBeCloseTo(x(2.97), 0);
    b.unmount();

    // And with NOTHING measured, the dial is the honest stand-in — rendered, live, driving the line.
    const unmeasured = await mount(REAL); // REAL ships window.p null
    pressDelta(unmeasured.container);
    expect(unmeasured.container.querySelector("#lt-pnow-dial")).toBeTruthy();
    expect(unmeasured.container.querySelector("#lt-pnow-dial").disabled).toBe(false);
  });

  it("a CLOSED run keeps the length it closed at when the record says where; unstamped it is UNPLACED, and an open unstamped run is BORN ON THE NOW LINE", async () => {
    // His catch on the first live delta: closed runs were drawing full 25-point bars — "the bar
    // was supposed to be the length when the run was closed." And his second catch, on BUApp's
    // chart (G-159): a one-minute-old run footed at the empty window for an agent at 55% — "it's
    // supposed to start wherever they are now when you first start; you're lined up with now and
    // then you start growing." So: a stamped run foots at its birth position and a closed one
    // keeps its measured length; an unstamped OPEN run is a width-zero mark AT NOW; an unstamped
    // CLOSED run has no honest place at all and SAYS so instead of drawing.
    const { container } = await mount(
      withCounts({
        skills: [
          skill("walked-out", 55 * MIN, { open: false }),
          skill("alive", 55 * MIN, { open: true }),
          skill("measured-whole", 55 * MIN, { open: false, pos: { p: 0.3, at: NOW - 50 * MIN }, closeP: 0.42 }),
          skill("born-mid-window", 10 * MIN, { open: true, pos: { p: 0.45, at: NOW - 10 * MIN } }),
        ],
        cliff: cliffAt(30 * MIN, { cost: COST, costAbsent: null }),
        window: { p: null, softPct: 50, hardPct: 60, reachable: true, absent: false, override: "none" },
      }),
    );
    pressDelta(container);
    // Closed, unstamped: absence stated, never drawn — no span, the words instead.
    const lane = laneNamed(container, "walked-out");
    expect(spanIn(lane)).toBeFalsy();
    expect(lane.textContent).toContain("closed with no position on record");
    // Open, unstamped: born on the now line — a width-zero mark at now (50), not a 25-point bar
    // footed at the origin. It wears the stand-in attribute so the presumption is legible.
    const open = spanIn(laneNamed(container, "alive"));
    expect(pctOf(open, "left")).toBeCloseTo(x(50), 0);
    expect(pctOf(open, "width")).toBe(0);
    expect(open.getAttribute("data-foot-standin")).toBe("yes");
    // Closed with BOTH stamps: foot at its birth (30), head at its close (42) — the bar keeps the
    // length it had when the run closed, exactly his sentence.
    const whole = spanIn(laneNamed(container, "measured-whole"));
    expect(pctOf(whole, "left")).toBeCloseTo(x(42), 0);
    expect(pctOf(whole, "width")).toBeCloseTo((12 / 62) * 100, 0);
    // Open with a birth stamp: foot REAL at 45, head following now (50) — lined up and growing.
    const born = spanIn(laneNamed(container, "born-mid-window"));
    expect(pctOf(born, "left")).toBeCloseTo(x(50), 0);
    expect(pctOf(born, "width")).toBeCloseTo((5 / 62) * 100, 0);
    expect(born.getAttribute("data-foot-standin")).toBeNull();
  });

  it("a dial carrying contextTokens plants its FOOT for real — and grows a delta bar from there, like every row", async () => {
    const { container } = await mount(REAL);
    pressDelta(container);
    const span = spanIn(laneNamed(container, "fresh-dial"));
    // 450k/500k · now(50) = 45 window-points; the bar is the 5-point delta since that dial —
    // head aligned with now, mirrored, so the rect runs x(50)..x(45).
    expect(pctOf(span, "left")).toBeCloseTo(x(50), 0);
    expect(pctOf(span, "width")).toBeCloseTo((5 / 62) * 100, 0);
  });

  it("an unmeasured held row is born on the now line — a mark at now, never a fabricated span", async () => {
    // The regression this suite owed: it pinned feet and marks and never a bar's WIDTH, so the
    // Number(null) collapse (every tokenless now-end reading as the origin) shipped unseen.
    const { container } = await mount(REAL);
    pressDelta(container);
    const span = spanIn(laneNamed(container, "claim"));
    expect(span.className).toContain("lt-span--rtl");
    // No position on the record → BORN ON THE NOW LINE (G-159's rule, replacing the origin
    // stand-in that drew a 25-point history nothing measured): a width-zero mark at now, wearing
    // the stand-in attribute, growing from here as the window grows.
    expect(pctOf(span, "left")).toBeCloseTo(x(50), 0);
    expect(pctOf(span, "width")).toBe(0);
    expect(span.getAttribute("data-foot-standin")).toBe("yes");
  });

  it("WEIGHT IS THE BAR'S SPEED AND THE FINISH LINE NEVER MOVES — a weighted bar runs ahead of now toward a static line", async () => {
    // His flip, second conversation: the first build pulled the line down by weight (25 ÷ w); now
    // the line is STATIC at 25 from every foot and the weight is in the bar — "each bar is growing
    // 1% per delta… a weight of 2, 2%. That just controls how fast the bar grows." And the
    // consequence he pressed: "if it has weight, the bars would get ahead of the now."
    const { container } = await mount(
      withCounts({
        held: [
          held("placed", 6 * HOUR, { pos: { p: 0.3, at: NOW - 10 * MIN, moment: "boundary" } }),
          held("heavy", 6 * HOUR, { pos: { p: 0.4, at: NOW - 10 * MIN, moment: "boundary" }, weight: 2 }),
        ],
        cliff: cliffAt(30 * MIN, { cost: COST, costAbsent: null }),
        window: { p: null, softPct: 50, hardPct: 60, reachable: true, absent: false, override: "none" },
      }),
    );
    pressDelta(container);
    // Unweighted: foot 30, head aligned with now (50).
    const placed = spanIn(laneNamed(container, "placed"));
    expect(pctOf(placed, "left")).toBeCloseTo(x(50), 0);
    // Weight 2: foot 40, real gain 10, displayed 20 — the head at 60 runs AHEAD of now's 50.
    const heavy = spanIn(laneNamed(container, "heavy"));
    expect(pctOf(heavy, "left")).toBeCloseTo(x(60), 0);
    expect(pctOf(heavy, "width")).toBeCloseTo((20 / 62) * 100, 0);
    // THE LINES ARE STATIC: the finish line sits 25 from the foot — weight moved it NOWHERE.
    const limitOf = (name) => laneNamed(container, name).querySelector(".lt-lane__limit");
    expect(pctOf(limitOf("placed"), "left")).toBeCloseTo(x(55), 0);
    expect(limitOf("placed").getAttribute("data-max-delta")).toBe("25");
    // heavy's finish (40 + 25 = 65) lies PAST the drawable edge (62) — an off-axis line is NOT
    // drawn, because clamping it to the edge would place a static mark somewhere it is not.
    expect(limitOf("heavy")).toBeNull();
    // A WEIGHTED BAR WEARS ITS OWN TINT — his ask, because position alone cannot say weight:
    // behind now means light OR fully rotted. The weight-1 row stays the band's own colour.
    expect(spanIn(laneNamed(container, "heavy")).className).toContain("lt-span--weighted");
    expect(spanIn(laneNamed(container, "placed")).className).not.toContain("lt-span--weighted");
    // And none of this exists in the curve state — the states are separate on purpose.
    fireEvent.click([...container.querySelectorAll(".lt-draw .lt-win")].find((b) => b.textContent === "curve"));
    expect(container.querySelectorAll(".lt-lane__limit")).toHaveLength(0);
  });

  it("a fresh browser seeds now @ the DEFAULT, not the floor — `Number(JSON.parse(null))` is 0 and 0 clamps to 5%", async () => {
    // The λ reader was cured of this trap on the day the range gained 0; the p_now reader had the
    // identical bug from birth and every fresh visitor's dial read 5%. Caught by this suite's own
    // placement arithmetic expecting now @ 50.
    const { container } = await mount(REAL);
    expect(container.querySelector("#lt-pnow-dial").value).toBe("0.5");
  });

  it("delta without thresholds SAYS so and stands on the old axis — never drawing an invented percent", async () => {
    const { container } = await mount(); // LIVE ships no window record
    pressDelta(container);
    const note = container.querySelector(".lt-record--empty");
    expect(note).toBeTruthy();
    expect(note.textContent).toContain("no window record");
    expect([...container.querySelectorAll(".lt-tick")].map((t) => t.textContent)).not.toContain("60% · hard valve");
  });
});

// ── ONE CONCEPT HELD BY SEVERAL RUNS IS SEVERAL ROWS — the run is part of the identity ─────────
// Measured in his window 2026-12-26: the standing band carried 53 lanes for 25 holds, and the
// leftovers were FROZEN at whatever λ the dial held when their duplicate appeared — his "why
// aren't all the curves being affected by the top bar?". The cause was the lane key: the held set
// is PER RUN, so `held/<scope>/<id>` collides the moment two runs hold the same concept, and
// duplicate React keys leave stale siblings that stop taking prop updates.
describe("one concept held by several runs", () => {
  const TWO_RUNS_ONE_CONCEPT = withCounts({
    held: [
      held("rfc", 2 * HOUR, { run: "r-planning" }),
      held("rfc", 1 * HOUR, { run: "r-execution" }),
      held("cliff-table", 1 * HOUR, { run: "r-execution" }),
    ],
  });

  // THIS ASSERTION WAS DELIBERATELY RETIRED AND REPLACED, not worked around. It used to pin "a row
  // PER HOLD, the run joins the key" — the per-run set drawn as it was stored. RFC-102 §D reverses
  // the DISPLAY half of that ("ownership stays plural; the row and the delivery go singular"), so
  // two runs holding one concept is now one row that names both owners. Keeping the old pin green
  // would have meant declining the section.
  //
  // THE KEY-COLLISION HALF OF IT STILL MATTERS AND IS ASSERTED HARDER: the fixture feeds UNFOLDED
  // rows straight to the component, which is exactly what a window served by a hub that predates
  // the door's fold receives — and a collision there is the measured 53-lanes-for-25-holds bug.
  it("TWO RUNS HOLDING ONE CONCEPT ARE ONE ROW NAMING BOTH — and unfolded input still cannot collide a key", async () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    const { container } = await mount(TWO_RUNS_ONE_CONCEPT);
    const named = [...container.querySelectorAll(".lt-lane--held .lt-lane__name")].map((n) => n.textContent);
    expect(named.filter((n) => n === "rfc")).toHaveLength(1);
    // The population, so "one row" cannot pass by the band having rendered nothing at all.
    expect(named.sort()).toEqual(["cliff-table", "rfc"]);
    expect(container.textContent).toContain("held by 2 runs: r-planning, r-execution");
    expect(spy.mock.calls.filter((c) => String(c[0]).includes("same key"))).toHaveLength(0);
    spy.mockRestore();
  });

  it("and the λ dial reaches EVERY curve — none left frozen at an earlier value", async () => {
    const { container } = await mount(TWO_RUNS_ONE_CONCEPT);
    fireEvent.change(container.querySelector("#lt-lambda-dial"), { target: { value: "-2" } });
    const lambdas = [...container.querySelectorAll(".lt-curve__path")].map((p) => p.getAttribute("data-lambda"));
    expect(lambdas.length).toBeGreaterThan(0);
    expect(new Set(lambdas)).toEqual(new Set(["-2"]));
  });
});

// ── RFC-102 §F — WHAT HE ACTUALLY SEES ON A HELD ROW ──────────────────────────────────────────
//
// THE PROOFS FOR §F STOPPED ONE LAYER SHORT AND THIS IS THE LAYER. Its three claims all say "he
// SEES" or "he READS it from the row itself" — the subject is the RENDERED ROW — and every guard I
// wrote for them asserted the `facts` array coming out of `buildBands`. Green, adjacent, and about
// a module's return value where the sentence names a screen (concept nfb8, measured on RFC-101: 5
// of 6 proofs reached the module and stopped there). The facts-array guards stay — they pin the
// contract between the door's row and whatever draws it — and these mount the component over the
// same rows and read the DOM.
describe("a held row shows him its weight, its origin and its stand-in — on screen", () => {
  const ROW = withCounts({
    held: [
      held("rfc", 2 * HOUR, {
        run: "skill:rfc-execution",
        runs: ["skill:rfc-execution", "skill:planning"],
        weight: 2,
        as: [{ via: "rfc:RFC-102", relationship: "what the document is" }, { via: "skill:rfc-execution", relationship: "what the procedure executes" }],
        pos: null,
        deliveries: 0,
      }),
    ],
  });

  it("the three facts are RENDERED in the row, not merely computed for it", async () => {
    const { container } = await mount(ROW);
    const lane = laneNamed(container, "rfc");
    expect(lane).toBeTruthy();
    const text = lane.querySelector(".lt-lane__facts").textContent;
    expect(text).toContain("weight 2");
    expect(text).toContain("from rfc:RFC-102 and this run's own procedure");
    expect(text).toContain("never delivered — shown by address only");
    expect(text).toContain("held by 2 runs");
  });

  it("and they reach a screen reader too, on the row's own control", async () => {
    // The facts are drawn as small type beside the bar; the press carries them joined. A sighted
    // reader and a screen reader must not get different answers about the same row.
    const { container } = await mount(ROW);
    const label = laneNamed(container, "rfc").querySelector(".lt-lane__press").getAttribute("aria-label");
    expect(label).toContain("weight 2");
    expect(label).toContain("from rfc:RFC-102");
    expect(label).toContain("never delivered");
  });

  it("an unauthored weight renders the words, never a figure", async () => {
    const { container } = await mount(withCounts({ held: [held("claim", 2 * HOUR, { weight: null })] }));
    const text = laneNamed(container, "claim").querySelector(".lt-lane__facts").textContent;
    expect(text).toContain("no weight authored");
    expect(text).not.toMatch(/weight 1\b/);
  });
});

// ── RFC-102 §E — THE PAGE SAYS WHAT IT IS NOT DRAWING ─────────────────────────────────────────
// The bands draw what is standing plus a bounded tail. A bound nobody declares reads as "this is
// all of them" to the one person who could tell it was wrong, so the census carries the number.
describe("the census declares the rows the bands did not draw", () => {
  it("sums the door's two drop counts into one quiet line", async () => {
    const { container } = await mount(
      withCounts({
        touched: [touched("peer-session", 26 * MIN)],
        counts: { touchedDropped: 131, skillRunsDropped: 665 },
      }),
    );
    const line = container.querySelector(".lt-census--dropped");
    expect(line).toBeTruthy();
    expect(line.textContent).toMatch(/796 older rows not drawn/);
  });

  it("says nothing when the bands drew everything — a declared zero is noise", async () => {
    const { container } = await mount(withCounts({ touched: [touched("peer-session", 26 * MIN)] }));
    expect(container.querySelector(".lt-census--dropped")).toBeNull();
  });

  it("an older door shipping neither field draws no line rather than the word undefined", async () => {
    const payload = withCounts({ touched: [touched("peer-session", 26 * MIN)] });
    delete payload.counts.touchedDropped;
    delete payload.counts.skillRunsDropped;
    const { container } = await mount(payload);
    expect(container.textContent).not.toMatch(/undefined/);
    expect(container.querySelector(".lt-census--dropped")).toBeNull();
  });
});

// ── ONE TABLE, PAGE-SCROLLED — his reversal, 2026-12-26 ────────────────────────────────────────
// The per-band scrollers (his own directive earlier the same day) broke scrolling for him: "I'm
// not able to scroll when these tables are multiple scrollable — put them back to how they were,
// all one table." The bands flow at their full height and the page is the one scroller.
describe("the bands sit in one table again", () => {
  it("no band wraps its lanes in a scroller, and the grid overlay stays inside the content box", async () => {
    const { container } = await mount(
      withCounts({
        held: [held("claim", 6 * HOUR)],
        touched: [touched("peer", 26 * MIN)],
        skills: [skill("rfc-execution", 50 * MIN)],
      }),
    );
    expect(container.querySelectorAll(".lt-scroll")).toHaveLength(0);
    expect(container.querySelectorAll(".lt-band .lt-lanes")).toHaveLength(3);
    for (const lanes of container.querySelectorAll(".lt-lanes")) expect(lanes.querySelector(":scope > .lt-grid")).toBeTruthy();
  });
});

// ── THE BOUND: NO ROW CARRIES A DERIVED SCORE — the curve belongs to the axis ─────────────────
// d-staleness-curve added the window's cost curve WITHOUT touching this bound: rows still take no
// colour and no number from age, and the forbidden words stay off the surface.
describe("no row carries a derived score", () => {
  it("nothing in the rendered surface places a row on a curve", async () => {
    const { container } = await mount();
    const text = container.textContent.toLowerCase();
    // WORD BOUNDARIES, because `refreshed` is one of the door's own raw facts and contains "fresh" —
    // the forbidden thing is the JUDGMENT, never the field name the record itself uses.
    for (const word of ["stale", "staleness", "fresh", "freshness", "decay", "decaying", "expired", "healthy", "warning"]) {
      expect([word, new RegExp(`\\b${word}\\b`).test(text)]).toEqual([word, false]);
    }
    expect(text).not.toMatch(/\d+\s*%/);
    expect(text).toContain("refreshed"); // and the fact itself is still said, in the door's own word
  });

  // THE MUTATION THAT WOULD MATTER. A colour ramp is a score with the number taken off, so the test
  // is that the ONLY thing age changes is position: two rows identical but for their age must come
  // out wearing exactly the same classes.
  it("tone is carried by the record and by `open`, and never moves when the age moves", async () => {
    const classesFor = async (ageMs) => {
      const { container, unmount } = await mount(
        withCounts({ held: [held("claim", ageMs)], skills: [skill("rfc-execution", ageMs, { open: true })] }),
      );
      const out = ["claim", "rfc-execution"].map((n) => `${spanIn(laneNamed(container, n)).className}|${laneNamed(container, n).className}`);
      unmount();
      return out;
    };
    expect(await classesFor(1 * MIN)).toEqual(await classesFor(40 * DAY));
  });

  it("and the detail prints the row object's own keys, so a field the door gains cannot be quietly dropped", async () => {
    const { container } = await mount(withCounts({ held: [held("claim", 3 * HOUR)] }));
    fireEvent.click(laneNamed(container, "claim").querySelector(".lt-lane__press"));
    const keys = [...container.querySelectorAll(".lt-detail dt")].map((d) => d.textContent);
    expect(keys).toEqual(["id", "scope", "address", "run", "by", "heldAt", "heldForMs"]);
    expect(keys).not.toContain("score");
  });
});

// ── THE UNHAPPY ANSWERS, AND THEY ARE NOT EACH OTHER ──────────────────────────────────────────
describe("the ways there is nothing to show are told apart", () => {
  it("no door on this hub is its own surface", async () => {
    mockAgent = { concepts: jest.fn() }; // a hub without the loaded-rows door
    const { container } = render(<LoadedTenancy agent="systemview-test" />);
    await waitFor(() => expect(container.querySelector(".lt--nodoor")).toBeTruthy());
    expect(container.textContent).toContain("Agent.loadedRows");
    expect(container.querySelector(".lt-ruler")).toBeFalsy();
  });

  it("a read that never came back is its own surface, and says nothing should be believed", async () => {
    mockAgent = hubWith(jest.fn().mockRejectedValue(new Error("hub down")));
    const { container } = render(<LoadedTenancy agent="systemview-test" />);
    await waitFor(() => expect(container.querySelector(".lt--failed")).toBeTruthy());
    expect(container.textContent).toContain("nothing has been counted");
    expect(container.querySelector(".lt-ruler")).toBeFalsy();
  });

  it("no agent selected is its own surface, and the door is not asked", async () => {
    mockAgent = hubWith(jest.fn().mockResolvedValue(LIVE));
    const { container } = render(<LoadedTenancy agent={null} />);
    expect(container.querySelector(".lt--noagent")).toBeTruthy();
    expect(mockAgent.loadedRows).not.toHaveBeenCalled();
  });

  // THE ONE THE BRIEF IS BLUNTEST ABOUT: three records fail independently, so an unreadable holds
  // file must not blank the two bands that read fine.
  it("an unreadable record, a readable-and-empty one and a present-but-empty one read as three different things", async () => {
    const { container } = await mount(
      withCounts({
        touched: [touched("peer-session", 4 * MIN)],
        sources: {
          holds: { file: "/h", reachable: false, absent: false },
          dials: { file: "/d", reachable: true, absent: false, torn: 0 },
          runs: { dir: "/r", reachable: true, absent: true },
        },
      }),
    );
    const unreadable = container.querySelector(".lt-band--held .lt-record--unreadable");
    const absent = container.querySelector(".lt-band--skills .lt-record--absent");
    expect(unreadable).toBeTruthy();
    expect(absent).toBeTruthy();
    expect(unreadable.textContent).not.toBe(absent.textContent);
    expect(unreadable.textContent).toContain("could not be read");
    expect(absent.textContent).toContain("does not exist");
    // and the readable record in the middle still drew its lane
    expect(container.querySelectorAll(".lt-band--concepts .lt-lane")).toHaveLength(1);
    expect(container.querySelector(".lt-band--concepts .lt-record")).toBeFalsy();
  });

  it("present-but-holding-nothing is a fourth thing, and the one that looks like the others", async () => {
    const { container } = await mount(
      withCounts({
        sources: {
          holds: { file: "/h", reachable: true, absent: false },
          dials: { file: "/d", reachable: true, absent: true, torn: 0 },
          runs: { dir: "/r", reachable: true, absent: false },
        },
      }),
    );
    const empty = container.querySelector(".lt-band--held .lt-record--empty");
    const absent = container.querySelector(".lt-band--concepts .lt-record--absent");
    expect(empty).toBeTruthy();
    expect(absent).toBeTruthy();
    expect(empty.textContent).not.toBe(absent.textContent);
    expect(empty.textContent).toContain("readable and carries no hold");
  });

  it("an absent holds file says WHY it is the ordinary case, because that is the one he will meet", async () => {
    const { container } = await mount();
    expect(container.querySelector(".lt-band--held .lt-record--absent").textContent).toContain("a hold rides a worklist");
  });

  it("torn dial lines are counted on the face of it, not hidden", async () => {
    const { container } = await mount(withCounts({ touched: [], counts: { tornDialLines: 3 } }));
    expect(container.querySelector(".lt-census--torn").textContent).toContain("3 torn dial lines");
  });

  it("and the rows the relevant concepts absorbed are named, so the two groups never read as additive", async () => {
    const { container } = await mount(withCounts({ held: [held("claim", HOUR)], counts: { alsoHeld: 2 } }));
    expect(container.querySelector(".lt-census--absorbed").textContent).toContain("2 absorbed by the relevant concepts");
    expect(container.querySelector(".lt-band--concepts .lt-band__note").textContent).toContain("2 rows the relevant concepts absorbed");
  });
});

// ── READ ONLY, AND ONE DOOR ───────────────────────────────────────────────────────────────────
describe("the surface is a reader", () => {
  it("a hold appearing and then leaving moves its row, with no other call made", async () => {
    jest.useFakeTimers();
    const without = withCounts({ touched: [touched("peer-session", 4 * MIN)] });
    // The holds file EXISTS in the second answer — a hold standing beside an absent holds file is
    // contradictory data, and the fixture has no business asserting it.
    const withHold = withCounts({
      held: [held("claim", 2 * MIN)],
      touched: [touched("peer-session", 4 * MIN)],
      sources: {
        holds: { file: "/h", reachable: true, absent: false },
        dials: { file: "/d", reachable: true, absent: false, torn: 0 },
        runs: { dir: "/r", reachable: true, absent: false },
      },
    });
    const door = jest
      .fn()
      .mockResolvedValueOnce(without)
      .mockResolvedValueOnce(withHold)
      .mockResolvedValue(without);
    mockAgent = hubWith(door);
    const { container } = render(<LoadedTenancy agent="systemview-test" />);
    await act(async () => {});
    expect(laneNamed(container, "claim")).toBeFalsy();

    await act(async () => {
      jest.advanceTimersByTime(15000);
    });
    expect(laneNamed(container, "claim")).toBeTruthy();
    expect(container.querySelector(".lt-band--held .lt-record")).toBeFalsy();

    await act(async () => {
      jest.advanceTimersByTime(15000);
    });
    expect(laneNamed(container, "claim")).toBeFalsy();

    for (const [name, fn] of Object.entries(mockAgent)) {
      // `staleness` is the dial's HOME READ (RFC-100 slice 7) — called bare on mount, and its only
      // write is a turn of the knob, asserted in the dial's own suite. Everything else stays uncalled.
      if (name !== "loadedRows" && name !== "staleness") expect(fn).not.toHaveBeenCalled();
    }
  });

  it("the `since` control narrows the door's own floor and nothing else", async () => {
    const { container } = await mount();
    mockAgent.loadedRows.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "1h" }));
    await waitFor(() => expect(mockAgent.loadedRows).toHaveBeenCalled());
    const arg = mockAgent.loadedRows.mock.calls[0][0];
    expect(arg.agent).toBe("systemview-test");
    expect(typeof arg.since).toBe("number");
    expect(Object.keys(arg).sort()).toEqual(["agent", "since"]);
    expect(container.querySelector(".lt-win--on").textContent).toBe("1h");
  });
});
