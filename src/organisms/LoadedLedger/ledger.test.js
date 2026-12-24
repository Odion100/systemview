import { enteredAt, lastWriteAt, touchedStream, fmtFor, fmtStamp, recordState, fields, rowKey, PRESENT, ABSENT, UNREADABLE } from "./ledger";

// The arithmetic, on its own. These are the decisions the component would otherwise make inline and
// nobody could check: WHICH timestamp a row's age is measured from per kind, what order the mortal
// stream comes out in, and the three-way read of two booleans.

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
