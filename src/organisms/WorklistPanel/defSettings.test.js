import { frontMatterOf, workSettingsOf, WORK_KEYS } from "./defSettings";

// The reading half of RFC-084's per-definition settings: what a skill's/job's own front matter set
// of the four worklist keys, with null meaning UNSET — the definition defers to the config layer —
// never a default this module invented.

const doc = (fm, body = "the procedure") => `---\n${fm}\n---\n\n# title\n${body}\n`;

describe("frontMatterOf", () => {
  it("reads top-level key: value pairs out of the leading fence", () => {
    const fm = frontMatterOf(doc("name: deploy\nnudgeIdleMin: 10\nloopContext: domain"));
    expect(fm.name).toBe("deploy");
    expect(fm.nudgeIdleMin).toBe("10");
    expect(fm.loopContext).toBe("domain");
  });

  it("answers {} for a document with no front matter at all", () => {
    expect(frontMatterOf("# just a doc\nnudgeIdleMin: 10")).toEqual({});
  });

  it("an unclosed fence is not front matter — a document may just start with a rule", () => {
    expect(frontMatterOf("---\nnudgeIdleMin: 10\n\nno closing fence")).toEqual({});
  });

  it("does not flatten nested structure — an indented line belongs to its parent", () => {
    const fm = frontMatterOf(doc("requires:\n  - subject\nnudgeCooldownMin: 5"));
    expect(fm.nudgeCooldownMin).toBe("5");
    expect(fm.subject).toBeUndefined();
  });

  it("stops at the closing fence — a 'key: value' in the body is prose, not a setting", () => {
    const fm = frontMatterOf(doc("name: x", "nudgeIdleMin: 999"));
    expect(fm.nudgeIdleMin).toBeUndefined();
  });
});

describe("workSettingsOf", () => {
  it("answers every one of the four keys, set or null — never a default", () => {
    const { values, any } = workSettingsOf(doc("loopContext: domain\nnudgeIdleMin: 12"));
    expect(values.loopContext).toBe("domain");
    expect(values.nudgeIdleMin).toBe("12");
    expect(values.nudgeCooldownMin).toBeNull();
    expect(values.remindAtObjectives).toBeNull();
    expect(any).toBe(true);
    // the keys ARE the four — a fifth would mean the table and this module disagree
    expect(Object.keys(values).sort()).toEqual(WORK_KEYS.map((k) => k.key).sort());
  });

  it("a definition that sets none says so — any=false, all null", () => {
    const { values, any } = workSettingsOf(doc("name: plain-skill\ndescription: nothing special"));
    expect(any).toBe(false);
    WORK_KEYS.forEach(({ key }) => expect(values[key]).toBeNull());
  });

  it("strips quotes and keeps the author's raw value otherwise", () => {
    const { values } = workSettingsOf(doc('remindAtObjectives: "true"\nloopContext: \'page affordances\''));
    expect(values.remindAtObjectives).toBe("true");
    expect(values.loopContext).toBe("page affordances");
  });

  it("empty or absent text is just an unset definition, not a throw", () => {
    expect(workSettingsOf("").any).toBe(false);
    expect(workSettingsOf(null).any).toBe(false);
  });
});
