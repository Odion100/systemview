import fs from "fs";
import path from "path";
import { windowFrame, lastMet, firstMet, weightOf, rowGauge, clockOrder, curvePoints, SAMPLES } from "./clocks";
import { buildBands } from "../LoadedTenancy/lanes";
import { staleGauge } from "../LoadedTenancy/gauge";

// THE CLOCK LAYER IS THE ONLY PLACE THIS PRESENTATION MAKES COORDINATES, so it is the one place a
// second spelling of the equation could hide. Every number below is checked AGAINST THE IMPORT —
// `staleGauge` from gauge.js — never against a re-typed formula, because the test re-typing the
// equation would be the drift it exists to catch.

const NOW = 1798147076635;
const MIN = 60000;
const HOUR = 60 * MIN;

const cliffAt = (agoMs) => ({ at: NOW - agoMs, agoMs });

describe("the window frame — window coordinates out of time, anchored at the cliff", () => {
  it("maps time linearly from the cliff (p=0) onto [0, pNow], now at pNow", () => {
    const f = windowFrame(cliffAt(30 * MIN), NOW, 0.5);
    expect(f.pNow).toBe(0.5);
    expect(f.span).toBe(30 * MIN);
    // delivered right now → the whole elapsed window had passed → p_d = pNow
    expect(f.toPd(0)).toBeCloseTo(0.5, 10);
    // delivered at the cliff itself → p_d = 0
    expect(f.toPd(30 * MIN)).toBe(0);
    // 28m ago in a 30m window: 2/30 of the elapsed window had passed → 0.5 · (2/30)
    expect(f.toPd(28 * MIN)).toBeCloseTo(0.5 * (2 / 30), 10);
    expect(f.toPd(2 * MIN)).toBeCloseTo(0.5 * (28 / 30), 10);
  });

  it("reads a delivery BEFORE the cliff as p=0 — the boundary re-delivered it, which is the window's birth", () => {
    const f = windowFrame(cliffAt(30 * MIN), NOW, 0.5);
    expect(f.toPd(45 * MIN)).toBe(0);
    expect(f.toPd(20 * 24 * HOUR)).toBe(0);
  });

  it("an undated moment has NO position — null in, null out, never the cliff", () => {
    const f = windowFrame(cliffAt(30 * MIN), NOW, 0.5);
    expect(f.toPd(null)).toBeNull();
    expect(f.toPd(undefined)).toBeNull();
    expect(f.toPd("nonsense")).toBeNull();
  });

  it("keeps a supplied now strictly inside the window — both edges would be the frame testifying", () => {
    expect(windowFrame(cliffAt(HOUR), NOW, 1).pNow).toBe(0.99);
    expect(windowFrame(cliffAt(HOUR), NOW, 0).pNow).toBe(0.01);
    expect(windowFrame(cliffAt(HOUR), NOW, -3).pNow).toBe(0.01);
    expect(windowFrame(cliffAt(HOUR), NOW, "x")).toBeNull();
  });

  it("with no cliff there is no frame — nothing invents a window's birth", () => {
    expect(windowFrame({ at: null, agoMs: null }, NOW, 0.5)).toBeNull();
    expect(windowFrame(null, NOW, 0.5)).toBeNull();
    // a cliff AT now (or somehow after it) has no elapsed window to map time onto
    expect(windowFrame({ at: NOW }, NOW, 0.5)).toBeNull();
    expect(windowFrame({ at: NOW + MIN }, NOW, 0.5)).toBeNull();
  });
});

