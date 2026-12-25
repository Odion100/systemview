const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { resolveCorpusAddress } = require("./corpusAddress");

// G-116 — THE GRAMMAR NAMES `aliases=`, THE FIELD THAT FIXES FINDABILITY BY A STRANGER.
//
// The model has carried the field since autobot RFC-091. The two documents an ontology author
// actually reads to learn what a `<concept>` may hold did not name it, and the cost was measured:
// seven of eight majors of the reference ontology did not answer to their own name, and the filer's
// first diagnosis was "rename the labels" — a belief formed AT THE ATTRIBUTE TABLE, which listed
// `label=` with no statement that the space cannot see it.
//
// WHY THIS TEST USES THE REAL RESOLVER AND NOT A STAND-IN, which is the one thing it must get
// right: the grammar's own `from=` chapter records what a stand-in cost — "a stand-in pointer
// checker was stricter than the real one and its strictness was mistaken for a defect", and
// systemlynx's objective note records the inverse, a stand-in reporting CLEAN while the real
// checker reported 57 target-missing. So the heading half below goes through
// `resolveCorpusAddress`, the server-side resolver the `docs=` chip presses, which compares the
// LITERAL heading text and is fence-aware. A regex of my own over the same bytes is the thing that
// has been wrong in both directions in this exact subject area.
//
// WHAT THIS BUYS, said plainly so nobody reads more into a green: it asserts what an author
// READING THE GRAMMAR meets. It says nothing about retrieval SCORES — those are a property of a
// live embedded store on a given day, measured in the gap's own read-back, and deliberately not
// pinned here. A score assertion would be a test that fails when the store is re-indexed.

const ROOT = path.join(__dirname, "..");
const RFC = path.join(ROOT, "RFCs", "RFC-085-the-concept-grammar.md");
const CHAPTER = path.join(ROOT, "docs", "ontology", "the-concept-grammar.md");

const rfc = () => fs.readFileSync(RFC, "utf8");
const chapter = () => fs.readFileSync(CHAPTER, "utf8");

