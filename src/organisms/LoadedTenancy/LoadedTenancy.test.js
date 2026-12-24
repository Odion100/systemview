import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import LoadedTenancy from "./LoadedTenancy";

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
});

// ── the ledger, on the data that actually exists ──────────────────────────────────────────────
describe("the ledger on the lopsided records he has today", () => {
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
    expect(laneNamed(container, "again").textContent).toContain("re-dialed");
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

// ── THE BOUND: NO DERIVED STALENESS SCORE ─────────────────────────────────────────────────────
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

  it("and the rows the held set absorbed are named, so the two groups never read as additive", async () => {
    const { container } = await mount(withCounts({ held: [held("claim", HOUR)], counts: { alsoHeld: 2 } }));
    expect(container.querySelector(".lt-census--absorbed").textContent).toContain("2 absorbed by the held set");
    expect(container.querySelector(".lt-band--concepts .lt-band__note").textContent).toContain("2 rows the held set absorbed");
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
      if (name !== "loadedRows") expect(fn).not.toHaveBeenCalled();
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
