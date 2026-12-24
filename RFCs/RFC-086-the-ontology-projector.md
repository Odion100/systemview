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

**Failures are loud.** A missing or unparseable source throws with the source named; the projector
never emits a partial file. A renamed source breaks the projection at the next run, not silently.

**The regeneration check** is a jest suite beside the parity test: it runs the projector in memory
and diffs against the committed artifact. A hand edit to the projected file fails it; a registry
change without regeneration fails it. The check is the drift detector, the same shape as parity.

**Same mechanism, later targets:** document kinds and states (the leaves the parser reads), and the
capability tables `tests/app-contract.js` guards. Each is one more reader in the projector, one more
derived file, no new machinery.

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

<approval ask="Approve RFC-086 — block vocabulary and its kin projected as derived ontologies?">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is the COMMITTED ARTIFACT: the projection lives as a markdown file in
the tree, regenerated and diff-checked, rather than generated at index time and stored nowhere. If
you want generate-at-index — drift impossible by construction, but no renderable, diffable document
in the tree — the check and the storage both change shape.
</approval>

## Claims

<approval ask="Is this the complete list of claims for RFC-086?">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>

<approval ask="Is RFC-086 in shape to be read — the document, not the design?">
The work manager's press, and it is on the DOCUMENT: the leaf and its attributes, the Terms block,
and the ABSENCES — no provenance stamps, no narration, no change log.

Nothing here is a judgement about the design or about the claims; those are the two blocks above.
Pressable from the moment this file exists, so it never sits in series behind either of them.
</approval>