// THE SMALL CLOCK'S ANCHOR, per group — the last RECORDED moment standing in for the last delivery
// until RFC-100 §1's ledger lands, and the ledger adopted the day it ships.
describe("lastMet — the small clock's anchor, named per group", () => {
  const lanesOf = (res) => {
    const { bands } = buildBands({ now: NOW, ...res });
    return Object.fromEntries(bands.map((b) => [b.id, b.lanes]));
  };

  it("a dial's last meeting is its latest touch, and its first is firstAt — the dials already carry two clocks", () => {
    const { concepts } = lanesOf({
      touched: [{ kind: "concept", id: "p", scope: "s", at: NOW - 2 * MIN, firstAt: NOW - 90 * MIN, dials: 4, ageMs: 2 * MIN, refreshed: true }],
    });
    expect(lastMet(concepts[0], NOW)).toBe(2 * MIN);
    expect(firstMet(concepts[0])).toBe(90 * MIN);
  });

  it("a run's last meeting is its last write, falling back to the open moment the prose arrived at", () => {
    const { skills } = lanesOf({
      skills: [
        { kind: "skill", name: "written", run: "r1", openedAt: NOW - 55 * MIN, updatedAt: NOW - 3 * MIN, ageMs: 55 * MIN, open: true },
        { kind: "skill", name: "unwritten", run: "r2", openedAt: NOW - 20 * MIN, ageMs: 20 * MIN, open: true },
      ],
    });
    expect(lastMet(skills[0], NOW)).toBe(3 * MIN);
    expect(lastMet(skills[1], NOW)).toBe(20 * MIN);
    expect(firstMet(skills[0])).toBe(55 * MIN);
  });

  it("a hold's one recorded meeting is heldAt today — and the deliveredAt[] ledger is adopted the day the door ships it", () => {
    const { held } = lanesOf({
      held: [
        { kind: "concept", id: "today", scope: "s", heldAt: NOW - 6 * HOUR, heldForMs: 6 * HOUR, run: "r1" },
        {
          kind: "concept",
          id: "ledgered",
          scope: "s",
          heldAt: NOW - 6 * HOUR,
          heldForMs: 6 * HOUR,
          run: "r1",
          // the §1 shape: appended, never rewritten — the LATEST entry is the last meeting
          deliveredAt: [
            { at: NOW - 5 * HOUR, p: 0.1, moment: "collection" },
            { at: NOW - 20 * MIN, p: 0.6, moment: "boundary" },
          ],
        },
        // a torn ledger (no usable `at`) falls back to heldAt rather than inventing a meeting
        { kind: "concept", id: "torn", scope: "s", heldAt: NOW - HOUR, heldForMs: HOUR, run: "r1", deliveredAt: [{ p: 0.2 }] },
      ],
    });
    expect(lastMet(held[0], NOW)).toBe(6 * HOUR);
    expect(lastMet(held[1], NOW)).toBe(20 * MIN);
    expect(lastMet(held[2], NOW)).toBe(HOUR);
    // the big clock is untouched by the ledger: first acquaintance keeps its date (§1's second claim)
    expect(firstMet(held[1])).toBe(6 * HOUR);
  });

  it("an undated lane answers null, never zero — zero would be the most alarming possible value", () => {
    const { held } = lanesOf({ held: [{ kind: "concept", id: "ghost", scope: "s", heldAt: null, heldForMs: null, run: "r1" }] });
    expect(lastMet(held[0], NOW)).toBeNull();
    expect(firstMet(held[0])).toBeNull();
  });
});

