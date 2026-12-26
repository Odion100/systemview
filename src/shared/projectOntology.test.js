// THE REGENERATION CHECK — RFC-086. The projections under docs/ontology/ (derived-blocks.md,
// derived-documents.md, derived-capabilities.md) are DERIVED: hand-written by nobody, regenerated
// by tools/project-ontology.mjs from the window registry, the host grammar, the host's registration
// table and the shell's grant table. This suite is the drift detector, the same shape as the
// tagGrammar parity test beside it: it re-runs the projector in memory (a child node process,
// --stdout, nothing written) and diffs every committed artifact. A hand edit to a projected file
// fails it; a source change nobody re-ran the projector after fails it; both read as one diff, and
// the failure names the file and the remedy because the agent who meets it red did not necessarily
// know the file was derived.
//
// The loud-failure pins aim the projector at broken worlds through the SV_PROJECT_* env overrides
// (the SV_STALENESS_FILE pattern) — the real sources are never touched, and each refusal is pinned
// to NAME its source, because "projection refused" with no address is a refusal nobody can act on.

import fs from "fs";
import os from "os";
import path from "path";
import { execFileSync } from "child_process";

const ROOT = path.join(__dirname, "../..");
const PROJECTOR = path.join(ROOT, "tools/project-ontology.mjs");
const TARGETS = {
  blocks: "docs/ontology/derived-blocks.md",
  documents: "docs/ontology/derived-documents.md",
  capabilities: "docs/ontology/derived-capabilities.md",
};

// Run the projector as the tool it is; returns { out, err, code } rather than throwing, because
// half of this suite is about the refusals.
const run = (args = [], env = {}) => {
  try {
    const out = execFileSync("node", [PROJECTOR, ...args], {
      env: { ...process.env, ...env },
      encoding: "utf8",
    });
    return { out, err: "", code: 0 };
  } catch (e) {
    return { out: String(e.stdout || ""), err: String(e.stderr || ""), code: e.status == null ? -1 : e.status };
  }
};

describe("every committed projection matches regeneration — drift fails naming the file", () => {
  it.each(Object.entries(TARGETS))("%s regenerates byte-identical to its committed file", (key, rel) => {
    const { out, err, code } = run(["--stdout", key]);
    expect(err).toBe("");
    expect(code).toBe(0);
    const committed = fs.readFileSync(path.join(ROOT, rel), "utf8");
    // The equality is asserted through a message that carries the file and the remedy, because the
    // reader who meets this red is mid-way through an unrelated change and must not have to open
    // this suite to learn what a "derived" file is.
    const verdict =
      committed === out
        ? "clean"
        : `DRIFT — ${rel} disagrees with regenerating it from its sources; a hand edit there, or a source change without re-running the projector. Remedy: node tools/project-ontology.mjs`;
    expect(verdict).toBe("clean");
  });

  it("the diff bites both directions — a mutated artifact would not read clean", () => {
    // The fixture-that-cannot-fail trap: a diff that compares a thing to itself is green forever.
    // Prove the comparison is over real content by showing one changed byte breaks it.
    const { out } = run(["--stdout", "blocks"]);
    const committed = fs.readFileSync(path.join(ROOT, TARGETS.blocks), "utf8");
    expect(committed).toBe(out);
    expect(committed.replace("block-ns", "block-NS")).not.toBe(out);
  });

  it("the projection is deterministic — two regenerations emit the same bytes", () => {
    expect(run(["--stdout"]).out).toBe(run(["--stdout"]).out);
  });
});

