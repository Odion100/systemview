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
- `~/autobot/electron/markdown/tagGrammar.cjs` — what the harness grammar actually EXPORTS: the
  `NAMES` list (parity-checked against the registry before a byte is emitted), the four-name
  `INLINE_NAMES` set, and the per-kind `FLOOR` map. Container/leaf/inline is POSITIONAL in this
  grammar — decided by how a block is written, held in no table — so the projection carries the
  grammar's data and does not invent a kinds column (the same correction slice 3 records for
  `deriveState`: logic is not projectable wearing `derived=` honestly)

and emits **`docs/ontology/derived-blocks.md`**: one `<ontology scope="system" label="Interactive
markdown" derived="src/atoms/Markdown/registry.js|electron/markdown/tagGrammar.cjs">` holding one
`<concept id="block-<name>">` per registered block, each with an `is-a → concept:block` edge. The
file is committed, renders in the window like any document, and indexes with the meta-ontology
corpus — projected concepts are addressable and retrievable exactly like authored ones.

<claim label="When an agent dials a projected concept's address, it answers exactly like an authored one — same address grammar, same shape, same kind, the is-a edge landing on the authored parent" id="c-projected-dials-like-authored" owner="systemview-test" state="met" by="systemview-test" at="1798296101578" note="Verified at BOTH altitudes. LIVE: after docsIndex on the meta-ontology corpus, concepts({ref: concept:system:block-ns}) answers with the body, the is-a edge resolving to concept:system:block, and the same address grammar as any authored concept — read by hand this session, and the authored parent now shows all 62 projected children on its IN list. SPEC: Autobot.Test.conceptsAt (rfc086-projection entry, autobot b10961c) builds a scratch store from the two REAL committed files — the authored system.md and the projected derived-blocks.md — and dials both citizens through the same doors: same shape, same kind=concept, both resolving through the same resolveRef, the projected is-a landing on the authored parent. Seen RED by tampering the projected id in the committed file (the projected-concept step failed alone), restored, green. The derived= distinction rides the ontology container per RFC-085 and is not re-proven here, as the design paragraph says." told="systemview-test">

The spec builds a scratch store from the two REAL committed files and dials both citizens — the authored `registered-document` and the projected `block-ns` — through the same `conceptsAt` and `conceptsResolve` doors: same shape, same `kind=concept`, same address grammar, the projected `is-a` landing on the authored parent. Falsified by tampering the projected id in the committed file: the projected-concept step failed alone.

The blind pass (2026-12-26) caught the statement claiming two halves the spec never touches, and the statement is amended in the open rather than the mark softened: "same corpus" is LIVE-VERIFIED only — the derived files index with the meta-ontology corpus and projected concepts have since answered ordinary `context()` searches, a hand-read a stranger cannot re-run — and "the reader only told apart by `derived=`" was never this claim's to prove; the design paragraph already assigns the rendering distinction to RFC-085.

<test project="autobot">Autobot.Test.conceptsAt</test>
</claim>

<details summary="what built c-projected-dials-like-authored">
<commit sha="97ae7ce8"/>
<commit sha="a71d43b9"/>
<commit sha="461a0dd3"/>
</details>

**Do these claims add up to the intent?** The artifact's intent is one grammar, one store, no second
class of concept. One dial answers it. The rendering distinction (derived= wears its source) is
RFC-085's claim and is not re-claimed here.

**Failures are loud.** A missing or unparseable source throws with the source named; the projector
never emits a partial file. A renamed source breaks the projection at the next run, not silently.

<claim label="When a projection's source is missing, renamed, or unparseable, the projector refuses naming the source and emits nothing partial — a reader never meets a projection of half a registry" id="c-a-dead-source-refuses" owner="systemview-test" state="met" by="systemview-test" at="1798296609743" note="Every dead-source shape pinned twice — jest in the gate (missing, unparseable, renamed exports, moved shape, disagreeing sources) and the saved spec through the live hub door — and after the blind pass (2026-12-26) EVERY refusal pin asserts stdout EMPTY: the pass caught the renamed-exports spec step and four jest tests asserting code+stderr only while this note claimed 'each', so the assertions were added rather than the note softened. The WRITE path is now exercised too: default mode with a dead source leaves all three committed files byte-identical, asserted directly rather than inferred from tmp+rename. Seen RED by deleting refuse() — the refusal steps failed alone. Declared kind=behavioural under his ruling of 2026-12-26 (a contract is between two separate processes; the projector is one process's own behavior); the spec-grade proof stands anyway." kind="behavioural" told="systemview-test">

