import React from "react";
import { findAttrBag } from "../../shared/docHash";
import { headingLevel, listItem, nestList, startsNewList } from "./chatBlocks";
import { fenceLangOf } from "./chatFence";
import tagGrammar from "../../shared/tagGrammar";

// default interop off the CJS module — see Markdown.js on why not named imports.
const { tagsToFences } = tagGrammar;

// THE CHAT BLOCK PARSER — one copy, jest-importable (board 1796063060070).
//
// renderChatMessage turns a message's text into blocks — paragraphs, headings, tight lists,
// tables, fenced code, quotes, rules, and `::`-directive blocks — keeping the chat's own
// typography rather than reaching for the document renderer wholesale. It lived inside AgentChat.js,
// which no test can import (its chain pulls the ESM Markdown renderer that dies under jest), so the
// whole block parser shipped unprovable. This is the same move chatInline.js made for the inline
// renderer: the parser lives here and imports NOTHING heavy; the two deps that would drag the
// Markdown chain in — the block registry `BLOCKS` and the block component `SvChatBlock` — are
// INJECTED. A test hands stubs. AgentChat wires the real deps and re-exports a hoisted
// `renderChatMessage`, so Board and CodePane keep importing it from AgentChat unchanged.

// TABLES: a table is only a table when a separator row PROVES it — otherwise a sentence with a pipe
// becomes a one-cell grid. One dash is a legal separator cell (`:-:` is the shortest centered
// column); alignment markers are honored because a stats column reads wrong left-aligned.
const splitRow = (line) => {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|")) s = s.slice(0, -1);
  return s.split("|").map((c) => c.trim());
};
const isTableSep = (line) =>
  !!line && line.indexOf("|") !== -1 && splitRow(line).every((c) => /^:?-+:?$/.test(c));
const alignOf = (c) => (/^:.*:$/.test(c) ? "center" : /:$/.test(c) ? "right" : undefined);

const QUOTE_RE = /^\s*>\s?(.*)$/;
// A DIRECTIVE ON ITS OWN LINE. `::commit{…}` is a leaf; `:::approval{…}` opens a container whose
// body renders through this same function, so a proposal inside an approval reads like the rest.
// `:{2,}` — two colons is a leaf, THREE OR MORE opens a container, and the DEPTH matters: an outer
// fence deeper than its children is what lets blocks nest (a `:::cmd` inside a `::::walkthrough`),
// exactly as the document renderer does it. Capping at three was never a decision — only one level
// was ever built — so a command block, or any block, could not live inside another in the chat.
// THE HEAD OF A DIRECTIVE — the colons, the name, the optional label. The attribute bag is NOT
// matched here, and that is the whole point.
const HEAD_RE = /^\s*(:{2,})([a-z][\w-]*)(?:\[([^\]]*)\])?/;

// A BAG IS FOUND, NOT PATTERN-MATCHED — this is G-53, and the chat was the copy that never got it.
// The document parser moved to `findAttrBag` because a character class `\{([^}]*)\}` cannot cross a
// `}`: a directive whose attributes carry one — a quoted note with a brace in it, a JSON value —
// fails to match, and the whole line renders as LITERAL TEXT with no error chip, because nothing
// ever parsed. Measured 2026-12-18: `::component[sv-lifecycle]{display=wheel lifecycle='{"a":1}'}`
// did not match here while matching fine in a document, so the same message rendered two different
// ways depending on which surface read it.
const matchLeaf = (line) => {
  const head = line.match(HEAD_RE);
  if (!head) return null;
  const after = line.slice(head[0].length);
  if (!after.trim()) return [line, head[1], head[2], head[3], ""];
  const bag = findAttrBag(line);
  // the bag has to BE the rest of the line: it starts where the head ended and closes it
  if (!bag || bag.index < head[0].length) return null;
  if (line.slice(head[0].length, bag.index).trim()) return null;
  if (line.slice(bag.index + bag.full.length).trim()) return null;
  return [line, head[1], head[2], head[3], bag.inner];
};

