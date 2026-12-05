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

// ─── THE KARAOKE SPAN — data-md-END and MULTI-LINE blocks (the half the card named) ──────────────
//
// data-md-start alone lights where a block BEGINS; the voice reads to the end of it, so the END
// stamp and multi-line spans are what let karaoke hold the WHOLE block lit. These pin that a
// block's span covers every source line it owns, 1-based and base-absolute.

test("a multi-line paragraph spans its first line to its last", () => {
  const p = draw("a\nb\nc").container.querySelector(".chat-md__p");
  expect(p.getAttribute("data-md-start")).toBe("1");
  expect(p.getAttribute("data-md-end")).toBe("3");
});

test("a fence spans from its opening fence to its closing fence", () => {
  const pre = draw("```\nx\ny\n```").container.querySelector(".chat-md__fence");
  expect(pre.getAttribute("data-md-start")).toBe("1"); // the ``` line
  expect(pre.getAttribute("data-md-end")).toBe("4"); // the closing ``` line
});

test("an unterminated fence still spans to the last line it reached", () => {
  const pre = draw("```\nx\ny").container.querySelector(".chat-md__fence");
  expect(pre).toBeTruthy(); // a half-typed message does not vanish
  expect(pre.getAttribute("data-md-start")).toBe("1");
  expect(pre.getAttribute("data-md-end")).toBe("3");
});

test("a list spans its first item to its last", () => {
  const ul = draw("- a\n- b\n- c").container.querySelector("ul.chat-md__list");
  expect(ul.getAttribute("data-md-start")).toBe("1");
  expect(ul.getAttribute("data-md-end")).toBe("3");
});

test("a container's body is stamped at its ABSOLUTE line, not from zero", () => {
  // The leaf is line 1, so the body paragraph is line 2 — proving bodyBase carries the offset in,
  // which is what keeps karaoke on the right line inside a nested block.
  const inner = draw(":::approval\nbody line\n:::").container
    .querySelector("[data-sv-block='approval'] .chat-md__p");
  expect(inner.getAttribute("data-md-start")).toBe("2");
});

test("a 3-colon block nests inside a 4-colon one — the inner ::: does not close the outer early", () => {
  // The fix: a shallower block inside a deeper one (a `:::cmd` in a `::::walkthrough`, here a nested
  // approval) used to be impossible — LEAF_RE capped at 3 colons and the body ended at the first bare
  // `:::`, so the inner close ended the parent. Now the close is matched by depth.
  const { container } = draw("::::approval\nbefore\n:::approval\ndeep\n:::\nafter\n::::");
  const approvals = container.querySelectorAll("[data-sv-block='approval']");
  expect(approvals.length).toBe(2); // both outer AND inner parsed as blocks
  const outer = approvals[0];
  expect(outer.querySelector("[data-sv-block='approval']")).toBeTruthy(); // inner sits INSIDE outer
  // content AFTER the inner close stayed in the outer — proof the inner ::: didn't end the outer
  expect(outer.textContent).toContain("after");
});

test("a 4-colon container carries no body past its own 4-colon close", () => {
  const { container } = draw("::::approval\nin\n::::\nout");
  const outer = container.querySelector("[data-sv-block='approval']");
  expect(outer.textContent).toContain("in");
  expect(outer.textContent).not.toContain("out"); // 'out' is a sibling paragraph, not swallowed
  expect(container.querySelector(".chat-md__p").textContent).toBeTruthy();
});

test("instructions > step > cmd nests end to end in the chat (the real ask)", () => {
  // A command block inside a step inside instructions — the thing that could not render in the chat
  // before, because the parser capped at 3 colons and closed on the first bare ':::'. Now the depths
  // (5 > 4 > 3) nest correctly and each block renders its own body.
  const SvChatBlock = ({ name, kind, children }) => (
    <div data-sv-block={name} data-kind={kind}>
      {children}
    </div>
  );
  const { renderChatMessage } = createChatMessageRenderer({
    renderInline: (t) => t,
    chatColors: (s) => s,
    parseAttrs: (a) => ({ raw: a || "" }),
    BLOCKS: { instructions: { Component: () => null }, step: { Component: () => null }, cmd: { Component: () => null } },
    SvChatBlock,
  });
  const msg = [":::::instructions{title=Setup}", "::::step[Build it]", "Run this:", ":::cmd", "yarn build", ":::", "::::", ":::::"].join("\n");
  const { container } = render(<div>{renderChatMessage(msg)}</div>);
  const instr = container.querySelector("[data-sv-block='instructions']");
  expect(instr).toBeTruthy();
  const step = instr.querySelector("[data-sv-block='step']");
  expect(step).toBeTruthy(); // step nested inside instructions
  const cmd = step.querySelector("[data-sv-block='cmd']");
  expect(cmd).toBeTruthy(); // cmd nested inside step — the whole point
  expect(cmd.textContent).toContain("yarn build"); // the cmd's own body survived
});
