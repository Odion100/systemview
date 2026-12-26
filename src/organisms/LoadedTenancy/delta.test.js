// THE DELTA FRAME's own pins — the geometry his design converged on 2026-12-26, checked as
// arithmetic so the surface tests can check it as rendering. Second convergence same day: NO TIME
// FACTOR ("there is no time factor") — nothing here consumes an age, so these pins hold whatever
// the clock does, by construction.
import { deltaAxis, maxDeltaOf, BASE_DELTA_PCT, clampBaseDelta } from "./delta";

describe("deltaAxis — the real-percent frame", () => {
  it("refuses to exist without real thresholds — a percent axis with invented ones is testimony", () => {
    expect(deltaAxis({})).toBeNull();
    expect(deltaAxis({ softPct: 50 })).toBeNull();
    expect(deltaAxis({ softPct: null, hardPct: 60 })).toBeNull();
    expect(deltaAxis({ softPct: 0, hardPct: 60 })).toBeNull();
  });

  it("runs RIGHT TO LEFT past the valve — zero on the right edge, the far edge past hard on the left", () => {
    const a = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 40 });
    expect(a.edgePct).toBe(62);
    expect(a.mirror).toBe(true);
    // His direction: "why is zero still on the fucking left side" — it is not, any more.
    expect(a.x(0)).toBe(100);
    expect(a.x(62)).toBe(0);
    expect(a.x(50)).toBeCloseTo(100 - (50 / 62) * 100, 5);
    // The cliff is the SOFT line and the bars can pass it: soft maps inside the axis, not at the edge.
    expect(a.x(a.soft)).toBeGreaterThan(0);
    // `len` is the unmirrored distance — what a bar's width is made of.
    expect(a.len(25)).toBeCloseTo((25 / 62) * 100, 5);
  });

  it("holds NO time mapping at all — his ruling: there is no time factor", () => {
    const a = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 50, newestPos: 500000 });
    // The ruler shape-compat answers null for any age: the frame cannot place a moment by its
    // clock, because nothing on this chart moves between measurements.
    expect(a.pct(0)).toBeNull();
    expect(a.pct(10 * 60000)).toBeNull();
    expect(a.posOf).toBeUndefined();
  });

  it("plants a foot from a MEASUREMENT or not at all — ledger position first, token share second, null when the record says nothing", () => {
    const a = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 50, newestPos: 500000 });
    // A held row's ledger position is a raw-window fraction, placed directly.
    expect(a.footQ({ p: 0.3 })).toBeCloseTo(30, 5);
    // …and it wins over a token reading when both exist.
    expect(a.footQ({ p: 0.3, tokens: 450000 })).toBeCloseTo(30, 5);
    // A dial's tokens place as its share of the newest reading: 450k of 500k → 90% of now's 50.
    expect(a.footQ({ tokens: 450000 })).toBeCloseTo(45, 5);
    // The Number(null) regression, third of its family: a GENUINE zero is a real place…
    expect(a.footQ({ p: 0 })).toBe(0);
    // …and absence is absence — never token-position-0, never the origin by default.
    expect(a.footQ({})).toBeNull();
    expect(a.footQ({ p: null, tokens: null })).toBeNull();
    // Tokens with no newest reading are no better than nothing.
    const bare = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 50 });
    expect(bare.footQ({ tokens: 450000 })).toBeNull();
  });

  it("grows the head by WEIGHT × the real gain, capped at the finish distance — weight is the bar's speed, never the line's place", () => {
    const a = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 50 });
    // Unweighted, the head aligns with now — "if there's no weight, the now would align with the bars."
    expect(a.headQ(30, 1)).toBeCloseTo(50, 5);
    expect(a.headQ(30, null)).toBeCloseTo(50, 5);
    // Weight 2 grows 2% per real 1% — and runs AHEAD of now: "the bars would get ahead of the now.
    // Okay, that just confirms the logic."
    expect(a.headQ(40, 2)).toBeCloseTo(60, 5);
    // Under 1 grows slower.
    expect(a.headQ(30, 0.5)).toBeCloseTo(40, 5);
    // The cap: the bar only goes to the delta we say is the max — 25 points displayed.
    expect(a.headQ(10, 2)).toBeCloseTo(35, 5);
    expect(a.headQ(10, 1)).toBeCloseTo(35, 5); // real gain 40 also caps at 25
    // A foot ahead of now has gained nothing: the bar is a point, never negative.
    expect(a.headQ(55, 2)).toBeCloseTo(55, 5);
    // An EXPLICIT zero is FROZEN — the lost row — not "unsaid": zero means something here.
    expect(a.headQ(30, 0)).toBeCloseTo(30, 5);
  });

  it("draws every finish line at the SAME static distance — 25 from the foot; maxDeltaOf is the arrival arithmetic, not geometry", () => {
    const a = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 50 });
    expect(a.finishQ(30)).toBe(55);
    expect(a.finishQ(0)).toBe(BASE_DELTA_PCT);
    expect(a.finishQ(null)).toBeNull();
    // The weighted bar ARRIVES at the static line exactly when the real gain is 25 ÷ w: before
    // that gain it is short of the line, at it the head touches, and past it the cap holds.
    const before = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 40 });
    expect(before.headQ(30, 2)).toBeLessThan(before.finishQ(30));
    const atArrival = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 30 + maxDeltaOf(2) });
    expect(atArrival.headQ(30, 2)).toBeCloseTo(atArrival.finishQ(30), 5);
    expect(a.headQ(30, 2)).toBeCloseTo(a.finishQ(30), 5); // np 50: past arrival, capped AT the line
  });

  it("names its marks: the cliff is a boundary line through the lanes, the hard valve beside it", () => {
    const a = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 40 });
    const byLabel = Object.fromEntries(a.ticks.map((t) => [t.label, t]));
    expect(byLabel["0%"].pct).toBe(100); // the origin tick rides the mirror too
    // THE PERCENT LEADS AND THE NAME FOLLOWS — the word before the number pushed it off its mark.
    expect(byLabel["50% · auto-compact"].boundary).toBe(true);
    expect(byLabel["50% · auto-compact"].pct).toBeCloseTo(a.x(50), 5);
    expect(byLabel["60% · hard valve"].hard).toBe(true);
    expect(byLabel["60% · hard valve"].rulerOnly).toBeUndefined();
    // The moving tick says its percentage — the word "now" is gone from the delta frame.
    const nowTick = a.ticks.find((t) => t.now);
    expect(nowTick.label).toBe("40%");
    expect(nowTick.pct).toBeCloseTo(a.x(40), 5);
  });

  it("clamps now inside the axis — the dial can say 95 and the frame answers with the truth it can hold", () => {
    const a = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 95 });
    expect(a.np).toBe(61); // edge − 1
  });
});

