import { createChatMessageRenderer } from "./chatMessage";

// G-53, IN THE COPY THAT NEVER GOT IT. The document parser matches a directive's attribute bag with
// `findAttrBag` — quote-aware, able to cross a `}` inside a quoted value — because a character class
// cannot. The chat kept the character class, so a directive carrying a brace in its attributes
// silently rendered as LITERAL TEXT: no block, and no error chip either, because nothing parsed.
//
// Measured 2026-12-18 in his live window: a ::component line with a JSON declaration sat in the
// chat as a visible string while the identical line placed correctly in a document.

// renderChatMessage BUILDS elements rather than rendering them, so the block is found by walking
// the output for the marker component — not by waiting for a stub to be called.
const MARK = () => null;
const render = (src) => {
  const { renderChatMessage } = createChatMessageRenderer({
    BLOCKS: { component: { Component: () => null }, claim: { Component: () => null } },
    SvChatBlock: MARK,
    renderInline: (t) => t,
    chatColors: (s) => s,
    parseAttrs: (s) => s,
  });
  const out = [];
  const walk = (n) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== "object") return;
    if (n.type === MARK) out.push({ name: n.props.name, attrs: n.props.attrs });
    if (n.props && n.props.children) walk(n.props.children);
  };
  walk(renderChatMessage(src));
  return out;
};

describe("the chat finds a directive's bag instead of pattern-matching it", () => {
  it("places a directive whose attributes carry braces — a JSON declaration", () => {
    const seen = render(`::component[sv-lifecycle]{display=wheel lifecycle='{"states":["a","b"]}'}`);
    expect(seen).toHaveLength(1);
    expect(seen[0].name).toBe("component");
    expect(seen[0].attrs).toContain("lifecycle=");
    expect(seen[0].attrs).toContain('"states"');
  });

  it("still places the ordinary case", () => {
    const seen = render(`::component[sv-badge]{label=hi}`);
    expect(seen).toHaveLength(1);
    expect(seen[0].attrs).toBe("label=hi");
  });

  it("places one with no attributes at all", () => {
    const seen = render(`::component[sv-gallery]`);
    expect(seen).toHaveLength(1);
    expect(seen[0].attrs).toBe("");
  });

  it("a quoted note carrying a brace no longer kills the line — the original G-53 shape", () => {
    const seen = render(`::claim[x]{id=c1 note="mentions {braces} in prose"}`);
    expect(seen).toHaveLength(1);
    expect(seen[0].attrs).toContain("note=");
  });

  it("does NOT place a line that merely starts like a directive and trails off", () => {
    const seen = render(`::component[sv-badge]{label=hi} and then more prose`);
    expect(seen).toHaveLength(0);
  });

  it("does not place an unregistered name", () => {
    const seen = render(`::nosuchblock{a=1}`);
    expect(seen).toHaveLength(0);
  });
});
