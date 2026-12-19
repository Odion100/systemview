import { matchDirectiveLine } from "./docHash";

// HIS SCREENSHOT, 2026-12-19. A one-line callout holding a file chip rendered as PROSE — a literal
// `::callout[` with a live FILE chip inside it — because the label was matched with `[^\]]*` and
// stopped at the chip's own `]`. Micromark (the document path) balanced brackets and always had;
// this matcher, which the chat and the speech path read with, did not.

describe("a directive label holds nested brackets", () => {
  it("reads the WHOLE label when a chip sits inside it — the line from his screen", () => {
    const m = matchDirectiveLine("::callout[A one-line callout, with a chip like :file[src/shared/tagGrammar.js] inside it.]");
    expect(m).not.toBeNull();
    expect(m[2]).toBe("callout");
    expect(m[3]).toBe("A one-line callout, with a chip like :file[src/shared/tagGrammar.js] inside it.");
  });

  it("still reads a plain label", () => {
    expect(matchDirectiveLine("::callout[just words]")[3]).toBe("just words");
  });

  it("still reads a label beside an attribute bag", () => {
    const m = matchDirectiveLine("::callout[see :file[a/b.js] here]{tone=warn}");
    expect(m[3]).toBe("see :file[a/b.js] here");
    expect(m[4]).toBe("tone=warn");
  });

  it("still reads a directive with no label at all", () => {
    const m = matchDirectiveLine("::commit{sha=abc123}");
    expect(m[2]).toBe("commit");
    expect(m[3]).toBeUndefined();
    expect(m[4]).toBe("sha=abc123");
  });

  it("handles two chips in one label", () => {
    expect(matchDirectiveLine("::callout[:file[a.js] and :file[b.js]]")[3]).toBe(":file[a.js] and :file[b.js]");
  });

  it("an UNBALANCED bracket stays not-a-directive, so the jam is visible to whoever wrote it", () => {
    expect(matchDirectiveLine("::callout[never closed")).toBeNull();
  });

  it("a container opener with a nested chip in its label reads too", () => {
    const m = matchDirectiveLine(":::callout[see :file[a/b.js]]");
    expect(m[1]).toBe(":::");
    expect(m[3]).toBe("see :file[a/b.js]");
  });

  it("text after the label that is not a bag still refuses — the line is not a whole directive", () => {
    expect(matchDirectiveLine("::callout[a label] and then prose")).toBeNull();
  });
});
