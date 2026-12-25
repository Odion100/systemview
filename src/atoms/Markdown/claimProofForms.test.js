import fs from "fs";
import { parseClaims, claimsOf } from "./claims";

// HIS REPORT, 2026-12-22: *"experiential claim… the proofs have a document in it… says there's no
// proof… and I checked it off."*
//
// THE WINDOW AND THE HOST DISAGREED ABOUT ONE DOCUMENT, which is the single thing
// `systemview-plugin/claimKinds` exists to prevent. The host asks the PARSER which blocks sit
// inside the claim, and the parser reads the tag form and the colon form equally and does not care
// where on the line a block begins. The window read raw LINES with `^\s*::name` — so a claim whose
// shown evidence is written `… pressed in <file>reports/…</file> Walk 2` was proved on one side and
// unproved on the other, and the unproved side is the one he was looking at.
// THE FIXTURES SPEAK THE COLON SPACE, because that is what `parseClaims` is fed: the window
// translates a tag-form document before any of these matchers run (`unfenced`), and the translation
// is where the decisive detail lives — a tag written MID-SENTENCE becomes a one-colon CHIP.
const claim = (body, attrs = "kind=experiential state=met by=you") => `:::claim[a statement]{${attrs}}\n${body}\n:::\n`;

describe("the proof a claim carries, in either form and anywhere on the line", () => {
  const proved = (src) => parseClaims(src)[0].proved;

  // HIS SHAPE, EXACTLY: a tag written mid-sentence, which the translation makes a ONE-COLON chip.
  // The matcher asked for two colons, so the evidence was invisible to the window and plain to the
  // host — one document, two answers.
  it("counts an inline CHIP sitting mid-sentence — the exact shape he wrote", () => {
    expect(proved(claim("body, our domain, read and pressed in :file[reports/MAIL-REAL-PROVIDER-WALK.md] Walk 2"))).toBe(true);
  });

  it("counts an embed alone on its line", () => {
    expect(proved(claim("::file[reports/x.md]"))).toBe(true);
  });

  it("counts the untranslated tag form too, for a caller holding raw lines", () => {
    expect(proved(claim("<file>reports/x.md</file>"))).toBe(true);
  });

  // THE KIND HERE IS DELIBERATE AND IT CHANGED — G-117. This read `kind=experiential` (the fixture
  // default) and passed, because the old predicate let an experiential claim be discharged by the
  // spec blocks. That was the defect. The SUBJECT of this test is the FORM — can the line reader see
  // a container block at all — so it asks a kind that genuinely accepts one.
  it("still counts a container block in the fold", () => {
    expect(proved(claim('::::run{title="x"}\n- Api.thing({ })\n::::', "kind=behavioural state=met by=you"))).toBe(true);
  });

  // THE RULE THAT REPLACED IT, stated where somebody reading the form tests will meet it: the fold
  // may CONTAIN a spec and the spec does not DISCHARGE the claim. Same container, same form, read
  // perfectly well — and it pays nothing, because a command exiting is not a human having looked.
  it("G-117 · a container spec in an EXPERIENTIAL fold is read and still does not pay", () => {
    expect(proved(claim('::::run{title="x"}\n- Api.thing({ })\n::::'))).toBe(false);
    expect(proved(claim("::cmd[yarn verify]"))).toBe(false);
    expect(proved(claim('::::run{title="x"}\n- Api.thing({ })\n::::\n::file[reports/x.md]'))).toBe(true);
  });

  it("is not fooled by prose that merely says the words", () => {
    expect(proved(claim("the file is interesting and so is the run of it"))).toBe(false);
    expect(proved(claim("see: file paths are listed below"))).toBe(false);
  });

  it("is not fooled by a longer name that starts the same way", () => {
    expect(proved(claim("<filename>x</filename>"))).toBe(false);
    expect(proved(claim("a profile[0] reference"))).toBe(false);
  });

  // THE KINDS STILL DIFFER — reading both forms must not blur what each kind accepts.
  it("a CONTRACTUAL claim is still not proved by something merely shown", () => {
    expect(proved(claim(":file[reports/x.md]", "kind=contractual state=met by=you"))).toBe(false);
    expect(proved(claim("proven by :test[Api.thing] in the fold", "kind=contractual state=met by=you"))).toBe(true);
  });

  it("a BEHAVIOURAL claim takes a cmd, and still not a picture", () => {
    expect(proved(claim("::cmd[yarn verify]", "kind=behavioural state=met by=you"))).toBe(true);
    expect(proved(claim(":image[shot.png]", "kind=behavioural state=met by=you"))).toBe(false);
  });
});

// AND THE DOCUMENT HE WAS ACTUALLY LOOKING AT — read off disk, so this is the report and not a
// reconstruction of it. Skipped rather than failed if buAPI is not on this machine: a test that
// depends on a sibling repo must not go red for being run somewhere else.
const RFC = "/Users/odionedwards/buAPI/RFCs/045-email-transport-and-the-token-collection.md";
const haveIt = fs.existsSync(RFC);
(haveIt ? describe : describe.skip)("buAPI RFC-045, the claim he pressed", () => {
  it("c-sendemail-is-the-one-door reads PROVED and MET, as the host already read it", () => {
    const src = fs.readFileSync(RFC, "utf8");
    const one = parseClaims(src).find((c) => c.id === "c-sendemail-is-the-one-door");
    expect(one).toBeTruthy();
    expect(one.kind).toBe("experiential");
    expect(one.proved).toBe(true);
    expect(claimsOf(src).met).toBeGreaterThan(0);
  });
});
