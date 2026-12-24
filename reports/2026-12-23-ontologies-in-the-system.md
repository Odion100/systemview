<report id="Ontologies in the system" as="planning" retain="permanent"/>
<members who="systemview-test,autobot"/>

# Ontologies in the system

The room for introducing ontologies — a formal model of what the entities in this system ARE and
how they relate — into a system that has been accumulating one informally for a year.

> **Absolute path:** `/Users/odionedwards/Systemly/systemview/reports/2026-12-23-ontologies-in-the-system.md`

<decisions/>

**Outcome: an ARC.** His words: *"we got to think about all the skills this is going to update,
because this is going to update a lot of things in the system. So of course do an arc, of course."*
The reach is why: the store's write path, the retrieval path, the skills that teach both,
loop context, and the documents themselves — several owners, several repos, one model underneath.
The hand-off to `arc-authoring` happens after he walks the footer.

## Where this came from

- **The chat with him** — his words, quoted as quotes.
- **A meeting with an agent outside this system**, which holds none of our context. His notes from
  it are filed at `meetings/2026-12-23-ontology-design.md` — he copied them in himself. Their record
  of HIS direction is the valuable half; the outside agent's recommendations get weighed against the
  code, not adopted. That is the standing lesson from the last two of these: *"I'm pretty sure it
  made a lot of wrong assumptions, so don't go off what it said."*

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

<decision label="Nothing is thrown away — the corpora, the files and the vector machinery STAY; what the index HOLDS becomes the concept set" id="o3" owner="you" state="decided" chose="keep every corpus, file and chunk, and keep vector search as the machinery — with the concept set as what embeds (o13) and semantic structure pointing at stable heading identifiers; revise source documents only where a real gap justifies it" over="reorganising the context store around a graph|a second store built beside the first" by="you">
His framing in the meeting: he is *"considering whether this is another organization of the
existing context store rather than a reorganization or replacement."* That holds: no document
moves, no chunk is rewritten, the embedding machinery is untouched — the change is what it is
POINTED AT.

**And the two operations are complementary rather than competing** — vector similarity finds the
CONCEPT that reads like the question; the graph and its pointers deliver the prose that was
explicitly modelled. The retrieval ORDER (concept-first, vector-fallback, hybrid) stays open in
the footer.
</decision>

<decision label="Authored in our own tagged markdown — not a standalone XML format" id="o4" owner="you" state="decided" chose="ontologies are authored as documents in the existing tagged-markdown grammar, which is already attributes-outside and substantive-prose-inside, and already renders, presses, registers, indexes and is guarded" over="a standalone XML authoring format|a pointer-only manifest" by="you">
The meeting's §14 recorded XML as his preference and said so explicitly — *"record XML as the
current user preference, allowing later revision."* This is that revision, and it is his: *"instead
of the XML, of course, which was — I didn't know we were already parsing it in our markdown."*

**The illustrative XML in §12 was our grammar.** It drew `<concept id="…"><definition>…</definition>
<relationship type="relatedTo" target="…"/><reference chapter="…"/></concept>`. A document in this
repo reads `<decision label="…" id="n12" owner="you" state="decided" chose="…" over="…">` with
prose, quotes and inline code inside it — attributes outside, substantive documentation inside,
nested children, ids and targets. The notes reached for XML to solve mixing documentation with
machine-interpretable structure, which is the problem the tag form was built for.

**And `o5` is what makes the format decisive rather than aesthetic.** If the value is that an agent
knows a concept EXISTS, the thing has to be DELIVERABLE at the moment context is composed —
retrievable as a chapter, injectable by a hook, renderable in the window. The tag form has every
one of those paths; a `.xml` file has none of them. Format follows delivery.

**What stays open and is a different question:** XML, JSON-LD or RDF as an INTERNAL representation
— what the engine interprets, and the mapping if formal OWL semantics are ever wanted. Cheap and
reversible, because nobody authors it.
</decision>

<decision label="The WHY is attention, not retrieval — knowing a concept EXISTS is what prevents the mistake" id="o5" owner="you" state="decided" chose="ontologies earn their place by changing what an agent knows is there, so the words in front of it steer what it reaches for; retrieval quality is a consequence rather than the goal" over="ontologies as a better search index|ontologies as a reasoning layer" by="you">
His argument, and it replaced three weaker ones of mine that were all about retrieval: *"agents
connect concepts across tokens… the words that are in front of you could affect the focus of you
going up your contexts. Just knowing that these particular concepts exist — if it was running
context, however we implement it — will make you make way less mistakes."*

**IT IS AN ACCURATE DESCRIPTION OF HOW THIS AGENT ACTUALLY FAILS ON THE WORK — and the evidence
has to be about the work, which took a correction.** The case was first argued with three incidents
and two of them were padding: an unreadable folder and a missing field on a payload. His ruling:
*"that doesn't qualify for anything… such an incidental thing. Who cares? It's about the work we
do."* Right — they were recent and countable, which is not the same as weighing anything.

**The one that weighs:** note `owb8` held the leaf-children rule for forty days, was read once, and
the rule was rediscovered the hard way across FIVE block defects spanning three dates — `::question`,
`callout`, `cmd`, and then `decision`/`ask`/`callout`/`instructions` all drawing their text twice.
A whole defect class, re-derived, with the answer already written down. The search was never run,
because there was no reason to believe there was anything to ask. **A better index answers none of
that; knowing the concept exists answers all of it.**

**AND IT RECASTS CONTEXT RETRIEVAL AS BUILDING RATHER THAN QUERYING.** His line: *"it could allow
you to really build your context without doing a stupid-ass search that just brings back a whole
bunch of chapters based on similarity and different random chunks. You could be building up your
context when you come back off a context retrieval."* Coming off a compaction the need is not a
ranked list — it is assembling from a structure known to be there. That is a different verb, and
it is the one the `context-retrieval` skill is missing.
</decision>

<decision label="Maintaining it is CHEAP, because it rides maintenance that already runs — and drift is the smaller, fixable risk" id="o6" owner="you" state="decided" chose="ontology upkeep attaches to the maintenance skills that already fire on a rhythm, declared optionally at corpus, chapter or document level, so authoring only ever covers what somebody chose to author" over="treating hand-maintained semantic structure as a standing liability that must be avoided" by="you">
**He answered a pushback of mine, and the pushback was one he had already ruled out.** I argued
that defining is cheap and maintaining is not, and that a drifted ontology answers confidently and
is therefore worse than none. His reply: *"maintaining is cheap and easy, bro… we have our
maintenance skills. It becomes very easy for us to build a habit of every time we update
documentation, we update the ontologies. It's almost like you saying ontologies are hard to
maintain, like context is hard to maintain — context maintenance, and you're five points away from
running context maintenance every time you do a compaction. So it's easy to maintain."*

**And the drift half was settled on 2026-12-09**, in words that are loaded into this agent's own
context every session: duplication is not the enemy, context must be REACHABLE at the moment it is
needed, *"drift is the smaller, fixable risk."* Raising drift as a blocker here was raising an
objection against a standing ruling.

**WHY HIS ANSWER HOLDS, stated so it can be checked rather than taken:** the habit does not have to
be invented. `doc-maintenance` already walks one topic, inventories the code, mines the notes,
folds, checks the cuts and re-indexes — on a rhythm, with a run that is chased. "And update the
ontology" is a step inside a procedure that already fires, not a new discipline competing for
attention. Optionality does the rest: nothing obliges a chapter to carry one.

**THE ONE REFINEMENT THIS LEAVES, and it makes the authored layer smaller rather than the project
harder — mine, recorded to be walked back.** Where a piece can be PROJECTED from something that
already has to be true, it cannot be wrong at all, which is better than maintained-correctly: block
types from the registry (real code, 58 names with their attributes), document kinds and states from
the leaves the parser already reads, capabilities from the three tables `app-contract.js` guards,
projects and agents and services from their registries. Hand-authoring is then for the part that
carries MEANING — what a thing is for, what it must not be confused with — which is the part no
code can state and the part his `o2` says the document exists to hold.
</decision>

<decision label="STATIC and DYNAMIC are two halves, and the dynamic half is already derived — it needs a shape, not maintenance" id="o7" owner="you" state="decided" chose="separate what a thing IS (authored, maintained on the documentation rhythm) from what is TRUE RIGHT NOW (projected from what the system already computes), so only the static half is ever written by hand" over="one authored model covering both|modelling live state as authored assertions" by="you">
His distinction: *"there's dynamic ontologies and then there's ontologies that are very static…
just for us, in our system, we have more static concepts and dynamic concepts."*

