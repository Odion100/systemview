import { extOf, typeTally, keepsType, folderTally, keepsFolder } from "./fileTypes";
import { SCOPES, keepsScopes, isTest, isGenerated } from "./fileTypes";

describe("the file-type chips come from the list that is showing", () => {
  it("reads an extension off a path, lowercased, and has none for a file with none", () => {
    expect(extOf("src/a/b.JS")).toBe("js");
    expect(extOf("docs/notes.md")).toBe("md");
    expect(extOf("Makefile")).toBe("");
    expect(extOf("a/.gitignore")).toBe("");
    expect(extOf("")).toBe("");
  });

  it("tallies commonest first — the shape a real search returns", () => {
    const paths = [...Array(32).fill("a.js"), ...Array(15).fill("b.md"), ...Array(8).fill("c.scss"), "d.json"];
    expect(typeTally(paths).shown).toEqual([
      { ext: "js", n: 32 },
      { ext: "md", n: 15 },
      { ext: "scss", n: 8 },
      { ext: "json", n: 1 },
    ]);
  });

  it("breaks a tie by name, so the row does not reorder itself between two equal searches", () => {
    expect(typeTally(["a.ts", "b.js"]).shown.map((t) => t.ext)).toEqual(["js", "ts"]);
  });

  it("REPORTS what the cap dropped instead of truncating silently", () => {
    const paths = ["a.js", "b.md", "c.scss", "d.json", "e.mjs", "f.css", "g.html", "h.txt"];
    const { shown, rest } = typeTally(paths, 6);
    expect(shown).toHaveLength(6);
    expect(rest).toBe(2);
  });

  it("says nothing was dropped when nothing was", () => {
    expect(typeTally(["a.js", "b.md"]).rest).toBe(0);
  });

  it("ignores extensionless files rather than drawing a blank chip", () => {
    expect(typeTally(["Makefile", "LICENSE", "a.js"]).shown).toEqual([{ ext: "js", n: 1 }]);
  });

  it("no pick is every type, not nothing — the empty filter must not empty the list", () => {
    expect(keepsType("a.js", [])).toBe(true);
    expect(keepsType("a.js", null)).toBe(true);
  });

  it("picking several types keeps any of them — OR within the axis", () => {
    expect(keepsType("a.js", ["js", "md"])).toBe(true);
    expect(keepsType("a.md", ["js", "md"])).toBe(true);
    expect(keepsType("a.scss", ["js", "md"])).toBe(false);
  });
});

describe("the folder axis descends to where it discriminates", () => {
  const spread = (n, dir) => Array.from({ length: n }, (_, i) => `${dir}/f${i}.js`);

  it("stays shallow when nothing dominates — the narrow-search case", () => {
    const paths = [...spread(27, "src"), ...spread(3, "RFCs"), ...spread(2, "api")];
    expect(folderTally(paths).shown.map((f) => f.dir)).toEqual(["src", "RFCs", "api"]);
  });

  it("DESCENDS when one folder holds most of the answer — the `filter` case", () => {
    const paths = [
      ...spread(141, "src/organisms"),
      ...spread(73, "src/atoms"),
      ...spread(26, "src/utils"),
      ...spread(30, "api"),
      ...spread(18, "cli"),
    ];
    const dirs = folderTally(paths).shown.map((f) => f.dir);
    expect(dirs).toContain("src/organisms");
    expect(dirs).toContain("src/atoms");
    expect(dirs).not.toContain("src");
  });

  it("counts survive the descent — nothing is lost or double-counted", () => {
    const paths = [...spread(141, "src/organisms"), ...spread(73, "src/atoms"), ...spread(30, "api")];
    const { shown } = folderTally(paths);
    expect(shown.reduce((n, f) => n + f.n, 0)).toBe(244);
  });

  it("ignores files at the repo root rather than drawing a blank chip", () => {
    expect(folderTally(["README.md", "a/b.js"]).shown).toEqual([{ dir: "a", n: 1 }]);
  });

  it("reports what the cap dropped", () => {
    const paths = ["a/1.js", "b/1.js", "c/1.js", "d/1.js", "e/1.js", "f/1.js", "g/1.js"];
    expect(folderTally(paths, 6).rest).toBe(1);
  });

  it("a pick keeps everything UNDER it, and a sibling prefix is not under it", () => {
    expect(keepsFolder("src/organisms/a.js", ["src/organisms"])).toBe(true);
    expect(keepsFolder("src/organisms-old/a.js", ["src/organisms"])).toBe(false);
    expect(keepsFolder("api/a.js", ["src"])).toBe(false);
    expect(keepsFolder("api/a.js", [])).toBe(true);
  });

  it("terminates on a single deep path instead of walking itself to one chip per file", () => {
    const { shown } = folderTally(["a/b/c/d/e/f.js", "a/b/c/d/e/g.js"]);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.length).toBeLessThanOrEqual(2);
  });
});

