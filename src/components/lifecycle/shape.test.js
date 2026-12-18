import { readLifecycle, shapeOf, canDraw, standingOf, returningEdges } from "./shape";

// His design, 2026-12-17: generic, agnostic, declare the life and pick how it is drawn — "but what
// if it's something that actually goes in a cycle? And I think that's maybe a matter of display."

const linear = { states: ["draft", "review", "done"], edges: [{ from: "draft", to: "review" }, { from: "review", to: "done" }], at: "review" };
const cyclic = { states: ["plan", "build", "verify", "report", "settled"],
  edges: [{ from: "report", to: "plan", kind: "return" }, { from: "verify", to: "settled", kind: "exit" }], at: "verify" };
const split = { states: ["approved", "o1", "o2", "settled"], edges: [{ from: "approved", to: "o1", kind: "branch" }, { from: "approved", to: "o2", kind: "branch" }], at: ["o1", "o2"] };

describe("the shape is DERIVED from the graph, never declared", () => {
  it("no edge goes backwards — linear", () => {
    expect(shapeOf(readLifecycle(linear))).toBe("linear");
  });
  it("an edge returns to somewhere already passed — cyclic", () => {
    expect(shapeOf(readLifecycle(cyclic))).toBe("cyclic");
    expect(returningEdges(readLifecycle(cyclic).states, readLifecycle(cyclic).edges)).toHaveLength(1);
  });
  it("more than one state current at once — split, and it outranks the others", () => {
    expect(shapeOf(readLifecycle(split))).toBe("split");
  });
  it("an author cannot declare a shape the edges disagree with — there is no field for it", () => {
    expect(shapeOf(readLifecycle({ ...linear, shape: "cyclic" }))).toBe("linear");
  });
});

describe("`at` is a SET — the thing a live split breaks", () => {
  it("one current is the common case, not the only one", () => {
    expect(readLifecycle(linear).at).toEqual(["review"]);
    expect(readLifecycle(split).at).toEqual(["o1", "o2"]);
  });
  it("both of a split's currents read as AT, not one of them", () => {
    const lc = readLifecycle(split);
    expect(standingOf(lc, "o1")).toBe("at");
    expect(standingOf(lc, "o2")).toBe("at");
  });
  it("nothing current at all leaves everything ahead rather than guessing", () => {
    const lc = readLifecycle({ ...linear, at: [] });
    expect(lc.states.map((s) => standingOf(lc, s.id))).toEqual(["ahead", "ahead", "ahead"]);
  });
});

// THE RULE THE WHOLE SEAM RESTS ON. Today's trail, handed a cycle, draws lap 3 identically to
// lap 1 — the loop is simply absent. A generic block where any display renders any graph
// reproduces that at scale, so a display refuses what it cannot say.
describe("a display refuses what it cannot draw, and names what it cannot say", () => {
  it("a line takes a line", () => {
    expect(canDraw(["linear"], readLifecycle(linear)).ok).toBe(true);
  });
  it("a line REFUSES a cycle, rather than drawing every lap the same", () => {
    const v = canDraw(["linear"], readLifecycle(cyclic));
    expect(v.ok).toBe(false);
    expect(v.shape).toBe("cyclic");
    expect(v.reason).toMatch(/returns on itself/);
  });
  it("a wheel takes a cycle and still refuses a live split", () => {
    expect(canDraw(["linear", "cyclic"], readLifecycle(cyclic)).ok).toBe(true);
    const v = canDraw(["linear", "cyclic"], readLifecycle(split));
    expect(v.ok).toBe(false);
    expect(v.reason).toMatch(/more than one state at once/);
  });
  it("the laps view survives all three — it can light several cells honestly", () => {
    for (const lc of [linear, cyclic, split]) {
      expect(canDraw(["linear", "cyclic", "split"], readLifecycle(lc)).ok).toBe(true);
    }
  });
});