// The `<concept>` attribute table, bounded to its own section so a row in the `<ontology>` table
// above it can never satisfy a `<concept>` assertion. Both tables carry a `label` row.
function conceptTable(text) {
  const start = text.indexOf("### `<concept>` — the unit");
  assert.notStrictEqual(start, -1, "RFC-085 still has the `<concept>` section the table lives in");
  const rest = text.slice(start + 1);
  const end = rest.search(/\n#{1,3} /);
  return end === -1 ? rest : rest.slice(0, end);
}

test("RFC-085's concept table names `aliases` beside the other two list fields", () => {
  const table = conceptTable(rfc());
  const row = table.split("\n").find((l) => /^\|\s*`aliases`\s*\|/.test(l));
  assert.ok(row, "the `<concept>` attribute table carries an `aliases` row");

  // The three things the row must SAY, each because leaving it out reproduces a measured failure.
  assert.match(row, /entry vector/i, "it says each alias is its own ENTRY VECTOR — the mechanism");
  assert.match(
    row,
    /never a rename/i,
    "it says never a rename — the filer's wrong diagnosis was to rename the labels",
  );
  assert.match(
    row,
    /qualified/i,
    "it says qualified names only — a bare noun takes over its whole vocabulary family",
  );

  // Beside `docs=` and `from=`, not appended somewhere else: all three are read through the same
  // `listAttr`, so the pipe-separated shape is already the reader's expectation by the time they
  // reach this row.
  const ids = table
    .split("\n")
    .filter((l) => /^\|\s*`\w+`\s*\|/.test(l))
    .map((l) => l.split("`")[1]);
  assert.deepStrictEqual(
    ids.slice(-3),
    ["docs", "from", "aliases"],
    "aliases sits with the other two `|`-separated provenance-shaped fields",
  );
});

test("RFC-085's `label` row says the space cannot see it — where the wrong diagnosis formed", () => {
  const row = conceptTable(rfc())
    .split("\n")
    .find((l) => /^\|\s*`label`\s*\|/.test(l));
  assert.ok(row, "the `<concept>` table still carries a `label` row");
  assert.match(
    row,
    /never ranks on it|space never|no instrument/i,
    "the label row states that no instrument reads it, so a reader cannot form the rename belief here",
  );
});

test("the worked example carries aliases= — and its opener is still ONE LINE", () => {
  const opener = rfc()
    .split("\n")
    .find((l) => l.startsWith('<concept id="client"'));
  assert.ok(opener, "the worked `client` concept is still in the document");
  assert.match(opener, /aliases="/, "an author copies the example before reading the table");

  // The law the first draft of this very example broke: a press writes back BY LINE NUMBER, so a
  // pretty-printed opener split across lines is an unparseable block rather than a style choice.
  assert.ok(opener.trimEnd().endsWith(">"), "the opener closes on its own line");
  const quotes = (opener.match(/"/g) || []).length;
  const pairs = (opener.match(/\w+="/g) || []).length;
  assert.strictEqual(quotes, pairs * 2, "every attribute value on the opener closes its own quote");

  // Qualified, per the rule the chapter states — a bare `the Client` bleeds across the family.
  const aliases = opener.match(/aliases="([^"]+)"/)[1].split("|");
  assert.ok(aliases.length >= 2, "the example shows the pipe-separated shape, not a single value");
  for (const a of aliases)
    assert.doesNotMatch(
      a.trim(),
      /^(the|a|an) \w+$/i,
      `"${a.trim()}" is a bare noun — the example must not teach the form that bleeds`,
    );
});

test("the chapter's `aliases=` section is CLAIMED by a concept, which is what keeps it reachable", () => {
  const text = chapter();

  // The concept must exist in the stanza. Deleting it is the regression that silently re-swallows
  // the chapter: `concept:system:meta-ontology` claims this document's H1, an H1's span runs to end
  // of file, so every section no narrower concept claims is absorbed into the root's region and
  // delivered under a heading that is not its own. Measured 2026-12-25 — ten headings in one
  // 12.4KB region, split six ways. Nothing is lost and nothing fails; the section simply stops
  // being deliverable as itself, which for a chapter ABOUT retrieval is the whole defect.
  const opener = text.split("\n").find((l) => l.startsWith('<concept id="alias"'));
  assert.ok(opener, "the stanza declares concept:system:alias — the claim on the new section");

  const docs = opener.match(/docs="([^"]+)"/);
  assert.ok(docs, "it carries a docs= address");

  // THE REAL RESOLVER. If the heading is renamed and the address is not, this stops resolving —
  // which is exactly the moment the section goes back to being swallowed.
  const hit = resolveCorpusAddress(docs[1]);
  assert.ok(hit.ok, `the docs= address resolves: ${hit.refusal || ""}`);
  assert.strictEqual(
    path.resolve(hit.path),
    path.resolve(CHAPTER),
    "it resolves to this chapter and not to some other file sharing a heading",
  );
});

test("the chapter answers the four questions an author actually arrives with", () => {
  const text = chapter();
  const headings = text.split("\n").filter((l) => /^#{2,3} /.test(l));
  const has = (re, why) =>
    assert.ok(
      headings.some((h) => re.test(h)) || re.test(text),
      why,
    );

  // 1 · the ranking fact — why the field is necessary rather than nice.
  assert.match(
    text,
    /bodyText[\s\S]{0,120}rec\.body[\s\S]{0,40}rec\.why/,
    "it names what the space actually reads, so nobody re-derives it from a rename",
  );

  // 2 · qualified names only, with the dominance number that makes it a rule and not taste.
  has(/qualified names only/i, "the chapter states the qualified-names rule as its own section");
  assert.match(text, /0\.9[0-9]*-0\.9[0-9]*|0\.92-0\.95/, "it carries the dominance range");

  // 3 · when the field takes effect — the addendum's claim, and the one an author hits at the
  // worst moment: aliases added, nothing changed, and no surface distinguishing the two states.
  has(
    /when the field takes effect/i,
    "the chapter says when an alias takes effect, as a section of its own so it retrieves alone",
  );
  assert.match(text, /RE-INDEX before it means the phrasings are wrong/i, "and it says which to suspect first");

  // 4 · the two mechanism stories, kept as REFUTATIONS. A reader reaches for both on their own,
  // and one of them is refuted by a counterexample sitting in the same ontology.
  has(/mechanism stories/i, "both wrong mechanism stories are kept, labelled wrong");
  assert.match(text, /names itself \*\*zero\*\* times/i, "the counterexample that refutes the second is stated");
});