describe("weight is the rot speed and nothing else (RFC-100 §3)", () => {
  it("defaults to 1 wherever the door shipped nothing usable — absent, torn, zero, negative", () => {
    expect(weightOf({})).toBe(1);
    expect(weightOf({ weight: null })).toBe(1);
    expect(weightOf({ weight: "nonsense" })).toBe(1);
    expect(weightOf({ weight: 0 })).toBe(1);
    expect(weightOf({ weight: -3 })).toBe(1);
    expect(weightOf(null)).toBe(1);
  });

  it("takes the door's figure when one ships", () => {
    expect(weightOf({ weight: 4 })).toBe(4);
    expect(weightOf({ weight: "2.5" })).toBe(2.5);
    expect(weightOf({ weight: 0.5 })).toBe(0.5);
  });

  it("multiplies the READING — min(1, w·S) off the imported gauge — and never the exponent", () => {
    const f = windowFrame(cliffAt(30 * MIN), NOW, 0.5);
    const pd = f.toPd(20 * MIN);
    const base = staleGauge(3, pd, 0.5);
    expect(rowGauge(f, 3, pd, 1)).toBeCloseTo(base, 10);
    expect(rowGauge(f, 3, pd, 4)).toBeCloseTo(Math.min(1, 4 * base), 10);
    // a heavy enough weight clamps at 1 — more rotten than fully rotten is not a reading
    expect(rowGauge(f, 3, pd, 400)).toBe(1);
    // and an unusable weight is the identity, same rule as weightOf
    expect(rowGauge(f, 3, pd, 0)).toBeCloseTo(base, 10);
  });

  it("rowGauge is null where there is nothing to read — no frame, or no position", () => {
    const f = windowFrame(cliffAt(30 * MIN), NOW, 0.5);
    expect(rowGauge(null, 3, 0.2, 1)).toBeNull();
    expect(rowGauge(f, 3, null, 1)).toBeNull();
  });

  it("at λ→0 the reading degrades to the plain relative delta, because the gauge does", () => {
    const f = windowFrame(cliffAt(30 * MIN), NOW, 0.5);
    const pd = f.toPd(20 * MIN);
    expect(rowGauge(f, 0, pd, 1)).toBeCloseTo((0.5 - pd) / (1 - pd), 10);
  });
});

// THE SORT IS THE SCHEDULER'S (RFC-100 §4) — least recently delivered first, and NOTHING bribes it:
// not λ, not weight, not the gauge. The ranking under any rising cost curve needs no constant.
describe("clockOrder — the unbribable sort", () => {
  const lane = (name, group, lastAgo, over = {}) => ({
    key: name,
    group,
    name,
    startAge: lastAgo,
    endAge: group === "concept" ? lastAgo : 0,
    row: group === "skill" ? { updatedAt: lastAgo === null ? null : NOW - lastAgo } : {},
    ...over,
  });

  it("orders least recently delivered first, undated last, ties by the door's own order", () => {
    const lanes = [
      lane("fresh", "concept", 2 * MIN),
      lane("ghost", "concept", null, { endAge: null, startAge: null }),
      lane("ancient", "concept", 50 * MIN),
      lane("mid", "concept", 28 * MIN),
    ];
    expect(clockOrder(lanes, NOW).map((l) => l.name)).toEqual(["ancient", "mid", "fresh", "ghost"]);
  });

  it("a heavy row does not jump the queue — weight is not an input", () => {
    const lanes = [lane("old-light", "concept", 40 * MIN), lane("new-heavy", "concept", 5 * MIN, { row: { weight: 100 } })];
    expect(clockOrder(lanes, NOW).map((l) => l.name)).toEqual(["old-light", "new-heavy"]);
  });

  it("is stable and non-destructive — the door's array is untouched", () => {
    const lanes = [lane("a", "concept", 10 * MIN), lane("b", "concept", 10 * MIN)];
    const out = clockOrder(lanes, NOW);
    expect(out.map((l) => l.name)).toEqual(["a", "b"]);
    expect(out).not.toBe(lanes);
    expect(lanes.map((l) => l.name)).toEqual(["a", "b"]);
    expect(clockOrder([], NOW)).toEqual([]);
    expect(clockOrder(null, NOW)).toEqual([]);
  });
});

