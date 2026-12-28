import fs from "fs";
import path from "path";
import { makeRuler, humanAge, clockOf, MINUTE, HOUR, DAY, WEEK } from "./ruler";
import { buildBands, cliffMark, recordState } from "./lanes";
import { staleGauge } from "./gauge";

// THE RULER IS THE ONLY MEASUREMENT THIS SURFACE MAKES, so it is the one place a score could hide:
// a threshold, a band, a value that stops being monotonic. These claims are that it is a map and
// nothing else — ordered, labelled in real durations, and with no input but an age and the largest
// age on screen.

describe("the age ruler is a map and not a judgment", () => {
  it("puts now at the right edge and older strictly further left", () => {
    const r = makeRuler(20 * DAY);
    expect(r.pct(0)).toBe(100);
    const ages = [MINUTE, 10 * MINUTE, HOUR, 6 * HOUR, DAY, WEEK, 20 * DAY];
    const xs = ages.map(r.pct);
    for (let i = 1; i < xs.length; i += 1) expect(xs[i]).toBeLessThan(xs[i - 1]);
    expect(xs[xs.length - 1]).toBeGreaterThan(0);
  });

  it("names every tick with a real duration — there is no unlabelled gradation to read a scale into", () => {
    const r = makeRuler(3 * HOUR);
    expect(r.ticks[0]).toMatchObject({ age: 0, label: "now", pct: 100 });
    for (const t of r.ticks.slice(1)) {
      expect(t.age).toBeGreaterThan(0);
      expect(t.label).toMatch(/^\d+(m|h|d|w|mo|y)$/);
      expect(r.pct(t.age)).toBeCloseTo(t.pct, 6);
    }
  });

  it("spans to the named duration ABOVE the oldest row, so nothing is pinned to the left edge", () => {
    expect(makeRuler(20 * DAY).span).toBe(4 * WEEK);
    expect(makeRuler(HOUR).span).toBe(6 * HOUR);
    // An empty answer still produces a usable axis rather than a divide by zero.
    expect(makeRuler(0).span).toBe(MINUTE);
    expect(makeRuler(0).pct(0)).toBe(100);
  });

  // THE MUTATION THIS CLAIM EXISTS FOR, and the first version of it did not catch: swapping the log
  // map for a linear one. The tell is NOT where the ancient row lands — a linear axis puts that
  // further left, if anything — it is that a linear axis eats the working session. Measured on the
  // live span (4w, because one run has been open twenty days), five minutes ago and fifty minutes
  // ago land 0.11% of the track apart on a linear axis and are the same pixel.
  it("keeps a working session legible under an axis a twenty-day row forced wide", () => {
    const r = makeRuler(20 * DAY);
    const linearGap = (((50 - 5) * MINUTE) / r.span) * 100;
    expect(linearGap).toBeLessThan(0.2);
    expect(r.pct(5 * MINUTE) - r.pct(50 * MINUTE)).toBeGreaterThan(15);
    // and the ancient row is still the leftmost thing on the track
    expect(r.pct(20 * DAY)).toBeLessThan(r.pct(WEEK));
  });

  it("clamps rather than running off the track, and never returns a non-number", () => {
    const r = makeRuler(HOUR);
    expect(r.pct(-5)).toBe(100);
    expect(r.pct(10 * 365 * DAY)).toBe(0);
    expect(r.pct(null)).toBe(100);
    expect(Number.isFinite(r.pct(undefined))).toBe(true);
  });
});

describe("a duration is formatted, never graded", () => {
  it.each([
    [0, "0s"],
    [4000, "4s"],
    [90 * 1000, "1m"],
    [26 * MINUTE, "26m"],
    [HOUR, "1h"],
    [2 * HOUR + 14 * MINUTE, "2h 14m"],
    [20 * DAY + 3 * HOUR, "20d 3h"],
  ])("%p reads as %p", (ms, out) => {
    expect(humanAge(ms)).toBe(out);
  });

  // A MISSING MOMENT IS NOT ZERO. A hold with no `heldAt` rendered as "0s" would read as the most
  // alarming possible value out of a record that said nothing at all.
  it("says nothing when the record said nothing", () => {
    expect(humanAge(null)).toBe("—");
    expect(humanAge(undefined)).toBe("—");
    expect(humanAge("nonsense")).toBe("—");
    expect(clockOf(null)).toBe("—");
    expect(clockOf(0)).toBe("—");
  });

  // The rollover that makes "3h 60m" — rounding the minutes of a 3h59m30s duration.
  it("never rolls a unit over into itself", () => {
    expect(humanAge(3 * HOUR + 59 * MINUTE + 50 * 1000)).toBe("4h");
    expect(humanAge(2 * DAY + 23 * HOUR + 50 * MINUTE)).toBe("3d");
  });
});

