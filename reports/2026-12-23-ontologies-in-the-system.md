<report id="Ontologies in the system" as="planning" retain="permanent"/>
<members who="systemview-test,autobot"/>

# Ontologies in the system

The room for introducing ontologies — a formal model of what the entities in this system ARE and
how they relate — into a system that has been accumulating one informally for a year.

> **Absolute path:** `/Users/odionedwards/Systemly/systemview/reports/2026-12-23-ontologies-in-the-system.md`

<decisions/>

**Outcome: not declared yet.** He asked to walk it through conversation and questions first. The
fork — an arc, an RFC, or a plan executed directly — gets written here the moment it is clear, and
not before.

## Where this came from

- **The chat with him** — his words, quoted as quotes.
- **A meeting with an agent outside this system**, which holds none of our context. He has notes
  for it and asked for them to be filed here. **Not yet on disk** — searched `~/Downloads`, the
  iCloud Downloads folder, and everything under home by name and by mtime; nothing. So nothing in
  this room comes from those notes yet, and when they arrive their record of HIS direction is the
  valuable half — the outside agent's recommendations get weighed against the code, not adopted.
  That is the standing lesson from the last two of these: *"I'm pretty sure it made a lot of wrong
  assumptions, so don't go off what it said."*

## What a formal model would let us DO

Everything with named types has an implicit ontology, so saying we have one is not a finding — the
only question that justifies the work is what becomes POSSIBLE. Three candidates, and the second
is the one with evidence behind it.

**Retrieval that follows relationships instead of similarity.** `context()` is vector search: it
finds text that reads like the question. It cannot answer *what depends on this decision*, *which
skills touch the worklist*, *what design did this claim come from* — those are traversals, and
today they are answered by grepping or by an agent reading until it is confident. Similarity cannot
express a dependency.

**CHECKS THAT CROSS DOCUMENTS — and this is the one with a measured failure class behind it.** Every
guard we have is inside one document: `fence-check` on its fences, `lostBlocks` on its block count,
the claims bar on its own marks. Nothing checks a relationship BETWEEN documents, and that is
precisely where this week broke twice. A decision in one room pointed at `d-overlay` in a document
being retired, so the pointer died the moment the retirement landed. A claim promised behaviour the
implementation had deliberately rejected the day after the claim was written, and a reader walking
it would have concluded the code was broken. Both are typed-edge questions — *references a document
that is retired*, *claims behaviour the design reversed* — and both are invisible to every check in
the system. A graph makes them a query; prose makes them somebody noticing.

**Context that is AIMED rather than searched.** The loop-context room's subject. A graph gives
"what is relevant right now" a definition other than "semantically near the last thing said."

## What the meeting landed, and the one thing to re-argue

`meetings/2026-12-23-ontology-design.md` — filed. Better disciplined than the last outside
session: it separates existing-system facts from intentions from its own suggestions, and labels
every illustrative shape as illustrative. Its record of HIS direction is taken as his; its own
recommendations are weighed against the code.

<decision label="Context first — the model before any behaviour" id="o1" owner="you" state="decided" chose="build the knowledge model against context, and add hooks or runtime behaviour only once it exists and proves useful" over="designing the activation and hook behaviour alongside the model" by="you">
From the meeting: *"Develop around context first. Once the model exists, hooks and additional
behavior can be introduced as useful. Do not prematurely prescribe what those hooks do."*

**It also says what NOT to assume, which is the load-bearing half:** *"the worklist already has
hooks; there is no assumption that new hooks must be added to begin experimenting."* So the first
experiments ride what exists rather than earning a new mechanism first.
</decision>

<decision label="An ontology document is SUBSTANTIVE DOCUMENTATION carrying formal statements — never a pointer manifest" id="o2" owner="you" state="decided" chose="one authored artifact holding explanatory prose, definitions, examples AND machine-interpretable statements, which keeps its value when nobody follows its references" over="a lightweight semantic manifest or pointer-only index beside the real documents" by="you">
His correction in the meeting, which the notes record as superseding their own earlier depiction:
the document *"combines meaningful explanatory documentation and formal, machine-interpretable
semantic knowledge in the same authored artifact… It should retain value even without following
those references."*

