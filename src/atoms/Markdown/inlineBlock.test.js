import { INLINE_OWN, identOf, renderAs, asChip, canOpen } from "./inlineBlock";

// EVERY REGISTERED BLOCK HAS AN INLINE RENDERING — his ask, twice: *"there should be an inline. for.
// All interactive markdowns … that's how a lot of them just break too."* This is the seam that
// decides which of them draws the generic chip and what the chip says.
describe("which blocks keep a chip of their own", () => {
  test("the four that NAVIGATE are the four that keep their own component", () => {
    expect([...INLINE_OWN].sort()).toEqual(["file", "help", "ns", "ui"]);
  });

  // `report` is the measured one. The registry's `report` is the registration LEAF, so a
  // `:report[…]` in a document drew the lifecycle UI inside a sentence — the chat reaches its own
  // ReportLink through REF_BLOCKS and the document had nothing.
  test("report is NOT one of them — the registry name is the registration leaf", () => {
    expect(INLINE_OWN.has("report")).toBe(false);
  });
});

describe("what a chip says when it has no label", () => {
  test("a label always wins", () => {
    expect(identOf({ label: "the spec", attrs: { src: "x.js" } })).toBe("the spec");
  });

  test("with no label it falls to the most identifying attribute it carries", () => {
    expect(identOf({ attrs: { sha: "93b970e0", project: "systemview" } })).toBe("93b970e0");
    expect(identOf({ attrs: { src: "api/index.js" } })).toBe("api/index.js");
    expect(identOf({ attrs: { id: "c16" } })).toBe("c16");
  });

  test("src beats id — a path identifies a block better than its handle does", () => {
    expect(identOf({ attrs: { id: "c16", src: "api/index.js" } })).toBe("api/index.js");
  });

  test("an empty value is not an identity", () => {
    expect(identOf({ attrs: { src: "  ", id: "c16" } })).toBe("c16");
  });

  // A chip with nothing to say still renders — as its name alone. The blank is the thing this
  // replaces, so returning "" here must never become returning nothing at all.
  test("nothing identifying at all is empty, not a throw", () => {
    expect(identOf({})).toBe("");
    expect(identOf()).toBe("");
  });
});

// HIS OTHER HALF: *"something that makes it a link or embedding definitively."* Position is the
// default and this is the override.
describe("render= — the forced reading", () => {
  test("only link and embed are readings; anything else leaves position to decide", () => {
    expect(renderAs({ render: "link" })).toBe("link");
    expect(renderAs({ render: "EMBED" })).toBe("embed");
    expect(renderAs({ render: "chip" })).toBe(null);
    expect(renderAs({})).toBe(null);
    expect(renderAs()).toBe(null);
  });

  test("a leaf forced to link draws the chip; an inline forced to embed does not", () => {
    expect(asChip({ name: "commit", kind: "leaf", attrs: { render: "link" } })).toBe(true);
    expect(asChip({ name: "commit", kind: "inline", attrs: { render: "embed" } })).toBe(false);
  });

  test("a name with its own chip is never displaced by the generic one, forced or not", () => {
    expect(asChip({ name: "file", kind: "inline", attrs: {} })).toBe(false);
    expect(asChip({ name: "file", kind: "leaf", attrs: { render: "link" } })).toBe(false);
  });

  test("unforced, position decides exactly as it always did", () => {
    expect(asChip({ name: "commit", kind: "inline", attrs: {} })).toBe(true);
    expect(asChip({ name: "commit", kind: "leaf", attrs: {} })).toBe(false);
    expect(asChip({ name: "thread", kind: "container", attrs: {} })).toBe(false);
  });
});

// A BARE `:name` IN PROSE IS PROSE. remark-directive reads `:commit` with no bracket and no bag as
// a textDirective, so a sentence that quotes a directive by name arrives at the renderer looking
// like a block. Measured on this change's own account report: *"the record is:commit{sha=…"* — the
// closing brace lost to a line wrap — drew a chip with no subject. The grammar refuses the same
// shape on the way in; the renderer keeps the same rule (`Markdown.js`, the `bare` branch).
describe("the shape neither half treats as a block", () => {
  test("a directive with no label and no attributes is not a chip", () => {
    // asChip answers the weight; the renderer's `bare` guard is what returns it to prose. Both are
    // needed, and this pins the half that lives here: there is nothing for identOf to say.
    expect(identOf({ label: "", attrs: {} })).toBe("");
  });
});

// ─── THE LEAVES NEVER OPEN ──────────────────────────────────────────────────────────────────────
//
// `arc`, `rfc`, `gap` and `report` declare what a DOCUMENT is, from the top of that document. There
// is no document under a chip written somewhere else, so the panel would draw an identity for
// nothing — measured: `<gap id="G-80"/>` opened "G-80 · filed by ? · open ◦ rejected ◦ accepted",
// none of it true of G-80 and all of it looking authoritative.
describe("which chips may open their block", () => {
  test("the four registration leaves never open", () => {
    ["arc", "rfc", "gap", "report"].forEach((n) => expect(canOpen(n)).toBe(false));
  });

  test("a block that carries its own subject does open", () => {
    ["commit", "cmd", "test", "claim", "chart", "branch", "diff"].forEach((n) =>
      expect(canOpen(n)).toBe(true)
    );
  });
});
