#!/usr/bin/env node
// THE ONTOLOGY PROJECTOR — RFC-086. Derived concepts that cannot drift: this script reads what the
// code already knows and emits the derived ontologies under docs/ontology/, hand-written by nobody,
// policed by the regeneration check beside the parity test (src/shared/projectOntology.test.js).
//
// THREE PROJECTIONS, one mechanism (RFC-086 slices 1 and 3):
//   derived-blocks.md        — one <concept id="block-<name>"> per registered markdown block.
//     Sources: src/atoms/Markdown/registry.js (names + doc comments, read off the SOURCE — importing
//     it drags the whole react-markdown render tree in; the parity test's own reason) and autobot's
//     electron/markdown/tagGrammar.cjs (NAMES — parity-checked against the registry before a byte is
//     emitted — INLINE_NAMES, FLOOR; plain CJS, require()d and read as code).
//   derived-documents.md     — one <concept id="leaf-<kind>"> per registration leaf.
//     Source: electron/markdown/blocks.cjs (REGISTRATION — the identity attribute, the relation,
//     the carried scalars — and FIRING, the per-kind firing answer).
//   derived-capabilities.md  — one <concept id="capability-<name>"> per app capability.
//     Source: electron/apps/capabilities.cjs (GRANTS — what each capability maps to, namespace by
//     namespace). These carry no is-a edge: no authored `capability` concept exists on the ladder,
//     and a projection AUTHORS NOTHING (the RFC's bound), so the absence is stated rather than filled.
//
// FAILURES ARE LOUD — the RFC's second claim. A missing, renamed or unparseable source refuses
// naming the source and emits NOTHING: every document is built whole in memory before one byte is
// written, and each write is tmp+rename, so a reader never meets a projection of half a registry.
// One dead source refuses the whole run — the sources live side by side on this machine, and a run
// that emits two files and skips a third is a projection lying by omission about its own coverage.
// The two block sources DISAGREEING about the vocabulary is the same refusal.
//
// DETERMINISTIC ON PURPOSE. No timestamps, no environment, source order preserved — the same
// sources always emit the same bytes, which is the property the regeneration check diffs on.
//
// Usage:  node tools/project-ontology.mjs            write all derived files
//         node tools/project-ontology.mjs --stdout   print the projections, write nothing
//         node tools/project-ontology.mjs --check    diff committed files; exit 1 naming any drift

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
  blocks: process.env.SV_PROJECT_BLOCKS || path.join(os.homedir(), "autobot/electron/markdown/blocks.cjs"),
  capabilities:
    process.env.SV_PROJECT_CAPS || path.join(os.homedir(), "autobot/electron/apps/capabilities.cjs"),
});

export const TARGETS = {
  blocks: path.join(ROOT, "docs/ontology/derived-blocks.md"),
  documents: path.join(ROOT, "docs/ontology/derived-documents.md"),
  capabilities: path.join(ROOT, "docs/ontology/derived-capabilities.md"),
};

function refuse(source, why) {
  throw new Error(`projection refused — ${source}: ${why}. Nothing was emitted.`);
}

// ─── readers — one per source, each refusing by name ─────────────────────────────────────────────

