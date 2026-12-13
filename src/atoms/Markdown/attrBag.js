// THE ATTRIBUTE WRITER — the one function every press in a document walks through. A claim's mark,
// a member pin, an answer landing in an input, and now a lifecycle station: all of them end here.
//
// IT LIVED INSIDE `Markdown.js` AND WAS THEREFORE UNTESTABLE. That module imports react-markdown,
// which is ESM, so jest cannot mount it — which meant the single most consequential string
// operation in the vocabulary had no test at all, while both scars in the comments below are cases
// of it writing into the wrong place, each found by reading the document afterwards. Moved out
// whole, behaviour unchanged, so it can be held to the rules it already learned.

// Rewrite one attribute inside a directive's `{…}` on a given source line. Used by input blocks so
// an answer lands in the document rather than in some parallel store.
// THE BAG IS TOKENIZED, NEVER REGEXED THROUGH (RFC-073, same fix as the platform's write.cjs): a
// naive `(^|\s)key=` scan matches inside a QUOTED VALUE — a claim whose note says "told= is the
// baseline" had the stamp written into the note's prose — so the inner bag is split into real
// pairs, quotes respected, and rebuilt.
//
// THE TOKENIZER ITSELF LIVES IN src/shared/docHash.js, because the WRITER and the HASHER have to
// agree about what an attribute is: the hash exists to ignore the audience attributes this writes,
// and two tokenizers would be two answers to "is `sent=` inside that quoted note an attribute".
import { parseAttrBag, attrBagToString, findAttrBag } from "../../shared/docHash";

function setDirectiveAttr(source, line, key, value) {
  const lines = String(source).split("\n");
  const i = line - 1;
  if (i < 0 || i >= lines.length) return null;
  const row = lines[i];
  // THE ATTR BAG IS THE BRACES AT THE END OF THE LINE — never the first on it. A claim's label may
  // quote a block (`::claim[Write \`::rfc{id=…}\` …]{id=c8}`), and matching the first braces wrote
  // the answer INTO THE EXAMPLE: measured 2026-10-25, a told= stamp landed inside two claims'
  // inline code. A directive's own attributes always close the line. findAttrBag (the shared finder)
  // is quote- AND label-aware: a `}` inside a quoted note no longer fails the match and appends a
  // second bag (G-53) — the one defect a character class `/\{([^}]*)\}\s*$/` could not avoid.
  const braces = findAttrBag(row);
  // A null value REMOVES the attribute — un-answering a question has to leave the document looking
  // unanswered, not carrying `answer=` with nothing after it.
  if (value == null) {
    if (!braces) return null;
    const pairs = parseAttrBag(braces.inner);
    const kept = pairs.filter((p) => p.key !== key);
    if (kept.length === pairs.length) return null;
    const rebuilt = kept.length ? `{${attrBagToString(kept)}}` : "";
    const next2 = row.slice(0, braces.index) + rebuilt + row.slice(braces.index + braces.full.length).replace(/\s+$/, "");
    if (next2 === row) return null;
    lines[i] = next2;
    return lines.join("\n");
  }
  // AN EMPTY VALUE MUST STILL BE QUOTED. `thread{members=}` is not a directive at all — the
  // attribute parse fails and the whole block renders as plain text — so a deliberately empty
  // attribute (RFC-071: a thread narrowed to nobody) is written `members=""`, which parses back as
  // present-and-empty. That difference is the only way a document can say "nobody, on purpose".
  const encoded = value === "" || /[\s"']/.test(String(value)) ? JSON.stringify(String(value)) : String(value);
  let next;
  if (!braces) {
    next = `${row}{${key}=${encoded}}`;
  } else {
    const pairs = parseAttrBag(braces.inner);
    const hit = pairs.find((p) => p.key === key);
    if (hit) hit.val = encoded;
    else pairs.push({ key, val: encoded });
    next = row.slice(0, braces.index) + `{${attrBagToString(pairs)}}` + row.slice(braces.index + braces.full.length);
  }
  if (next === row) return null;
  lines[i] = next;
  return lines.join("\n");
}

export { parseAttrBag, attrBagToString, setDirectiveAttr };

// ── READING A DIRECTIVE'S LABEL AND BAG — the same lesson, carried to the READERS ──────────────
//
// THE WRITERS LEARNED THIS AND THE READERS NEVER DID. Every roll-up in this folder matched a
// directive with a character class — `/^\s*:{2,}claim\[(.*)\](?:\{([^}]*)\})?\s*$/` and its twins
// in decisions.js and objectives.js — and `[^}]*` CANNOT CROSS A `}`. So a claim whose `note=`
// quotes a brace (`note="…the exact entity {entity_type 'Users', entity_id …}…"`) stopped matching
// ENTIRELY: the bag ended at the brace inside the note, the `\s*$` anchor then failed, and the
// whole line became invisible to the parser.
//
// Measured on his screen 2026-12-13, buAPI RFC-051: five of fifteen claims carry a braced note, and
// every one of them drew `no spec` over a fold containing its `::test`. The badge was not wrong
// about the spec — it never read the claim at all, and the `contractual?` pill beside it was the
// tell, since an unparsed claim has no declared kind either. Meanwhile the HOST read the same
// document correctly (`specd: 14`), because its parse goes through remark-directive, which handles
// quoted braces. Two parsers over one document, disagreeing, and only one of them on screen.
//
// So readers go through the same quote- and label-aware walker the writers use. Returns
// `{ statement, attrs }` — `attrs` is the bag's inner text, `""` when there is no bag — or null
// when the line is not this directive at all.
export function directiveLabelAndBag(row, name) {
  const line = String(row == null ? "" : row);
  const open = new RegExp(`^\\s*(:{2,})${name}\\[`).exec(line);
  if (!open) return null;
  const bag = findAttrBag(line);
  // Everything before the bag is the opener; with no bag it is the whole line, trailing space cut.
  const head = bag ? line.slice(0, bag.index) : line.replace(/\s+$/, "");
  // The label's close is the LAST `]` before the bag — a label may hold `[` and `]` inside inline
  // code, and the grammar refuses a label whose text would end it early, so last-wins is right.
  const close = head.lastIndexOf("]");
  const start = open[0].length - 1; // index of the `[` that opened the label
  if (close <= start) return null;
  // A bag must be the end of the line. Anything after it is not this directive's opener.
  if (bag && line.slice(bag.index + bag.full.length).trim()) return null;
  if (!bag && head.length !== line.replace(/\s+$/, "").length) return null;
  return { fence: open[1], statement: head.slice(start + 1, close), attrs: bag ? bag.inner : "" };
}

/** The same walker for a directive with NO label — `::objective{…}`, `::members{…}`. */
export function directiveBag(row, name) {
  const line = String(row == null ? "" : row);
  const open = new RegExp(`^\\s*(:{2,})\\s*${name}\\{`).exec(line);
  if (!open) return null;
  const bag = findAttrBag(line);
  if (!bag) return null;
  if (line.slice(bag.index + bag.full.length).trim()) return null;
  if (line.slice(0, bag.index).trim() !== open[0].slice(0, -1).trim()) return null;
  return { fence: open[1], attrs: bag.inner };
}
