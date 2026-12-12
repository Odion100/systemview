// HAS THIS DOCUMENT CHANGED — one definition, read from both buildings.
//
// WHY IT LIVES HERE, IN CommonJS, UNDER src/. The window asks this question while he types and the
// hub asks it across a folder, and they have to give the same answer or the band's count argues
// with the chip in the document. They were two implementations and they drifted three times: the
// hub learned to ignore a thread's own bookkeeping and the window never did, so removing somebody
// from a thread made every DOCUMENT member behind. CRA will not import from outside `src/`, and the
// npm package does not ship `src/` — so this is a CommonJS module inside `src/shared`, imported by
// the window and required by the hub, with `src/shared/` added to the package's `files`. One file,
// no build step, no copy to drift.
//
// THE RULE, AND IT IS UNIVERSAL ACROSS BLOCKS: an update is owed when the document's CONTENT moves
// — prose edited, a reply added, a thread or a block created. Never when a SUBSCRIPTION moves.
// Subscriptions are not a thread feature: `subscribe=` already names an audience on `::commit`,
// `:::cmd`, `::run`, `::test`, `::branch` and `:::approval`, and every block added later will carry
// one too. So the audience attributes are stripped from EVERY directive line rather than one block
// shape being special-cased — a rule written per block is a rule that is wrong about the next block.
const AUDIENCE_ATTRS = ["who", "subscribe", "members", "sent", "auto"];

// WHICH ONE NAMES THE AUDIENCE, in the order to believe them: RFC-073 §2.1 renamed `members=` to
// `subscribe=` and both still appear in live documents, so the precedence is a fact about the
// vocabulary rather than a detail of whoever is reading a line.
const AUDIENCE_KEYS = ["subscribe", "members", "who"];

// THE BAG IS TOKENIZED, NEVER REGEXED THROUGH. A naive `(^|\s)key=` scan matches inside a QUOTED
// VALUE — a claim whose note said "told= is the baseline" once had a stamp written into the note's
// prose — so the inner bag is split into real pairs, quotes respected, and rebuilt. The writer
// (attrBag.js) and this hasher must agree about what an attribute IS, which is why they share one
// tokenizer instead of each carrying its own.
function parseAttrBag(inner) {
  const pairs = [];
  const re = /([A-Za-z_][\w-]*)=("[^"]*"|'[^']*'|[^\s}]*)|(\S+)/g;
  let m;
  while ((m = re.exec(inner))) {
    if (m[1]) pairs.push({ key: m[1], val: m[2] });
    else pairs.push({ key: null, val: m[3] });
  }
  return pairs;
}

const attrBagToString = (pairs) => pairs.map((p) => (p.key ? `${p.key}=${p.val}` : p.val)).join(" ");

// Colons, a block name, and — for a line that carries attributes at all — its bag closing the line.
// THE BAG IS THE BRACES AT THE END, never the first on the line: a claim's label may quote a block
// (`::claim[Write \`::rfc{id=…}\` …]{id=c8}`) and matching the first braces reaches into the example.
const DIRECTIVE = /^\s*:{2,}\s*[A-Za-z][\w-]*/;

