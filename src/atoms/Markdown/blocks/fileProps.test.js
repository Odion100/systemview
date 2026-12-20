import { fileProps, fileSpec } from "./fileProps";

// THE TAUGHT FORM RENDERED AN EMPTY CHIP. `agents/AGENTS.md` teaches `<file src="cli/stage.js"/>`
// 22 times; both readers take `label || attrs.path`. Found by the attribute diff, not by reading
// the component — a component that renders what it reads looks correct in isolation.

describe("a file reference names its file from either door", () => {
  it("src= becomes path=, which is what both readers take", () => {
    expect(fileProps({ attrs: { src: "cli/stage.js#L43-52" } }).attrs.path).toBe("cli/stage.js#L43-52");
  });

  it("path= wins when a document somehow carries both — the explicit one is not overwritten", () => {
    const out = fileProps({ attrs: { src: "wrong.js", path: "right.js" } });
    expect(out.attrs.path).toBe("right.js");
    expect(out.attrs.src).toBe("wrong.js");
  });

  it("everything else on the props is carried through untouched", () => {
    const out = fileProps({ kind: "inline", label: "", attrs: { src: "a.js", project: "buAPI" } });
    expect(out.kind).toBe("inline");
    expect(out.attrs.project).toBe("buAPI");
  });

  it("a reference with no src is returned as it came, not rebuilt", () => {
    const props = { attrs: { path: "a.js" } };
    expect(fileProps(props)).toBe(props);
  });

  it("no attrs at all is not a crash", () => {
    expect(() => fileProps()).not.toThrow();
    expect(fileSpec()).toBe("");
  });

  // THE IMAGE TEST READ ONLY THE LABEL, so a .png arriving by attribute reached the file embed
  // instead of the image viewer — the same miss one layer down.
  it("the spec reads the label first, then the path — so an attribute-only image is still an image", () => {
    expect(fileSpec({ label: "shot.png" })).toBe("shot.png");
    expect(fileSpec(fileProps({ attrs: { src: "shot.png" } }))).toBe("shot.png");
    expect(fileSpec({ label: "  a.js  " })).toBe("a.js");
  });
});
