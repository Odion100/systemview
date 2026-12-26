// THE DELTA FRAME's own pins — the geometry his design converged on 2026-12-26, checked as
// arithmetic so the surface tests can check it as rendering.
import { deltaAxis, maxDeltaOf, BASE_DELTA_PCT } from "./delta";

const MIN = 60000;

describe("deltaAxis — the real-percent frame", () => {
  it("refuses to exist without real thresholds — a percent axis with invented ones is testimony", () => {
    expect(deltaAxis({})).toBeNull();
    expect(deltaAxis({ softPct: 50 })).toBeNull();
    expect(deltaAxis({ softPct: null, hardPct: 60 })).toBeNull();
    expect(deltaAxis({ softPct: 0, hardPct: 60 })).toBeNull();
  });

  it("runs RIGHT TO LEFT past the valve — zero on the right edge, the far edge past hard on the left", () => {
    const a = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 40, cliffAgoMs: 30 * MIN });
    expect(a.edgePct).toBe(62);
    expect(a.mirror).toBe(true);
    // His direction: "why is zero still on the fucking left side" — it is not, any more.
    expect(a.x(0)).toBe(100);
    expect(a.x(62)).toBe(0);
    expect(a.x(50)).toBeCloseTo(100 - (50 / 62) * 100, 5);
    // The cliff is the SOFT line and the bars can pass it: soft maps inside the axis, not at the edge.
    expect(a.x(a.soft)).toBeGreaterThan(0);
    // `len` is the unmirrored distance — what a bar's width and a max-delta offset are made of.
    expect(a.len(25)).toBeCloseTo((25 / 62) * 100, 5);
  });

  it("a tokenless moment beside a NEWEST reading is ABSENT, not token-zero — the Number(null) regression", () => {
    // The live-world bug, measured in his window: with `newestPos` on the answer, every tokenless
    // span end read as `Number(null) === 0` → "token position 0" → the origin, and every bar
    // collapsed to width 0. The suite missed it because its tokenless case omitted newestPos.
    const a = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 50, cliffAgoMs: 30 * MIN, newestPos: 500000 });
    expect(a.posOf(0, null)).toBeCloseTo(a.nowX, 5);
    expect(a.posOf(null, null)).toBeNull();
    // …while a GENUINE zero reading is a real position: the very start of the window.
    expect(a.posOf(0, 0)).toBe(a.x(0));
  });

  it("places a tokened moment for REAL — now's position scaled by the row's share of the newest reading", () => {
    const a = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 50, cliffAgoMs: 30 * MIN, newestPos: 500000 });
    // 450k of 500k → 90% of now's 50% → 45 window-points.
    expect(a.posOf(10 * MIN, 450000)).toBeCloseTo(a.x(45), 5);
    // The real reading wins over the age beside it — the age is not consulted at all.
    expect(a.posOf(0, 450000)).toBeCloseTo(a.x(45), 5);
  });

  it("stands in by time-share where no tokens are on record, and clamps pre-cliff moments to the origin", () => {
    const a = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 50, cliffAgoMs: 30 * MIN });
    // A third of the elapsed window remains → two thirds travelled → 2/3 of now's 50 points.
    expect(a.posOf(10 * MIN, null)).toBeCloseTo(a.x(50 * (2 / 3)), 5);
    // Before the cliff: the boundary re-delivered what survived it, so window-life begins at 0.
    expect(a.posOf(6 * 60 * MIN, null)).toBe(a.x(0));
    // Age zero IS now, span or no span.
    expect(a.posOf(0, null)).toBeCloseTo(a.nowX, 5);
  });

  it("an aged, tokenless moment with NO cliff anchor is UNPLACEABLE — null, never a confident spot", () => {
    const a = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 50, cliffAgoMs: null });
    expect(a.posOf(10 * MIN, null)).toBeNull();
    expect(a.posOf(0, null)).toBeCloseTo(a.nowX, 5);
    expect(a.posOf(10 * MIN, 400000)).toBeNull(); // tokens without a newest reading are no better
  });

  it("names its marks: the cliff is a boundary line through the lanes, the hard valve is rulerOnly", () => {
    const a = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 40, cliffAgoMs: 30 * MIN });
    const byLabel = Object.fromEntries(a.ticks.map((t) => [t.label, t]));
    expect(byLabel["0%"].pct).toBe(100); // the origin tick rides the mirror too
    expect(byLabel["auto-compact · 50%"].boundary).toBe(true);
    // The valve draws through the lanes too — his ask, once a bar read past the soft line: two
    // compaction lines, each its own tone, where a bar stands between them readable at a glance.
    expect(byLabel["hard valve · 60%"].hard).toBe(true);
    expect(byLabel["hard valve · 60%"].rulerOnly).toBeUndefined();
    expect(byLabel.now.pct).toBeCloseTo(a.x(40), 5);
  });

  it("clamps now inside the axis — the dial can say 95 and the frame answers with the truth it can hold", () => {
    const a = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 95, cliffAgoMs: 30 * MIN });
    expect(a.np).toBe(61); // edge − 1
  });
});

describe("maxDeltaOf — base pulled down by weight", () => {
  it("is the base at the identity, halves at weight 2, and treats an unusable weight as unsaid", () => {
    expect(BASE_DELTA_PCT).toBe(25);
    expect(maxDeltaOf(1)).toBe(25);
    expect(maxDeltaOf(2)).toBe(12.5);
    expect(maxDeltaOf(null)).toBe(25);
    expect(maxDeltaOf("fast")).toBe(25);
    expect(maxDeltaOf(0)).toBe(25);
  });
});