describe("a record's four answers are kept apart at the source", () => {
  it.each([
    [{ reachable: false, absent: false }, 0, "unreadable"],
    [{ reachable: false, absent: false }, 3, "unreadable"],
    [{ reachable: true, absent: true }, 0, "absent"],
    // Rows beside an `absent` flag is contradictory data; the rows are the checkable half.
    [{ reachable: true, absent: true }, 1, "ok"],
    [{ reachable: true, absent: false }, 0, "empty"],
    [{ reachable: true, absent: false }, 2, "ok"],
    [null, 0, "unknown"],
  ])("%p with %p lanes is %p", (source, lanes, out) => {
    expect(recordState(source, lanes)).toBe(out);
  });
});

describe("the bands", () => {
  const NOW = 1798147076635;
  const res = {
    now: NOW,
    held: [{ kind: "concept", id: "claim", scope: "system", heldAt: NOW - HOUR, heldForMs: HOUR, run: "r1" }],
    touched: [{ kind: "concept", id: "p", scope: "system", at: NOW - MINUTE, firstAt: NOW - 10 * MINUTE, dials: 3, ageMs: MINUTE, refreshed: true, how: ["lookup", "search"] }],
    skills: [{ kind: "skill", name: "s", run: "rX", openedAt: NOW - 2 * HOUR, updatedAt: NOW - HOUR, ageMs: 2 * HOUR, done: 1, total: 4, open: false }],
    counts: { held: 1, touched: 1, skills: 1, alsoHeld: 0, tornDialLines: 0 },
    sources: { holds: { reachable: true, absent: false }, dials: { reachable: true, absent: false }, runs: { reachable: true, absent: false } },
  };

  it("report the oldest age across all three, because the ruler is shared", () => {
    expect(buildBands(res).maxAge).toBe(2 * HOUR);
  });

  it("give a hold and an open run the now edge and a closed run its last write", () => {
    const { bands } = buildBands(res);
    const byId = Object.fromEntries(bands.map((b) => [b.id, b]));
    expect(byId.held.lanes[0]).toMatchObject({ reachesNow: true, endAge: 0, startAge: HOUR });
    expect(byId.skills.lanes[0]).toMatchObject({ reachesNow: false, startAge: 2 * HOUR, endAge: HOUR });
    expect(byId.concepts.lanes[0]).toMatchObject({ reachesNow: false, hasSpan: true, startAge: 10 * MINUTE, endAge: MINUTE });
  });

  it("carry the door's own row untouched, so the detail prints the record and not a copy of it", () => {
    const { bands } = buildBands(res);
    expect(bands[0].lanes[0].row).toBe(res.held[0]);
  });

  it("survive an answer with nothing in it", () => {
    expect(buildBands(null)).toEqual({ bands: [], maxAge: 0 });
    const empty = buildBands({ now: NOW });
    expect(empty.maxAge).toBe(0);
    expect(empty.bands.map((b) => b.lanes.length)).toEqual([0, 0, 0]);
  });
});

