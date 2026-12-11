// THE INSTRUMENT'S OWN COUNT, pinned — the comments standard says a density judgment with no count
// is taste, so the count itself has to be right where counts go wrong: strings carrying //, block
// comments spanning lines, trailing comments on code lines, and the artifact dirs nobody judges.
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test, describe } = require("node:test");
const { commentStats, countFile, stripStrings } = require("./commentStats");

const root = fs.mkdtempSync(path.join(os.tmpdir(), "sv-comments-"));
const write = (rel, text) => {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, text);
};

describe("counting one file", () => {
  test("line comments, block comments, and code — the known fixture counts exactly", () => {
    write("a.js", [
      "// one",
      "const x = 1;",
      "/* two",
      "   three */",
      "const y = 2; // trailing — this line is CODE",
      "",
      "/* four on one line */",
      "const z = 3;",
    ].join("\n"));
    const { comments, code } = countFile(path.join(root, "a.js"), { line: "//", block: ["/*", "*/"] });
    assert.strictEqual(comments, 4, "one + two + three + four");
    assert.strictEqual(code, 3, "x, y (trailing comment is code), z");
  });

  test("a // inside a string is never a comment — the url false positive", () => {
    write("b.js", ['const url = "http://example.com"; ', "const a = 1;"].join("\n"));
    const { comments, code } = countFile(path.join(root, "b.js"), { line: "//", block: ["/*", "*/"] });
    assert.strictEqual(comments, 0);
    assert.strictEqual(code, 2);
  });

  test("a block opened at the end of a code line counts its tail as comment", () => {
    write("c.js", ["const a = 1; /* starts here", "still comment */", "const b = 2;"].join("\n"));
    const { comments, code } = countFile(path.join(root, "c.js"), { line: "//", block: ["/*", "*/"] });
    assert.strictEqual(code, 2, "a and b");
    assert.strictEqual(comments, 1, "the continuation line");
  });

  test("hash languages count # lines", () => {
    write("d.sh", ["# header", "echo hi", "# footer"].join("\n"));
    const { comments, code } = countFile(path.join(root, "d.sh"), { line: "#", block: null });
    assert.strictEqual(comments, 2);
    assert.strictEqual(code, 1);
  });
});

describe("stripStrings", () => {
  test("strips quoted content including escaped quotes, keeps the rest", () => {
    assert.strictEqual(stripStrings('x = "a//b" + 1 // real'), "x =  + 1 // real");
    assert.strictEqual(stripStrings("y = 'it\\'s' // c"), "y =  // c");
  });
});

describe("the repo answer", () => {
  test("totals cover everything, the cap only trims rows, artifacts are skipped", () => {
    write("node_modules/dep/skipme.js", "// a thousand comments\n// more\n");
    write("build/out.js", "// artifact\n");
    write("electron/ui/vendor/sv-components/chunk-X.js", "// minified bundle banner\n// more banner\nx();\n");
    write("src/dense.js", "// one\n// two\n// three\ncode();\n");
    write("src/sparse.js", "code();\ncode();\ncode();\n");
    const out = commentStats({ projectCode: "p", top: 1 }, { rootOf: () => root });
    assert.ok(!out.error, JSON.stringify(out));
    assert.ok(out.files.every((f) => !f.path.includes("node_modules") && !f.path.startsWith("build/") && !f.path.includes("vendor")));
    assert.strictEqual(out.showing, 1, "capped to top 1");
    assert.ok(out.fileCount > 1, "but the count names everything");
    assert.strictEqual(out.files[0].path, "src/dense.js", "densest first");
    const dense = out.files[0];
    assert.strictEqual(dense.comments, 3);
    assert.strictEqual(dense.code, 1);
    assert.ok(Math.abs(dense.density - 0.75) < 0.001);
    // totals include the sparse file the cap hid
    assert.ok(out.totals.code >= 4);
  });

  test("path narrows the subtree; an unknown root or path answers in words", () => {
    const narrowed = commentStats({ projectCode: "p", path: "src" }, { rootOf: () => root });
    assert.ok(narrowed.files.every((f) => f.path.startsWith("src/")));
    assert.match(String(commentStats({ projectCode: "nope" }, { rootOf: () => null }).error), /no known root/);
    assert.match(String(commentStats({ projectCode: "p", path: "missing" }, { rootOf: () => root }).error), /does not exist/);
  });
});
