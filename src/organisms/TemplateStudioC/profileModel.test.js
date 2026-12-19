import {
  draftOf,
  mergeDraft,
  docTitle,
  wordsOf,
  choreSummary,
  subParse,
  subExpiry,
  shapeOf,
} from "./profileModel";

// THE ROUND TRIP IS THE CONTRACT: load the record, replace only the fields the editors own, hand
// the WHOLE thing back — everything the surface never heard of must come out of a save untouched.

const REC = {
  template: true,
  id: "",
  name: "",
  projectCode: "",
  cwd: "",
  def: {
    description: "runs the fleet",
    prompt: "# The manager\n\nIntent first.",
    hooks: ["context-retrieval"],
    subscriptions: [{ what: "note:a-b@system", when: ["session-start"], until: { untilTs: 5 }, addedAt: 1, keepMe: true }],
    futureField: { the: "harness grew this" },
  },
  permissionMode: "bypassPermissions",
  somedayTopLevel: 7,
};

it("draftOf lifts a working copy — editing it never reaches the record", () => {
  const d = draftOf(REC);
  d.hooks.push("x");
  d.subscriptions[0].mutated = true;
  expect(REC.def.hooks).toEqual(["context-retrieval"]);
  expect(REC.def.subscriptions[0].mutated).toBeUndefined();
  expect(d.corpora).toEqual([]); // absent list reads as empty, not undefined
  expect(d.permissionMode).toBe("bypassPermissions");
});

it("mergeDraft replaces only what the editors own — unknown fields survive byte-for-byte", () => {
  const d = draftOf(REC);
  d.hooks = ["context-retrieval", "perf-triage"];
  d.description = "runs the fleet, better";
  const whole = mergeDraft(REC, d);
  expect(whole.template).toBe(true);
  expect(whole.id).toBe("");
  expect(whole.somedayTopLevel).toBe(7);
  expect(whole.def.futureField).toEqual({ the: "harness grew this" });
  expect(whole.def.hooks).toEqual(["context-retrieval", "perf-triage"]);
  expect(whole.def.subscriptions[0].keepMe).toBe(true); // a row's extra keys ride through
  expect(whole.permissionMode).toBe("bypassPermissions");
});

it("an empty list on a field the record never had stays ABSENT — a save invents no keys", () => {
  const whole = mergeDraft(REC, draftOf(REC));
  expect("corpora" in whole.def).toBe(false);
  expect("chores" in whole.def).toBe(false);
  // but a field that existed and was emptied is written empty, not dropped
  const d = draftOf(REC);
  d.hooks = [];
  expect(mergeDraft(REC, d).def.hooks).toEqual([]);
});

it("a chore with nothing in `what` is an abandoned row, not a chore", () => {
  const d = draftOf(REC);
  d.chores = [{ what: "  ", period: "daily" }, { what: "sweep the registry", period: "weekly" }];
  expect(mergeDraft(REC, d).def.chores).toEqual([{ what: "sweep the registry", period: "weekly" }]);
});

it("the doc summary is its first heading and an honest size", () => {
  expect(docTitle("# The manager\n\nbody")).toBe("The manager");
  expect(docTitle("no heading, just prose")).toBe("no heading, just prose");
  expect(docTitle("")).toBe("");
  expect(wordsOf("# The manager\n\nIntent first.")).toBe(4);
});

it("chores are counted in period order and subscriptions parse to something readable", () => {
  expect(choreSummary([{ period: "weekly" }, { period: "daily" }, { period: "daily" }])).toBe("2 daily · 1 weekly");
  const p = subParse("note:every-bare-commit-resolves@agent:manager");
  expect(p.kind).toBe("note");
  expect(p.scope).toBe("agent:manager");
  expect(p.label).toBe("every bare commit resolves");
  const now = Date.now();
  expect(subExpiry({ untilTs: now + 3 * 86400000 }, now)).toBe("expires in 3d");
  expect(subExpiry({ untilTs: now - 2 * 86400000 }, now)).toBe("expired 2d ago");
  expect(subExpiry(undefined, now)).toBe("");
});

it("shapeOf counts honestly — absent says none, never a 0-chip", () => {
  const s = shapeOf(draftOf(REC));
  const by = Object.fromEntries(s.map((f) => [f.key, f]));
  expect(by.doc.sum).toMatch(/^The manager — \d+ words$/);
  expect(by.hooks.n).toBe(1);
  expect(by.corpora.n).toBe(0);
  expect(by.corpora.sum).toBe("none carried");
  expect(by.chores.sum).toBe("none standing");
});
