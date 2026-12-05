import { frontMatterOf, worklistKeysOf, settingsRows, WORKLIST_KEYS } from "./frontmatter";

// THE PARSE IS THE PART THAT ROTS SILENTLY — a key that stops parsing just reads as "undeclared",
// an honest-looking lie. So the fence rule, the four keys and the row building are all pinned here,
// without a DOM.

const SKILL = [
  "---",
  "description: close the books",
  "nudgeIdleMin: 45",
  "nudgeCooldownMin: 10",
  "loopContext:",
  "  domain: quickbooks.intuit.com",
  "---",
  "",
  "# the-skill",
].join("\n");

describe("frontMatterOf — the fence by position, nothing clever", () => {
  it("reads flat key: value pairs out of the opening fence", () => {
    const fm = frontMatterOf(SKILL);
    expect(fm.description).toBe("close the books");
    expect(fm.nudgeIdleMin).toBe("45");
  });

  it("a key with an indented block under it is declared as a block, not as empty", () => {
    expect(frontMatterOf(SKILL).loopContext).toBe("(block)");
  });

  it("no opening fence means no front matter — null, never a guess", () => {
    expect(frontMatterOf("# just a doc\nnudgeIdleMin: 45")).toBeNull();
    expect(frontMatterOf("")).toBeNull();
  });

  it("an unclosed fence is no front matter either", () => {
    expect(frontMatterOf("---\nnudgeIdleMin: 45\n")).toBeNull();
  });
});

describe("worklistKeysOf — the four keys and only the four", () => {
  it("declared keys carry their value, undeclared ones are null so the table can say —", () => {
    const { declared, values } = worklistKeysOf(SKILL);
    expect(declared).toBe(true);
    expect(values.nudgeIdleMin).toBe("45");
    expect(values.nudgeCooldownMin).toBe("10");
    expect(values.loopContext).toBe("(block)");
    expect(values.remindAtObjectives).toBeNull();
  });

  it("a document declaring none of them says so, with every key present as null", () => {
    const { declared, values } = worklistKeysOf("---\ndescription: plain\n---\nbody");
    expect(declared).toBe(false);
    for (const { key } of WORKLIST_KEYS) expect(values[key]).toBeNull();
  });

  it("other front-matter keys never leak into the values", () => {
    const { values } = worklistKeysOf("---\nrequires: [a]\nremindAtObjectives: true\n---\n");
    expect(Object.keys(values).sort()).toEqual(WORKLIST_KEYS.map((k) => k.key).sort());
    expect(values.remindAtObjectives).toBe("true");
  });
});

describe("settingsRows — skills then jobs, the self-configured ones first within each kind", () => {
  const skills = [
    { name: "plain-skill", where: "user", text: "# nothing declared" },
    { name: "tuned-skill", where: "user", text: SKILL },
  ];
  const jobs = [
    { id: "nightly", name: "nightly", doc: "---\nrequires: []\nremindAtObjectives: true\n---\n# nightly" },
    { id: "bare-job", name: "Bare Job", doc: "# no front matter" },
  ];

  it("merges both kinds, declared-first within each, carrying the record for the click", () => {
    const rows = settingsRows(skills, jobs);
    expect(rows.map((r) => `${r.kind}:${r.name}`)).toEqual([
      "skill:tuned-skill",
      "skill:plain-skill",
      "job:nightly",
      "job:Bare Job (bare-job)",
    ]);
    expect(rows[0].skill).toBe(skills[1]);
    expect(rows[2].job).toBe(jobs[0]);
    expect(rows[2].values.remindAtObjectives).toBe("true");
  });

  it("non-arrays (the doors' null / 'asking') produce no rows rather than a throw", () => {
    expect(settingsRows(null, undefined)).toEqual([]);
    expect(settingsRows("asking", [])).toEqual([]);
  });
});
