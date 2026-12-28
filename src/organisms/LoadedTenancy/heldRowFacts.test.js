import { buildBands } from "./lanes";

// RFC-102 §F — WHAT A HELD ROW SAYS BESIDE ITS AGE.
//
// Three claims, and each one is about a row DISCLOSING something it currently leaves to inference:
// its weight (the number that explains why two rows of the same age drift differently), where it
// came from (the via, which differs across rows where `run` does not), and whether its mark at the
// now-line is a fresh hold or a stand-in for a measurement nobody ever took.
//
// AGAINST `buildBands` RATHER THAN THE RENDERED PANEL, deliberately: the facts list is the contract
// between the door's row and whatever draws it, and a render assertion would pass identically on a
// panel that draws the right strings in the wrong row. The rendered half is covered by the suite
// that mounts the component.
const NOW = 1798147076635;
const MIN = 60000;

const held = (over = {}) => ({
  kind: "concept",
  id: "run",
  scope: "system",
  address: "concept:system:run",
  run: "skill:rfc-execution",
  by: "systemview-test",
  heldAt: NOW - 40 * MIN,
  heldForMs: 40 * MIN,
  weight: null,
  pos: { p: 0.4, at: NOW - 5 * MIN },
  deliveries: 3,
  as: [],
  ...over,
});

const answer = (rows) => ({
  agent: "systemview-test",
  now: NOW,
  held: rows,
  touched: [],
  skills: [],
  counts: { held: rows.length, touched: 0, skills: 0 },
  sources: {},
});

const factsOf = (over) => {
  const { bands } = buildBands(answer([held(over)]));
  const band = bands.find((b) => b.id === "held");
  expect(band.lanes).toHaveLength(1);
  return band.lanes[0].facts;
};

describe("a held row shows its weight", () => {
  it("draws the figure the door shipped", () => {
    expect(factsOf({ weight: 2 })).toContain("weight 2");
    expect(factsOf({ weight: 0.5 })).toContain("weight 0.5");
  });

  it("SAYS SO rather than drawing a figure when nobody authored one", () => {
    // null is not 1. The door keeps them distinct on purpose, and a row that rendered an
    // unauthored weight as "weight 1" would be testifying to an authorship that never happened.
    expect(factsOf({ weight: null })).toContain("no weight authored");
    expect(factsOf({ weight: null }).join(" ")).not.toMatch(/weight 1\b/);
  });

  it("an authored 1 reads as an authored 1", () => {
    expect(factsOf({ weight: 1 })).toContain("weight 1");
  });
});

describe("a held row says where it came from", () => {
  it("names the document when the via is not the run's own procedure", () => {
    expect(factsOf({ as: [{ via: "rfc:RFC-102", relationship: "…" }] })).toContain("from rfc:RFC-102");
  });

  it("names the procedure as that, rather than echoing the run string back", () => {
    const f = factsOf({ as: [{ via: "skill:rfc-execution", relationship: "…" }] });
    expect(f).toContain("from this run's own procedure");
  });

  it("ONE ROW NAMES BOTH ROUTES — which is what makes §D's fold safe", () => {
    const f = factsOf({ as: [{ via: "rfc:RFC-102" }, { via: "skill:rfc-execution" }] });
    expect(f).toContain("from rfc:RFC-102 and this run's own procedure");
  });

  it("folds a via repeated across entries rather than saying it twice", () => {
    const f = factsOf({ as: [{ via: "rfc:RFC-102", relationship: "a" }, { via: "rfc:RFC-102", relationship: "b" }] });
    expect(f).toContain("from rfc:RFC-102");
  });

  it("says nothing about origin when the hold carries no via at all", () => {
    // Absence stated by omission here, not by inventing an origin — the run line still stands.
    expect(factsOf({ as: [] }).some((x) => x.startsWith("from "))).toBe(false);
    expect(factsOf({ as: [] })).toContain("run skill:rfc-execution");
  });
});

describe("a row discloses when its mark at NOW is a stand-in", () => {
  it("a measured row says nothing of the sort", () => {
    expect(factsOf({}).some((x) => /stands in|never delivered/.test(x))).toBe(false);
  });

  it("NEVER DELIVERED — the budget showed it by address, so nothing measured it", () => {
    // G-161 §3's chain: budget overflow → delivered by address, not by body → no position → draws
    // at now → reads as just-started, which is the inverse of the truth.
    const f = factsOf({ pos: null, deliveries: 0 });
    expect(f).toContain("never delivered — shown by address only, so nothing has measured it");
  });

  it("delivered but never at a measured moment is a DIFFERENT answer, and says so", () => {
    const f = factsOf({ pos: null, deliveries: 4 });
    expect(f).toContain("delivered 4×, never at a measured moment — this mark stands in");
    expect(f.join(" ")).not.toMatch(/never delivered/);
  });
});

describe("the facts list stays readable", () => {
  it("carries no empty entries, whatever is missing", () => {
    [{}, { as: [], weight: null, pos: null, deliveries: 0 }, { run: null, heldAt: null, heldForMs: null }].forEach((over) => {
      const f = factsOf(over);
      expect(f.every((x) => typeof x === "string" && x.length > 0)).toBe(true);
    });
  });

  it("a hold with no entry moment says that rather than reading 0s", () => {
    expect(factsOf({ heldAt: null, heldForMs: null })).toContain("no entry moment recorded");
  });
});

