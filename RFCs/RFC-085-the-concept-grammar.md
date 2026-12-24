# RFC-085 — the concept grammar: ontologies in tagged markdown

<rfc id="RFC-085" arc="ARC-003-O-concept-grammar"/>

<claims/>

**Terms**

- **`concept`** — a formal statement of what a thing IS: a body of documentation, an optional operational why, provenance, and a scope
- **`relation`** — a typed edge between two concepts: a verb for direction, a `relationship=` for substance
- **`ontology`** — the container holding concepts, scoped to the system, a project, an agent, or one document
- **`stanza`** — an ontology block at the foot of an ordinary document, naming what that document is about
- **`self-concept`** — the concept of the document itself, opening its stanza; the ladder's landing point
- **`meta-ontology`** — the grammar's own definition, authored in the grammar, in its own corpus
- **`span`** — the prose a concept owns in a document: the union of the heading sections its `docs=` names
- **`dialable`** — an address that, handed to `context()` (the asking door) verbatim, returns the CONTENT it names — the chunk, or the authored concept block; the `concepts` verb (the navigating door, `O-concept-store`) takes the same addresses and returns STRUCTURE — the lookup, the edges, the browse

## The objective

From `ARC-003-O-concept-grammar`: an agent or a human can author a formal concept — what a thing is,
why it exists, how it relates, what documents it and what decided it — in the same tagged markdown
every document already uses, and the window renders it as a structured surface rather than prose
with tags in it. The model is documentation and obeys its own rules: its grammar is defined in a
corpus written in itself.

## The problem, as what it costs now

Concepts exist in this system as prose, duplicated and unaddressable, and they do not steer.
Measured three ways:

- Note `owb8` held the leaf-children rule for forty days and was read once, while the rule was
  rediscovered the hard way across five block defects on three dates — a whole defect class
  re-derived with the answer written down. Nothing made the concept's EXISTENCE visible at the
  moment it mattered (`o5`).