describe("maxDeltaOf — the arrival arithmetic", () => {
  it("is the base at the identity, halves at weight 2, and treats an unusable weight as unsaid", () => {
    expect(BASE_DELTA_PCT).toBe(25);
    expect(maxDeltaOf(1)).toBe(25);
    expect(maxDeltaOf(2)).toBe(12.5);
    expect(maxDeltaOf(null)).toBe(25);
    expect(maxDeltaOf("fast")).toBe(25);
    expect(maxDeltaOf(0)).toBe(25);
  });
});

describe("the max-delta knob — his dial on the finish distance", () => {
  // "I should be able to control what the delta is… bring it down to two just to see if they all
  // fire." The base is a parameter with 25 as its default: every cap and every finish line reads
  // the one number, so the dial moves the whole geometry together or not at all.
  it("caps the head and places the finish line at the dialed base", () => {
    const a = deltaAxis({ softPct: 50, hardPct: 60, nowPct: 50, baseDelta: 2 });
    expect(a.base).toBe(2);
    expect(a.headQ(40, 1)).toBe(42); // 10 real points of gain, capped at the dialed 2
    expect(a.headQ(40, 2)).toBe(42); // the fast one fired too — same cap
    expect(a.finishQ(40)).toBe(42);
  });
  it("defaults to 25 and refuses junk by falling back, never by exploding the axis", () => {
    expect(deltaAxis({ softPct: 50, hardPct: 60, nowPct: 50 }).base).toBe(25);
    expect(deltaAxis({ softPct: 50, hardPct: 60, nowPct: 50, baseDelta: 500 }).base).toBe(25);
    expect(deltaAxis({ softPct: 50, hardPct: 60, nowPct: 50, baseDelta: "junk" }).base).toBe(25);
    expect(clampBaseDelta(2)).toBe(2);
    expect(clampBaseDelta(0)).toBe(25);
  });
  it("maxDeltaOf scales off the dialed base — arrival arithmetic follows the knob", () => {
    expect(maxDeltaOf(2, 10)).toBe(5);
    expect(maxDeltaOf(0.5, 10)).toBe(20);
    expect(maxDeltaOf(1, "junk")).toBe(25);
  });
});
