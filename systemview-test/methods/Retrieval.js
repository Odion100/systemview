// RETRIEVAL, ON THE CHANGE LOOP — and it exists because an excuse turned out to be laziness.
//
// Three claims in RFC-075 are about an agent ASKING the store and getting the right chapter back
// (c10, c11, c20). Every one of them carried the same note: *"context() has no door a saved spec
// can call, so that half was verified live after indexing"* — and that sentence was wrong twice.
//
// Wrong the first way: a door DOES exist. The shell service publishes `Docs.search`, and it answers
// the exact query c10 names at 0.737 on the right chunk. But a spec hung on it is red whenever the
// Electron shell is down, which makes it the confirming half rather than a change-loop defence.
//
// Wrong the second way, and this is the one worth learning from: **retrieval has a structural
// precondition that needs no store at all.** A query reaches a chapter only if the chapter's subject
// lands in ONE chunk, under a heading that names it, inside a corpus root that covers the file. All
// three of those are computable from the file on disk — by the REAL chunker, `chunkMarkdown` in
// autobot's `electron/agents/docs.cjs`, which is CommonJS and requires clean. No shell, no vector
// store, no network: it rides the loop.
//
// So the honest split is: this module defends "the chapter is RETRIEVABLE" durably, and the live
// `Docs.search` call is what he presses to see it actually retrieved. Two halves, both real, and
// the thing that was called unassertable was assertable the whole time by a different instrument.
//
// Same rule as `Claims.js`: real values out, no comparison that answers the spec's question.
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const REPO = path.resolve(__dirname, "..", "..");

// THE NODE --TEST DOOR — the same adapter contract `methods/Window.js` established for jest and
// `methods/Corpora.js` mirrors: run the real suite over the narrowest path, assert the NAMED cases,
// NEVER a count. A count says "fourteen passed" and goes green when somebody deletes the one case a
// claim rested on; a name says the claim lost its defence BY NAME.
//
// Separate from `Corpora.js`'s `jest()` because the runners are different — these are `api/` specs
// run by `node --test`, whose non-TTY reporter is TAP. Parsing TAP rather than asking for JSON is
// deliberate: `ok <n> - <name>` is the one line shape that has not moved across Node versions here.
function nodeTest(relFile) {
  const res = spawnSync(process.execPath, ["--test", relFile], {
    cwd: REPO,
    env: { ...process.env, CI: "true" },
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    timeout: 120000,
  });
  const out = String(res.stdout || "");
  const cases = {};
  for (const line of out.split("\n")) {
    const m = /^\s*(not ok|ok)\s+\d+\s+-\s+(.+?)\s*$/.exec(line);
    if (m) cases[m[2]] = m[1] === "ok" ? "passed" : "failed";
  }
  const total = Object.keys(cases).length;
  if (!total)
    // "NO NAMED CASES" IS NOT "NOTHING FAILED" — a runner that did not start must never read as a
    // clean suite, which is the whole lesson of a proof that did not run being taken for a pass.
    return { ok: false, why: (res.stderr || (res.error && res.error.message) || "no TAP from node --test").slice(-400), cases: {} };
  const failed = Object.values(cases).filter((s) => s === "failed").length;
  return { ok: failed === 0, tests: total, failed, cases };
}

const passed = (run, fragment) =>
  Object.entries(run.cases).some(([name, status]) => name.includes(fragment) && status === "passed");
const DOCS = "/Users/odionedwards/autobot/electron/agents/docs.cjs";
const CONCEPTS = "/Users/odionedwards/autobot/electron/agents/concepts.cjs";

