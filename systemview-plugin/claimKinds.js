// WHAT KIND OF ASSERTION A CLAIM IS, AND WHAT PROOF IT OWES — the one definition, read by both
// halves of the system.
//
// A MODULE OF ITS OWN, AND THE REASON IS A MEASURED BUG. This rule used to be typed twice: once in
// the window (`src/atoms/Markdown/claims.js`, which draws the `::claims` bar) and once in the host
// (autobot's `electron/markdown/blocks.cjs`, which derives the registry row). They answer the same
// question about the same document, and they drifted — the window read `4/7 met` while the row said
// `2`. A definition two modules share belongs to neither, so it lives here: `systemview-plugin` is
// published from this repo and is already a dependency of the host, which makes it the one place
// both can reach.
//
// AND THE KINDS ARE DATA, so a new one is an entry in this array and nothing else. The lesson is
// `runKinds.cjs`' — when the facts about a kind are typed into five places that do not know about
// each other, a new kind lands in three of them and the two it misses each fail in a different
// disguise.

// THE BLOCK VOCABULARY, and it is the host's — one list, so a kind's proof is expressed in the same
// names the parser already yields. `spec` carries `cmd`; the CONTRACT set does not, and the line
// between them is WHO RE-RUNS IT: a test or run is a defence the change loop re-runs with nobody
// remembering to, and a cmd is the behavioural tier's own proof — a person presses it, and it is
// true while somebody does. All three kinds' proofs satisfy their own tier; only the contract set
// defends anything after the conversation ends, which is why it is the pair the loop collects.
//
// THE CONTRACT SET IS NAMED IN HERE RATHER THAN BESIDE IT (G-117), because every kind now says what
// it owes by NAMING one of these sets, and a set that lives outside the vocabulary cannot be named.
const PROOF_KINDS = {
  contract: ["test", "run"],
  spec: ["test", "run", "cmd"],
  shown: ["image", "file", "diff", "logs", "branch"],
};

// The two blocks the change loop defends without anybody remembering to.
const CONTRACT_BLOCKS = PROOF_KINDS.contract;

/**
 * THE SET NAMES A KIND OWES → THE BLOCK NAMES THAT DISCHARGE IT. The whole reason `owes` exists as
 * data rather than as prose in `says`: a test cannot assert that a sentence and an array agree
 * unless the relation is expressed in fields (G-117, named by the blind pass on its design).
 */
const blocksOf = (owes = []) => [...new Set(owes.flatMap((set) => PROOF_KINDS[set] || []))];

