import { extOf, typeTally, keepsType } from "./fileTypes";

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
