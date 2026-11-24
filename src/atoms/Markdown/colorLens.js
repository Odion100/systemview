// THE COLOR LENS FOR MARKDOWN — the pure half. His ask (2026-11-24): *"you know how in the code
// blocks, you can show the colors and make them selectable — I need a similar ability in the
// markdown files."* Same machinery as the code editor's, reached from the markdown renderer:
// `colorTokens.js` is the ONE definition of what counts as a colour, imported here, never copied.
//
// WHERE COLOURS LIGHT UP (settled with him before building):
//   - hex / rgb() / hsl() literals ANYWHERE — prose, inline code, fenced code;
//   - NAMED colours only inside code spans and fences, because decorating the English word "red"
//     in a sentence is noise that teaches you to ignore swatches (colorTokens' own reasoning).
//
// LIFTED OUT OF `Markdown.js` TO BE PROVABLE AT ALL — same reason as docEdit.js: react-markdown
// is ESM, so nothing importing the renderer can be mounted in jest. Everything here is data-in,
// data-out: strings, hast-shaped objects, and coordinates. The React half (the swatch element,
// the picker wiring) lives in Markdown.js and stays thin.

import { COLOR_RE, COLOR_LITERAL_RE, parseColor } from "../CodeView/colorTokens";

// ---------------------------------------------------------------------------------------------
// SPLIT A RUN OF TEXT on its colour literals. Returns [{text}|{color, parsed}] — the data, not
// elements, so the renderer decides what a swatch looks like and this stays testable.
export function colorParts(text, { named = false } = {}) {
  const s = String(text == null ? "" : text);
  if (!s) return [];
  const re = new RegExp((named ? COLOR_RE : COLOR_LITERAL_RE).source, "g");
  const out = [];
  let at = 0;
  let m;
  while ((m = re.exec(s))) {
    const parsed = parseColor(m[0]);
    if (!parsed) {
      if (m.index === re.lastIndex) re.lastIndex += 1;
      continue;
    }
    if (m.index > at) out.push({ text: s.slice(at, m.index) });
    out.push({ color: m[0], parsed, at: m.index });
    at = m.index + m[0].length;
    if (m.index === re.lastIndex) re.lastIndex += 1;
  }
  if (!out.length) return [{ text: s }];
  if (at < s.length) out.push({ text: s.slice(at) });
  return out;
}

// ---------------------------------------------------------------------------------------------
// WRITE ONE COLOUR BACK INTO THE SOURCE, by address. `line` is 1-based; `col` is the best guess
// at the literal's 1-based column (render-side positions survive mdast→hast, but escapes can
// shift them) — so the rule is CLOSEST OCCURRENCE WINS, and no occurrence on the line is an
// HONEST REFUSAL (null), never a guess at some other line. A write that cannot find its target
// must not invent one: the document is somebody's writing.
export function recolorAt(source, line, col, raw, next) {
  if (!raw || next == null) return null;
  const lines = String(source).split("\n");
  const row = lines[line - 1];
  if (row == null) return null;
  const hits = [];
  for (let i = row.indexOf(raw); i !== -1; i = row.indexOf(raw, i + 1)) hits.push(i);
  if (!hits.length) return null;
  const want = (Number(col) || 1) - 1;
  let best = hits[0];
  for (const h of hits) if (Math.abs(h - want) < Math.abs(best - want)) best = h;
  lines[line - 1] = row.slice(0, best) + next + row.slice(best + raw.length);
  return lines.join("\n");
}

// ---------------------------------------------------------------------------------------------
// THE REHYPE TRANSFORMER — wraps each colour literal in PROSE text nodes with
// `<span data-sv-color data-sv-line data-sv-col>` so the component map can render a swatch.
// Code spans and fences are DELIBERATELY SKIPPED here: the `code` component handles both itself
// (it needs the named-colour policy and, for fences, the highlighter's own token walk), and a
// wrapper injected under `code` would also break the `String(children)` reads already there.
const SKIP = new Set(["code", "pre", "script", "style"]);

const wrapTextNode = (node) => {
  const parts = colorParts(node.value, { named: false });
  if (!parts.some((p) => p.color)) return null;
  // line/col bookkeeping: a text node can span lines, so walk the value counting newlines.
  const start = node.position && node.position.start;
  let line = start ? start.line : 0;
  let col = start ? start.column : 1;
  let eaten = 0;
  const advance = (upto, value) => {
    for (; eaten < upto; eaten++) {
      if (value[eaten] === "\n") {
        line += 1;
        col = 1;
      } else col += 1;
    }
  };
  return parts.map((p) => {
    if (p.text != null) {
      advance(eaten + p.text.length, node.value);
      return { type: "text", value: p.text };
    }
    advance(p.at, node.value);
    const el = {
      type: "element",
      tagName: "span",
      properties: {
        dataSvColor: p.color,
        // line 0 = "no address" — the swatch still shows, the picker just cannot write back
        dataSvLine: String(start ? line : 0),
        dataSvCol: String(col),
      },
      children: [{ type: "text", value: p.color }],
    };
    advance(eaten + p.color.length, node.value);
    return el;
  });
};

export function colorLensTree(tree) {
  const walk = (node) => {
    if (!node || !node.children) return;
    if (node.type === "element" && SKIP.has(node.tagName)) return;
    if (node.properties && node.properties.dataSvColor != null) return; // never re-wrap
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i];
      if (child.type === "text") {
        const swapped = wrapTextNode(child);
        if (swapped) {
          node.children.splice(i, 1, ...swapped);
          i += swapped.length - 1;
        }
      } else walk(child);
    }
  };
  walk(tree);
  return tree;
}

// the plugin shape react-markdown expects — a nullary that returns the transformer
export const rehypeColorLens = () => colorLensTree;

const colorLens = { colorParts, recolorAt, colorLensTree, rehypeColorLens };
export default colorLens;
