# RFC-086 — the ontology projector: derived concepts that cannot drift

<rfc id="RFC-086" arc="ARC-003-O-dynamic-projection"/>

<claims/>

**Terms**

- **`projection`** — an `<ontology derived="<source>">` block regenerated from code, hand-written by nobody
- **`projector`** — the tool that reads a source of truth and emits its projection
- **`regeneration check`** — a test that re-runs the projector in memory and diffs the committed artifact

## The objective

From `ARC-003-O-dynamic-projection`: the dynamic half of the model is PROJECTED from what the code
already knows — never authored, never maintained — so it cannot be wrong at all, which is better
than maintained-correctly. First target: the block vocabulary.

## The problem, as what it costs now

The block vocabulary lives twice by hand: `src/atoms/Markdown/registry.js` maps the names to
components, and autobot's `electron/markdown/tagGrammar.cjs` duplicates the names for translation,
held in sync only by a parity test (`src/shared/tagGrammar.test.js:401` reads both files). Every new
block is two edits and one test standing between them and silent drift. And the vocabulary is
exactly the knowledge agents re-derive: which blocks exist, which are containers, what attributes
each carries — answered today by reading source. A projection makes every registered block a
concept, addressable like any authored one, at zero maintenance.

## Design

**The projector is a node script, `tools/project-ontology.mjs`**, run by hand and by
doc-maintenance's pass. It reads:

- `src/atoms/Markdown/registry.js` — the registered names, their components, their doc comments
  (the comment above an entry becomes the concept's body; a comment-less entry gets the minimal
  body and the projection says so)
- `~/autobot/electron/markdown/tagGrammar.cjs` — container/leaf/inline nesting and attributes

and emits **`docs/ontology/derived-blocks.md`**: one `<ontology scope="system" label="Interactive
markdown" derived="src/atoms/Markdown/registry.js|electron/markdown/tagGrammar.cjs">` holding one
`<concept id="block-<name>">` per registered block, each with an `is-a → concept:block` edge. The
file is committed, renders in the window like any document, and indexes with the meta-ontology
corpus — projected concepts are addressable and retrievable exactly like authored ones.

<claim id="c-projected-dials-like-authored" owner="systemview-test">When an agent dials a projected concept's address, it answers exactly like an authored one — same address grammar, same corpus, the reader only told apart by derived=</claim>

**Do these claims add up to the intent?** The artifact's intent is one grammar, one store, no second
class of concept. One dial answers it. The rendering distinction (derived= wears its source) is
RFC-085's claim and is not re-claimed here.

**Failures are loud.** A missing or unparseable source throws with the source named; the projector
never emits a partial file. A renamed source breaks the projection at the next run, not silently.

<claim id="c-a-dead-source-refuses" owner="systemview-test">When a projection's source is missing, renamed, or unparseable, the projector refuses naming the source and emits nothing partial — a reader never meets a projection of half a registry</claim>

**Do these claims add up to the intent?** Loud failure's intent is that a projection can never lie
by omission — the two ways it could (partial emit, silent rename) are one refusal, one look at the
thrown run.

**The regeneration check** is a jest suite beside the parity test: it runs the projector in memory
and diffs against the committed artifact. A hand edit to the projected file fails it; a registry
change without regeneration fails it. The check is the drift detector, the same shape as parity.

<claim id="c-drift-fails-the-check" owner="systemview-test">When the committed projection disagrees with regeneration — a hand edit, or a registry change nobody re-ran — the check fails naming the file, so a stale projection cannot sit quietly</claim>

**Do these claims add up to the intent?** The check's intent is that drift is caught by a suite, not
by an agent noticing — both drift directions are one diff, one claim. The later targets (document
kinds, capability tables) ride the same projector and check; they earn claims when their slices
land, which the slice order already states.

**Same mechanism, later targets:** document kinds (the registration leaves the parser reads, off the
host's own `REGISTRATION`/`FIRING` tables in `electron/markdown/blocks.cjs`) and the capability
tables (`GRANTS` in `electron/apps/capabilities.cjs`, the table `tests/app-contract.js` guards).
Each is one more reader in the projector, one more derived file, no new machinery. Two corrections
the build made in the open: the kinds' STATES are logic (`deriveState`), not a table — projecting a
hand-written interpretation of code would wear `derived=` falsely, so the leaves project their data
(identity attribute, relation, carried scalars, firing answer) and the states stay the authored
concepts' prose. And no authored `capability` concept exists on the ladder, so the capability
concepts carry no `is-a` edge — a projection authors nothing, and the file states the absence
rather than quietly filling it.

<claim id="c-the-kin-ride-the-same-check" owner="systemview-test">When a later target projects — the registration leaves off the host's table, the capability grants off the shell's — it rides the same projector, refuses the same way on a dead source, and its drift fails the same regeneration check naming its own file</claim>

**Do these claims add up to the intent?** Slice 3's intent is NO NEW MACHINERY — the kin are more
readers, never a second mechanism — and one claim over refusal-parity and check-parity is that
intent made checkable. What each projection says is its own file's business.

**The principle's first live instance already ships elsewhere, and it is not this RFC's mechanism:**
RFC-100 §7's positional chunk edges (next-passage, previous-passage, parent-heading) are
synthesized at answer time from the chunk list — a projection, stored nowhere — inside autobot's
resolver. Same rule (derived can't drift), different home: store-side synthesis for edges whose
source is the chunk list itself, this RFC's committed-artifact-plus-regeneration-check for
vocabulary whose sources are code files. A derived file still indexes into the ONE search like any
document (RFC-100 §8), which is unchanged from the line above.

**The sync retirement** is the end state: once autobot's side consumes the projection (their
objective's call), the hand-duplicated `NAMES` has one source and the parity test polices the
projector instead of two hand copies.

## Slices, in order

1. **The projector + the blocks projection** — script, derived file, committed. First because it is
   the proof of the whole mechanism.
2. **The regeneration check** — the drift detector; loud-failure cases (missing source, unparseable
   source, hand edit) each pinned by a test.
3. **Document kinds/states + capability tables** — the same mechanism, two more sources.
4. **Sync retirement** — with autobot: the projection becomes the one source the parity test polices.

## What this does NOT add

No authored concepts (the meta-ontology corpus is RFC-085's). No store writes — indexing the derived
file is the same act as indexing any document (`O-chunk-by-concept` owns the cutter). No projection
of live STATE (open runs, claim marks): those are surfaces' to read, not concepts to emit — the
static/dynamic split (`o7`) projects vocabulary, not weather.

<approval ask="Approve RFC-086 — block vocabulary and its kin projected as derived ontologies?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is the COMMITTED ARTIFACT: the projection lives as a markdown file in
the tree, regenerated and diff-checked, rather than generated at index time and stored nowhere. If
you want generate-at-index — drift impossible by construction, but no renderable, diffable document
in the tree — the check and the storage both change shape.
</approval>

## Claims

**The accounting, section by section.** Objective and problem: aim and cost, nothing checkable. The
projector design carries the dials-like-authored claim; loud failure carries the refusal claim; the
regeneration check carries the drift claim — three, each one look. Slice 3's claim
(c-the-kin-ride-the-same-check) was written as that slice landed, as this section said it would be.
Slice 4 (sync retirement) deliberately carries none until it lands: claiming it now would be a
contract on work whose shape autobot's side co-decides. Cross-group
remainder: nothing here claims how the projection CHUNKS or embeds — that is RFC-093's cutter
against an ordinary document, which the projection deliberately is.

<approval ask="Is this the complete list of claims for RFC-086?" verdict="approved">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>