describe("curvePoints — one row's own curve, every y the imported equation's", () => {
  const parse = (pts) => pts.split(" ").map((pair) => pair.split(",").map(Number));

  it("starts at the row's own p_d, ends where asked, and every sample is min(1, w·staleGauge)", () => {
    const pd = 0.2;
    const pts = parse(curvePoints(3, pd, 1, pd, 0.5));
    expect(pts).toHaveLength(SAMPLES + 1);
    expect(pts[0][0]).toBeCloseTo(pd * 100, 1);
    expect(pts[0][1]).toBeCloseTo(99, 1); // S = 0 at its own delivery
    expect(pts[pts.length - 1][0]).toBeCloseTo(50, 1);
    for (let i = 0; i <= SAMPLES; i += 1) {
      const p = pd + (i / SAMPLES) * (0.5 - pd);
      expect(pts[i][1]).toBeCloseTo(100 - Math.min(1, staleGauge(3, pd, p)) * 98 - 1, 1);
    }
  });

  it("rises monotonically — time and cost run the same way, left to right", () => {
    const pts = parse(curvePoints(3, 0.1, 1, 0.1, 1));
    for (let i = 1; i < pts.length; i += 1) {
      expect(pts[i][0]).toBeGreaterThan(pts[i - 1][0]);
      expect(pts[i][1]).toBeLessThanOrEqual(pts[i - 1][1]);
    }
    // and the full life ends spent: S = 1 at the boundary
    expect(pts[pts.length - 1][1]).toBeCloseTo(1, 1);
  });

  it("a weighted curve is the same curve read faster — each y is the weighted reading, clamped", () => {
    const pd = 0.1;
    const w = parse(curvePoints(3, pd, 3, pd, 1));
    for (let i = 0; i <= SAMPLES; i += 1) {
      const p = pd + (i / SAMPLES) * (1 - pd);
      expect(w[i][1]).toBeCloseTo(100 - Math.min(1, 3 * staleGauge(3, pd, p)) * 98 - 1, 1);
    }
  });
});

// ── THE FOLDER ITSELF — the bounds, asserted against the source ───────────────────────────────
describe("the folder itself", () => {
  const here = __dirname;
  const sources = fs
    .readdirSync(here)
    .filter((f) => f.endsWith(".js") && !f.endsWith(".test.js"))
    .map((f) => [f, fs.readFileSync(path.join(here, f), "utf8")]);

  it("reaches the hub at exactly two doors — `loadedRows` the read, `staleness` the dial's home (RFC-100 slice 7)", () => {
    const importers = sources.filter(([, text]) => /utils\/hub/.test(text));
    expect(importers.map(([f]) => f)).toEqual(["LoadedClocks.js"]);
    const text = importers[0][1];
    const calls = [...text.matchAll(/\bhub\.([A-Za-z]+)\s*\(/g)].map((m) => m[1]);
    expect([...new Set(calls)].sort()).toEqual(["loadedRows", "staleness"]);
  });

  it("never re-types the equation — no exponential and no local threshold anywhere in this folder", () => {
    for (const [f, text] of sources) {
      const code = text.replace(/\/\/[^\n]*/g, "");
      expect([f, /Math\.exp|Math\.E\b/.test(code)]).toEqual([f, false]);
      expect([f, /threshold/i.test(code)]).toEqual([f, false]);
    }
  });

  it("imports the gauge and the lane layer from the sibling, never copies of them", () => {
    const clocks = sources.find(([f]) => f === "clocks.js")[1];
    expect(clocks).toMatch(/from "\.\.\/LoadedTenancy\/gauge"/);
    const view = sources.find(([f]) => f === "LoadedClocks.js")[1];
    expect(view).toMatch(/from "\.\.\/LoadedTenancy\/lanes"/);
    expect(view).toMatch(/from "\.\.\/LoadedTenancy\/ruler"/);
  });

  // CLOCKS IS THE ONLY SURFACE THAT STILL CARRIES λ, and that is the point rather than an accident
  // (RFC-102 §B). This used to assert the two folders SHARED the key so one dial survived the
  // presentation flip. The tenancy rail no longer has a λ dial at all: it never consumed λ
  // downstream — it drew a picture with it — while clocks grades every row through rowGauge, so
  // the knob left the surface that only drew it and stayed on the one it is an input to.
  //
  // The assertion that matters now is the INVERSE: clocks owns the key, and the tenancy folder has
  // no second spelling of it to drift against.
  it("owns the λ storage key alone — the tenancy rail no longer carries one to drift from", () => {
    const keyOf = (text) => {
      const m = text.match(/LAMBDA_KEY = "([^"]+)"/);
      return m && m[1];
    };
    const mine = keyOf(sources.find(([f]) => f === "LoadedClocks.js")[1]);
    const theirs = keyOf(fs.readFileSync(path.join(here, "..", "LoadedTenancy", "LoadedTenancy.js"), "utf8"));
    expect(mine).toBe("sv-loaded-context-lambda");
    expect(theirs).toBeNull();
  });
});