describe("a dead source refuses, naming the source, and emits nothing partial", () => {
  let dir;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "sv-projector-"));
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  // One refusal shape for every source: missing refuses with the path, and the whole RUN refuses —
  // a dead capabilities table also stops the blocks projection, because a run that emits two files
  // and skips a third is a projection lying by omission about its own coverage.
  it.each([
    ["SV_PROJECT_REGISTRY", "no-such-registry.js"],
    ["SV_PROJECT_GRAMMAR", "no-such-grammar.cjs"],
    ["SV_PROJECT_BLOCKS", "no-such-blocks.cjs"],
    ["SV_PROJECT_CAPS", "no-such-capabilities.cjs"],
  ])("a MISSING source (%s) refuses the whole run with the path", (envKey, fileName) => {
    const gone = path.join(dir, fileName);
    const { out, err, code } = run(["--stdout"], { [envKey]: gone });
    expect(code).not.toBe(0);
    expect(err).toContain("projection refused");
    expect(err).toContain(gone);
    expect(out).toBe(""); // nothing partial — not even the projections whose sources were fine
  });

  it("an UNPARSEABLE grammar refuses rather than projecting a vocabulary with no second source", () => {
    const junk = path.join(dir, "junk.cjs");
    fs.writeFileSync(junk, "this is not javascript {{{");
    const { out, err, code } = run(["--stdout"], { SV_PROJECT_GRAMMAR: junk });
    expect(code).not.toBe(0);
    expect(out).toBe(""); // nothing partial — the stdout half of "emits nothing" asserted, not assumed
    expect(err).toContain("projection refused");
    expect(err).toContain("unparseable");
  });

  it.each([
    ["SV_PROJECT_GRAMMAR", "module.exports = { BLOCK_NAMES: ['claim'] };", "NAMES"],
    ["SV_PROJECT_BLOCKS", "module.exports = { LEAVES: {} };", "REGISTRATION"],
    ["SV_PROJECT_CAPS", "module.exports = { TABLE: {} };", "GRANTS"],
  ])("a source whose exports were RENAMED (%s) is a dead source, not an empty vocabulary", (envKey, js, word) => {
    const renamed = path.join(dir, "renamed.cjs");
    fs.writeFileSync(renamed, js);
    const { out, err, code } = run(["--stdout"], { [envKey]: renamed });
    expect(code).not.toBe(0);
    expect(out).toBe("");
    expect(err).toContain("projection refused");
    expect(err).toContain(word);
  });

  it("a registry whose SHAPE moved refuses loudly instead of projecting a shrunken vocabulary", () => {
    const tiny = path.join(dir, "tiny-registry.js");
    fs.writeFileSync(tiny, "export const BLOCKS = {\n  ns: { Component: 1 },\n  ui: { Component: 1 },\n};\n");
    const { out, err, code } = run(["--stdout"], { SV_PROJECT_REGISTRY: tiny });
    expect(code).not.toBe(0);
    expect(out).toBe("");
    expect(err).toContain("projection refused");
    expect(err).toContain("shape moved");
  });

  it("the WRITE mode with a dead source touches no file — the committed projections are byte-identical before and after", () => {
    // Every other pin runs --stdout; the mode a reader actually meets WRITES into docs/ontology/.
    // Build-before-write plus tmp+rename is the mechanism; this asserts the consequence directly.
    const before = Object.values(TARGETS).map((rel) => fs.readFileSync(path.join(ROOT, rel), "utf8"));
    const gone = path.join(dir, "no-such-grammar.cjs");
    const { out, err, code } = run([], { SV_PROJECT_GRAMMAR: gone });
    expect(code).not.toBe(0);
    expect(out).toBe("");
    expect(err).toContain("projection refused");
    const after = Object.values(TARGETS).map((rel) => fs.readFileSync(path.join(ROOT, rel), "utf8"));
    expect(after).toEqual(before);
  });

  it("the two block sources DISAGREEING refuses naming the odd names out — either side alone would lie by omission", () => {
    // The real registry against a grammar missing one name: the fixture reads the true names off
    // the registry SOURCE with the parity test's own regex, so this pin tracks the vocabulary.
    const src = fs.readFileSync(path.join(ROOT, "src/atoms/Markdown/registry.js"), "utf8");
    const names = [...new Set([...src.matchAll(/^ {2}([a-z][a-z0-9]*): \{/gm)].map((m) => m[1]))];
    expect(names.length).toBeGreaterThan(30);
    const short = names.filter((n) => n !== "claim");
    const fixture = path.join(dir, "short-grammar.cjs");
    fs.writeFileSync(
      fixture,
      `module.exports = { NAMES: ${JSON.stringify(short)}, INLINE_NAMES: new Set(["report","file","ns","ui"]), FLOOR: { thread: 4 } };`
    );
    const { out, err, code } = run(["--stdout"], { SV_PROJECT_GRAMMAR: fixture });
    expect(code).not.toBe(0);
    expect(out).toBe("");
    expect(err).toContain("projection refused");
    expect(err).toContain("disagree");
    expect(err).toContain("claim");
  });
});