// THE ADVANCED SCOPES — his ask after the caret landed: the expansion had more ROOM and no more
// OPTIONS. Each of these narrows by what STATE a file is in, which is the question the type and
// folder chips cannot answer, and each is computed from what the panel already holds.
describe("the advanced scopes", () => {
  const scope = (key) => SCOPES.find((s) => s.key === key);

  it("knows a test file by either convention", () => {
    expect(isTest("src/a.test.js")).toBe(true);
    expect(isTest("src/a.spec.ts")).toBe(true);
    expect(isTest("src/__tests__/a.js")).toBe(true);
    expect(isTest("src/a.js")).toBe(false);
    // NOT a test just because the word appears in the path — the panel is full of these.
    expect(isTest("src/organisms/TestStory/TestStory.js")).toBe(false);
  });

  it("calls generated output generated, and nothing else", () => {
    expect(isGenerated("build/static/js/main.abc.js")).toBe(true);
    expect(isGenerated("node_modules/ws/index.js")).toBe(true);
    expect(isGenerated("src/a.min.js")).toBe(true);
    expect(isGenerated("build/static/css/main.css.map")).toBe(true);
    expect(isGenerated("src/atoms/Markdown/registry.js")).toBe(false);
    // `cli/build.js` is SOURCE that happens to be named for the thing it makes.
    expect(isGenerated("cli/build.js")).toBe(false);
  });

  it("keeps everything when nothing is picked — the row is safe to ignore", () => {
    expect(keepsScopes({ path: "a.js" }, new Set())).toBe(true);
    expect(keepsScopes({ path: "a.js" }, null)).toBe(true);
  });


  it("2+ hits drops the files that merely mention the term once", () => {
    const picks = new Set(["deep"]);
    expect(keepsScopes({ path: "a.js", hit: { matches: 5 } }, picks)).toBe(true);
    expect(keepsScopes({ path: "b.js", hit: { matches: 1 } }, picks)).toBe(false);
    expect(keepsScopes({ path: "c.js", hit: null }, picks)).toBe(false);
  });

  // THEY COMPOSE AS AND, because each is a narrowing and picking two means both.

  // THEY COMPOSE AS AND, because each is a narrowing and picking two means both.
  it("two scopes both have to hold", () => {
    const picks = new Set(["notest", "source"]);
    expect(keepsScopes({ path: "src/a.test.js" }, picks)).toBe(false);
    expect(keepsScopes({ path: "build/a.js" }, picks)).toBe(false);
    expect(keepsScopes({ path: "src/a.js" }, picks)).toBe(true);
  });

  // A CONTROL THAT CANNOT AFFECT ANYTHING IS A CONTROL THAT LIES ABOUT WHAT IT DOES — the rule the
  // query-mode pills already follow, so each scope says when it is worth drawing.
  it("each scope says when it is worth drawing", () => {
    expect(scope("deep").when({ searching: false })).toBe(false);
    expect(scope("deep").when({ searching: true })).toBe(true);
    expect(scope("notest").when({ anyTest: false })).toBe(false);
    expect(scope("source").when({ anyGenerated: true })).toBe(true);
  });

  it("every scope has a key, a label, a reason and both functions", () => {
    SCOPES.forEach((s) => {
      expect(typeof s.key).toBe("string");
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.title.length).toBeGreaterThan(10);
      expect(typeof s.when).toBe("function");
      expect(typeof s.test).toBe("function");
    });
    expect(new Set(SCOPES.map((s) => s.key)).size).toBe(SCOPES.length);
  });
});