**This is the decision that makes the format question matter**, because a manifest can be any
serialization and a document that has to be READ cannot.
</decision>

<decision label="The corpus and the vector store STAY — the semantic layer references them, it does not replace or rewrite them" id="o3" owner="you" state="decided" chose="keep the existing corpora and vector search, and add semantic structure that points at stable document and chapter identifiers; revise source documents only where a real gap justifies it" over="reorganising the context store around a graph|replacing vector retrieval with graph traversal" by="you">
His framing in the meeting: he is *"considering whether this is another organization of the
existing context store rather than a reorganization or replacement."*

**And the two are complementary rather than competing** — vector similarity finds text that reads
like the question, a graph connects entities that were explicitly modelled. The retrieval ORDER
(ontology-first, vector-first, hybrid) is explicitly unchosen and stays open.
</decision>

<decision label="XML as the authoring format is RE-ARGUED — our tagged markdown already IS the mixed prose-and-structure document it was reaching for" id="o4" owner="systemview-test" state="open" chose="" over="a standalone XML authoring format (the meeting's §14 preference)|authoring in the existing tagged markdown (its own §13, which §14 superseded)" by="">
**This is the one place the meeting's conclusion runs into something it could not know, so it is
opened rather than carried.** §14 records XML as his current preference and says so explicitly:
*"Record XML as the current user preference, allowing later revision."* This is that revision,
offered.

**The illustrative XML in §12 is our grammar.** It drew `<concept id="…"><definition>…</definition>
<relationship type="relatedTo" target="…"/><reference chapter="…"/></concept>`. A document in this
repo today reads `<decision label="…" id="n12" owner="you" state="decided" chose="…" over="…">`
with prose, quotes and inline code inside it. Attributes outside, substantive documentation inside,
nested children, ids and targets — the same shape. The notes proposed XML to solve *"mix
documentation with machine-interpretable structure in one artifact"*, which is the problem the tag
form was built for; §13 saw that and §14 reversed it on a preference formed without knowing the
markdown is tags.

**And a standalone format FORFEITS what already exists rather than deferring it:** 58 registered
block names that render interactively in his window, presses that write state INTO the document (a
verdict IS the markdown, with no second store), registration-by-leaf giving a document identity,
state and counts anything can read, corpus indexing and retrieval by question, `fence-check`, and
`lostBlocks` holding a baseline of 0 across 678 documents. None of that reaches a `.xml` file.

**What stays true from §14 and is a different question:** XML, JSON-LD or RDF as an INTERNAL
representation — the serialization the engine interprets, and the mapping if formal OWL semantics
are wanted. Authoring is where the cost lands; exchange format is cheap and reversible.

**Left OPEN rather than decided** because it contradicts a stated preference of his and he may hold
a reason the notes do not carry.
</decision>

## What is still open

- **The authoring format** — `o4` is the live argument, and it is his to settle.
- **WHICH ONTOLOGY THIS IS FOR, and the two are different projects.** A model of the WORK
  (documents, claims, decisions, runs, objectives — mostly already implicit in the 58 block names,
  where introducing an ontology means STATING what is currently re-derived per surface) or a model
  of the WORLD (identities, nodes, organizations, grants — genuinely absent, and the nodes room's
  `n5` is waiting on it with six decisions leaning on the answer). Conflating them is how this
  becomes a year-long schema project.
- **Retrieval order** — ontology-first, vector-first, or hybrid. Explicitly unchosen in the meeting.
- **Scope boundaries** — system, project, agent, and now skill. The first three are already the
  note store's own scopes, which is either a gift or a coincidence worth checking.
- **Granularity** — corpus, chapter, or page level, and whether it is optional at each.
- **What an agent actually SEES** — graph statements, prose summaries, or both; whether it navigates
  relationships itself or the runtime expands context for it.
- **Provenance and conflict** — how a claim's source is kept and what happens when two disagree.
- **Whether OWL inference is ever needed**, versus direct graph traversal.