// The window registry, read off its source. Entry shape pinned by the parity test's own regex;
// fewer than 30 matches means the shape moved and this reader stopped seeing it — which must refuse
// loudly, never emit a near-empty projection that reads as "the vocabulary shrank".
export function readRegistry(file) {
  let src;
  try {
    src = fs.readFileSync(file, "utf8");
  } catch (e) {
    refuse(file, e.code === "ENOENT" ? "missing" : e.message);
  }
  const lines = src.split("\n");
  const ENTRY = /^ {2}([a-z][a-z0-9]*): \{/;
  const COMMENT = /^ {2}\/\/ ?(.*)$/;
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

// A CJS source read as code. require() throwing IS the unparseable case; missing exports are the
// renamed-export case — both refuse by name rather than projecting a vocabulary with no source.
function requireSource(file, what) {
  if (!fs.existsSync(file)) refuse(file, "missing");
  try {
    return requireCjs(file);
  } catch (e) {
    refuse(file, `unparseable (${e.message})`);
  }
}

export function readGrammar(file) {
  const g = requireSource(file) || {};
  const { NAMES, INLINE_NAMES, FLOOR } = g;
  if (!Array.isArray(NAMES) || NAMES.length === 0) refuse(file, "exports no NAMES list");
  if (!(INLINE_NAMES instanceof Set)) refuse(file, "exports no INLINE_NAMES set");
  return { NAMES, INLINE_NAMES, FLOOR: FLOOR || {} };
}

export function readDocKinds(file) {
  const g = requireSource(file) || {};
  const { REGISTRATION, FIRING } = g;
  if (!REGISTRATION || typeof REGISTRATION !== "object" || !Object.keys(REGISTRATION).length)
    refuse(file, "exports no REGISTRATION table");
  for (const [name, def] of Object.entries(REGISTRATION)) {
    if (!def || !def.kind || !def.id) refuse(file, `REGISTRATION.${name} carries no kind/id — the table's shape moved`);
  }
  return { REGISTRATION, FIRING: FIRING || {} };
}

export function readCapabilities(file) {
  const g = requireSource(file) || {};
  const { GRANTS } = g;
  if (!GRANTS || typeof GRANTS !== "object" || !Object.keys(GRANTS).length)
    refuse(file, "exports no GRANTS table");
  return { GRANTS };
}

// ─── the blocks projection ───────────────────────────────────────────────────────────────────────

// Each stub body NAMES ITS OWN BLOCK — measured 2026-12-26: 31 byte-identical stubs read as 465
// duplicate-suspect pairs at 1.000 in the findings pass, drowning the real findings. A body that
// says which absence it reports is unique by construction and still honest about being an absence.
const minimalBody = (name) =>
  `The \`${name}\` block — registered in the window's block registry with no doc comment of its ` +
  "own; this minimal body is the projection saying so, not a description. The component is the " +
  "authority on what it draws.";

function blockConcept({ name, comment }, grammar, registration) {
  const parts = [comment || minimalBody(name)];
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
  const edges = [
    `<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />`,
  ];
  // THE NAME COLLISION SAID OUT LOUD, where the source knows it: `block-rfc` and `rfc` share a head
  // and genuinely differ — the authored concept is the DOCUMENT KIND, this is its rendered face.
  // REGISTRATION is the one source that states the connection mechanically, so only those four
  // blocks carry the edge; the other same-head pairs are the authored side's to declare.
  if (registration && registration[name])
    edges.push(
      `<relation verb="renders" to="concept:${registration[name].kind}" relationship="the block that draws (and registers) the document kind sharing its name — the authored concept is the kind's practice; this is its rendered face" />`
    );
  return [
    `<concept id="block-${name}" label="${name}">`,
    parts.join("\n\n"),
    "",
    ...edges,
    `</concept>`,
  ].join("\n");
}

export function projectBlocks({ registry, grammar, registration }) {
  const a = [...new Set(registry.map((e) => e.name))].sort();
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
    `<ontology scope="system" label="Interactive markdown" derived="src/atoms/Markdown/registry.js|electron/markdown/tagGrammar.cjs">`,
    "",
    "One concept per registered block — the names off the window registry, the inline set and the",
    "fence floors off the host grammar, the two sources parity-checked before a byte is emitted. The",
    "bodies are the registry's own doc comments, which is why some are essays and some are minimal:",
    "the projection carries what the code says and invents nothing.",
    "",
    "",
  ];
  return `${head.join("\n")}${registry.map((e) => blockConcept(e, grammar, registration)).join("\n\n")}\n\n</ontology>\n`;
}

// ─── the document-leaves projection ──────────────────────────────────────────────────────────────

function leafConcept(name, def, firing, siblings = []) {
  const parts = [
    `The \`${name}\` registration leaf — \`<${name} ${def.id}="…"/>\` on its own line, anywhere in a ` +
      `document, is what registers that document as kind \`${def.kind}\`. The identity attribute is ` +
      `\`${def.id}=\`; the folder the file sits in means nothing.`,
  ];
  if (def.relation)
    parts.push(
      `It may carry \`${def.relation}=\` — the one relation the registry row keeps: naming an ` +
        `objective address attaches this document to it as a plan.`
    );
  if (def.carry && def.carry.length)
    parts.push(
      `Carried verbatim onto the registry row: ${def.carry.map((c) => `\`${c}=\``).join(", ")}.`
    );
  if (firing && firing.answer)
    parts.push(
      `A firing leaf: when it carries \`${firing.answer}=\`, the document's audience is told.`
    );
  return [
    `<concept id="leaf-${name}" label="${name} leaf">`,
    parts.join("\n\n"),
    "",
    `<relation verb="is-a" to="concept:block-${name}" relationship="the leaf form of this block is the one that registers" />`,
    `<relation verb="registers" to="concept:${def.kind}" relationship="the authored concept carries the practice of this kind; this leaf carries the mechanics that make a file one" />`,
    // The SIBLING edge — measured 2026-12-31: the four leaves scored 0.88–0.91 against each other
    // as duplicate suspects, because the bodies really are one sentence with one word changed. The
    // closeness is the design (one registration mechanism, N kinds), so the projection declares it
    // from the same table it projects — pairwise once, in source order, and a future kind inherits
    // its declarations by arriving.
    ...siblings.map(
      ([sib, sdef]) =>
        `<relation verb="mirrors" to="concept:leaf-${sib}" relationship="sibling registration leaves — deliberately near-identical mechanics, one registration grammar per kind; the differing fact is what registering makes the file (\`${def.kind}\`, not \`${sdef.kind}\`)" />`
    ),
    `</concept>`,
  ].join("\n");
}

