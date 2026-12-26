import React from "react";
import fs from "fs";
import path from "path";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import LoadedRows from "./LoadedRows";
import { staleGauge } from "../LoadedTenancy/gauge";
import { interleave, deliveryAge, gaugeReading } from "./rows";

// WHAT THIS SIBLING OWES, AS OPPOSED TO WHAT THE LEDGER OWES.
//
// LoadedTenancy.test.js already pins the shared machinery through its own surface — the lane
// shapes, the ruler, the gauge's worked examples, the door's data contract. None of that is
// re-pinned here. What is only true of THIS presentation is its ORDER: one interleaved list on one
// age-at-entry sort, the compaction as a divider dropped where its moment falls in that order, the
// register identities carried per row, and the per-row gauge chip read off the one exported
// equation. The honesty rules travel whole and are asserted again against this DOM, because a
// sibling that quietly dropped one would be the regression these tests exist to catch: grey off the
// door's boolean and never off age, a held row carrying no `lost` attribute at all, the absences
// kept apart, a genuine zero rendering as a number, and no second spelling of the equation.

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
    lost: [...a.touched, ...a.skills].filter((r) => r.lost).length,
    ...(over.counts || {}),
  };
  return a;
};

// The shape he actually meets first — measured on the live records 2026-12-24, same fixture the
// ledger's suite uses: no holds, one dial, five runs, one of them twenty days old and still open.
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