// THE SPANS — a document's own stanza, turned into the claim-on-a-heading shape `chunkMarkdown`
// takes. THE LIVE INDEXER DOES THIS AND THIS MODULE DID NOT, which made every answer it gave about
// a stanza-carrying document an answer about a different world (G-116, measured 2026-12-25):
// `docs.cjs` calls `stanzaOf` and passes the result as spans, so a concept's `docs=` CLAIMS its
// heading and consecutive sections claimed by one concept MERGE into a single region. Without
// spans, `regionsOf` returns one region per section — every heading cut on its own, which is a
// cleaner picture than the truth and never wrong in a way anybody notices.
//
// MEASURED, both readings, on `docs/ontology/the-concept-grammar.md`: 22 chunks with every heading
// its own, against 16 with TEN headings merged into one region under a heading that is not theirs.
// The module's header says it defends "the chapter is RETRIEVABLE" durably; defending the
// unstanza'd cut is defending the wrong thing, confidently.
async function spansOf(text) {
  let stanzaOf;
  try {
    ({ stanzaOf } = require(CONCEPTS));
  } catch {
    return null; // NULL IS NOT [] — no stanza reader reachable must not read as "no stanza"
  }
  const stanza = await stanzaOf(String(text || ""), { home: "spec" });
  if (!stanza || !Array.isArray(stanza.concepts) || !stanza.concepts.length) return [];
  return stanza.concepts.map((c) => ({
    concept: `concept:${c.scope}:${c.id}`,
    headings: (c.docs || []).map((d) => String(d).split("#")[1]).filter(Boolean),
  }));
}

