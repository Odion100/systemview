import { scopeContext, shownScopes, narrowGroups } from "./projectScopes";

// THE PANEL'S SCOPES, OVER THE FILE PANE'S ANSWER SHAPE. He asked for the project button to search
// *"just like the code panel, side panel"*, and the panel offers three narrowings over its results
// as well as the three query modes. These are the same three rules — imported, never re-derived,
// because a narrower copy of a rule that already exists is how a scope silently shrinks.
//
// THE SHAPES DIFFER AND THAT IS THE WHOLE JOB. The panel narrows FILES carrying `hit.matches`; the
// file pane narrows GROUPS carrying their own rows, which is a better count than the panel's — it
// is the real number of lines, not an estimate.

const g = (path, rows = 1) => ({ path, rows: Array.from({ length: rows }, (_, i) => ({ line: i + 1 })) });

describe("which scopes are worth drawing", () => {
  // A CONTROL THAT CANNOT AFFECT ANYTHING IS A CONTROL THAT LIES ABOUT WHAT IT DOES — the rule the
  // query-mode pills already follow, and the panel's own `when` gate.
  it("offers no-tests only when a test file is actually in the answer", () => {
    expect(shownScopes([g("src/a.js")]).map((s) => s.key)).not.toContain("notest");
    expect(shownScopes([g("src/a.js"), g("src/a.test.js")]).map((s) => s.key)).toContain("notest");
  });

  it("offers source-only only when generated output is actually in the answer", () => {
    expect(shownScopes([g("src/a.js")]).map((s) => s.key)).not.toContain("source");
    expect(shownScopes([g("src/a.js"), g("build/main.min.js")]).map((s) => s.key)).toContain("source");
  });

  it("offers 2+ hits whenever there is an answer at all, because the file pane is always searching", () => {
    expect(shownScopes([g("src/a.js")]).map((s) => s.key)).toContain("deep");
    expect(shownScopes([]).map((s) => s.key)).toEqual([]);
  });

  it("reports the context it judged on, so the gate can be read rather than guessed", () => {
    expect(scopeContext([g("src/a.test.js")])).toEqual({ anyTest: true, anyGenerated: false, searching: true });
    expect(scopeContext([])).toEqual({ anyTest: false, anyGenerated: false, searching: false });
  });
});

describe("narrowing the answer", () => {
  it("keeps everything when nothing is picked, which is what makes the row safe to ignore", () => {
    const all = [g("src/a.js"), g("src/a.test.js"), g("build/x.min.js")];
    expect(narrowGroups(all, new Set()).groups).toHaveLength(3);
    expect(narrowGroups(all, null).groups).toHaveLength(3);
  });

  it("drops the test files on no-tests, and says how many it dropped", () => {
    const out = narrowGroups([g("src/a.js"), g("src/a.test.js")], new Set(["notest"]));
    expect(out.groups.map((x) => x.path)).toEqual(["src/a.js"]);
    // A SILENT TRIM READS AS "THAT IS ALL OF THEM" — the one sentence a search may not say untruly.
    expect(out.hidden).toBe(1);
  });

  it("counts 2+ hits off the REAL rows, not off an estimate", () => {
    const out = narrowGroups([g("src/a.js", 1), g("src/b.js", 2)], new Set(["deep"]));
    expect(out.groups.map((x) => x.path)).toEqual(["src/b.js"]);
  });

  it("composes two picks as AND, because each one is a narrowing", () => {
    const out = narrowGroups(
      [g("src/a.js", 2), g("src/a.test.js", 2), g("src/b.js", 1)],
      new Set(["notest", "deep"]),
    );
    expect(out.groups.map((x) => x.path)).toEqual(["src/a.js"]);
    expect(out.hidden).toBe(2);
  });

  it("says the answer was NARROWED when every row was hidden — not that there was nothing", () => {
    const out = narrowGroups([g("src/a.test.js")], new Set(["notest"]));
    expect(out.groups).toHaveLength(0);
    expect(out.hidden).toBe(1);
    // the caller needs to tell "the project does not contain it" from "you filtered it away"
    expect(out.narrowedToNothing).toBe(true);
  });

  it("is not narrowedToNothing when the search itself came back empty", () => {
    expect(narrowGroups([], new Set(["notest"])).narrowedToNothing).toBe(false);
  });

  it("counts the LINES it hid as well as the files, since the heading above it counts lines", () => {
    const out = narrowGroups([g("src/a.js", 3), g("src/a.test.js", 5)], new Set(["notest"]));
    expect(out.hidden).toBe(1);
    expect(out.hiddenRows).toBe(5);
  });
});