const hubWith = (loadedRows) => ({
  loadedRows,
  // λ's home (RFC-100 slice 7): read on mount, written through on a turn. The default world is the
  // common one — the file absent, no λ in it, the seed stands.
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
  const r = render(<LoadedRows agent="systemview-test" {...props} />);
  await waitFor(() => expect(r.container.querySelector(".lr-list")).toBeTruthy());
  return r;
};

const rowNamed = (container, name) =>
  [...container.querySelectorAll(".lr-row")].find((l) => l.querySelector(".lr-row__name").textContent === name);
const pressOf = (row) => row.querySelector(".lr-row__press");
const listedNames = (container) =>
  [...container.querySelector(".lr-list").children]
    .map((el) => (el.classList.contains("lr-row") ? el.querySelector(".lr-row__name").textContent : el.classList.contains("lr-divider") ? "— cliff —" : null))
    .filter(Boolean);

afterEach(() => {
  jest.useRealTimers();
  window.localStorage.clear();
});

// ── THE INTERLEAVE — one list, one order, identities carried per row ──────────────────────────
describe("every register shares one list on one age-at-entry order", () => {
  it("stands every row under the ONE surface word, in one list, newest entry first", async () => {
    const { container } = await mount();
    expect(container.querySelector(".lr-head__loaded").textContent).toBe("Loaded");
    // ONE list — no bands, no second container to read twice.
    expect(container.querySelectorAll(".lr-list")).toHaveLength(1);
    // Sorted by entry, newest on top: the dial and the short runs above, the twenty-day run last.
    expect(listedNames(container)).toEqual(["gap-processing", "peer-session", "context-maintenance", "rfc-execution", "arc-planning"]);
  });

  it("each row wears its register's word, so the identities survive the interleave", async () => {
    const { container } = await mount(
      withCounts({
        held: [held("claim", 3 * HOUR)],
        touched: [touched("peer-session", 4 * MIN)],
        skills: [skill("rfc-execution", 2 * HOUR)],
      }),
    );
    const chip = (name) => rowNamed(container, name).querySelector(".lr-chip").textContent;
    expect(chip("claim")).toBe("relevant concepts");
    expect(chip("rfc-execution")).toBe("loaded skills");
    expect(chip("peer-session")).toBe("context");
    // and none of the struck names for the set appears anywhere on the surface
    const page = container.querySelector(".lr").textContent;
    for (const struck of ["the held set", "loop context", "composed loop context"]) expect(page).not.toContain(struck);
  });

  it("standing is said per row: a held row and an open run are flush to now, a closed run and a dial are not", async () => {
    const { container } = await mount(
      withCounts({
        held: [held("claim", 3 * HOUR)],
        touched: [touched("peer-session", 4 * MIN)],
        skills: [skill("rfc-execution", 2 * HOUR, { open: true }), skill("gap-processing", 90 * MIN, { open: false })],
      }),
    );
    const reach = (name) => pressOf(rowNamed(container, name)).getAttribute("data-reaches-now");
    expect(reach("claim")).toBe("yes");
    expect(reach("rfc-execution")).toBe("yes");
    expect(reach("gap-processing")).toBe("no");
    expect(reach("peer-session")).toBe("no");
    // only a row that reaches now wears the edge cap
    expect(rowNamed(container, "claim").querySelector(".lr-row__edge")).toBeTruthy();
    expect(rowNamed(container, "gap-processing").querySelector(".lr-row__edge")).toBeFalsy();
  });

  it("a row the record left undated is kept OUT of the order and said to be unplaceable, never slotted", async () => {
    const { container } = await mount(
      withCounts({
        touched: [touched("peer-session", 4 * MIN)],
        held: [held("ghost", 0, { heldAt: null, heldForMs: null })],
        skills: [skill("nameless", 0, { ageMs: null, openedAt: null })],
      }),
    );
    expect(listedNames(container)).toEqual(["peer-session"]);
    const pen = container.querySelector(".lr-undated");
    expect(pen.textContent).toContain("no moment in the record — nothing to place");
    expect(rowNamed(pen, "ghost")).toBeTruthy();
    expect(rowNamed(pen, "nameless")).toBeTruthy();
    // an unplaceable row has no entry age and no gauge — "—", never "0s" and never a reading
    expect(rowNamed(pen, "ghost").querySelector(".lr-row__age").textContent).toBe("—");
    expect(pen.querySelectorAll(".lr-gauge")).toHaveLength(0);
  });

  it("opens a row into the record's own keys, so a field the door gains cannot be quietly dropped", async () => {
    const { container } = await mount(withCounts({ held: [held("claim", 3 * HOUR)] }));
    fireEvent.click(pressOf(rowNamed(container, "claim")));
    const keys = [...container.querySelectorAll(".lr-detail dt")].map((d) => d.textContent);
    expect(keys).toEqual(["id", "scope", "address", "run", "by", "heldAt", "heldForMs"]);
    expect(keys).not.toContain("score");
  });
});

// ── THE CLIFF IS A DIVIDER IN THE ORDER (the rule, translated to rows) ────────────────────────
describe("the compaction is a divider dropped where its moment falls in the order", () => {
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

  it("falls between the rows that entered after it and the rows that entered before it", async () => {
    const { container } = await mount(COMPACTED);
    expect(listedNames(container)).toEqual(["after", "gap-processing", "— cliff —", "before", "rfc-execution", "claim"]);
    const divider = container.querySelector(".lr-divider");
    expect(divider.getAttribute("aria-label")).toBe("compaction, 30m ago");
    expect(divider.textContent).toContain("30m ago");
  });

  it("greys off the door's `lost` field, wherever the row sits relative to the divider", async () => {
    // The OLDER row is not lost and the NEWER one is — only a surface that copies the field gets
    // this right; one that computes it from the divider's position gets it exactly backwards.
    const { container } = await mount(
      withCounts({
        touched: [touched("old", 3 * HOUR, { lost: false }), touched("recent", 2 * MIN, { lost: true })],
        cliff: cliffAt(30 * MIN),
      }),
    );
    expect(listedNames(container)).toEqual(["recent", "— cliff —", "old"]);
    expect(rowNamed(container, "recent").className).toContain("lr-row--lost"); // above the divider AND grey
    expect(rowNamed(container, "old").className).not.toContain("lr-row--lost"); // below it and NOT grey
    expect(pressOf(rowNamed(container, "recent")).getAttribute("data-lost")).toBe("yes");
    expect(pressOf(rowNamed(container, "old")).getAttribute("data-lost")).toBe("no");
  });

  it("the grey rows say how to get each kind back, which is what makes them a re-dial list", async () => {
    const { container } = await mount(COMPACTED);
    expect(rowNamed(container, "before").textContent).toContain("a re-dial reloads it");
    expect(rowNamed(container, "rfc-execution").textContent).toContain("the run resumes, its prose does not");
    expect(rowNamed(container, "after").textContent).not.toContain("lost at the cliff");
    expect(container.querySelector(".lr-census--lost").textContent).toContain("2 lost at the cliff");
  });

  it("a held row sorts below the divider, greys nothing, and carries no `lost` attribute at all", async () => {
    const { container } = await mount(COMPACTED);
    const claim = rowNamed(container, "claim");
    expect(listedNames(container).indexOf("claim")).toBeGreaterThan(listedNames(container).indexOf("— cliff —"));
    expect(claim.className).not.toContain("lr-row--lost");
    // Not "no" — ABSENT. "No" answers a question the standing half does not have.
    expect(pressOf(claim).hasAttribute("data-lost")).toBe(false);
    expect(pressOf(claim).getAttribute("data-reaches-now")).toBe("yes");
    fireEvent.click(pressOf(claim));
    expect([...container.querySelectorAll(".lr-detail dt")].map((d) => d.textContent)).not.toContain("lost");
    expect(container.querySelector(".lr-cliff").textContent).toContain("never greys");
  });

  it("an open run can be grey and still flush to the now edge — two facts, two marks", async () => {
    const { container } = await mount(COMPACTED);
    const row = rowNamed(container, "rfc-execution");
    expect(pressOf(row).getAttribute("data-reaches-now")).toBe("yes");
    expect(pressOf(row).getAttribute("data-lost")).toBe("yes");
    expect(row.querySelector(".lr-row__edge")).toBeTruthy();
    expect(row.textContent).toContain("open — still being walked");
  });

  it("a cliff older than every row on screen is drawn after the last of them, never dropped", async () => {
    const { container } = await mount(withCounts({ touched: [touched("after", 4 * MIN, { lost: false })], cliff: cliffAt(3 * DAY) }));
    expect(listedNames(container)).toEqual(["after", "— cliff —"]);
  });

  it("and says so when the `since` floor is newer than the cliff, because then nothing CAN grey", async () => {
    const { container } = await mount(withCounts({ touched: [touched("after", 4 * MIN, { lost: false })], cliff: cliffAt(3 * DAY) }));
    expect(container.querySelector(".lr-cliff__floor")).toBeFalsy(); // `all` applies no floor
    fireEvent.click(screen.getByRole("button", { name: "1h" }));
    await waitFor(() => expect(container.querySelector(".lr-cliff__floor")).toBeTruthy());
    expect(container.querySelector(".lr-cliff__floor").textContent).toContain("That is the window, not the compaction");
  });

  it("says when and in which session, because the mark is attributable", async () => {
    const { container } = await mount(COMPACTED);
    const reads = container.querySelector(".lr-cliff__reads").textContent;
    expect(reads).toContain("7225a2d7");
    expect(reads).toContain("34 marks in the retained window");
    expect(reads).toContain("2026-12-10");
  });

  it("the cost absent from the ROW is said in the door's own words, and no number is invented", async () => {
    const { container } = await mount(COMPACTED);
    const cost = container.querySelector(".lr-cliff__cost");
    expect(cost.textContent).toContain("not on this row");
    expect(cost.textContent).toContain("The record CAN carry it");
    expect(cost.textContent).toContain("predates autobot G-119's fix, or its event arrived without them");
    expect(cost.textContent).not.toMatch(/\d[\d,]*\s*(tokens|freed|before|after)/);
    expect(container.querySelector(".lr-census--freed")).toBeFalsy();
  });

  it("a present cost renders all three numbers beside each other, names the trigger, and heads the census", async () => {
    const { container } = await mount(withCounts({ ...COMPACTED, cliff: cliffAt(30 * MIN, { cost: COST, costAbsent: null }) }));
    const cost = container.querySelector(".lr-cliff__cost").textContent;
    expect(cost).not.toContain("[object Object]");
    expect(cost).toContain("164,231");
    expect(cost).toContain("18,044");
    expect(cost).toContain("146,187");
    expect(cost).toContain("manual");
    expect(cost).toContain("asked for, not forced");
    const freed = container.querySelector(".lr-census--freed");
    expect(freed.textContent).toContain("146,187");
    expect(freed.textContent).toContain("tokens freed");
    // and the divider itself carries only the moment — a magnitude never rides the event mark
    expect(container.querySelector(".lr-divider").textContent).not.toContain("146,187");
  });

  it("renders an all-zero cost as zero and never as absent", async () => {
    const { container } = await mount(
      withCounts({
        ...COMPACTED,
        cliff: cliffAt(30 * MIN, { cost: { preTokens: 0, postTokens: 0, freed: 0, trigger: "auto" }, costAbsent: null }),
      }),
    );
    const cost = container.querySelector(".lr-cliff__cost").textContent;
    expect(cost).toContain("0 before it");
    expect(cost).toContain("0 after it");
    expect(cost).toContain("0 freed");
    expect(cost).not.toContain("not on this row");
    expect(cost).not.toMatch(/—\s*(before it|after it|freed)/);
    expect(container.querySelector(".lr-census--freed").textContent).toContain("0 tokens freed");
    expect(cost).toContain("the valve compacted when the window filled");
  });
});

// ── NO CLIFF IS THREE DIFFERENT ANSWERS, and none of them is "never" ──────────────────────────
describe("the ways there is no divider are told apart", () => {
  it("no mark inside the retained window reads as `none since` its oldest day, never as never", async () => {
    const { container } = await mount(
      withCounts({ touched: [touched("peer-session", 4 * MIN)], cliff: cliffAt(0, { at: null, agoMs: null, count: 0, session: null, agent: null }) }),
    );
    const text = container.querySelector(".lr-cliff").textContent;
    expect(text).toContain("NOT the same fact as never having compacted");
    expect(text).toContain("none since 2026-12-10");
    expect(text).toContain("no divider to draw");
    expect(container.querySelector(".lr-divider")).toBeFalsy();
    expect(container.querySelector(".lr-census--lost")).toBeFalsy(); // "0 lost" beside no mark would be testimony
  });

  it("no ledger day on disk at all says it cannot tell the two apart, and picks neither", async () => {
    const { container } = await mount(withCounts({ cliff: cliffAt(0, { at: null, agoMs: null, count: 0, trackedSince: null, session: null }) }));
    const text = container.querySelector(".lr-cliff").textContent;
    expect(text).toContain("cannot tell never-compacted from");
    expect(text).not.toContain("none since");
  });

  it("an unreadable ledger is a third thing, and says nothing here survived anything", async () => {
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
    const note = container.querySelector(".lr-cliff .lr-record--unreadable");
    expect(note).toBeTruthy();
    expect(note.textContent).toContain("could not be read");
    expect(note.textContent).toContain("means nothing at all");
    // the other records read fine and still drew their rows — four records, four independent answers
    expect(rowNamed(container, "peer-session")).toBeTruthy();
  });

  it("an answer carrying no cliff at all is not a statement that nothing compacted", async () => {
    const { container } = await mount(); // LIVE, from the day before the door had a cliff
    const note = container.querySelector(".lr-cliff .lr-record--untold");
    expect(note).toBeTruthy();
    expect(note.textContent).toContain("the door reported none");
    expect(container.querySelector(".lr-census--lost")).toBeFalsy();
    expect(container.querySelector(".lr-divider")).toBeFalsy();
  });
});

// ── THE PER-ROW GAUGE — the one exported equation, composed and never re-typed ─────────────────
describe("each row's chip reads staleGauge from its own last delivery", () => {
  const COMPACTED = withCounts({
    held: [held("claim", 6 * HOUR)],
    touched: [touched("after", 10 * MIN, { lost: false })],
    skills: [skill("rfc-execution", 55 * MIN, { open: true, lost: true })],
    cliff: cliffAt(30 * MIN),
    sources: {
      holds: { file: "/h", reachable: true, absent: false },
      dials: { file: "/d", reachable: true, absent: false, torn: 0 },
      runs: { dir: "/r", reachable: true, absent: false },
      compactions: { dir: "/l", reachable: true, absent: false },
    },
  });

  const chipOf = (container, name) => rowNamed(container, name).querySelector(".lr-gauge");

  it("a dial's reading comes off its LAST delivery, and is the gauge's own value — never a re-typed one", async () => {
    const { container } = await mount(COMPACTED);
    const chip = chipOf(container, "after");
    // delivered 10m into a 30m window: p_d = 1 − 10/30, and the share is composed from the export
    const pd = 1 - (10 * MIN) / (30 * MIN);
    expect(parseFloat(chip.getAttribute("data-pd"))).toBeCloseTo(pd, 3);
    expect(parseFloat(chip.getAttribute("data-share"))).toBeCloseTo(1 - staleGauge(3, 0, pd), 3);
  });

  it("a row delivered before the cliff reads 1 — the whole window's cost is on its back", async () => {
    const { container } = await mount(COMPACTED);
    for (const name of ["claim", "rfc-execution"]) {
      const chip = chipOf(container, name);
      expect(parseFloat(chip.getAttribute("data-pd"))).toBe(0);
      expect(parseFloat(chip.getAttribute("data-share"))).toBe(1);
    }
  });

  it("with no cliff there is no chip, because there is no window start to measure from", async () => {
    const { container } = await mount(); // LIVE carries no cliff
    expect(container.querySelectorAll(".lr-gauge")).toHaveLength(0);
    // the dial still stands — it is the surface's knob, not the cliff's
    expect(container.querySelector(".lr-lambda__dial")).toBeTruthy();
  });

  it("the chip takes no colour from its value — every sparkline wears one class whatever it reads", async () => {
    const { container } = await mount(COMPACTED);
    const classes = [...container.querySelectorAll(".lr-gauge__path")].map((p) => p.getAttribute("class"));
    expect(new Set(classes).size).toBe(1);
    // and no judgment word is printed anywhere on the surface — the number is the whole statement
    const text = container.textContent.toLowerCase();
    for (const word of ["stale", "staleness", "fresh", "freshness", "decay", "expired", "healthy", "warning"]) {
      expect([word, new RegExp(`\\b${word}\\b`).test(text)]).toEqual([word, false]);
    }
  });

  it("the dial defaults to λ = 3, is bounded −6…6 (one range with the ledger — the file is one home), and re-reads every chip live", async () => {
    const { container } = await mount(COMPACTED);
    const dial = container.querySelector(".lr-lambda__dial");
    expect(dial.value).toBe("3");
    expect(dial.min).toBe("-6");
    expect(dial.max).toBe("6");

    fireEvent.change(dial, { target: { value: "5" } });
    expect(container.querySelector(".lr-lambda__value").textContent).toBe("5");
    const chip = chipOf(container, "after");
    const pd = 1 - (10 * MIN) / (30 * MIN);
    expect(chip.querySelector(".lr-gauge__path").getAttribute("data-lambda")).toBe("5");
    expect(parseFloat(chip.getAttribute("data-share"))).toBeCloseTo(1 - staleGauge(5, 0, pd), 3);
  });

  it("λ's HOME IS THE FILE — read through the door on mount, written through on a turn, the localStorage write retired", async () => {
    // the file's value moves the knob
    mockAgent = hubWith(jest.fn().mockResolvedValue(COMPACTED));
    mockAgent.staleness.mockResolvedValue({ lambda: -2.5, file: "/h/s.json", reachable: true, absent: false });
    const first = render(<LoadedRows agent="systemview-test" />);
    await waitFor(() => expect(first.container.querySelector(".lr-lambda__dial").value).toBe("-2.5"));
    expect(mockAgent.staleness).toHaveBeenCalledWith({});
    first.unmount();

    // a turn writes through, and leaves no second copy behind
    const second = await mount(COMPACTED);
    fireEvent.change(second.container.querySelector(".lr-lambda__dial"), { target: { value: "4.5" } });
    expect(mockAgent.staleness).toHaveBeenCalledWith({ lambda: 4.5 });
    expect(window.localStorage.getItem("sv-loaded-context-lambda")).toBe(null);
    second.unmount();

    // the stored key still SEEDS (the ledger wrote it for weeks), and a torn seed lands on the
    // default, never on NaN — and an absent one is not zero
    window.localStorage.setItem("sv-loaded-context-lambda", "nonsense");
    const third = await mount(COMPACTED);
    expect(third.container.querySelector(".lr-lambda__dial").value).toBe("3");
  });
});

// ── THE SOURCES STRIP — three records, four answers each, kept apart ──────────────────────────
describe("an interleaved list still answers for each record by name", () => {
  it("an empty register is a finished register: it states what its record said", async () => {
    const { container } = await mount(); // LIVE: holds file absent, the ordinary state
    const note = container.querySelector(".lr-source--held .lr-record--absent");
    expect(note).toBeTruthy();
    expect(note.textContent).toContain("a hold rides a worklist");
    // and the registers are named in his words even with no row of theirs in the list
    const words = [...container.querySelectorAll(".lr-source .lr-chip")].map((c) => c.textContent);
    expect(words).toEqual(["relevant concepts", "loaded skills", "context"]);
  });

  it("unreadable, readable-and-empty and absent read as three different things", async () => {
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
    const unreadable = container.querySelector(".lr-source--held .lr-record--unreadable");
    const absent = container.querySelector(".lr-source--skills .lr-record--absent");
    expect(unreadable).toBeTruthy();
    expect(absent).toBeTruthy();
    expect(unreadable.textContent).not.toBe(absent.textContent);
    expect(unreadable.textContent).toContain("could not be read");
    expect(absent.textContent).toContain("does not exist");
    // the readable record in the middle still drew its row
    expect(rowNamed(container, "peer-session")).toBeTruthy();
    expect(container.querySelector(".lr-source--concepts .lr-record")).toBeFalsy();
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
    const empty = container.querySelector(".lr-source--held .lr-record--empty");
    expect(empty).toBeTruthy();
    expect(empty.textContent).toContain("readable and carries no hold");
    expect(container.querySelector(".lr-source--concepts .lr-record--absent")).toBeTruthy();
  });

  it("shows every record's path under one toggle — the fourth included", async () => {
    const { container } = await mount(
      withCounts({ touched: [touched("peer-session", 4 * MIN)], cliff: cliffAt(30 * MIN) }),
    );
    expect(container.querySelectorAll(".lr-source__path")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "records" }));
    const paths = [...container.querySelectorAll(".lr-source__path")].map((c) => c.textContent);
    expect(paths).toHaveLength(4); // holds, runs, dials — and the call ledger, never a silent fourth
    expect(paths).toContain("/home/x/.autobot/logs");
  });

  it("torn dial lines and absorbed rows are counted on the face of it", async () => {
    const { container } = await mount(withCounts({ held: [held("claim", HOUR)], counts: { tornDialLines: 3, alsoHeld: 2 } }));
    expect(container.querySelector(".lr-census--torn").textContent).toContain("3 torn dial lines");
    expect(container.querySelector(".lr-census--absorbed").textContent).toContain("2 absorbed by the relevant concepts");
  });
});

