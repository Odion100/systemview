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
// names the parser already yields. `spec` carries `cmd`; the CONTRACT set does not, and that
// distinction is a ruling rather than a parsing convenience: *"the CMDs are not really specs. It's
// only run blocks and test blocks. If there is something that a CMD do, you should wrap it in one
// of those."* The line is LEVEL OF CONTRACT — a test or run asserts the published surface and
// re-runs on its own; a cmd is a command somebody presses.
const PROOF_KINDS = {
  spec: ["test", "run", "cmd"],
  shown: ["image", "file", "diff", "logs", "branch"],
};

// The two blocks the change loop defends without anybody remembering to.
const CONTRACT_BLOCKS = ["test", "run"];

// THREE DISTINCTIONS, and they differ by WHO ANSWERS and HOW THE ANSWER ROTS:
//
//   contractual   the system runs it, from inside the document      re-runs forever
//   programmatic  a person runs a command, out of band              true only when somebody runs it
//   experiential  a human looked                                    a snapshot of one moment
//
// SILENCE IS THE STRICTEST SIDE. A claim with no `kind=` reads contractual, so an author declares
// their way DOWN to a weaker proof and that declaration is a visible edit somebody can question.
// Nothing lands in the weak tier by writing nothing — the same reason an unmarked claim reads
// unchecked rather than met.
//
// AND THE KIND IS DECLARED AT AUTHORING, never when the proof comes due. An agent facing a spec it
// would rather not write will discover the claim was experiential all along; at authoring nobody
// yet knows which proof is inconvenient, so the classification costs nothing to make truthfully —
// and the claims-completeness press freezes it.
const KINDS = [
  {
    name: "contractual",
    // `behavioral` is an alias because it is what this kind was called first: that word described
    // the claim's SUBJECT, where `contractual` describes the OBLIGATION, which is what the reader
    // needs. Documents written before the rename keep meaning what they meant.
    aliases: ["contractual", "contract", "behavioral", "behavioural"],
    proof: CONTRACT_BLOCKS,
    // Does the change loop defend it with nobody remembering to? Only this kind.
    defended: true,
    says:
      "contractual — the system runs its proof from inside the document, so breaking it goes red in " +
      "front of whoever broke it. Owes a ::test chip or a :::run block; a :::cmd is not a spec.",
  },
  {
    name: "programmatic",
    aliases: ["programmatic", "program", "suite", "command"],
    // A cmd satisfies it, and so does a stronger spec — declaring down is allowed, claiming up is
    // what the strict default prevents.
    proof: PROOF_KINDS.spec,
    defended: false,
    says:
      "programmatic — a program answers it, but out of band: the project's own suite, run by a " +
      "person. True only while somebody runs it. Owes a :::cmd, or a spec block, which is stronger.",
  },
  {
    name: "experiential",
    aliases: ["experiential", "experience", "judgment", "judgement", "eye", "by eye"],
    // Any evidence at all — a picture is evidence the eye settles.
    proof: [...PROOF_KINDS.spec, ...PROOF_KINDS.shown],
    defended: false,
    says:
      "experiential — concluded by a human's own eye; no spec can be written for it and none is " +
      "owed. It still owes a PROOF: something shown.",
  },
];

// The strictest kind, and what silence reads as.
const DEFAULT_KIND = "contractual";

const byName = new Map(KINDS.map((k) => [k.name, k]));
const byAlias = new Map();
KINDS.forEach((k) => k.aliases.forEach((a) => byAlias.set(a, k.name)));

/** The written `kind=` as one of the three. Unknown and absent both read the strictest. */
const normalizeKind = (raw) => byAlias.get(String(raw || "").trim().toLowerCase()) || DEFAULT_KIND;

/** The kind record — its sentence, what it accepts, whether the change loop defends it. */
const kindOf = (raw) => byName.get(normalizeKind(raw));

/** A line-level matcher for a set of block names, for callers reading raw markdown lines. */
const blockRe = (names) => new RegExp(`^\\s*:{2,}(${names.join("|")})\\b`);

/** Does a block name satisfy this kind? For callers holding PARSED blocks (the host). */
const satisfies = (raw, blockName) => kindOf(raw).proof.includes(blockName);

/** Does a body line satisfy this kind? For callers holding raw lines (the window). */
const proofRe = (raw) => blockRe(kindOf(raw).proof);

/** Carries a spec the change loop defends — a contractual claim's test or run, nothing else. */
const CONTRACT_RE = blockRe(CONTRACT_BLOCKS);

module.exports = {
  KINDS,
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