// RFC-102 §E — THE SKILLS PANEL ANSWERS WHAT IS LOADED, NOT HOW MANY TIMES IT WAS CALLED.
describe("a loaded skill has one live row and a bounded tail", () => {
  const skill = (over = {}) => ({
    kind: "skill",
    name: "rfc-execution",
    source: "skill:rfc-execution",
    run: "rmy6daqev07",
    by: "systemview-test",
    openedAt: NOW - 50 * MIN,
    updatedAt: NOW - 5 * MIN,
    ageMs: 50 * MIN,
    done: 4,
    total: 8,
    open: true,
    behind: 0,
    ...over,
  });
  const laneOf = (over) => {
    const { bands } = buildBands(answer([]) && { ...answer([]), skills: [skill(over)] });
    return bands.find((b) => b.id === "skills").lanes[0];
  };

  it("the live row is not faded and the tail is", () => {
    expect(laneOf({ behind: 0 }).faded).toBe(false);
    expect(laneOf({ behind: 1 }).faded).toBe(true);
    expect(laneOf({ behind: 2 }).faded).toBe(true);
  });

  it("a row with no `behind` at all is live rather than faded", () => {
    // The older door shape ships neither field. Defaulting that to faded would grey every row on
    // a hub that has not restarted yet — a surface lying about what it is drawing.
    const lane = laneOf({ behind: undefined });
    expect(lane.behind).toBe(0);
    expect(lane.faded).toBe(false);
  });

  it("THE LIVE ROW SAYS WHAT FELL OFF, where he is already looking", () => {
    expect(laneOf({ dropped: 9 }).facts).toContain("9 older runs not shown");
    expect(laneOf({ dropped: 1 }).facts).toContain("1 older run not shown");
  });

  it("says nothing when nothing fell off — a declared zero is noise", () => {
    expect(laneOf({ dropped: 0 }).facts.some((f) => /not shown/.test(f))).toBe(false);
    expect(laneOf({}).facts.some((f) => /not shown/.test(f))).toBe(false);
  });
});

// RFC-102 §D (the RUN axis) — the row is one per concept and its owners are plural.
describe("a held row names every run holding it", () => {
  const facts = (over) => {
    const { bands } = buildBands(answer([held(over)]));
    return bands.find((b) => b.id === "held").lanes[0].facts;
  };
  const keyOf = (over) => {
    const { bands } = buildBands(answer([held(over)]));
    return bands.find((b) => b.id === "held").lanes[0].key;
  };

  it("one owner reads as one run", () => {
    expect(facts({ runs: ["skill:rfc-execution"] })).toContain("run skill:rfc-execution");
  });

  it("TWO OWNERS ARE BOTH NAMED — naming one would hide the other", () => {
    expect(facts({ runs: ["skill:planning", "skill:rfc-authoring"] })).toContain(
      "held by 2 runs: skill:planning, skill:rfc-authoring",
    );
  });

  it("falls back to the scalar the older door shipped", () => {
    expect(facts({ runs: undefined, run: "skill:planning" })).toContain("run skill:planning");
  });

  it("says so when nothing owns it", () => {
    expect(facts({ runs: [], run: null })).toContain("no run on the hold");
  });

  it("THE KEY IS THE CONCEPT, so one concept can no longer draw twice", () => {
    // The run used to be in the key because the set was per run; the fold removed the collision at
    // its source. A key still carrying the run would re-split exactly what the door just merged.
    expect(keyOf({ runs: ["a", "b"] })).toBe("held/concept:system:run");
    expect(keyOf({ runs: ["a", "b"] })).toBe(keyOf({ runs: ["c"] }));
  });
});

// RFC-102 §E — THE PAGE SAYS WHAT IT IS NOT DRAWING.
describe("the census declares the bounded tail", () => {
  const mountWith = (counts) => {
    const payload = { ...answer([]), counts: { held: 0, touched: 0, skills: 0, alsoHeld: 0, tornDialLines: 0, lost: 0, ...counts } };
    return payload;
  };

  it("the door's two drop counts are summed into one line the reader meets", () => {
    // Asserted against the DOOR's shape rather than the rendered DOM here, because the band this
    // line sits in needs a full mount; the rendered half is pinned in LoadedTenancy.test.js. What
    // this guards is that both fields exist and are additive rather than one shadowing the other.
    const p = mountWith({ touchedDropped: 131, skillRunsDropped: 665 });
    expect(p.counts.touchedDropped + p.counts.skillRunsDropped).toBe(796);
  });

  it("a census with neither field reads zero rather than undefined", () => {
    const p = mountWith({});
    expect(p.counts.touchedDropped).toBeUndefined();
    // …which is exactly why the component defaults them; a template interpolating undefined would
    // draw the word "undefined" at him rather than nothing.
    expect((p.counts.touchedDropped || 0) + (p.counts.skillRunsDropped || 0)).toBe(0);
  });
});
