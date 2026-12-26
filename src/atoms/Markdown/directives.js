import { visit } from "unist-util-visit";
import { rawLabelAt } from "./rawLabel";

// the ONE parsing hook that makes markdown interactive everywhere.
//
// `remark-directive` parses three shapes into mdast nodes; this plugin funnels all three into a
// single hast element (`svblock`) carrying the directive's name/type/attributes as props. The
// Markdown atom maps that one element to `SvBlock`, which dispatches through the registry — so a
// new block type is a registry entry, never a change here.
//
//   inline    :ns[Math.add]                    → textDirective
//   leaf      ::chart{report=throughput}       → leafDirective
//   container :::callout{type=warn} … :::      → containerDirective
//
// Raw HTML stays disabled (no rehype-raw) — directives are the ONLY extension point, so a document
// off disk (or written by an agent) can never reach anything we didn't deliberately register.
const TYPES = {
  textDirective: "inline",
  leafDirective: "leaf",
  containerDirective: "container",
};

// The bracketed label (`:ns[Math.add]`) flattened to a plain string. Blocks want the raw text —
// a namespace, a file path — not React children.
// INLINE CODE IS TEXT TOO. `::claim[Put a document carrying a \`::rfc\` leaf in \`docs/\`]` lost
// both code spans — a text-only visit skips `inlineCode` nodes, so the statement read "carrying a
// leaf in". Their value joins the label in document order.
function labelOf(node) {
  let out = "";
  visit(node, (t) => {
    if (t.type === "text" || t.type === "inlineCode") out += t.value;
  });
  return out;
}

// A container's bracketed label (`:::claim[the statement]{…}`) — remark-directive parses it as a
// first child paragraph marked `directiveLabel`. The statement belongs to the OPENING LINE, not the
// body: `:::claim[…]` must read exactly like `::claim[…]` with a proof folded under it, so the label
// child is lifted out here (flattened onto `dlabel`) and removed, or every container claim would
// render its own statement twice — once in the row, once as a stray first paragraph of the proof.
function labelChildOf(node) {
  const first = (node.children || [])[0];
  return first && first.data && first.data.directiveLabel ? first : null;
}

// The text between a container directive's opening and closing fence, verbatim.
function innerSource(source, node) {
  const p = node.position || {};
  if (!source || !p.start || p.start.offset == null || !p.end || p.end.offset == null) return "";
  const whole = source.slice(p.start.offset, p.end.offset);
  const lines = whole.split("\n");
  if (lines.length <= 2) return "";
  return lines.slice(1, lines[lines.length - 1].trim().startsWith(":::") ? -1 : undefined).join("\n");
}

export default function remarkSvBlocks() {
  // `file` carries the original markdown — a CONTAINER block that authors steps on the fly (`:::run`)
  // needs its RAW body, not rendered children, so it can be parsed as instructions.
  return (tree, file) => {
    const source = String((file && file.value) || "");
    visit(tree, (node) => {
      const dtype = TYPES[node.type];
      if (!dtype) return;
      const data = node.data || (node.data = {});
      // A container's children are its content — but a bracketed label on its opening line is NOT
      // content: it is the label, same as a leaf's (RFC-075 — `:::claim[statement]` is `::claim`
      // grown a body). Lifted here, removed from the children.
      const labelChild = dtype === "container" ? labelChildOf(node) : null;
      if (labelChild) node.children = node.children.slice(1);
      // A TAG-FORM CLAIM CARRIES ITS STATEMENT AS ITS FIRST PARAGRAPH — the tag spelling has no
      // bracket syntax, so the sentence has nowhere else to live (`<claim …>` statement, blank
      // line, walk, test — RFC-100's sixteen marked claims are all written this way). Lift it the
      // same way the bracketed label lifts, or every marked tag claim renders "NO STATEMENT —
      // its sentence was lost or never written" over a document carrying the sentence plainly —
      // his report, 2026-12-26, on every marked claim in RFC-100. CLAIM ONLY, and only a true
      // paragraph: a container whose body opens with a proof block (`:::cmd` first) still reads
      // as missing its statement, loudly, because it is.
      let statementChild = null;
      if (dtype === "container" && !labelChild && node.name === "claim") {
        const first = (node.children || [])[0];
        if (first && first.type === "paragraph") {
          statementChild = first;
          node.children = node.children.slice(1);
        }
      }
      data.hName = "svblock";
      data.hProperties = {
        dname: node.name || "",
        dtype,
        // hast property values must be primitives — the attribute bag rides as JSON and is parsed
        // back inside SvBlock.
        dattrs: JSON.stringify(node.attributes || {}),
        dlabel:
          dtype === "container"
            ? (labelChild ? labelOf(labelChild) : statementChild ? labelOf(statementChild) : "")
            : labelOf(node),
        // The source line this directive sits on — how an INPUT block (::question, ::slider) writes
        // its answer back into the document it came from.
        dline: (node.position && node.position.start && node.position.start.line) || 0,
        // …and the line it ENDS on, so the document menu can act on the whole block (remove a thread
        // wrapper, insert after an embed) rather than only on its first line.
        dend: (node.position && node.position.end && node.position.end.line) || 0,
        // Raw inner source of a container, minus its own `:::` fence lines.
        dsrc: dtype === "container" ? innerSource(source, node) : "",
        // The same label as `dlabel`, unflattened. Only a block whose label IS content reads it —
        // `dlabel` stays the one every other block uses, so nothing that works today changes.
        dlabelraw: dtype === "container" ? "" : rawLabelAt(source, node),
      };
    });
  };
}
