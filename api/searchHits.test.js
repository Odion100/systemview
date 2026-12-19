const test = require("node:test");
const assert = require("node:assert");
const { groupByFile } = require("./searchHits");

// WHAT THE TREE'S SEARCH BOX ASKS: which FILES have this text, and how much of it is in each.
// `git grep` answers per line, so the only thing that can be wrong here is the fold — and the
// fold is where "47 matches" either becomes a useful row or becomes 47 identical rows.

test("one row per file, counting the lines that matched", () => {
  const g = groupByFile([
    { path: "a.js", line: 1, text: "one" },
    { path: "b.js", line: 4, text: "two" },
    { path: "a.js", line: 9, text: "three" },
  ]);
  assert.equal(g.files.length, 2);
  assert.deepEqual(g.files.map((f) => [f.path, f.matches]), [["a.js", 2], ["b.js", 1]]);
  assert.equal(g.total, 2);
});

test("the first hit rides along, so a row can say WHERE without a second call", () => {
  const g = groupByFile([
    { path: "a.js", line: 12, text: "the first one" },
    { path: "a.js", line: 30, text: "a later one" },
  ]);
  assert.equal(g.files[0].line, 12);
  assert.equal(g.files[0].text, "the first one");
});

// MOST-MATCHING FIRST is the useful order for "where does this live"; the path tiebreak is what
// makes the list STABLE, so the same search twice cannot reshuffle rows that tie under the cursor.
test("ordered by count, then by path — and ties do not reshuffle", () => {
  const rows = [
    { path: "z.js", line: 1, text: "" },
    { path: "m.js", line: 1, text: "" },
    { path: "busy.js", line: 1, text: "" },
    { path: "busy.js", line: 2, text: "" },
  ];
  const once = groupByFile(rows).files.map((f) => f.path);
  const twice = groupByFile([...rows].reverse()).files.map((f) => f.path);
  assert.deepEqual(once, ["busy.js", "m.js", "z.js"]);
  assert.deepEqual(twice, once);
});

// THE CAP COUNTS FILES, NOT LINES — the whole reason this fold exists on the hub rather than in
// the window, where a line cap would have silently dropped whole files off the end of the list.
test("the cap is a file cap, and it says when it bit", () => {
  const rows = ["a", "b", "c", "d"].map((p) => ({ path: `${p}.js`, line: 1, text: "" }));
  const g = groupByFile(rows, 2);
  assert.equal(g.files.length, 2);
  assert.equal(g.truncated, true);
  assert.equal(g.total, 4, "total is the real number, not the capped one");
  assert.equal(groupByFile(rows, 10).truncated, false);
});

test("nothing in, nothing out — an empty search is an answer, not an error", () => {
  const g = groupByFile([], 10);
  assert.deepEqual(g.files, []);
  assert.equal(g.truncated, false);
  assert.equal(groupByFile(undefined).files.length, 0);
});
