// WHAT COMPONENTS READ, MINUS WHAT THE VOCABULARY DOCUMENTS.
//
// `attr-diff.mjs` measures one direction — every `name attr=` a document writes, minus every
// `attrs.x` the component reads — and it catches the block that shipped empty. This is the OTHER
// direction, and it catches the entry that teaches yesterday's component.
//
// Measured 2026-12-22: buAPI quoted `agents/markdown.md` at Odion to argue a walkthrough cannot
// hold commands, while `Walkthrough.js` had carried the nested form — walkstep children with
// `to=`/`cta=` and a `:::cmd` inside — since chat nesting landed, AND documented both forms in its
// own header comment thirty lines above the code. The handbook was not behind the component; it
// contradicted a comment sitting on top of it. No attribute diff could have found that: the
// attributes were never written down, which is exactly the defect.
//
//   node tools/doc-gap.mjs
//
// Reports, per registered block, every `attrs.X` its component reads that the block's entry in
// agents/markdown.md never mentions. An undocumented attribute is not automatically a bug — some
// are internal, and the registry leaves carry fields no entry should teach — so this PRINTS rather
// than fails, and the judgment stays with whoever owns the vocabulary.
import fs from "fs";
import path from "path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const BLOCKS = path.join(ROOT, "src/atoms/Markdown/blocks");
const DOC = path.join(ROOT, "agents/markdown.md");
const REG = path.join(ROOT, "src/atoms/Markdown/registry.js");

// The registry leaves' lifecycle fields are the document registry's, never an entry's to teach.
const REGISTRY_FIELDS = new Set([
  "told", "accepted", "rejected", "resolved", "retired", "settled", "state", "by", "at", "as",
  "why", "supersededBy", "retiredAs", "subscribe", "members", "who", "arc", "owner", "project",
  // `retain=` is a LIFECYCLE fact, taught in how-we-work/planning.md and reports.md rather than in
  // the vocabulary — correct, and this list is where that judgment is recorded so the tool stops
  // reporting it. Verified 2026-12-22 after it cried wolf on exactly that.
  "retain",
]);
const NOISE = new Set(["label", "children", "kind", "name", "id", "title", "src", "path"]);

const reg = fs.readFileSync(REG, "utf8");
const doc = fs.readFileSync(DOC, "utf8");

// name -> Component identifier, straight off the registry's own entries.
const names = new Map();
for (const m of reg.matchAll(/^\s{2}([a-z][a-zA-Z0-9]*):\s*\{[^}]*?Component:\s*([A-Za-z0-9_.]+)/gms)) {
  names.set(m[1], m[2]);
}

// Component identifier -> file, off the registry's imports.
const files = new Map();
for (const m of reg.matchAll(/^import\s+(?:\{([^}]+)\}|([A-Za-z0-9_]+))\s+from\s+"\.\/blocks\/([^"]+)"/gm)) {
  const file = path.join(BLOCKS, `${m[3].replace(/\.js$/, "")}.js`);
  if (m[2]) files.set(m[2], file);
  for (const one of (m[1] || "").split(",")) {
    const id = one.trim().split(/\s+as\s+/).pop();
    if (id) files.set(id, file);
  }
}

// The entry for a name: from its heading to the next one. Headings are titled by the TAG, but the
// colon spelling appears too and a block documented INSIDE a sibling's entry (walkstep lives in
// walkthrough's) has no heading of its own — so a name that owns no section falls back to any
// section that teaches it, which is what a reader would find.
const entryFor = (name) => {
  const heading = new RegExp(`^##+ .*(?:<${name}[\\s>\`/]|:{1,5}${name}\\b)`, "m");
  const at = doc.search(heading);
  if (at >= 0) {
    const rest = doc.slice(at + 1);
    const next = rest.search(/^## /m);
    return next < 0 ? rest : rest.slice(0, next);
  }
  // No section of its own. Gather every section that writes the tag, so a block taught inside a
  // sibling's entry is judged against what that entry actually says.
  const parts = doc.split(/^(?=## )/m).filter((sec) => new RegExp(`<${name}[\\s>\`/]|:{1,5}${name}\\b`).test(sec));
  return parts.length ? parts.join("\n") : null;
};

let gaps = 0;
let missing = 0;
const rows = [];
for (const [name, comp] of [...names].sort()) {
  const file = files.get(comp);
  if (!file || !fs.existsSync(file)) continue;
  // SCOPE TO THE COMPONENT, NOT THE FILE. `Structure.js` exports callout, details, columns, col,
  // tabs, tab, carousel and slide together, so attributing every `attrs.x` in the file to every
  // name invents a gap for seven blocks out of one. Slice the identifier's own body where the file
  // exports several; fall back to the whole file where it exports one thing.
  const whole = fs.readFileSync(file, "utf8");
  const exportsHere = [...whole.matchAll(/^export (?:const|function)\s+([A-Za-z0-9_]+)/gm)].map((m) => m[1]);
  let src = whole;
  if (exportsHere.length > 1) {
    const start = whole.search(new RegExp(`^export (?:const|function)\\s+${comp}\\b`, "m"));
    if (start >= 0) {
      const after = whole.slice(start + 1);
      const end = after.search(/^export (?:const|function)\s/m);
      src = end < 0 ? after : after.slice(0, end);
    }
  }
  const read = new Set();
  for (const m of src.matchAll(/\battrs\.([A-Za-z][A-Za-z0-9_]*)/g)) read.add(m[1]);
  for (const m of src.matchAll(/\battrs\s*\[\s*"([^"]+)"\s*\]/g)) read.add(m[1]);
  if (!read.size) continue;
  const entry = entryFor(name);
  if (entry == null) { missing += 1; rows.push(`  ${name.padEnd(14)} NO ENTRY — reads ${[...read].sort().join(" ")}`); continue; }
  const undocumented = [...read]
    .filter((a) => !REGISTRY_FIELDS.has(a) && !NOISE.has(a))
    .filter((a) => !new RegExp(`\\b${a}\\b`).test(entry))
    .sort();
  if (undocumented.length) {
    gaps += undocumented.length;
    rows.push(`  ${name.padEnd(14)} ${undocumented.join(" ")}`);
  }
}

console.log("READ BY THE COMPONENT, ABSENT FROM ITS ENTRY\n");
console.log(rows.length ? rows.join("\n") : "  (nothing)");
console.log(`\n${gaps} undocumented attribute(s) across ${rows.length} block(s); ${missing} block(s) with no entry at all.`);
