# The concept grammar — the model, defined in itself

This corpus is the meta-ontology: the grammar of the concept model, authored in the same tagged
markdown it defines, carrying its own stanza at its foot — the model is documentation and obeys its
own rules. It is retrieved by question (`context("what is a concept")`), never read whole, so every
chapter stands alone.

## What a concept is

A concept is a formal statement of what a thing IS: a **body** of substantive prose a stranger can
use, an optional **Why** carrying operational intent, **provenance** pointing at what documents it
and what decided it, and a **scope** on the ladder. It earns its seat by being worth referencing —
something files against it, points at it, or is delivered through it. No concept owes a mistake it
prevents; a concept that merely names a word without saying anything is a drawer, not a concept.

```markdown
<concept id="client" label="Client" docs="corpus:systemlynx:README.md#Quick Start" from="RFC-078|buAPI:G-91">
Loads a Service by name and hands back every Module, methods and events included.

**Why:** so client-to-service communication is the framework's job — never hand-rolled per caller.

<relation verb="loaded-by" to="concept:service" relationship="Client.loadService is the one door onto a Service's Modules" />
</concept>
```

- `id=` is the ADDRESS within its scope — kebab-lowercase, keyed `(id, scope)` in the store. It is
  a store key, never prose: "fixing" an id's casing breaks the key.
- `label=` carries the human name, and the two go OPPOSITE ways by design (see the casing chapter).
- The body says what the thing IS. The **Why:** line is operational intent — why it exists, covering
  both when to reach for it and what goes wrong without it, so one reason acts in every scenario
  that touches the concept.

## What a relation is — the edge, and its discipline

A relation is a self-closing leaf inside its concept, pointing concept-to-concept ONLY:

```markdown
<relation verb="loaded-by" to="concept:service" relationship="Client.loadService is the one door" />
```

Read aloud it is a sentence: *client — loaded by — service*, with `relationship=` as the predicate.

- **`verb=`** carries only DIRECTION: `is-a` up, `has-part` down, lateral verbs sideways. The
  lateral set is extensible here and currently ships `loaded-by`, `applies-to`, `opened-by`,
  `proved-by`, `governed-by`, and — added by the SystemLynx proving ground, see below — `uses`,
  `mirrors`, `proxies`/`proxied-by`. A second up-verb (`kind-of` beside `is-a`) is added only when
  a real confusion arrives, never pre-built.
- **`relationship=`** carries the substance — about the RELATING only, never a restated definition
  of either endpoint.
- **`why=`** is optional with ONE rule: only for the edge whose reason lives at NEITHER endpoint. A
  why already in a concept's body stays there — two copies drift. The tell that a `why=` is owed is
  a `relationship=` growing a trailing "— because…" clause.
- **`to=` takes a concept address and nothing else.** Documentation dressed as an edge is refused
  visibly by the renderer, because silence would teach it. What documents a concept is the `docs=`
  FIELD (see provenance).
