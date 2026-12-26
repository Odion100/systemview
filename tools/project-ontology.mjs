#!/usr/bin/env node
// THE ONTOLOGY PROJECTOR — RFC-086. Derived concepts that cannot drift: this script reads what the
// code already knows and emits docs/ontology/derived-blocks.md, one <concept id="block-<name>"> per
// registered block. Hand-written by nobody; regenerated here, policed by the regeneration check
// beside the parity test (src/shared/projectOntology.test.js).
//
// THE TWO SOURCES, and why these two:
//   - src/atoms/Markdown/registry.js — the registered names and their doc comments. Read off the
//     SOURCE, never imported: the registry drags the whole react-markdown render tree with it (the
//     parity test's own reason, src/shared/tagGrammar.test.js). The contiguous `//` lines directly
//     above an entry are its doc comment and become the concept's body; a comment-less entry gets
//     the minimal body and the projection says so.
//   - ~/autobot/electron/markdown/tagGrammar.cjs — the host's half of the vocabulary: NAMES (the
//     duplicated list the parity test polices), INLINE_NAMES (the four whose own component is the
//     chip), FLOOR (per-kind fence widths). Plain CJS, so it is require()d and read as code.
//
// FAILURES ARE LOUD — the RFC's second claim. A missing, renamed or unparseable source refuses
// naming the source and emits NOTHING: the whole document is built in memory before one byte is
// written, and the write is tmp+rename, so a reader never meets a projection of half a registry.
// The two sources DISAGREEING about the vocabulary is the same refusal — emitting either half
// would lie by omission, and the parity test owns saying which side moved.
//
// DETERMINISTIC ON PURPOSE. No timestamps, no environment, registry order preserved — the same
// sources always emit the same bytes, which is the property the regeneration check diffs on.
//
// Usage:  node tools/project-ontology.mjs            write docs/ontology/derived-blocks.md
//         node tools/project-ontology.mjs --stdout   print the projection, write nothing
//         node tools/project-ontology.mjs --check    diff against the committed file; exit 1 on drift

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const requireCjs = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Env overrides exist for the loud-failure pins only (the SV_STALENESS_FILE pattern) — the suite
// aims the projector at a missing or garbage world without touching the real sources.
export const SOURCES = () => ({
  registry: process.env.SV_PROJECT_REGISTRY || path.join(ROOT, "src/atoms/Markdown/registry.js"),
  grammar:
    process.env.SV_PROJECT_GRAMMAR || path.join(os.homedir(), "autobot/electron/markdown/tagGrammar.cjs"),
});
export const TARGET = path.join(ROOT, "docs/ontology/derived-blocks.md");

// The derived= value is the RFC's, verbatim — repo-relative names, not absolute paths, because the
// attribute tells a READER where the projection came from and a home directory is nobody's address.
const DERIVED = "src/atoms/Markdown/registry.js|electron/markdown/tagGrammar.cjs";

function refuse(source, why) {
  throw new Error(`projection refused — ${source}: ${why}. Nothing was emitted.`);
}