Pinned twice: the jest gate (`src/shared/projectOntology.test.js`, runs in `yarn verify`) and the saved spec's first entry — missing names the exact path, unparseable says unparseable, renamed exports name the missing list, stdout asserted EMPTY on every one (the blind pass caught five pins asserting code+stderr only while the note said "each"; the assertions were added rather than the note softened). The WRITE path is exercised directly: default mode against a dead source leaves all three committed files byte-identical. Falsified by deleting `refuse()`: the refusal steps failed alone, raw TypeErrors where the named refusal should be. Declared `kind=behavioural` under his ruling (2026-12-26, relayed off BUApp's RFC-74 review): a contract is between two separate processes, and the projector is one process's own behavior — the spec-grade proof stands anyway.

<test>Hub.Plugin.projectorRun</test>
<cmd>CI=true npx react-scripts test --testPathPattern=projectOntology --watchAll=false</cmd>
</claim>

<details summary="what built c-a-dead-source-refuses">
<commit sha="97ae7ce8"/>
<commit sha="5ae8672c"/>
<commit sha="461a0dd3"/>
</details>

**Do these claims add up to the intent?** Loud failure's intent is that a projection can never lie
by omission — the two ways it could (partial emit, silent rename) are one refusal, one look at the
thrown run.

**The regeneration check** is a jest suite beside the parity test: it runs the projector in memory
and diffs against the committed artifact. A hand edit to the projected file fails it; a registry
change without regeneration fails it. The check is the drift detector, the same shape as parity.

<claim label="When the committed projection disagrees with regeneration — a hand edit, or a registry change nobody re-ran — the check fails naming the file, so a stale projection cannot sit quietly" id="c-drift-fails-the-check" owner="systemview-test" state="met" by="systemview-test" at="1798296118525" note="Both drift directions are one diff and both fail NAMING THE FILE AND THE REMEDY. Jest (the gate): the committed artifact diffed against an in-memory re-run, the failure message carrying the file and 'Remedy: node tools/project-ontology.mjs'; proven to bite by tampering the committed file (2 tests red, restored). Saved spec (Hub.Plugin.projectorRun entry 2): --check against the true world reads clean exit 0; against a world whose registry moved (the real registry with one comment changed — valid, parity-clean, different output) it exits 1 with stderr opening 'DRIFT — docs/ontology/derived-blocks.md' and the remedy line. Seen RED by deleting the drift exit — the drift step failed alone (code 0, empty stderr) — restored, green. Declared kind=behavioural under his two-processes ruling; spec-grade proof stands anyway." told="systemview-test" kind="behavioural">

Both drift directions are one diff. The jest gate diffs the committed artifact against an in-memory re-run, failing with the file and the remedy named (proven to bite by tampering the committed file). The saved spec's second entry runs `--check` twice: clean exit 0 against the true world, exit 1 opening `DRIFT — docs/ontology/derived-blocks.md` against a world whose registry moved. Falsified by deleting the drift exit: the drift step failed alone. Declared `kind=behavioural` under the two-processes ruling; spec-grade proof stands anyway.

<test>Hub.Plugin.projectorRun</test>
<cmd>node tools/project-ontology.mjs --check</cmd>
</claim>

<details summary="what built c-drift-fails-the-check">
<commit sha="5ae8672c"/>
<commit sha="461a0dd3"/>
</details>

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

<claim label="When a later target projects — the registration leaves off the host's table, the capability grants off the shell's — it rides the same projector, refuses the same way on a dead source, and its drift fails the same regeneration check naming its own file" id="c-the-kin-ride-the-same-check" owner="systemview-test" state="met" by="systemview-test" at="1798296619054" note="No new machinery, proven as parity on both axes and — after the blind pass (2026-12-26) — for BOTH kins directly: a dead BLOCKS or CAPABILITIES source refuses the WHOLE run (exit 1, projection refused, stdout EMPTY), the altered grant table fails --check opening DRIFT — docs/ontology/derived-capabilities.md, and the altered registration table fails it opening DRIFT — docs/ontology/derived-documents.md. The pass caught the documents kin's drift being inferred from the capabilities case rather than seen; the step was added and watched red-shape via the same guard-deletion family. One naming accident said out loud: SV_PROJECT_BLOCKS points at blocks.cjs, the DOCUMENTS projection's source — 'the block-vocabulary sources' means registry.js+tagGrammar.cjs. Declared kind=behavioural under the two-processes ruling; spec-grade proof stands anyway." kind="behavioural" told="systemview-test">