- The hand-roll rule failed three retrieval channels — the store, the handbook, a same-folder header
  quoting it verbatim — because all three require asking, and the agent writing the raw POST never
  asked (ARC-003's stated limit).
- Near-duplicates converge only at audit time: `owb8` and `3lal` carried one rule in two wordings
  for forty days before a maintenance pass merged them. The store grows; it does not converge.

And every other objective on ARC-003 `needs=` this one: autobot's store keys on `(id, scope)`,
its cutter cuts on spans, its write gate echoes concept addresses — all of those are undefined
sentences until the blocks exist. Where two renderer shapes are both defensible below, the one that
makes a concept's why and edges legible at a glance wins: attention is the objective's currency.

## Design — the four blocks

Four names join the grammar. Registration is three edits that must land together:

- **`src/shared/tagGrammar.js`** — the four names join `NAMES` (window translation, tags ↔ fences)
- **`~/autobot/electron/markdown/tagGrammar.cjs`** — the twin gets the same names (harness
  translation); the parity test `src/shared/tagGrammar.test.js` reads both files and fails on drift
- **`src/atoms/Markdown/registry.js`** — one entry per block, pointing at the renderers below

```markdown
<ontology scope="project:systemlynx" label="SystemLynx" at="1798080000000">

    <concept id="client" label="Client"
             docs="corpus:systemlynx:README#quick-start"
             from="RFC-078|buapi:G-91">
        Loads a service by name and hands back every module, methods and events
        included. Two doors look alike: `createClient()` returns a NEW independent
        client (its own cache, its own session); `forceReload` refreshes a STALE
        surface on the client you already have.

        **Why:** so client-to-service communication is the framework's job — never
        hand-rolled per caller.

        <relation verb="loaded-by" to="concept:service"
                  relationship="Client.loadService is the one door onto a service's modules" />
    </concept>

</ontology>
```

### `<ontology>` — the container

| | |
|---|---|
| `scope` | where on the ladder: `system` · `project:<code>` · `agent:<slot>` · `document` |
| `label` | the human name |
| `at` | when authored/last shaped, ms |
| `derived` | present = PROJECTED from the named source file, hand-written by nobody; renders visibly distinct |

A container closed by name. What it may hold beyond concepts is deliberately not legislated.

### `<concept>` — the unit

| | |
|---|---|
| `id` | the address within its scope — kebab, keyed `(id, scope)`; the class is defined once per scope, instances carry their own id with an `is-a` edge up |
| `label` | the human name |
| `docs` | WHAT DOCUMENTS IT — a `\|`-separated list of full dialable corpus addresses (`corpus:<name>:<source>#<heading>`). The concept's prose span is the UNION of the named heading sections, each ending at the next heading of same-or-higher depth. A field, never an edge |
| `from` | WHAT DECIDED IT — a `\|`-separated list of registered-document addresses (`RFC-078`, `G-91`, cross-repo `<project>:RFC-nnn`). The same word `<task from=…>` already uses. A field, never an edge (G-105) |

The body is the documentation — what the thing IS, substantive enough to stand alone (`o2`). An
optional bold-led **Why:** carries operational intent. A concept earns its seat by being worth
referencing; no concept owes a mistake it prevents.

### `<relation>` — the edge

A self-closing leaf inside its concept:

| | |
|---|---|
| `verb` | direction: `is-a` up, `has-part` down, lateral verbs (`loaded-by`, `applies-to`, …) — the verb set lives in the meta-ontology corpus, extensible there |
| `to` | the target — a kind-prefixed concept address (`concept:service`) and ONLY a concept address |
| `relationship` | the substance — reads aloud as the sentence's predicate |
| `why` | optional, scoped to the RELATING only — used when the reason lives at neither endpoint |

Read aloud it is a sentence: *client — loaded by — service*. Multiple `is-a` is legal (home
singular, kinship plural; no reasoner, no diamond problem).

### `<uses>` — the untyped reference

`<uses ref="concept:system:run" relationship="…"/>` — a pointer to a concept defined elsewhere,
weaker than a relation, stronger than a bare mention. **One address grammar for both slots**:
`to=` and `ref=` take `concept:<id>` (resolves in the current scope) or `concept:<scope>:<id>`
(crosses the ladder) — a store key and a pointer checker resolve one shape, not two. Bare mentions of concept names in saved bodies become
edges on the store side (`O-write-gate`); `<uses>` is the authored form.

## Design — rendering

New renderer components in `src/atoms/Markdown/blocks/` (Ontology.js, Concept.js, with relation and
uses rendered as rows of their concept): a concept draws as a structured card — label, body prose,
the **Why** prominent, `docs=`/`from=` as pressable chips (each element one chip, resolved through
the existing address machinery), relations as readable sentences. Rules:

- a `<relation>` whose `to=` is not a `concept:` address renders a VISIBLE REFUSAL — documentation
  dressed as an edge is the failure `o18` exists to kill, and silence would teach it
- `derived=` ontologies render visibly projected, so a reader knows nobody maintains them
- the SystemLynx example in the ontologies room renders correctly — the conformance case
- inline/mid-sentence forms degrade to the generic chip under the existing two-forms rule; nothing
  new to build there
- jest per renderer, leaf and container forms both (the leaf-label defect class is pinned by tests
  that mount `kind="leaf"`)

## Design — the meta-ontology corpus

A new folder `docs/ontology/`, indexed as corpus **`meta-ontology`** (permanent, everyone). It
defines the grammar IN the grammar — concept, relation, ontology, scope ladder, the verb set — and
carries the laws as retrievable chapters:

- the span rule (union of `docs=` heading sections)
- addresses are always full and dialable verbatim — and **resolution is necessary, not sufficient**:
  a `docs=` can resolve to stale prose (measured: a version table two majors behind the packages),
  so the pointer checker proves reach and doc-maintenance proves truth
- why `docs=` and `from=` are FIELDS and never edges — the handbook and the decision record are not
  nodes in the graph, and the two-tier scope split (system-tier concepts with project provenance)
  is legal because of it
- refinements from the proving ground (`O-systemlynx-reference`) land here, in the standard

## Slices, in order

1. **The names, both trees** — `NAMES` in `tagGrammar.js` + `tagGrammar.cjs`, parity test extended.
   First because nothing else can even parse until the translator knows the closers.
2. **Renderers + registry entry + tests** — the window draws all four; the room's SystemLynx example
   is the conformance fixture. Before the corpus, because authoring the corpus in an unrendered
   grammar would be writing blind.
3. **The meta-ontology corpus** — `docs/ontology/` authored in the grammar, indexed, laws included.
4. **The refusal surfaces** — non-concept `to=`, visibly-projected `derived=`, the stale-content
   caveat line on provenance chips.

## What this does NOT add

No concept store, no `concepts` verb, no write gate, no cutter, no geometry instrument — autobot's
objectives. No seed content beyond the meta-ontology's own concepts (`O-seed-system`). No loop-context
tenancy (`O-loop-context-concepts`). No reasoner, ever-until-a-customer (`o19`). No legislation of
what an `<ontology>` container may hold.

<approval ask="Approve RFC-085 — the concept grammar, four blocks, rendered, defined in its own corpus?">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is the PLURAL `docs=` with span-as-union. It is the freshest ruling
here (G-105, accepted today), and it is the contract autobot's cutter builds against — if provenance
stays scalar, the span rule, the cutter and the pointer checker all change shape.
</approval>

## Claims

<approval ask="Is this the complete list of claims for RFC-085?">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>

<approval ask="Is RFC-085 in shape to be read — the document, not the design?">
The work manager's press, and it is on the DOCUMENT: the leaf and its attributes, the glance, the
Terms block, and the ABSENCES — no provenance stamps, no narration, no change log.

Nothing here is a judgement about the design or about the claims; those are the two blocks above.
Pressable from the moment this file exists, so it never sits in series behind either of them.
</approval>
