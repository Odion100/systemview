import fs from "fs";
import path from "path";
import { makeRuler, humanAge, clockOf, MINUTE, HOUR, DAY, WEEK } from "./ruler";
import { buildBands, recordState } from "./lanes";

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

// ── ONE DOOR, AND NO WRITE PATH — asserted against the SOURCE, because a mocked hub can only prove
// that nothing was called on the path a test happened to walk. ───────────────────────────────────
describe("the folder itself", () => {
  const here = __dirname;
  const sources = fs
    .readdirSync(here)
    .filter((f) => f.endsWith(".js") && !f.endsWith(".test.js"))
    .map((f) => [f, fs.readFileSync(path.join(here, f), "utf8")]);

  it("reaches the hub in exactly one place, and that place is `loadedRows`", () => {
    const importers = sources.filter(([, text]) => /utils\/hub/.test(text));
    expect(importers.map(([f]) => f)).toEqual(["LoadedTenancy.js"]);
    const text = importers[0][1];
    const calls = [...text.matchAll(/\bhub\.([A-Za-z]+)\s*\(/g)].map((m) => m[1]);
    expect([...new Set(calls)]).toEqual(["loadedRows"]);
  });

  it("names no score, no threshold and no curve anywhere in its code", () => {
    for (const [f, text] of sources) {
      const code = text.replace(/\/\/[^\n]*/g, ""); // the comments explain the bound; the code must not break it
      expect([f, /stale|freshness|\bdecay\b|threshold/i.test(code)]).toEqual([f, false]);
    }
  });
});