// The factory: inject the heavy deps (BLOCKS, SvChatBlock) and the inline renderer's emitters
// (renderInline, chatColors) plus parseAttrs. Returns the hoistable parser and the list component.
export function createChatMessageRenderer({
  renderInline = () => null,
  chatColors = (s) => s,
  parseAttrs = () => ({}),
  BLOCKS = {},
  SvChatBlock = () => null,
} = {}) {
  // A LIST, AT ANY DEPTH, DRAWN BY ONE FUNCTION. It recurses, so a sub-list is the same code as the
  // outer one and cannot drift — and a sub-list may be a different KIND from its parent, the common
  // "- a point / 1. its steps" shape.
  function ChatList({ node, kp = "l", ...rest }) {
    const Tag = node.ordered ? "ol" : "ul";
    return (
      <Tag
        className="chat-md__list"
        // `start` ONLY on an ordered list — invalid on `ul`, and a list that genuinely begins at 3
        // was being renumbered to 1 before this.
        start={node.ordered && node.start && node.start !== 1 ? node.start : undefined}
        {...rest}
      >
        {node.items.map((it, i) => (
          <li key={i}>
            {renderInline(it.text, `${kp}i${i}-`)}
            {it.children ? <ChatList node={it.children} kp={`${kp}i${i}c`} /> : null}
          </li>
        ))}
      </Tag>
    );
  }

  // EVERY ELEMENT CARRIES ITS SOURCE LINES — `data-md-start/end`, 1-based, the stamp the document
  // renderer puts on its blocks, so karaoke (RFC-074) can light the block the voice is reading.
  // `base` is where this text sits in the outer message, so a container's body stamps absolute lines.
  function renderChatMessage(text, base = 0) {
    // EVERY BLOCK ANSWERS TO A TAG — the chat's parse seam. An agent that speaks `<decision …>`
    // draws the same block the colon form does; translation is line-preserving (base math holds),
    // a tagless message comes back identical, and nothing settles here — a chat message is an
    // ephemeral surface, translated at render only. Recursion into container bodies re-enters with
    // colon-form text, where the transform is a no-op.
    const lines = tagsToFences(String(text || "")).split("\n");
    const out = [];
    let para = [];
    let paraFrom = 0;
    let paraTo = 0;
    let list = null; // { ordered, rows: [], from, to }
    let fence = null; // { lines: [], from, lang }
    let k = 0;
    const at = (i) => base + i + 1;
    const span = (from, to) => ({ "data-md-start": from, "data-md-end": to });
    const flushPara = () => {
      if (!para.length) return;
      out.push(
        <span key={`p${k++}`} className="chat-md__p" {...span(paraFrom, paraTo)}>
          {renderInline(para.join("\n"), `p${k}-`)}
        </span>,
      );
      para = [];
    };
    const flushList = () => {
      if (!list) return;
      const tree = nestList(list.rows);
      if (tree) out.push(<ChatList key={`l${k++}`} node={tree} kp={`l${k}`} {...span(list.from, list.to)} />);
      list = null;
    };
    const flushAll = () => {
      flushPara();
      flushList();
    };
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (fence) {
        if (/^\s*```/.test(line)) {
          out.push(
            <pre key={`f${k++}`} className="chat-md__fence" {...span(fence.from, at(i))}>
              {fence.lang ? <span className="chat-md__fence-tag">{fence.lang}</span> : null}
              {chatColors(fence.lines.join("\n"), `f${k}`, true)}
            </pre>,
          );
          fence = null;
        } else fence.lines.push(line);
        continue;
      }
      if (/^\s*```/.test(line)) {
        flushAll();
        // THE INFO STRING WAS BEING THROWN AWAY. A fence holding our own block syntax
        // (`::::thread`) is the case that bites — it looks like a block that failed to render rather
        // than a sample shown literally, and only the label the author wrote settles which.
        fence = { lines: [], from: at(i), lang: fenceLangOf(line) };
        continue;
      }
      // A table claims its own lines, so it is checked before the single-line block matchers.
      if (line.indexOf("|") !== -1 && isTableSep(lines[i + 1])) {
        flushAll();
        const tFrom = at(i);
        const head = splitRow(line);
        const aligns = splitRow(lines[i + 1]).map(alignOf);
        const rows = [];
        i += 2;
        while (i < lines.length && lines[i].trim() && lines[i].indexOf("|") !== -1) {
          rows.push(splitRow(lines[i]));
          i++;
        }
        i--; // the loop's own increment lands on the line that ended the table
        const tk = k++;
        out.push(
          // A div, not a span: `<table>` is flow content and has no business inside phrasing.
          <div key={`tw${tk}`} className="chat-md__tablewrap" {...span(tFrom, at(i))}>
            <table className="chat-md__table">
              <thead>
                <tr>
                  {head.map((c, ci) => (
                    <th key={ci} style={aligns[ci] ? { textAlign: aligns[ci] } : undefined}>
                      {renderInline(c, `t${tk}h${ci}-`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, ri) => (
                  <tr key={ri}>
                    {r.map((c, ci) => (
                      <td key={ci} style={aligns[ci] ? { textAlign: aligns[ci] } : undefined}>
                        {renderInline(c, `t${tk}r${ri}c${ci}-`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
        );
        continue;
      }
      const dir = matchLeaf(line);
      if (dir && BLOCKS[dir[2]]) {
        flushAll();
        const [, fenceMark, name, dlabel, dattrs] = dir;
        const attrs = parseAttrs(dattrs);
        const dFrom = at(i);
        const bodyBase = base + i + 1;
        let body = null;
        if (fenceMark.length >= 3) {
          // THE CLOSE IS MATCHED BY DEPTH — a bare line of the SAME colon count as the opener, not the
          // first bare `:::`. That is the whole fix: a shallower block nested inside (a `:::cmd` in a
          // `::::walkthrough`) no longer closes its parent early, so any markdown can live inside.
          const close = [];
          let j = i + 1;
          for (; j < lines.length; j++) {
            if (lines[j].trim() === fenceMark) break;
            close.push(lines[j]);
          }
          body = close.join("\n");
          i = j; // the loop's own increment steps past the closing fence
        }
        out.push(
          <SvChatBlock key={`d${k++}`} name={name} label={dlabel || ""} attrs={attrs} line={i + 1} from={dFrom} to={at(Math.min(i, lines.length - 1))} kind={fenceMark.length >= 3 ? "container" : "leaf"} src={body || ""}>
            {body ? renderChatMessage(body, bodyBase) : null}
          </SvChatBlock>,
        );
        continue;
      }
      const h = headingLevel(line);
      const row = listItem(line);
      const q = line.match(QUOTE_RE);
      if (row) {
        flushPara();
        // NESTING IS NOT A NEW LIST. Only a kind change at the TOP level starts one; an indented
        // item of either kind belongs to the list already open.
        if (startsNewList(list, row)) flushList();
        if (!list) list = { ordered: row.ordered, rows: [], from: at(i), to: at(i) };
        list.to = at(i);
        list.rows.push(row);
        continue;
      }
      flushList();
      if (h) {
        flushPara();
        out.push(
          // THE LEVEL RIDES THE ELEMENT — it used to be parsed and dropped, so six levels rendered as
          // one bold line. `data-lvl` is for anything reading the DOM; the modifier class carries the scale.
          <span key={`h${k++}`} className={`chat-md__h chat-md__h--${h.level}`} data-lvl={h.level} {...span(at(i), at(i))}>
            {renderInline(h.text, `h${k}-`)}
          </span>,
        );
      } else if (q) {
        flushPara();
        out.push(
          <span key={`q${k++}`} className="chat-md__quote" {...span(at(i), at(i))}>
            {renderInline(q[1], `q${k}-`)}
          </span>,
        );
      } else if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
        flushPara();
        out.push(<span key={`r${k++}`} className="chat-md__rule" {...span(at(i), at(i))} />);
      } else if (!line.trim()) {
        flushPara(); // a blank line ENDS a paragraph; spacing comes from CSS, not empty lines
      } else {
        if (!para.length) paraFrom = at(i);
        paraTo = at(i);
        para.push(line);
      }
    }
    // An unterminated fence still shows its content — a half-typed message shouldn't vanish. Raw,
    // not colourised: the fence never closed, so its language was never settled.
    if (fence)
      out.push(
        <pre key={`f${k++}`} className="chat-md__fence" {...span(fence.from, at(lines.length - 1))}>
          {fence.lang ? <span className="chat-md__fence-tag">{fence.lang}</span> : null}
          {fence.lines.join("\n")}
        </pre>,
      );
    flushAll();
    return out;
  }

  return { renderChatMessage, ChatList };
}