// ── THE CLIFF, AS A FACT BEFORE IT IS A MARK ──────────────────────────────────────────────────
// The two absences the door refuses to flatten have to survive the trip into the lane layer, so
// they are pinned here: "no mark in the retained window" and "no record at all" are different
// answers, and "the answer carried no cliff" is a third.
describe("the cliff is normalised without either absence being flattened", () => {
  const NOW = 1798147076635;
  const withCliff = (cliff, compactions = { dir: "/l", reachable: true, absent: false }) =>
    cliffMark({ now: NOW, cliff, sources: { compactions } });

  it("carries the mark, its session and the door's own elapsed time", () => {
    const m = withCliff({
      at: NOW - 14 * MINUTE,
      session: "7225a2d7",
      agent: "systemview-test",
      agoMs: 14 * MINUTE,
      count: 34,
      trackedSince: "2026-12-10",
      cost: null,
      costAbsent: "this compaction row carries no token counts — it predates autobot G-119's fix",
    });
    expect(m).toMatchObject({
      told: true,
      at: NOW - 14 * MINUTE,
      agoMs: 14 * MINUTE,
      session: "7225a2d7",
      by: "systemview-test",
      count: 34,
      trackedSince: "2026-12-10",
      cost: null,
      state: "ok",
    });
    expect(m.costAbsent).toContain("G-119");
  });

  it("falls back to now-minus-at only when the door shipped no elapsed time", () => {
    expect(withCliff({ at: NOW - HOUR, agoMs: null }).agoMs).toBe(HOUR);
    // and the door's own number WINS, because the two can only disagree on an old answer
    expect(withCliff({ at: NOW - HOUR, agoMs: 42 }).agoMs).toBe(42);
  });

  // THE DISTINCTION THE WHOLE SLICE TURNS ON. A retained window with no mark can only say "none
  // since that date"; no ledger day at all can say nothing whatsoever. Flattening these two into
  // "never compacted" is the exact lie this surface exists not to tell.
  it("tells no-mark-in-the-window from no-record-to-have-carried-one", () => {
    const inWindow = withCliff({ at: null, agoMs: null, count: 0, trackedSince: "2026-12-10" });
    expect(inWindow).toMatchObject({ told: true, at: null, agoMs: null, trackedSince: "2026-12-10", state: "empty" });

    const noLedger = withCliff({ at: null, count: 0, trackedSince: null }, { dir: "/l", reachable: true, absent: true });
    expect(noLedger).toMatchObject({ told: true, at: null, trackedSince: null, state: "absent" });

    const unreadable = withCliff({ at: null, count: 0, trackedSince: null }, { dir: "/l", reachable: false, absent: false });
    expect(unreadable.state).toBe("unreadable");
  });

  it("and an answer that carried no cliff at all is a third thing again", () => {
    expect(cliffMark(null)).toMatchObject({ told: false, at: null, agoMs: null, count: 0, state: "unknown" });
    expect(cliffMark({ now: NOW })).toMatchObject({ told: false, at: null, state: "unknown" });
  });

  // THE COST IS AN OBJECT NOW (autobot G-119) AND IT IS COPIED, NOT COMPUTED. `freed` is the door's
  // own figure; this layer never recalculates `pre − post`, for the same reason it never recomputes
  // `lost` — a number derived here would hide a record that disagrees with itself.
  it("carries the whole cost object through, field by field, and recomputes nothing", () => {
    const m = withCliff({
      at: NOW - MINUTE,
      agoMs: MINUTE,
      cost: { preTokens: 164231, postTokens: 18044, freed: 146187, trigger: "manual" },
      costAbsent: null,
    });
    expect(m.cost).toEqual({ preTokens: 164231, postTokens: 18044, freed: 146187, trigger: "manual" });
    expect(m.costAbsent).toBeNull();
    // the door's `freed` stands even when it does not match the subtraction — the disagreement is
    // the record's and a reader is entitled to see it, not to have it quietly corrected here.
    expect(withCliff({ at: NOW - MINUTE, cost: { preTokens: 100, postTokens: 10, freed: 7 } }).cost.freed).toBe(7);
  });

  // A GENUINE ZERO IS A NUMBER AND A FIELD THE DOOR OMITTED IS NOT ZERO. `Number(null)` is 0, so
  // the two have to be told apart by name or a missing count reads as a compaction that cost nothing.
  it("keeps a genuine zero and returns null for a field the door never shipped", () => {
    const zeros = withCliff({ at: NOW - MINUTE, cost: { preTokens: 0, postTokens: 0, freed: 0, trigger: "auto" } });
    expect(zeros.cost).toEqual({ preTokens: 0, postTokens: 0, freed: 0, trigger: "auto" });

    const partial = withCliff({ at: NOW - MINUTE, cost: { preTokens: 500, postTokens: null } });
    expect(partial.cost).toEqual({ preTokens: 500, postTokens: null, freed: null, trigger: null });
    // an unrecognised trigger is dropped rather than printed as one of the two real answers
    expect(withCliff({ at: NOW - MINUTE, cost: { trigger: "whatever" } }).cost.trigger).toBeNull();
  });

  it("and a row with no cost at all is null, with the door's reason kept beside it", () => {
    const m = withCliff({ at: NOW - MINUTE, cost: null, costAbsent: "its event arrived without them" });
    expect(m.cost).toBeNull();
    expect(m.costAbsent).toBe("its event arrived without them");
    // a door that shipped no `cost` key at all is the same null, not an object of nulls
    expect(withCliff({ at: NOW - MINUTE }).cost).toBeNull();
  });

  it("a mark beside a flag that says the record is empty is still a mark", () => {
    // Contradictory data, same precedence the bands use: the mark is the checkable half.
    expect(withCliff({ at: NOW - MINUTE, agoMs: MINUTE }, { dir: "/l", reachable: true, absent: true }).state).toBe("ok");
  });
});

