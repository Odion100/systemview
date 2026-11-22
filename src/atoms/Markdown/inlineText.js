// THE SMALL MARKDOWN AN ATTRIBUTE CAN CARRY — bold, code, and a line break.
//
// An attribute is a string, so everything written in one arrives as literal characters: a claim's
// `note=` saying **yes, it hosts a service** renders the asterisks, and a `\n` renders as two
// characters rather than a break. Measured on a mark whose note ran two thousand characters — it
// read as one unbroken wall with stars and backslash-n in it.
//
// SO THIS IS DELIBERATELY NOT A MARKDOWN RENDERER. An attribute is one line of a document and the
// full grammar does not belong in one: no headings, no lists, no links, no block anything. Three
// things an author actually reaches for mid-sentence, and nothing else — because the fix for a note
// that wants more than this is a note that is shorter, and a body that is longer.
const TOKEN = /(\*\*[^*]+\*\*|`[^`]+`)/g;

/** `**bold**` and `` `code` `` inside one run of text, as React children. */
const marked = (text, keyBase) =>
  String(text)
    .split(TOKEN)
    .filter((piece) => piece !== "")
    .map((piece, i) => {
      const key = `${keyBase}-${i}`;
      if (/^\*\*[^*]+\*\*$/.test(piece)) return { strong: piece.slice(2, -2), key };
      if (/^`[^`]+`$/.test(piece)) return { code: piece.slice(1, -1), key };
      return { text: piece, key };
    });

/**
 * An attribute's text, split into lines and inline tokens — the DATA, not the elements, so the
 * component decides what a break looks like and this file stays testable without a renderer.
 * A literal backslash-n is treated as a break too: that is what an author writing a long note in
 * an attribute actually types, and reading it as two characters helps nobody.
 */
export function inlineParts(raw) {
  if (!raw) return [];
  return String(raw)
    .split(/\\n|\n/)
    .map((line, l) => marked(line, `l${l}`));
}

export default inlineParts;
