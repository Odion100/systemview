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
The arc is cut — twelve objectives, three owners:

<file>arcs/ARC-003-the-system-gets-its-ontology.md</file>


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









## What one actually LOOKS like

Written against our own system, because a shape can only be judged on a subject you already know
cold.

**What the examples demonstrate:** every relation reads aloud as a sentence — concept, verb,
concept; the optional **Why:** carries operational intent; every stanza opens with its
SELF-CONCEPT, with references hanging where a reader meets them.

### A system-level ontology — a few concepts from how we work

```
<ontology scope="system" label="How we work" at="1798080000000">

    <concept id="run" label="Run">
        Work in flight. A worklist written with a `source` — and the source is what
        opens it. A run ends exactly two ways: every item done, or abandoned with an
        account attached.

        **Why:** so work is HELD — chased past the sentence that started it, instead
        of dying with it.

        <relation verb="opened-by" to="concept:skill"
                  relationship="a skill's procedure opens its own run; following it is what the run records" />
        <relation verb="opened-by" to="concept:job"
                  relationship="a job's unattended execution runs under one the same way" />
        <relation verb="carries"   to="concept:report"
                  relationship="what a run produced is attached to it, by address, before the closing write" />
    </concept>

    <concept id="claim" label="Claim">
        A statement somebody can walk afterwards to find out whether the thing does
        what was agreed. The count moves on a PRESS — a proof that runs green moves
        nothing by itself.

        **Why:** so agreement is CHECKABLE later, by somebody who was not in the
        conversation.

        <relation verb="lives-in"  to="concept:rfc"
                  relationship="an approved plan's contract — written from the design after the verdict" />
        <relation verb="proved-by" to="concept:spec"
                  relationship="the runnable evidence a claim embeds, or it never reads met" />
    </concept>

    <concept id="door" label="Door">
        The unit of access — a named thing an identity may or may not use, which is
        not a machine and not an application.

        **Why:** so access can express a guest on your node, or a headless member
        with no agent at all — grants land on identities using doors.

        <relation verb="granted-to" to="concept:identity"
                  relationship="the grant answers: may this identity use this door" />
    </concept>

</ontology>
```

**Read any relation aloud and it is a sentence:** *"run — opened by — skill."* *"claim — proved
by — spec."* Subject, verb, object, with `relationship=` carrying the substance and the verb
carrying only the direction. What nesting buys is that nobody opens a second file to learn what a
claim is, which is the whole of `o2`: substantive documentation, not a manifest.

**And the Why is operational intent, read forward:** *so work is held*, *so agreement is
checkable*. A concept earns its seat by being worth referencing — something files against it,
points at it, or is delivered through it.

### A per-document stanza — `o8`'s unlock, at the bottom of this very report

The stanza OPENS WITH ITS SELF-CONCEPT — the concept of the thing this document is — with the
references hanging off it:

```
<ontology scope="document" label="Ontologies in the system">

    <concept id="ontologies-in-the-system" label="Ontologies in the system">
        The planning room that introduced the concept model — nineteen decisions,
        cut into ARC-003.

        <relation verb="is-a" to="concept:planning-report" />
        <uses ref="system:run"
              relationship="the room was held by a planning run from open to close" />
        <uses ref="system:claim" />
    </concept>

    <concept id="concept-set" label="Concept set">
        The enumerable list of concepts the system knows. Enumerable is the
        load-bearing word: it makes "does this exist" a LOOKUP — exact — where a
        vector search answers a different question and returns a score.

        **Why:** so filing has one cheap, certain first step — the forced search
        that makes the store converge instead of grow.
    </concept>

</ontology>
```

One local concept beside the self-concept, references hanging where a reader meets them. That is
the unlock: a document that introduces an idea says what the idea IS in a form the next reader
retrieves without reading the argument that produced it.

### A stored note — one home, mentions as edges

```
remember({
    text:    "The window holds a bundle swap until the tab is hidden or 90s idle —
              the hold is the feature: an unconditional reload cost him his tabs
              four times in one day. The build lands; the swap waits.",

    concept: "systemview:bundle-swap-hold",   // ONE — the home; the gate checks here first

    scope:     "project:systemview-test",
    subscribe: "no"
})
```

