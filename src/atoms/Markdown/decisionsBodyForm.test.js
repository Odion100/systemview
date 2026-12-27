import fs from "fs";
import path from "path";
import { parseDecisions } from "./decisions";

// THE SAME MISSING BRANCH THE CLAIMS BAR HAD, one surface over. `<decision>` and `<question>`
// carry their text as a body, so they convert to `:::decision{…}` with no `[label]` — and the
// label-requiring walker returned null on every one of them.
//
// Smaller than the claims case and measured rather than assumed: of 184 openers across this
// repo's 164 markdown documents, 174 carry a label and TEN do not. Those six documents
// UNDERCOUNTED; none read zero. Recorded because "smaller" is a fact about blast radius, not a
// reason the roll-up gets to be wrong.
//
// NO STATEMENT IS LIFTED HERE, DELIBERATELY — `directives.js` lifts a first paragraph onto the
// label for `claim` and for nothing else, so a bodied decision renders its body as content. A
// scan that invented a label would disagree with the picture on screen, which is the one thing
// these scanners must never do.
const ROOT = path.join(__dirname, "../../..");
const ROOTS = ["RFCs", "reports", "gaps", "arcs", "docs"].map((d) => path.join(ROOT, d));

const walk = (d, out = []) => {
  if (!fs.existsSync(d)) return out;
  fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith(".md")) out.push(p);
  });
  return out;
};

const TAG_DECISIONS = (src) => (src.match(/^<decision[\s>]/gm) || []).length;

describe("the decisions scan sees a decision whose text is its body", () => {
  it("reads a label-less decision, and its questions", () => {
    const src = [
      "<decision id=\"d-where-it-lives\" state=\"decided\">",
      "The package lives in the hub, not the window.",
      "",
      "<question id=\"q-one\" answer=\"hub\">hub or window</question>",
      "<question id=\"q-two\">who consumes it</question>",
      "</decision>",
      "",
    ].join("\n");
    const got = parseDecisions(src);
    expect(got.length).toBe(1);
    expect(got[0].id).toBe("d-where-it-lives");
    // Question-driven: one of the two picks is unanswered, so the block reads open whatever
    // `state=` says. That derivation only runs if the questions were seen at all.
    expect(got[0].picks.total).toBe(2);
    expect(got[0].picks.open).toBe(1);
  });

  it("counts at least the decision tags each document carries", () => {
    const files = ROOTS.flatMap((r) => walk(r))
      .map((f) => [path.basename(f), fs.readFileSync(f, "utf8")])
      .filter(([, src]) => TAG_DECISIONS(src) > 0);
    // eslint-disable-next-line no-console
    console.log(`decisions sweep: ${files.length} documents carrying decision tags`);
    expect(files.length).toBeGreaterThanOrEqual(5);
    const short = files
      .map(([f, src]) => [f, TAG_DECISIONS(src), parseDecisions(src).length])
      .filter(([, tags, parsed]) => parsed < tags);
    expect(short).toEqual([]);
  });

  it("reads a bare `<decision>` with no attributes at all — RFC-090 carries one", () => {
    const got = parseDecisions(":::decision\nWhether to delete the shims in one pass.\n:::\n");
    expect(got.length).toBe(1);
    expect(got[0].state).toBe("open");
  });

  it("does not mistake a labelled decision for a bodied one", () => {
    const got = parseDecisions("::decision[hub or window]{id=d-x state=decided}\n");
    expect(got.length).toBe(1);
    expect(got[0].question).toBe("hub or window");
  });
});
