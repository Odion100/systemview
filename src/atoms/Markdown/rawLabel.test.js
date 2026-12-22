import { rawLabelOf, rawLabelAt } from "./rawLabel";

// HIS SCREEN, 2026-12-22: a `<cmd>` written on one line inside an `<ask>` drew
// ":::cmd — no command in this block". The one-line pair form folds the body into the bracket
// label, and nothing read the label. These are the cases that have to survive the slice.
describe("a leaf's label, character for character", () => {
  test("the plain case — the command his message actually carried", () => {
    expect(rawLabelOf("::cmd[cd ~/Systemly/systemview/systemview-plugin && npm publish --otp=]")).toBe(
      "cd ~/Systemly/systemview/systemview-plugin && npm publish --otp=",
    );
  });

  // The whole reason this is a raw slice and not `labelOf`. Flattening the mdast spends every
  // markdown special in the label, and a glob is the common one.
  test("markdown specials survive — a glob keeps its asterisks and a name keeps its underscores", () => {
    expect(rawLabelOf('::cmd[grep -rn "x" src/**/*.js]')).toBe('grep -rn "x" src/**/*.js');
    expect(rawLabelOf("::cmd[node run_my_thing.js]")).toBe("node run_my_thing.js");
  });

  test("a nested directive inside the label does not cut it short", () => {
    expect(rawLabelOf("::callout[see :file[api/x.js] for the rest]")).toBe("see :file[api/x.js] for the rest");
  });

  test("the attribute bag after the label is not part of it", () => {
    expect(rawLabelOf('::cmd[yarn verify]{title="every suite"}')).toBe("yarn verify");
  });

  test("a leaf with no label has no label — never the rest of the line", () => {
    expect(rawLabelOf('::members{who="a|b"}')).toBe("");
    expect(rawLabelOf("")).toBe("");
  });

  // An unfinished label is an authoring mistake. Handing the block everything after the `[` would
  // give it a command the author never closed, which is worse than giving it nothing.
  test("an unclosed bracket yields nothing rather than a guess", () => {
    expect(rawLabelOf("::cmd[npm publish")).toBe("");
  });

  test("an empty label is empty, and that is not the same as absent", () => {
    expect(rawLabelOf("::cmd[]")).toBe("");
  });
});

describe("reading it off a node's own source span", () => {
  const source = "intro\n\n::cmd[npm test]\n\nmore\n";
  const node = { position: { start: { offset: 7 }, end: { offset: 22 } } };

  test("slices the node's span, not the whole document", () => {
    expect(rawLabelAt(source, node)).toBe("npm test");
  });

  test("a node with no offsets gives nothing rather than throwing", () => {
    expect(rawLabelAt(source, { position: { start: {}, end: {} } })).toBe("");
    expect(rawLabelAt(source, {})).toBe("");
    expect(rawLabelAt("", node)).toBe("");
  });
});