export function projectDocuments({ REGISTRATION, FIRING }) {
  const head = [
    "# Registered documents — the leaves the parser reads, projected",
    "",
    "This file is PROJECTED — hand-written by nobody; see `tools/project-ontology.mjs` and the",
    "regeneration check. The source is the host's own registration table: which block names register",
    "a document, under which identity attribute, carrying which relation and which scalars. What each",
    "KIND means is the authored concepts' business (`concept:rfc`, `concept:arc`, `concept:gap`,",
    "`concept:report`); this projection carries the mechanics the parser actually reads.",
    "",
    `<ontology scope="system" label="Registered-document leaves" derived="electron/markdown/blocks.cjs">`,
    "",
    "",
  ];
  const entries = Object.entries(REGISTRATION);
  const body = entries
    .map(([name, def], i) => leafConcept(name, def, FIRING[name], entries.slice(i + 1)))
    .join("\n\n");
  return `${head.join("\n")}${body}\n\n</ontology>\n`;
}

// ─── the capabilities projection ─────────────────────────────────────────────────────────────────

const capId = (name) => `capability-${name.replace(/[^a-z0-9-]/gi, "-")}`;

function capabilityConcept(name, spec) {
  const namespaces = Object.entries(spec);
  const grants = namespaces.length
    ? namespaces
        .map(([ns, members]) =>
          members === "*"
            ? `the whole \`${ns}\` namespace`
            : `\`${ns}\` (${members.join(", ")})`
        )
        .join("; ")
    : null;
  const body = grants
    ? `The \`${name}\` capability — asked for by exactly that word in an app's manifest; granted, it ` +
      `maps to ${grants}. A capability missing from the table is ABSENT, not denied — the gate hands ` +
      `over only what this row names.`
    : `The \`${name}\` capability — asked for by exactly that word in an app's manifest; maps no ` +
      `systemview namespace — what it hands over is delivered outside the namespace table, and the ` +
      `grant is still a grant.`;
  return [`<concept id="${capId(name)}" label="${name}">`, body, `</concept>`].join("\n");
}

export function projectCapabilities({ GRANTS }) {
  const head = [
    "# App capabilities — the grant table, projected",
    "",
    "This file is PROJECTED — hand-written by nobody; see `tools/project-ontology.mjs` and the",
    "regeneration check. The source is the shell's own grant table: every word an app's manifest may",
    "ask for, and the namespaces each one hands over. These concepts carry NO `is-a` edge on purpose:",
    "no authored `capability` concept exists on the ladder yet, and a projection authors nothing —",
    "the absence is stated here rather than quietly filled.",
    "",
    `<ontology scope="system" label="App capabilities" derived="electron/apps/capabilities.cjs">`,
    "",
    "",
  ];
  const body = Object.entries(GRANTS)
    .map(([name, spec]) => capabilityConcept(name, spec))
    .join("\n\n");
  return `${head.join("\n")}${body}\n\n</ontology>\n`;
}

// ─── the run ─────────────────────────────────────────────────────────────────────────────────────

// Every projection is BUILT before anything is WRITTEN — one dead source refuses the whole run.
export function buildProjections() {
  const src = SOURCES();
  const docKinds = readDocKinds(src.blocks);
  return {
    blocks: projectBlocks({
      registry: readRegistry(src.registry),
      grammar: readGrammar(src.grammar),
      registration: docKinds.REGISTRATION,
    }),
    documents: projectDocuments(docKinds),
    capabilities: projectCapabilities(readCapabilities(src.capabilities)),
  };
}

// tmp+rename so a crash mid-write can never leave half a projection where the whole one was.
function writeAtomic(file, text) {
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const texts = buildProjections();
  const stdoutAt = process.argv.indexOf("--stdout");
  if (stdoutAt > -1) {
    // `--stdout <target>` prints one projection; bare `--stdout` prints them all in TARGETS order.
    const key = process.argv[stdoutAt + 1];
    if (key && !TARGETS[key]) refuse(key, `not a projection target (${Object.keys(TARGETS).join(", ")})`);
    process.stdout.write(key ? texts[key] : Object.keys(TARGETS).map((k) => texts[k]).join(""));
  } else if (process.argv.includes("--check")) {
    let drifted = false;
    for (const [key, file] of Object.entries(TARGETS)) {
      const committed = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
      if (committed === texts[key]) continue;
      drifted = true;
      console.error(
        committed == null
          ? `DRIFT — ${path.relative(ROOT, file)} does not exist; run: node tools/project-ontology.mjs`
          : `DRIFT — ${path.relative(ROOT, file)} disagrees with regeneration; run: node tools/project-ontology.mjs`
      );
    }
    if (drifted) process.exit(1);
    console.log("clean — every derived ontology matches regeneration");
  } else {
    for (const [key, file] of Object.entries(TARGETS)) {
      writeAtomic(file, texts[key]);
      console.log(`projected ${path.relative(ROOT, file)}`);
    }
  }
}