// ── THE UNHAPPY ANSWERS, AND READ-ONLY ────────────────────────────────────────────────────────
describe("the surface is a reader with three unhappy answers of its own", () => {
  it("no door on this hub is its own surface", async () => {
    mockAgent = { concepts: jest.fn() };
    const { container } = render(<LoadedRows agent="systemview-test" />);
    await waitFor(() => expect(container.querySelector(".lr--nodoor")).toBeTruthy());
    expect(container.textContent).toContain("Agent.loadedRows");
    expect(container.querySelector(".lr-list")).toBeFalsy();
  });

  it("a read that never came back says nothing should be believed", async () => {
    mockAgent = hubWith(jest.fn().mockRejectedValue(new Error("hub down")));
    const { container } = render(<LoadedRows agent="systemview-test" />);
    await waitFor(() => expect(container.querySelector(".lr--failed")).toBeTruthy());
    expect(container.textContent).toContain("nothing has been counted");
  });

  it("no agent selected asks the door nothing", async () => {
    mockAgent = hubWith(jest.fn().mockResolvedValue(LIVE));
    const { container } = render(<LoadedRows agent={null} />);
    expect(container.querySelector(".lr--noagent")).toBeTruthy();
    expect(mockAgent.loadedRows).not.toHaveBeenCalled();
  });

  it("a row appearing and leaving moves the list, with no other call made", async () => {
    jest.useFakeTimers();
    const without = withCounts({ touched: [touched("peer-session", 4 * MIN)] });
    const withHold = withCounts({
      held: [held("claim", 2 * MIN)],
      touched: [touched("peer-session", 4 * MIN)],
      sources: {
        holds: { file: "/h", reachable: true, absent: false },
        dials: { file: "/d", reachable: true, absent: false, torn: 0 },
        runs: { dir: "/r", reachable: true, absent: false },
      },
    });
    const door = jest.fn().mockResolvedValueOnce(without).mockResolvedValueOnce(withHold).mockResolvedValue(without);
    mockAgent = hubWith(door);
    const { container } = render(<LoadedRows agent="systemview-test" />);
    await act(async () => {});
    expect(rowNamed(container, "claim")).toBeFalsy();

    await act(async () => {
      jest.advanceTimersByTime(15000);
    });
    expect(rowNamed(container, "claim")).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(15000);
    });
    expect(rowNamed(container, "claim")).toBeFalsy();

    for (const [name, fn] of Object.entries(mockAgent)) {
      // `staleness` is the dial's HOME READ (RFC-100 slice 7) — called bare on mount; its only
      // write is a turn of the knob, asserted in the dial's own test. Everything else stays uncalled.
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
    expect(container.querySelector(".lr-win--on").textContent).toBe("1h");
  });
});