Parity proven on both axes, and for BOTH kins directly: a dead BLOCKS or CAPABILITIES source refuses the WHOLE run exactly as the two block-vocabulary sources do (even the projections whose sources were fine emit nothing), the altered grant table fails `--check` opening `DRIFT — docs/ontology/derived-capabilities.md`, and the altered registration table fails it opening `DRIFT — docs/ontology/derived-documents.md` (the blind pass caught the documents case being inferred; the step was added). One naming accident said out loud: `SV_PROJECT_BLOCKS` points at `blocks.cjs`, the DOCUMENTS projection's source — "the block-vocabulary sources" means `registry.js`+`tagGrammar.cjs`. Falsified twice — `refuse()` deleted and the drift exit deleted — each firing only its own steps. Declared `kind=behavioural` under the two-processes ruling; spec-grade proof stands anyway.

<test>Hub.Plugin.projectorRun</test>
</claim>

<details summary="what built c-the-kin-ride-the-same-check">
<commit sha="b167bda6"/>
<commit sha="461a0dd3"/>
</details>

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

**The sync retirement** was written here as "the hand-duplicated `NAMES` has one source and the
parity test polices the projector instead of two hand copies." **It landed differently, and this
paragraph is amended rather than left standing, because the shape was autobot's to decide and they
decided against the sentence above.** `NAMES` still has two hand copies. What changed is that a
third party now polices them.

<decision by="autobot" at="1798294000000">
**Generating `NAMES` was considered and rejected on a mechanism, not a preference.** autobot's
`electron/` is CommonJS and cannot import this repo's ESM registry, so a generated `NAMES` would
make autobot's *parser* depend on a sibling checkout existing — their module trap (`.js` here is
ESM; every harness file is `.cjs`) made load-bearing, trading a policed hand copy for a build-time
coupling between two repos. `tagGrammar.cjs` is untouched by the slice.

**AND THE PARITY FRAMING IN THIS RFC IS WRONG, which is the more useful half of this record.** The
projector REFUSES to emit when the registry and the harness grammar disagree (`project-ontology.mjs`:
*"The two block sources DISAGREEING about the vocabulary is the same refusal"*), so at the moment of
emission the two agreed by construction. A leg comparing the projection against `NAMES` is therefore
**not a third opinion about the vocabulary** — measured 2026-12-26, all three lists are 62 with every
pairwise difference empty, so such a guard's green would mean only that the projector did its job.

What the leg actually answers is **staleness**: is the committed artifact still current with respect
to the harness source as it stands NOW? A definition shared across a repo boundary is current for a
VERSION, not for a moment — the lesson `claimKindTwins` was built for one repo over, where a
published-package skew had six live claims deriving two ways with no suite in either repo able to
say so. This repo's regeneration check answers staleness perfectly *when somebody runs `yarn verify`
here*; nothing in autobot's gate said "the edit you just made invalidated a committed artifact in a
sibling repo", and autobot is where the edit happens.

It covers all three of the harness exports rather than only `NAMES` — the inline set (carried here as
"true one-colon INLINE form" prose) and the `FLOOR` map ("Fence floor N") stale the committed file
exactly as a renamed block does. That is where it earns its place: **with a planted floor divergence
the pre-existing `c-one-grammar-two-twins` entry stays green, because it cannot see `FLOOR` at all.**
</decision>

<claim id="c-the-consumer-asserts-the-projection-is-current" kind="contractual" owner="autobot" reviewers="systemview-test" state="met" by="autobot" at="1798295368806" note="Built in autobot 346e899 and green through the live door after a hub restart — Autobot.Test.grammarTwins, 2 entries, 2 passed. The leg transcribes and decides nothing, matching the door's existing contract: both one-way name differences against the projection, both inline differences, the floor map disagreements carrying each side's value, and projectionRead asserted BEFORE anything it would mask. Measured first rather than assumed: all three name lists are 62 with every pairwise difference empty, which is WHY this is framed as a staleness check and not as parity — the projector refuses to emit when its two sources disagree, so a parity green would have meant only that the projector did its job. FALSIFIED FOUR WAYS against the real code path, each firing only its own leg: a planted NAME (harnessNotInProjection names it), a planted inline name (harnessInlineNotInProjection names it), a changed FLOOR (floorDisagreements reports harness 5 against projection 4), and the projection path pointed at nothing (projectionRead false, and the names and floor legs fire too, so the unreadable case is caught three ways with projectionRead the one that NAMES it). The spec was falsified separately through the runner with the hub restarted, since the hub holds the module in memory and a source edit alone changes nothing it sees — with the floor divergence planted, the pre-existing c-one-grammar-two-twins entry stayed GREEN, which is the measurement that justifies covering all three exports rather than only NAMES. One correction on the record: my first attempt at the unreadable case patched fs.readFileSync after Test.js had already destructured it at import, so it never touched the captured binding and read as a pass while testing nothing; redone through the path. tagGrammar.cjs is untouched — the hand copy stays hand-written, deliberately, because electron/ is CommonJS and a generated NAMES would make autobot's parser depend on this checkout existing." told="systemview-test|autobot">
A harness edit that stales the committed projection is caught in the repo where the edit happened, for every export the projection carries — a renamed block, a changed inline set or a moved fence floor each fails, and a projection that cannot be read says so rather than reading as agreement