// The registry, read off its source. Entry shape pinned by the parity test's own regex; fewer than
// 30 matches means the shape moved and this reader stopped seeing it — which must refuse loudly,
// never emit a near-empty projection that reads as "the vocabulary shrank".
export function readRegistry(file) {
  let src;
  try {
    src = fs.readFileSync(file, "utf8");
  } catch (e) {
    refuse(file, e.code === "ENOENT" ? "missing" : e.message);
  }
  const lines = src.split("\n");
  const ENTRY = /^  ([a-z][a-z0-9]*): \{/;
  const COMMENT = /^  \/\/ ?(.*)$/;
  const entries = [];
  for (let n = 0; n < lines.length; n += 1) {
    const m = ENTRY.exec(lines[n]);
    if (!m) continue;
    const doc = [];
    for (let k = n - 1; k >= 0; k -= 1) {
      const c = COMMENT.exec(lines[k]);
      if (!c) break;
      doc.unshift(c[1]);
    }
    entries.push({ name: m[1], comment: doc.join("\n").trim() });
  }
  if (entries.length < 30)
    refuse(file, `only ${entries.length} entries matched — the registry's shape moved and this reader stopped seeing it`);
  return entries;
}

// The grammar, read as code. require() throwing IS the unparseable case; missing exports are the
// renamed-export case — both refuse by name rather than projecting a vocabulary with no second source.
export function readGrammar(file) {
  if (!fs.existsSync(file)) refuse(file, "missing");
  let g;
  try {
    g = requireCjs(file);
  } catch (e) {
    refuse(file, `unparseable (${e.message})`);
  }
  const { NAMES, INLINE_NAMES, FLOOR } = g || {};
  if (!Array.isArray(NAMES) || NAMES.length === 0) refuse(file, "exports no NAMES list");
  if (!(INLINE_NAMES instanceof Set)) refuse(file, "exports no INLINE_NAMES set");
  return { NAMES, INLINE_NAMES, FLOOR: FLOOR || {} };
}

const MINIMAL_BODY =
  "Registered in the window's block registry with no doc comment of its own — this minimal body is " +
  "the projection saying so, not a description. The component is the authority on what it draws.";

// One projected concept. The body is the registry's own words; the grammar's facts append as their
// own short paragraphs so a reader can tell which source said what.
function conceptOf({ name, comment }, grammar) {
  const parts = [comment || MINIMAL_BODY];
  if (grammar.INLINE_NAMES.has(name))
    parts.push(
      `One of the ${grammar.INLINE_NAMES.size} names with a true one-colon INLINE form (\`:${name}[…]\`) — ` +
        "its own component IS the chip, where every other registered name mid-sentence gets the generic one."
    );
  if (grammar.FLOOR[name])
    parts.push(
      `Fence floor ${grammar.FLOOR[name]} — the colon form of this container never narrows below it, ` +
        "so what is written into it later still fits inside."
    );
  return [
    `<concept id="block-${name}" label="${name}">`,
    parts.join("\n\n"),
    "",
    `<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />`,
    `</concept>`,
  ].join("\n");
}

// The whole document, in memory, deterministic. Parity between the two sources is checked HERE as
// well as in the suite: a projector that picks a side when its sources disagree emits a half-truth.
export function project({ registry, grammar }) {
  const regNames = registry.map((e) => e.name);
  const a = [...new Set(regNames)].sort();
  const b = [...new Set(grammar.NAMES)].sort();
  if (a.join("|") !== b.join("|")) {
    const onlyReg = a.filter((x) => !b.includes(x));
    const onlyGram = b.filter((x) => !a.includes(x));
    refuse(
      "registry.js|tagGrammar.cjs",
      `the two sources disagree about the vocabulary (registry only: ${onlyReg.join(", ") || "none"}; ` +
        `grammar only: ${onlyGram.join(", ") || "none"}) — a projection of either side would lie by omission`
    );
  }
  const head = [
    "# Interactive markdown — the block vocabulary, projected",
    "",
    "This file is PROJECTED — hand-written by nobody. `tools/project-ontology.mjs` reads the two",
    "sources named on the ontology's `derived=` and emits this file whole; a hand edit here is drift,",
    "and the regeneration check (`src/shared/projectOntology.test.js`) fails naming this file until",
    "somebody re-runs the projector. Regenerate: `node tools/project-ontology.mjs`.",
    "",
    `<ontology scope="system" label="Interactive markdown" derived="${DERIVED}">`,
    "",
    "One concept per registered block — the names off the window registry, the inline set and the",
    "fence floors off the host grammar, the two sources parity-checked before a byte is emitted. The",
    "bodies are the registry's own doc comments, which is why some are essays and some are minimal:",
    "the projection carries what the code says and invents nothing.",
    "",
    "",
  ];
  const body = registry.map((e) => conceptOf(e, grammar)).join("\n\n");
  return `${head.join("\n")}${body}\n\n</ontology>\n`;
}

export function buildProjection() {
  const src = SOURCES();
  return project({ registry: readRegistry(src.registry), grammar: readGrammar(src.grammar) });
}

// tmp+rename so a crash mid-write can never leave half a projection where the whole one was.
function writeAtomic(file, text) {
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const text = buildProjection();
  if (process.argv.includes("--stdout")) {
    process.stdout.write(text);
  } else if (process.argv.includes("--check")) {
    const committed = fs.existsSync(TARGET) ? fs.readFileSync(TARGET, "utf8") : null;
    if (committed === text) {
      console.log(`clean — ${path.relative(ROOT, TARGET)} matches regeneration`);
    } else {
      console.error(
        committed == null
          ? `DRIFT — ${path.relative(ROOT, TARGET)} does not exist; run: node tools/project-ontology.mjs`
          : `DRIFT — ${path.relative(ROOT, TARGET)} disagrees with regeneration; run: node tools/project-ontology.mjs`
      );
      process.exit(1);
    }
  } else {
    writeAtomic(TARGET, text);
    console.log(`projected ${path.relative(ROOT, TARGET)}`);
  }
}