- **Multiple `is-a` edges are legal** — a basketball is a kind of ball and a kind of sphere. Home is
  singular (one scope's ontology holds the concept); kinship is plural. With no reasoner nothing
  inherits, so the diamond problem cannot exist here.

`<uses ref="concept:system:run" relationship="…"/>` is the UNTYPED reference — weaker than a
relation, stronger than a bare mention — for a connection that is real but not yet sayable as a
verb. Bare mentions of concept names in saved bodies become edges on the store side with no extra
parameter; `<uses>` is the authored form.

## The ontology container, and the scope ladder

```markdown
<ontology scope="project:systemlynx" label="SystemLynx" at="1798080000000">
```

`scope=` is where on the ladder: `system` · `project:<code>` · `agent:<slot>` — THREE RUNGS, open
upward to organizations. **There is no `document` rung**, because a concept has to be addressable as
`concept:<scope>:<id>` and a bare `document` carries no parameter, so it could never say WHICH
document — every document in the system would share one key. What a document-scoped concept was
reaching for is `home=`, which already delivers it: the indexer replaces a source's concepts
wholesale and retires them when the document leaves, so *declared here, dies with this document* is a
property of `home`, on a real rung. References flow UP, never down: a project may reference a system concept;
a system concept never references down into a project, because the shared level rots from below.

**What `system` MEANS: a statement about SUBJECT, never audience breadth.** The system is the
harness and the practice — runs, claims, arcs, hooks, the window. A framework every project imports
is still a PROJECT: wide consumption does not promote a subject up the ladder. Said out loud because
two readers derived audience-breadth before this chapter existed, one of them while writing the
reference ontology (RFC-096 §1, retracted).

**The sibling hop is legal where the dependency is real** (RFC-085 `d-sibling-hop`): a
project-to-project reference mirrors an actual consumption — the consumer points at its provider
scope-qualified (`concept:project:systemlynx:client`), never promotes it. Down stays refused and the
pointer checker flags it; sideways is not a checker finding.

`derived=` present means the ontology is PROJECTED — regenerated from the named source file,
hand-written by nobody — and it renders visibly distinct, so a reader never mistakes a projection
for an authored standard. Hand-editing a projected block is drift by definition.

## Addresses — one grammar, dialable verbatim

`to=` and `ref=` take one shape: `concept:<id>` (resolves in the current scope) or
`concept:<scope>:<id>` (crosses the ladder). A store key and a pointer checker resolve one grammar,
not two.

**Every address the grammar writes is dialable verbatim**: a `docs=` or `to=` value handed to
`context()` exactly as it appears returns the content it names — the chunk, or the authored concept
block. The `concepts` verb (the navigating door) takes the same addresses and returns STRUCTURE —
the lookup, the edges, the browse. A pointer is one dial, which is what lets a skill thin back to
pointers: the pointer got as cheap as the restatement.

**A heading address is the LITERAL heading text, with the file extension** — `README.md#Quick
Start`, never `README#quick-start`. The resolver compares the asked string against the heading line
stripped of its `#`s and trimmed; a slug resolves nothing. Measured 2026-12-24: four slug-form
addresses across three documents, all the same mistake — including in the first draft of this very
corpus, minted minutes after the convention was already written down elsewhere.

**Resolution is necessary, not sufficient.** A `docs=` can resolve to stale prose (measured: a
version table two majors behind the packages). The pointer checker proves REACH; doc-maintenance
proves TRUTH.

## Provenance is a field, never an edge

- **`docs=`** — WHAT DOCUMENTS IT: a `|`-separated list of full dialable corpus addresses
  (`corpus:<name>:<source>#<heading>`).
- **`from=`** — WHAT DECIDED IT: a `|`-separated list of registered-document addresses (`RFC-078`,
  `G-91`, cross-repo `<project>:RFC-nnn`). Write the project code in its real casing —
  `buAPI:G-91` — and see the casing reading below for what that is and is not.

Neither is an edge, because the handbook and the decision record are NOT nodes in the graph (G-105).
This is also what keeps the ladder honest: a genuinely system-subject concept authored in a
project's repo stays legal — provenance is a field, never a promotion.

### A project code in `from=` is forgiven its casing; the same code as a registry key is not

**Write the real casing as a LEGIBILITY convention, never as a resolution requirement** — four of
nine registered codes carry capitals, so `buAPI:G-91` is what a reader recognises. The resolver is
deliberately more forgiving: `checkProvenance` compares the project half CASE-INSENSITIVELY while
the id stays authoritative, so `buapi:G-91` resolves clean and a genuinely wrong project is still
caught — `autobot:G-91` answers *"G-91 is registered in buAPI, not autobot"*. The forgiveness is
narrow and right: the id is the address, casing is a human-error surface.

**This chapter asserted the opposite until 2026-12-24**, on a finding its author has since retracted
— a stand-in pointer checker was stricter than the real one and its strictness was mistaken for a
defect (systemlynx, RFC-096). The retraction is recorded rather than quietly edited away, because a
false *cannot* with a reason attached is the kind that sends an author chasing a non-problem.

**And the forgiveness does NOT generalise — measured both directions, 2026-12-24.** A project code
used as a REGISTRY KEY is case-exact: `registry({projectCode:"AUTOBOT"})` answers with nothing where
`autobot` answers with thirty documents. So provenance forgives casing and the registry does not;
whoever assumes one rule covers both is wrong in whichever direction they guessed.

**The span rule:** a concept's prose span in a document is the UNION of the heading sections its
`docs=` names, each section ending at the next heading of same-or-higher depth. The stanza defines
the cuts; the chunk is transport. Editing prose UNDER a pointed heading leaves the pointer resolving.

## `aliases=` — the phrasings a stranger would search, and the field is load-bearing

**THE SPACE NEVER READS A NAME.** `bodyText` in `concepts.cjs` is `[rec.body, rec.why]` and nothing
else (`:269` as of 2026-12-25) — not the `label=`, not the `id=`. So a concept is findable by exactly
the words its body and its `Why:` spell, and renaming it moves no answer. `aliases=` is the only
field that puts a name into the space: each entry is embedded as its own ENTRY VECTOR resolving to
the concept (`:275`, `kind: "alias"`), read off the stanza through the same `listAttr` as `docs=` and
`from=` (`:868`), and excluded from pairwise readings so an alias can never read as a duplicate
(autobot RFC-091). His instruction, which is what the field exists for: *"sometimes you search
something and you don't get the right thing back — adding aliases into the search."*

**Seven of eight concepts did not answer to their own name.** Measured by systemlynx 2026-12-24
across every major of the reference ontology — the most obvious question form there is, asked of the
ontology written as this grammar's worked example:

| asked | before | after `aliases=` |
|---|---|---|
| Service | `node-client` 0.6616 — `service` **not in top 5** | `service` **0.9231** `via:alias` |
| App | `node-client` 0.6810 — `app` **not in top 5** | `app` **0.9280** `via:alias` |
| Client | `node-client` 0.7373 — `client` #5 | `client` **0.9292** `via:alias` |
| ServerManager | `browser-client` 0.7007 — #5 | **0.9488** `via:alias` |
| LoadBalancer | `tentacle` 0.6606 — #2 | **0.9338** `via:alias` |
| Dispatcher | `node-client` 0.6152 — **not in top 5** | **0.9361** `via:alias` |
| HttpClient | `browser-client` 0.7224 — #5 | **0.9435** `via:alias` |
| MCPServer | `mcp-server` 0.6405 — #1 | **0.9410** `via:alias` |

Not an edge case and not one badly written concept. The field is load-bearing for name retrieval,
and an ontology without it is reachable only by somebody who already knows its wording.

### Qualified names only — and a family is aliased whole, or not at all

**A matched alias DOMINATES a ranking rather than nudging it** — 0.92-0.95 against 0.60-0.80 for
every body in that ontology. Two consequences, both measured the expensive way:

- **Bare nouns bleed.** `the Client`, `the HttpClient`, `a Service` put `http-client` second on every
  client question in the ontology. Write `SystemLynx HttpClient`, never `the HttpClient`.
- **Exempting the member that already works BREAKS it.** `MCPServer` was the one major that passed,
  so it was left alone — and it then failed, beaten by a concept that had just been aliased.
  Exempting a concept from a change that reorders all of its competitors is itself a change to it.

So an alias is never a local edit, and that is the reason for both rules rather than taste. A
neighbouring claim's probe can lose its top hit with no knowledge lost at all; the honest move is to
record that in the claim, never to tune the aliases until the old probe looks right. Tuning there is
fitting the instrument to the test.

### Two mechanism stories that are wrong, kept because a reader reaches for both

- **"A short, name-dense body wins every generic question."** Narrowing `node-client`'s body — which
  enumerated four other concepts — moved Service 0.711 to 0.662, and it was *still* top. Worth doing
  as hygiene; it is not the fix.
- **"A concept's name is invisible unless its body spells it."** Refuted by a counterexample in the
  same ontology: `MCPServer`, the only major that passed, names itself **zero** times, while
  `Client`, which failed at rank five, names itself **six**. Frequency does not predict it.

### When the field takes effect — a row carrying an alias is not the same fact as the space carrying it

**The record and the vectors are written separately, and no surface distinguishes those two states.**
Measured 2026-12-24: every concept row carried its aliases correctly while **0 of 13 alias vectors
were present** in a 53-vector collection. An author who adds five aliases, asks their stranger's
question and sees nothing change would conclude the phrasings were wrong, or that the field does not
work. Repaired with `reindex()` — 53 vectors to 66, `{concept: 53, alias: 13}` — after which the same
questions answered first.

So an unchanged answer after adding aliases means RE-INDEX before it means the phrasings are wrong.

### Three behaviours of the field the attribute table does not carry

- **An alias equal to the concept's own id is dropped** (`:204`), silently. Aliasing a concept with
  its own name does nothing.
- **The LOOKUP resolves by alias too, not only the search** — `concepts({id})` finds a concept by any
  of its aliases and says `via:alias` when it did (`:431`). Both halves of the arc's requirement hold.
- **A record may carry aliases its stanza never named, and rewriting the stanza will not remove
  them.** When two concepts merge, the retired one's id and aliases move onto the survivor (`:514`)
  so the dropped name keeps reaching, and those merge-earned aliases survive an authored replace
  (`:232`). The stanza is the authored half of the record, never the whole of it.

## AN OPENER IS ONE LINE

The translator reads line by line, and a press writes back BY LINE NUMBER — so a pretty-printed
opener split across lines is not style, it is an unparseable block: the tag never matches, the body
never folds, and the lost-blocks guard names it. Measured 2026-12-24 on the reference ontology's
first draft — every concept in it wrote the split form, taught by an example that has since been
corrected. A long attribute line is the accepted cost; every block in the system already pays it.

And indentation is spent carefully: four leading spaces is markdown's code-block trigger, so blocks
sit flush-left inside their containers.

**The checker corollary: any instrument reading these blocks must be line-oriented, for the same
reason the blocks are.** A checker that matches concepts its own way (a DOTALL regex spanning split
openers) validates documents the engine cannot read, and reports a false CLEAN that claims then get
marked against. Measured 2026-12-24: an author following a bad example AND a checker that agreed
with the author instead of the engine — nothing in that repo could catch it. The rule one rung down
is RFC-093's: the checker asks the CHUNKER what a heading is; a checker that asks ITSELF what a
concept is makes the same mistake, one level up.

## Why a document carries a stanza — the reasons, as a menu

A stanza is an `<ontology>` block at a document's foot, scoped to the rung its concepts belong on —
`project:<code>` for a repo's document, `agent:<slot>` for a skill's own — and OPENING WITH ITS
SELF-CONCEPT — the concept of the thing the document IS — which is what makes the document a node in
the graph and gives the ladder a place to land. An author chooses what to set up BY REASON:

- **a frame to return to** — the stanza's concepts are COLLECTED when the document is opened, so they
  stand for the run: delivered at the moments that matter (the compaction boundary, decision points),
  searchable between them, and present on the far side of a compaction rather than paraphrased. What
  an author writes here is what the next agent STANDS ON, not a menu they might browse — the agent's
  judgment arrives as a drop
- **a node in the graph, with a LIMIT worth knowing before you lean on it** — the self-concept names
  what the document IS. It does not make the document an addressable node: the store holds concepts,
  not documents, and a `uses` leaf written at ontology level rather than inside a `<concept>` is
  stored nowhere at all. What ties concepts to a document is `home=`, and what makes the document
  reachable is its registry row
- **the cuts** — the stanza defines concept-complete delivery for the document's prose
- **attention** — the next agent learns the concepts EXIST, which is what prevents the mistake
- **routing** — `governed-by` names the procedure when the material is touched

**And the exemption, stated as deliberately as the uses:** an ephemeral document may skip the stanza.
A report that expires unpointed owes nothing; the gradient does the pushing — agents meeting
stanza'd documents adopt the practice, the leaf's own precedent.

## governed-by — one or two skills OWN a subject

`governed-by` routes by SUBJECT — the third delivery channel beside hooks (moment) and skill
descriptions (task-shape): touch the material and the material names its procedure. The bound is ONE
OR TWO skills per concept. A concept every skill advertises into is a pointer that aims nothing, and
a skill no concept owns is unroutable — both are `skill-maintenance` findings.

## The four verbs the first real framework ontology needed

Added here rather than left in SystemLynx's document, because the lateral set is extensible HERE and
a verb coined in a consumer is a dialect. Measured over `systemlynx/docs/ONTOLOGY.md` — 26 concepts,
57 relations, the first ontology written for a whole codebase rather than for a handbook.

**`uses` — 10 of the 57 edges, and the workhorse nothing shipped.** *A reaches for B's door.* It is
not `has-part`: the Client is not made of the HttpClient, it calls it, and a transport is
replaceable where a part is not. It is not `loaded-by` either, which names ONE specific door
(`Client.loadService`) rather than the general fact of depending on one. A framework's world turns
out to be mostly this verb, which is unsurprising in hindsight — a handbook describes procedures
that OWN subjects, and a codebase describes components that CALL each other.

**`mirrors` — the one symmetric lateral, and the only verb legitimately written at both ends.**
Everywhere else a reciprocal edge is a second copy of one fact and gets dropped. A mirror is
different: each end genuinely states the other's existence, and a reader arriving at either half
must learn there is another. SystemLynx's case is two parallel client implementations with no shared
core — `relationship="parallel files, not a shared core — a fix in one is not a fix"` — where
knowing about the twin IS the knowledge. Write it twice on purpose.

**`proxies` / `proxied-by` — a stand-in presenting another's surface across a boundary.** `proxies`
points at what is being stood in for; `proxied-by` is the inverse, used where the proxied thing is
the concept a reader lands on first. A ClientModule proxies a ServerModule: same method names, and
the call crosses a wire.

**AND THE LESSON THAT COST THE MOST: a proxy is NOT an `is-a`.** Written while correcting a reversed
`proxied-by`, and it was worse than the error it replaced. `is-a` is the UP verb — it puts the
subject into a kind, and everything true of the kind becomes true of the subject. A proxy shares a
SURFACE and almost nothing else: a ClientModule has the ServerModule's method names and none of its
behaviour, does not run its code, and fails in ways the original cannot (the wire). Reaching for
`is-a` because two things look alike from one angle is how a taxonomy acquires a lie that reads as
structure. The surface is `proxies`; the kind is `is-a`; they are not near each other.

## Casing — Title Case names the abstraction

**Title Case names the abstraction, lowercase is the generic noun.** The authority is the code's own
exports: `Client` is SystemLynx's Client; a client is any old client. Two edges so nobody
over-applies it:

- the generic stays lowercase where the generic IS the point — an id-collision argument about "four
  projects' clients" loses its force in Title Case
- `id=` and `label=` go OPPOSITE ways by the grammar: the id is a kebab-lowercase address and the
  store key; the label carries the name. "Fixing" an id's casing breaks the key.

## Class and instance — authored classes, projected censuses

Classes are authored; instances are mostly PROJECTED — a census is recomputed from the thing it
counts, never maintained by hand. An authored instance buys its seat the same way any concept does:
by being worth referencing. The projector enumerates, the author curates.

**The root-concept shape:** a scope's top layer is honestly hub-shaped — a framework's root carries
a long relation list because it defines the whole. LONG BUT NOT TOTAL: the root lists the majors as
a table of contents, the parts carry their own structure one hop down, and the payoff is
orientation — the root's fan-out is the map a cold reader lands on.

## No reasoner — the agent is the reasoner

No OWL reasoner ships, ever-until-a-customer (`o19`): OWL contributes vocabulary only, and the agent
IS the reasoner. Nothing inherits, nothing infers, nothing fires on a subsumption. The revisit
condition is a real customer for readerless inference — a consumer that needs conclusions drawn with
no agent in the loop. Until one exists, machinery would be maintained by nobody for nobody.

---

<ontology scope="system" label="The concept grammar" at="1798617600000">

<concept id="meta-ontology" label="The meta-ontology" docs="corpus:meta-ontology:the-concept-grammar.md#The concept grammar — the model, defined in itself" from="RFC-085">
The grammar of the concept model, defined in the model: what a concept, a relation, an ontology and
a stanza are, the scope ladder, the address forms, and the laws (one-line openers, provenance as
fields, the span rule, casing, governed-by's bound).

**Why:** so the model has one standard to conform to and one place where its limits are argued —
refinements from the proving ground land here, not in side-channels.

<relation verb="is-a" to="concept:corpus" relationship="a permanent corpus, carried by everyone, retrieved by question" />
<relation verb="governed-by" to="concept:skill-authoring" relationship="the stanza instruction and the foot's three-part shape are its procedure" />
<relation verb="rendered-by" to="concept:block-ontology" relationship="the window's drawing of a stanza — `:::ontology` renders the scoped container with its concepts as structured entries. Declared here because the block's side is projected and same-head pairs are the authored side's to connect" />
</concept>

<concept id="concept" label="Concept" docs="corpus:meta-ontology:the-concept-grammar.md#What a concept is" from="RFC-085">
A formal statement of what a thing IS: a body, an optional operational Why, provenance fields, and a
scope on the ladder — worth referencing or not written.

**Why:** so knowledge has an ADDRESS — a thing an agent can hold, a gate can require, and a graph
can reach — instead of living as prose duplicated across notes.

<relation verb="has-part" to="concept:relation" relationship="the typed edges a concept carries to its neighbours" />
<relation verb="rendered-by" to="concept:block-concept" relationship="the window's drawing of one — the `concept` block renders a declaration as a structured entry inside its stanza. Declared here because the block's side is projected and same-head pairs are the authored side's to connect" />
</concept>

<concept id="relation" label="Relation" docs="corpus:meta-ontology:the-concept-grammar.md#What a relation is — the edge, and its discipline" from="RFC-085">
The typed edge: a direction verb, a concept-only target, the substance in its relationship
attribute — read aloud, a sentence.

**Why:** so connections are sayable and walkable instead of implied — and so documentation can never
dress as an edge, which the renderer refuses visibly.

<relation verb="applies-to" to="concept:concept" relationship="`to=` takes a concept address and NOTHING else — which is why what documents a concept is the `docs=` field and never an edge" />
<relation verb="rendered-by" to="concept:block-relation" relationship="the window's drawing of one — the `relation` leaf renders an edge with its verb and sentence inside its concept's entry. Declared here because the block's side is projected and same-head pairs are the authored side's to connect" />
</concept>

<concept id="alias" label="Alias" docs="corpus:meta-ontology:the-concept-grammar.md#`aliases=` — the phrasings a stranger would search, and the field is load-bearing" from="RFC-085|G-116|autobot:RFC-091">
An alternative name a concept answers to: a `|`-separated entry in `aliases=`, embedded as its own
entry vector resolving to the concept and excluded from pairwise readings. The only field that puts
a NAME into the space — the ranking reads a concept's body and its `Why:` and nothing else, so an
alias is what makes a concept reachable by somebody who does not already know its wording, and a
rename is not.

**Why:** because correct knowledge nobody can phrase their way to is unrecorded in practice — seven
of eight majors of the reference ontology did not answer to their own name until the field was used.

<relation verb="applies-to" to="concept:concept" relationship="a FIELD a concept carries, never an edge — `to=` takes a concept address and an alias is a string, which is the same reason provenance is a field" />
</concept>

<concept id="stanza" label="Stanza" docs="corpus:meta-ontology:the-concept-grammar.md#Why a document carries a stanza — the reasons, as a menu" from="RFC-085|RFC-087">
An ontology block at a document's foot, opening with its self-concept — the document as a node in
the graph, its concepts chosen by reason off the menu, with the ephemeral exemption stated.

**Why:** so what a document is ABOUT is as addressable as what it decided.

<relation verb="governed-by" to="concept:skill-authoring" relationship="every authoring skill instructs the stanza; skill-authoring owns the foot's shape" />
</concept>

</ontology>
