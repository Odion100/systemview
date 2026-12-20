// WHAT DOCUMENTS WRITE, MINUS WHAT COMPONENTS READ.
//
// Three blocks shipped empty in one week — callout's lifted label, approval's `note=`, decision's
// `title=` — and all three were the same shape: a component that knew only ONE of the ways its
// content arrives, while real documents wrote the other. Reading each component finds nothing,
// because a component that renders `{children}` and nothing else looks correct in isolation. The
// measurable question is the DIFF: every `name attr=` pair any document writes, minus every
// `attrs.x` that name's component reads.
//
//   node tools/attr-diff.mjs [repo ...]      (default: every repo in ~/.autobot/projects.json)
//
// THREE classes of answer are EXPECTED, and each gets its own heading rather than being hidden:
// `label=` is lifted into the directive's bracket by the translator, so components take it as a
// prop and never out of `attrs`; a REGISTRATION LEAF carries fields the document registry reads and
// no component ever renders (`told=`, `accepted=`, `settled=`…); and a HELPER a block imports may
// read an attribute the block itself renders nowhere — which is not a false positive at all, it is
// the exact shape of the three blocks above, so it is reported separately rather than cleared.
//
// The registry's half is READ OFF AUTOBOT'S OWN PARSER (electron/markdown/*.cjs), never kept as a
// list here: a hand-maintained copy of somebody else's field list is wrong the week they add one,
// and wrong in the direction that hides misses.
import fs from "fs";
import path from "path";
import os from "os";

const SV = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const MD_ROOT = path.join(SV, "src/atoms/Markdown");
const LIFTED = new Set(["label"]);

const read = (f) => {
  try {
    return fs.readFileSync(f, "utf8");
  } catch {
    return "";
  }
};

// ---- 1 · the registry: block name -> the files that could read its attributes ----------------
// A DEFAULT-ONLY import has to parse, and this is where the first cut of this tool went blind: the
// clause regex required a comma, so `import Approval from "./blocks/Approval"` matched nothing,
// every block fell through to registry.js, and one hop then absorbed the reads of every OTHER
// block. The union answers yes to almost everything — it reported 13 pairs where the corrected
// walk reports many times that.
function imports(file) {
  const dir = path.dirname(file);
  const map = new Map();
  for (const m of read(file).matchAll(/import\s+([^;]*?)\s+from\s+"(\.[^"]+)"/g)) {
    const target = path.join(dir, m[2]) + (/\.(js|mjs|jsx)$/.test(m[2]) ? "" : ".js");
    const clause = m[1].trim();
    const named = clause.match(/\{([^}]*)\}/);
    const def = clause.replace(/\{[^}]*\}/, "").replace(/,/g, " ").trim();
    if (/^[A-Za-z_]\w*$/.test(def)) map.set(def, target);
    for (const part of (named ? named[1] : "").split(",")) {
      const name = part.split(" as ").pop().trim();
      if (name) map.set(name, target);
    }
  }
  return map;
}

// A component that spreads its whole props bag into another component DELEGATES the reading, so
// the target is part of what this block reads. Followed, rather than treated as a wildcard: a
// wildcard turns every unread attribute on that block into "cannot be judged", which is the same
// blindness in a politer costume.
function delegates(file, seen) {
  const out = new Set();
  if (seen.has(file)) return out;
  seen.add(file);
  const s = read(file);
  const syms = imports(file);
  for (const m of s.matchAll(/<([A-Z]\w*)[^>]{0,400}?\{\s*\.{3}(props|rest|attrs)\s*\}/g)) {
    const t = syms.get(m[1]);
    if (t && fs.existsSync(t)) {
      out.add(t);
      for (const d of delegates(t, seen)) out.add(d);
    }
  }
  return out;
}

