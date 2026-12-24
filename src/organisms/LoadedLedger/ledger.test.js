import {
  enteredAt,
  lastWriteAt,
  touchedStream,
  fmtFor,
  fmtStamp,
  fmtTokens,
  recordState,
  fields,
  rowKey,
  cliffState,
  cliffCostState,
  cliffCut,
  COST_PRESENT,
  COST_FILED,
  COST_UNEXPLAINED,
  PRESENT,
  ABSENT,
  UNREADABLE,
  CLIFF_MARKED,
  CLIFF_NONE_SINCE,
  CLIFF_UNTRACKED,
  CLIFF_UNKNOWN,
} from "./ledger";

// The arithmetic, on its own. These are the decisions the component would otherwise make inline and
// nobody could check: WHICH timestamp a row's age is measured from per kind, what order the mortal
// stream comes out in, the three-way read of two booleans, and — for the cliff — which of four
// things "no compaction" means and where the rule falls in the stream.

describe("which timestamp a row is dated from", () => {
  it("dates a dialed concept from firstAt and its last reach from at — not the other way round", () => {
    const row = { kind: "concept", firstAt: 100, at: 900 };
    expect(enteredAt(row)).toBe(100);
    expect(lastWriteAt(row)).toBe(900);
  });

  it("dates a skill from the run's open time, never from its last write — a run opened this morning and touched a minute ago must not read one minute old", () => {
    const row = { kind: "skill", openedAt: 100, updatedAt: 900 };
    expect(enteredAt(row)).toBe(100);
    expect(lastWriteAt(row)).toBe(900);
  });

  it("dates a hold from heldAt and gives it no second timestamp — a hold is one continuous fact, not an entry and a touch", () => {
    const row = { kind: "concept", heldAt: 500, at: 999 };
    expect(enteredAt(row)).toBe(500);
    expect(lastWriteAt(row)).toBeNull();
  });

  it("falls back to `at` for a concept the log only ever saw once", () => {
    expect(enteredAt({ kind: "concept", at: 42 })).toBe(42);
  });
});

describe("the mortal stream", () => {
  const c = (id, firstAt) => ({ kind: "concept", id, scope: "system", address: `concept:${id}`, firstAt, at: firstAt });
  const s = (name, openedAt) => ({ kind: "skill", name, run: name, openedAt, updatedAt: openedAt });

  it("is ONE list ordered by when each row entered, so a skill lands between the concepts it was absorbed between", () => {
    const stream = touchedStream({ touched: [c("a", 300), c("b", 100)], skills: [s("x", 200), s("y", 50)] });
    expect(stream.map((r) => r.id || r.name)).toEqual(["a", "x", "b", "y"]);
  });

  it("survives an answer missing either half, because the two records fail independently", () => {
    expect(touchedStream({ skills: [s("x", 1)] }).map((r) => r.name)).toEqual(["x"]);
    expect(touchedStream({ touched: [c("a", 1)] }).map((r) => r.id)).toEqual(["a"]);
    expect(touchedStream(null)).toEqual([]);
  });

  it("keys a concept by the address the door minted and a skill by its run, so two runs of one skill are two rows", () => {
    expect(rowKey(c("a", 1))).toBe("concept/concept:a");
    expect(rowKey({ kind: "skill", name: "rfc-execution", run: "r1" })).toBe("skill/r1");
    expect(rowKey({ kind: "skill", name: "rfc-execution", run: "r2" })).not.toBe(rowKey({ kind: "skill", name: "rfc-execution", run: "r1" }));
  });
});

describe("durations are formatted and never graded", () => {
  it("prints two units, to the second", () => {
    expect(fmtFor(0)).toBe("0s");
    expect(fmtFor(42_000)).toBe("42s");
    expect(fmtFor(1_602_880)).toBe("26m 42s");
    expect(fmtFor(3 * 3600_000 + 7 * 60_000)).toBe("3h 7m");
    expect(fmtFor(1_732_822_527)).toBe("20d 1h"); // the live store's oldest open run, measured
  });

  it("returns null rather than a zero for a timestamp the record does not have", () => {
    expect(fmtFor(null)).toBeNull();
    expect(fmtFor(undefined)).toBeNull();
    expect(fmtFor(-1)).toBeNull();
    expect(fmtStamp(null)).toBeNull();
    expect(fmtStamp(0)).toBeNull();
  });

  it("never returns a word for a duration — the formatter has no vocabulary to grade with", () => {
    [0, 1000, 60_000, 3600_000, 86_400_000, 30 * 86_400_000].forEach((ms) => {
      expect(fmtFor(ms)).toMatch(/^[0-9]+[smhd]( [0-9]+[smhd])?$/);
    });
  });
});

