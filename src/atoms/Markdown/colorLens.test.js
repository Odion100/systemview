import { colorParts, recolorAt, colorLensTree } from "./colorLens";

// The colour lens — the pure half. The policy under test is the one settled with him:
// literals (hex/rgb/hsl) light up anywhere; NAMED colours only where named:true (code spans
// and fences), because decorating the English word "red" in prose is noise.

describe("colorParts", () => {
  it("finds a hex literal in prose and tiles the string around it", () => {
    const parts = colorParts("the chip is #8e5aa8 in light mode");
    expect(parts).toHaveLength(3);
    expect(parts[0].text).toBe("the chip is ");
    expect(parts[1].color).toBe("#8e5aa8");
    expect(parts[1].parsed.hex).toBe("#8e5aa8");
    expect(parts[1].at).toBe(12);
    expect(parts[2].text).toBe(" in light mode");
  });

  it("finds rgb() and hsl() forms", () => {
    const parts = colorParts("rgb(142, 90, 168) then hsl(280, 30%, 50%)");
    const colors = parts.filter((p) => p.color);
    expect(colors.map((c) => c.color)).toEqual(["rgb(142, 90, 168)", "hsl(280, 30%, 50%)"]);
  });

  it("does NOT light up a named colour in prose — 'red' in a sentence is a word", () => {
    const parts = colorParts("the red button turned plum overnight");
    expect(parts).toEqual([{ text: "the red button turned plum overnight" }]);
  });

  it("lights up named colours when asked — the code-span policy", () => {
    const parts = colorParts("color: plum;", { named: true });
    const colors = parts.filter((p) => p.color);
    expect(colors).toHaveLength(1);
    expect(colors[0].color).toBe("plum");
  });

  it("returns one text part when nothing matches, and [] for empty", () => {
    expect(colorParts("no colours here")).toEqual([{ text: "no colours here" }]);
    expect(colorParts("")).toEqual([]);
  });

  it("does not bite a short hex out of a longer word of hex digits", () => {
    // the (?![0-9a-f]) guard — #8e5aa8ff must match whole, not as #8e5aa8 + "ff"
    const parts = colorParts("#8e5aa8ff");
    expect(parts.filter((p) => p.color).map((p) => p.color)).toEqual(["#8e5aa8ff"]);
  });
});

describe("recolorAt", () => {
  const doc = ["# palette", "chip is #8e5aa8 and hover is #8e5aa8 too", "footer"].join("\n");

  it("replaces the occurrence CLOSEST to the given column", () => {
    const out = recolorAt(doc, 2, 30, "#8e5aa8", "#6d3f85");
    expect(out.split("\n")[1]).toBe("chip is #8e5aa8 and hover is #6d3f85 too");
  });

  it("replaces the first when the column points at it", () => {
    const out = recolorAt(doc, 2, 9, "#8e5aa8", "#6d3f85");
    expect(out.split("\n")[1]).toBe("chip is #6d3f85 and hover is #8e5aa8 too");
  });

  it("refuses — null, document untouched — when the literal is not on that line", () => {
    expect(recolorAt(doc, 1, 1, "#8e5aa8", "#6d3f85")).toBeNull();
    expect(recolorAt(doc, 99, 1, "#8e5aa8", "#6d3f85")).toBeNull();
    expect(recolorAt(doc, 2, 9, "#ffffff", "#6d3f85")).toBeNull();
  });
});

describe("colorLensTree", () => {
  const text = (value, line, column) => ({
    type: "text",
    value,
    position: line ? { start: { line, column, offset: 0 } } : undefined,
  });
  const el = (tagName, children, properties = {}) => ({ type: "element", tagName, properties, children });

  it("wraps a prose literal in an addressed span", () => {
    const tree = { type: "root", children: [el("p", [text("chip is #8e5aa8 here", 4, 1)])] };
    colorLensTree(tree);
    const kids = tree.children[0].children;
    expect(kids.map((k) => k.type)).toEqual(["text", "element", "text"]);
    expect(kids[1].properties.dataSvColor).toBe("#8e5aa8");
    expect(kids[1].properties.dataSvLine).toBe("4");
    // "chip is " is 8 chars after column 1 → the literal starts at column 9
    expect(kids[1].properties.dataSvCol).toBe("9");
    expect(kids[1].children[0].value).toBe("#8e5aa8");
  });

  it("tracks lines INSIDE a multi-line text node", () => {
    const tree = { type: "root", children: [el("p", [text("first line\nthen #fff here", 7, 1)])] };
    colorLensTree(tree);
    const span = tree.children[0].children.find((k) => k.type === "element");
    expect(span.properties.dataSvLine).toBe("8");
    expect(span.properties.dataSvCol).toBe("6");
  });

  it("skips code and pre — the code component owns those, with its own policy", () => {
    const tree = {
      type: "root",
      children: [el("pre", [el("code", [text("#8e5aa8", 2, 1)])]), el("code", [text("#fff", 3, 1)])],
    };
    colorLensTree(tree);
    expect(tree.children[0].children[0].children[0].type).toBe("text");
    expect(tree.children[1].children[0].type).toBe("text");
  });

  it("a text node with no position still swatches, addressed line 0 — lens only, no write", () => {
    const tree = { type: "root", children: [el("p", [text("#fff", 0)])] };
    colorLensTree(tree);
    const span = tree.children[0].children[0];
    expect(span.properties.dataSvColor).toBe("#fff");
    expect(span.properties.dataSvLine).toBe("0");
  });

  it("leaves colourless prose alone", () => {
    const tree = { type: "root", children: [el("p", [text("nothing to see", 1, 1)])] };
    colorLensTree(tree);
    expect(tree.children[0].children).toEqual([text("nothing to see", 1, 1)]);
  });
});