// ── THE PURE LAYER — the interleave and the reading, pinned without a DOM ─────────────────────
describe("the interleave and the reading", () => {
  const res = withCounts({
    held: [held("claim", 6 * HOUR)],
    touched: [touched("d", 10 * MIN, { firstAt: NOW - 90 * MIN, dials: 4, refreshed: true })],
    skills: [skill("s", 55 * MIN, { open: false, updatedAt: NOW - 40 * MIN })],
  });

  it("orders every lane by entry, newest first, and pens the undated apart", () => {
    const { rows, undated } = interleave(withCounts({ ...res, held: [held("claim", 6 * HOUR), held("ghost", 0, { heldAt: null, heldForMs: null })] }));
    // A re-dialed concept ENTERED at its FIRST touch — the lane layer's own startAge — so the 90m
    // dial sorts below the 55m run even though its latest delivery is only 10m old. Entry orders
    // the list; delivery feeds the gauge; the two are different moments and stay different.
    expect(rows.map((l) => l.name)).toEqual(["s", "d", "claim"]);
    expect(undated.map((l) => l.name)).toEqual(["ghost"]);
  });

  it("reads a concept from its LAST dial and a skill from its opening, because that is when the prose landed", () => {
    const { rows } = interleave(res);
    const byName = Object.fromEntries(rows.map((l) => [l.name, l]));
    expect(deliveryAge(byName.d)).toBe(10 * MIN); // the re-dial re-delivered — not the 90m first touch
    expect(deliveryAge(byName.s)).toBe(55 * MIN); // the prose was absorbed at open, not at last write
    expect(deliveryAge(byName.claim)).toBe(6 * HOUR);
  });

  it("the reading is a composition of the export, clamped to the window, and null without a cliff", () => {
    const r = gaugeReading(3, 30 * MIN, 10 * MIN);
    expect(r.pd).toBeCloseTo(2 / 3, 10);
    expect(r.share).toBeCloseTo(1 - staleGauge(3, 0, 2 / 3), 10);
    // delivered before the window began: clamped to its start, the whole window's cost since
    expect(gaugeReading(3, 30 * MIN, 2 * HOUR)).toEqual({ pd: 0, share: 1 });
    // delivered this instant: nothing has accrued since
    expect(gaugeReading(3, 30 * MIN, 0).share).toBe(0);
    // no cliff, or an undated delivery, is NO reading — null, never zero
    expect(gaugeReading(3, null, 10 * MIN)).toBeNull();
    expect(gaugeReading(3, 0, 10 * MIN)).toBeNull();
    expect(gaugeReading(3, 30 * MIN, null)).toBeNull();
  });
});

