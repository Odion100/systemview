const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { resolveCorpusAddress } = require("./corpusAddress");

// RFC-085 slice 4 — the docs= resolver: literal headings, fence-aware, three distinct refusals.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "corpus-address-"));
const root = path.join(tmp, "docs");
fs.mkdirSync(root);
fs.writeFileSync(
  path.join(root, "README.md"),
  ["# Top", "", "```", "## Not A Heading", "```", "", "## Quick Start", "body", "## Quick Start ##-ish sibling", ""].join("\n")
);
const corporaFile = path.join(tmp, "corpora.json");
fs.writeFileSync(corporaFile, JSON.stringify([{ name: "demo", root, glob: "**/*.md" }]));
const opts = { corporaFile };

test("a literal heading resolves to its file and 1-based line", () => {
  const r = resolveCorpusAddress("corpus:demo:README.md#Quick Start", opts);
  assert.equal(r.ok, true);
  assert.equal(r.path, path.join(root, "README.md"));
  assert.equal(r.line, 7);
});

test("a slug never resolves — the address takes literal text", () => {
  const r = resolveCorpusAddress("corpus:demo:README.md#quick-start", opts);
  assert.equal(r.ok, false);
  assert.match(r.refusal, /LITERAL heading text/);
});

test("a heading-looking line inside a fence is text, not a target", () => {
  const r = resolveCorpusAddress("corpus:demo:README.md#Not A Heading", opts);
  assert.equal(r.ok, false);
});

test("a missing extension is its own refusal, naming the rule", () => {
  const r = resolveCorpusAddress("corpus:demo:README#Quick Start", opts);
  assert.equal(r.ok, false);
  assert.match(r.refusal, /extension/);
});

test("a missing corpus and a malformed address refuse differently", () => {
  assert.match(resolveCorpusAddress("corpus:nope:x.md#H", opts).refusal, /no corpus named/);
  assert.match(resolveCorpusAddress("RFC-085", opts).refusal, /not a corpus address/);
});

test("no heading part opens the file at the top", () => {
  const r = resolveCorpusAddress("corpus:demo:README.md", opts);
  assert.equal(r.ok, true);
  assert.equal(r.line, null);
});

test("a source escaping the root is refused", () => {
  const r = resolveCorpusAddress("corpus:demo:../../etc/passwd#x", opts);
  assert.equal(r.ok, false);
});