The home is one (`o16`). The body names the window, builds and reloads in passing — those
MENTIONS become edges with no second parameter, read out of the text where they were written.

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

        **Why:** so client-to-service communication is the framework's job — never
        hand-rolled per caller.

        <relation verb="has-part"  to="concept:service"
                  relationship="services are the deployable unit — they host the modules" />
        <relation verb="has-part"  to="concept:app"
                  relationship="the modular interface for creating and loading services" />
        <relation verb="has-part"  to="concept:load-balancer"
                  relationship="spreads a service across clones" />
        <relation verb="loaded-by" to="concept:client"
                  relationship="NEVER hand-roll an HTTP client against a service — Client.loadService hands you every module, methods and events included; agents used to hand-roll these" />
    </concept>

    <concept id="service" label="Service"
             docs="corpus:systemlynx:README#quick-start">
        Hosts objects (Modules) whose methods are callable remotely. The unit a Client
        loads — connection data and module catalog come down together.

        <relation verb="is-a"     to="concept:systemlynx"
                  relationship="the serving half of the SystemLynx world" />
        <relation verb="has-part" to="concept:module"
                  relationship="a service is its modules; nothing else is addressable" />
    </concept>

    <concept id="module" label="Module"
             docs="corpus:systemlynx:README#service-module">
        A named object on a Service — `Service.module(name, constructor)` — every
        method on it remotely callable as `Module.method`.

        **Why:** so the namespace IS the address — one scheme, on the wire and in
        every tool that calls one.

        <relation verb="addressed-as" to="concept:namespace"
                  relationship="Module.method is the whole address — wire and tooling agree" />
    </concept>

    <concept id="version-coupling" label="v2 wire-protocol coupling"
             docs="corpus:systemlynx:README#version-compatibility">
        Since v2.0.0 events ride Socket.io NAMED events and rooms — a wire-protocol
        change, so service and client majors must match.

        **Why:** so the silent pairing is met BEFORE it bites — a v1 client on a v2
        service connects successfully and delivers no events; nothing errors, the
        system just goes quiet. The whole stack upgrades together.

        <relation verb="applies-to" to="concept:client"
                  relationship="client major must match the service major — mismatch connects and silently delivers nothing" />
        <relation verb="applies-to" to="concept:systemview-plugin"
                  relationship="SystemView's plugin rides the same wire — it upgrades with the stack or goes quiet with it" />
    </concept>

</ontology>
```

**The walk itself is three moves.** Back from compaction, holding a summary that says "working in
SystemLynx" and nothing else: (1) one lookup against the concept set — `systemlynx` — an exact hit,
not a ranked guess; (2) the relations fan out — three concepts, each saying what it is and what it
is for, which for most questions is already the answer (`o5`); (3) only the concept the work
actually touches gets its `docs` pointer followed, delivered concept-complete. Nothing else was
absorbed. And `version-coupling` constraining `systemview:plugin` is `o13`'s cross-document edge in
the wild: the moment SystemView's plugin ontology mentions SystemLynx, the gate at write time finds
this concept and references it instead of redefining it.

### The dynamic half — projected, never authored

```
<ontology scope="system"
          label="Interactive markdown"
          derived="src/atoms/Markdown/registry.js">

    <concept id="block-decision" label="Decision block">
        A fork settled between live alternatives, with the argument as its body. A
        container — its closer names it.

        <relation verb="is-a"  to="concept:block"
                  relationship="one of the registered block names the window renders" />
        <relation verb="holds" to="concept:block-question"
                  relationship="the forks still open inside a landing nest as questions" />
    </concept>

</ontology>
```

`o7` settled that this half is already derived — the block names live in the window's registry
and the harness's grammar, and the projector reads them. It is not maintained, it is PROJECTED,
and `derived=` names the source file, so a reader knows nobody hand-wrote it and nobody keeps it
in step.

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



## What is still open

Nothing. Every question this room opened has landed in a decision — the last six fell on his walk
to the bottom (the trap's size into `o11`, retrieval order and what-an-agent-sees into `o13`,
granularity into `o8`, provenance into `o18`, OWL as `o19`). The outcome is CUT: ARC-003, embedded
at the top, carries the twelve objectives this room produced.