**The dynamic half is already computed and then thrown away, which is why it costs nothing.**
`blocks.cjs` derives a document's states, its claim marks, which proofs are present and every count
anything reads — on every parse. The registries hold which projects, agents and services exist. The
worklist holds which runs are open and what they are sourced from. Those are graph facts already;
they are simply stored per-surface and re-read by whoever needs them. So this half is a PROJECTION,
not an authoring burden: nothing to update, and it cannot drift from the thing it is projected from.

**Which leaves hand-authoring to the static half alone** — what a claim is, what a gap is for, what
must not be confused with what. That is the part `o2` says the document exists to carry, and the
part no code can state.

**And it is the distinction that scales to the organizational case he is pointing at:** people,
companies and relationships are mostly static concepts with dynamic membership. Same split, bigger
vocabulary.
</decision>

<decision label="Ontologies live at EVERY granularity — a document of their own, a stanza in any document, and a corpus-level one" id="o8" owner="you" state="decided" chose="an ontology may be a whole document, or a section at the end of an RFC, arc or skill, or declared for a corpus — optional at every level, loadable dynamically and injectable by hooks" over="one ontology per corpus only|a single system-level ontology" by="you">
His placement: *"ontologies can be their own entire document… each corpus probably could have
ontologies, while ontologies can go in any document. It could help all kinds of documents, skills,
everything — because skills is a folder, it can have an ontology thing. Ontologies probably can be
loaded dynamically or injected with hooks."*

**Macro and micro, in his words:** *"things that can help us on bigger concepts on the macro level,
but on the micro level, just like an ontology at the end of every RFC or ARC."*

**THE MICRO ONE IS THE UNLOCK AND IT IS THE CHEAPEST THING HERE.** A document today says what it
DECIDED — claims say what must be true — and nothing says what it is ABOUT. A stanza naming the
concepts a document touches makes every document an edge-bearing node, which is what turns "which
decisions depend on `n5`" from eighteen blocks read by hand into a query, lets a skill declare the
concepts it runs on instead of a hand-written loop-context string, and lets an agent's own doc
state its expertise so dispatch stops being a guess.

**And it is already the shape of the place it would go:** registration is by leaf, every block
carries attributes, every document already has an identity anything can point at. A stanza at the
end of an RFC needs no new mechanism — it needs a registered block name.

**And granularity never becomes a decision, which he closed on the footer walk:** *"granularity
becomes arbitrary when it's simply all markdown. Whether the ontology sits alone to define the
chapter, or sits on the pages… since it's flexible, I'll be able to move — who knows as we go."*
The grammar makes moving between page, chapter and corpus free, so the right level is discovered
in use, not chosen in advance.
</decision>

<decision label="We RUN off ontologies the way we run off runs — a practice first, machinery later or never" id="o9" owner="you" state="decided" chose="adopt it as a default posture carried by the skills, so the habit holds before any engine exists and a missing ontology is noticed the way a missing run is" over="integrating ontologies programmatically everywhere before they are used|a tooling project that must ship before the habit starts" by="you">
**His model, and it is the best answer in this room to how any of it becomes real:** *"we live off
the philosophy that most of the work we're doing is on a run. Sometimes when we slip, I look and
say, hold on, we're not doing an open run — and that happens very rarely. I wonder if we could live
off the same concept that we're always running off ontologies as well."*

**The run is the proof that this works, because the run is not enforced by machinery either.** It
holds because the skills carry it, because the surface draws it, and because its absence is
noticeable. Nothing refuses to execute when a run is missing. That is exactly the shape available
here: the skills declare and consult ontologies, the window shows them, and a folder with none is
visible as a folder with none.

**AND IT MEANS NOTHING HAS TO BE INTEGRATED FIRST.** His point: *"even if ontologies aren't
integrated all the time into our system — not every ontology has to be taken advantage of
programmatically. If we adopt the habit of using ontologies by integrating them into our skills, it
can be used all over. As you traverse folders, be just like an ontology document: OK, this is what
this is about."* A document that says what a folder is about pays for itself to a reader with zero
engine behind it, and every programmatic use is additive on top of a habit that already holds.
</decision>

<decision label="An agent keeps its OWN ontology — and that is where the behavioural things belong, anchored rather than free-floating" id="o10" owner="you" state="decided" chose="an agent-level ontology the agent maintains for itself, carrying what it judges worth remembering including behavioural material, anchored to concepts so it arrives when the concept is touched" over="behavioural knowledge as free-standing notes in the shared store|no agent-scoped layer at all" by="you">
His placement, offered in the same breath as cutting the padding above: *"that could be your
personal context, your agent-level context that you maintain. Imagine you maintain your own
agent-level ontologies, just to help you remember the things you think will be important — even
when you talk about the behaviour of shit."*

**AND HE SAID WHY HE DISTRUSTS BEHAVIOURAL NOTES, which is a sharper reason than the one the
maintenance doctrine gives:** *"I don't like behavioural shit for multiple reasons, because they're
usually recorded bad times that don't define everything."* A behavioural note is a recording of one
bad moment generalised into a law — measured elsewhere as fifteen of twenty-six notes in one
agent's scope being situational conclusions hardened into rules, several contradicting each other
about when to be cautious.

**ANCHORING IS WHAT PARTLY RESCUES THEM, and it is the same mechanism as everything else here.** A
free-floating behavioural note is a law with no trigger — nobody searches the store for how to
behave, which is why it is either delivered by subscription or dead. Anchored to a concept it stops
being a law and becomes something that arrives when that concept is in hand. His own framing:
*"when you think about context maintenance and building and context retrieval, then the behaviour
shit may not be ignored all the time."*

**And the whole layer is his to SEE:** *"maybe it becomes a part of our interactive markdown, and
becomes a context that we control and maintain, that I can see and inspect. Track."* Which is `o4`
arriving from the other direction — the format is the one he can read and press.
</decision>

<decision label="CLASSIFYING is where the rule meets you — saving context through an ontology is a gate at WRITE time" id="o11" owner="you" state="decided" chose="writing context goes through the ontology: you classify what you are saving against what exists, or extend it — and the act of reaching for a classification is the moment that classification's rules arrive" over="remember() staying an unguarded on-the-fly verb with its doctrine living only in a skill" by="you">
**His words, and they name a hole nothing else in this room had:** *"If you have to navigate an
ontology to save context — meaning you had to classify it based on what exists, or create a new
one — then maybe you would have realized in that moment. We lay behavioural as a trap. We have a
strict rule about behavioural, and then you can actually store behavioural when it's like, okay —
and at that moment, since you reached for behavioural, you'd get injected with the right rules at
that moment."*

**THE HOLE IS REAL AND IT IS SPECIFIC: `remember()` AND `context()` RUN ON THE FLY.** His own
diagnosis: *"it's not run by skills — you run context on the fly, you run remember on the fly. What
if you have to remember around an ontology?"* Everything this system knows about what a note should
be — the behavioural rule, the rule-versus-situational test, the measurement-not-the-inference rule
— lives inside `context-maintenance`, a skill that fires on a rhythm. None of it is present at the
moment a note is actually written, which is why the same classes of bad note keep being written
between passes and caught afterwards.

**CLASSIFICATION IS A RETRIEVAL TRIGGER, which is `o5` applied at write time rather than read
time.** `o5` says knowing a concept exists changes what you reach for. This says the reverse motion
is just as useful: reaching for a concept is a moment the system can answer. Choosing where a thing
goes is the only instant when the rules about that place are certainly relevant — so the gate costs
nothing and fires exactly once, on the write that needed it.

**And the trap is deliberate rather than prohibitive.** Behavioural material is not banned by this —
`o10` gives it a home — it is made to pass through the place where its own strict rule is waiting.
And the trap is THE SMALLEST THING, on his ruling when the run surface got walked: *"It doesn't
have to be a fucking scale. It's the smallest thing — 'behavioural notes need to be reviewed by
these standards.' Boom, that's it."* One hook, one injected line at the classification moment; the
agent judges itself holding the standard. The machinery exists today: a `remember()` that names its
classification is a matchable `tool.call` event — `o6`'s cheapness made concrete, nothing
invented.
</decision>

<decision label="Saving REQUIRES naming a concept, so the search stops being advice — and the store starts converging instead of growing" id="o12" owner="you" state="decided" chose="documentation and context are stored in ontology shape against a concept set the system knows, so writing anything begins by finding whether the concept exists and UPDATING it rather than adding beside it" over="remember() advising a search and a supersedes that nobody performs at write time" by="you">
His elaboration of `o11`: *"What if all of the documentation had the pieces stored in our ontology
shape? The system knows all the ontologies. And then when you start saving and storing things in
context, the system requires you to save them as ontologies — you would first search to see if
existing concepts exist, then you would discover that and UPDATE that rather than…"*

