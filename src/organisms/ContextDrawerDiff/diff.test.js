import { diffLines, withContext, recordComposition, splitLines, charsOf, LINE_CAP } from "./diff";

// THE ARITHMETIC, ON ITS OWN. Everything in `diff.js` is derived — none of it is ever applied to the
// literal pane — so what these assertions protect is that the derived half is CORRECT and that its
// refusals are stated rather than silent. The component suite proves the derived half stays visibly
// separate from the block; this one proves it is not also wrong.

describe("the line diff", () => {
  test("an unchanged composition is reported identical, with no rows to read", () => {
    const t = "a\nb\nc";
    const d = diffLines(t, t);
    expect(d.identical).toBe(true);
    expect(d.added).toBe(0);
    expect(d.removed).toBe(0);
  });

  test("one changed line in the middle is one add and one removal — not a wholesale replacement", () => {
    const d = diffLines("a\nb\nc\nd", "a\nB\nc\nd");
    expect(d.added).toBe(1);
    expect(d.removed).toBe(1);
    expect(d.same).toBe(3);
    expect(d.identical).toBe(false);
    const changed = d.rows.filter((r) => r.type !== "same");
    expect(changed.map((r) => r.text).sort()).toEqual(["B", "b"]);
  });

  test("an appended line is an addition and nothing else — the common prefix is not re-diffed into noise", () => {
    const d = diffLines("one\ntwo", "one\ntwo\nthree");
    expect(d.added).toBe(1);
    expect(d.removed).toBe(0);
    expect(d.rows[d.rows.length - 1]).toMatchObject({ type: "add", text: "three", after: 3, before: null });
  });

  test("line numbers are kept for BOTH sides, so a reader can find the line in either composition", () => {
    const d = diffLines("a\nb\nc", "a\nc");
    const del = d.rows.find((r) => r.type === "del");
    expect(del).toMatchObject({ text: "b", before: 2, after: null });
    const last = d.rows[d.rows.length - 1];
    expect(last).toMatchObject({ type: "same", text: "c", before: 3, after: 2 });
  });

  test("an empty composition against a full one is all additions, and the reverse is all removals", () => {
    expect(diffLines("", "x\ny").added).toBe(2);
    expect(diffLines("x\ny", "").removed).toBe(2);
  });

  test("null and undefined are treated as no characters rather than as the strings", () => {
    expect(charsOf(null)).toBe(0);
    expect(charsOf(undefined)).toBe(0);
    expect(splitLines(null)).toEqual([""]);
    expect(diffLines(null, "").identical).toBe(true);
  });

  test("a pathological pair REFUSES and says so — it never returns a wrong diff or freezes the window", () => {
    const big = Array.from({ length: LINE_CAP + 10 }, (_, i) => `l${i}`).join("\n");
    const other = Array.from({ length: LINE_CAP + 10 }, (_, i) => `x${i}`).join("\n");
    const d = diffLines(big, other);
    expect(d.tooLarge).toBe(true);
    expect(d.rows).toEqual([]);
  });

  test("the cap counts the CHANGED middle, not the whole block — two long identical-shouldered blocks still diff", () => {
    const shoulder = Array.from({ length: LINE_CAP }, (_, i) => `same${i}`).join("\n");
    const d = diffLines(`${shoulder}\nbefore`, `${shoulder}\nafter`);
    expect(d.tooLarge).toBe(false);
    expect(d.added).toBe(1);
    expect(d.removed).toBe(1);
  });
});

describe("collapsing the unchanged middle", () => {
  test("a long run of unchanged lines becomes a gap row CARRYING ITS COUNT — never a silent elision", () => {
    const before = Array.from({ length: 40 }, (_, i) => `l${i}`).join("\n");
    const after = before.replace("l0", "CHANGED");
    const folded = withContext(diffLines(before, after).rows, 3);
    const gaps = folded.filter((r) => r.type === "gap");
    expect(gaps).toHaveLength(1);
    expect(gaps[0].count).toBeGreaterThan(30);
    expect(folded.some((r) => r.text === "CHANGED")).toBe(true);
  });

  test("context lines around a change survive the fold", () => {
    const before = Array.from({ length: 30 }, (_, i) => `l${i}`).join("\n");
    const after = before.replace("l15", "CHANGED");
    const folded = withContext(diffLines(before, after).rows, 3);
    for (const near of ["l12", "l13", "l14", "l16", "l17", "l18"]) {
      expect(folded.some((r) => r.text === near)).toBe(true);
    }
  });

  test("a wholly unchanged diff folds to a single gap rather than a page of identical lines", () => {
    const t = Array.from({ length: 20 }, (_, i) => `l${i}`).join("\n");
    const folded = withContext(diffLines(t, t).rows, 3);
    expect(folded).toEqual([{ type: "gap", count: 20, before: 1 }]);
  });
});

describe("the observed history", () => {
  const block = (ts, text, chars) => ({ ts, text, moment: "every-turn", chars });

  test("the same delivery seen twice by a re-render is ONE composition", () => {
    let h = recordComposition([], block(100, "a"));
    h = recordComposition(h, block(100, "a"));
    expect(h).toHaveLength(1);
  });

  test("a RECOMPOSITION that came out identical is still two compositions — that it did not move is the fact", () => {
    let h = recordComposition([], block(100, "a"));
    h = recordComposition(h, block(200, "a"));
    expect(h).toHaveLength(2);
    expect(h[0].text).toBe(h[1].text);
  });

  test("the event's own char count is kept BESIDE the characters in hand, never instead of them", () => {
    const h = recordComposition([], block(100, "abc", 999));
    expect(h[0]).toMatchObject({ reported: 999, received: 3 });
  });

  test("the mode and the DECLARING RUN ride the entry — after the event, only a recorded source can say which run a composition belonged to", () => {
    const h = recordComposition([], { ts: 1, text: "x", type: "skill", source: "skill:planning" });
    expect(h[0]).toMatchObject({ type: "skill", source: "skill:planning" });
    const shelf = recordComposition([], block(1, "x"));
    expect(shelf[0]).toMatchObject({ type: null, source: null, moment: "every-turn" });
  });

  test("a missing or textless block records nothing rather than an empty row", () => {
    expect(recordComposition([], null)).toEqual([]);
    expect(recordComposition([], undefined)).toEqual([]);
    expect(recordComposition([], { ts: 1 })).toEqual([]);
  });

  test("the history is capped from the OLD end, so the current composition is never the one dropped", () => {
    let h = [];
    for (let i = 0; i < 30; i++) h = recordComposition(h, block(i, `t${i}`), 5);
    expect(h).toHaveLength(5);
    expect(h[h.length - 1].text).toBe("t29");
  });
});