// ── THE GAUGE (d-staleness-curve) — the planning room's numbers, pinned ───────────────────────
// S = (e^(λ·p_now) − e^(λ·p_d)) / (e^λ − e^(λ·p_d)), each hold's spent fraction of ITS OWN
// possible life. The two worked examples below are the DECISION's own: they are what "stale" and
// "moderate, no scream" were calibrated against, so a change that moves them is a change to the
// agreement and not a refactor.
describe("the per-hold staleness gauge is the planning room's equation, exactly", () => {
  it("absorbed at 20%, read at 90%: S ≈ 0.71 at λ=3 — stale", () => {
    expect(staleGauge(3, 0.2, 0.9)).toBeCloseTo(0.715, 3);
    expect(Math.round(staleGauge(3, 0.2, 0.9) * 100) / 100).toBe(0.71);
  });

  it("absorbed at 70%, read at 90%: S ≈ 0.56 at λ=3 — moderate, no scream", () => {
    expect(staleGauge(3, 0.7, 0.9)).toBeCloseTo(0.563, 3);
    expect(Math.round(staleGauge(3, 0.7, 0.9) * 100) / 100).toBe(0.56);
  });

  // THE DEGENERATE LIMIT THE DECISION NAMES: at λ→0 the exponential flattens and the gauge is the
  // plain relative delta (p_now − p_d)/(1 − p_d). Checked numerically at λ=0.0001 AND analytically
  // at λ=0, because the two paths through the function must agree.
  it("degrades toward the plain relative delta as λ → 0", () => {
    const delta = (0.9 - 0.2) / (1 - 0.2); // 0.875
    expect(staleGauge(0.0001, 0.2, 0.9)).toBeCloseTo(delta, 4);
    expect(staleGauge(0, 0.2, 0.9)).toBeCloseTo(delta, 10);
    expect(staleGauge(0.0001, 0.7, 0.9)).toBeCloseTo((0.9 - 0.7) / (1 - 0.7), 4);
  });

  it("is 0 at the absorption point and 1 at the boundary — a 0-to-1 per hold, never past either end", () => {
    expect(staleGauge(3, 0.2, 0.2)).toBe(0);
    expect(staleGauge(3, 0.2, 1)).toBeCloseTo(1, 10);
    // delivered "after" now, or absorbed at the boundary itself — fully fresh, never NaN
    expect(staleGauge(3, 0.9, 0.2)).toBe(0);
    expect(staleGauge(3, 1, 1)).toBe(0);
  });

  it("the normalization is PER HOLD — the same distance costs more the later it starts, but never storms to 1", () => {
    // the same 0.2-wide delta, read at three absorption points: monotonic in urgency, all bounded
    const early = staleGauge(3, 0.1, 0.3);
    const mid = staleGauge(3, 0.5, 0.7);
    const late = staleGauge(3, 0.8, 1); // the whole remaining life — exactly 1
    expect(early).toBeLessThan(mid);
    expect(late).toBeCloseTo(1, 10);
    expect(mid).toBeLessThan(1);
  });
});

