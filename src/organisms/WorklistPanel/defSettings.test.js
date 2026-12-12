import { frontMatterOf, workSettingsOf, patchFrontMatter, WORK_KEYS, PER_SKILL_NUDGE, loopContextOf, patchLoopContext } from "./defSettings";

// The reading half of RFC-084's per-definition settings: what a skill's/job's own front matter set
// of the worklist keys, with null meaning UNSET — the definition defers to the config layer —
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
  it("answers every one of the keys, set or null — never a default", () => {
    const { values, any } = workSettingsOf(doc("loopContext: domain\nnudgeIdleMin: 12"));
    expect(values.loopContext).toBe("domain");
    expect(values.nudgeIdleMin).toBe("12");
    expect(values.nudgeCooldownMin).toBeNull();
    expect(values.nudgeCtxCeilingPct).toBeNull();
    expect(values.remindAtObjectives).toBeNull();
    expect(any).toBe(true);
    // the keys ARE exactly WORK_KEYS — one more or fewer means the table and this module disagree
    expect(Object.keys(values).sort()).toEqual(WORK_KEYS.map((k) => k.key).sort());
  });

  it("reads the context ceiling a skill set — the knob context-maintenance needs", () => {
    const { values } = workSettingsOf(doc("name: context-maintenance\nnudgeCtxCeilingPct: 100"));
    expect(values.nudgeCtxCeilingPct).toBe("100");
    // and it is an editable per-skill knob mapped to the chaser's ctxCeilingPct default
    const ceiling = PER_SKILL_NUDGE.find((k) => k.key === "nudgeCtxCeilingPct");
    expect(ceiling).toBeTruthy();
    expect(ceiling.defaultKey).toBe("ctxCeilingPct");
    expect(ceiling.max).toBe(100);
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

describe("patchFrontMatter — the surface WORKS the setting in the definition's own text", () => {
  it("updates an existing key in place, leaving the rest of the fence and the body untouched", () => {
    const next = patchFrontMatter(doc("name: deploy\nnudgeIdleMin: 10\nloopContext: domain"), "nudgeIdleMin", 45);
    const fm = frontMatterOf(next);
    expect(fm.nudgeIdleMin).toBe("45");
    expect(fm.name).toBe("deploy"); // siblings kept
    expect(fm.loopContext).toBe("domain");
    expect(next).toContain("# title"); // body kept
  });

  it("appends a new key before the closing fence when the definition had not set it", () => {
    const next = patchFrontMatter(doc("name: plain"), "remindAtObjectives", true);
    expect(frontMatterOf(next).remindAtObjectives).toBe("true"); // bare word, what boolOf matches
    expect(frontMatterOf(next).name).toBe("plain");
  });

  it("clearing a key REMOVES the line — it does not write an empty value the reader would see as set", () => {
    const next = patchFrontMatter(doc("name: x\nloopContext: domain"), "loopContext", "");
    expect(frontMatterOf(next).loopContext).toBeUndefined();
    expect(next).not.toMatch(/loopContext/);
    expect(frontMatterOf(next).name).toBe("x");
    expect(workSettingsOf(next).values.loopContext).toBeNull();
  });

  it("round-trips through workSettingsOf: set domain, read domain", () => {
    const next = patchFrontMatter(doc("name: web"), "loopContext", "domain");
    expect(workSettingsOf(next).values.loopContext).toBe("domain");
  });

  it("grows a front matter on a doc that had none — only when SETTING, never when clearing", () => {
    const set = patchFrontMatter("# just a body\n", "nudgeIdleMin", 30);
    expect(frontMatterOf(set).nudgeIdleMin).toBe("30");
    expect(set).toContain("# just a body");
    // clearing a key on a fence-less doc changes nothing
    expect(patchFrontMatter("# body only\n", "nudgeIdleMin", "")).toBe("# body only\n");
  });
});

describe("the Loop context section — the procedure's standing text, worked in its own document", () => {
  const DOC = "---\nname: planning\n---\n\n# Planning\n\nbody\n\n## Loop context\n\nYou are in planning mode.\nStay in the document.\n\n## Executing this skill\n\nsteps\n";

  it("reads the section body and stops at the next heading — the harness's own line rule", () => {
    expect(loopContextOf(DOC)).toBe("You are in planning mode.\nStay in the document.");
    expect(loopContextOf("# no section\n")).toBeNull();
    // an empty section reads as NO declaration, matching the host (the section existing is the declaration)
    expect(loopContextOf("## Loop context\n\n\n## Next\n")).toBeNull();
  });

  it("replaces the body in place, keeping what follows", () => {
    const next = patchLoopContext(DOC, "New standing text.");
    expect(loopContextOf(next)).toBe("New standing text.");
    expect(next).toContain("## Executing this skill");
    expect(next).toContain("# Planning");
  });

  it("an empty body removes the section whole — never a declared-but-blank heading", () => {
    const next = patchLoopContext(DOC, "");
    expect(next).not.toMatch(/## Loop context/);
    expect(next).toContain("## Executing this skill");
    expect(loopContextOf(next)).toBeNull();
  });

  it("a doc without the section grows one at the end — and clearing a sectionless doc is a no-op", () => {
    const bare = "---\nname: x\n---\n\n# X\n\nbody\n";
    const next = patchLoopContext(bare, "Standing text.");
    expect(loopContextOf(next)).toBe("Standing text.");
    expect(next.indexOf("Standing text.")).toBeGreaterThan(next.indexOf("body"));
    expect(patchLoopContext(bare, "")).toBe(bare);
  });
});

// ── run-armed hooks + nudge OFF (the Stellar-mode plan, d-run-armed-hooks) ──────────────────────
import { hooksOf } from "./defSettings";

describe("hooksOf — the hooks a run arms, read off the front matter", () => {
  const doc2 = (fm) => `---\n${fm}\n---\n\n# body\n`;
  it("reads the comma list, trimmed", () => {
    expect(hooksOf(doc2("name: web-automation\nhooks: automation-describing, step-watch"))).toEqual([
      "automation-describing",
      "step-watch",
    ]);
  });
  it("no hooks line, or an empty one, is an empty list — never null", () => {
    expect(hooksOf(doc2("name: x"))).toEqual([]);
    expect(hooksOf("# no front matter")).toEqual([]);
  });
  it("round-trips through patchFrontMatter: set, change, clear", () => {
    const base = doc2("name: x");
    const set = patchFrontMatter(base, "hooks", "a, b");
    expect(hooksOf(set)).toEqual(["a", "b"]);
    const changed = patchFrontMatter(set, "hooks", "a");
    expect(hooksOf(changed)).toEqual(["a"]);
    const cleared = patchFrontMatter(changed, "hooks", null);
    expect(hooksOf(cleared)).toEqual([]);
    expect(cleared).not.toMatch(/hooks:/);
  });
});

describe("nudgeOff — the declared never-chase, as front matter", () => {
  const doc2 = (fm) => `---\n${fm}\n---\n\n# body\n`;
  it("true is the bare word the harness's boolOf matches; clearing removes the key", () => {
    const on = patchFrontMatter(doc2("name: x"), "nudgeOff", true);
    expect(on).toMatch(/^nudgeOff: true$/m);
    expect(workSettingsOf(on).values.nudgeOff).toBe("true");
    const off = patchFrontMatter(on, "nudgeOff", null);
    expect(off).not.toMatch(/nudgeOff/);
    expect(workSettingsOf(off).values.nudgeOff).toBe(null);
  });
});
