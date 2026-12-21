import React from "react";
import { useHistory } from "react-router-dom";
import { LINKISH, refParts, shortUrl, pathHref } from "./chatLinks";
import { colorParts } from "../../atoms/Markdown/colorLens";
import InlineChip from "../../atoms/Markdown/blocks/InlineChip";
import { canOpen } from "../../atoms/Markdown/inlineBlock";
import FileLink from "../../atoms/Markdown/blocks/FileLink";

// THE INLINE CHAT RENDERER, PULLED OUT SO IT CAN BE TESTED.
//
// `renderInline` and `renderChatText` lived in AgentChat.js, which no test can import: its chain
// reaches `Markdown.js` → `react-markdown` (ESM, untransformed under jest), so the whole render path
// — including the emphasis-vs-link nesting that G-21 was about — shipped with no coverage. The only
// two things that drag that weight in are `ColorSwatch` (from Markdown.js) and `REF_BLOCKS` (from the
// Markdown registry, a big aggregator). Both are INJECTED here, so this module imports nothing heavy
// and a test wires stubs. Same move `resolveSpeaker` got out of the hub.

// anything cross-origin opens away in a new tab. A malformed href falls through to external rather
// than throwing inside a render.
const sameOrigin = (href) => {
  if (!/^https?:\/\//i.test(href)) return true; // a bare path is ours by definition
  try {
    return new URL(href, window.location.origin).origin === window.location.origin;
  } catch {
    return false;
  }
};
// What the router should be handed: our own links carry only path + query + hash, never the origin
// (history.push with a full URL pushes a literal, unmatched route and lands on a blank page).
const routerPath = (href) => {
  try {
    const u = new URL(href, window.location.origin);
    return `${u.pathname}${u.search}${u.hash}`;
  } catch {
    return href;
  }
};

export function ChatLink({ href, children }) {
  const history = useHistory();
  const external = !sameOrigin(href);
  const onClick = (e) => {
    e.stopPropagation();
    if (external) return;
    e.preventDefault();
    history.push(routerPath(href));
  };
  return (
    <a
      className="md-chip md-chip--link"
      href={href}
      target={external ? "_blank" : undefined}
      rel="noreferrer"
      onClick={onClick}
    >
      <span className="md-chip__kind">link</span>
      {children}
    </a>
  );
}

export function parseAttrs(src) {
  const out = {};
  const re = /([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s]+)))?/g;
  let m;
  while ((m = re.exec(String(src || "")))) {
    const [, k, dq, sq, bare] = m;
    out[k] = dq !== undefined ? dq : sq !== undefined ? sq : bare !== undefined ? bare : "true";
  }
  return out;
}

