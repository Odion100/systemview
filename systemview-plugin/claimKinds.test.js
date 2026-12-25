// THE KIND AN AUTHOR IS SHOWN AND THE KIND THE DERIVER ENFORCES MUST SAY THE SAME THING — G-117.
//
// `claimKinds.js` contradicted itself inside one object literal, four lines apart: `experiential`
// accepted the spec blocks (`test`, `run`, `cmd`) while its own `says` string — the sentence the
// author reads — promised "It still owes a PROOF: something shown." Six live claims across four
// projects rested on a `:::cmd` with nothing shown anywhere in their fold, and four of them read
// proved.
//
// EVERY ASSERTION HERE IS OVER THE WHOLE TABLE, NEVER OVER `experiential` ALONE, and that is the
// point of the file rather than a style preference: the defect is a CLASS — a sentence and an array
// drifting apart inside one entry — so a per-kind assertion would pass forever while the next kind
// added repeats it. This is the same lesson as `runKinds.cjs`', one layer in.
//
// AND IT IS ONLY POSSIBLE BECAUSE `owes`/`excludes` ARE DATA. A test cannot assert that a prose
// sentence and an array "say the same thing"; it can assert that the sets a kind NAMES produce the
// discharge list it carries, and that every block its sentence mentions is either in that list or
// declared excluded. That shape was named by the blind pass on G-117's design, not by the filing.
const test = require("node:test");
const assert = require("node:assert");

const { KINDS, PROOF_KINDS, blocksOf, satisfies, kindOf, DEFAULT_KIND } = require("./claimKinds");

// Every block name the vocabulary knows, in any set.
const ALL_BLOCKS = [...new Set(Object.values(PROOF_KINDS).flat())];

// A block name MENTIONED AS A BLOCK — `::test`, `:::run`, `:cmd[`, `<image`. Deliberately not a
// bare word match: contractual's sentence contains "the system runs its proof", and a `\brun\b`
// test would read that as naming the `run` block and go red on a correct entry.
const mentionsBlock = (says, name) => new RegExp(`(?::{1,3}|<)${name}\\b`).test(String(says || ""));

test("every kind OWES named sets that exist in the vocabulary", () => {
  for (const k of KINDS) {
    assert.ok(Array.isArray(k.owes) && k.owes.length, `${k.name}: owes must be a non-empty array`);
    for (const set of k.owes) {
      assert.ok(PROOF_KINDS[set], `${k.name}: owes "${set}", which is not a set in PROOF_KINDS`);
    }
  }
});

test("`proof` is DERIVED from `owes` — the two cannot have drifted", () => {
  for (const k of KINDS) {
    assert.deepStrictEqual(
      k.proof,
      blocksOf(k.owes),
      `${k.name}: proof is not the flattening of owes — a hand-written proof has been reintroduced`,
    );
  }
});

test("a kind EXCLUDES nothing it also accepts", () => {
  for (const k of KINDS) {
    const both = (k.excludes || []).filter((b) => k.proof.includes(b));
    assert.deepStrictEqual(both, [], `${k.name}: ${both.join(", ")} is both excluded and accepted`);
  }
});

// THE ASSERTION THAT MAKES `excludes` A SECOND OPINION RATHER THAN A RESTATEMENT. If a kind had to
// list only what its sentence happens to mention, `excludes` would be derivable from `proof` and
// every check over it would be a tautology. Requiring the two lists to COVER the vocabulary is what
// makes them disagreeable.
//
// WHAT IT ACTUALLY CATCHES, measured by mutation rather than asserted here: a NEW SET added to the
// vocabulary that no kind relates to, and a NEW KIND added with its `excludes` left empty. What it
// deliberately does NOT catch is a block name added to an EXISTING set — `screencast` into `shown`
// is picked up by every kind automatically, because each kind states its relation to the SET. That
// is the design working: putting a name in `shown` IS the classification, and every kind has
// already said what it does with `shown`. The first version of this comment claimed the broader
// coverage; the mutation run refuted it.
test("`owes` and `excludes` together account for every block in the vocabulary", () => {
  for (const k of KINDS) {
    const accounted = new Set([...k.proof, ...(k.excludes || [])]);
    const missing = ALL_BLOCKS.filter((b) => !accounted.has(b));
    assert.deepStrictEqual(
      missing,
      [],
      `${k.name}: ${missing.join(", ")} is neither accepted nor excluded — the table does not say ` +
        `whether it discharges this kind, so the next reader will guess`,
    );
  }
});

// THE ASSERTION G-117 EXISTS FOR. A sentence that names a block is making a promise about it, and
// the only two honest places for that block are the discharge list or the excluded list.
test("every block a kind's SENTENCE names is either accepted or declared excluded", () => {
  for (const k of KINDS) {
    const accounted = new Set([...k.proof, ...(k.excludes || [])]);
    for (const name of ALL_BLOCKS) {
      if (!mentionsBlock(k.says, name)) continue;
      assert.ok(
        accounted.has(name),
        `${k.name}: says names "${name}" but it is neither in proof nor in excludes — ` +
          `the sentence and the predicate disagree, which is exactly G-117`,
      );
    }
  }
});

test("`defended` agrees with owing the CONTRACT set — the deriver's half of the same question", () => {
  for (const k of KINDS) {
    assert.strictEqual(
      !!k.defended,
      k.owes.includes("contract"),
      `${k.name}: defended=${!!k.defended} while owes=${JSON.stringify(k.owes)} — ` +
        `autobot's proofOwed() reads this boolean, so a disagreement here is a disagreement there`,
    );
  }
});

// The instance that produced the gap, kept as a named anchor so a revert is legible rather than
// just red. It restates what the table-wide assertions already enforce — on purpose.
test("G-117 · a spec block does NOT discharge an experiential claim", () => {
  for (const block of PROOF_KINDS.spec) {
    assert.strictEqual(
      satisfies("experiential", block),
      false,
      `a "${block}" discharged an experiential claim — a command exiting is not a human having looked`,
    );
  }
  for (const block of PROOF_KINDS.shown) {
    assert.strictEqual(satisfies("experiential", block), true, `"${block}" must discharge experiential`);
  }
});

test("the strict default is unmoved, and silence still reads contractual", () => {
  assert.strictEqual(DEFAULT_KIND, "contractual");
  assert.strictEqual(kindOf(undefined).name, "contractual");
  assert.strictEqual(kindOf("nonsense").name, "contractual");
  assert.deepStrictEqual(kindOf("").proof, ["test", "run"]);
});