// THREE DISTINCTIONS, and they differ by WHO ANSWERS and HOW THE ANSWER ROTS:
//
//   contractual   the system runs it, from inside the document      re-runs forever
//   behavioural   a person runs a command, out of band              true only when somebody runs it
//   experiential  a human looked                                    a snapshot of one moment
//
// THE TOP TWO ARE A TIER APART BECAUSE THEY ROT A TIER APART. A claim defended by a saved test and
// a claim resting on a shell command somebody has to remember are not the same promise: behavioural
// accepts a command line or above, and only contractual promises a defence the change loop re-runs
// with nobody remembering to. One word over both of them cannot say which you are holding.
//
// AND CONTRACTUAL SUPERSEDES BEHAVIOURAL, which is why a test or run resolves a behavioural claim:
// the stronger proof satisfies the weaker obligation. Declaring DOWN is always allowed; the strict
// default is what stops a claim claiming UP by saying nothing.
//
// SILENCE IS THE STRICTEST SIDE. A claim with no `kind=` reads contractual, so an author declares
// their way DOWN to a weaker proof and that declaration is a visible edit somebody can question.
// Nothing lands in the weak tier by writing nothing — the same reason an unmarked claim reads
// unchecked rather than met.
//
// WHY THE LOWER TIERS EXIST AT ALL, and this is the argument the whole descent rests on: FORCING A
// PROOF A CLAIM CANNOT CARRY PRODUCES A WORTHLESS TRANSLATION. A claim concluded by the human's own
// eye — "the dashed badge reads as an invitation", "it could be bolder" — can be made to pass a
// test (`expect(badge).toHaveClass("--invite")`) and that test is true while claiming nothing the
// claim claimed. The same holds one tier up: a cmd wrapped in a test chip to look contractual
// asserts that a command exited zero, not that the published surface behaves.
//
// So descending is not a concession, it is accuracy — and it is why the ONLY legitimate reason to
// descend is that the tier above cannot be reached, never that it would be work. Both failures are
// easy: descend for convenience and a contract becomes a screenshot; refuse to descend when there
// is nothing to address and the claim sits unproved forever while everybody agrees it is true.
//
// AND THE KIND IS DECLARED AT AUTHORING, never when the proof comes due. An agent facing a spec it
// would rather not write will discover the claim was experiential all along; at authoring nobody
// yet knows which proof is inconvenient, so the classification costs nothing to make truthfully —
// and the claims-completeness press freezes it.
const RAW_KINDS = [
  {
    name: "contractual",
    // THE WORD A READER SAYS OUT LOUD, and it is the kind's own rather than the renderer's: a
    // badge that shortens it to "contract" says a different word from the one the law, the skill
    // and the author's `kind=` all use, and the reader has to work out they are the same thing.
    word: "contractual",
    aliases: ["contractual", "contract"],
    owes: ["contract"],
    // EVERY BLOCK THIS KIND DOES NOT ACCEPT, DECLARED RATHER THAN DERIVED — and `owes` ∪ `excludes`
    // is asserted to be the WHOLE vocabulary, so the two lists are a second opinion on each other
    // instead of one being a restatement of the other. Two things it buys, both measured:
    //   · its own sentence names `:::cmd` as the tier below, so a test asking "is every block this
    //     sentence mentions accounted for?" would go red on a correct entry without the `cmd` here
    //   · a kind whose `says` disowns a block in PROSE rather than in block syntax (experiential's
    //     *"no spec can be written for it"*) is otherwise invisible to that same test — which is how
    //     G-117's own defect slipped past the first version of this table
    excludes: ["cmd", ...PROOF_KINDS.shown],
    // Does the change loop defend it with nobody remembering to? Only this kind.
    defended: true,
    says:
      "contractual — the system runs its proof from inside the document, so breaking it goes red in " +
      "front of whoever broke it. Owes a ::test chip or a :::run block — the proofs that re-run on " +
      "their own; a :::cmd satisfies behavioural, the tier below.",
  },
  {
    name: "behavioral",
    // Spelled the way the documents spell it; `name` is the attribute value and stays as parsed.
    word: "behavioural",
    aliases: ["behavioral", "behavioural", "program", "suite", "command"],
    // A COMMAND LINE OR ABOVE — a :::cmd, or a spec block, which is stronger: contractual SUPERSEDES
    // behavioural, so the stronger proof resolves the weaker claim and declaring DOWN is always
    // allowed.
    owes: ["spec"],
    excludes: PROOF_KINDS.shown,
    defended: false,
    says:
      "behavioural — something programmatic answers it: a :::cmd, or a spec block, which is stronger. " +
      "True while somebody runs it. It does not promise a defence the change loop re-runs on its own.",
  },
  {
    name: "experiential",
    word: "experiential",
    aliases: ["experiential", "experience", "judgment", "judgement", "eye", "by eye"],
    // SHOWN, AND ONLY SHOWN — G-117. This read `[...spec, ...shown]` and contradicted the `says`
    // string four lines below it, which is the sentence the AUTHOR is shown. Six live claims across
    // four projects rested on a `:::cmd` with nothing shown anywhere in the fold, and four of them
    // read proved.
    //
    // THE RECONCILIATION, because the handbook genuinely says two things and the old predicate
    // picked a side: OWES and ACCEPTS are different questions. A fold may CONTAIN a spec — the
    // skill explicitly tells an author to put a pure function's test in there as evidence rather
    // than split it into its own claim — and `proof` is not the contains set, it is the DISCHARGE
    // set. Nothing anywhere licenses a spec ALONE discharging a claim whose whole content is that a
    // human looked.
    //
    // AND THE LADDER ARGUMENT DOES NOT REACH HERE, which is why this is not "declaring down":
    // contractual supersedes behavioural because they differ in the STRICTNESS of one axis (who
    // re-runs it). Experiential differs in the KIND of evidence. A cmd is not stronger evidence
    // that a dial is legible; it is evidence that a command exited. This file already makes exactly
    // that argument in the other direction, about a cmd dressed as a test.
    owes: ["shown"],
    // THE SENTENCE'S OWN WORDS, AS DATA — *"no spec can be written for it and none is owed."* This
    // is the declaration that makes G-117 catchable by a general assertion rather than only by a
    // test naming `experiential`: owing spec while excluding it is a contradiction the table-wide
    // check sees, and putting the spec blocks back into `owes` now goes red twice over.
    excludes: PROOF_KINDS.spec,
    defended: false,
    says:
      "experiential — concluded by a human's own eye; no spec can be written for it and none is " +
      "owed. It still owes a PROOF: something shown.",
  },
];