// ── THE FOLDER ITSELF — one door, one home for the equation ───────────────────────────────────
describe("the folder itself", () => {
  const here = __dirname;
  const sources = fs
    .readdirSync(here)
    .filter((f) => f.endsWith(".js") && !f.endsWith(".test.js"))
    .map((f) => [f, fs.readFileSync(path.join(here, f), "utf8")]);

  it("reaches the hub at exactly two doors — `loadedRows` the read, `staleness` the dial's home (RFC-100 slice 7)", () => {
    const importers = sources.filter(([, text]) => /utils\/hub/.test(text));
    expect(importers.map(([f]) => f)).toEqual(["LoadedRows.js"]);
    const text = importers[0][1];
    const calls = [...text.matchAll(/\bhub\.([A-Za-z]+)\s*\(/g)].map((m) => m[1]);
    expect([...new Set(calls)].sort()).toEqual(["loadedRows", "staleness"]);
  });

  it("re-types the equation nowhere — gauge.js stays its one home, read through the import", () => {
    for (const [f, text] of sources) {
      const code = text.replace(/\/\/[^\n]*/g, "");
      expect([f, /Math\.exp|Math\.E\b/.test(code)]).toEqual([f, false]);
      expect([f, /threshold/i.test(code)]).toEqual([f, false]);
    }
    // and the shared modules are IMPORTED, never copied — no second lanes/ruler/gauge in this folder
    expect(sources.map(([f]) => f).sort()).toEqual(["LoadedRows.js", "rows.js"]);
  });
});