describe("token counts are formatted and never graded either", () => {
  it("groups the digits, with the same separator every time so three counts printed together can be compared", () => {
    expect(fmtTokens(164231)).toBe("164,231");
    expect(fmtTokens(18044)).toBe("18,044");
    expect(fmtTokens(146187)).toBe("146,187");
    expect(fmtTokens(999)).toBe("999");
    expect(fmtTokens(1000000)).toBe("1,000,000");
  });

  it("A GENUINE ZERO IS A NUMBER — a compaction that freed nothing is an answer, not a missing field", () => {
    expect(fmtTokens(0)).toBe("0");
    expect(fmtTokens("0")).toBe("0");
  });

  it("returns null only for a field the record does not have, never for one whose value is falsy", () => {
    // `Number(null)` is 0, which is exactly why the absence is tested before the conversion: a
    // missing count printed as "0" would be the surface inventing a measurement of nothing.
    expect(fmtTokens(null)).toBeNull();
    expect(fmtTokens(undefined)).toBeNull();
    expect(fmtTokens("")).toBeNull();
    expect(fmtTokens("not a number")).toBeNull();
    expect(fmtTokens(Infinity)).toBeNull();
  });

  it("never returns a word for a count — the formatter has no vocabulary to grade one with", () => {
    [0, 1, 999, 164231, 9_000_000].forEach((n) => expect(fmtTokens(n)).toMatch(/^[0-9][0-9,]*$/));
  });
});

describe("the cost's three readings", () => {
  it("reads the object autobot G-119 ships as present, including one whose every count is zero", () => {
    expect(cliffCostState({ cost: { preTokens: 164231, postTokens: 18044, freed: 146187, trigger: "manual" } })).toBe(COST_PRESENT);
    // PRESENCE IS THE OBJECT'S, NEVER A FIELD'S VALUE — `cost.freed && …` would read this one as an
    // absence, which is the mistake the door avoided by reading its fields with `in`.
    expect(cliffCostState({ cost: { preTokens: 0, postTokens: 0, freed: 0, trigger: "auto" } })).toBe(COST_PRESENT);
  });

  it("separates a row that says WHY it has no counts from one that says nothing at all — the second is the only one left with our own sentence to print", () => {
    expect(cliffCostState({ cost: null, costAbsent: "it predates autobot G-119's fix" })).toBe(COST_FILED);
    expect(cliffCostState({ cost: null, costAbsent: null })).toBe(COST_UNEXPLAINED);
    expect(cliffCostState({})).toBe(COST_UNEXPLAINED);
    expect(cliffCostState(null)).toBe(COST_UNEXPLAINED);
  });
});

describe("two booleans, three facts", () => {
  it("reads a present record, an absent one and an unreadable one as three different states", () => {
    expect(recordState({ reachable: true, absent: false })).toBe(PRESENT);
    expect(recordState({ reachable: true, absent: true })).toBe(ABSENT);
    expect(recordState({ reachable: false, absent: false })).toBe(UNREADABLE);
  });

  it("treats a missing `sources` entry as unreadable rather than as empty — the surface was told nothing, which is not the same as being told nothing is there", () => {
    expect(recordState(undefined)).toBe(UNREADABLE);
    expect(recordState(null)).toBe(UNREADABLE);
  });
});

describe("the record, printed as itself", () => {
  it("prints every key the door shipped except the kind, in the door's own order", () => {
    const got = fields({ kind: "skill", name: "x", run: "r1", done: 0, total: 3, open: true });
    expect(got.map((f) => f.name)).toEqual(["name", "run", "done", "total", "open"]);
  });

  it("prints a null, an empty string and an empty array as '—' instead of dropping them", () => {
    const got = fields({ run: null, by: "", how: [] });
    expect(got.map((f) => f.value)).toEqual(["—", "—", "—"]);
  });

  it("prints a timestamp as the raw number AND the moment, because both are facts a reader wants", () => {
    const [f] = fields({ heldAt: 1798150000000 });
    expect(f.value).toContain("1798150000000");
    expect(f.value).toContain("·");
  });

  it("prints a duration field as the raw ms and the formatted span", () => {
    const [f] = fields({ ageMs: 1_602_880 });
    expect(f.value).toBe("1602880 · 26m 42s");
  });

  it("prints every way a concept was reached, not just the last one", () => {
    const [f] = fields({ how: ["lookup", "search", "traverse"] });
    expect(f.value).toBe("lookup, search, traverse");
  });
});

