import fs from "fs";
import path from "path";
import { parseClaims, claimsOf } from "./claims";

// A CLAIM WRITTEN AS A TAG PUTS ITS SENTENCE IN THE BODY, AND THE BAR USED TO SEE NONE OF THEM.
//
// His report, 2026-12-27: RFC-101 drew "no claims in this document yet" over seven marked claims.
// The cause was one missing branch — `directiveLabelAndBag` requires a `[` after the name, so
// `::::claim{…}` (what `<claim id=…>` with a body converts to) returned null and the whole
// document scanned as empty. Three of this repo's RFCs read ZERO: RFC-087, RFC-100, RFC-101.
//
// THE POPULATION IS EVERY RFC ON DISK, NOT A FIXTURE, and the count of files read is asserted —
// a sweep that silently reads nothing reports a clean zero and passes forever. The same shape
// that nearly produced a false all-clear on G-117.
const DIR = path.join(__dirname, "../../../RFCs");

// Tag openers on their own line. A `<claims/>` bar must not count: `[\s>]` after the name is what
// keeps `claim` from matching `claims`, the same discrimination the directive side makes with `{`.
const TAG_CLAIMS = (src) => (src.match(/^<claim[\s>]/gm) || []).length;

describe("the claims scan sees a claim whose statement is its body", () => {
  const files = fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => [f, fs.readFileSync(path.join(DIR, f), "utf8")])
    .filter(([, src]) => TAG_CLAIMS(src) > 0);

  it("reads a real population of tag-form documents, and says how big it is", () => {
    // Printed, not just asserted: the denominator is the half of a sweep that rots silently.
    // eslint-disable-next-line no-console
    console.log(`claims-scan sweep: ${files.length} RFCs carrying tag-form claims`);
    expect(files.length).toBeGreaterThanOrEqual(10);
  });

  it("never reports zero claims for a document that carries them — the defect he reported", () => {
    const zeros = files.filter(([, src]) => parseClaims(src).length === 0).map(([f]) => f);
    expect(zeros).toEqual([]);
  });

  it("counts at least the claim tags the file carries, in every one of them", () => {
    // `>=` and not `===` on purpose: a document may ALSO carry directive-form claims, and some
    // quote a claim in prose. Short is the failure this guards; over is a different question.
    const short = files
      .map(([f, src]) => [f, TAG_CLAIMS(src), parseClaims(src).length])
      .filter(([, tags, parsed]) => parsed < tags);
    expect(short).toEqual([]);
  });

  it("gives a bodied claim its sentence, so the row is not blank where the card has words", () => {
    const rfc101 = files.find(([f]) => f.startsWith("RFC-101"));
    expect(rfc101).toBeTruthy();
    const claims = parseClaims(rfc101[1]);
    expect(claims.length).toBe(7);
    // EVERY one of them, by name — a `.some()` here stays green after six of the seven break.
    claims.forEach((c) => {
      expect(c.id).toBeTruthy();
      expect(c.statement.length).toBeGreaterThan(20);
    });
    // The marks the host derives from the same bytes: 6 met, 1 unmet, all contractual, 6 spec'd.
    const view = claimsOf(rfc101[1]);
    expect({ total: view.total, met: view.met, unmet: view.unmet, specd: view.specd }).toEqual({
      total: 7,
      met: 6,
      unmet: 1,
      specd: 6,
    });
  });

  it("does not mistake the `<claims/>` bar for a claim", () => {
    const src = "<claims/>\n\n<claim id=\"c-x\">\nA user gets a thing.\n</claim>\n";
    const got = parseClaims(src);
    expect(got.length).toBe(1);
    expect(got[0].id).toBe("c-x");
  });

  it("still reads a claim whose body opens with a proof as having NO statement, loudly", () => {
    // The renderer draws "NO STATEMENT" for exactly this shape. The scan must agree with the
    // picture rather than inventing a sentence out of the proof block.
    const src = '<claim id="c-y" kind="contractual">\n<cmd>\nls\n</cmd>\n</claim>\n';
    const got = parseClaims(src);
    expect(got.length).toBe(1);
    expect(got[0].statement).toBe("");
  });
});
