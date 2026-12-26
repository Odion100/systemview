// unist-util-visit is ESM-only under jest — the mock is a faithful depth-first walk, which is the
// only part of its contract directives.js uses (the main sweep, and labelOf's text flatten).
jest.mock("unist-util-visit", () => ({
  visit: (node, cb) => {
    const walk = (n) => {
      cb(n);
      (n.children || []).forEach(walk);
    };
    walk(node);
  },
}));

import remarkSvBlocks from "./directives";

// A TAG-FORM CLAIM'S STATEMENT IS ITS FIRST PARAGRAPH — the tag spelling has no bracket syntax,
// so the sentence has nowhere else to live. His report, 2026-12-26: every marked claim in RFC-100
// rendered "NO STATEMENT — its sentence was lost or never written" while the document carried the
// sentence plainly as the container's first paragraph. The lift happens at the AST, where a
// paragraph is still named one — these pins hold it there. The trees are hand-built mdast (the
// parser chain is ESM-only under jest); the shapes mirror exactly what remark-directive emits.

const para = (text, directiveLabel = false) => ({
  type: "paragraph",
  ...(directiveLabel ? { data: { directiveLabel: true } } : {}),
  children: [{ type: "text", value: text }],
});

const container = (name, children, attributes = {}) => ({
  type: "containerDirective",
  name,
  attributes,
  children,
});

const run = (node) => {
  remarkSvBlocks()({ type: "root", children: [node] }, { value: "" });
  return node;
};

describe("a container claim with no bracketed label lifts its first paragraph as the statement", () => {
  it("the statement rides dlabel and leaves the fold", () => {
    const node = run(
      container("claim", [
        para("When a planning author weights a reference, the heavier hold ripens sooner"),
        para("The walk behind the mark, which is proof prose and not the statement."),
      ]),
    );
    expect(node.data.hProperties.dlabel).toBe(
      "When a planning author weights a reference, the heavier hold ripens sooner",
    );
    // The lifted paragraph is OUT of the children — the fold holds the walk, not a second copy.
    expect(node.children.filter((c) => c.type === "paragraph")).toHaveLength(1);
    expect(node.children[0].children[0].value).toMatch(/proof prose/);
  });

  it("a bracketed label still wins, untouched by the lift", () => {
    const node = run(container("claim", [para("the bracketed statement", true), para("body prose stays body.")]));
    expect(node.data.hProperties.dlabel).toBe("the bracketed statement");
    expect(node.children.filter((c) => c.type === "paragraph")).toHaveLength(1);
  });

  it("a claim whose body opens with a proof block still reads as missing — loudly, because it is", () => {
    const node = run(
      container("claim", [
        { type: "leafDirective", name: "test", attributes: {}, children: [{ type: "text", value: "Autobot.Test.x" }] },
      ]),
    );
    expect(node.data.hProperties.dlabel).toBe("");
  });

  it("a non-claim container never lifts — its first paragraph is content", () => {
    const node = run(container("decision", [para("the argument's first paragraph.")]));
    expect(node.data.hProperties.dlabel).toBe("");
    expect(node.children.filter((c) => c.type === "paragraph")).toHaveLength(1);
  });
});
