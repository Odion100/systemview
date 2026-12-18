import { STATES, stateOf, nextState, markKey, readMark, writeMark, marksFor } from "./reviewMark";

const store = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    size: () => m.size,
    keys: () => [...m.keys()],
  };
};

describe("the states", () => {
  test("three, and the resting one is empty", () => {
    expect(STATES.map((s) => s.id)).toEqual(["", "seen", "flag"]);
  });

  // SHAPES, NOT WORDS — his correction. And `⚑` is spent elsewhere on this page ("to press"), so it
  // is deliberately not here: one glyph meaning two things is how a legend starts being wrong.
  test("every state carries a symbol, and none of them is the flag the page already uses", () => {
    STATES.forEach((s) => expect(s.symbol).toBeTruthy());
    expect(STATES.map((s) => s.symbol)).not.toContain("⚑");
  });

  test("an unknown id reads as the resting state rather than throwing", () => {
    expect(stateOf("nonsense").id).toBe("");
    expect(stateOf(undefined).id).toBe("");
  });
});

describe("cycling — a click forward, a shift-click back", () => {
  test("forward wraps through all three", () => {
    expect(nextState("")).toBe("seen");
    expect(nextState("seen")).toBe("flag");
    expect(nextState("flag")).toBe("");
  });

  test("back wraps the other way — the 'click both' half", () => {
    expect(nextState("", true)).toBe("flag");
    expect(nextState("flag", true)).toBe("seen");
    expect(nextState("seen", true)).toBe("");
  });

  test("an unknown id starts the cycle rather than dead-ending", () => {
    expect(nextState("nonsense")).toBe("seen");
  });
});

describe("what is kept, and where", () => {
  test("it maintains them across reads — his 'and it maintains them'", () => {
    const s = store();
    writeMark(s, "buAPI", "RFCs/049.md", "seen");
    expect(readMark(s, "buAPI", "RFCs/049.md")).toBe("seen");
  });

  // TWO PROJECTS CAN HOLD THE SAME ID. The key is the path, not the row's display id.
  test("the same document id in two projects is two marks", () => {
    const s = store();
    writeMark(s, "buAPI", "gaps/G-12.md", "seen");
    writeMark(s, "BUApp", "gaps/G-12.md", "flag");
    expect(readMark(s, "buAPI", "gaps/G-12.md")).toBe("seen");
    expect(readMark(s, "BUApp", "gaps/G-12.md")).toBe("flag");
  });

  // THE RESTING STATE IS AN ABSENCE, not a stored empty — else a page he has walked twice carries
  // an entry per row that all mean "nothing".
  test("cycling back to unmarked REMOVES the key", () => {
    const s = store();
    writeMark(s, "buAPI", "x.md", "seen");
    expect(s.size()).toBe(1);
    writeMark(s, "buAPI", "x.md", "");
    expect(s.size()).toBe(0);
    expect(readMark(s, "buAPI", "x.md")).toBe("");
  });

  test("a store that throws leaves everything unmarked instead of crashing the page", () => {
    const bad = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); }, removeItem: () => { throw new Error("denied"); } };
    expect(readMark(bad, "p", "x")).toBe("");
    expect(() => writeMark(bad, "p", "x", "seen")).not.toThrow();
  });

  test("no store at all is survivable — a tile can render before one exists", () => {
    expect(readMark(null, "p", "x")).toBe("");
    expect(() => writeMark(null, "p", "x", "seen")).not.toThrow();
  });
});

describe("marksFor — one pass for a page, not one per row", () => {
  test("returns only the rows that carry a mark, keyed the same way", () => {
    const s = store();
    writeMark(s, "buAPI", "a.md", "seen");
    writeMark(s, "BUApp", "b.md", "flag");
    const got = marksFor(s, [
      { project: "buAPI", path: "a.md" },
      { project: "BUApp", path: "b.md" },
      { project: "buAPI", path: "never-touched.md" },
    ]);
    expect(got).toEqual({
      [markKey("buAPI", "a.md")]: "seen",
      [markKey("BUApp", "b.md")]: "flag",
    });
  });

  test("survives a ragged list", () => {
    expect(marksFor(store(), [null, undefined, {}])).toEqual({});
    expect(marksFor(store())).toEqual({});
  });
});
