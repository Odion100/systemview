const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { gitGrepLines } = require("./grepStream");

// THE BUG THIS PINS, and it is the kind that is worse than a crash: `git grep` was run through
// `execFile`, which BUFFERS the whole answer. One matching line in this repo is a minified bundle
// of megabytes, so searching a common word blew the buffer, the runner answered `{out:""}`, and
// the search told him "nothing contains that text" about a repo containing 84 of them.
//
// A REAL REPO WITH THE PATHOLOGICAL LINE IN IT, built here rather than mocked: the whole defect
// lived in what a child process does with a very long line, which no fake of `spawn` reproduces.

const repoWith = (files) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sv-grep-"));
  for (const [name, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), body);
  }
  execFileSync("git", ["init", "-q"], { cwd: dir });
  return dir;
};

test("a megabyte-long matching line does not swallow the search", async () => {
  const dir = repoWith({
    "small.js": "the needle is here\nand here too\n",
    // ONE LINE, ~25MB, matching — this is what `build/static/js/main.*.js` is, and the size is
    // chosen to be over the 20MB `maxBuffer` the old `execFile` runner used. Smaller than that and
    // this test passes against the very code it exists to condemn.
    "bundle.js": `var x="${"needle ".repeat(3600000)}";\n`,
  });
  const res = await gitGrepLines(dir, "needle", {});
  assert.equal(res.error, "", "it must not fail");
  const paths = new Set(res.lines.map((l) => l.split(":")[0]));
  assert.ok(paths.has("small.js"), "the small file's matches survive the big one");
  assert.ok(res.lines.every((l) => l.length <= 400), "every line is cut to something a row can show");
  fs.rmSync(dir, { recursive: true, force: true });
});

test("no matches is an answer, not an error", async () => {
  const dir = repoWith({ "a.js": "nothing of interest\n" });
  const res = await gitGrepLines(dir, "needle", {});
  assert.equal(res.error, "");
  assert.deepEqual(res.lines, []);
  fs.rmSync(dir, { recursive: true, force: true });
});

// THE CEILING IS A FACT THE CALLER HAS TO BE ABLE TO SAY, because a capped count that does not
// announce itself is a smaller number than the truth presented as the truth.
test("the line ceiling says when it bit", async () => {
  const dir = repoWith({ "many.js": "needle\n".repeat(50) });
  const res = await gitGrepLines(dir, "needle", { maxLines: 10 });
  assert.equal(res.truncated, true);
  assert.ok(res.lines.length <= 11, `kept ${res.lines.length}`);
  assert.equal(res.error, "");
  fs.rmSync(dir, { recursive: true, force: true });
});

test("a real failure comes back AS a failure, never as an empty answer", async () => {
  const res = await gitGrepLines(path.join(os.tmpdir(), "sv-no-such-dir-" + Date.now()), "x", {});
  assert.notEqual(res.error, "", "a missing folder must not read as 'nothing found'");
});
