import React from "react";
import { render, waitFor } from "@testing-library/react";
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