// `proof` IS DERIVED, NEVER WRITTEN — G-117's shape. An entry declares the SETS it owes and the
// discharge list is computed from them, so the two cannot disagree the way the predicate and the
// `says` string did. A hand-written `proof:` on an entry is overwritten rather than honoured.
const KINDS = RAW_KINDS.map((k) => ({ ...k, proof: blocksOf(k.owes) }));

// The strictest kind, and what silence reads as.
const DEFAULT_KIND = "contractual";

const byName = new Map(KINDS.map((k) => [k.name, k]));
const byAlias = new Map();
KINDS.forEach((k) => k.aliases.forEach((a) => byAlias.set(a, k.name)));

/** The written `kind=` as one of the three. Unknown and absent both read the strictest. */
const normalizeKind = (raw) => byAlias.get(String(raw || "").trim().toLowerCase()) || DEFAULT_KIND;

/** The kind record — its sentence, what it accepts, whether the change loop defends it. */
const kindOf = (raw) => byName.get(normalizeKind(raw));

/**
 * A line-level matcher for a set of block names, for callers reading raw markdown lines.
 *
 * BOTH FORMS, AND INLINE AS WELL AS ALONE — because the HOST does not read lines at all. It asks
 * the parser which blocks sit inside the claim, and the parser reads the tag form and the colon
 * form equally and does not care where on the line a block starts. A line regex that only knew
 * `^::name` therefore disagreed with the parser about the same document, which is the one thing
 * this module exists to prevent.
 *
 * MEASURED 2026-12-22, and it is why this changed. buAPI RFC-045 `c-sendemail-is-the-one-door` is
 * an experiential claim he pressed, carrying its shown evidence as
 * `… read and pressed in <file>reports/MAIL-REAL-PROVIDER-WALK.md</file> Walk 2`. The host said
 * `proved: true`; the window said no proof, and told him so on screen — his report: *"says there's
 * no proof… and I checked it off."*
 *
 * AND THE DECIDING DETAIL IS THE COLON COUNT, which no amount of reading the kinds would have
 * found. A tag written MID-SENTENCE translates to an inline CHIP — `:file[…]`, ONE colon — because
 * position is what separates an embed from a link in this grammar. This regex asked for `:{2,}`.
 * So the rule was not "which blocks count"; it was that a whole FORM of the same block was
 * invisible to the line reader while the parser the host uses counted it without blinking.
 *
 * An inline reference counts, and that is the doctrine rather than a loosening: an experiential
 * claim owes "anything shown", and a document naming the walk that holds the evidence has shown
 * it. The parser already counted it; this is the line reader catching up.
 */
const blockRe = (names) => {
  const n = names.join("|");
  return new RegExp(
    // a BLOCK — two or more colons, at the start of its line, the form a leaf or container opens in
    `(?:^\\s*:{2,}(?:${n})\\b)` +
      // an INLINE CHIP — one colon and a bracket, which is what the translation makes of a tag
      // written mid-sentence, and what the host's parser counts as a block inside the claim
      `|(?::(?:${n})\\[)` +
      // the TAG form, for a caller reading lines that have not been translated
      `|(?:<(?:${n})(?=[\\s>/]))`,
  );
};

/** Does a block name satisfy this kind? For callers holding PARSED blocks (the host). */
const satisfies = (raw, blockName) => kindOf(raw).proof.includes(blockName);

/** Does a body line satisfy this kind? For callers holding raw lines (the window). */
const proofRe = (raw) => blockRe(kindOf(raw).proof);

/** Carries a spec the change loop defends — a contractual claim's test or run, nothing else. */
const CONTRACT_RE = blockRe(CONTRACT_BLOCKS);

module.exports = {
  KINDS,
  blocksOf,
  KIND_NAMES: KINDS.map((k) => k.name),
  DEFAULT_KIND,
  PROOF_KINDS,
  CONTRACT_BLOCKS,
  CONTRACT_RE,
  blockRe,
  normalizeKind,
  kindOf,
  satisfies,
  proofRe,
};