// FIND THE TRAILING ATTRIBUTE BAG — the `{…}` that closes a directive line — quote- AND label-aware.
// A character class (`/\{([^}]*)\}\s*$/`) cannot cross a `}`, so a note that carries one —
// `note="{may_skip:boolean}"` — makes the match FAIL, and the next attribute write takes the
// no-bag branch and APPENDS a second bag: `…note="…}…"}{told=x}`. Every reader then sees only the
// last bag, the claim loses its id/state/by, and a countersignature can land in the orphan block.
// That is G-53, and it is the one place the "the WRITER and the HASHER agree about what an attribute
// is" rule above was never extended to — the bag CONTENTS are tokenized, but FINDING the bag was
// still a character class. This walks the line instead: a `{`/`}` inside a quoted value does not
// open or close the bag, and a brace inside a directive label (`::claim[… \`{…}\` …]{…}`) is skipped.
// The bag is the top-level `{` whose `}` lands at the end of the line. Returns { index, inner, full }
// (full runs from the `{` to end of line, trailing whitespace included, so `index + full.length`
// is end-of-line — the same arithmetic the old `match[0]` gave its callers) or null for no bag.
function findAttrBag(row) {
  const line = String(row);
  const lastNonSpace = line.replace(/\s+$/, "").length - 1;
  if (lastNonSpace < 0 || line[lastNonSpace] !== "}") return null;
  let labelDepth = 0;
  let quote = null; // the open quote char while inside a quoted value, else null
  let bagStart = -1; // index of the `{` of the bag currently open, else -1
  let start = -1; // `{` index of the last top-level bag that closed
  let close = -1; // `}` index of that bag
  for (let i = 0; i <= lastNonSpace; i += 1) {
    const c = line[i];
    if (quote) {
      if (c === quote) quote = null;
      continue;
    }
    if (bagStart >= 0) {
      if (c === '"' || c === "'") quote = c;
      else if (c === "}") {
        start = bagStart;
        close = i;
        bagStart = -1;
      }
      continue;
    }
    // outside any bag: the label's own braces must not be mistaken for the attribute bag
    if (c === "[") labelDepth += 1;
    else if (c === "]" && labelDepth > 0) labelDepth -= 1;
    else if (c === "{" && labelDepth === 0) bagStart = i;
  }
  // The attribute bag is the last top-level bag whose `}` closes the line.
  if (close !== lastNonSpace) return null;
  return { index: start, inner: line.slice(start + 1, close), full: line.slice(start) };
}

// WHAT THE AUDIENCE ATTRIBUTES DO NOT GET TO DO: move the hash. Everything else on the line still
// counts — `id=`, `state=`, `ask=`, a lifecycle stamp — so this is narrower than dropping the whole
// bag, which is what the hub used to do to thread openers. Dropping the bag means a real attribute
// change on that line stops counting, silently, for every attribute anybody adds later.
function stripAudience(row) {
  const line = String(row);
  if (!DIRECTIVE.test(line)) return line;
  // findAttrBag, not a character class — a line whose note carries a brace must still have its
  // audience stripped, or a subscription change on that line counts as a content change (G-53).
  const bag = findAttrBag(line);
  if (!bag) return line;
  const pairs = parseAttrBag(bag.inner);
  const kept = pairs.filter((p) => !AUDIENCE_ATTRS.includes(p.key));
  if (kept.length === pairs.length) return line;
  // `{}` and not "" — the brace pair is part of the line's shape, and a document whose thread
  // openers collapse to bare `::::thread` would hash the same as one that never had attributes.
  return line.slice(0, bag.index) + `{${attrBagToString(kept)}}` + line.slice(bag.index + bag.full.length);
}

// WHAT COUNTS AS THE DOCUMENT, for "has this changed since you were told".
//
// The `::members` line goes ENTIRELY, rather than being stripped to `::members{}`: a document
// GAINING membership is not a change to the document either, and a line appearing would be one.
// Every other directive keeps its line and loses only its audience.
// SPELLING-INVARIANT (canonical = tags, 2026-12-12): the hash answers "has the CONTENT moved",
// and the settle rewriting a file between spellings is not the content moving — so the body is
// colon-normalized before anything is stripped or hashed. Without this, a settle re-dirtied
// every member's sent= stamp and the band argued with the chip forever. Lazy require: docHash is
// imported in more places than tagGrammar and must not change its load order.
const bodyOf = (src) =>
  require("./tagGrammar")
    .tagsToFences(String(src || ""))
    .split("\n")
    .filter((l) => !/^\s*::members\b/.test(l))
    .map(stripAudience)
    .join("\n");

// A SMALL, STABLE, NON-CRYPTOGRAPHIC HASH (FNV-1a). It is a change DETECTOR, not a signature:
// nothing security-shaped rests on it, and the cost of a collision is one unsent update, so 32
// bits of it in base 36 is the right size for something that has to sit in a markdown attribute
// and still be readable.
const hashOf = (src) => {
  const s = bodyOf(src);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
};

module.exports = { AUDIENCE_ATTRS, AUDIENCE_KEYS, parseAttrBag, attrBagToString, findAttrBag, stripAudience, bodyOf, hashOf };