describe("the cliff's four readings", () => {
  const src = (over = {}) => ({ dir: "/logs/calls", reachable: true, absent: false, ...over });
  const payload = (cliff, compactions = src()) => ({ cliff, sources: { compactions } });

  it("reads a mark as a mark", () => {
    expect(cliffState(payload({ at: 1798150000000, trackedSince: "2026-12-10" }))).toBe(CLIFF_MARKED);
  });

  it("separates 'no mark in the retained window' from 'no retained window at all' — the two 'no compaction's that are not the same fact", () => {
    expect(cliffState(payload({ at: null, trackedSince: "2026-12-10" }))).toBe(CLIFF_NONE_SINCE);
    expect(cliffState(payload({ at: null, trackedSince: null }))).toBe(CLIFF_UNTRACKED);
  });

  it("calls an unreadable record UNKNOWN rather than letting every row's false `lost` stand as an answer", () => {
    expect(cliffState(payload({ at: null, trackedSince: null }, src({ reachable: false })))).toBe(CLIFF_UNKNOWN);
    // An ABSENT ledger directory is an ordinary answer, exactly as an absent holds file is.
    expect(cliffState(payload({ at: null, trackedSince: null }, src({ absent: true })))).toBe(CLIFF_UNTRACKED);
  });

  it("treats a door that ships no cliff, and a missing sources entry, as unknown too — a hub can be older than the window", () => {
    expect(cliffState(payload(undefined))).toBe(CLIFF_UNKNOWN);
    expect(cliffState({ cliff: { at: 1 } })).toBe(CLIFF_UNKNOWN);
    expect(cliffState(null)).toBe(CLIFF_UNKNOWN);
  });
});

describe("where the rule falls", () => {
  const c = (id, firstAt, at, lost) => ({ kind: "concept", id, scope: "system", address: `concept:${id}`, firstAt, at, lost });
  const s = (name, openedAt, lost) => ({ kind: "skill", name, run: name, openedAt, updatedAt: openedAt, lost });

  it("cuts the stream at the first row that ENTERED before the mark, which is the clock the column is ordered by", () => {
    const stream = [c("a", 300, 300, false), c("b", 200, 200, true), s("x", 100, true)];
    expect(cliffCut(stream, 250)).toEqual({ index: 1, below: 2, lost: 2, rescued: 0 });
  });

  it("counts a row below the rule that the door did NOT mark lost as a crossing, not as an inconsistency — a re-dial after the compaction is the one way through", () => {
    // `b` entered before the mark and was reached again after it: below the line, and not grey.
    const stream = [c("a", 300, 300, false), c("b", 100, 400, false), s("x", 50, true)];
    expect(cliffCut(stream, 250)).toEqual({ index: 1, below: 2, lost: 1, rescued: 1 });
  });

  it("puts the rule at the BOTTOM when the mark is older than every row, and draws none at all when there is no mark", () => {
    const stream = [c("a", 300, 300, false), c("b", 200, 200, false)];
    expect(cliffCut(stream, 100).index).toBe(2);
    expect(cliffCut(stream, null)).toEqual({ index: -1, below: 0, lost: 0, rescued: 0 });
    expect(cliffCut([], 100)).toEqual({ index: 0, below: 0, lost: 0, rescued: 0 });
    expect(cliffCut(null, 100).index).toBe(0);
  });

  it("counts the lost rows from the door's own flags and never from its own comparison", () => {
    // The door says this row is not lost even though it entered before the mark. The cut believes
    // the door: recomputing here is how a surface starts disagreeing with its own data.
    const stream = [c("a", 10, 10, false)];
    expect(cliffCut(stream, 999).lost).toBe(0);
    expect(cliffCut(stream, 999).rescued).toBe(1);
  });
});
