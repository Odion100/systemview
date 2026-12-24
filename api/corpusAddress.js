const fs = require("fs");
const path = require("path");
const os = require("os");

// RFC-085 slice 4 — the one resolver for a `docs=` corpus address, server-side, so the window
// stays dumb and the chip's press costs one call.
//
//   corpus:<name>:<source>#<heading>  →  { path: <absolute file>, line: <1-based heading line> }
//
// THE HEADING COMPARE IS THE ENGINE'S: the asked string against the heading line stripped of its
// `#`s and trimmed — LITERAL text, never a slug (autobot electron/agents/context.cjs, the same
// rule the meta-ontology's Addresses chapter states). And it is FENCE-AWARE, because a line that
// only looks like a heading inside a code fence is text — the false-clean lesson the reference
// ontology's checker paid for (autobot G-107).
//
// Refusals are strings a human can read, returned not thrown — the chip surfaces them; a missing
// corpus, a missing file and a missing heading are three different sentences on purpose.
const CORPORA = path.join(os.homedir(), ".autobot", "corpora.json");

function readCorpora(file = CORPORA) {
  try {
    const list = JSON.parse(fs.readFileSync(file, "utf8"));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function resolveCorpusAddress(address, { corporaFile } = {}) {
  const m = String(address || "").match(/^corpus:([^:]+):([^#]+)(?:#(.+))?$/);
  if (!m) return { ok: false, refusal: `not a corpus address: ${address || "(empty)"} — the shape is corpus:<name>:<source>#<heading>` };
  const [, name, source, heading] = m;

  const corpus = readCorpora(corporaFile).find((c) => c && c.name === name);
  if (!corpus || !corpus.root) return { ok: false, refusal: `no corpus named ${name}` };

  const abs = path.join(corpus.root, source);
  if (!abs.startsWith(path.resolve(corpus.root))) return { ok: false, refusal: `the source escapes the corpus root` };
  if (!fs.existsSync(abs)) return { ok: false, refusal: `${name} has no file ${source} — a docs= source carries its extension (README.md, not README)` };

  if (!heading) return { ok: true, path: abs, line: null };

  const lines = fs.readFileSync(abs, "utf8").split("\n");
  const want = heading.trim();
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;
    const h = line.match(/^#{1,6}\s+(.*)$/);
    if (h && h[1].trim() === want) return { ok: true, path: abs, line: i + 1 };
  }
  return {
    ok: false,
    refusal: `${source} has no heading "${want}" — the address takes the LITERAL heading text, never a slug`,
    path: abs,
  };
}

module.exports = { resolveCorpusAddress, readCorpora };