**THE FORCED SEARCH IS THE MECHANISM, AND THE FAILURE IT CLOSES IS MEASURED.** `remember()` today
ADVISES searching first and passing `supersedes` — advice that lives in a skill nobody is reading
at the moment of the write. The cost shows up as near-duplicates that only a later pass finds:
`owb8` and `3lal` each held the same leaf-children rule until one was merged into the other forty
days on, and fifteen of twenty-six notes in one agent's scope turned out to be one situational
conclusion wearing different words. Requiring a concept makes the search the FIRST STEP of writing
rather than a recommendation about it.

**WHICH TURNS THE STORE FROM APPEND-ONLY INTO SOMETHING THAT CONVERGES — the biggest change here.**
Correction moves to write time, performed by the agent that just learned the thing, instead of
audit time by somebody reconstructing why a note exists. The natural outcome of a write stops being
"a fourth note on this subject" and becomes "this concept holds three observations; here is a
fourth — or the second one is now wrong."

**And "the system knows all the ontologies" is what makes it affordable.** Asking whether something
exists goes to a vector store today and comes back ranked by similarity: a guess with a score.
Against an enumerable concept set it is a LOOKUP — exact, not ranked. Filing wants the second
operation, which is why this is cheap in exactly the place `o11` needs it to be.

**It also gives documentation a SECOND ADDRESSING SCHEME, which is mine to add rather than his.** A
corpus is chunked by heading and reached by similarity, which is why `docsPlan` exists at all — to
make cuts visible that are otherwise invisible and rot in silence. Concepts address the same prose
without depending on how it was sliced, so a bad cut stops being the only way in.

**THE COST TO RESPECT, and it is a design constraint rather than an objection:** this adds a step to
the cheapest and most frequent act in the system. A heavy gate gets routed around — `subscribe` was
answered carelessly until it was made REQUIRED, which is the precedent in both directions. The gate
has to be as cheap as `remember` is today, or it will not hold.
</decision>

<objective id="O-concept-grammar" owner="systemview-test" state="open">
**what we are building** — the meta-ontology: the grammar of the model itself, authored in our own
tagged markdown (`o4`) and defined in its own corpus (`o18`), because the model is documentation and
obeys its own rules. An `<ontology scope= label= at=>` container holds `<concept id= label= docs=>`
blocks whose body is substantive prose carrying a **Prevents:** line (the grain test, `o5`: a
concept earns existence by naming the mistake it prevents). Relations are self-closing leaves —
`<relation verb= to= how= />` — pointing concept-to-concept ONLY (`o18`): plain verbs for direction
(`is-a` up, `has-part` down, `loaded-by`/`applies-to` sideways), kind-prefixed targets, the
substance in `how=`. `docs=` is a field on the concept, never an edge, and it is the provenance. A
concept carries its LEVEL on the store's own scope ladder (`o15`), references flowing up, never
down. And the window renders all three tags as structured surfaces — an ontology must read as a
document, not as tag source, because agents and the user meet it in the window.

**requirements** —
- the grammar document exists, registered and indexed as its own corpus, defining concept, relation,
  ontology, the verb set with its three directions, `how=`, `docs=`, the prevents-line and the
  scope ladder — and it carries its own stanza, eating its own food
- `<ontology>`, `<concept>` and `<relation>` render in the window as structured blocks — never raw
  tag source
- a relation whose `to=` is not a concept address renders a visible refusal — documentation dressed
  as an edge is refusable, not absorbed
- the SystemLynx example in this report renders correctly as the conformance case
- a concept with no prevents-line is visibly incomplete on the rendered surface
- `<uses>` is registered alongside the three; `derived=` renders distinguishably, so a reader can
  tell a projected ontology from an authored one
- the existing guards (fence-check, lostBlocks, leaf registration) pass on documents carrying
  stanzas, with a test against the new container blocks
- the grammar corpus defines every verb shipped in any stanza, and documents the no-reasoner
  posture (`o19`) with its revisit condition
</objective>

