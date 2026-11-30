import { render } from "@testing-library/react";
import { createChatMessageRenderer } from "./chatMessage";

// THE CHAT BLOCK PARSER, NOW TESTABLE (board 1796063060070). It used to be trapped in AgentChat.js,
// which no test can import. The factory injects the only deps that would drag the heavy Markdown
// chain — the block registry and the block component — so a test hands stubs. renderInline returns
// its raw text so assertions can read it; SvChatBlock renders a marker so dispatch and container
// recursion are visible. headingLevel/listItem come from chatBlocks for real (already tested there).
function make() {
  const SvChatBlock = ({ name, kind, children }) => (
    <div data-sv-block={name} data-kind={kind}>
      {children}
    </div>
  );
  return createChatMessageRenderer({
    renderInline: (text) => text,
    chatColors: (s) => s,
    parseAttrs: (a) => ({ raw: a || "" }),
    BLOCKS: { commit: { Component: () => null }, approval: { Component: () => null } },
    SvChatBlock,
  });
}

const draw = (text, base) => {
  const { renderChatMessage } = make();
  return render(<div>{renderChatMessage(text, base)}</div>);
};

test("a paragraph is a chat-md__p stamped with its 1-based source line", () => {
  const { container } = draw("hello world");
  const p = container.querySelector(".chat-md__p");
  expect(p).toBeTruthy();
  expect(p.textContent).toBe("hello world");
  expect(p.getAttribute("data-md-start")).toBe("1");
});

test("base offsets the source-line stamp (karaoke lands on the right line)", () => {
  const { container } = draw("x", 5);
  expect(container.querySelector(".chat-md__p").getAttribute("data-md-start")).toBe("6");
});

test("a heading carries its level on data-lvl and the modifier class", () => {
  const { container } = draw("## Two");
  const h = container.querySelector(".chat-md__h");
  expect(h).toBeTruthy();
  expect(h.getAttribute("data-lvl")).toBe("2");
  expect(h.className).toContain("chat-md__h--2");
});

test("a tight list becomes one ul with an li per row", () => {
  const { container } = draw("- a\n- b");
  const ul = container.querySelector("ul.chat-md__list");
  expect(ul).toBeTruthy();
  expect(ul.querySelectorAll("li").length).toBe(2);
});

test("a separator row proves a table; a bare pipe line does not", () => {
  const table = draw("| a | b |\n| - | - |\n| 1 | 2 |").container.querySelector(".chat-md__table");
  expect(table).toBeTruthy();
  expect(table.querySelectorAll("tbody tr").length).toBe(1);
  // no separator → it is prose, not a one-cell grid
  expect(draw("a | b").container.querySelector(".chat-md__table")).toBeFalsy();
});

test("a fence renders as chat-md__fence with its content", () => {
  const pre = draw("```\ncode here\n```").container.querySelector(".chat-md__fence");
  expect(pre).toBeTruthy();
  expect(pre.textContent).toContain("code here");
});

test("a quote and a rule render their own blocks", () => {
  const { container } = draw("> quoted\n\n---");
  expect(container.querySelector(".chat-md__quote").textContent).toBe("quoted");
  expect(container.querySelector(".chat-md__rule")).toBeTruthy();
});

test("a KNOWN directive dispatches to the injected block component as a leaf", () => {
  const block = draw("::commit{sha=abc}").container.querySelector("[data-sv-block='commit']");
  expect(block).toBeTruthy();
  expect(block.getAttribute("data-kind")).toBe("leaf");
});

test("a container directive recurses its body back through the parser", () => {
  const block = draw(":::approval\nhello inside\n:::").container.querySelector("[data-sv-block='approval']");
  expect(block).toBeTruthy();
  expect(block.getAttribute("data-kind")).toBe("container");
  expect(block.querySelector(".chat-md__p").textContent).toBe("hello inside");
});

test("an UNKNOWN directive is not swallowed — it stays prose", () => {
  const { container } = draw("::nope{x}");
  expect(container.querySelector("[data-sv-block]")).toBeFalsy();
  expect(container.querySelector(".chat-md__p").textContent).toBe("::nope{x}");
});