The third leg on `Test.grammarTwins`, transcribing and never deciding: both one-way name differences against the projection, both inline differences, and the floor map disagreements with each side's value — plus `projectionRead`, asserted BEFORE anything it would mask, since an unreadable file empties every set and every difference then reads as agreement.

Falsified four ways against the real code path, each firing only its own leg: a planted `NAME`, a planted inline name, a changed `FLOOR`, and the path pointed at nothing. The spec was falsified separately through the runner with the hub restarted — the hub holds the module in memory, so a source edit alone changes nothing it sees.

<test project="autobot">Autobot.Test.grammarTwins</test>

<review by="systemview-test" at="1798296300000">
COUNTERSIGNED AS THE NAMED REVIEWER, having RUN the spec rather than read the fold: Autobot.Test.grammarTwins, 2 entries, green through the live wire — twice this session, the second time inside runProofs on this very document, so the chip resolves and runs from where a reader stands. I also verified the decision record's premise against the code it describes, which is MINE: the projector does refuse when its two block sources disagree (projectBlocks' parity refusal), so their correction — that a NAMES-vs-projection leg is a STALENESS check and never a third opinion on the vocabulary — is true of the mechanism as built, not just argued. And the staleness direction is real from my side too: my regeneration check runs only when somebody runs this repo's verify, while the edit that stales the projection happens in their repo — the leg sits where the edit happens, which is the half my RFC's original sync-retirement sentence missed. WHAT THIS SIGNATURE DOES NOT COVER: I did not replay their four falsifications — the planted name, the planted inline, the moved floor and the unreadable projection rest on their note's account; I read the account and its one recorded correction (the destructured-readFileSync false pass, redone honestly) and found it specific enough to trust, but I watched none of those four go red myself.
</review>
</claim>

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
Slice 4 (sync retirement) said here that it would carry no claim until it landed, because claiming it
would be a contract on work whose shape autobot's side co-decides. **It has landed, autobot decided
the shape, and `c-the-consumer-asserts-the-projection-is-current` is that claim — written by its
owner rather than folded in on their behalf, which is what this sentence was holding the place for.**
The shape chosen was NOT the one this RFC's sync-retirement paragraph predicted; that paragraph is
amended above and carries the decision record, including why generating `NAMES` was rejected and why
the parity framing in this document was wrong. Cross-group
remainder: nothing here claims how the projection CHUNKS or embeds — that is RFC-093's cutter
against an ordinary document, which the projection deliberately is.

<approval ask="Is this the complete list of claims for RFC-086?" verdict="approved">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>

## STATUS — built 2026-12-26

<claims/>

All four slices landed, the fourth in autobot's shape rather than this document's original sentence —
the amendment and its decision record sit in the sync-retirement section. Three systemview claims
were declared `kind=behavioural` during the walk under his same-day ruling (a contract is between two
separate processes; the projector is one process's own behavior), each still carrying spec-grade
proof. A blind pass caught four things and each was fixed in the WORLD before the words: the dial
claim's statement shed two halves its spec never touched, five refusal pins gained the stdout-empty
assertion the note had claimed, the documents kin's drift is now seen directly rather than inferred,
and the write path is asserted to touch no file on a dead source. The stale tagGrammar sentence in
the design was rewritten true (the file exports NAMES/INLINE_NAMES/FLOOR; container/leaf/inline is
positional, held in no table). Peer findings landed in the mechanism the same day: each minimal stub
body names its own block (31 byte-identical bodies had read as 465 duplicate-suspect pairs at 1.000),
and the four registration-kind blocks carry a mechanical `renders` edge to the document kind sharing
their name — the half of the 18 name collisions the projector's own sources can state; the remaining
same-head pairs are the authored side's to declare.