// INLINE marks. Conservative on purpose (his risk: old messages re-render through this, and a
// stray asterisk turning half a bubble bold is worse than no italics): `code` first so its
// contents are never re-parsed, **bold** with doubled stars only, ~~strike~~, and *italic* that
// refuses to match across whitespace edges. `_underscores_` are NOT italic — they're too common
// in identifiers and paths to gamble on.
const INLINE = /`([^`\n]+)`|\*\*([^*\n]+)\*\*|~~([^~\n]+)~~|\*([^\s*][^*\n]*[^\s*]|[^\s*])\*/g;

// `REF_BLOCKS` maps a chip kind (file, ns, report, …) to its component; `ColorSwatch` renders a
// colour span. Both are handed in because both would otherwise pull the heavy Markdown graph into a
// module that has to stay jest-importable.
// `blockFor(name)` resolves a registered name to its BLOCK component, so the generic chip can open
// the real thing in the bubble the same way it does in a document. Injected for the same reason the
// other two are: this module stays jest-importable, and the registry does not.
export function createChatInline({ REF_BLOCKS = {}, ColorSwatch, blockFor = null } = {}) {
  // COLOURS IN THE BUBBLE. Same splitter, same swatch as the documents; `named` only where a code
  // span or fence makes a bare word safe to read as a colour.
  const chatColors = (s, kp, named) => {
    const parts = colorParts(s, { named });
    if (!parts.some((p) => p.color)) return [s];
    return parts.map((p, i) =>
      p.text != null ? (
        p.text
      ) : ColorSwatch ? (
        <ColorSwatch key={`${kp}c${i}`} raw={p.color} line={0} col={1} editable={false} onRecolor={null} />
      ) : null,
    );
  };

  function renderChatText(text, kp = "l") {
    const out = [];
    let last = 0;
    let k = 0;
    let m;
    LINKISH.lastIndex = 0;
    while ((m = LINKISH.exec(text))) {
      if (m.index > last) out.push(...chatColors(text.slice(last, m.index), `${kp}x${k++}`, false));
      if (m[1] !== undefined) {
        // THE WHOLE ATTRIBUTE BAG, not one key of it, so `:file[…]{project=buAPI}` keeps its project.
        const { label, attrs: raw } = refParts(m[2]);
        const attrs = parseAttrs(raw);
        // EVERY REGISTERED NAME REACHES HERE NOW, so the fallback had to stop being `ReportLink` —
        // a `:commit{sha=…}` drawn as a report chip is a surface testifying to something that is
        // not there. The generic chip says which block it is and what it points at, and presses
        // nothing. REF_BLOCKS still overrides per name, which is how the chat keeps its own
        // `report` chip while a document's `:report[…]` draws the generic one.
        const Ref = REF_BLOCKS[m[1]] || InlineChip;
        // ONLY THE GENERIC CHIP TAKES A BLOCK. A `REF_BLOCKS` override is already the whole
        // behaviour for its name — handing it a prop it does not read would be noise, and handing
        // one to `file`/`ns` would contradict his ruling that the link chips need nothing added.
        const Block = Ref === InlineChip && blockFor && canOpen(m[1]) ? blockFor(m[1]) : undefined;
        out.push(<Ref key={`${kp}${k++}`} name={m[1]} label={label} attrs={attrs} Block={Block} />);
      } else if (m[3] !== undefined) {
        // A markdown link whose target is a PATH draws the file chip — the same component `:file[...]`
        // uses, so a reference means one thing however it was written. The decision is `pathHref`'s.
        const asPath = pathHref(m[4]);
        out.push(
          asPath ? (
            <FileLink key={`${kp}${k++}`} label={asPath} attrs={{}} />
          ) : (
            <ChatLink key={`${kp}${k++}`} href={m[4]}>
              {m[3]}
            </ChatLink>
          ),
        );
      } else {
        out.push(
          <ChatLink key={`${kp}${k++}`} href={m[5]}>
            {shortUrl(m[5])}
          </ChatLink>,
        );
      }
      last = LINKISH.lastIndex;
    }
    if (last < text.length) out.push(...chatColors(text.slice(last), `${kp}x${k++}`, false));
    return out;
  }

  function renderInline(text, kp) {
    const out = [];
    let last = 0;
    let k = 0;
    let m;
    INLINE.lastIndex = 0;
    while ((m = INLINE.exec(text))) {
      if (m.index > last) out.push(...renderChatText(text.slice(last, m.index), `${kp}t${k++}-`));
      const key = `${kp}m${k++}`;
      // CODE IS TERMINAL — its content is never re-parsed (a URL in backticks stays literal, by
      // design). EMPHASIS IS NOT: a link, a :file[…] or :ns[…] chip, or a colour inside **bold**,
      // ~~strike~~ or *italic* must still reach the link/colour pass. Emitting the captured content
      // as a plain string made emphasis terminal, so `**[label](url)**` rendered as dead text while
      // the same link unwrapped worked (G-21). Routing the content back through renderChatText fixes
      // it; renderChatText never re-enters renderInline, so there is no loop.
      if (m[1] !== undefined) out.push(<code key={key} className="chat-md__code">{chatColors(m[1], key, true)}</code>);
      else if (m[2] !== undefined) out.push(<strong key={key}>{renderChatText(m[2], `${key}b`)}</strong>);
      else if (m[3] !== undefined) out.push(<del key={key}>{renderChatText(m[3], `${key}s`)}</del>);
      else out.push(<em key={key}>{renderChatText(m[4], `${key}i`)}</em>);
      last = INLINE.lastIndex;
    }
    if (last < text.length) out.push(...renderChatText(text.slice(last), `${kp}t${k++}-`));
    return out;
  }

  return { renderInline, renderChatText, chatColors };
}