describe("the declaration is normalised once, so every display reads the same thing", () => {
  it("a bare string is a state with no annotations", () => {
    expect(readLifecycle({ states: ["a", { id: "b", note: "n" }] }).states).toEqual([{ id: "a" }, { id: "b", note: "n" }]);
  });
  it("an edge missing either end is dropped rather than drawn to nowhere", () => {
    expect(readLifecycle({ states: ["a"], edges: [{ from: "a" }, { to: "b" }, { from: "a", to: "b" }] }).edges).toHaveLength(1);
  });
  it("garbage in the slots is empty, not a crash", () => {
    const lc = readLifecycle({ states: "nope", edges: 7, at: null });
    expect(lc.states).toEqual([]); expect(lc.edges).toEqual([]); expect(lc.at).toEqual([]);
  });
});

// A DECLARATION THAT CANNOT REACH THE COMPONENT IS A COMPONENT THAT DOES NOT EXIST. Measured
// 2026-12-18: `::component[sv-lifecycle]{lifecycle={"a":1}}` does not parse as a directive at all —
// the attribute bag cannot hold bare braces, so the whole block rendered as literal text in the
// chat. Single-quoting is the form that survives the bag, and the quotes arrive with the value.
describe("the declaration survives the trip through a markdown attribute", () => {
  const parse = (v, fallback) => {
    if (v == null || v === "") return fallback;
    if (typeof v === "object") return v;
    const t = String(v).trim();
    const inner = t.length > 1 && ((t[0] === "'" && t.endsWith("'")) || (t[0] === "`" && t.endsWith("`"))) ? t.slice(1, -1) : t;
    try { return JSON.parse(inner); } catch { return fallback; }
  };

  it("reads a single-quoted declaration — the form the attribute bag accepts", () => {
    expect(parse(`'{"states":["a","b"]}'`, null)).toEqual({ states: ["a", "b"] });
  });
  it("still reads a bare one, for a host that passes a property rather than an attribute", () => {
    expect(parse(`{"states":["a"]}`, null)).toEqual({ states: ["a"] });
  });
  it("falls back rather than throwing on something that is not JSON at all", () => {
    expect(parse("not json", { states: [] })).toEqual({ states: [] });
    expect(parse("'also not'", { states: [] })).toEqual({ states: [] });
  });
});

// THE ROAD NOT TAKEN. `standingOf` was declaration-index arithmetic — anything declared before the
// current state read `done`, which on a FORK is a drawing that lies with a tick on it: a gap at
// `accepted`, with `rejected` declared before it, said the document had passed through rejected.
// Found 2026-12-18 by a display that needed a word for it. With edges present the standing is read
// off the graph, and `aside` is that word.
describe("standing is read off the edges, and a fork is not a road you walked", () => {
  const GAP = readLifecycle({
    at: ["accepted"],
    states: [{ id: "filed" }, { id: "rejected" }, { id: "accepted" }, { id: "resolved" }],
    edges: [
      { from: "filed", to: "rejected", kind: "branch" },
      { from: "filed", to: "accepted", kind: "branch" },
      { from: "accepted", to: "resolved" },
    ],
  });

  it("calls the branch that was not taken aside, not done", () => {
    expect(standingOf(GAP, "rejected")).toBe("aside");
  });

  it("still calls what actually led here done, and what follows ahead", () => {
    expect(standingOf(GAP, "filed")).toBe("done");
    expect(standingOf(GAP, "accepted")).toBe("at");
    expect(standingOf(GAP, "resolved")).toBe("ahead");
  });

  it("falls back to declaration order when a declaration carries no edges at all", () => {
    const bare = readLifecycle({ at: ["b"], states: [{ id: "a" }, { id: "b" }, { id: "c" }] });
    expect(standingOf(bare, "a")).toBe("done");
    expect(standingOf(bare, "c")).toBe("ahead");
  });

  it("does not let a RETURN edge make everything reachable from everything", () => {
    const cycle = readLifecycle({
      at: ["proved"],
      states: [{ id: "written" }, { id: "proved" }, { id: "marked" }],
      edges: [
        { from: "written", to: "proved" },
        { from: "proved", to: "written", kind: "return" },
        { from: "proved", to: "marked" },
      ],
    });
    expect(standingOf(cycle, "written")).toBe("done");
    expect(standingOf(cycle, "marked")).toBe("ahead");
  });
});