<objective id="O-write-gate" owner="autobot" state="open" needs="O-concept-store">
**what we are building** — the gate inside the MCP verbs (`o11`, `o12`, `o16`): `remember()`
requires a concept. The save begins with an exact existence check and a semantic near-check against
the concept set — found means UPDATE that concept's observations rather than adding beside it; a
near-miss shows the neighbors before a new concept can be coined; genuinely new coins a concept
through the grammar. Mentions of other concepts in the body become edges with no second parameter
(`o16`). One behavioural trap: a save classified under a behavioural concept gets one injected
line — "behavioural notes are reviewed by these standards", with the pointer — his sizing: *"Boom,
that's it."* And `context()` goes concept-first: a subject hits the concept set, a hit returns the
authored block with its age, no hit falls back to chunk search (`o13`). The gate must cost what
`remember()` costs today — a heavy gate gets routed around (`o12`'s own constraint). And it is an
UPGRADE, not an invention: `remember()` already runs a near-dup check in its write motion
(`electron/agents/context.cjs:737`) — the gate turns that advisory check into the required
concept step.

**requirements** —
- a `remember()` naming no concept is refused, with the nearest existing concepts offered in the
  refusal — never silently accepted
- saving onto an existing concept UPDATES it: the fourth observation lands on the concept, not
  beside it as a fourth note
- concept names in a saved body resolve to edges readable from the concept with no extra parameter
- the behavioural hook fires at the classification moment and injects the standard, once per save
- `context()` with a subject answers from the concept set first and returns the authored block; a
  miss falls back to chunk search and says which layer answered
- the refusal points at the meta-ontology's doctrine, not only at a missing parameter
- a typo'd concept name does not silently coin a new drawer — coining is its own visible path
- no list-valued concept parameter exists; the one-home rule is structural, not advisory
</objective>


<objective id="O-stanza-practice" owner="systemview-test" state="open" needs="O-concept-grammar">
**what we are building** — the practice half, buildable the day the grammar exists (`o9`: practice
first, machinery later): every document-writing procedure adopts the stanza. `planning`,
`rfc-authoring`, `report-authoring`, `gap-authoring` and `arc-authoring` each instruct the stanza at
the document's foot and the lookup-first rule at coinage — reference an existing concept, never
redefine it (`o13`'s cross-document edge; `o12` doing double duty at the document level).
`assignment` — the open skill that runs everything — pulls the relevant ontologies at open: the
generic procedure as a loader for the long tail. And the `governed-by` discipline goes into the
meta-ontology: one or two skills OWN a subject; a concept every skill advertises into is a pointer
that aims nothing.

**requirements** —
- each named skill file carries the stanza instruction and the lookup-first coinage rule
- `assignment`'s procedure pulls the concepts for the subjects it opens on
- `skill-authoring`'s template carries the bottom-of-skill ontology section and what a skill's
  concepts arm when its run opens
- `study`'s deliverables extend: a study that ends in a corpus also ends in the concepts that
  address it — a corpus with no concepts is checkable as incomplete
- `skill-maintenance` audits `governed-by` both ways: a skill no concept owns, and a concept whose
  governed-by fan-out exceeds the one-or-two bound, are findings
- `arc-dispatch` and `delegation` briefs point at concept addresses for shared context rather than
  restating it
- the meta-ontology defines `governed-by` with its one-or-two bound
- a planning room opened after this lands coins its concepts through lookup-first — checkable on the
  next room's document
</objective>

<objective id="O-loop-context-concepts" owner="autobot" state="open" needs="O-concept-grammar">
**what we are building** — skill-carried concepts join loop context, on machinery that already
exists: skills already emit loop context while their run is open (this very room ran under one), so
a skill carrying its ontology at the bottom has those concepts armed when its run opens — *"if you
register ontologies, then they could become a part of the loop context… just like the worklist is
implemented during the skill."* Concepts are the densest tenant for the highest-rent surface:
definitions, not discussion, billed every turn. Manual loop-context strings stay — the concept pull
is additive. The fuller slot design (a face composing from position) is room 1's and arrives with
that room's slice, not this arc.

**requirements** —
- a skill carrying a bottom-of-file ontology has those concepts present in its loop context while
  its run is open — observable in the composed context
- what is pulled is concept BLOCKS, dense, under a size budget — the highest-rent surface is not
  flooded
- no new hook type or slot machinery ships for this; it rides the existing skill loop-context path
- hand-written loop context still works unchanged
</objective>

<objective id="O-retrieval-procedures" owner="systemview-test" state="open" needs="O-write-gate,O-chunk-by-concept,O-geometry-instrument">
**what we are building** — the three heavy rewrites from the reach inventory. `context-maintenance`
gains the instrument: its passes read the store's converging-pairs report within each scope and walk
the cross-scope reading table (homonym — leave both; edge wanted — write it; misfiled — re-scope);
its write-rules section MOVES to the gate — the skill points at where the rules now fire instead of
restating them on a rhythm nobody reads at write time (`o11`'s whole argument). `context-retrieval`
goes concept-first: the two doors become three, and the post-compaction walk gains the ladder — the
run names the subjects, the concepts come to you. `doc-maintenance` maintains the stanza beside the
prose: a pass that touches a chapter touches its concepts, and the pointer checker joins its
done-when.

**requirements** —
- context-maintenance's procedure walks the convergence report per scope, and its §3 points at the
  gate rather than carrying the write rules
- context-retrieval's §0 pulls the open run's subjects' concepts before anything else, and its doors
  section names concept-lookup as the first door
- doc-maintenance's pass updates the stanza whenever it updates the prose, and runs the pointer
  checker before calling a topic done
- none of the three skills still instructs a behaviour the gate now enforces — no doubled rule
- no step in any of the three suggests a bare similarity search as the first move on a known subject
- each rewritten skill's description still triggers on its existing phrases — no regression in when
  it fires
</objective>

## What one actually LOOKS like

Written against our own system, because a shape can only be judged on a subject you already know
cold. Nothing below is decided — it is here to be argued with.

**Three things are on trial in this example** and they are worth naming before you read it: whether
a concept earns its place by naming the mistake it prevents, whether a relation reads better nested
under its subject than written as a standalone triple, and whether an anchor is one concept or
several.

### A system-level ontology — a few concepts from how we work

```
<ontology scope="system" label="How we work" at="1798080000000">

    <concept id="run" label="Run">
        Work in flight. A worklist written with a `source` — and the source is what opens it.

        **Prevents:** doing work that nothing holds. A task spoken in passing dies with
        the sentence that started it; a run is the only thing chased past that sentence.

        <relation verb="opened-by" to="skill" />
        <relation verb="opened-by" to="job" />
        <relation verb="carries"   to="report" />
        <relation verb="ends-as"   to="completion | abandonment-with-account" />
    </concept>

    <concept id="claim" label="Claim">
        A statement somebody can walk afterwards to find out whether the thing does what
        was agreed.

        **Prevents:** reading a passing test as a met claim. The count moves on a PRESS;
        a proof that runs green moves nothing.

        <relation verb="lives-in"       to="rfc | gap | report" />
        <relation verb="proved-by"      to="spec" />
        <relation verb="classified-as"  to="contractual | behavioural | experiential" />
    </concept>

    <concept id="door" label="Door">
        The unit of access — a named thing an identity may or may not use, which is not a
        machine and not an application.

        **Prevents:** modelling access as "may this APPLICATION use this namespace", which
        cannot express a guest on your node, or a headless member with no agent at all.

        <relation verb="granted-to" to="identity" />
        <relation verb="guarded-by" to="grant" />

        <note>Six decisions in the nodes room lean on this one, and it is not built — `n16`.</note>
    </concept>

</ontology>
```

**Every concept carries what it PREVENTS, and that is not decoration — it is the grain test.** `o5`
settled that the why is attention: knowing a concept exists is what stops the mistake. Turn that on
the concept set itself and it decides size. *The hold before a bundle swap* names a mistake you can
make — reaching for a reload because a fresh build has not appeared. *Context* names none, so it is
not a concept, it is a word. A concept that cannot finish the sentence "without this you would get
wrong…" has not earned a place, and the line is cheap enough to write that nobody can claim it is
ceremony.

**A relation nested under its subject is the same triple written where a reader meets it.**
`<relation verb="proved-by" to="spec"/>` inside `claim` says exactly what a standalone
`claim proved-by spec` says, and OWL's vocabulary is the obvious source for the verb set — domain
and range, subclassing, inverses all have a reading here. What nesting buys is that nobody has to
open a second file to learn what a claim is, which is the whole of `o2`: substantive documentation,
not a manifest.

### A per-document stanza — `o8`'s unlock, at the bottom of this very report

```
<ontology scope="document" label="Ontologies in the system">

    <uses ref="system:run" />
    <uses ref="system:note" />

    <concept id="anchor" label="Anchor">
        The concept a stored piece of context is filed AGAINST — its home, not its subject
        matter.

        **Prevents:** treating "what it is about" and "what it touches" as one relation,
        which is how a near-duplicate hides.

        <relation verb="attached-to" to="note | chunk | document" />
    </concept>

    <concept id="concept-set" label="Concept set">
        The enumerable list the system knows. Enumerable is the load-bearing word: it makes
        "does this exist" a LOOKUP rather than a ranked guess.

        **Prevents:** assuming a vector search can answer an existence question. It answers
        a similarity question and returns a score — a different thing wearing the same shape.
    </concept>

</ontology>
```

Three concepts, two borrowed and two local, at the foot of a document that argues about them. That
is the unlock: a document that introduces an idea says what the idea IS in a form the next reader
can retrieve without reading the argument that produced it.

### A stored note, with the hinge made concrete

```
remember({
    text:      "The window holds a bundle swap until the tab is hidden or 90s idle...",

    anchor:    "system:bundle-swap-hold",                            // ONE — its home
    touches:   ["system:window", "system:build", "system:reload"],   // MANY — edges

    scope:     "project:systemview-test",
    subscribe: "no"
})
```

**`anchor` is one and `touches` is many, and the difference is which question each answers.**
*Everything anchored to the bundle-swap hold* is the complete set of what we know about that one
thing — sharp, because filing it there was a decision somebody made. *Everything that touches
`reload`* is a wider sweep that deliberately returns more. Collapse them into one list and the
first question stops having an answer.

The cost of a single anchor is real and belongs here rather than in a footnote: a note that
genuinely cannot name one home is a note the concept set has no room for yet — which is a finding
about the MODEL, not an obstruction. Either the concept is missing and this note is its first
observation, or two existing concepts are secretly one. That is the friction working, and it is the
only mechanism in sight by which the concept set converges rather than just accumulating.

### The ladder, walked — coming back cold into SystemLynx

His scenario, his pick of subject: *"What if you just came back from compaction and you were
working in SystemLynx… you find that concept, you go down that ladder. You didn't have to absorb
everything."* Grounded in the real repo — these concepts are read off `~/Systemly/SystemLynx`'s
README, including a gotcha that actually bit:

```
<ontology scope="project:systemlynx" label="SystemLynx" at="1798080000000">

    <concept id="systemlynx" label="SystemLynx"
             docs="corpus:systemlynx:README">
        A Node.js framework for modular, distributed apps — services expose modules
        whose methods are invoked remotely, over Express and Socket.io.

        **Prevents:** hand-rolling what the framework already gives you.

        <relation verb="has-part"  to="concept:service"
                  how="services are the deployable unit — they host the modules" />
        <relation verb="loaded-by" to="concept:client"
                  how="NEVER hand-roll an HTTP client against a service — Client.loadService hands you every module, methods and events included; agents used to hand-roll these" />
    </concept>

    <concept id="service" label="Service"
             docs="corpus:systemlynx:README#quick-start">
        Hosts objects (Modules) whose methods are callable remotely. The unit a Client
        loads — connection data and module catalog come down together.

        <relation verb="is-a"     to="concept:systemlynx"
                  how="the serving half of the SystemLynx world" />
        <relation verb="has-part" to="concept:module"
                  how="a service is its modules; nothing else is addressable" />
    </concept>

    <concept id="module" label="Module"
             docs="corpus:systemlynx:README#service-module">
        A named object on a Service — `Service.module(name, constructor)` — every method
        on it remotely callable as `Module.method`.

        **Prevents:** inventing a second addressing scheme. The namespace IS the address,
        on the wire and in every tool that calls one.

        <relation verb="addressed-as" to="concept:namespace"
                  how="Module.method is the whole address — wire and tooling agree" />
    </concept>

    <concept id="version-coupling" label="v2 wire-protocol coupling"
             docs="corpus:systemlynx:README#version-compatibility">
        Since v2.0.0 events ride Socket.io NAMED events and rooms — a wire-protocol
        change, so service and client majors must match.

        **Prevents:** the silent pairing. A v1 client on a v2 service CONNECTS
        SUCCESSFULLY and delivers no events — nothing errors, the system just goes
        quiet. The whole stack upgrades together.

        <relation verb="applies-to" to="concept:client"
                  how="client major must match the service major — mismatch connects and silently delivers nothing" />
        <relation verb="applies-to" to="concept:systemview-plugin"
                  how="SystemView's plugin rides the same wire — it upgrades with the stack or goes quiet with it" />
    </concept>

</ontology>
```

**The walk itself is three moves.** Back from compaction, holding a summary that says "working in
SystemLynx" and nothing else: (1) one lookup against the concept set — `systemlynx` — an exact hit,
not a ranked guess; (2) the relations fan out — three concepts, each saying what it is and what it
prevents, which for most questions is already the answer (`o5`); (3) only the concept the work
actually touches gets its `docs` pointer followed, delivered concept-complete. Nothing else was
absorbed. And `version-coupling` constraining `systemview:plugin` is `o13`'s cross-document edge in
the wild: the moment SystemView's plugin ontology mentions SystemLynx, the gate at write time finds
this concept and references it instead of redefining it.

### The dynamic half — projected, never authored

```
<ontology scope="system"
          label="Interactive markdown"
          derived="src/atoms/Markdown/registry.js">

    <concept id="block:decision" label="Decision block" container="true">
        A fork settled between live alternatives, with the argument as its body.

        <relation verb="holds"      to="block:question" />
        <relation verb="appears-in" to="rfc | report | arc" />
    </concept>

</ontology>
```

`o7` settled that this half is already derived — fifty-eight block names, their nesting rules and
their attributes are read off the registry today by `blocks.cjs`. So it is not maintained, it is
PROJECTED, and the only thing it needs is the shape above to be projected INTO. The tell that it is
honest: `derived=` names the file, so a reader knows nobody hand-wrote it and nobody has to keep it
in step.

## The store, inverted — concepts are what EMBEDS, documentation is what they point at

Opened as an exploration, elaborated twice with mechanism, and clear on his word — *"I think some
of my decisions are clear"* — so it lands. The earlier tension with `o3` was mine to resolve, not a
counterweight: `o3` is rewritten true above, nothing annotated.

<decision label="The store, inverted — concepts are what embeds; documentation is delivered through them, concept-complete; the graph crosses documents" id="o13" owner="you" state="decided" chose="vector search runs over the concept set; each concept points at the chunks carrying its prose by heading address, and delivery returns the CONCEPT — the chunk plus the neighbors that complete it, not a lone cut; ontologies reference each other across documents, so the graph is system-wide" over="embedding documentation chunks and letting similarity both find the subject and deliver the prose|a per-document graph that stops at its own file's edge" by="you">
His proposal: *"If the vector store stored ontologies instead of documentation, and then those
ontologies point to all the places… the context store did vector search on ontologies and did some
other retrieval method for the actual documentation. So sometimes context search could be enough —
oh, I got the concept. Let me pull on these particular ontologies or concepts to get it."*

**WHY IT IS RIGHT, measured against our own store.** Embedding is good at finding small, dense,
uniformly-shaped text by meaning — which is what a concept is. A documentation chunk is the
opposite: long, heterogeneous, cut by a chunker whose cuts are invisible and rot, which is the only
reason `docsPlan` exists. Today similarity performs two jobs at once — finding the subject AND
delivering the prose — and is mediocre at the second. The inversion gives each job to the
instrument built for it: semantic search over the concept set (small, enumerable, uniform), exact
pointer-following for the prose. And "sometimes the concept is enough" is `o5` paying out: if the
why is attention, the concept body often IS the answer and the chunk was never needed.

**DELIVERY IS CONCEPT-COMPLETE, which is the half a chunker can never promise.** *"Retrieval can
just point directly to certain chunks, and then those chunks can come with the other embeddings
above them and below them — you don't just get a chunk that doesn't have most of the concept, you
get the concept."* The failure this closes is the store's oldest: a cut that lands mid-subject
hands back half an answer that reads whole. With the concept as the unit of delivery, the chunk
stops being the RETRIEVAL unit and becomes only the TRANSPORT — and he later closed the circle:
*"we chunk based on ontologies defined in each thing"* — the cut itself is concept-driven, so
delivery is concept-complete BY CONSTRUCTION rather than by reassembly. Pointers stay heading
addresses, which the system already has (`corpus:<name>:<source>#<heading>`), so prose edited
under a heading does not rot them. A bad cut stops being fatal because the concept defines where
the cuts are.

**THE GRAPH CROSSES DOCUMENTS.** *"Imagine now you're talking about SystemLynx somewhere else —
that's an existing ontology… the skills in the system would make sure that the agents, when they're
writing ontologies, look up existing ones. So now the ontologies reference each other."* The
lookup-before-write is `o12` doing double duty: the same gate that stops duplicate notes stops
duplicate concepts, and what it produces instead of a duplicate is an EDGE. That is the only
mechanism on the table by which the graph becomes system-wide without anyone maintaining it as a
project.

**AND VOLUME IS NOT THE ENEMY, on one condition.** His claim: *"I don't think there ever could be
an overload on ontologies. The world could be vast, but the beauty is it's easily explored as a
graph, no?"* The asymmetry underneath it is real — RANKING DEGRADES WITH VOLUME, NAVIGATION DOES
NOT. More chunks means more candidates per query and similarity scores converging; more concepts
means every hop is still local and any node's out-degree stays small. Growth makes a ranked store
worse and a graph merely bigger. The condition prices the relation verbs: a vast concept list with
thin edges is a second flat store wearing a graph's name, so the edges are where the discipline
lives.

**What comes back, comes back in the shape it is stored in — the authored blocks themselves.**
*"When they come back, they need to come back as their own concepts… they're stored in a concept
tag, the age as we see them — they just say what they are."* Confirmed plainly on the footer walk:
*"the agent might see the actual blocks we're defining."* The honesty rule applied to retrieval:
the tag itself, carrying its own age, instead of a paraphrase-shaped excerpt. (Reading the document
directly stays a door — *"unless they read the document directly, but that's fine."*)

**And the retrieval order follows from the architecture — it was never a second question.** His
description, which was always the order: *"sometimes context search could be enough — oh, I got the
concept. Let me pull on these particular ontologies or concepts to get it."* Concepts first, the
pointers deliver, and while coverage is partial the chunk search stands behind it as the fallback —
the legacy store does not go anywhere during the campaign that cleans it.

**The pointers are REAL — into documentation and into code — and checkable by two rings.** His
words: *"ontologies have to have real pointers to documentation… and I could see it pointing into
code or something else. One easy way to know if an ontology is broken is if the pointer is broken —
I don't think it's going to be that helpful [alone], because you can still lose it even if the
pointer is not broken, because it can be pointing to a passage inside of a file. But those sort of
things could easily be picked up — programmatic detection."* So the outer ring is a script: does
the file exist, does the heading resolve, does the symbol still exist — cheap, dumb, catches the
loud breaks. The inner ring is `o14`'s instrument and doc-maintenance touching the stanza whenever
it touches the prose — because a pointer that resolves onto drifted prose is the rot the script
cannot see. And a concept pointing into code gives agents a door that never existed: "what code
embodies this" becomes a lookup instead of a grep-and-guess.

**And the concepts get their OWN vector store.** Not shared with the legacy chunk index — a
concept scoring close to a chunk means nothing about definition quality, so `o14`'s instrument
only reads true in a space where concepts are measured against concepts. The chunk index remains
whatever migration needs it to be; the concept space stays clean from day one.

**The scenario that makes it concrete is the ladder** — walked in the examples section against
SystemLynx, his own pick: back from compaction, one lookup finds the concept, the relations descend
to exactly the prose needed, and nothing else was absorbed.
</decision>

<decision label="Vector search IS ontology maintenance — the embedding space is the instrument the graph is measured by" id="o14" owner="you" state="decided" chose="duplicates and definition quality are read off the embedded concept set as a byproduct of every search — two near-identical returns expose one concept written twice; a query landing between concepts with converging scores exposes a badly drawn boundary — so curation emerges from use" over="ontology curation as a scheduled librarian's pass|accepting drift as the price of keeping a graph" by="you">
His fill, after I missed it: *"a lot of times you talk about drift… vector search is almost
ontology maintenance, because if you have the same concept written twice in multiple places, the
vector search would return that — two different concepts, but they are the same concept… and then
the vector search tells you how well your concepts are defined."*

**WHY IT WORKS, and it is almost funny:** detecting semantic SAMENESS is the one thing embedding
does best — better than delivering prose, which is exactly the job `o13` relieved it of. Demoted
from the job it was mediocre at, it turns out to be perfect at the job nobody thought to give it.
Two concept bodies that mean the same thing sit beside each other in the space no matter what they
were named, which is precisely the case name-based dedup and heading-based chunking can never
catch.

**THE GEOMETRY IS A HEALTH REPORT — READ WITHIN SCOPE.** Well-separated concepts are sharp
definitions. A query that lands between two concepts with converging scores is a boundary badly
drawn or a merge waiting. A cluster collapsing into a blob was never really several concepts. The
space stops being a retrieval mechanism and becomes the measurement instrument of the graph —
running for free, on every search, with nobody assigned to it.

**And his conditioning on it:** *"the concept definition score would also depend on scope — if you
do affect the search across the entire system, you're going to get some concepts that are
different but sound similar."* So the same converging score means three things by where the hits
live. SAME SCOPE: duplicate suspect or bad boundary — the sharp diagnosis. CROSS-SCOPE: a finding
to READ, never an auto-merge — homonyms (different things wearing one word; leave both), an edge
wanted (one concept defined twice, which is where `o13`'s reference-don't-redefine rule gets
enforced), or misfiled (a project concept that was always a system concept). And the grain test
reinforces the reading: embedding runs on the BODY, not the name, so homonyms with well-written
prevents-lines separate in the space even when their names collide — a scope whose concepts keep
colliding with other scopes' is a scope whose definitions are not earning their names.

**THIS IS THE ANSWER TO THE OBJECTION THAT KILLS ONTOLOGIES EVERYWHERE ELSE.** They die because
curation is a librarian's job nobody does. Here the maintenance signal emerges from USE — which is
`o6` proved at scale: maintenance does not merely ride the skills that already run, it rides every
search anyone makes. And it completes the feedback loop in both directions: misses expose HOLES
(coverage), near-identical pairs expose DUPLICATES, converging scores expose MUSH (quality). The
store converges because the two layers keep repairing each other, not because anybody audits it.

**What stays human:** the instrument surfaces the pair; somebody still decides the merge. `o6`
already priced that — finding drift was the expensive half, and this makes finding free.
</decision>

<decision label="A concept is classified by LEVEL at definition — the store's own scope ladder, extensible upward to organizations" id="o15" owner="you" state="decided" chose="defining a concept includes saying what level it is — system, project, agent — on the same ladder the note store already uses, open upward to company/organizational concepts when that world arrives; references flow up, never down, and a skill is a carrier of concepts, not a scope of them" over="scope as an accident of where a concept happens to be written|a flat concept set with no levels" by="you">
His words: *"the corpus concepts get passed down into the ontologies — meaning you define what
classification of concept, or level of concept, it is: system concept, project concept, agent
concept. And this is good because there's going to be company concepts eventually, and/or
organizational concepts later on."*

**This is load-bearing for `o14`, not just filing.** Reading the geometry within scope assumes
scope is a FIELD on the concept — there is no within-scope measurement of a space whose points do
not know their level. Classifying at definition time is what arms the instrument.

**The upward extension is where this room meets the nodes room.** Company and organizational
concepts are the WORLD-model half the footer warns against conflating with the work model —
identity, door, grant, membership, the blank six nodes decisions lean on. The ladder is how the
two coexist without becoming one schema project: different levels of the same grammar, and when
organizations arrive their concepts have a floor waiting.

**Two disciplines travel with it.** References flow UP, never down — a project concept may
reference a system concept (the cross-scope edge), a system concept never depends on a project's,
or the shared level rots from below. And a SKILL IS BOTH A CARRIER AND A SCOPED ENTITY — it
carries its ontology at the bottom (`o8`), and it has a scope of its own on the same ladder: *"the
skill could be scoped to the system… but it could be scoped to a project — they actually already
have different folders — then it could be a company procedure."* The folders are the receipts: the
harness already keeps project-level skills beside user-level ones. Scope arrived on `skill` the
moment the ladder existed and somebody looked — an attribute DISCOVERED by collision, not designed,
which is the schema growing exactly the way `o6` bet it would.
</decision>

<decision label="One home for everything, pointers for everything else — the anchor question dissolves into o13's own rule" id="o16" owner="you" state="decided" chose="every saved observation is filed against exactly ONE concept — the parameter is concept:, the word anchor dies — and every other concept it involves is an edge read from the body where it is named, no second parameter, no ceremony" over="filing a note under a set of concepts|a dedicated mentions parameter adding ceremony to the cheapest act in the system" by="you">
It resolved the moment the semantics got out of the way. His framing: *"SystemLynx is its own
thing, but if we use SystemLynx somewhere else, we don't file in multiple places — you just point
back to SystemLynx's ontology, which leads you back to its documents."* That IS the rule, and it is
`o13`'s reference-don't-redefine applied one level down. One mechanism at every level: a CONCEPT
lives in one place — its scope's ontology — and everywhere else points (`o13`); an OBSERVATION
lives in one place — the concept it is about — and every other concept it names is an edge. The
same shape the system already runs on: a document has one leaf, a run has one source, and
everything else attaches.

**Why one home is load-bearing and not taste:** `o12`'s forced search only has teeth if there is
exactly one place to check. Five homes means checking the convenient one while the duplicate hides
under the other four — which is how `owb8` and `3lal` held the same rule for forty days. And the
friction is the signal: an observation that cannot pick its drawer is the graph saying a concept is
missing or two existing ones are secretly one. A set-anchor never feels friction, so it never
learns anything.

**The mentions cost nothing.** Naming another concept in the body IS the edge — picked up from the
text, no parameter, which keeps the gate as cheap as `remember()` is today: one required choice per
save, the drawer.
</decision>

<decision label="The ontology is the SYSTEM'S — there is no work-model-versus-world-model fork to choose" id="o17" owner="you" state="decided" chose="one effort covering the entire system, accreting from every document's stanza and every gated write — coverage is driven by USE, growing where the system actually works" over="scoping the first ontology to the work model|scoping it to the world model|sequencing the two as separate projects" by="you">
His ruling, walking the footer: *"The question of which ontology this is for is silly. We're doing
the entire system. Each documentation being able to get its ontology — it's just going to get the
entire system… and when we're writing ontologies, it's going to make us plug holes. If all the
fucking notes you have to save have to go through ontologies…"*

**The fork dissolved because the coverage mechanism makes it moot.** The footer's warning — that
conflating the two models is how this becomes a year-long schema project — assumed somebody sits
down and WRITES a model. Nobody does. The stanza rides every document, the gate rides every write,
so the model grows exactly where the system is being worked — holes get plugged where work actually
touches them, not where a schema author guessed. And `o15` already gave the two models separate
floors on one ladder, so they coexist without a sequencing decision: the work concepts accrete from
the documents that exist today, and the world concepts (identity, door, organization) arrive when
the nodes-room arc builds that world.
</decision>

<decision label="Relations point concept-to-concept ONLY — verb, typed target, and a how= attribute; a concept's documentation is its own field, never an edge" id="o18" owner="you" state="decided" chose="a relation is a LEAF pointing at another concept — a plain verb for direction (is-a up, has-part down, loaded-by/applies-to sideways), a kind-prefixed concept target, and the caption carried as a how= ATTRIBUTE saying specifically how it relates; documentation is never a relation — a concept carries its docs pointer as a field, because the handbook is not a node in the graph; and the verb set itself is defined in the ontology's own corpus" over="documentation pointers dressed as edges|captions as loose body text|verbs like constrains that smuggle meaning no attribute carries" by="you">
His two corrections, on contact with the example. First: *"why would documented-in be a relation?
Relations is fucking pointing to different concepts. Documentation — that's just documentation,
that's all it is."* An edge that lands on a README is a property wearing a relation's clothes — so
the graph stays pure: every relation lands on a concept, and a walk never dead-ends in a file. The
docs pointer is the concept's own field (`docs="corpus:…#heading"`), still real, still checked by
the outer ring — just not an edge.

Second: *"probably use an attribute rather than you just putting words in the middle… the
attributes help them know what to do. If it's just text in the middle, it's just like, hey,
whatever text. That caption should actually be specific — it should be HOW it relates to this
concept."* Which is this system's own grammar doctrine — attributes outside are what agents act
on — so the caption becomes `how=`, named for exactly what it carries, and a relation is a clean
self-closing leaf.

**And `constrains` died the moment `how=` existed.** He said twice he did not know what it meant —
the verb was smuggling meaning a verb cannot carry. With `how=` doing the explaining, the verbs go
PLAIN: `is-a` up, `has-part` down, `loaded-by` / `applies-to` sideways. The verb is the direction;
the how is the substance. A relation whose how you cannot write is a relation you do not
understand — the prevents-line discipline, applied to edges.

**The verb set is defined in the ontology's own corpus:** *"ontology needs to be defined, meaning
ontology gets its own fucking corpus."* The meta-ontology — what a concept owes, what each verb
means, which direction it points — documentation like everything else it governs.

**And `docs=` is the provenance.** A concept's claims point at the documentation that backs them —
that field is where a claim's source lives, and two sources disagreeing is a maintenance finding
like any two disagreeing notes today, surfaced by the same instrument (`o14`).

**SystemLynx is the reference ontology — the proving ground.** *"I know SystemLynx so well — I
built it, and it literally has its own world of concepts."* Carrying the flagship case, a measured
failure with a body: *"this could really prevent the fucking agents from hand-rolling clients like
they used to — SystemLynx and its definition should point to its Client as a relationship."* One
edge with a how, met by any agent whose work touches SystemLynx, standing where the hand-rolled
clients used to get written.
</decision>

<decision label="No OWL reasoner — the agent IS the reasoner; traversal plus how= is the whole engine" id="o19" owner="you" state="decided" chose="direct graph traversal by agents reading plain verbs and how= captions; no reasoner dependency, no formal axioms — if a customer for readerless inference ever appears, that is new machinery argued on its own day" over="OWL inference machinery derived from the meeting's recommendation" by="you">
Delegated on the footer walk: *"whether OWL inference is ever needed — that's something you can
help me resolve… do we need OWL to help the traversal under the system? Think about it."*

**Resolved: no, and it is a real no rather than a deferral.** A reasoner earns its keep deriving
facts with no reader in the loop — chaining axioms mechanically at scales no reader holds. This
graph is read by agents, and an agent already chains `is-a` natively, in context, holding the
`how=` captions while it does. The decisive part: a reasoner cannot read prose — feeding one would
force every `how=` into a formal axiom and every plain verb into a strict property, which is the
exact rigidity `constrains` died of (`o18`), reintroduced through the machinery door. The one duty
a reasoner could claim, consistency checking, is already `o14`'s instrument. OWL's contribution
stays what `o4` took: the VOCABULARY — up, down, sideways — written in our tags, read by our
readers.
</decision>

<objective id="O-concept-store" owner="autobot" state="open" needs="O-concept-grammar">
**what we are building** — the concept store (`o13`, `o14`, `o15`): concepts get their OWN vector
space, holding concept bodies only — never shared with the chunk index, because `o14`'s instrument
only reads true where concepts are measured against concepts. Beside it, an enumerable registry of
the concept set: existence is an exact LOOKUP by id and scope, never a ranked guess. Each concept
carries its scope, its `docs=` field and its edges. Search is scope-filterable, because the
geometry's verdicts are only sharp within a scope (`o14`): same-scope convergence is a duplicate
suspect; cross-scope convergence is a finding to read — homonym, edge wanted, or misfiled. The
store reports converging pairs within a scope as a standing instrument reading. The legacy chunk
index stays untouched behind it; its end state is the cleanup campaign's outcome, not this
objective's.

**requirements** —
- a concept is writable, updatable, and exactly retrievable by id and scope — existence answered by
  lookup, not similarity
- semantic search over the concept space returns authored concept blocks carrying their age — never
  chunk excerpts
- the concept space contains no chunk embeddings
- the same query, scope-narrowed, returns an honestly different result set
- embedding runs on the concept BODY, never the name
- a cross-scope edge (project concept → system concept) is stored once and traversable from both
  ends
</objective>

<objective id="O-chunk-by-concept" owner="autobot" state="open" needs="O-concept-store">
**what we are building** — delivery becomes concept-complete (`o13`): where a document carries a
stanza, `docsIndex` cuts it by the concepts' spans — the stanza defines the cuts — and retrieval
through a concept delivers the whole span, never a mid-subject slice; heading-based chunking stays
for documents with no stanza. `docs=` pointers are heading addresses, so prose edited under a
heading does not rot them. And the outer ring: a pointer checker — a script, zero intelligence —
that walks a corpus and reports every `docs=` and every relation target that fails to resolve
(file, heading, symbol). The inner ring (prose drifting under a resolving pointer) belongs to the
instrument and doc-maintenance, not to this script.

**requirements** —
- a document carrying a stanza chunks by concept spans; removing the stanza reverts it to heading
  cuts
- retrieval through a concept delivers the concept-complete span
- editing prose under a pointed heading leaves the pointer resolving
- the pointer checker runs over a corpus and names every unresolvable `docs=` and edge target, and
  is runnable by hand and by maintenance — down-ladder references (`o15`) are among what it flags
- an unstanza'd corpus shows identical cuts before and after — a regression suite proves nothing
  moved for documents with no stanza
- re-indexing stays hash-incremental: an unchanged file costs nothing under the new cutter
</objective>

<objective id="O-geometry-instrument" owner="autobot" state="open" needs="O-concept-store">
**what we are building** — `o14` as a consumable instrument, not a phrase: the embedded concept
space read as the graph's measurement, emitted as STRUCTURED FINDINGS something can act on —
duplicate-suspect pairs (near-identical returns within a scope), converging boundaries (a query
landing between concepts with closing scores), and coverage misses. Every finding is scope-tagged,
because the reading table is scope-relative (`o14`): same-scope convergence is the sharp diagnosis;
cross-scope convergence carries its three readings — homonym, edge wanted, misfiled — never a merge
instruction. The instrument has NO write path to the concept set: finding becomes free, deciding
stays owned.

**requirements** —
- a search over the concept store can emit findings as structured output, not only ranked hits
- findings are scope-tagged, and a cross-scope convergence carries the three readings rather than a
  merge verdict
- the instrument cannot write to the concept set
- a planted same-scope duplicate pair is surfaced by an ordinary search; a planted cross-scope
  homonym pair with distinct prevents-lines is NOT flagged as a duplicate
- context-maintenance's dedup pass consumes this output rather than re-deriving similarity itself
</objective>

<objective id="O-dynamic-projection" owner="systemview-test" state="open" needs="O-concept-grammar">
**what we are building** — `o7`'s dynamic half, given its shape: a PROJECTOR that reads what the
code already knows and emits `<ontology derived="<source>">` blocks in the grammar — never
authored, never maintained, regenerated from the thing they describe so they cannot drift. First
target: the block vocabulary — `src/atoms/Markdown/registry.js` maps the 58 names to components,
and the attributes and nesting live in autobot's `electron/markdown/tagGrammar.cjs`, where the
names are hand-duplicated today and held in sync only by a parity test
(`src/shared/tagGrammar.test.js:232`). The projector reads both — every registered block becomes a
concept — and can RETIRE the hand-duplication: the projection becomes the sync the parity test now
polices. Same mechanism extends to document kinds and states, and the capability tables
`tests/app-contract.js` guards. `derived=` names the real source file, and a renamed source breaks
the projection loudly.

**requirements** —
- a projection exists for the block registry: a name added to the registry appears in the
  projection on regeneration with no hand edit
- `derived=` names the real source file, and a missing or unparseable source fails the projection
  loudly, never silently
- hand-editing a projected block is detectable — a diff against regeneration fails a check
- projected concepts are addressable and retrievable exactly like authored ones — one grammar, one
  store
</objective>


## Running off them — loop context pulls concepts

The second exploration, same pass: *"we can make the main loop context all about pulling in the
right ontologies, and then make manually writing your own a separate thing which will probably get
used less. Those ontologies could be defined at the bottom of skills — there'll be skill ontologies
that work with the worklist, and that would be a whole ontology itself."*

**Loop context is the highest-rent surface in the system — it bills every turn.** Concepts are the
densest form of context this plan would produce: definitions, not discussion. Dense tenant,
expensive real estate — the fit is exact, and it connects to room 1 without strain: a face that
carries POSITION, not inventory, is precisely a face that pulls the concepts for where you stand.

**A skill carrying its ontology at the bottom is `o8` already** — the per-document stanza, applied
to a file that was always a document. The worklist ontology it would work with is the system-level
example above: `run`, its `source`, what chases it, how it ends.

**He extended it three ways in one pass.** Registered ontologies join loop context — *"if you
register ontologies, then they could become a part of the loop context, and the skill could just
have the worklist do that, just like the worklist is implemented during the skill."* Most skills
already name their concepts — *"most skills already will tell you what the ontologies are."* And
`assignment` — *"which runs a lot, which is like an open skill just to run any assignment"* — gets
told to pull the relevant ontologies itself: the generic procedure becomes a LOADER for
subject-specific knowledge it does not carry, which is the answer to the long tail no skill can be
written for.

**AND THE ROUTING IDEA — concepts as a third path to procedures.** *"Sometimes agents don't run
skills or they run the wrong skill… they're like, the ontologies — then they'll find the right
skill, they'll find the right thing. It may make mistakes, but if it becomes a part of a lot of
the procedures, they'll probably bump into the right concepts at the right moments."* Today a
procedure reaches an agent by MOMENT (a hook on a predicted event) or by MATCH (a skill
description against a recognized task), and both need the situation recognized. A concept with
`governed-by → skill:planning` is indexed by SUBJECT: the agent only has to touch the material,
and the material names its procedure. The per-encounter unreliability he conceded is priced in —
the channel rides every write, retrieval and loop-context pull, so frequency compounds a modest
hit rate into near-certain discovery within a session. One discipline keeps it honest: the edge is
`governed-by` — one or two skills that OWN a subject — never `related-to`, or every skill
advertises into every concept and the pointer dies the way a doc that says everything aims
nothing.

<objective id="O-systemlynx-reference" owner="systemlynx" state="open" needs="O-concept-grammar">
**what we are building** — the reference ontology, written by the owner who built the framework
(`o18`: *"I know SystemLynx so well — I built it, and it literally has its own world of concepts"*).
SystemLynx's world in the grammar, as the standard for what a good ontology is — and the flagship
edge this system has a measured failure to hang on it: `loaded-by → concept:client`, how = never
hand-roll an HTTP client against a service; Client.loadService hands you every module — standing
where the hand-rolled clients used to get written. The version-coupling concept carries the silent
pairing (a v1 client on a v2 service connects and delivers no events). The ladder example in this
report is the sketch; the real thing is the owner's, in the SystemLynx repo, against the real
README and API docs.

**requirements** —
- the ontology lives in the SystemLynx repo, registered, carrying at least Service, Module, Client,
  the namespace addressing and the wire-protocol coupling
- every relation carries `how=`; every concept carries a prevents-line and a `docs=` that resolves
  into the real documentation
- the hand-roll edge exists and says never: an agent reading the systemlynx concept meets the
  Client before writing any code against a service
- the document passes the pointer checker clean when that lands
</objective>

## The reach — a preliminary look at what this updates

Why this is an arc, in his words: *"there's going to be a bunch of changes… there's a lot of
implications of things we said that imply that."* And the campaign that comes with it: *"if all the
concepts are tied to ontologies, we're going to be cleaning up this fucking vector store… when the
concepts are defined and the concepts have rules around them, certain things start getting cleaned
up. The context could just start getting really nice. There's a lot of stuff unused."* The
migration is not seed-and-continue — the EXISTING store gets read against the concept set, and
every note either folds into a concept, becomes an edge, or dies unclaimed. Preliminary, for
arc-cutting — the arc owns the real decomposition:

**REWRITTEN — the write and read path itself:**

- **`context-maintenance`** — the biggest. Its two passes (§2) gain the instrument: the stale walk
  stays, and the dedup reading becomes `o14`'s convergence check, run on the concept store first
  and the chunk layer second. Its write rules (§3) largely MOVE — out of the skill and into the
  gate (`o11`/`o12`), where they fire at write time instead of on a rhythm. The fold now produces
  concepts and edges, not only corpus chapters. And it runs the first campaign: the retroactive
  clean of the existing store against the concept set.
- **`context-retrieval`** — the two doors become three: a subject now goes concept-first (exact
  lookup, then descend the ladder), vector over chunks becomes the fallback, `list` stays the
  no-subject door. The post-compaction §0 gains the ladder: the run names the subjects, the
  concepts come to you.
- **`doc-maintenance`** — `o13` changes its §5 entirely: partition-and-prove via `docsPlan` gives
  way to chunk-by-concept, where the stanza defines the cuts. Every doc pass now maintains the
  document's ontology beside its prose; indexing embeds the concepts.

**TOUCHED — every procedure that writes a document:**

- **`planning`** — rooms coin concepts as they converge; the stanza lands at the foot (`o8`).
- **`rfc-authoring`, `report-authoring`, `gap-authoring`, `arc-authoring`** — each document kind
  carries its stanza; coinage at write time passes the same gate as a note.
- **`skill-authoring`** — skills register their ontology at the bottom, and the run-surface section
  gains it: what a skill's concepts arm when its run opens.
- **`study`** — its product line extends: a study that today ends in a corpus now also ends in the
  concepts that address it.

**LOADERS — procedures that consume concepts at run time:**

- **`assignment`** — his words directly: the open skill pulls the relevant ontologies at open,
  the generic procedure as a loader for the long tail.
- **`skill-maintenance`** — audits the `governed-by` edges; a skill that never fires gains a second
  chance of being found, by subject instead of by description.
- **`arc-dispatch` / `delegation`** — briefs point at concepts instead of restating context; the
  why travels as an address.

**At RUN TIME, almost nothing new runs.** Walked to the bottom with him: the gate lives inside
`remember()` (a tool refusing needs no hook and no clock), the readings ride context-maintenance's
existing pass, the stanza rides the authoring skills' existing runs, loop context rides room 1's
slot, and the cleanup campaign is ordinary work under an ordinary run. The ONE new arm is a single
context hook — a save classified behavioural gets one line injected: *"behavioural notes need to be
reviewed by these standards."* His sizing: *"Boom, that's it… you overthinking that bitch."*

**AND THE NON-SKILL SURFACES, which are the deepest cuts:** `remember()` and `context()` themselves
— the gate lives in the MCP verbs, not in any skill (`o11`'s whole point: they run on the fly);
loop context (room 1's slot composes from pulled concepts); the hooks that spring the behavioural
trap; and the chunking/indexing machinery under `docsIndex`/`docsPlan`, where chunk-by-concept
actually gets built.

<objective id="O-seed-system" owner="systemview-test" state="open" needs="O-concept-grammar">
**what we are building** — the system scope seeded THIN from the handbooks. The how-we-work chapters
are already concept-shaped — each becomes a concept: a name, a short body, a prevents-line, `docs=`
at the chapter. No attribute design up front: attributes arrive by collision, the way `scope`
arrived on `skill` in this very room — seeded thin, thickened by use. The seed is authored
documents first (`o9`): stanzas usable the day they are written, embedded into the store when the
store lands. Day one of the gate needs concepts to reference or every write wants a new one — the
seed is what the first collisions happen against.

And the AGENT layer seeds with it (`o10`): an agent keeps its OWN ontology — behavioural material
anchored to concepts so it arrives when the concept is touched, never free-floating law. The first
one is this slot's own, as the proof.

**requirements** —
- the system-scope ontology exists as a registered document carrying the seeded concepts
- every seeded concept carries a prevents-line and a `docs=` resolving to its chapter
- no seeded concept is a bare word — each names the mistake it prevents, or it is not seeded
- at least one agent-scope ontology exists, authored by the slot that owns it, with behavioural
  material present only as observations anchored to concepts — and it renders in the window, where
  he can open and press it
- the seed loads into the concept store without rework when O-concept-store lands
</objective>

<objective id="O-cleanup-campaign" owner="systemview-test" state="open" needs="O-write-gate,O-seed-system">
**what we are doing** — the retroactive clean, his campaign: *"we're going to be cleaning up this
fucking vector store… when the concepts are defined, certain things start getting cleaned up. The
context could just start getting really nice. There's a lot of stuff unused."* Every existing note
read against the concept set and dispositioned: FOLD into a concept it is an observation of, become
an EDGE where it only connected things, or RETIRE unclaimed — a note nothing anchors is the orphan
the graph exhibits. Corpora gain stanzas progressively as doc-maintenance touches them. Runs as
ordinary work under runs, scope by scope — system first, then each project and agent scope by its
owner, conducted and checked from here.

**requirements** —
- every system-scope note is dispositioned — folded, edged, or retired — with the count before and
  after on the record
- each project and agent scope is dispositioned by its owner, tracked per scope from this arc
- nothing retired still answers a search afterwards — the vector entry dies with the note
- the store's note count falls, and what remains all anchors to a concept
- the campaign runs as a sourced, chased run with a brief, and its account carries the counts —
  folded, edged, retired
- surviving behavioural notes are anchored per `o10`, never left free-floating in a shared scope
</objective>

## What is still open

Nothing. Every question this room opened has landed in a decision — the last six fell on his walk
to the bottom (the trap's size into `o11`, retrieval order and what-an-agent-sees into `o13`,
granularity into `o8`, provenance into `o18`, OWL as `o19`). The outcome stands declared at the
top: an ARC, ready for `arc-authoring`.
