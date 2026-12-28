import { indexConcepts, textFor, isLong, LONG_AT } from "./conceptText";

// THE JOIN BETWEEN THE TWO DOORS — RFC-102 §F2. `loadedRows` has the rows and the vias; `concepts`
// has the bodies; the address is the only thing linking them, and it is written two ways.
//
// THE SHAPES HERE ARE THE LIVE ONES, read off the running hub 2026-12-27 — not invented. Eight of ten
// held rows carry a bare `concept:<id>` and two carry the full `concept:<scope>:<id>`; every bare one
// resolves to exactly one `system` concept. A fixture that only used the full form would make the
// fallback untested while the live page depended on it for 80% of its rows.

const concept = (scope, id, over = {}) => ({
  id,
  scope,
  label: `${id} label`,
  body: `the body of ${id}`,
  why: `why ${id} exists`,
  ...over,
});

const SET = [
  concept("system", "claim"),
  concept("system", "run"),
  concept("agent:systemview-test", "cliff-table"),
  concept("project:systemview-test", "the-shared-tree"),
];

const row = (address, over = {}) => ({ kind: "concept", address, as: [], ...over });

describe("joining a held row to the text its concept carries", () => {
  const ix = indexConcepts(SET);
  const who = { agent: "systemview-test", project: "systemview-test" };

  test("a FULL address joins by address, and says so", () => {
    const t = textFor(ix, row("concept:agent:systemview-test:cliff-table"), who);
    expect(t.resolvedBy).toBe("address");
    expect(t.body).toBe("the body of cliff-table");
    expect(t.scope).toBe("agent:systemview-test");
  });

  test("A BARE ID RESOLVES UP THE LADDER — the case 8 of 10 live rows need", () => {
    const t = textFor(ix, row("concept:claim"), who);
    expect(t.resolvedBy).toBe("ladder");
    expect(t.body).toBe("the body of claim");
    // AND IT REPORTS THE SCOPE IT LANDED ON, which is the thing a reader cannot get from the row:
    // the address did not carry one.
    expect(t.scope).toBe("system");
  });

  test("the ladder prefers the agent's own concept over the project's and the system's", () => {
    const shadowed = indexConcepts([
      concept("system", "weight", { body: "system weight" }),
      concept("project:systemview-test", "weight", { body: "project weight" }),
      concept("agent:systemview-test", "weight", { body: "agent weight" }),
    ]);
    expect(textFor(shadowed, row("concept:weight"), who).body).toBe("agent weight");
  });

  test("and the project's over the system's when the agent has none", () => {
    const shadowed = indexConcepts([
      concept("system", "weight", { body: "system weight" }),
      concept("project:systemview-test", "weight", { body: "project weight" }),
    ]);
    expect(textFor(shadowed, row("concept:weight"), who).body).toBe("project weight");
  });

  test("ANOTHER AGENT'S CONCEPT IS LAST — it resolves only when nothing nearer exists", () => {
    const foreign = indexConcepts([
      concept("agent:buapi", "weight", { body: "buapi weight" }),
      concept("system", "weight", { body: "system weight" }),
    ]);
    expect(textFor(foreign, row("concept:weight"), who).body).toBe("system weight");
    const only = indexConcepts([concept("agent:buapi", "weight", { body: "buapi weight" })]);
    expect(textFor(only, row("concept:weight"), who).body).toBe("buapi weight");
  });

  test("AN ADDRESS NAMING A SCOPE THE SET DOES NOT HOLD DOES NOT FALL BACK TO THE LADDER", () => {
    // This is the quiet wrong answer the module exists to avoid: `concept:project:buAPI:claim` asked
    // for buAPI's claim. Walking the ladder would hand back SYSTEM's claim under a name the row never
    // asked for — a body drawn confidently against the wrong concept.
    const t = textFor(ix, row("concept:project:buAPI:claim"), who);
    expect(t).toBeNull();
  });

  test("ABSENT IS NULL, never an empty body — the two must not draw the same", () => {
    expect(textFor(ix, row("concept:nothing-like-this"), who)).toBeNull();
    expect(textFor(ix, null, who)).toBeNull();
    expect(textFor(null, row("concept:claim"), who)).toBeNull();
  });

  test("THE VIAS COME OFF THE ROW — they are what this run's collection wrote, not the concept's own", () => {
    const t = textFor(
      ix,
      row("concept:claim", {
        as: [
          { via: "skill:rfc-execution", relationship: "what a contractual claim owes" },
          { via: "rfc:RFC-102", relationship: "the press that settles the contract" },
        ],
      }),
      who,
    );
    expect(t.vias).toEqual([
      { via: "skill:rfc-execution", relationship: "what a contractual claim owes" },
      { via: "rfc:RFC-102", relationship: "the press that settles the contract" },
    ]);
  });

  test("a via with no relationship sentence is dropped rather than drawn empty", () => {
    const t = textFor(ix, row("concept:claim", { as: [{ via: "x" }, { via: "y", relationship: "" }] }), who);
    expect(t.vias).toEqual([]);
  });

  test("A ROW WITH VIAS BUT NO CONCEPT IN THE SET STILL ANSWERS — the sentences are real on their own", () => {
    const t = textFor(ix, row("concept:not-in-the-set", { as: [{ via: "v", relationship: "a real sentence" }] }), who);
    expect(t).not.toBeNull();
    expect(t.body).toBe("");
    expect(t.resolvedBy).toBeNull();
    expect(t.vias).toEqual([{ via: "v", relationship: "a real sentence" }]);
  });

  test("a concept carrying no body answers with an empty body and a resolution — not null", () => {
    const bodiless = indexConcepts([concept("system", "bare", { body: "" })]);
    const t = textFor(bodiless, row("concept:bare"), who);
    expect(t.resolvedBy).toBe("ladder");
    expect(t.body).toBe("");
  });

  test("the index counts what it holds, so a caller can say the door answered", () => {
    expect(indexConcepts(SET).size).toBe(4);
    expect(indexConcepts(null).size).toBe(0);
    expect(indexConcepts([{ scope: "system" }]).size).toBe(0); // no id — not indexable
  });

  test("LONG IS A THRESHOLD, not a line count — the second expansion is owed past it", () => {
    expect(isLong("x".repeat(LONG_AT))).toBe(false);
    expect(isLong("x".repeat(LONG_AT + 1))).toBe(true);
    expect(isLong("")).toBe(false);
    expect(isLong(null)).toBe(false);
  });
});