// ── `lost` IS COPIED, NEVER COMPUTED ──────────────────────────────────────────────────────────
// The lane layer must not own the comparison. If it ever compared a row's age to the cliff itself,
// tone would be varying with age again through the back door — so the only input is the boolean.
describe("a lane's `lost` comes off the row and nowhere else", () => {
  const NOW = 1798147076635;
  const base = {
    now: NOW,
    cliff: { at: NOW - HOUR, agoMs: HOUR, count: 1, trackedSince: "2026-12-10", cost: null },
    sources: { holds: { reachable: true, absent: false }, dials: { reachable: true, absent: false }, runs: { reachable: true, absent: false } },
  };

  it("copies the door's boolean, even when the age would say the opposite", () => {
    const { bands } = buildBands({
      ...base,
      // A row TWO HOURS old the door did not mark, and a FOUR MINUTE one it did. Nothing here
      // second-guesses either: the door joins the dial log to the ledger, this module does not.
      touched: [
        { kind: "concept", id: "old", scope: "system", at: NOW - 2 * HOUR, ageMs: 2 * HOUR, dials: 1, lost: false },
        { kind: "concept", id: "new", scope: "system", at: NOW - 4 * MINUTE, ageMs: 4 * MINUTE, dials: 1, lost: true },
      ],
      skills: [{ kind: "skill", name: "s", run: "rX", openedAt: NOW - 3 * HOUR, ageMs: 3 * HOUR, done: 1, total: 4, open: true, lost: true }],
      held: [{ kind: "concept", id: "claim", scope: "system", heldAt: NOW - 9 * HOUR, heldForMs: 9 * HOUR, run: "r1" }],
    });
    const byId = Object.fromEntries(bands.map((b) => [b.id, b]));
    expect(byId.concepts.lanes.map((l) => [l.name, l.lost])).toEqual([
      ["old", false],
      ["new", true],
    ]);
    // An OPEN run that is lost says both things: the run record resumes, the prose does not.
    expect(byId.skills.lanes[0]).toMatchObject({ lost: true, reachesNow: true });
    // A HELD LANE HAS NO SUCH FIELD. Not false — absent, because holding is how a dial survives.
    expect("lost" in byId.held.lanes[0]).toBe(false);
  });

  it("a row with no `lost` field at all is not lost", () => {
    const { bands } = buildBands({ ...base, touched: [{ kind: "concept", id: "x", scope: "system", at: NOW - MINUTE, ageMs: MINUTE, dials: 1 }] });
    expect(bands[1].lanes[0].lost).toBe(false);
  });
});

// ── ONE DOOR, AND NO WRITE PATH — asserted against the SOURCE, because a mocked hub can only prove
// that nothing was called on the path a test happened to walk. ───────────────────────────────────
describe("the folder itself", () => {
  const here = __dirname;
  const sources = fs
    .readdirSync(here)
    .filter((f) => f.endsWith(".js") && !f.endsWith(".test.js"))
    .map((f) => [f, fs.readFileSync(path.join(here, f), "utf8")]);

  it("reaches the hub at exactly three doors — `loadedRows`, `staleness`, `concepts` — each in ONE file, and no other", () => {
    // THE BOUND HAS MOVED TWICE AND BOTH MOVES WERE DELIBERATE, so the count is a contract rather
    // than a ceiling. RFC-100 slice 7 added `staleness`: the dial's λ lives in that file and is
    // reached through `Agent.staleness` (read on mount, write-through on a turn). RFC-102 §F2 adds
    // `concepts`: the row's TEXT is not on the row — measured against the running hub 2026-12-27,
    // `loadedRows` ships zero body/text/prose fields — so the body comes from `Agent.concepts({})`,
    // a read-only door this page already used for the concept views. A FOURTH appearing here is
    // still exactly the thing this test exists to catch.
    //
    // AND THE PER-FILE SPLIT IS THE HALF THAT MATTERS NOW THAT THERE ARE TWO IMPORTERS. One file
    // reaching three doors would be a component that knows too much; three doors across two files,
    // each owning its own, is the shape. Asserting the MAP rather than a total is what makes that
    // readable — a count going to three says nothing about which file grew.
    const importers = sources.filter(([, text]) => /utils\/hub/.test(text));
    const doorsOf = (text) => [...new Set([...text.matchAll(/\bhub\.([A-Za-z]+)\s*\(/g)].map((m) => m[1]))].sort();
    const map = Object.fromEntries(importers.map(([f, text]) => [f, doorsOf(text)]));
    expect(map).toEqual({
      "LoadedTenancy.js": ["loadedRows", "staleness"],
      "RowText.js": ["concepts"],
    });
  });

  // THE BOUND MOVED WITH THE DECISION. This test used to forbid the words outright — `d1`'s "no
  // score before data". d-staleness-curve (2026-12-25) landed the curve, so the bound is now about
  // WHERE the equation lives: gauge.js is its one home, every other file reads it through the
  // import, and nothing anywhere re-types the formula. `Math.exp` is the tell — a second
  // exponential in this folder is a second spelling of the equation, which is where the surface's
  // curve and the scheduler's gauge would start to drift.
  it("writes the staleness equation in exactly one place — gauge.js — and no thresholds anywhere", () => {
    for (const [f, text] of sources) {
      const code = text.replace(/\/\/[^\n]*/g, ""); // the comments explain the bound; the code must not break it
      expect([f, /Math\.exp|Math\.E\b/.test(code)]).toEqual([f, f === "gauge.js"]);
      // the gauge is a reading, never a verdict: nothing in this folder compares it to a cutoff
      expect([f, /threshold/i.test(code)]).toEqual([f, false]);
    }
  });
});
