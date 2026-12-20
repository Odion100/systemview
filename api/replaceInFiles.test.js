const test = require("node:test");
const assert = require("node:assert");
const { replaceInFiles, planFile, escapeLiteral } = require("./replaceInFiles");

// THE PREVIEW AND THE WRITE MUST AGREE, which is why matching is a pure function: everything a
// suite can hold is held here, and the only untested thing left is the file I/O itself.

test("a literal query is literal — the bug the search already had, in the other half", () => {
  // `textHits[` is an unbalanced bracket. As a regex it throws; as a literal it is just text.
  assert.deepEqual(planFile("a textHits[0] b", "textHits[", "HITS["), { count: 1, out: "a HITS[0] b" });
  assert.equal(planFile("a.b axb", "a.b", "Z").count, 1, "the dot matches a dot, not any character");
  assert.equal(planFile("a.b axb", "a.b", "Z").out, "Z axb");
});

test("case-insensitive by default, because the search is", () => {
  assert.equal(planFile("useState USESTATE UseState", "usestate", "x").count, 3);
  assert.equal(planFile("useState USESTATE", "usestate", "x", { matchCase: true }).count, 0);
});

test("whole word stops at a word boundary", () => {
  assert.equal(planFile("set setFilter resetter", "set", "GET", { wholeWord: true }).count, 1);
  assert.equal(planFile("set setFilter", "set", "GET", { wholeWord: true }).out, "GET setFilter");
});

// `\b` IS DEFINED AGAINST WORD CHARACTERS, so wrapping punctuation in it can never match. The flag
// is dropped on the edge that cannot carry it rather than silently matching nothing.
test("whole word does not silently kill a query that ends in punctuation", () => {
  assert.equal(planFile("call foo( here", "foo(", "bar(", { wholeWord: true }).count, 1);
  assert.equal(planFile("[x] [y]", "[x]", "[z]", { wholeWord: true }).count, 1);
});

test("regex mode carries backreferences; literal mode does not pretend to", () => {
  assert.equal(planFile("ab12", "([a-z])(\\d)", "$2$1", { regex: true }).out, "a1b2");
  // In literal mode a `$` in the replacement is a `$`, not a group reference.
  assert.equal(planFile("price", "price", "$1").out, "$1");
});

test("a pattern that does not compile is an answer, not a throw", () => {
  const r = planFile("x", "([unclosed", "y", { regex: true });
  assert.equal(r.count, 0);
  assert.equal(r.out, "x");
  assert.ok(r.error, "it says why");
});

test("escapeLiteral covers every metacharacter that would change the meaning", () => {
  const meta = ".*+?^${}()|[]\\";
  for (const c of meta) assert.equal(planFile(`a${c}b`, `a${c}b`, "Z").out, "Z", `failed on ${c}`);
  assert.ok(escapeLiteral("a.b").includes("\\."));
});

// ── the run across files ──────────────────────────────────────────────────────────────────────
const fakeFs = (seed) => {
  const disk = { ...seed };
  return {
    disk,
    readFile: async (_p, { path }) =>
      disk[path] == null ? { ok: false, error: "no such file" } : { ok: true, content: disk[path] },
    writeFile: async (_p, { path, content }) => {
      disk[path] = content;
      return { ok: true, path };
    },
  };
};

test("a preview writes NOTHING — apply defaults to false", async () => {
  const fs = fakeFs({ "a.js": "needle needle", "b.js": "needle" });
  const r = await replaceInFiles(fs, "svt", { paths: ["a.js", "b.js"], query: "needle", replacement: "pin" });
  assert.equal(r.ok, true);
  assert.equal(r.applied, false);
  assert.equal(r.total, 3);
  assert.deepEqual(fs.disk, { "a.js": "needle needle", "b.js": "needle" }, "the disk is untouched");
  assert.deepEqual(r.files.map((f) => [f.path, f.count]), [["a.js", 2], ["b.js", 1]]);
});

test("applying writes exactly the files that matched, and says so", async () => {
  const fs = fakeFs({ "a.js": "needle", "b.js": "nothing here" });
  const r = await replaceInFiles(fs, "svt", { paths: ["a.js", "b.js"], query: "needle", replacement: "pin", apply: true });
  assert.equal(fs.disk["a.js"], "pin");
  assert.equal(fs.disk["b.js"], "nothing here", "a file with no match is never rewritten");
  assert.deepEqual(r.files.map((f) => f.path), ["a.js"], "and it is not even reported");
  assert.equal(r.files[0].written, true);
});

test("an unreadable file is reported rather than dropped", async () => {
  const fs = fakeFs({ "a.js": "needle" });
  const r = await replaceInFiles(fs, "svt", { paths: ["a.js", "gone.js"], query: "needle", replacement: "pin", apply: true });
  const bad = r.files.find((f) => f.path === "gone.js");
  assert.ok(bad && bad.error, "it says the file could not be read");
  assert.equal(fs.disk["a.js"], "pin", "the readable one still went through");
});

test("an empty query refuses instead of replacing everything", async () => {
  const fs = fakeFs({ "a.js": "x" });
  const r = await replaceInFiles(fs, "svt", { paths: ["a.js"], query: "   ", replacement: "y", apply: true });
  assert.equal(r.ok, false);
  assert.equal(fs.disk["a.js"], "x");
});

test("a pattern that does not compile refuses BEFORE it opens a file", async () => {
  const fs = fakeFs({ "a.js": "x" });
  const r = await replaceInFiles(fs, "svt", { paths: ["a.js"], query: "([", replacement: "y", regex: true, apply: true });
  assert.equal(r.ok, false);
  assert.match(r.error, /does not compile/);
  assert.equal(fs.disk["a.js"], "x");
});

test("the file ceiling is said out loud rather than truncating in silence", async () => {
  const seed = {};
  for (let i = 0; i < 12; i += 1) seed[`f${i}.js`] = "needle";
  const fs = fakeFs(seed);
  const r = await replaceInFiles(fs, "svt", { paths: Object.keys(seed), query: "needle", replacement: "p", maxFiles: 5 });
  assert.equal(r.files.length, 5);
  assert.equal(r.capped, 7);
});

test("the same path twice is one file, not two passes over it", async () => {
  const fs = fakeFs({ "a.js": "needle" });
  const r = await replaceInFiles(fs, "svt", { paths: ["a.js", "a.js"], query: "needle", replacement: "pin", apply: true });
  assert.equal(r.files.length, 1);
  assert.equal(fs.disk["a.js"], "pin");
});
