import { inlineParts } from "./inlineText";

const flat = (raw) => inlineParts(raw).map((line) => line.map((p) => p.strong ?? p.code ?? p.text));

describe("inlineParts — the small markdown an attribute can carry", () => {
  it("returns plain text untouched, as one line", () => {
    expect(flat("ran it, saw it")).toEqual([["ran it, saw it"]]);
  });

  it("pulls **bold** out of the surrounding text", () => {
    const parts = inlineParts("the tier is answered: **yes it does**, so it stays");
    expect(parts).toHaveLength(1);
    expect(parts[0].map((p) => p.strong).filter(Boolean)).toEqual(["yes it does"]);
    expect(parts[0].map((p) => p.text).filter(Boolean)).toEqual(["the tier is answered: ", ", so it stays"]);
  });

  it("pulls `code` out the same way", () => {
    expect(flat("spec at `specs/tests/x.json` now")).toEqual([["spec at ", "specs/tests/x.json", " now"]]);
  });

  it("A LITERAL BACKSLASH-N IS A BREAK — that is what an author writing in an attribute types", () => {
    expect(flat("first para\\n\\nsecond para")).toEqual([["first para"], [], ["second para"]]);
  });

  it("a real newline breaks too, for a note that was written across lines", () => {
    expect(flat("one\ntwo")).toEqual([["one"], ["two"]]);
  });

  it("IT IS NOT A MARKDOWN RENDERER — a heading, a list and a link stay literal", () => {
    expect(flat("# not a heading")).toEqual([["# not a heading"]]);
    expect(flat("- not a list")).toEqual([["- not a list"]]);
    expect(flat("[not](a-link)")).toEqual([["[not](a-link)"]]);
  });

  it("an unclosed marker is left alone rather than eating the rest of the sentence", () => {
    expect(flat("two ** stars but no close")).toEqual([["two ** stars but no close"]]);
  });

  it("nothing in, nothing out", () => {
    expect(inlineParts("")).toEqual([]);
    expect(inlineParts(undefined)).toEqual([]);
  });
});