function blockSources() {
  const registry = path.join(MD_ROOT, "registry.js");
  const src = read(registry);
  const symbolFile = imports(registry);
  const blocks = new Map();
  const body = src.slice(src.indexOf("export const BLOCKS"));
  for (const m of body.matchAll(/^ {2}([a-zA-Z][\w-]*):\s*\{([^}]*)\}/gm)) {
    const sym = (m[2].match(/Component:\s*(\w+)/) || [])[1];
    const own = new Set();
    if (sym && symbolFile.has(sym)) own.add(symbolFile.get(sym));
    else if (sym) {
      // Defined in registry.js itself (FileBlock): every component it hands off to is the block.
      const local = src.match(new RegExp(`const ${sym}\\s*=[\\s\\S]{0,800}?\\n};`));
      for (const d of (local ? local[0] : "").matchAll(/<(\w+)\s/g))
        if (symbolFile.has(d[1])) own.add(symbolFile.get(d[1]));
      if (!own.size) own.add(registry);
    }
    for (const f of [...own]) for (const d of delegates(f, new Set())) own.add(d);
    // The HELPERS a block imports are kept APART from the block itself. `parseDecisions` reads a
    // decision's attributes for the ::decisions rollup while the decision block renders none of
    // them — exactly the shape of the three empty blocks — so folding a helper's reads into the
    // component's is how a real miss hides. Read by a helper only is its own answer below.
    const helper = new Set();
    for (const f of own)
      for (const t of imports(f).values()) if (!own.has(t) && fs.existsSync(t)) helper.add(t);
    blocks.set(m[1], { own: [...own], helper: [...helper] });
  }
  return blocks;
}

