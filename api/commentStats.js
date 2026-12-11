// api/commentStats.js — THE COUNT the comments standard calls for and nothing produced.
//
// docs/how-we-work/comments.md, his words: "see how many comments are in a codebase, in a file —
// quantify them so we can make decisions about when they're overused." The dispositions are the
// manager's; this verb is only the instrument: comment lines, code lines, density — per file,
// rolled up per repo — WITH NO JUDGMENT IN IT. A density finding with no count is taste; this is
// the count.
//
// WHAT COUNTS AS A COMMENT LINE, deliberately conservative: a line whose first code-significant
// token opens a comment, plus every line inside a block comment. A trailing comment after code
// counts as CODE — the line earns its keep either way, and counting it twice would inflate density
// on exactly the style least worth flagging. Strings are stripped (naively, per line) before the
// scan, so `const url = "http://x"` is never a comment — the classic false positive. Multi-line
// template literals are NOT tracked; a `//` inside one miscounts. Stated, not hidden: the count is
// an instrument for a density judgment, not a parser.
const fs = require("fs");
const path = require("path");

const LINE_RULES = {
  js: { line: "//", block: ["/*", "*/"] },
  jsx: { line: "//", block: ["/*", "*/"] },
  cjs: { line: "//", block: ["/*", "*/"] },
  mjs: { line: "//", block: ["/*", "*/"] },
  ts: { line: "//", block: ["/*", "*/"] },
  tsx: { line: "//", block: ["/*", "*/"] },
  scss: { line: "//", block: ["/*", "*/"] },
  css: { line: null, block: ["/*", "*/"] },
  sh: { line: "#", block: null },
  zsh: { line: "#", block: null },
  bash: { line: "#", block: null },
  yml: { line: "#", block: null },
  yaml: { line: "#", block: null },
};

// Directories that are artifacts or dependencies — their comments are nobody's to judge here.
// `vendor` earned its row by measurement (work-manager's probe, 2026-12-11): autobot's three
// densest files were ALL installed bundle chunks under electron/ui/vendor/ at 0.9+ density —
// minified artifacts outranking every real file, so the headline ranking meant nothing.
const SKIP_DIRS = new Set([
  "node_modules", ".git", "build", "build.next", "build.check", "components.build",
  "coverage", "dist", ".systemview", "vendor",
]);

// Strip quoted strings from one line so comment markers inside them never count. Naive on purpose:
// handles ' " ` within a line; a multi-line template literal is beyond a line scanner.
const stripStrings = (line) => {
  let out = "";
  let quote = null;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\") i += 1;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") { quote = ch; continue; }
    out += ch;
  }
  return out;
};

function countFile(abs, rule) {
  let src;
  try { src = fs.readFileSync(abs, "utf8"); } catch { return null; }
  const lines = src.split("\n");
  let comments = 0;
  let code = 0;
  let inBlock = false;
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue; // blank lines belong to nobody
    if (inBlock) {
      comments += 1;
      if (rule.block && trimmed.includes(rule.block[1])) inBlock = false;
      continue;
    }
    const scan = stripStrings(trimmed);
    if (rule.line && scan.startsWith(rule.line)) { comments += 1; continue; }
    if (rule.block && scan.startsWith(rule.block[0])) {
      comments += 1;
      // a one-line block comment closes on its own line; otherwise the block is open
      if (!scan.slice(rule.block[0].length).includes(rule.block[1])) inBlock = true;
      continue;
    }
    code += 1;
    // code line OPENING a block that doesn't close — the remainder of the block is comment lines
    if (rule.block) {
      const at = scan.indexOf(rule.block[0]);
      if (at > 0 && !scan.slice(at + rule.block[0].length).includes(rule.block[1])) inBlock = true;
    }
  }
  return { comments, code };
}

function walk(dir, root, out) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (e.name.startsWith(".") && e.name !== ".") { if (e.isDirectory()) continue; }
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue;
      walk(path.join(dir, e.name), root, out);
      continue;
    }
    const ext = path.extname(e.name).slice(1).toLowerCase();
    const rule = LINE_RULES[ext];
    if (!rule) continue;
    const abs = path.join(dir, e.name);
    const counted = countFile(abs, rule);
    if (!counted) continue;
    out.push({ path: path.relative(root, abs), ...counted });
  }
}

/**
 * SystemView.commentStats({ projectCode, path?, top? })
 * → { projectCode, root, files: [{path, comments, code, density}], totals, fileCount, showing }
 *
 * `path` narrows to one subtree (relative to the project root). `top` caps the per-file rows
 * (default 25, densest first — the overuse question reads off the top); totals always cover
 * EVERYTHING counted, so the cap never shrinks the repo-level answer. `top: 0` returns every row.
 */
function commentStats({ projectCode, path: sub, top = 25 } = {}, { rootOf } = {}) {
  const root = rootOf ? rootOf(projectCode) : null;
  if (!root) return { error: `no known root for ${projectCode || "(no projectCode)"}` };
  const start = sub ? path.join(root, sub) : root;
  if (!fs.existsSync(start)) return { error: `${sub} does not exist under ${projectCode}` };
  const files = [];
  walk(start, root, files);
  for (const f of files) f.density = f.comments + f.code ? +(f.comments / (f.comments + f.code)).toFixed(3) : 0;
  files.sort((a, b) => b.density - a.density || b.comments - a.comments);
  const totals = files.reduce(
    (t, f) => ({ comments: t.comments + f.comments, code: t.code + f.code }),
    { comments: 0, code: 0 },
  );
  totals.density = totals.comments + totals.code ? +(totals.comments / (totals.comments + totals.code)).toFixed(3) : 0;
  const shown = top > 0 ? files.slice(0, top) : files;
  return { projectCode, root, ...(sub ? { under: sub } : {}), files: shown, totals, fileCount: files.length, showing: shown.length };
}

module.exports = { commentStats, countFile, stripStrings, LINE_RULES };
