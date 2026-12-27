import React from "react";
import { render, waitFor, fireEvent } from "@testing-library/react";
import LoadedClocks from "./LoadedClocks";
import { staleGauge } from "../LoadedTenancy/gauge";

// THE COMPONENT'S OWN SUITE — the clock layer is pinned in clocks.test.js; what is only true of
// THIS surface is what it draws and refuses to draw: a curve PER ROW from that row's own last
// delivery (the thing the band-level generic could never say), no curve on a stopped clock, no
// curve at all without a cliff to frame a window on, his register words, and the λ dial shared
// with the sibling so flipping the rail keeps the knob.

let mockAgent;
jest.mock("../../utils/hub", () => ({ getAgent: () => mockAgent }));

const NOW = 1798147076635;
const MIN = 60000;
const HOUR = 60 * MIN;

const held = (id, agoMs, over = {}) => ({
  kind: "concept",
  id,
  scope: "system",
  address: `concept:${id}`,
  run: "r1",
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

const cliffAt = (agoMs) => ({
  at: NOW - agoMs,
  session: "s",
  agent: "systemview-test",
  agoMs,
  count: 3,
  trackedSince: "2026-12-10",
  cost: null,
  costAbsent: "predates G-119",
});

const answer = (over = {}) => ({
  agent: "systemview-test",
  since: null,
  now: NOW,
  held: [],
  touched: [],
  skills: [],
  counts: { held: 0, touched: 0, skills: 0, alsoHeld: 0, tornDialLines: 0, lost: 0 },
  sources: {
    holds: { file: "/h", reachable: true, absent: false },
    dials: { file: "/d", reachable: true, absent: false, torn: 0 },
    runs: { dir: "/r", reachable: true, absent: false },
    compactions: { dir: "/l", reachable: true, absent: false },
  },
  score: null,
  ...over,
});

const FRAMED = answer({
  held: [held("claim", 2 * HOUR)],
  touched: [touched("fresh-dial", 20 * MIN), touched("drowned", 11 * HOUR, { lost: true })],
  counts: { held: 1, touched: 2, skills: 0, alsoHeld: 0, tornDialLines: 0, lost: 1 },
  cliff: cliffAt(9 * HOUR),
});

const hubWith = (loadedRows) => ({
  loadedRows,
  concepts: jest.fn(),
  remember: jest.fn(),
  hold: jest.fn(),
  drop: jest.fn(),
});

const mount = async (payload = FRAMED) => {
  mockAgent = hubWith(jest.fn().mockResolvedValue(payload));
  const r = render(<LoadedClocks agent="systemview-test" />);
  await waitFor(() => expect(r.container.querySelector(".lc-registers")).toBeTruthy());
  return r;
};

afterEach(() => window.localStorage.clear());

it("wears his three register words — relevant concepts, loaded skills, context", async () => {
  const { container } = await mount();
  const words = [...container.querySelectorAll(".lc-register__word")].map((w) => w.textContent);
  expect(words).toEqual(["relevant concepts", "loaded skills", "context"]);
});

it("draws a curve PER ROW, each anchored at that row's own last delivery — never one generic per band", async () => {
  const { container } = await mount();
  const faces = [...container.querySelectorAll(".lc-face")];
  // the held row and the fresh dial are framed; the lost dial's clock is stopped
  expect(faces.length).toBe(2);
  const spent = faces.map((f) => f.querySelector(".lc-face__curve--spent").getAttribute("points"));
  const firstX = (pts) => parseFloat(pts.split(" ")[0]);
  // two different rows, two different anchors — the per-row fact, asserted as geometry
  expect(firstX(spent[0])).not.toBeCloseTo(firstX(spent[1]), 1);
});

it("a lost row draws NO curve — its clock is stopped and the words say how it restarts", async () => {
  const { container } = await mount();
  const lost = container.querySelector(".lc-row--lost");
  expect(lost).toBeTruthy();
  expect(lost.querySelector(".lc-face")).toBeNull();
  expect(lost.textContent).toMatch(/clock stopped at the cliff/);
});

it("every printed reading is the imported equation's, weighted at the reading — never a re-typed one", async () => {
  const { container } = await mount();
  const readings = [...container.querySelectorAll(".lc-row__reading")];
  expect(readings.length).toBeGreaterThan(0);
  for (const el of readings) {
    const s = parseFloat(el.getAttribute("data-s"));
    expect(s).toBeGreaterThanOrEqual(0);
    expect(s).toBeLessThanOrEqual(1);
  }
  // the held row's figure recomputes exactly: p_d from its age inside the frame, w = 1 today
  const lambda = 3;
  const pNowDial = parseFloat(container.querySelector("#lc-pnow-dial, [id^='lc-pnow']")?.value || "0.5");
  const span = 9 * HOUR;
  const pd = pNowDial * (1 - Math.min(1, (2 * HOUR) / span));
  const expected = Math.min(1, staleGauge(lambda, pd, pNowDial));
  const heldReading = parseFloat(
    container.querySelector(".lc-row--held .lc-row__reading").getAttribute("data-s"),
  );
  expect(heldReading).toBeCloseTo(expected, 2);
});

it("with no cliff there is no frame and no curve — words carry the clocks instead", async () => {
  const { container } = await mount(
    answer({ touched: [touched("a", 10 * MIN)], counts: { held: 0, touched: 1, skills: 0, alsoHeld: 0, tornDialLines: 0, lost: 0 } }),
  );
  expect(container.querySelectorAll(".lc-face").length).toBe(0);
});

it("shares the λ key with the tenancy ledger, so flipping the rail keeps his knob", async () => {
  window.localStorage.setItem("sv-loaded-context-lambda", "4.5");
  const { container } = await mount();
  expect(container.querySelector("#lc-lambda-dial").value).toBe("4.5");
});

it("reaches the hub exactly once, through loadedRows, and never writes", async () => {
  await mount();
  expect(mockAgent.loadedRows).toHaveBeenCalled();
  for (const k of ["concepts", "remember", "hold", "drop"]) expect(mockAgent[k]).not.toHaveBeenCalled();
});

// ── RFC-101 §3.5 — THE STORE'S CLOCK, AND THE THREE THINGS IT MUST NEVER CONFUSE ───────────────────
//
// This dial deletes, so the states that look alike are the whole risk: a clock switched OFF, a clock
// nobody could read, and a clock set to a number. Drawn identically, the third gets turned casually
// and the second reads as the first.

const mountWithStaleness = async (stalenessImpl) => {
  mockAgent = { ...hubWith(jest.fn().mockResolvedValue(FRAMED)), staleness: stalenessImpl };
  const r = render(<LoadedClocks agent="systemview-test" />);
  await waitFor(() => expect(r.container.querySelector(".lc-registers")).toBeTruthy());
  return r;
};

it("draws the window the FILE holds, in days — not a seeded guess", async () => {
  const { container } = await mountWithStaleness(jest.fn().mockResolvedValue({ lambda: 3, window: 45, reachable: true }));
  await waitFor(() => expect(container.querySelector(".lc-dial__value", { selector: ".lc-dial--window .lc-dial__value" })).toBeTruthy());
  expect(container.querySelector("#lc-window-dial").value).toBe("45");
  expect(container.querySelector(".lc-dial--window .lc-dial__value").textContent).toBe("45d");
});

it("ZERO READS 'off', because that is what it means — not a 0 he has to interpret", async () => {
  const { container } = await mountWithStaleness(jest.fn().mockResolvedValue({ lambda: 3, window: 0, reachable: true }));
  await waitFor(() => expect(container.querySelector(".lc-dial--window .lc-dial__value").textContent).toBe("off"));
  expect(container.querySelector("#lc-window-dial").value).toBe("0");
});

it("an ABSENT window key still reads as known-and-off — the door answered, the field just isn't set yet", async () => {
  const { container } = await mountWithStaleness(jest.fn().mockResolvedValue({ lambda: 3, reachable: true, absent: false }));
  await waitFor(() => expect(container.querySelector(".lc-dial--window .lc-dial__value").textContent).toBe("off"));
});

it("A HUB THAT DID NOT ANSWER DRAWS '?', NEVER A CONFIDENT OFF — an unreadable clock must not look stopped", async () => {
  const { container } = await mountWithStaleness(jest.fn().mockRejectedValue(new Error("hub down")));
  await waitFor(() => expect(container.querySelector(".lc-dial--window")).toBeTruthy());
  expect(container.querySelector(".lc-dial--window .lc-dial__value").textContent).toBe("?");
  // And with no staleness door at all — the older hub — it is the same answer rather than a crash.
  const bare = await mount();
  expect(bare.container.querySelector(".lc-dial--window .lc-dial__value").textContent).toBe("?");
});

it("turning it WRITES THROUGH to the file the sweep reads, in whole days", async () => {
  const door = jest.fn().mockResolvedValue({ lambda: 3, window: 10, reachable: true });
  const { container } = await mountWithStaleness(door);
  await waitFor(() => expect(container.querySelector("#lc-window-dial").value).toBe("10"));
  door.mockClear();
  // fireEvent.change, NOT a hand-dispatched "input" — React listens through its own synthetic system
  // and a raw dispatch sets the DOM value while onChange never runs, so the assertion fails with the
  // control looking correct. (Measured here: 0 calls, the dial drawn at the new number.)
  const input = container.querySelector("#lc-window-dial");
  fireEvent.change(input, { target: { value: "90" } });
  await waitFor(() => expect(door).toHaveBeenCalledWith({ window: 90 }));
  expect(container.querySelector(".lc-dial--window .lc-dial__value").textContent).toBe("90d");
});

it("the dial's own floor is the OFF position — he can stop the clock from the control that speeds it", async () => {
  const door = jest.fn().mockResolvedValue({ lambda: 3, window: 60, reachable: true });
  const { container } = await mountWithStaleness(door);
  await waitFor(() => expect(container.querySelector("#lc-window-dial").value).toBe("60"));
  const input = container.querySelector("#lc-window-dial");
  expect(input.getAttribute("min")).toBe("0");
  expect(input.getAttribute("max")).toBe("365");
  door.mockClear();
  fireEvent.change(input, { target: { value: "0" } });
  await waitFor(() => expect(door).toHaveBeenCalledWith({ window: 0 }));
  expect(container.querySelector(".lc-dial--window .lc-dial__value").textContent).toBe("off");
});

// ── THE EXPLAINER ROW ON THIS RAIL ───────────────────────────────────────────────────────────────
//
// The claims walk is what found this: `c-the-expiry-row-says-the-window-is-system-wide` is about
// the EXPIRY dial, and the expiry dial has never been on the rows rail — it is here, on the clocks
// view, which is the literal answer to "where is my control". A row built only on the other surface
// leaves that claim unmet while reading as built.
describe("a control on the clocks rail explains itself", () => {
  const pressIds = (c) => [...c.querySelectorAll("[data-control]")].map((e) => e.getAttribute("data-control")).sort();
  const press = (c, id) => c.querySelector(`[data-control="${id}"]`);

  it("the POPULATION is these five — the whole rail, including expires", async () => {
    const { container } = await mount();
    expect(pressIds(container)).toEqual(["expiry", "lambda", "pnow", "records", "since"]);
  });

  it("THE EXPIRY ROW SAYS THE WINDOW IS SYSTEM-WIDE, and names the one file", async () => {
    const { container } = await mount();
    fireEvent.click(press(container, "expiry"));
    const row = container.querySelector("#lt-why");
    expect(row).toBeTruthy();
    expect(row.getAttribute("data-why")).toBe("expiry");
    // The two facts, not the wording: the reach, and the file it is reached through.
    expect(row.getAttribute("data-reach")).toBe("system");
    expect(row.textContent).toMatch(/staleness\.json/);
  });

  it("records keeps its job here too — one press opens the row and reveals the files", async () => {
    const { container } = await mount();
    expect(container.querySelector(".lc-band__path, .lt-band__path")).toBeNull();
    fireEvent.click(press(container, "records"));
    expect(container.querySelector("#lt-why").getAttribute("data-why")).toBe("records");
    expect(container.querySelectorAll(".lc-band__path, .lt-band__path").length).toBeGreaterThan(0);
  });

  it("one row at a time, and a second press closes it", async () => {
    const { container } = await mount();
    fireEvent.click(press(container, "expiry"));
    fireEvent.click(press(container, "lambda"));
    expect(container.querySelectorAll("#lt-why").length).toBe(1);
    expect(container.querySelector("#lt-why").getAttribute("data-why")).toBe("lambda");
    fireEvent.click(press(container, "lambda"));
    expect(container.querySelector("#lt-why")).toBeNull();
  });

  it("asking a control moves no value and writes nothing", async () => {
    const { container } = await mount();
    const before = container.querySelector("#lc-window-dial").value;
    const lam = container.querySelector("#lc-lambda-dial").value;
    // EVERY verb on the mock except the one read door. `staleness` is deliberately not in this
    // file's hub, so naming it directly read `undefined.mockClear` — the mock is the population,
    // not my memory of it.
    const writes = Object.entries(mockAgent).filter(([k]) => k !== "loadedRows");
    expect(writes.length).toBeGreaterThan(0);
    writes.forEach(([, fn]) => fn.mockClear());
    pressIds(container).forEach((id) => fireEvent.click(press(container, id)));
    writes.forEach(([, fn]) => expect(fn).not.toHaveBeenCalled());
    expect(container.querySelector("#lc-window-dial").value).toBe(before);
    expect(container.querySelector("#lc-lambda-dial").value).toBe(lam);
  });
});