// ---- 2 · what a component actually reads ------------------------------------------------------
function attrsRead(files) {
  const got = new Set();
  for (const f of files) {
    const s = read(f);
    for (const m of s.matchAll(/attrs\s*\.\s*([A-Za-z_]\w*)/g)) got.add(m[1]);
    for (const m of s.matchAll(/attrs\s*\[\s*["'`]([^"'`]+)["'`]\s*\]/g)) got.add(m[1]);
    // `const { a, b: c } = attrs`, `({ attrs: { a } })`, and `attrOf(attrs, "a")`
    for (const m of s.matchAll(/\{([^{}]*)\}\s*=\s*attrs\b/g))
      for (const p of m[1].split(",")) {
        const k = p.split(":")[0].trim();
        if (/^[A-Za-z_]\w*$/.test(k)) got.add(k);
      }
    for (const m of s.matchAll(/attrs\s*:\s*\{([^{}]*)\}/g))
      for (const p of m[1].split(",")) {
        const k = p.split(":")[0].trim();
        if (/^[A-Za-z_]\w*$/.test(k)) got.add(k);
      }
    for (const m of s.matchAll(/attrOf\s*\(\s*\w+\s*,\s*["'`]([^"'`]+)["'`]/g)) got.add(m[1]);
    // A CONTAINER PARSES ITS CHILDREN'S ATTRIBUTES ITSELF — `::state` and `::edge` never see an
    // `attrs` prop at all; `parseLifecycle` runs `attrsOf` over each child line and reads `a.from`.
    // Without this the diff calls every lifecycle child attribute a miss, which is a confident
    // wrong answer about the one block family that does the most parsing.
    for (const m of s.matchAll(/(?:const|let)\s+(\w+)\s*=\s*attrsOf\s*\(/g))
      for (const u of s.matchAll(new RegExp(`\\b${m[1]}\\s*\\.\\s*([A-Za-z_]\\w*)`, "g"))) got.add(u[1]);
  }
  return got;
}

// ---- 3 · what documents write -----------------------------------------------------------------
// Keys are taken by WALKING the tag body with quote state, never by a regex over it: a key-shaped
// run of characters inside a long `label="…"` is prose, and every claim in the tree has one.
function keysIn(body) {
  const keys = [];
  let i = 0;
  while (i < body.length) {
    const c = body[i];
    if (c === '"' || c === "'") {
      const q = c;
      i += 1;
      while (i < body.length && body[i] !== q) i += 1;
      i += 1;
      continue;
    }
    const m = /^([A-Za-z][\w-]*)\s*=/.exec(body.slice(i));
    if (m && (i === 0 || /[\s{]/.test(body[i - 1]))) {
      keys.push(m[1]);
      i += m[0].length;
      continue;
    }
    i += 1;
  }
  return keys;
}

function scanDoc(text, names, out, where) {
  const add = (name, key, line) => {
    if (!names.has(name)) return;
    const k = `${name} ${key}`;
    const row = out.get(k) || { name, key, count: 0, where: "" };
    row.count += 1;
    if (!row.where) row.where = `${where}:${line}`;
    out.set(k, row);
  };
  const lineAt = (idx) => text.slice(0, idx).split("\n").length;
  // tag form — <name key=…>, possibly wrapped over several lines
  for (const m of text.matchAll(/<([a-z][\w-]*)(\s)/g)) {
    let i = m.index + m[0].length - 1;
    let body = "";
    while (i < text.length && i - m.index < 6000) {
      const c = text[i];
      if (c === '"' || c === "'") {
        const q = c;
        body += c;
        i += 1;
        while (i < text.length && text[i] !== q) {
          body += text[i];
          i += 1;
        }
        body += q;
        i += 1;
        continue;
      }
      if (c === ">") break;
      body += c;
      i += 1;
    }
    for (const k of keysIn(body)) add(m[1], k, lineAt(m.index));
  }
  // directive form — :::name[label]{key=…}
  for (const m of text.matchAll(/^\s*:{1,4}([a-z][\w-]*)/gm)) {
    let i = m.index + m[0].length;
    if (text[i] === "[") {
      let d = 1;
      i += 1;
      while (i < text.length && d) {
        if (text[i] === "[") d += 1;
        else if (text[i] === "]") d -= 1;
        i += 1;
      }
    }
    if (text[i] !== "{") continue;
    let d = 1;
    let body = "";
    i += 1;
    while (i < text.length && d) {
      const c = text[i];
      if (c === '"' || c === "'") {
        const q = c;
        body += c;
        i += 1;
        while (i < text.length && text[i] !== q) {
          body += text[i];
          i += 1;
        }
        body += q;
        i += 1;
        continue;
      }
      if (c === "{") d += 1;
      else if (c === "}") {
        d -= 1;
        if (!d) break;
      }
      body += c;
      i += 1;
    }
    for (const k of keysIn(body)) add(m[1], k, lineAt(m.index));
  }
}

function docsUnder(root) {
  const out = [];
  const skip = new Set(["node_modules", ".git", "build", "build.next", "build.check", "dist", "coverage", "lanes"]);
  const walk = (dir, depth) => {
    if (depth > 8) return;
    let ents = [];
    try {
      ents = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of ents) {
      if (e.name.startsWith(".")) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!skip.has(e.name)) walk(p, depth + 1);
      } else if (e.name.endsWith(".md")) out.push(p);
    }
  };
  walk(root, 0);
  return out;
}

// ---- 4a · the RENDERER LAYER reads some attributes for every block alike ----------------------
// `render=link|embed` is read by `inlineBlock.js`, which belongs to no block, so a diff that only
// walks components calls it a miss on every block that documents it. The generic chip also reads
// the whole bag by key (`InlineChip`), which is why an attribute on an INLINE tag always shows
// something even when the block form ignores it.
function rendererRead() {
  const got = new Set();
  for (const f of fs.readdirSync(MD_ROOT).filter((n) => n.endsWith(".js") && !n.endsWith(".test.js"))) {
    const s = read(path.join(MD_ROOT, f));
    for (const m of s.matchAll(/attrs\s*\|\|\s*\{\}\)\s*\.\s*([A-Za-z_]\w*)/g)) got.add(m[1]);
    for (const m of s.matchAll(/attrs\s*\.\s*([A-Za-z_]\w*)/g)) got.add(m[1]);
  }
  return got;
}

// ---- 4 · what the DOCUMENT REGISTRY reads off a leaf, straight from autobot's parser ----------
function registryRead(roots) {
  const dir = roots.map((r) => path.join(r, "electron/markdown")).find((d) => fs.existsSync(d));
  const got = new Set();
  if (!dir) return { got, dir: "" };
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".cjs"))) {
    const s = read(path.join(dir, f));
    for (const m of s.matchAll(/attrs\s*(?:\|\|\s*\{\})?\s*\)?\s*\.\s*([A-Za-z_]\w*)/g)) got.add(m[1]);
    for (const m of s.matchAll(/attrs\s*\[\s*["\'`]([^"\'`]+)["\'`]\s*\]/g)) got.add(m[1]);
  }
  return { got, dir };
}

// ---- run ---------------------------------------------------------------------------------------
const blocks = blockSources();
const own = new Map([...blocks].map(([n, f]) => [n, attrsRead(f.own)]));
const helped = new Map([...blocks].map(([n, f]) => [n, attrsRead(f.helper)]));
const names = new Set(blocks.keys());

let roots = process.argv.slice(2);
if (!roots.length) {
  const reg = JSON.parse(read(path.join(os.homedir(), ".autobot/projects.json")) || "{}");
  roots = [...new Set(Object.values(reg))].filter((p) => fs.existsSync(p));
}

const registry = registryRead(roots);
const renderer = rendererRead();

const perRepo = [];
for (const root of roots) {
  const found = new Map();
  const files = docsUnder(root);
  for (const f of files) scanDoc(read(f), names, found, path.relative(root, f));
  perRepo.push({ root, files: files.length, found });
}

const merged = new Map();
for (const r of perRepo)
  for (const [k, v] of r.found) {
    const row = merged.get(k) || { ...v, count: 0, repos: [] };
    row.count += v.count;
    row.repos.push(`${path.basename(r.root)} ${v.count}x ${v.where}`);
    merged.set(k, row);
  }

// ONE QUESTION DECIDES THE BUCKET: does the BLOCK read it? Being read somewhere else is a TAG, not
// an absolution — the registry reading a leaf's `told=` says nothing about whether the reader of
// that document ever sees it, and "read by a rollup" is the exact shape the three empty blocks had.
// Only the lifted label is a true false positive, because the component really does receive it.
const miss = [];
const elsewhere = [];
const lifted = [];
for (const row of merged.values()) {
  if (own.get(row.name).has(row.key)) continue;
  if (LIFTED.has(row.key)) {
    lifted.push(row);
    continue;
  }
  const tags = [];
  if (helped.get(row.name).has(row.key)) tags.push("helper");
  if (renderer.has(row.key)) tags.push("renderer");
  if (registry.got.has(row.key)) tags.push("registry");
  if (tags.length) elsewhere.push({ ...row, tags });
  else miss.push(row);
}
const bycount = (a, b) => b.count - a.count || a.name.localeCompare(b.name);
const say = (m) => `  ${m.name} ${m.key}=  ${m.count}x  ${m.repos.join(" | ")}`;

console.log(`SCANNED ${perRepo.reduce((n, r) => n + r.files, 0)} documents in ${perRepo.length} repos - ${names.size} registered blocks`);
for (const r of perRepo) console.log(`  ${String(r.files).padStart(5)}  ${r.root}`);
console.log(`\nWRITTEN AND READ BY NOTHING AT ALL - ${miss.length} pair(s)`);
for (const m of miss.sort(bycount)) console.log(say(m));
console.log(`\nNOT READ BY THE BLOCK, READ SOMEWHERE ELSE - ${elsewhere.length} pair(s)`);
console.log("  (a rollup or the document registry reads it; whether the reader of the document ever");
console.log("   sees it is still an open question for each one)");
for (const m of elsewhere.sort(bycount)) console.log(`${say(m)}  [${m.tags.join("+")}]`);
console.log(`\n  registry parser read from: ${registry.dir || "NOT FOUND - no registry tag will appear"}`);
console.log(`\nLIFTED INTO THE LABEL BY THE TRANSLATOR - ${lifted.length} pair(s)`);
for (const m of lifted.sort(bycount)) console.log(`  ${m.name} ${m.key}=  ${m.count}x`);
