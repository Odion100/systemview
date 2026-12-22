// A LEAF DIRECTIVE'S BRACKET LABEL, CHARACTER FOR CHARACTER — sliced out of the source, never
// rebuilt from the parsed children.
//
// WHY IT HAS TO BE RAW. The mdast label is markdown: `labelOf` walks it and joins the text and
// inlineCode values, so every markdown special inside has already been spent by the time it is a
// string. `grep -rn "x" src/**/*.js` loses both asterisks to an emphasis node; `a_b_c` loses its
// underscores. For a label that is PROSE that is exactly right. For a label that is a COMMAND it is
// a quiet corruption of the one thing the block promises to hold verbatim.
//
// WHY A LEAF HAS A CONTENT LABEL AT ALL. `::cmd[npm test]` is a legal spelling somebody can type,
// and it is also what the tag translator makes of a one-line `<cmd>npm test</cmd>`: `tagsToFences`
// is line-preserving (the host addresses blocks by line, so one input line must stay one output
// line), which leaves it no way to put the body on a line of its own. The body becomes the label.
//
// MEASURED 2026-12-22, from his screen: a `<cmd>` written on one line inside an `<ask>` rendered
// ":::cmd — no command in this block". Nothing was lost — the command was in the label, and nothing
// read the label. The same shape had already been found in `callout` on 2026-12-20, which is the
// reason to suspect it is a CLASS: any block that reads only its body is empty in the one-line form.
//
// This module is deliberately free of imports so it can be tested — `directives.js` pulls in
// `unist-util-visit`, which is ESM and unreachable from this project's jest.

/** The raw text between a leaf's `[` and its matching `]`, or "" when it has no label. */
export function rawLabelOf(whole) {
  const s = String(whole || "");
  const open = s.indexOf("[");
  if (open < 0) return "";
  // Depth-counted, because a label may legally hold a nested inline directive — `::callout[see
  // :file[x] here]` is one label, not one cut short at the first `]`.
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === "[") depth += 1;
    else if (s[i] === "]" && (depth -= 1) === 0) return s.slice(open + 1, i);
  }
  // An unclosed `[` is not a label — returning the rest of the line would hand a block a command
  // the author never finished writing.
  return "";
}

/** The same, read off a mdast node's own source span. */
export function rawLabelAt(source, node) {
  const p = (node && node.position) || {};
  if (!source || !p.start || p.start.offset == null || !p.end || p.end.offset == null) return "";
  return rawLabelOf(source.slice(p.start.offset, p.end.offset));
}

export default rawLabelOf;