module.exports = {
  // THE REAL CHUNKER on a real file, cut THE WAY THE LIVE INDEXER CUTS IT — with the document's own
  // stanza as spans. Returns every chunk the corpus would produce: its heading path, the concept
  // that claimed it, what that claim COVERS, its size and its text.
  //
  // `spans: false` asks the other question on purpose — the cut a document with no stanza would
  // get. Both readings are real and they are not the same question, so both are reported rather
  // than one being chosen; `unstanzad` below is the count the old version of this method returned.
  async chunksOf({ path: rel, project, spans = true } = {}) {
    if (!rel) return { ok: false, error: "path is required (repo-relative)" };
    const root = project ? String(project) : REPO;
    const abs = path.isAbsolute(rel) ? rel : path.join(root, String(rel));
    let text;
    try {
      text = fs.readFileSync(abs, "utf8");
    } catch (err) {
      return { ok: false, path: rel, error: String((err && err.message) || err) };
    }
    let chunkMarkdown;
    try {
      ({ chunkMarkdown } = require(DOCS));
    } catch (err) {
      // "COULD NOT CHUNK" IS NOT "NO CHUNKS" — the same scar the store carries. An empty list here
      // would read as "this file produces nothing", which is a finding about the document rather
      // than about a missing dependency.
      return { ok: false, path: rel, error: `chunker unreachable: ${String((err && err.message) || err)}` };
    }
    const sp = spans ? await spansOf(text) : null;
    if (spans && sp === null)
      return { ok: false, path: rel, error: "stanza reader unreachable — cannot say how this file is really cut" };
    // PROBED, not assumed: a chunk is `{ headingPath: string[], text, line, part }` — `part` is
    // null unless the subject was split, which is the field that says a heading owns more than one
    // chunk. Guessing this shape cost one red probe, which is the cheapest place to be wrong.
    // `concept` and `covers` only appear on a region a concept claimed, which is why they are
    // normalised to null here rather than left undefined.
    const toRow = (c, i) => ({
      n: i,
      line: c.line,
      part: c.part === undefined ? null : c.part,
      headingPath: (Array.isArray(c.headingPath) ? c.headingPath : [c.headingPath]).filter(Boolean).join(" › "),
      concept: c.concept || null,
      covers: c.covers ? String(c.covers).split("|") : null,
      chars: String(c.text || "").length,
      text: String(c.text || ""),
    });
    const chunks = chunkMarkdown(text, sp && sp.length ? { spans: sp } : {}).map(toRow);
    const out = { ok: true, path: rel, spans: !!(sp && sp.length), count: chunks.length, chunks };
    // THE OTHER READING, ALWAYS REPORTED when a stanza is in play — the difference between the two
    // IS the swallow, and a reader who sees only one number cannot see it at all.
    if (sp && sp.length) out.unstanzad = chunkMarkdown(text).length;
    return out;
  },

  // ONE CHUNK, BY ITS HEADING — the shape a claim about retrieval actually wants. Returns the
  // chunk's own text and size so the spec can assert on the words; `matches` is how many chunks
  // carry that heading, which is the number that says whether the subject got split.
  async chunkByHeading({ path: rel, heading, project, spans = true } = {}) {
    const all = await module.exports.chunksOf({ path: rel, project, spans });
    if (!all.ok) return all;
    if (!heading) return { ok: false, error: "heading is required" };
    const needle = String(heading).toLowerCase();
    const hits = all.chunks.filter((c) => c.headingPath.toLowerCase().includes(needle));

    // OWNS ITS CHUNK vs MERELY APPEARS IN ONE, and the two were conflated until G-116. A heading
    // whose text is CONTAINED in a chunk's path can be the path's own LEAF — the chunk is that
    // section — or it can be an ancestor, or it can be absent from the path entirely while the
    // section's prose sits inside somebody else's region. Only the first means a query can reach
    // the subject as itself. `covers` is what names the third case: a merged region lists every
    // heading it absorbed, and a swallowed section appears there and nowhere else.
    const leafIs = (c) => {
      const parts = c.headingPath.split(" › ");
      return String(parts[parts.length - 1] || "").toLowerCase().includes(needle);
    };
    const owned = hits.filter(leafIs);
    const swallower = all.chunks.find(
      (c) => !leafIs(c) && (c.covers || []).some((h) => String(h).toLowerCase().includes(needle)),
    );

    return {
      ok: true,
      path: rel,
      heading,
      spans: all.spans,
      // `matches` is the number that matters: ONE means the subject owns a chunk of its own, which
      // is the structural precondition for a query reaching it. More than one means it was split —
      // which for a CLAIMED region is concept-completeness rather than a defect, because the parts
      // carry `span: {part, of}` and a reader can tell the rest exists.
      matches: owned.length,
      // ABSENT IS NOT THE SAME AS SWALLOWED, so the two answers are different fields. `matches: 0`
      // with a `swallowedUnder` says the prose is indexed and undeliverable as itself; `matches: 0`
      // with none says the heading is not in this file at all.
      swallowedUnder: swallower ? swallower.headingPath : null,
      claimedBy: owned.length ? owned[0].concept : swallower ? swallower.concept : null,
      headingPath: owned.length ? owned[0].headingPath : null,
      line: owned.length ? owned[0].line : 0,
      part: owned.length ? owned[0].part : null,
      chars: owned.length ? owned[0].chars : 0,
      text: owned.length ? owned[0].text : "",
      // The loose reading the previous version of this method returned, kept so a caller that was
      // asking the containment question still gets its number instead of a silent change of meaning.
      containing: hits.length,
    };
  },

  // G-116'S DEFENCE — the grammar an author reads actually names `aliases=`, and the chapter that
  // teaches it is REACHABLE AS ITSELF. Two halves, deliberately in one method because a green on
  // either alone is the gap: the field named in a chapter nobody can be delivered is the swallow,
  // and a reachable chapter that stopped naming the field is the original defect returning.
  //
  // The document half asserts NAMED cases off the real `api/` spec rather than re-reading the
  // markdown here — one source of truth, and the spec uses the server-side `resolveCorpusAddress`
  // rather than a regex of its own, because a stand-in checker has been wrong in BOTH directions in
  // this exact subject area (the grammar's own `from=` chapter records one, systemlynx's objective
  // note the other).
  async grammarNamesTheAliasField() {
    const run = nodeTest("api/grammarNamesAliases.test.js");
    const CHAPTER_REL = "docs/ontology/the-concept-grammar.md";
    const H2 = "`aliases=` — the phrasings a stranger would search";
    const WHEN = "When the field takes effect";

    const chapter = await module.exports.chunkByHeading({ path: CHAPTER_REL, heading: H2 });
    const when = await module.exports.chunkByHeading({ path: CHAPTER_REL, heading: WHEN });

    return {
      suiteProducedResults: (run.tests || 0) > 0,
      failed: run.failed || 0,
      whyNot: run.why || "",

      // THE DOCUMENT HALF — what an author working only from the grammar meets.
      tableNamesAliasesBesideTheOtherListFields: passed(run, "names `aliases` beside the other two list fields"),
      tableSaysTheSpaceCannotSeeTheLabel: passed(run, "says the space cannot see it"),
      workedExampleCarriesItOnOneLine: passed(run, "carries aliases= — and its opener is still ONE LINE"),
      chapterAnswersTheFourQuestions: passed(run, "answers the four questions an author actually arrives with"),
      sectionIsClaimedByAConcept: passed(run, "is CLAIMED by a concept, which is what keeps it reachable"),

      // THE REACH HALF — cut the way the LIVE indexer cuts it, stanza and all. `swallowedUnder`
      // being null is the assertion that matters: a non-null value means the prose is indexed and
      // undeliverable as itself, which is the state this chapter shipped in for its first hour.
      chapterOwnsItsOwnChunks: (chapter.matches || 0) > 0,
      chapterIsNotSwallowed: chapter.swallowedUnder === null,
      chapterClaimedByTheAliasConcept: chapter.claimedBy === "concept:system:alias",
      // The addendum's own section, asked separately — it is the paragraph an author hits at the
      // worst moment, so being inside the chapter's covered span is what the second claim rests on.
      //
      // ABSORBED INTO ITS OWN PARENT IS NOT A SWALLOW, and writing this assertion the lazy way is
      // how I found that out: `swallowedUnder === null` read FALSE here and the measurement was
      // right. An H3 inside a claimed H2's span is delivered as part of that concept's region,
      // carrying `span: {part, of}` so a reader knows the rest exists — which is
      // concept-completeness working, the opposite of the defect. The defect is absorption under a
      // heading belonging to a concept that is not about this material, so THAT is what to assert:
      // whatever absorbed it must be this chapter.
      whenItTakesEffectIsCoveredByTheSameConcept: when.claimedBy === "concept:system:alias",
      whenItTakesEffectRidesItsOwnChapter:
        (when.matches || 0) > 0 || String(when.swallowedUnder || "").includes("`aliases=`"),

      // REPORTED, NEVER ASSERTED — the two cuts side by side. Their difference IS the swallow, and
      // a reader who sees one number cannot see it at all. These move when the document is edited,
      // so a spec that pinned them would redden on prose nobody broke.
      liveChunks: chapter.ok ? (await module.exports.chunksOf({ path: CHAPTER_REL })).count : 0,
      unstanzadChunks: chapter.ok ? (await module.exports.chunksOf({ path: CHAPTER_REL })).unstanzad || 0 : 0,
      cases: run.tests || 0,
    };
  },

  // WHICH CORPORA COVER A FILE. Words on disk that nothing indexes answer nobody, so a claim about
  // retrieval has to know the file is inside an indexed root. Reads the real corpora config.
  async corporaCovering({ path: abs } = {}) {
    if (!abs) return { ok: false, error: "path is required (absolute)" };
    let corpora;
    try {
      ({ corpora } = require(DOCS));
    } catch (err) {
      return { ok: false, error: `corpora unreachable: ${String((err && err.message) || err)}` };
    }
    const list = (typeof corpora === "function" ? corpora() : corpora) || [];
    const covering = list
      .filter((c) => c && c.root && String(abs).startsWith(String(c.root)))
      .map((c) => ({ name: c.name, kind: c.kind, root: c.root }));
    return { ok: true, path: abs, covering, count: covering.length };
  },
};
