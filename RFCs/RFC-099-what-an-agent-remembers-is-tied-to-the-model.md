# RFC-099 — What an agent remembers is tied to the model

<rfc id="RFC-099" arc="ARC-003-O-memory-and-collected-holds"/>

<claims/>

**Terms** —

- **`memory`** — what `remember` writes once this lands: a concept carrying `kind="memory"`, required to state **one or more** edges, **collected when its last one goes**, and **graduated into a document or dropped** when it comes up for judgment. What one agent learned, in transit — never a resident. Replaces the note.
- **fact** — what a cluster of memories becomes when it graduates: the same knowledge SYNTHESIZED into a document's prose rather than held as separate dated observations. Not a reachability difference — memories are in the graph and traversable from either end — but the difference between raw material and what was made of it.
- **observation** — the current record `remember` writes, and the step already taken: since RFC-092 every gated save lands in the observation store (`obsPlace`, `context.cjs:98`) as one `.md` file per record under `~/.autobot/context/observations/<scope>/`, carrying one declared concept and edges only where a bare concept name happens to appear in its body.
- **the relevant concepts** — the concepts a run stands on, per run rather than flat. **All three old words go — not the loop context, not the loaded context, not the held set; we are not looping, not loading, not holding** — but they did not all name ONE thing, and reading them as one is how a surface gets renamed into incoherence. *Loop context* and *the held set* named the STANDING layer, which this name replaces. *Loaded context* named the MORTAL one — the prose a walk delivered, decaying as the conversation moves past it and deleted at a compaction — and that is a different layer with the opposite failure mode, which §5 keeps rather than folds. It loses its struck word too and is called what the surface already calls it: **touched**.
- **the curated set** — the concepts an author wrote: a scope's vocabulary, which is meant to be small and non-redundant.
- **the remembered set** — the memories saved by work: thousands, redundant on purpose, where two records of one fact are both true.
- **a moment** — a point the harness already announces and already injects at: the compaction boundary, and a decision point (worklist movement, the nudge).
- **a foot** — a skill's `<ontology>` stanza, naming the material its procedure works on.


<members who="systemview-test|autobot" sent="systemview-test:43x2oc"/>
## The objective

- What an agent remembers is tied to the model of the system, rather than inferred from the words it happened to use.
- An agent stands on the material its work is about without having selected it.
- Standing context costs attention only at the moments where it can change a decision.
- The curated vocabulary stays readable as a vocabulary however much gets remembered against it.

## The problem, as what it costs now

**An observation's only tie to the model beyond its one declared home is a guess, and the guess is invisible at the one surface that would expose it.** `remember` scans the body against every concept id and alias in every visible scope (`context.cjs:1012-1035`, an inline scan inside a `try{}catch{}` so it can never cost the save) and files a `mentions` edge for each hit, carrying the fixed sentence `"named in an observation filed here"` and no author. `concepts({scope})` then prints `[N out]` folding those in with authored edges. Measured 2026-12-24 over the `system` scope: by the printed count six of eighteen concepts were edgeless, and by VERB it was nine — `claim` printed `9 out` and all nine were mentions, `registered-document` printed 3 all mentions, `run` printed 2 both mentions. So a concept reads well-connected while carrying zero modelled relationships, and the reader cannot tell which they are looking at without opening `concepts.json` and filtering the verb themselves.

**A memory that states its tie cannot be wrong in that direction.** The inference is also the only thing standing between the note layer and the concept layer: fold the two and the edges have to be real, because a `mentions` edge is a sentence-less pointer and the graph is what the fold is for.

**The relevant concepts cannot collect themselves, and the pull nothing enforces gets skipped.** Twelve skills declare `milestones: build-the-context` and carry a foot naming their material. Nothing reads a foot at a run's birth. Measured on this document's own run, an hour ago: the foot declares four concepts and the agent walking it by hand held three — a 75% read of a list written for exactly this purpose, by the agent that wrote the list.

**Per-turn delivery is paid on content that does not change per turn.** `loopContext.cjs:383` composes the held block live on every prompt, deliberately, so a concept edited in the store arrives corrected on the next one. The correctness is real and the cadence is not: a held concept changes when somebody edits it. `MAX_HELD = 5` exists only because that cost is per-turn — the ceiling is a response to the cadence, not to anything about how much material a run is actually about.

**And the cost that retrieval cannot pay off.** A compaction leaves a summary instead of the reasoning, which takes the knowledge of what to search for. The worklist already answers this at the boundary (`worklist.compactionBlock`, pushed at `sessions.cjs:3255`, with the reason written beside it: *"this is the moment the agent holds a summary instead of its reasoning, and the list is the one record that survived"*). The relevant concepts are the other record that survived, and they say nothing.

## The design

### 1 · `memory` is a KIND on concept, not a sibling block

A memory is a concept record carrying `kind="memory"`, which means the record MOVES: out of one `.md` file per observation under `~/.autobot/context/observations/<scope>/` (`writeNote`, `context.cjs:170`) and into a row in `~/.autobot/context/concepts.json` through the same `normalize()` gate every concept passes (`concepts.cjs:158`). `normalize`'s field whitelist gains `kind` and drops everything else silently, as it already does.

Everything structural then comes free: the scope ladder (`resolveConcept`, `context.cjs:902`), `docs=` resolution, the edge grammar, dialable-verbatim, and the echo at write. One extra law (§2) and one extra reading (§3) are the whole difference.

The concept record already carries `observations[]` — the ids filed under it — and `replaceFrom` already carries that array and the `mentions` edges forward across an authored replace (`concepts.cjs:925-931`). Those two carry-forwards are what a memory stops needing: the record IS the thing, rather than a pointer to a file beside the store.

**It is a KIND on concept and not a sibling `<memory>` block.** A second block name means the renderer, the store, the cutter, the write gate and the findings pass each learn a second vocabulary — five places where "concept" and "memory" can come to disagree about what they share. The one argument the other way is that a block would make memories legible as a distinct thing in a document's markup, and it has no customer here: memories are not authored into documents, they are written by a verb.

<claim label="When an agent walks the concept space to a subject, it is shown the memories tied to that subject, and from any one of them it can reach the concepts that memory named and the prose documenting them — so a thing somebody learned is reachable from the model and not only by guessing the words it was written in" id="c-a-memory-is-reachable-from-its-subject" owner="autobot" state="met" by="autobot" at="1798213316270" note="MET by slice 1 (autobot 671aac1 and 332eb21), proved at Autobot.Test.conceptsAt. THE STATEMENT PROMISES THREE REACHES AND THE FIRST SPEC PROVED TWO — I read it back off the sentence rather than off my own summary of it: the subject's memories, the concepts a memory named, and THE PROSE DOCUMENTING THEM. Nothing in the entry opened a docs= pointer, so the memory in the fixture now carries one into a real indexed heading and a corpusProse step reads it back by heading path. Falsified by aiming that pointer at a heading nobody wrote: every assertion in the step reds, unreachableSources included, which is the one I expected might pass vacuously on an empty list. What stands now: from subject-thing both memories are among the inbound edges and relations() names each one a memory rather than leaving a reader to work it out; from remembered-thing the concept it named resolves to concept:project:spec:subject-thing; from that same memory the documented paragraph opens. The walk is deliberately NOT filtered anywhere — lookup, relations in both directions and ask all include memories, and the design's table never said what a walk does, which is the only reason this claim and c-a-vocabulary-read-stays-a-vocabulary ever looked like they contradicted each other. Slice 1 lands before anything writes a memory, so the records here are declared through the ordinary save door with kind='memory' — which is all a kind-on-concept needs. BOUND: a scratch store, so this buys the module's behaviour and not the live store's." told="autobot|systemview-test">

THREE REACHES, AND THE FIRST SPEC PROVED TWO. The statement promises the subject's memories, the
concepts a memory named, and **the prose documenting them** — and nothing in the entry opened a
`docs=` pointer until that was read back off the sentence. The memory in the fixture now carries one
into a real indexed heading and a third step opens it.

The chip stands on a world where all four records share one head, so every filter around it has
something to miss: two concepts, two memories, one subject. From the subject both memories are among
the inbound edges and each is NAMED a memory; from a memory the concept it named resolves to an
address; from that same memory the documented prose opens by heading.
<test project="autobot">Autobot.Test.conceptsAt</test>

<file project="autobot">specs/tests/Test.conceptsAt.rfc099-s1.json</file>
<file project="autobot">tests/memory-kind.js</file>
</claim>

<claim label="When this lands, nothing an agent wrote down before it is deleted — the old records sit where they are, readable by a later harvesting pass that decides what is worth recovering — and none of them is kept working as an alternative to the new shape" id="c-the-old-shelf-is-not-deleted-and-not-carried-forward" owner="autobot" state="met" by="autobot" at="1798220183393" note="MET by slice 4 (autobot eec68bd, cb1ef58), proved at Autobot.Test.gateSearch. BOTH HALVES ASSERTED, and they pull in opposite directions, which is why one assertion could not have served: a record written onto the observation shelf in the pre-fold shape — through the very pair that wrote every one of them — is still ON DISK and still LISTED afterwards, while a question that all but quotes its body comes back with nothing. Preserved means REACHABLE rather than merely present on a disk nobody reads, so the listing half is asserted beside the file count; what the record stops being is a working ALTERNATIVE. The fold reuses the legacy shelf's sunset shape as §6 asks, with one difference stated rather than left to be noticed: the legacy shelf went quiet on HIS PRESS and this one goes quiet structurally, for the reason §1's own correction gives — every observation written before this landing states no edge, so keeping them findable would exempt them from the second law forever, which is the fallback §2 refuses wearing a kindness as a disguise. NOTHING IN THIS PLAN DELETES THEM and nothing here did: the files sit where they were, `listNotes` still returns them, and the harvest reads them whenever somebody sizes one. A world facilitator was owed for this and is now in (gateSeedObservationNote, the sibling of gateSeedLegacyNote) for the reason that sibling exists — a claim about whether a shelf still ANSWERS needs something on it to answer with, and after the fold nothing in production composes one." told="autobot|systemview-test">
BOTH HALVES, AND THEY PULL IN OPPOSITE DIRECTIONS — which is why one assertion could not have served.
A record is written onto the observation shelf in the pre-fold shape, through the very pair that wrote
every one of them. Then: a question that all but quotes its body comes back with **nothing**, and the
file is still there and still LISTED.

Preserved means reachable rather than merely present on a disk nobody reads, so the listing half is
asserted as well as the file count. What the record stops being is a working ALTERNATIVE.

The fold reuses the legacy shelf's sunset shape, as §6 asks, with one difference worth stating: the
legacy shelf went quiet on HIS PRESS and this one goes quiet structurally. The reason is §1's own
correction — every observation written before this landing states no edge, so keeping them findable
would mean exempting them from the second law forever, which is the fallback §2 refuses wearing a
kindness as a disguise.
<test project="autobot">Autobot.Test.gateSearch</test>

<file project="autobot">specs/tests/Test.gateDoorRemember.rfc099-s4.json</file>
</claim>


**Do these claims add up to the intent?** The section's promise is that the record MOVES into the concept layer and inherits its structure, and the intent behind the move is the objective's first line — what an agent remembers is tied to the model rather than inferred. The first claim buys exactly that and buys it from the reader's side: traversal in both directions, which is the property a graph has and a pile of files does not.

**THE HARVEST IS NAMED AND IS NOT A SLICE — the call, made here rather than asked.** *"We can keep them there so that we go through a harvesting step at some point and maybe we'll recover a bunch"* is a parked intention, and parking it is right: nobody can size a recovery pass before seeing what the new shape actually collects. So this plan **preserves and does not schedule**. What that must not be read as is abandonment, which is the only way this goes wrong — a preserved shelf with no named future reads as dead storage, and the next agent through deletes it as cruft on exactly that reading. It is therefore stated as a standing condition rather than a step: the observation store under `~/.autobot/context/observations/` is **not** a target of any slice here, nothing in the landing order touches it, and the one thing anybody may do to it later is harvest it. A separate plan when there is something to size.

**What the floor claim says, after the ruling in t1 — and it was wrong in a way worth keeping.** The claim here was *everything you remembered before is still there*, and it is not merely unwanted: it is **unmeetable beside §2**. Every observation written before this landing states no edge, so keeping them all findable means either exempting them from the second law — two classes of memory, forever — or deriving their edges from their text, which is the inferred edge this document opens by deleting. The compatibility floor was quietly reintroducing the fallback §2 refuses, on the one path where it would have looked like kindness rather than like a hole. What replaces it is the weaker promise that is actually true: the old shelf is not deleted, a harvest reads it later and recovers what is worth recovering, and nothing keeps it working as an alternative.

**What this group deliberately does not cover:** that `normalize`'s whitelist gains one field and that the ladder, `docs=` resolution and the echo come free. Those are how the move is cheap, not what anybody gets, and a claim about them would be a unit test wearing a contract's clothes.

### 2 · The write gate gains a second law: a memory names ONE OR MORE EDGES, and they are what hold it in place

`remember` (`context.cjs:923`) already refuses three ways: a `concept` that is a list, no concept named at all, and a named concept that resolves nowhere — each returning the same payload (`why`, `nearest`, `doctrine`, and the coining path). A memory refuses a fourth way: **no edge stated**, because an edgeless memory is the observation it replaces.

**ONE OR MORE, AND THE WORDING IS LOAD-BEARING.** The law is *at least one*, never *one* — a memory that touches four things states four edges, and nothing anywhere prefers the single. A rule written as "the required edge" reads as a cap sitting on a floor, and a floor read as a cap is how a record that genuinely ties three subjects together arrives naming one of them.

**AND THE EDGES ARE WHAT KEEP IT ALIVE, which is where a memory parts company with a concept.** A concept stands on its own: it is a definition, and a definition with nothing pointing at it is lonely rather than wrong. A memory is held in place by what it is tied to — it is a thing learned ABOUT something — so when every something it named is gone, the memory is about nothing. §2.5 is the collection that follows, and it is the whole of what makes this layer rot where the curated set does not.

**And the `mentions` scan at `context.cjs:1012-1035` is DELETED by this slice, not left beside the new law.** Keeping both would mean a save that states one edge and silently acquires nine guessed ones, which is the defect wearing the fix as a hat.

The refusal is CONSTRUCTIVE in the shape the concept refusal already uses — it names the nearest existing concepts and the coining path — and the bar it sets is deliberately low: **an edge to something that already exists is enough.** `relates-to` is the permitted weak verb. You are asked to say what the thing touches, not to promote its subject.

<claim label="When an agent tries to remember something without saying what it is about, it gets back a refusal naming the nearest existing concepts and how to coin a new one — never a saved record, and never a bare no" id="c-an-edgeless-save-is-refused-with-a-way-forward" owner="autobot" state="met" by="autobot" at="1798216805853" note="MET by slice 2 (autobot 73dd6e3, 01514fe, b031c10), proved at Autobot.Test.gateDoorRemember. AND THE FIRST BUILD DID NOT MEET IT — I read the sentence back rather than my summary of it. The claim promises the refusal names THE NEAREST EXISTING CONCEPTS AND HOW TO COIN A NEW ONE, which is §2's own wording ('constructive in the shape the concept refusal already uses'), and my edge refusal named the law, the bar and the weak verb and stopped there. Found by probing the real door before writing the spec, not by reading the code. The edge refusal now wears the concept refusal's shape; the cap refusal deliberately does NOT, because its way forward is the chapter and a list of adjacent concepts there points away from the only two things that resolve it. What stands now at the door: NOT saved, the law named, the bar as one-or-more-never-exactly-one, the nearest existing concepts with their scopes, relates-to as a verb that would satisfy it, the doctrine's dialable address, and the coining path. The entry carries its own CONTROL — the same save stating one edge is kept — so the refusal is a floor and not a wall. Falsified by reverting the handler: this entry reds on the way-forward half while the pre-existing nameless-save entry stays green, which is exactly why the loss went unnoticed. BOUND: the gate's concept store is scratch per hub process, so a green here buys the module's behaviour and not the live store's." told="autobot|systemview-test">
THE WAY FORWARD IS THE HALF THIS CLAIM IS ABOUT, and the first build did not have it. The refusal
named its law, the bar and the weak verb and stopped — while the sentence promises **the nearest
existing concepts and how to coin a new one**, which §2 asked for in those words. For an edge refusal
those nearest concepts ARE the way forward: they are what this record could be tied to, and the
coining path is what to do when none of them is the subject. The edge refusal now wears the concept
refusal's shape; the cap refusal deliberately does not, because its way forward is the chapter.

The entry carries its own CONTROL — the same save stating one edge is kept — so the refusal reads as
a floor somebody can step over rather than a wall.
<test project="autobot">Autobot.Test.gateDoorRemember</test>

<file project="autobot">specs/tests/Test.gateDoorRemember.rfc099-s2.json</file>
<file project="autobot">tests/memory-laws.js</file>
</claim>

<claim label="When an agent remembers something that touches four subjects and says so, all four ties are kept and nothing anywhere treats one of them as the real one" id="c-a-memory-keeps-every-tie-it-states" owner="autobot" state="met" by="autobot" at="1798220174941" note="MET by slice 4 (autobot eec68bd, b176009, cb1ef58), proved at Autobot.Test.gateDoorRemember. Slice 2 deliberately left this unchecked and said why: the gate was built but the write still landed in the observation store, so the KEEPING was this slice's. Now the verb writes a concept record and the ties are ordinary edges on it. PROVED FROM EACH OF THE FOUR SUBJECTS rather than by addressing the record — the better shape as well as the only workable one, because a memory's id carries a random suffix a saved spec cannot know, and the claim's second half IS reachability: nothing treats one of them as the real one means all four can see it. The tie stated as a mere `uses` is as reachable as the one it was filed under, and that was the half most easily lost — probing it is what found that incoming() named the kind on its relations branch and not on its uses branch, so a memory reachable only by a use read as unattributed at exactly the surface whose claim says a reader is never left to guess (fixed in b176009). THE HOME IS AN EDGE AND THAT WAS THE ONE DECISION THIS SLICE LEFT OPEN — recorded here rather than escalated. Settled on mechanical ground: every instrument slices 1-3 built reads EDGES, so a home kept as a field would need each of them taught about it, and a home the sweep cannot see means slice 3 silently not applying to slice 4's writes. It is appended AFTER the laws run, because the laws count what the agent stated and four of slice 2's met claims rest on that ordering; and it carries its own verb, `filed-under`, because `list` groups by home and grouping by a prose relationship string breaks the first time somebody rewords it." told="autobot|systemview-test">
PROVED FROM EACH OF THE FOUR SUBJECTS, not by addressing the record — which is the better shape as
well as the only workable one. A memory's id carries a random suffix a saved spec cannot know, and
the claim's second half is exactly reachability: **"nothing treats one of them as the real one" IS
"all four can see it."**

So the entry stands at each subject in turn and finds the record there, carrying the words the agent
wrote for that particular tie and NAMED a memory rather than left to be guessed at. The tie stated as
a mere `uses` is as reachable as the one the record was filed under — and that was the half most
easily lost, because `uses` is the weaker form and its branch of the walk was the one not carrying the
kind until this was probed.
<test project="autobot">Autobot.Test.gateDoorRemember</test>

<file project="autobot">specs/tests/Test.gateDoorRemember.rfc099-s4.json</file>
<file project="autobot">tests/memory-laws.js</file>
</claim>

<claim label="An agent is never given a tie it did not state: when the words of what it wrote happen to name other subjects, it still ends up with exactly the ties it declared" id="c-no-tie-is-ever-guessed-for-an-agent" owner="autobot" state="met" by="autobot" at="1798216815202" note="MET by slice 2 (autobot 73dd6e3, b031c10, 71f179d), proved at Autobot.Test.gateDoorRemember. This is the load-bearing one — the section says a reader should press it hardest, because deleting the scan and keeping a helpful fallback would pass the other two. So the world is built to give the deleted scan something to find: two other concepts declared and then named by their EXACT ids in the save's own prose, boundary-matched the way that scan matched them. The save lands, and a measuring read walks the subject back to OUT: nothing. Asserted positively because there is no negative string validator in the runner, and that is the stronger assertion anyway — a guessed edge would be listed right there. Pinned at the module twice: tests/memory-laws.js measures it through the real verb, and tests/context-gate.js now asserts the INVERSE of what it used to assert, against the same fixtures. That test had been red since 73dd6e3 and I had only pulled the saved spec entry; the honest repair was not to delete the case but to keep its world — part and part-two, the hyphen-prefix pair autobot-92's countersign fixture was built from, the exact boundary the scan existed for. If anything ever infers again, those are the words it will infer from. WHAT THIS DOES NOT BUY: that declared ties are KEPT. At this slice the write still lands in the observation store, so what is proved is the negative half — nothing invented — and c-a-memory-keeps-every-tie-it-states is slice 4's." told="autobot|systemview-test">
THE WORLD IS BUILT SO THE DELETED SCAN WOULD HAVE HAD SOMETHING TO FIND. Two other concepts are
declared and then named by their exact ids in the save's own prose, boundary-matched the way that
scan matched them. The save lands, and a measuring read walks the subject back: it gained no
outbound edge, and no guessed tie appears on it in either direction.

Asserted POSITIVELY as `OUT: nothing`, because there is no negative string validator — and that is
the stronger assertion anyway: a guessed edge would be listed there instead.

The module half is pinned twice over. `tests/memory-laws.js` measures the same thing through the real
verb, and `tests/context-gate.js` now asserts the INVERSE of the case it used to assert, against the
same fixtures — `part` and `part-two`, the hyphen-prefix pair the scan existed for.
<test project="autobot">Autobot.Test.gateDoorRemember</test>

<file project="autobot">specs/tests/Test.gateDoorRemember.rfc099-s2.json</file>
<file project="autobot">tests/context-gate.js</file>
</claim>

**Do these claims add up to the intent?** The section's intent is that a memory's tie to the model is STATED and therefore cannot be wrong in the direction the current scan is wrong in. Three claims, three different looks: the refusal when nothing is stated, the faithfulness when several are, and the absence of anything invented. The third is the load-bearing one — it is the whole defect this document opens on, and it is the one a reader should press hardest, because deleting the scan and keeping a "helpful" fallback would pass the other two.

**What it does not cover:** that `relates-to` is the permitted weak verb and that the bar is deliberately low. That is a property of how hard the refusal is to satisfy rather than of what it returns, and it rides the first claim's requirement that the refusal name a way forward — a refusal that named no reachable verb would fail it.

### 2.5 · A memory ROTS — it is collected when its last edge goes

**This is the difference between a memory and a concept, and it is the whole answer to retention.** Not a clock on its AGE, because age is not evidence that a measurement stopped being true. It is dropped when it stops being ABOUT anything — when the last concept it named leaves the store, the record written about that concept goes with it.

The edges already move on their own, so there is nothing new to watch. A concept leaves the store three ways and each one is the trigger:

- **A document's stanza leaves** — the indexer replaces a source's concepts wholesale and retires what the document no longer declares, which is how "declared here, dies with this document" already works.
- **Maintenance retires a cluster** upward into a corpus (§4), which is the fold this design leans on to bound growth.
- **An authored replace drops an edge** — `replaceFrom` (`concepts.cjs:925-931`) already carries `observations[]` and the old `mentions` edges forward across a replace; it stops carrying forward a tie the author removed.

**The sweep runs where a concept is REMOVED, not on a timer**, so collection is a consequence of the removal rather than a second process with its own cadence that can disagree with the store. A memory with two edges loses one and stands — it is the LAST one that collects it.

**What this is not: a cascade.** Collecting a memory collects nothing else. Memories are leaves, nothing is defined in terms of one, so the sweep has no second hop and cannot run away through the graph.

**And the instruments say so rather than leaving a hole.** A memory that went because its subject went is a readable fact and not a silent disappearance: the removal is where the count moves, and the surface that reported N memories under a concept reports the concept's departure in the same breath.

<claim label="When the last subject a memory was about leaves the store, the memory is gone with it — and when a memory about two subjects loses only one of them, an agent still finds it there" id="c-a-memory-goes-when-its-last-subject-goes" owner="autobot" state="met" by="autobot" at="1798217432176" note="MET by slice 3 (autobot 86ac48c), proved at Autobot.Test.corpusIndex. The sweep lives in concepts.collect and runs INSIDE replaceFrom, before the write, so one write lands the removal and its consequence together — two writes would leave a window where memories outlive their subjects, and it is on disk, so a crash between them is not hypothetical. The claim carries its own boundary and the spec reads both halves in one world: a document declares two subjects, three memories are declared beside it, the author edits the stanza down to one and re-indexes. The record about only the departed subject is gone; the record about two subjects is still there AND KEPT BOTH STATED EDGES, because the sweep collects records and never edges. THE FIXTURE'S ASYMMETRY IS THE PROOF: the memories are deliberately not homed to the document, and replaceFrom only touches rows homed to the source it was called for — so a memory cannot be removed by the replace directly, and if one is gone afterwards the sweep is the only thing that can have taken it. FALSIFIED by removing the last-edge guard: the boundary assertion reds in the smoke suite and four assertions red in the saved spec, with the two-subject memory collected and the count reading 2. AND AN ALIAS IS NOT A DEPARTURE — merge retires a name onto the survivor's alias list so a memory tied to that name still resolves; existence is checked the way lookup checks it, aliases included, and merge does not call the sweep. That is my call recorded rather than escalated: the design names maintenance retiring a cluster as a trigger, and that fold is slice 5's, which is where a genuine departure happens." told="autobot|systemview-test">
THE CLAIM CARRIES ITS OWN BOUNDARY AND THE SPEC READS BOTH HALVES IN ONE WORLD. A document declares
two subjects; three memories are declared beside it — one about the departing subject, one about
both, one about another memory. The author then edits the stanza down to one subject, which is the
ordinary edit rather than a deletion, and re-indexes.

The record about only the departed subject is gone. The record about two subjects is still there
**and kept both of its stated edges** — the sweep collects records, never edges, which is why the
surviving edge still resolves and the dangling one still says what it pointed at.

The memories are deliberately NOT homed to the document. `replaceFrom` only ever touches rows homed
to the source it was called for, so a memory cannot be removed by the replace directly: if one is
gone afterwards, the sweep is the only thing that can have taken it.
<test project="autobot">Autobot.Test.corpusIndex</test>

<file project="autobot">specs/tests/Test.corpusIndex.rfc099-s3.json</file>
<file project="autobot">tests/memory-sweep.js</file>
</claim>

<claim label="When memories go because their subject was retired, whoever retired it is told how many went in the same answer, rather than finding a smaller number later" id="c-nothing-disappears-silently" owner="autobot" state="met" by="autobot" at="1798217441832" note="MET by slice 3 (autobot 86ac48c), proved at Autobot.Test.corpusIndex. The author learns in the ANSWER THEY WERE ALREADY READING: memoriesCollected rides replaceFrom's return and is carried up into the indexer's own report at all three sites a concept can leave by, with memoriesGone naming the addresses beside the count — a number alone cannot be checked by the person reading it. AND THE COUNT IS PRESENT AT ZERO, asserted as its own step BEFORE the removal, which is the half this claim would have quietly failed: a field spread away when empty cannot be asserted on at all (a typed check against a missing path is a loud red that says nothing about the sweep), and a reader cannot tell 'nothing went' from 'nothing was added to this report'. That rule came from docs.cjs:838 measured earlier today on conceptFailures, which is spread conditionally for the same reason and reads as absent. The addresses ARE spread, because a list is only meaningful when it has something in it. ONE THING OBSERVED AND NOT CLAIMED, recorded here rather than dropped: the stanza arm does not add to conceptsRetired, so a concept dropped FROM a stanza shows as concepts:1 / conceptsRetired:0 / memoriesCollected:1. The memory count is right and this claim is about memories, but the concept half of the same removal reads oddly beside it. That is the stanza arm's pre-existing reporting shape, not something slice 3 introduced, and it is worth a gap rather than a silent widening of somebody's claim." told="autobot|systemview-test">
THE AUTHOR LEARNS IN THE ANSWER THEY WERE ALREADY READING. `memoriesCollected` rides `replaceFrom`'s
return and the indexer's own report, with `memoriesGone` carrying the addresses beside it — a number
alone cannot be checked by the person reading it.

AND THE COUNT IS PRESENT AT ZERO, asserted as its own step before the removal. A field spread away
when it is empty cannot be asserted on at all: a typed check against a missing path is a loud red
that says nothing about the sweep, and a reader cannot tell "nothing went" from "nothing was added
to this report". The addresses ARE spread, because a list is only meaningful when it has something
in it.
<test project="autobot">Autobot.Test.corpusIndex</test>

<file project="autobot">specs/tests/Test.corpusIndex.rfc099-s3.json</file>
<file project="autobot">tests/memory-sweep.js</file>
</claim>

<claim label="When an aged memory is put in front of the retention sweep and the ranking, it is still there afterwards — age moves it down the order and never out of the store, and what removes a record is its subject going or, since RFC-101, nothing having reached it for the whole window" id="c-no-record-is-ever-dropped-by-a-clock" owner="autobot" state="met" by="autobot" at="1798222709915" note="MET by slices 3 and 5 together (autobot 86ac48c, df0bb10 + this landing), proved at Autobot.Test.gateSearch. Slice 3 left this one deliberately unchecked and said why: the sentence names the retention sweep AND THE RANKING, and the ranking half needed something aged to rank. It has one now. The world is a record written TEN MONTHS ago with no dial history at all — the only thing in this spec a live run could not produce, and the only thing mocked about it is the clock: `at` is in the store's own normalize whitelist, so the ranking and the sweep read exactly the field they read in production. BOTH MECHANISMS, THEN THE CONTRAST THAT MAKES THEM MEAN SOMETHING. The real search still ANSWERS with the aged record — decay ranks it down and the floor keeps it in, which is `freshness`'s own promise in its own words, 'decay sinks the never-asked, it never buries the true'. The shelf count says it is still there. Then its subject is retired and the same record is collected in that write, reported by count: age moved it, the subject leaving removed it. Without that last step the first two prove only that nothing happened. AND THE FORK IS THE THIRD THING THAT COULD HAVE QUIETLY STARTED REMOVING ON AGE, which is why this is also asserted at the module after slice 5 rather than left where slice 3 put it: a cutoff matching every candidate surfaces every candidate and the store is unchanged afterwards — `olderThan` is a cutoff on what comes up for JUDGMENT and never on what survives. The reading surfaces; it does not decide. Three suites now hold this from different sides: tests/memory-sweep.js (the sweep's own boundary), tests/memory-fork.js (the reading removes nothing), and this spec (the live ranking and the live shelf)." told="autobot|systemview-test">

<test project="autobot">Autobot.Test.gateSearch</test>

**AMENDED BY RFC-101 (2026-12-27), and the half that changed is named here rather than annotated onto the end.** The sentence used to say *the only thing that removes a record is its subject going*, and RFC-101's approved design makes that false on purpose: silence past the window removes one too. What it does NOT make false is the half this spec actually proves — **age still removes nothing.** A ten-month-old record reached last week survives RFC-101's sweep exactly as it survives this one, because that clock reads the last reach and not the birthday; what it takes is a record nothing has touched for the whole window, and a sweep whose evidence does not go back that far refuses to run at all. So this claim keeps its proof and its mark, and the new removal is contracted where it was designed — `c-silence-takes-a-record-and-any-reach-keeps-it` in RFC-101, owned by the same repo.

The entry for this claim, and the world is the only thing in it that a live run could not produce: a
record written TEN MONTHS ago with no dial history at all. `at` is in the store's own normalize
whitelist, so the age is real rather than mocked — the ranking and the sweep read exactly the field
they read in production.

**BOTH MECHANISMS THE SENTENCE NAMES, AND THE RANKING IS THE HALF SLICE 3 COULD NOT BUY.** The real
search still ANSWERS with the aged record: decay ranks it down and the floor keeps it in, which is
`freshness`'s own promise — *decay sinks the never-asked, it never buries the true*. Then the shelf
count says it is still there. Then the CONTRAST that makes those two mean something: retire its
subject and the same record is collected in that write, reported by count. Age moved it; the subject
leaving removed it.

**AND THE FORK IS THE THIRD THING THAT COULD HAVE QUIETLY STARTED REMOVING ON AGE**, which is why
this claim is also asserted at the module after slice 5 rather than left at slice 3's reading: a
cutoff matching every candidate surfaces every candidate and the store is unchanged afterwards. The
reading surfaces; it does not decide.
<file project="autobot">specs/tests/Test.gateDoorFork.rfc099-s5.json</file>
<file project="autobot">tests/memory-fork.js</file>
<file project="autobot">tests/memory-sweep.js</file>
</claim>


<claim label="When a memory is collected because its subject left, nothing else goes with it — a removal never travels on through the graph taking records that still have a subject" id="c-collecting-one-record-collects-nothing-else" owner="autobot" state="met" by="autobot" at="1798217449391" note="MET by slice 3 (autobot 86ac48c), proved at Autobot.Test.corpusIndex. The control is a memory whose ONLY subject is another memory — the one the removal collects — and it must survive. The design said why before anything was built, which is why this claim exists at all: an automatic sweep that ran one hop too far would delete records whose subjects are alive, silently, and every other claim in the section would still pass. PROVED BY BREAKING IT: feeding the sweep's own results back in as a second hop reds this control and nothing else in the suite. That is the only evidence the guard is load-bearing rather than incidentally true of a world too small to cascade in — a green here with no falsification would have been worth almost nothing, because a fixture with no memory-to-memory edge cannot cascade however wrong the code is. The implementation is one pass over the rows as they stand after the removal, and the line that matters is the absence of a second call: collect() never adds what it collected to `gone`." told="autobot|systemview-test">
THE CONTROL IS A MEMORY WHOSE ONLY SUBJECT IS ANOTHER MEMORY — the one the removal collects. It must
survive, and the design said why before anything was built: an automatic sweep that ran one hop too
far would delete records whose subjects are alive, silently, and every other claim in this section
would still pass.

Proved by breaking it. Feeding the sweep's own results back in as a second hop reds this control and
nothing else in the suite — which is the only evidence that the guard is load-bearing rather than
incidentally true of a world too small to cascade in.
<test project="autobot">Autobot.Test.corpusIndex</test>

<file project="autobot">specs/tests/Test.corpusIndex.rfc099-s3.json</file>
<file project="autobot">tests/memory-sweep.js</file>
</claim>

**Do these claims add up to the intent?** The intent is that the layer ROTS by meaning rather than by time. The first claim is the rot itself and carries its own boundary in one look — the last edge collects, an earlier one does not. The third is the inverse guarantee and it is the one that makes the whole design safe to agree to: a reader approving automatic deletion needs to know that age can never be the trigger.

**What writing this found, promoted rather than noted:** the design says *"what this is not: a cascade"* and nothing claimed it. An automatic sweep that ran one hop too far would delete records whose subjects are alive, silently, and every other claim here would still pass. `c-collecting-one-record-collects-nothing-else` is that guard.

**What it does not cover:** which of the three triggers fired — a stanza leaving, a maintenance retirement, an authored replace. Deliberate: a reader checking this cares that collection follows removal, not which removal, and the three are one mechanism read at three doors.

**THERE IS NO `mentions`-SHAPED ESCAPE HATCH, and the rule refuses things we remember today.** Arguments about mechanisms are a large share of what gets written now and they name things that are not concepts. The mechanism gets COINED: if what you learned about it is durable enough to write down, it is a thing the system should be able to name, and the refusal is the prompt to name it rather than a wall. A fallback would be an inferred edge under another name, and the inferred edge is the defect this document opens on — offering one would reintroduce the thing being removed, on the exact path where it is hardest to see. This will refuse real saves in its first week; if the refusals turn out to be mostly legitimate material with nowhere to hang, the edge requirement is a default rather than a law and §2, the gate and §6's fold change shape together.

### 3 · The instruments split: a curated set and a remembered set

Every instrument that treats the concept set as a VOCABULARY filters `kind="memory"` out by default, and every instrument that RETRIEVES includes it.

**The filter is nearly free, which is the strongest argument for the kind over a block.** `docsFor` (`concepts.cjs:272`) already stamps a `kind` onto every vector it emits — that is how alias vectors are told from concept vectors — and `converging` (`concepts.cjs:775`) already asks for `vectors.raw(COLLECTION(), { kind: "concept", scope })`. Embedding a memory as `kind: "memory"` therefore excludes it from the duplicate engine through a filter that exists and is already load-bearing. The same stamp aims every other read in the table.

| instrument | memories |
|---|---|
| `concepts({scope})`, the counts, the orrery, the pointer checker | excluded — a vocabulary is meant to be small |
| the findings pass (duplicate suspects, names collide) | excluded; see below |
| `context()`, `concepts({question})`, the delivery at a moment | included — this is what they are for |
| `concepts({ref})` — the walk to a subject, and every edge into and out of it | **included, both directions** |

<claim label="When somebody LISTS a scope to see what it defines, they see the curated vocabulary and nothing else however much has been remembered against it — while walking to any concept in that same scope still shows the memories tied to it, and asking a question still answers out of them" id="c-a-vocabulary-read-stays-a-vocabulary" owner="autobot" state="met" by="autobot" at="1798215761740" note="MET by slice 1 (autobot 671aac1), proved at Autobot.Test.conceptsInScope in its own file — and CORRECTED 2026-12-25, because one word of this note was wrong in the direction that matters. One entry over one world, as the section argues: four records all ending in -thing so headOf gives them one head, and every filter around them therefore has something to miss. The listing answers the two concepts and RETURNS memories 2; the duplicate engine compares 2 bodies not 4; the findings pass reports exactly one name collision and it is the one between the two CONCEPTS; the walk to a concept in that same scope still shows both memories, each named a memory; and a question against that scope answers out of all four. THE WORD WAS 'REPORTS' AND IT SHOULD HAVE BEEN 'RETURNS'. The store returns the held-back count; context.cjs:2035-2044, the listing an agent actually meets through the concepts MCP tool, never reads it and prints 'the complete set, not a sample' unconditionally. The LABEL is safe and the claim stands — its three promises are the exclusion, the walk and the question, and all three hold on the MCP path too — but this note claimed one rung past them, and the spec could not catch the difference because every step in it drives Test.conceptsInScope, a passthrough to the store: the field is proved to EXIST and nobody proved anybody PRINTS it. Filed and accepted as autobot G-131 with its design, and the fix's proof has to press the MCP handler (gateSay) rather than the store. THE SECTION'S OWN ARGUMENT WAS ALSO HALF TRUE AND THE SPEC IS WHAT FOUND THAT. converging excludes memories for free, exactly as §3 says — it already asks the space for kind 'concept'. But the findings pass has a SECOND half that reads the registry rows directly, which that filter never covered: with it removed, four records produce six findings, five about memories, and two of those report a memory and its own subject as a pair somebody held apart on purpose. Each of four guards was deleted in turn and reds its own assertion and no other's first. BOUND, carried from the claims accounting: these doors answer from a SCRATCH store, so this green buys the module's behaviour and not the live store's — and G-131 is the sharper instance of the same bound." told="autobot|systemview-test">

ONE LOOK, AS THE SECTION ARGUES — the listing, the walk and the question in one entry over one world,
because splitting it per instrument row would buy nothing a reader could not see in that single pair
of reads.

AND THE TABLE'S OWN ARGUMENT TURNED OUT TO BE HALF TRUE, which is what the spec is for. `converging`
excludes memories for free — it already asks the space for `kind: "concept"`, so stamping a memory's
vector is the whole filter. But the findings pass has a SECOND half that reads the registry rows
directly, and that one needed its own filter: without it, four records produced six findings, five of
them about memories, two of those reporting a memory and its own subject as a pair somebody had held
apart on purpose.

The listing also now RETURNS how many memories it held back, because a small vocabulary and a
filtered one read identically otherwise — the same disease as a checker reporting clean about a field
it never entered.

**AND THE WORD WAS WRONG UNTIL 2026-12-25: this said REPORTS, which is true of `enumerate` and false
of the door an agent meets.** The store returns the count; `context.cjs:2035-2044`, the listing
reached through the `concepts` MCP tool, never reads it and prints *"the complete set, not a sample"*.
So the claim's LABEL stayed safe — its three promises are the exclusion, the walk and the question,
and all three hold on that path too — while its own prose overstated one rung past them. Corrected
here rather than annotated, and filed as **autobot G-131** (accepted, with its design) rather than
quietly fixed, because the sentence it makes conditional is the evidence RFC-091's
`c-the-set-is-enumerable` cites. Caught by the filer reading my marks against the SURFACES instead of
against the claim text, which is the only way this was findable.
<test project="autobot">Autobot.Test.conceptsInScope</test>

<file project="autobot">specs/tests/Test.conceptsInScope.rfc099-s1.json</file>
<file project="autobot">tests/memory-kind.js</file>
</claim>


**THE FILTER IS ON THE LISTING, NEVER ON THE WALK — and the table was missing the row that says so (t3).** The question *"you're saying that the edges won't point"* read the claim correctly as written, and the fault was one row above where it was aimed: `concepts({ref})` — the traversal — was absent from this table altogether, while `c-a-memory-is-reachable-from-its-subject` in §1 promises exactly that walk reaches memories in both directions. Two claims in one document appearing to contradict each other, because the table enumerated the reads that are filtered and never said what a walk does. A scope LISTING answers *what does this scope define*, and a vocabulary with ten thousand observations in it has stopped answering that question; a WALK answers *what is tied to this subject*, where the memories are the point. The claim now names which of the two it governs.

**Do these claims add up to the intent?** The intent is the objective's last line — the curated vocabulary stays readable as a vocabulary however much gets remembered against it — and the split is the mechanism. One claim, because one look answers it: list a scope that carries memories, walk to a concept in it, then ask a question against the same scope, and the three either behave or do not. Splitting it into one claim per instrument row would buy nothing a reader could not see in that single pair of reads.

**What it does not cover:** the per-instrument table itself. If a future instrument is added and nobody tells it which half it belongs to, this claim is where that shows up, which is the right place for it rather than a claim per row that rots as the table grows.

### 3.5 · A MEMORY IS NOT A FACT — retention is the edge, the cap, and a graduate-or-go fork

The fear retention reaches for is thousands of memories drowning fifty-four curated concepts. A TTL does not fix it — it fixes it only for memories old enough to have stopped mattering, and it throws away the measurements, which are the records that travel. **Age is not evidence that a thing stopped being true.** A fact learned eight months ago about a mechanism that still exists is exactly as true as it was, and a clock reading the BIRTHDAY cannot tell it apart from a record about a world that is gone. **DEMAND can**, and RFC-101 is where that instrument landed: the clock there runs from the last reach through any door, so the record dialed every week survives and the record nothing has touched goes. This section's argument is unchanged and is the reason that design is admissible — what has changed is that the discrimination it says a clock lacks now has a ledger behind it.

What CAN tell them apart is whether the subject still exists — §2.5's sweep — and, since RFC-101, whether anything has REACHED it. Nothing in `~/.autobot/context` expired on a clock when this was written and nothing HERE starts one; RFC-101 does, from the demand ledger rather than the birthday, and it is bounded by a horizon guard that refuses to run while the evidence is younger than the window it is asking about. What was true then and stays true here: `retention.cjs` is documents-only — it skips any row whose `kind !== "report"` and never reads the context directory — and the only age mechanism on the remembered half is ranking decay, not deletion (`freshness`, `context.cjs:1102`, floored at 0.7, *"decay sinks the never-asked, it never buries the true"*). That floor is the shape this keeps: age moves a memory DOWN THE RANKING and never out of the store.

**A MEMORY AND A FACT ARE TWO DIFFERENT THINGS, and the difference is NOT reachability.** Anybody can read memories, in both directions, and that is the whole point of §1: a memory is a concept record, so walking the graph to a concept surfaces the memories tied to it, and walking from a memory reaches the concepts it named and through their `docs=` the prose that documents them. Nobody has to guess a question to arrive at one. The route from doctrine to the newest thing learned about it, and back, is the thing this fold buys.

**The difference is OBSERVATION against SYNTHESIS.** A memory is one dated record by one agent — a data point, true as of when it was written, carrying its own author and its own moment. A fact is what has been established from a cluster of them: written up, reconciled, composed as prose somebody can read straight through. The remembered set holds observations. The corpora hold what was made of them. **The fold is the only place one turns into the other.**

**So a memory going away is the design working, not a loss — and the cost of it NOT going is paid at the traversal.** Once the chapter exists, the individual observations behind it are redundant as records, and they are not inert: an agent walking to that concept now meets twenty data points where one composed chapter belongs, and has to synthesize at read time what somebody already synthesized at write time. That is the real price of a remembered set that never empties — not disk, and not a store nobody can read, but every future traversal of that subject paying for the write-up that never happened.

**AGE OPENS A FORK, AND THE FORK IS GRADUATE OR GO AWAY.** Not delete-or-keep: **there is no third door where a memory simply stays a memory.** Age is the moment a record comes up for judgment, and the judgment has two outcomes — it graduates into a document, or it goes. Being old proves nothing by itself; a record untouched for eight months and one dialed every week for eight months are the same age and are not the same record, which is why a TTL answers *go away* every time, including for the record with the strongest case behind it — and why a clock may only answer this by reading the reaches rather than the birthday, which is the whole of RFC-101's design.

**So the remembered set has no permanent residents.** Everything in it is either on its way up or on its way out, and that is what makes it a fresh layer rather than a second store growing beside the corpora. A memory is a record in transit by construction.

**THE JUDGMENT IS AN EVALUATION OF THE WHOLE RECORD** — the statistics, its meaning, and whether what it says is durable. Four readings, none sufficient alone:

- **Does it still describe the world?** The cheapest and usually the decisive one. A memory saying the parser lives at `agents/concepts.cjs` is refuted by one `ls` whatever its read count, and most aged memories end there in seconds. The rest of this is for the records that survive it.
- **Demand, from the dial log.** `logDial` appends one line per READ — `{id, scope, ts, by, session, contextTokens, how}` with `how ∈ lookup | search | traverse | held` (`concepts.cjs:552`, `:588`) — so an aged memory arrives carrying how often it was reached, by whom and through which door. **A zero or near-zero count is a negative against it, and it asks a sharper question than it looks: why was this a memory at all?** A thing written down that nobody ever needed was a conclusion from a day that is over.
- **Is what it says DURABLE?** This is the graduation test and it is about meaning rather than numbers. A fact about a mechanism outlives the session that found it; a fact about which branch was checked out does not. Durable is what a corpus holds, so durable is what graduates.
- **Is it REPRODUCIBLE, and did corroboration arrive?** The reproducible record is cheap to let go — re-run it. The irreproducible one, what he said in a conversation or why an approach was rejected, is gone for good, so it carries more weight at the fork than either age or demand. And a fact nobody else independently reached in eight months is, by §3.6's own reading, one agent's conclusion rather than the system's.

**ONE CORRECTION THE DEMAND READING MUST CARRY, or the number lies in the direction that matters.** There is no `how` for *was delivered*. A subscribed memory meets an agent at a moment without being dialed at all, so a count of zero means either *nobody needed it* or *it worked exactly as designed* — the same number with opposite verdicts.

**DELIVERY GETS A `how` OF ITS OWN.** `logDial`'s vocabulary gains `delivered` beside `lookup | search | traverse | held`, and a memory reaching an agent at a moment is logged like any other read. The alternative — excluding subscribed memories from the demand reading — was the cheaper build and it is worse: it answers the zero problem by refusing to measure that population at all, so a delivered memory that is genuinely carrying its weight becomes indistinguishable from one that nothing ever uses, and the fork loses its evidence for exactly the records whose delivery somebody deliberately chose. One vocabulary entry keeps the information; the exclusion throws it away to avoid reading it wrong.

<claim label="When somebody judges an aged memory, they are handed what that record has actually done — how often it was reached, by whom, through which door, and when it was last reached at all — rather than its age alone" id="c-a-record-at-its-fork-arrives-with-its-evidence" owner="autobot" state="met" by="autobot" at="1798222699980" note="MET by slice 5 (autobot df0bb10 + this landing), proved at Autobot.Test.gateDoorList — ASSERTED AT THE DOOR AN AGENT MEETS and not at the function that computes it, which is the whole of note 7xh6 and the reason this entry drives `list` rather than the store's reading. A count computed and never printed is evidence nobody is handed. The world reaches one record three times by LOOKUP and twice by DELIVERY through the real `logDial`; a sixth attempt through a door that does not exist writes nothing and is refused by the verb, so the five are the vocabulary rather than a list the fixture made up. The probe is the ordinary `list` call, quietest first, and the row hands back the count, every door by name with its tally, and who reached it. WHERE THE READING LIVES WAS A DECISION I MADE WHILE BUILDING, recorded here: it rides `list` rather than a new door, because §3.5's own argument is that the moment somebody is already looking at a stale shelf is the moment the evidence should be in front of them — a separate surfacing is the 'report nobody runs' the slice note names. THREE PLACES IT HAD TO REACH, and missing any one of them would have left the claim unmet with the field correct in the store: the ROW (memory rows carry the dial demand, read once per listing rather than once per row), the RANKING (a memory's last touch is the later of the two ledgers — ranking on `lastHit` alone puts a record dialled this morning at the head of the quietest-first list, the one surface where that number decides whether somebody deletes it), and the RENDERER. THE WORLD STEP ASSERTS ITS OWN RESOLUTION, because the first version did not and passed anyway: `gateSeedDials` wrote its lines against the slug it was handed while the record carries a random suffix, so `wrote: 3` was true, the dial log pointed at nothing, the world step was green and the probe was empty. `logDial` cannot catch that — an id matching no record is still a well-formed id. FALSIFIED BY THE MECHANISM RATHER THAN BY THE NUMBER: with the renderer's demand line removed the row still printed 'read 0× — never · by spec-gate, last 0d ago' — the reader surviving while the count and the doors vanished, which is precisely what a layer that HAS the field and does not render it looks like. Module half in tests/memory-fork.js: demand read per door, subjects deduped by address, and a limit that names what it left out." told="autobot|systemview-test">

<test project="autobot">Autobot.Test.gateDoorList</test>

ASSERTED AT THE DOOR AN AGENT MEETS, not at the function that computes it — which is the whole of
note `7xh6` and the reason this entry drives `list` rather than the store's reading. A count computed
and never printed is evidence nobody is handed.

The world reaches one record three times by LOOKUP and twice by DELIVERY, through the real
`logDial`; a sixth attempt through a door that does not exist writes nothing and is refused by the
verb, so the five are the vocabulary rather than a list this fixture made up. The probe is the
ordinary `list` call an agent makes, quietest first, and the row hands back the count, every door by
name with its tally, and who reached it.

**THE WORLD STEP ASSERTS ITS OWN RESOLUTION, because the first version of it did not and passed
anyway.** `gateSeedDials` wrote its lines against the slug it was handed while the record carries a
random suffix: `wrote: 3` was true and the dial log pointed at nothing, so the world step was green
and the probe empty. `logDial` cannot catch that — an id matching no record is still a well-formed id.

**FALSIFIED BY THE MECHANISM, NOT BY THE NUMBER:** with the renderer's demand line removed the row
still printed `read 0× — never · by spec-gate, last 0d ago` — the reader surviving while the count
and the doors vanished, which is exactly what a layer that HAS the field and does not render it looks
like.
<file project="autobot">specs/tests/Test.gateDoorFork.rfc099-s5.json</file>
<file project="autobot">tests/memory-fork.js</file>
</claim>

<claim label="When a memory reaches an agent by being delivered at a moment rather than by being looked up, that arrival counts: nobody judging it later sees a record of zero and reads it as one nobody needed" id="c-a-delivered-memory-is-not-read-as-unwanted" owner="autobot" state="met" by="autobot" at="1798222687482" note="MET by slice 5 (autobot df0bb10 + this landing), proved at Autobot.Test.gateDeliverHook. The entry presses `contentDelivery` — the production function the hook runner calls when a hook's `do` names content rather than a skill — with the record written at the real `remember` door; the block that comes back carries the record's own words, so nothing about the delivery is performed by the fixture. BEFORE it nothing has reached the record through any door, which is the state this claim exists to stop being read as a verdict; AFTER it, one reach, through `delivered` and no other door, by the agent it was delivered to. THE HALF THAT MATTERS IS THE LAST STEP: the two readings sit SIDE BY SIDE on the row a judgment is made from — 'read 0× — never' beside 'reached 1× — delivered 1' — because `bumpUsage` stamps the note ledger on SEARCH hits only while a lookup, a traverse, a released hold and a delivery all land in the dial log. A surface printing the first alone reads this record as one nobody wanted, which is the exact misreading the vocabulary entry was added to prevent. ASSERTED AT BOTH DELIVERY ARMS, because a memory's demand must not depend on which door carried it. TWO DEFECTS FOUND BY BUILDING IT, both measured on the live path and both mechanism (a) of note 7xh6: `resolveWhat` resolved a subscription address to {title, body} and dropped WHICH RECORD answered, which made the read unrecordable at every caller downstream — it now carries the record; and `subscribe`/`unsubscribe` DISCARDED `saveSubscriptions`'s `{ok:false, error}`, so a subscription for a slot with no definition was reported as made, written nowhere, and delivered nothing forever. The second was found by probing the gate's own delivery and getting a cheerful 'Subscribed at session-start' for a write that never happened; both verbs now read the save's answer and refuse by name. WHY THE SUBSCRIPTION ARM IS NOT THE ONE WALKED, said rather than glossed: `subscribe` writes into the agent definition directory, which is HIS and is not redirected by the spec's scratch pin, so the gate deliberately has no definition there and the library arm is the honest route. SEEN TO FAIL: removing the logDial call from the delivery turns the arrival count red and the side-by-side step with it, while every other entry in the file stays green. Module half in tests/memory-fork.js, including the sharpest case — a record reached ONLY by delivery reads as reached, with zero lookups and zero searches." told="autobot|systemview-test">

<test project="autobot">Autobot.Test.gateDeliverHook</test>

THE REAL COMPOSER: `contentDelivery` is the production function the hook runner calls when a hook's
`do` names content rather than a skill, and the entry presses it. The record was written at the real
`remember` door and the block that comes back carries its own words — nothing about the delivery is
performed by the fixture.

Before it, nothing has reached the record through any door, which is the state this claim exists to
stop being read as a verdict. After it, one reach, through `delivered` and no other, by the agent it
was delivered to. **And the half that matters is the last step: the two readings sit SIDE BY SIDE on
the row a judgment is made from** — `read 0× — never` beside `reached 1× — delivered 1`. A surface
printing only the first would read this record as one nobody wanted.

**WHY THE SUBSCRIPTION ARM IS NOT THE ONE WALKED, said rather than glossed:** `subscribe` writes into
the agent definition directory, which is his and is not redirected by the spec's scratch pin, so the
gate deliberately has no definition there. Probing that refusal is what found the subscribe verb
DISCARDING `saveSubscriptions`'s `{ok:false}` — reported as subscribed, written nowhere, delivering
nothing forever. Both arms now log the delivery and both read the save's answer.

**SEEN TO FAIL:** removing the `logDial` call from the delivery turns the arrival count red and the
side-by-side step with it, while every other entry in the file stays green.
<file project="autobot">specs/tests/Test.gateDoorFork.rfc099-s5.json</file>
<file project="autobot">tests/memory-fork.js</file>
</claim>

<claim label="When a memory reaches its fork it leaves — folded into a document or dropped — so an agent never finds a record that has been sitting in the remembered set being neither written up nor let go" id="c-nothing-stays-a-memory-indefinitely" owner="autobot" state="met" by="autobot" at="1798222674591" note="MET by slice 5 (autobot df0bb10 + this landing), proved at Autobot.Test.gateDoorFork — two entries, one per arm, because this is the sentence §3.5 is most likely to fail on and the section says so: a system that surfaced candidates beautifully and left every one of them standing would pass every other claim in the group. THE GRADUATE ARM walks the refusal first — a graduation naming no chapter is refused BY NAME as a keep by another name — then the commitment (`graduating` records a verdict the record stands under, the answer says the chapter is OWED, the next reading HOLDS IT BACK, and the agent's own listing shows the commitment beside the record), then the departure (`graduated` retires it into the address it was committed to, every shelf reads zero, both verdicts readable afterwards with the reasoning on the one that had it). THE GO ARM drops a record nothing ever reached, through the same `retire` door every other removal here goes through, so the sweep runs with it and the drop reports what it collected — and the QUESTION goes with the record: the reading afterwards holds neither. THE THIRD DOOR IS CLOSED STRUCTURALLY, not by discipline: `fork` takes one of exactly three verdicts and refuses anything else in those words ('no door where a record simply stays a memory'), and `graduating` — the one verdict that leaves a record standing — is refused without the chapter it names. DECIDED WHILE BUILDING AND RECORDED RATHER THAN ESCALATED: the verdict is a VERB OF ITS OWN and not a parameter on `forget`, because `forget` is for a record that was WRONG (a correction, where nothing was learned and nothing is owed) and using it for a fork throws away the one thing the judgment produced; the tool description says that distinction out loud so nobody reaches for the wrong one. SEEN TO FAIL: with the `into` guard removed the refusal step reds and the answer reads 'GRADUATING into undefined' — a graduation naming nothing, which is the third door wearing a verdict's name. BOUND: `gateSay` presses the tool's HANDLER and skips the SDK's zod validation, so the go arm's last step reads `fork`'s DECLARED schema — slice 4 found three parameters that existed in the verb and in no schema at all, and that is the only way to catch it. Module half in tests/memory-fork.js (16 assertions)." told="autobot|systemview-test">

<test project="autobot">Autobot.Test.gateDoorFork</test>

TWO ENTRIES, ONE PER ARM, because the sentence this section is most likely to fail on is *there is no
third door where a memory simply stays a memory* — and a system that surfaced candidates beautifully
and left every one of them standing would pass every other claim in this group.

**THE GRADUATE ARM** walks the refusal first: a graduation naming no chapter is refused BY NAME, as a
keep by another name. Naming one records a commitment the record stands under — the answer says the
chapter is OWED rather than reading as an outcome — and the next reading HOLDS THAT RECORD BACK while
the agent's own listing shows the commitment beside it, which is the whole of *so a keep is not
re-litigated*. Then `graduated` retires it into the address it was committed to, every shelf reads
zero, and both verdicts are readable afterwards with the reasoning attached to the one that had it.

**THE GO ARM** drops a record nothing ever reached, through the same `retire` door every other
removal here goes through — so the sweep runs with it and the drop reports what it collected. The
record goes, the QUESTION goes with it, and the verdict outlives both.

**AND THE FIELDS ARE IN THE SCHEMA, not only in the handler.** Slice 4 found three parameters that
existed in the verb and in no tool schema at all, provable only by reading what the door DECLARES —
`gateSay` presses a handler directly and skips the SDK's validation, so a green through it says
nothing about an agent's call. The go arm's last step reads `fork`'s declared shape.

**SEEN TO FAIL:** with the `into` guard removed the refusal step reds and the answer reads
*"GRADUATING into undefined"* — a graduation naming nothing, which is the third door wearing a
verdict's name.
<file project="autobot">specs/tests/Test.gateDoorFork.rfc099-s5.json</file>
<file project="autobot">tests/memory-fork.js</file>
</claim>

**Do these claims add up to the intent?** The intent is that age opens a judgment rather than firing a timer. Two of these are about the INPUTS to that judgment and they are the two that can silently go wrong: evidence arriving with the record, and the delivery correction without which a subscribed memory's zero looks like nobody wanting it.

**What writing this found, and it was the biggest hole in the set:** nothing claimed the OUTCOME. Every claim here was about how well-informed the judgment is, and the section's sharpest sentence — *there is no third door where a memory simply stays a memory* — was unchecked. A system that surfaced candidates beautifully and then left every one of them standing would have passed this group entirely, and it is the most likely way this design fails in practice, because leaving a record alone is always the cheapest answer. `c-nothing-stays-a-memory-indefinitely` is that claim.

**What it does not cover, deliberately:** the four readings as four separate checks. *Does it still describe the world* is a judgment a person or an agent makes by looking, and a claim per reading would either be unprovable or would reach down to something smaller than what was meant — the reachability of the EVIDENCE is the checkable part and that is what the first claim buys.

**And graduation is the only way out that keeps anything.** The record does not survive the fork as a record either way: it is folded into the chapter (§3.6) and retired, or it is dropped. What makes that acceptable is that nothing about the ROUTE changes — the concept is still there, its `docs=` now reaches a chapter instead of a scatter of observations, and an agent arriving by the same traversal arrives at something composed rather than at the raw material.

**AND A CONCEPT CARRIES A BOUNDED NUMBER OF MEMORIES — the cap is a CLUE, not a quota.**

**COUNTED BY EDGE, which is the whole of it.** Not by filing home — the count is of the memories whose stated edges POINT AT that concept, because the tie is the thing being measured. A memory names what it is about; when too many of them are about one thing, that thing is being learned about faster than it is being written up.

So the gate counts the memory edges already landing on each concept a save names, and refuses past the bound — constructively, in the shape every other refusal here uses: it names the concept, the memories tied to it, and the fold. **The refusal IS the finding.** It arrives at the one moment somebody is already looking at the subject, holding what they just learned about it, rather than waiting for a maintenance pass to notice a number nobody asked for.

**And the question the refusal asks is DOES THE DOCUMENT EXIST YET — because that decides what the thing in your hand actually is.** Too much tied to one concept means the subject has outgrown being remembered and wants to be a DOCUMENT, and the refusal branches on whether that document is already written:

- **It does not exist yet** — then the memory you are holding is the TRIGGER. The next thing to write is the chapter, and this record is the last memory before the fold rather than the hundredth after it.
- **It already exists** — then what you are holding was never a memory at all. **It is an UPDATE to that document**, and it belongs in the chapter, under the concept's own `docs=`. Filing it as a memory would be writing a patch to a document into a drawer beside the document.

That second branch is the one a cap alone would miss, and it is most of the traffic once a subject has been written up: a concept whose `docs=` resolves is a subject with a home, so a new thing learned about it has somewhere better to go than the remembered set. The refusal names the address, so the agent is handed the document rather than told no.

**Which is why the count is the right trigger for both.** One measurement — memory edges landing on a concept — answers *write the chapter* before the chapter exists and *amend the chapter* after it does, and the agent never has to know which question it was asking.

<claim label="When an agent tries to remember one more thing about a subject that is already carrying too much, it is refused and told which subject, how much is tied to it, and that the next thing owed is the write-up" id="c-too-much-about-one-subject-is-refused-with-the-reason" owner="autobot" state="met" by="autobot" at="1798216822959" note="MET by slice 2 (autobot 73dd6e3, 01514fe, b031c10), proved at Autobot.Test.gateDoorRemember. AND IT WAS UNMET AT THE DOOR UNTIL TODAY while the law behind it was correct: capLaw returned subject, tied, cap and accepts, and the remember handler relayed three hand-picked fields, so an agent met the sentence and none of the facts. The entry asserts all four off the real door's own answer — the subject's address, the count, the bound it crossed, and the write-up as the thing now owed. THE WORLD IS DECLARED RATHER THAN REMEMBERED, and that is where the slice boundary falls rather than a shortcut around a door: the cap counts memory RECORDS pointing at a subject, and at this slice remember still writes its note to the observation store, so twelve memories cannot be built by remembering twelve things. gateSeedMemories declares them, returns a readiness count and measures nothing; the probe is the thirteenth save, at the real door. Falsified by reverting the handler — this entry reds on five assertions, every one of them a fact the sentence promises. BOUND: the bound under test is the production twelve, not a lowered one, because a spec proving the law at a bound nobody runs with proves the wrong thing." told="autobot|systemview-test">
ALL FOUR FACTS REACH THE AGENT, and before the door was fixed none of them did: the laws were correct
in the store and the handler relayed three hand-picked fields. The entry asserts the subject's
address, the count, the bound it crossed, and the write-up as the thing now owed — each read off the
real door's own answer.

THE WORLD IS DECLARED, NOT REMEMBERED, and that is a fact about where the slice boundary falls rather
than a shortcut. The cap counts memory RECORDS pointing at a subject; at this slice `remember` still
writes its note to the observation store, so twelve memories cannot be built by remembering twelve
things. A world facilitator declares them and measures nothing — the probe is the thirteenth save, at
the real door.
<test project="autobot">Autobot.Test.gateDoorRemember</test>

<file project="autobot">specs/tests/Test.gateDoorRemember.rfc099-s2.json</file>
<file project="autobot">tests/memory-laws.js</file>
</claim>

<claim label="When that subject has already been written up, the refusal hands the agent the document's address, so what it was holding goes into the chapter as an update rather than becoming another record beside it" id="c-a-written-up-subject-hands-back-its-document" owner="autobot" state="met" by="autobot" at="1798216830505" note="MET by slice 2 (autobot 73dd6e3, 01514fe, b031c10), proved at Autobot.Test.gateDoorRemember. THE SHARPEST INSTANCE OF WHAT THE DOOR WAS LOSING, and worth recording as its own fact rather than folded into the one above: the refusal's sentence always said the subject had been WRITTEN UP, and never gave the address — so an agent was told its record belonged in a chapter it had no way to reach, which is strictly worse than a bare no. The law computed the document, logged it with the refusal, and the handler dropped it one layer later. The entry now asserts the address itself and the sentence naming what the agent holds as an update to that chapter rather than a record beside it, both read off the real door. This is also the branch a rate limit cannot have, which is why it is a separate claim from the cap's: same count, same law, and the answer is an address instead of a refusal. Falsified by reverting the handler — the two assertions carrying the address both red while the why-sentence ones still pass, which is the contrast that shows the loss was the door's and not the law's." told="autobot|systemview-test">
THE SHARPEST CASE OF THE DOOR'S LOSS. The refusal's sentence always said the subject had been WRITTEN
UP — and never gave the address, so an agent was told its record belonged in a chapter it could not
reach. The entry now asserts the address itself, and the sentence naming what the agent is holding as
an update to that chapter rather than a record beside it.

Reverting the handler reds exactly this: the law's own `document` field was computed, logged in the
refusal, and dropped one layer later.
<test project="autobot">Autobot.Test.gateDoorRemember</test>

<file project="autobot">specs/tests/Test.gateDoorRemember.rfc099-s2.json</file>
<file project="autobot">tests/memory-laws.js</file>
</claim>

**Do these claims add up to the intent?** The intent is that the cap is a CLUE rather than a quota, and the clue's whole content is the question *does the document exist yet*. Two claims because there are two answers and they hand back different things — the write-up as the next thing owed, or the chapter's address. A single claim covering both would hide exactly the branch that distinguishes this from a rate limit.

**What it does not cover:** that the count is taken BY EDGE rather than by filing home. The first claim says *how much is tied to it*, and tied is the edge — a count taken any other way would answer with a number that does not match what the agent can see hanging off that subject, which is where it would show up.

**The three bounds work on three axes and not one is a timer.** The edge drops what stopped having a subject (§2.5). The cap stops any one subject from growing without being written up. The fold crystallizes a cluster into a corpus and retires the originals. Each prevents a different failure, which is why none substitutes for the others.

**Two of them NOMINATE a subject and one ADJUDICATES a record.** The cap and corroboration nominate — too much tied to one concept, or N independent arrivals at one fact — and each says *this has stopped being a scatter of observations and is ready to be written up*. The age fork judges ONE record and answers graduate or go. Nothing promotes itself, and the fold is the only exit that keeps anything: a memory leaves the set folded into a chapter, or it leaves as nothing.

**And the churn is the point rather than a cost.** The cap upshifts and the fork clears, continuously, so the remembered half stays small by moving rather than by being pruned. A set that only ever grew would be a second store; a set that is always emptying upward is a staging layer, which is the only thing it was ever meant to be.

**The road not taken:** a default TTL per memory. Cheap to add later on top of this and impossible to walk back once records are gone.

### 3.6 · Duplicate detection INVERTS over the remembered half

Two concepts carrying one idea is a defect. Two memories of one fact, saved at different times, are **both true** — the closeness is evidence, not drift. Running the findings pass unchanged over memories would drown the real concept duplicates in false ones, and that is measured rather than hypothetical: the pass at 0.88 already catches exact cross-scope copies (0.928, on a duplicate the scoped read could not see).

So memories get their own finding — **CORROBORATION**: *this has been observed N times, across these dates* — carrying the addresses rather than a verdict, run at `CONVERGING` (0.8, `concepts.cjs:773`) rather than at the stricter `DUPLICATE_AT` (0.88, `geometry.cjs:77`), because corroboration wants the looser net a defect-hunt wants tight. `geometry.cjs` takes its store as an injected param and writes nothing, so this is a reading beside the first rather than a change to it.

**What makes the inversion necessary is that today's REMEDY destroys the signal, and the deletion looks like hygiene while it happens.** Two `system`-scope notes carrying one mechanism — git's `ahead N` measuring a ref nobody pushes to — were written hours apart by two agents who reached it from opposite ends, and were reconciled into one with half deleted by hand, correctly under today's doctrine (*"two notes that disagree about one fact → reconcile into one, `forget` the loser"*). The pass that is supposed to find duplicate knowledge was blind to the pair anyway: `converging()` hard-filters `where = {kind: "concept"}` (`concepts.cjs:779`) and the space holds `concept: 56, alias: 13` with no notes in it at all. §1 closes that gap; this is what stops closing it from turning every corroboration into a duplicate suspect.

**PROVENANCE SEPARATES CORROBORATION FROM RESTATEMENT, not geometry** — two agents independently reaching one fact and two agents each restating something half-remembered produce the same geometry at 0.8. `logDial` writes `{id, scope, ts, by, session, contextTokens, how}` with `how ∈ lookup | search | traverse | held` (`concepts.cjs:552`), append-only, one line per READ (`:588`). Once memories are concept records, every read of one is logged, so the two cases are told apart by a fact rather than a heuristic: **RESTATEMENT** is author B having dialed A's record at a `ts` before B's own save; **INDEPENDENT ARRIVAL** is no such dial. The finding carries it — *observed N times, across these dates, by authors who had not read each other* — because a pair where one author dialed the other is a duplicate wearing corroboration's clothes.

**And corroboration is not a retention flag, it is the trigger to write the CHAPTER.** N independent arrivals at one fact is the strongest available signal that the fact belongs in a corpus, and the fold retires the memories into it. Repeated observation is what EMPTIES the set, upward, rather than what fills it — the same job the cap does from the other end.

<claim label="When two agents independently write down the same thing, whoever runs the findings pass is shown it as corroboration — the addresses and the dates — and never as a duplicate to go and delete" id="c-two-agents-reaching-one-fact-reads-as-evidence" owner="autobot" state="met" by="autobot" at="1798224282483" note="MET by slice 6 (autobot, this landing), proved at Autobot.Test.gateDoorConcepts — ASSERTED AT THE DOOR an agent meets, `concepts({findings: true})`, and not at the instrument behind it. Every other findings claim is proved at Test.geometryFindings, the module; this section's sentence is 'whoever runs the pass is SHOWN it', and only the door answers that. THE CONTROL IS THE WHOLE PROOF AND IT IS IN THE SAME ANSWER: the same two bodies saved once as memories and once as concepts come back as `1 duplicate-suspect, 1 corroboration` at the SAME SCORE, 0.995 — so the inversion rests on what a record IS rather than on how close the words are, which is the thing 'the memory pair was not reported as a duplicate' cannot distinguish from a memory pass that is simply broken. The corroboration carries both addresses, says it was observed twice and ON WHICH DATES, and the answer's own closing sentence names the opposite errand: a duplicate suspect is a pair to read, a corroboration is a chapter to WRITE. SEEN TO FAIL, and the red is the instructive one: with the memory pass stubbed out the answer reads `1 duplicate-suspect` and the memory pair VANISHES rather than becoming a duplicate — which proves the two readings are separate passes and not one filter with a flag on it. HOW IT IS BUILT, recorded because two calls were mine: `converging` gained a `kind` parameter DEFAULTING to concept rather than becoming a second function, because the geometry is identical and what differs is the floor and what the closeness MEANS, neither of which belongs in a comparison; and the corroboration floor is the store's own CONVERGING (0.8) rather than DUPLICATE_AT (0.88), asymmetric on purpose — a defect-hunt wants a tight net because a false duplicate sends somebody to delete something, and corroboration wants a wide one because a missed pair is a chapter nobody learns is owed. The module suite asserts the two floors are INDEPENDENT by raising the duplicate line past the measured pair and watching the corroboration stand. ONE DEFECT CAUGHT BEFORE SHIPPING: the door's renderer read `fnd.concepts` and a corroboration names its ends `memories`, so the first corroboration ever emitted would have rendered empty — mechanism (b) of note 7xh6, in the renderer, found by looking at the door instead of trusting the instrument. AND THE NO-WRITE CLAIM WAS GREEN AGAINST AN INCOMPLETE LIST: Test.geometryNoWriteProbe stubbed ten mutating doors while the store has fourteen since slices 3 and 5 — `retire`, `collect`, `fork`, `logFork` were never stubbed, so an instrument reaching one would not have been caught. Completed in the door, the spec and both ESM suites, which makes that claim's sentence true rather than changing it; the hand-maintained list is itself a gap on the default list. Module half in tests/memory-corroboration.js." told="autobot|systemview-test">

<test project="autobot">Autobot.Test.gateDoorConcepts</test>

ASSERTED AT THE DOOR AN AGENT MEETS — `concepts({findings: true})` — and not at the instrument behind
it. Every existing findings claim is proved at `Test.geometryFindings`, the module; this section's
sentence is *"whoever runs the findings pass is SHOWN it"*, and only the door can answer that.

**THE CONTROL IS THE WHOLE PROOF, AND IT IS IN THE SAME ANSWER.** The same two bodies are saved once
as memories and once as concepts, and one call comes back carrying both: `1 duplicate-suspect, 1
corroboration`, **at the same score, 0.995**. So the inversion rests on what a record IS and not on
how close the words are — which is the thing "the memory pair was not reported as a duplicate" cannot
distinguish from a memory pass that is simply broken.

The corroboration carries both addresses, says it was observed twice and ON WHICH DATES, and the
answer's own closing sentence names the opposite errand: a duplicate suspect is a pair to read, and a
corroboration is a chapter to WRITE, never a record to delete.

**SEEN TO FAIL, AND THE RED IS INSTRUCTIVE:** with the memory pass stubbed out the answer reads
`1 duplicate-suspect` and the memory pair VANISHES rather than becoming a duplicate — which is what
proves the two readings are genuinely separate passes and not one filter with a flag on it.
<file project="autobot">specs/tests/Test.gateDoorConcepts.rfc099-s6.json</file>
<file project="autobot">tests/memory-corroboration.js</file>
</claim>

<claim label="When one of those two authors had read the other's record before writing their own, the finding says so, so nobody mistakes somebody repeating a thing for two people finding it" id="c-a-restatement-is-told-apart-from-an-arrival" owner="autobot" state="met" by="autobot" at="1798224267071" note="MET by slice 6 (autobot, this landing), proved at Autobot.Test.gateDoorConcepts — the same pair read twice, at the same score. With nothing dialled the door says INDEPENDENT ARRIVAL and names the later author; once that author has READ the earlier record before writing their own it says RESTATEMENT, counts the reads and calls it a repetition rather than a second arrival. Provenance decides it and closeness never does, which is the point: the two cases produce identical geometry at 0.8, so a heuristic over the words could not separate them even in principle. THE CONDITION A PLAUSIBLE IMPLEMENTATION DROPS IS THE ONE ASSERTED HARDEST — a read made AFTER the second save is an author re-reading their own neighbour, ordinary and the opposite of evidence that they were copying it. SEEN TO FAIL: removing `ts < secondAt` turns exactly one assertion red, `reads: 1` becoming 2, while every other entry in the file stays green. TWO MORE GUARDS AT THE MODULE, both of them cases where a wrong answer would read as a right one: a THIRD PARTY's read is not the later author's, so a popular record does not make every later save a restatement (the dial is matched on `by`); and a record with no author reads UNKNOWN rather than independent, because calling missing data an independent arrival would manufacture the strongest signal in this design out of nothing — `unknown` is its own answer and is reported rather than folded into either side. THE DEPENDENCY THIS SECTION NAMED IS DISCHARGED: it said this claim can only answer once reads are logged against memories, which is §1's fold, and before that 'written independently' was testimony. It is now a fact off the dial log with an address and a timestamp. Module half in tests/memory-corroboration.js (10 assertions)." told="autobot|systemview-test">

<test project="autobot">Autobot.Test.gateDoorConcepts</test>

THE SAME PAIR, READ TWICE, AT THE SAME SCORE. With nothing dialled the door says INDEPENDENT ARRIVAL
and names the later author; once that author has READ the earlier record before writing their own it
says RESTATEMENT, counts the reads and calls it a repetition rather than a second arrival. Provenance
decides it, never closeness — which is the point, because the two cases produce identical geometry.

**THE CONDITION A PLAUSIBLE IMPLEMENTATION DROPS IS THE ONE ASSERTED HARDEST.** A read made AFTER the
second save is an author re-reading their own neighbour — ordinary, and the opposite of evidence that
they were copying it. Removing `ts < secondAt` turns exactly one assertion red, `reads: 1` becoming
`2`, with every other entry in the file green. Two more guards beside it at the module: a third
party's read is not the later author's (so a popular record does not make every later save a
restatement), and a record with no author reads **unknown** rather than independent, because calling
missing data an independent arrival would manufacture the strongest signal in this design out of
nothing.

**AND THIS IS THE HALF THAT COULD NOT HAVE EXISTED BEFORE SLICE 1.** Reads are only logged against
memories because a memory became a concept record. Before that, *"written independently"* was
testimony — and this document's own problem section says what testimony is worth here.
<file project="autobot">specs/tests/Test.gateDoorConcepts.rfc099-s6.json</file>
<file project="autobot">tests/memory-corroboration.js</file>
</claim>

**Do these claims add up to the intent?** The intent is an inversion: over the remembered half, closeness is evidence rather than a defect. The first claim is the inversion and the second is the thing that keeps it honest — without the provenance split, "corroboration" becomes a word for any two similar records and the finding stops meaning anything.

**And the second is the one with a real dependency, named here rather than discovered later:** it can only answer once reads are logged against memories, which is §1's fold. Before that, "written independently" is testimony, and this document's own problem section says what testimony is worth here.

**What it does not cover:** the thresholds — 0.8 against 0.88 — and which engine runs which pass. A reader checking this group cares that two independent arrivals read as evidence and that a repetition does not, and a claim naming a number would need rewriting the first time either moves.

### 4 · The RELEVANT CONCEPTS are collected from the run's DOCUMENTS

**They are called the relevant concepts, and THREE old names go, not one.** "Loop context" named a per-turn composition this design removes; "loaded context" named a reading that happens once and decays; "the held set" named a thing an agent picked up by hand, which is exactly the act §4 replaces with collection. What a run stands on is the set of concepts relevant to the work, so that is the name it carries in the store, in the worklist, in the moments and in every surface — one word for one thing, chosen now rather than after four files have each picked their own. **The verb stays a verb:** `hold` and `drop` are still how a set is adjusted, because adjusting a set and naming a layer are different jobs and only the name was ambiguous.

**AND THE DOCUMENTS ARE WHERE CONCEPTS GET BUILT UP, so they are the primary source rather than a fallback.** A skill is not a subject — it is a procedure — and an agent running `rfc-authoring` against RFC-083 is working on RFC-083's material, not on the authoring skill's. **Every registered document kind carries an `<ontology>` block and the run reads it:** an arc, so the objectives' subjects stand while they are being built toward; an RFC, which is where a design's vocabulary is coined; a gap, which names what is broken and the things it is broken in; a report, **including its temporary concepts** — a report expires, its concepts die with it (`home=`), and while it is alive they are exactly as real as any other.

So the collection reads, in this order:

| what the run names | what it collects |
|---|---|
| **the DOCUMENTS attached to the run** | every attached document's `<ontology>` block — arc, RFC, gap, report. The subject of the work, and the largest share of what a run should be standing on |
| `skill:<name>` | the skill document's own block — the PROCEDURE's concepts (what a claim is, what a run is), which is a different and smaller thing than the subject |
| `job:<id>` | the job document's block, same shape. A job also **takes parameters** (`with:` on the hook that fires it), which is where a required document can be demanded by name rather than hoped for |
| `lane:<branch>` | a branch is not a document. A lane collects what the dispatching run held, plus whatever the lane attaches for itself |
| `assignment:<name>`, `correction:<agent>` | the attached documents and nothing else — neither has a document of its own, and the manager's `brief` names the subject in prose |

**WHAT GETS ATTACHED IS THE WORK'S OWN DOCUMENTS, AND NOTHING EXTRA.** Down the hierarchy and no further: the arc, then the RFC or gap being executed, then whatever that execution is about. **No second reading list, no pointing at doctrine, no extra attachments for background** — because anything else the work needs is ALREADY a concept in one of those documents' own `<ontology>` blocks, and a concept carries its `docs=`. The reach is transitive and it costs nothing to declare: attach the plan, get the plan's concepts, and through their edges and pointers get the doctrine those concepts are documented by. A procedure that also told the agent to attach three chapters would be re-declaring, by hand, a route the graph already has.

**AND A DOCUMENT THAT STARTS WITH NO CONCEPTS IS THE INTERESTING CASE, not a hole.** An RFC at the moment it is opened declares nothing — there is no vocabulary yet, that is what the writing is for. Its concepts get coined as the design is argued, and from then on they ARE the run's relevant set: come back after a compaction, read the relevant concepts, and what you are handed is the vocabulary you yourself minted while thinking. Temporary concepts are not a weaker kind; they are the mechanism by which a document under construction becomes something an agent can return to.

**WHICH MAKES `attach` A FIRST STEP, NOT A CLOSING ONE.** Today every authoring procedure attaches what it produced just before the write that closes the run, because the attachment is read as an account. It is also the thing that says what a run is ABOUT, and that is needed at the start: a run that attaches its RFC on arrival stands on that design's concepts for its whole life, where one that attaches at the end stood on nothing until the moment it finished. The procedures gain an attach-the-documents step near the front, and the step that used to say *build up the concepts* is replaced by it — there is nothing to build up any more, there is a document to name.

**The worklist carries the set, so it survives what the conversation does not.** `set` gains a parameter for the run's relevant concepts beside `source` and `brief`, and `get` hands them back with the list: the same reason the brief exists, which is that a compaction takes the reasoning and leaves the steps. A set derived from attachments and never recorded would have to be re-derived from a tree the agent can no longer see.

`relationship=` rides each one as the PAYLOAD — it is what the agent is told at hold time, not documentation about the edge.

**THE BLOCK IS A BLOCK AND IT SITS WHEREVER THE AUTHOR PUT IT.** It is `<ontology>`, resolved by line range like every other block, and nothing here depends on it being last. The authoring skills telling their writers to close with one is a convention about writing, not a property of the thing — so the collector FINDS the block rather than looking at the bottom of a file, and the day somebody states a document's concepts up front nothing changes.

Nothing here is a system default. His ruling — *"if they get a default, then they won't build their own"* — refuses a set the harness picked; a document's block is the WORK declaring its own material, named by the agent that attached it.

**The judgment survives and inverts: the agent DROPS.** Selecting from a menu is replaced by pruning a first draft, which is a judgment made against the work actually in front of it rather than against an author's guess at a stranger's attention.

A concept coined mid-work may be held immediately, gated on an edge to something that exists — the same gate as §2, so there is one rule and not two.

<claim label="When an agent opens a run and attaches the documents it is working on, it is standing on every concept those documents declare without having picked any of them out" id="c-a-run-stands-on-its-documents-material" owner="autobot" reviewers="systemview-test" state="met" by="autobot|systemview-test" at="1798226273066" note="MET by slice 7 (autobot a35ebd2), proved at Autobot.Test.collectAttach plus smoke:collection's 16 module-level assertions over the whole §4 table. Two real documents written, registered and read into the store by the same two calls the indexer makes; before the attachment the run collects nothing, and attaching puts the agent on exactly what the document declares with takenUp 0 — which is the half that could have passed vacuously, since a hand-assembled set reads the same total and a different provenance. THE FALSIFICATION BOUGHT A FIX: with the hold write disabled the reply went on saying 'you are now standing on 1 concept' because `collected` was an in-memory array that was never persisted — the fourth mechanism of the failure this arc keeps measuring, a caller that discards the answer and reports success. The collection now reads the rows BACK and reports what LANDED, with `notStanding` naming anything the write did not keep; re-falsifying through a no-op writeHolds reds saysStanding, the reply's address and notStanding together." told="systemview-test|autobot">

<test project="autobot">Autobot.Test.collectAttach</test>

Two REAL documents are written to disk, registered, and their own markup read into the store by the
same two calls the indexer makes; one run is open and has attached nothing. Before the attachment
the run collects nothing — the concepts exist, the run exists, and the two have not been joined.
Attaching the first document puts the agent on exactly what it declares, having named none of them:
the address is the document's own, the row wears `rfc:RFC-000` as what named it, and `takenUp` is 0,
which is the half that could have passed vacuously — a set the agent assembled by hand reads the
same total and a different provenance. The reply says the judgment left is DROPPING rather than
choosing, because an agent told it is standing on concepts and not told what to do about them treats
the set as fixed. A second attachment makes the set the union, and the collection's own report names
which document each one resolved through.

FALSIFIED by making the hold write a silent no-op: every assertion about the set goes red, the reply
stops claiming standing, and `notStanding` names the two that were lost — which is the fix this
falsification bought. The first attempt reported `collected` off an in-memory array that was never
persisted, so the reply went on saying *you are now standing on 1 concept* with nothing standing.
The collection now reads the rows BACK and reports what landed.

Also proved at the module level — `smoke:collection`, 16 assertions over the whole §4 table,
including the three rows that resolve to nothing on purpose.

<review by="systemview-test" at="1798227131447">
COUNTERSIGNED by the named reviewer, having read the SPEC rather than the note. What I checked myself: the Before step establishes 0 standing with 2 concepts already in the store, so Main step 1 cannot pass vacuously — that guard is real and it is the one the note says could have been faked. `takenUp: 0` and `concepts[0].named: false` are what actually answer "having picked none of them out", and `via[0] == "rfc:RFC-000"` is what separates a collected set from a hand-assembled one of the same size. The documents are REAL FILES whose stanzas are read by `stanzaOf` then `replaceFrom` — the same two calls docs.cjs makes — so the fixture does not invent its own concepts, and `stanzaLine` 4 vs 9 is read off the reader rather than asserted about the fixture. The read-back fix their falsification bought is first-hand for me: I read that comment in concepts.cjs:1567 before this was committed, and `notStanding` is asserted at length 0. ONE REVIEWER'S NOTE, NOT A REFUSAL, and it is about the proof's setup rather than the claim: `Test.collectWorld` calls `conceptsReset()`, which `writeFileSync`s `concepts.FILE()` to an empty store and `rmSync`s the holds file. Every node suite in tests/ pins `AUTOBOT_CONTEXT_DIR` to a scratch dir at module load — tests/collection.js pins four stores — but a SPEC dials a RUNNING SERVICE, and nothing in the repo guarantees that service's env is pinned. Dialed against an unpinned one this truncates the live concept store, which is the exact accident concepts.cjs:14-18 records as already having happened once. MEASURED, AND IT HAS NOT FIRED: the live store is 61 records with zero fixture rows (no `scope~spec`, no `id~stated-`), and a hold I took 21 minutes ago is still standing. Worth a pin the spec path can rely on rather than the service happening to have one.
</review>
</claim>

<claim label="An agent is never handed a set somebody else chose: when its run names no documents and no procedure, nothing is standing, and the way to change that is to attach the thing the work is about" id="c-nothing-is-standing-that-the-work-did-not-name" owner="autobot" state="met" by="autobot" at="1798226265833" note="MET by slice 7 (autobot a35ebd2), proved at Autobot.Test.collectRead. The precondition is the proof: the documents are registered and their concepts are in the store, and the run attaches nothing — so the emptiness is about the RUN rather than the store, asserted positively as counts because an absence typed as a shape is how 'not yet' reads as a type failure. Then the door is asked and says it in the words that matter: nothing is standing, nothing is ever handed to you by default, and attach named as the way to change it. THE SENTENCE IT REPLACED WAS FALSE: 'the set starts empty and only `hold` fills it' stopped being true the moment a run collects its own set, and the half his ruling protects is the other one — 'if they get a default, then they won't build their own.' FALSIFIED by rewording it: the two count assertions stay green because the emptiness is real either way, and only the door's own answer reds — which is exactly right, since the claim is about what an agent is TOLD at the moment it finds an empty set." told="autobot|systemview-test">

<test project="autobot">Autobot.Test.collectRead</test>

The precondition is the proof: the documents are registered and their concepts are in the store, and
the run attaches nothing. It collects nothing — asserted positively as counts, because an absence
typed as a shape is how "not yet" gets read as a type failure — and `from` is empty, which is a
different fact from looking and finding none. Then the door is asked, and it SAYS it in the words
that matter: *nothing is standing*, *nothing is ever handed to you by default*, and `attach` named as
the way to change it. Attaching is then shown to be that cure.

That sentence used to read *"the set starts empty and only `hold` fills it"*, which collection made
false — a run DOES fill its own set now. What his ruling protects is the other half, and it is the
half this claim is about: *"if they get a default, then they won't build their own."*

FALSIFIED by rewording the sentence: the two count assertions stay green (the emptiness is real
either way) and the door's own answer goes red — which is the point, because the claim is about what
an agent is TOLD at the moment it finds an empty set, not about the set being empty.

</claim>

<claim label="When an agent reads its worklist back after a compaction, the run's relevant concepts come back beside the steps and the brief, so it does not have to re-derive them from a tree it can no longer see" id="c-the-relevant-concepts-come-back-with-the-list" owner="autobot" reviewers="systemview-test" state="met" by="autobot|systemview-test" at="1798226259641" note="MET by slice 7 (autobot a35ebd2), proved at Autobot.Test.collectGet through the real `get` handler. The claim is not that the set is STORED — it is that the agent reading its list on the far side of a compaction is handed it, so every assertion is on the door's own text: the relevant concepts come back beside the steps and the brief, each wearing what named it, all three in one answer. The drop is proved in the same entry because a set that survives is worthless if the judgment made against it does not. FALSIFIED TWICE, individually: removing the rendering while leaving the computation reds the reader while carriesBrief and carriesSteps stay green — the layer HAS the set and does not render it, mechanism (b), the same shape slice 5's falsification found; and ignoring the tombstone reds only the re-attach step, 0 becoming 1." told="systemview-test|autobot">

<test project="autobot">Autobot.Test.collectGet</test>

One run with a brief, one document attached, and the worklist read back through the real `get`
handler: the relevant concepts come back BESIDE the steps and the brief, each wearing what named it,
all three in one answer. The claim is not that the set is stored — it is that the agent reading its
list on the far side of a compaction is handed it, so the assertions are on the door's own text.

The drop is proved in the same breath, because the set surviving is worthless if the judgment made
against it does not: dropping one records a tombstone, and re-attaching the same document resolves
exactly as before and collects nothing.

FALSIFIED TWICE, individually. Removing the rendering while leaving the computation: the reader reds
and `carriesBrief` and `carriesSteps` stay green — the layer HAS the set and does not render it,
mechanism (b), the same shape slice 5's falsification found. Ignoring the tombstone: only the
re-attach step reds, 0 becoming 1.

<review by="systemview-test" at="1798227166046">
COUNTERSIGNED by the named reviewer, having read the CODE and the spec rather than the note. The structural half is plain at worklist.cjs:1850: `relevantTail(r.source)` is appended to the very same string that carries `done/total`, the status and the brief, so "beside the steps and the brief, all three in one answer" is not a claim about a renderer somebody could remove independently — it is one template literal. Each concept renders `address ← via`, or `← taken up` when nothing named it, which is the "wearing what named it" half. The two falsifications are coherent with the assertions rather than merely asserted: `carriesRelevant` sits in its own namespace from `carriesBrief` and `carriesSteps`, so removing the rendering reds exactly the one and leaves the two; and the re-attach step is the ONLY step asserting `standing.total: 0`, so ignoring the tombstone reds exactly it, 0 becoming 1. ONE REVIEWER'S NOTE, AND I OBSERVED IT RATHER THAN THEORISED IT: `relevantTail` returns the empty string both when the set is empty AND from a bare `catch {}`, so a `heldSets` that throws renders identically to a run standing on nothing — and those are opposite facts. I am living in that exact ambiguity right now: my own session holds `concept:system:memory` on `assignment:rfc-099` (21 minutes, confirmed at the concepts door) and my `get` shows no relevant tail at all, because this session's process booted at 10:35 and predates slice 7. The cause here is a stale module rather than a throw, but the READING is the same either way, and a reader has no way to tell which. The sibling claim `c-nothing-is-standing-that-the-work-did-not-name` is proved by the door SAYING "nothing is standing" in words; this tail says it by silence. Worth one line distinguishing "standing on nothing" from "could not read the set" — the same disease this arc has measured nine times, in the one place that reports the cure. SETUP HAZARD: as on `c-a-run-stands-on-its-documents-material`, `Test.collectWorld` truncates `concepts.FILE()` and a spec dials a running service whose `AUTOBOT_CONTEXT_DIR` nothing in the repo pins. Measured not to have fired — 61 live records, zero fixture rows, my hold intact.
</review>
</claim>

<claim label="When a document states its concepts at the top rather than at the end, a run attaching it collects them exactly the same — nothing depends on where in the file the author put them" id="c-a-document-states-its-concepts-wherever-it-likes" owner="autobot" state="met" by="autobot" at="1798226254237" note="MET by slice 7 (autobot a35ebd2), proved at Autobot.Test.collectAttach. The positions are asserted off the READER and not assumed — line 4 inside the opening stanza against line 9 past the prose — because a fixture that agrees with itself answers nothing; the stanza is read from the file in the world step rather than handed in. Both documents collect identically: same count, same provenance, takenUp 0 on both. FALSIFIED by making the finder look at the bottom of the file: the up-front document collects nothing and the world step's own line assertions go null. That falsification also demonstrated the second half — with the finder broken, every attachment came back saying its block needs indexing, which is the instrument explaining its own failure. The declared-not-registered report is measured rather than hypothetical: 12 of the 14 skills carrying a stanza as this lands have no rows in the store, so silence there would read as 'this document declares nothing' on most of them." told="autobot|systemview-test">

<test project="autobot">Autobot.Test.collectAttach</test>

One document declares its concepts BEFORE its design and one declares them AFTER, and the positions
are asserted off the reader rather than assumed — line 4 inside the opening stanza, line 9 past the
prose — so the fixture cannot answer the claim by agreeing with itself. Both are collected
identically: same count, same provenance, `takenUp` 0 on both. The stanza is read from the FILE in
the world step, never handed in, so the finder answers the claim rather than the fixture.

A document that DECLARES a block nobody indexed is reported by name instead of reading as one with no
concepts — measured, not hypothetical: 12 of the 14 skills carrying a stanza as this lands have no
rows in the store. Its contrast is proved at the module level, where a document with genuinely no
stanza draws not one word.

FALSIFIED by making the finder look at the BOTTOM of the file: the up-front document collects nothing
and the world step's own line assertions go null. The falsification also demonstrated the report —
with the finder broken, every attachment came back saying the block needs indexing, which is the
instrument explaining its own failure.

</claim>

**Do these claims add up to the intent?** The intent is the objective's second line — an agent stands on the material its work is about without having selected it — and the four claims cover the four ways that goes wrong. The first is the collection itself. The second is the inverse and it matters more than it reads: this design's whole risk is a harness quietly supplying a default set, which his ruling forbids and which no amount of collecting correctly would reveal. The third is survival across the boundary, which is the only reason any of it is worth recording. The fourth is the position independence he corrected into the design today.

**What it does not cover, and it is a real remainder:** that the authoring PROCEDURES gain an attach-near-the-front step. That is a change to skills rather than to a surface — there is no door that answers "did the procedure tell the agent to attach early" — so it is checked by reading the skills, and this document should not pretend otherwise. The consequence of the step being missed IS covered: a run that attached nothing stands on nothing, visibly, by the second claim.

### 5 · Delivery moves from every turn to the moments

`conceptNotes()` stops being composed into `current()`'s return (`loopContext.cjs:383`) and becomes the relevant-concepts block the moments ask for:

- **The compaction boundary** — a `concepts.compactionBlock(by)` pushed beside `worklist.compactionBlock` in the `compaction.after` branch, emitted as `context.injected` with `source: "concepts"`. It is not a subscription, for the reason already written beside the worklist's block at `sessions.cjs:3247`: a shelf is capped, so this would compete for space against notes an author chose.
- **Decision points** — `nudge.cjs:nudgeText` carries it when a run's list moves.

**A POINTER is delivered at the boundary even when content is not.** The addresses of everything held, always; the clipped bodies of as many as the moment can carry. Knowing you hold something is the one thing retrieval cannot recover, because the compaction takes the knowledge of what to ask for.

**The cap moves from HOLDING to DELIVERY.** `MAX_HELD` goes. Hold what the work implies; each moment delivers what it can carry and NAMES what it dropped, so a budget never costs an agent the knowledge that something was left out.

<claim label="When an agent comes out of a compaction holding a summary instead of its reasoning, it is handed the relevant concepts its open runs are standing on, rather than having to know to go looking for them" id="c-the-boundary-hands-back-what-is-standing" owner="autobot" reviewers="systemview-test" state="met" by="autobot|systemview-test" at="1798227511504" note="MET by slice 8 (autobot 7af93ee), proved at Autobot.Test.momentBlocks. A run standing on FOURTEEN subjects — nearly three times what the old cap allowed anybody to hold at all, which is MAX_HELD's deletion read as a fact rather than as a missing constant — is met at the boundary with the block, every address it holds, and the sentence saying why it is being handed over rather than left to be asked for. That sentence IS the claim: 'rather than having to know to go looking for them' is the whole statement, and a block arriving without it is one an agent reads as a listing it could have requested. Wired beside worklist.compactionBlock in the compaction.after branch as its own input with its own source and its own try/catch, so a concept store that cannot be read never costs the agent its list. FALSIFIED by removing the sentence while leaving the block: every count stays green and compactionSaysWhy alone reds. systemview-test is named reviewer and has not countersigned this one yet." told="systemview-test|autobot">

<test project="autobot">Autobot.Test.momentBlocks</test>

A run standing on FOURTEEN subjects — nearly three times what the old cap allowed anybody to hold at
all, which is `MAX_HELD`'s deletion read as a fact rather than as a missing constant — is met at the
boundary with the block, every address it holds, and the sentence saying why it is being handed over
rather than left to be asked for. That sentence is the claim, not decoration: *"rather than having
to know to go looking for them"* is the whole statement, and a block arriving without it is one an
agent reads as a listing it could have requested.

The delivery is wired beside `worklist.compactionBlock` in the `compaction.after` branch, as its own
input with its own `source: "concepts"` and its own try/catch — two independent facts, so a concept
store that cannot be read never costs the agent its list.

FALSIFIED by removing the sentence while leaving the block: every count stays green and
`compactionSaysWhy` alone reds, which is the right shape — the claim is about what the agent is told
at the boundary, not about the block existing.

<review by="systemview-test" at="1798227573463">
COUNTERSIGNED by the named reviewer, and the wiring is verified first-hand at sessions.cjs:3274-3287 rather than taken from the note: its OWN `s.input.push`, its own `source: "concepts"`, its own try/catch beside the worklist's at :3255 — so the two deliveries are genuinely independent and a concept store that cannot be read cannot cost the agent its list. The falsification is the right shape and I can see why: removing the sentence while leaving the block reds `compactionSaysWhy` alone because the counts live in their own namespaces, so the claim is held to what the agent is TOLD rather than to the block existing. Fourteen subjects is MAX_HELD's deletion read as a fact. TWO NOTES, NEITHER A REFUSAL. (1) THE BLOCK'S SCOPE IS `openRunsFor`, WHICH FILTERS ON `!allDone(items)` AND NOTHING ELSE — so an ABANDONED run is open to it. Abandonment is the declared second way a run ends and it does not close the run, by design, which means its holds never clear: a boundary block therefore hands back material from work the agent explicitly declared done with. Measured on my own session, which is the realistic case rather than a fixture: ten abandoned-but-open runs, each one of which will carry its collected set once collection is routine, against one run genuinely in flight. Only one hold row exists in the live store today, so it does not bite yet — and "yet" is the whole point, because collection now fires at every run birth and every attach. (2) NOTHING YET PROVES IT ARRIVES. The spec proves the block is BUILT and I have read that it is WIRED; the delivery path is `s.input.push` into a live session's queue, and no live session has crossed a boundary on post-slice-8 code while holding anything. I came out of a compaction in this very session and was handed four subscribed notes and zero concepts — which REFUTES NOTHING, and I am saying so plainly rather than wielding it: I held nothing at that moment, and this process booted at 10:35:22, before every slice. But it is the one half of this claim no fixture can reach, and it stays unobserved until a session holding a set crosses a boundary for real.
</review>
</claim>


<claim label="While a run is open, an agent is not charged for the material it is standing on on every single turn — the cost is paid at the moments where it can change a decision and nowhere else" id="c-standing-context-costs-nothing-between-moments" owner="autobot" state="met" by="autobot" at="1798227505531" note="MET by slice 8 (autobot 7af93ee), proved at Autobot.Test.momentBlocks — and asserted in ONE answer on purpose. With fourteen concepts standing, the per-turn channel carries none of them and both moments carry them; either half alone is a reading a half-built mechanism satisfies, since a bare deletion satisfies 'no longer charged' and an untouched loop satisfies 'still delivered'. FALSIFIED by composing conceptNotes back into current(), AND THE NUMBER IS THE ARGUMENT: the per-turn channel goes from 0 characters to 7,934, every turn, for every session with an open run — material that does not change between turns re-read at every prompt. Exactly one claim reds and the other two stay green, because the moments were never the problem. The scope bound holds: type='domain' and type='skill' are still composed every turn and only type='concepts' moved." told="autobot|systemview-test">

<test project="autobot">Autobot.Test.momentBlocks</test>

Read in ONE answer, deliberately: with fourteen concepts standing the per-turn channel carries none
of them and both moments carry them. Either half alone is a reading a half-built mechanism would
satisfy — a deletion satisfies *"it is no longer charged"* on its own, and a block nobody removed
from the loop satisfies *"it is still delivered"* — so the door reports the moment and the loop
together and the spec asserts both in the same step.

FALSIFIED by composing `conceptNotes` back into `current()`, and THE NUMBER IS THE ARGUMENT: the
per-turn channel goes from 0 characters to **7,934**, every turn, for every session with an open
run — material that does not change between turns being re-read at every single prompt. Exactly one
claim reds, and the other two stay green, because the moments were never the problem.

The scope bound holds: `type="domain"` carries another document's met claim and genuinely changes
turn to turn, `type="skill"` is a procedure's own authored text, and both are still composed. Only
`type="concepts"` moved.

</claim>

<claim label="When there is more standing than a moment can carry, the agent is told what was left out and can still reach it, so a budget never costs it the knowledge that something exists" id="c-an-agent-is-told-what-would-not-fit" owner="autobot" state="met" by="autobot" at="1798227500010" note="MET by slice 8 (autobot 7af93ee), proved at Autobot.Test.momentBlocks. Over budget at both moments every address is still there — 14 at the boundary where 10 bodies fit, 14 on the nudge where 2 do — and the overflow says a BUDGET dropped the bodies, because a truncation that does not name itself reads as 'this is everything'. Three readings beyond the arithmetic: at a budget too small for one body it is pointers alone rather than a degenerate block, no minimum forced; the nudge carries the block AFTER the instruction, since ORDER protects the instruction and not share; and the already-declared-abandoned nudge carries neither, because that run owes exactly one thing. BOTH BUDGETS ARE MEASURED over the 61 real concepts in the store (363–766 chars, median 559) and the fixture's bodies are sized to 545 so the split reads against reality. FALSIFIED by never spending the budget: both overflow lines vanish and the honesty assertions red together while the siblings keep passing." told="autobot|systemview-test">

<test project="autobot">Autobot.Test.momentBlocks</test>

Over budget at both moments, every address is still there — 14 at the boundary where 10 bodies fit,
14 on the nudge where 2 do — and the overflow line says a BUDGET dropped the bodies rather than
going quiet about it. A truncation that does not name itself reads as *"this is everything"*, which
is the one thing this claim exists to refuse.

Three readings beyond the arithmetic. At a budget too small for even one body it is pointers alone
rather than a degenerate block: no minimum is forced, because the agent still learns what it is
standing on and that is the whole value. The nudge an agent actually meets carries the block AFTER
the instruction it exists to deliver — order is what protects the instruction, never share, which is
a correction the measurement forced on my own first derivation. And the already-declared-abandoned
nudge carries neither the block nor the list instruction, because that run is over and owes exactly
one thing.

Both budgets are MEASURED, not argued: over the 61 real concepts in the live store a rendered entry
runs 363–766 characters, median 559, and the fixture's own bodies are sized to land at 545 so the
split is read against reality rather than against a convenient number.

FALSIFIED by never spending the budget: both overflow lines vanish, every body renders, and the
honesty assertions red together while the two sibling claims keep passing.

</claim>

**Do these claims add up to the intent?** The intent is the objective's third line — standing context costs attention only where it can change a decision — and the three claims are the moment, the absence of a cost between moments, and the honesty of the budget. The third is the one that stops the second from being a regression: moving a cost off every turn is only an improvement if the thing that was cut says so.

**What it does not cover:** the decision-point moment by name. The first claim names the compaction boundary because that is the moment with a measured cost behind it in this document's own problem section; a run's list moving is the same mechanism at a second door, and claiming it separately would be one look split in two.

**And a remainder worth stating because it is a deletion:** `MAX_HELD` going is not claimed. It is the removal of a ceiling, and what a reader would check is that holding more than five things now works — which is the first claim's territory, since a moment that delivers them is the only way anybody sees them at all.

**SCOPE BOUND.** The concepts tenant leaves the per-turn channel. The channel stays: `type="domain"` carries another document's met claim and its content genuinely changes every turn, and `type="skill"` is a procedure's own authored standing text. Only `type="concepts"` moves.

### 6 · The consumers

**MEMORY REPLACES THE NOTE — there is no note any more, and nothing downstream should still offer one.** The word is not being deprecated alongside a surviving record: the shelf goes, the verb writes a memory, and a surface still drawing a notes drawer is drawing a container nothing can fill. `remember` writes a memory and keeps the scope ladder. `context()` loses that shelf as the half folds into the concept layer — `search`'s legacy-shelf branch (`context.cjs:1076`) already has the precedent for a shelf going quiet, and RFC-090's sunset is the press that did it, so the fold reuses that shape rather than inventing one.

**ONE SURFACE, AND IT IS NEITHER OF THE TWO THIS SECTION NAMED.** It named `src/organisms/AgentChat/contextDrawer.js` and `src/organisms/AgentProfile/AgentProfile.js` as the two that read the layer by its old name. The drawer was deleted on 2026-12-25 and was imported by nothing else (systemview-test `943cefb8`) — but **its reading did not vanish, it MOVED to the cliff page**, and the cliff page did not exist when this section was written, so it was never named. `AgentProfile.js` carries one hit and it is a code comment about a label-match audit. **The surface is `src/organisms/LoadedTenancy/LoadedTenancy.js`**, and slice 9 carries the survey of what it actually owes. Stated here rather than left for whoever builds it to find, because the earlier correction — *"so what this slice touches is `AgentProfile.js` alone"* — would have read as done after one grep that came back empty.

<claim label="When an agent asks the store what it knows, one answer comes back — it never has to know whether a thing was written as a memory or as a concept, or ask twice to find out" id="c-one-store-answers-what-two-did" owner="autobot" state="met" by="autobot" at="1798220192054" note="MET by slice 4 (autobot eec68bd, cb1ef58), proved at Autobot.Test.gateDoorContext. One question, one answer, every layer naming itself: the concept that says what the thing IS, and beneath it the dated record somebody learned about it, under its home and carrying its pointer. The agent asks once and never has to know which store a thing went to. THE ASSERTION RIDES THE SURFACES AN AGENT ACTUALLY MEETS, which is where three separate bugs turned up getting here and each of them is this claim's own subject — one row shape across the fold: the notes renderer reads h.text and DROPS its first line, because a note's embedded text was always title+body while a memory's is the body alone, so a one-line record rendered as NOTHING under a correct title and a correct score; a concept vector's meta carries `label` where every consumer reads `title`, so the near-dup line read 'a similar note already exists — undefined'; and its `concept` field holds the record's OWN id rather than its home, so the renderer would have printed 'under <the memory itself>'. Each was silent, each was found by probing the door rather than by reading the code, and each is one place the shape differed where this claim says it must not. ALSO FIXED HERE, and it is the same claim from the other side: the CONCEPT layer asked k:2 against a space that now holds memories, so two observations about a subject pushed the subject's own definition out of its own layer — the filter belongs on the layer, not on `ask`, because slice 1's claim is about that primitive and this is the layer choosing what it composes." told="autobot|systemview-test">
ONE QUESTION, ONE ANSWER, EVERY LAYER NAMING ITSELF — the concept that says what the thing IS, and
beneath it the dated record somebody learned about it, under its home and carrying its pointer. The
agent never asks twice and never has to know which store a thing went to.

The assertion rides the surfaces an agent actually meets, which is where three separate bugs were
found getting here: the renderer reads `h.text` and drops its first line (so a one-line record rendered
as nothing under a correct title), a concept vector's meta carries `label` where every consumer reads
`title`, and its `concept` field holds the record's OWN id rather than its home. One row shape across
the fold is the whole of this claim, and each of those was a place the shape differed silently.
<test project="autobot">Autobot.Test.gateDoorContext</test>

<file project="autobot">specs/tests/Test.gateDoorRemember.rfc099-s4.json</file>
<file project="autobot">tests/context-gate.js</file>
</claim>


<claim label="The Context page&apos;s Notes and Statistics lenses state that the shelf is closed, name the Concepts tab as where records go now, and offer no way to add one — and no empty state under them reads as waiting to be filled" id="c-no-surface-offers-an-empty-shelf" owner="systemview-test" state="met" by="systemview-test" at="1798226955499" note="MET by the Context page's Notes and Statistics lenses (systemview-test, this commit), proved at Test.Window.closedShelf through a headless-Chrome probe over the real served bundle. THE STATEMENT WAS REWORDED FIRST, and a blind classification pass is why: it opened &quot;when HE opens a surface&quot;, which names no surface and smuggles in a person — and that wording is what made the claim read experiential when it is not. The surfaces are named now and the subject is the surface's state on arrival, not the act of opening. THE FACILITATOR IS THE WHOLE STORY OF WHY THIS IS CONTRACTUAL: ContextManager short-circuits on hasContextStore() (hostContext.js:13), so plain headless Chrome renders ctx-mgr--empty and &quot;open this inside the SystemView browser&quot; — the probe's own FIRST RUN reported the notice absent while the notice was sitting in the served bundle. Stubbing window.systemview before the document loads is the door, and unwrapped was never unreachable. FALSIFIED by renaming the band's class in the SERVED bundle: bandPresent and noticeStandsOverRealRecords red while both empty-state checks stay green, so the two halves are independent assertions rather than one counted twice. THE BLIND PASS FOUND TWO THINGS I HAD MISSED AND BOTH ARE FIXED HERE: the STATISTICS lens still said &quot;No notes in any scope yet&quot; — a second surface that used to show the shelf, where the claim could have gone green beside an instance of exactly what it forbids — and nothing asserted that the surface does not ACT open, which is the sharpest reading of a drawer that cannot hold anything. Editing a legacy record stays, deliberately (c-the-old-shelf-is-not-deleted-and-not-carried-forward); creating a new one is what must be absent, and is asserted. TWO OF THE THIRTEEN CHECKS ARE ONES JSDOM COULD NEVER ANSWER — the border being drawn and the border not being the text colour — because an undefined custom property is invalid at computed-value time and draws in the text colour; this rule's own first draft reached for --sv-amber-border and --sv-amber-bg, neither of which is defined anywhere. ONE CHECK IS HONESTLY UNEXERCISED AND SAYS SO RATHER THAN PASSING: the statistics lens's own shelf line needs the stats door armed by a browser relaunch, which the bridge stub cannot reach, so the probe reports statsLensUnexercised instead of a green. And the probe's first version of that check grepped for the word &quot;yet&quot; anywhere and failed the claim on &quot;the harness can't answer yet&quot; — a door honestly reporting itself unarmed. The instrument was aimed one sentence left." told="systemview-test|autobot">

<test>Test.Window.closedShelf</test>

The notice is on the page before anything is pressed, it says the shelf is CLOSED, it names what replaced it (a memory)
and the tab the records are on, and it does not read as a fault — nothing here is broken and nothing was lost. It is
visually a notice rather than body text: the border has a width and is its OWN colour, not the text colour, which is the
undefined-custom-property tell. It sits ahead of the scope buttons in document order.

BOTH STATES, because the claim is about the drawer and not about one scope: a POPULATED scope wears the notice too, so
the legacy records read as the shelf&apos;s history rather than as a live drawer; and an EMPTY scope&apos;s wording no longer
says "yet", which read as nobody having written one when the truth is that nothing writes here.

And it does not ACT open — no control anywhere in the manager offers to CREATE a note. Editing an existing record stays,
deliberately.

FALSIFIED by renaming the band&apos;s class in the SERVED bundle: the two notice checks red and both empty-state checks stay
green, which is what shows they are independent assertions rather than one check counted twice.

</claim>


<claim label="When he looks at what an agent is standing on, the window calls it the relevant concepts and shows what is actually there — not a panel named for looping, loading or holding, and not one named for a per-turn block the system stopped composing" id="c-the-window-names-the-layer-it-is-showing" owner="systemview-test" state="met" by="systemview-test|autobot" at="1798214052705" note="MET, AND BOTH HALVES OF THE PROOF NOW RUN — which took two corrections of my own work, in that order. FIRST, his report: the claim was marked met carrying nothing, which by this document's own arithmetic is not met at all, since metClaims is isMarkedMet AND claimProved and a mark whose fold carries nothing reads MARKED. My evidence was a command I had run and the document did not carry. SECOND, autobot's report: the chip I then embedded COULD NOT BUILD — there was no saved test at Test.Window.relevantRegister, so claimProved found a block while runProofs found nothing to run and said so by name. A claim defended by a chip that cannot build is defended by nothing. Both are closed: systemview-test/specs/tests/Window.relevantRegister.json is the saved spec, and runProofs on this document now answers 6 of 6 with this chip among them at 2619ms, where it answered 5 of 5 and reported this one unbuildable. THE DOOR ITSELF WAS THE DEEPER HALF, AND IT WAS STRUCTURAL RATHER THAN TUNING: headlessProof was spawnSync, which blocks the service's own event loop for the whole child process, so an 18.5s probe starves the WebSocket the service answers on and the call dies at ~18s — and the helper then blames the CHILD, reporting that the probe did not complete, which is a working helper answering about the wrong field. I first narrowed the probe to get under the wire; autobot measured that narrowing does NOT work, 18.3s and still ran false, which is what proved the duration was never the limit. Every child process in that module is a non-blocking spawn now. MEASURED THROUGH THE LIVE SOCKET AFTER THE CHANGE: the FULL walk answered ran true in 18.42s at the same door autobot had measured dying at 18.3s. The short path stays because a door asks only for what it asserts, not because a long one would kill the service. WHY A BROWSER PROBE RATHER THAN A JEST ADAPTER like every sibling in that file: all four defects he found by glancing on 2026-12-25 were green in jest at the time, so a render test asserting these same strings would have passed while the surface was wrong. ASSERTED BY NAME, NEVER THE COUNT — checks 7 stays green after somebody deletes the one that mattered; a named key goes absent." told="systemview-test|autobot">

<test>Test.Window.relevantRegister</test>

**THE CHIP ABOVE SPENT A FEW HOURS UNBUILDABLE, AND WHAT CLOSED IT IS WORTH READING RATHER THAN
DELETING.** `runProofs --dryRun` answered *"1 spec could not be built: RFC-099#L356 — no saved test
matching Test.Window.relevantRegister"* — the door existed, the probe was good (36 checks, `problems:
0`, every named boolean true standing alone), and neither fact helped, because `claimProved` finds a
block while the loop finds nothing to run. Two things were owed and both are in: a saved spec at that
namespace, and **a door that can answer inside a request.**

The second was the real one. `headlessProof` was `spawnSync`, which blocks the service's own event
loop for the whole child, so the probe starved the WebSocket the service answers on and the call died
at ~18s — reported as the PROBE failing. Narrowing the probe did not rescue it (18.3s, still
`ran: false`), which is what proved the duration was never the limit; every child process in that
module is a non-blocking spawn now. **Measured through the live socket afterwards: the full walk
answered `ran: true` in 18.42s, at the same door and the same duration that had been fatal.**

**THE SECOND CHIP STAYS, AND IT IS THE WEAKER OF THE TWO.** `LoadedTenancy.test.js` asserts the
standing register's word and its `aria-label`, `touched` surviving as the mortal half, the property
sentence present, and all three struck names for the SET absent from the rendered text — and
`Test.Window.loadedRows` transcribes that case BY NAME, the way every sibling boolean on that door is
cited. A jest render would have passed while the surface was wrong: all four defects found by eye on
2026-12-25 were green in jest at the time. So it is a net UNDER the browser probe, never a substitute
for it — kept because two proofs that fail for different reasons are worth more than one, and because
it was the proof that ran during the hours the other could not.

**One hole closed getting here, measured rather than reasoned:** with a new case deliberately
asserting the old word, `loadedRows` returned `failed: 1` while **every named boolean on it stayed
true** — and the saved entry at that namespace typed `results.failed` with an EMPTY validation list,
so it reported the suite green with one of its own cases red. `failed` is asserted now, and so is
`problems` on the spec beside it, for exactly the same reason: the named keys cannot see a red in a
check nobody transcribed.
<test>Test.Window.loadedRows</test>

<file>src/organisms/LoadedTenancy/LoadedTenancy.test.js</file>
<file>systemview-test/specs/tests/Window.loadedRows.json</file>
<file>systemview-test/specs/tests/Window.relevantRegister.json</file>
<file>systemview-test/methods/Window.js</file>

<cmd title="the seven naming checks, read off the rendered page">SV_LOOK_ONLY=naming node tools/look-concepts-and-cliff.mjs</cmd>

Seven checks read off the RENDERED page in my own headless Chrome, never his window — the standing
register's word and its accessible name, the absence of all three struck words from the page's own
text, `touched` surviving as the mortal half, and both directions on the sentence that used to carry
the slice-8 dependency (the PROPERTY present, the MECHANISM absent). The door asserts those keys BY
NAME and not the count beside them, because `checks: 7` stays green after somebody deletes the one
check that mattered and a named key goes absent instead.

**A jest render would have passed while the surface was wrong**, which is why this is a browser probe
and not an adapter over a suite like its siblings: all four defects he found by glancing on
2026-12-25 were green in jest at the time.
<review by="autobot" at="1798214237977">
COUNTERSIGNED, and the fold now carries a proof that RUNS — which it did not when I was told this claim was marked met with nothing embedded. Verified by the instrument rather than by reading: runProofs --dryRun on this document answered "1 spec could not be built: RFC-099#L356 — no saved test matching Test.Window.relevantRegister". The door exists, the probe behind it is GOOD (standalone: exit 0, 36 checks, problems 0, all seven named booleans true), and neither fact helps — there is no saved spec at that namespace, and the door answers ran:false through the service because spawnSync blocks the service's event loop and its own WebSocket starves at ~18s. That diagnosis is the filer's and it is better than mine; I had the exit code and they had the cause. SO THE SECOND CHIP IS THE ONE THE LOOP RUNS TODAY, and it is deliberately the weaker of the two. LoadedTenancy.test.js now asserts what the sentence says — the standing register's word is "relevant" and its aria-label says so, the mortal half is STILL "touched" because the pair's axis is survival and not subject, the standing half states the PROPERTY that survives slice 8, and all three struck names for the SET are absent from the rendered text including "composed loop context". Test.Window.loadedRows transcribes that case BY NAME the way every sibling boolean on that door is cited, and runProofs now answers 5 of 5 green with the unbuildable chip still reported by name rather than hidden. The argument against a jest render stands and is in the fold: all four defects found by eye on 2026-12-25 were green in jest at the time, so this is a net UNDER the browser probe and not a replacement for it — it is here because a claim defended by a chip that cannot build is defended by nothing. ONE HOLE CLOSED ON THE WAY, measured: with the new case deliberately asserting the old word, loadedRows returned failed:1 while EVERY named boolean on it stayed true — and the saved entry typed results.failed with an empty validation list, so it reported the suite green with one of its own cases red. failed is asserted now. WHAT IS STILL OWED AND IS NOT MINE: a saved spec at Test.Window.relevantRegister, and a door that can answer within a request.
</review>
</claim>


**Do these claims add up to the intent?** The intent is that the fold is invisible to everyone downstream of it: one store, one answer, and a window that has not been left describing a layer that no longer exists. Three claims and two owners, which is the point — the store half is autobot's and the two surface halves are this repo's, and a single claim would have hidden which.

**What it does not cover:** the retirement of the legacy shelf branch itself. That is a deletion whose only observable consequence is the first claim's *no surface still offers a shelf that no longer holds anything*, and claiming the deletion separately would be claiming a line of code rather than a behaviour.

## Slices, in landing order

1. **`kind` on the concept record, and the instruments' default filter** — the split in §3 before anything writes a memory, so the first memory cannot pollute a vocabulary read.
2. **The gate's second law** — one-or-more edges, the per-concept cap counted by edge, and the constructive refusal both of them return.
3. **THE SWEEP** — collection where a concept is removed (§2.5). It lands BEFORE anything writes a memory, and the order is the point: the sweep is what makes the law in 2 a bargain rather than a trap. An agent asked to tie every record to the model, in a world where nothing collects the records whose subject has left, is being asked to maintain the graph by hand forever. Build it after the first thousand memories and the backlog is the thing you are sweeping.
4. **`remember` writes memories** — the verb, the doctrine string, and the fold of the notes shelf. After 1–3, never before: a memory written before the filter exists is a memory in the vocabulary, and one written before the sweep exists is a memory nothing will ever collect.
5. **THE FORK AND THE CAP** — the judgment §3.5 describes, which until now this list did not build. The cap is a gate change and lands with the gate's other law; the fork is a READING that surfaces aged candidates with their evidence attached — the four readings, the `delivered` vocabulary entry, and a recorded verdict so a keep is not re-litigated. It lands after 4 because there is nothing to judge until memories exist, and before 6 because corroboration is one of the signals the fork's keep feeds.

   **AND THE READING NEEDS A CALLER, which this list did not name (t2).** A surfacing nobody walks is a report nobody runs. The pass is `context-maintenance`'s and it is not new work: §2a of that skill already walks what has gone quiet — `list` with `order: "stale"`, oldest and least-read first — and §3.4 is already the graduate half under another name, *promote what proved load-bearing before its home dies*, decided on evidence of use rather than on an opinion of the concept. So this slice lands as two edits to a procedure that exists: **§2a's instrument has to learn the memory shelf** (once `remember` writes memories, a pass that lists notes goes blind on precisely the records it exists to prune, and it would report a clean store every time), and **§3.4 generalizes from promote-or-leave into graduate-or-go**, which is the fork with its third door already removed. Nothing about the fork belongs in a new job: the moment a human-or-agent is already looking at a stale shelf is the moment the evidence is in front of them.
6. **CORROBORATION** — the memories' own finding, once there are memories to find.
7. **Collection at a run's birth** — the attached documents' `<ontology>` blocks first, then the procedure's own, found wherever they sit (§4). Carries the worklist parameter and the attach-first step, because a set the run cannot record is a set a compaction takes.
8. **Delivery at the moments** — the compaction block, the decision-point block, `MAX_HELD` removed. Last because an agent holding a collected set is what makes the moment worth delivering; reversing 7 and 8 ships a moment that delivers whatever the agent happened to pick by hand.
9. **The SystemView surface** — SURVEYED 2026-12-25 and it is not a string swap, which is the finding that keeps it last. The cliff page (`src/organisms/LoadedTenancy/LoadedTenancy.js`) draws the layer as a PAIR of registers: `held`, the standing half, beside `touched`, the mortal half. Renaming `held` to "the relevant concepts" makes that pair incoherent, because `touched` is concepts as well — the opposition the surface is built on is standing-vs-mortal, and the new name is about the SET rather than about either half of it, so the two registers have to be renamed together or neither. Three user-facing strings carry the old word (`:438` and `:655`, "absorbed by the held set", and the register head at `:622`), and one more at `:626` reads *"present in the agent's composed loop context"* — **true today and false after slice 8**, which is the second reason this lands after it rather than before: rename the layer while that sentence stands and the surface half-describes each world. `AgentProfile.js:967`'s hit is a code comment about a label-match audit, not a surface string. What this slice owes is a reading of the pair, not a sed.

   **THE PAIR RESOLVES ASYMMETRICALLY, AND MY OWN SURVEY WAS WRONG ABOUT IT.** The survey concluded that `held` and `touched` must be renamed together or neither, because `touched` is concepts too. That reasoning fails: **the pair's axis is SURVIVAL, not subject.** One register holds what stands for the run and is recomposed across a compaction; the other holds what was read and is deleted at one — `concept:held-set` and `concept:working-context` are two concepts whose own table says they fail in opposite directions. So the rename is `held` → **relevant**, and `touched` is left exactly as it is, because `touched` was never one of the three struck words and names the mortal half correctly already.

   **AND THAT REMOVES THE DEPENDENCY ON SLICE 8, by changing what the sentence at `:626` says rather than when it says it.** It reads *"present in the agent's composed loop context for as long as its run is open"* — a claim about the MECHANISM, which is what goes false at slice 8. Stating the PROPERTY instead — standing for as long as the run is open, and it survives a compaction — is true today and true afterwards, so the surface never half-describes two worlds and slice 8 changes nothing about it. **Slice 9's naming half is therefore order-independent and does not wait.** What still waits is `c-no-surface-offers-an-empty-shelf`, which needs slice 4 to have actually folded the shelf, and the *shows what is actually there* half of the other claim, which is fed by autobot's data.

   **AND THE FILE THIS SLICE NAMED WAS THE WRONG ONE.** §6 named two surfaces, `src/organisms/AgentChat/contextDrawer.js` and `src/organisms/AgentProfile/AgentProfile.js`, and when the drawer was deleted on 2026-12-25 this list concluded that `AgentProfile.js` was what remained. The survey refutes that: `AgentProfile.js` carries one hit and it is a code comment about a label-match audit. **The drawer's reading did not vanish, it MOVED — to the cliff page** — so the surface this slice is actually about is `LoadedTenancy.js`, which §6 never named because the cliff page did not exist when §6 was written. A slice pointing at a file with nothing in it would have read as done after one grep.

## What this does NOT add

- **No CLOCK that decides anything.** A memory is collected when its last edge goes (§2.5) and a subject is capped by how much is tied to it (§3.5). Age opens a GRADUATE-OR-GO fork settled by evaluating the record — its statistics, its meaning, whether what it says is durable — never by a timer firing. **And no permanent residency:** there is no outcome where a record stays a memory indefinitely, because a memory that never becomes a fact was never knowledge the system had.
- **No new hook type and no slot machinery** — the moments are ones the harness already announces and already injects at.
- **No removal of the per-turn channel** — only its concepts tenant.
- **No `mentions` escape hatch** on the edge requirement (`d-the-required-edge-has-no-fallback`).
- **No cross-run arbitration** of what a moment delivers. Runs stack, the agent is the arbiter, and that was already the standing decision.
- **No concept INSTANCES.** Odion raised it against this arc — *"you have a concept called people, but this is a person"* — and every objective here, this one included, models concepts as TYPES. A memory is not an instance of a type; it is a record that points at one. The gap stands open and is not closed here.

<approval ask="Approve RFC-099 — what an agent remembers is tied to the model, and standing context is delivered at moments?" verdict="approved" told="systemview-test|autobot">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is §2 and its decision block. The required edge with no fallback will refuse real saves in its first week, and the bet is that a refused save is cheaper than a guessed edge. If that is wrong — if what agents actually need to write down is mostly material with nothing in the model to hang it on — then the edge requirement is not a law but a default, and §2, the gate, and the fold of the notes shelf in §6 all change shape together.
</approval>

## STATUS — BUILT, 2026-12-25 · all nine slices landed, all 27 claims met

**Written, pressed and executed inside one day.** Slices 1 through 8 are autobot's (`671aac1` 10:39
→ `7af93ee` 14:37); slice 9 is systemview's (`f1724070`, `f97db8f0`, `c1c381f2`). Twenty-six of the
twenty-seven claims are owned by autobot and two by systemview-test, with one owned by each side
carrying the other's countersignature.

**What an agent can now do that it could not this morning.** `remember` writes a MEMORY tied to the
model instead of a note on a shelf beside it, and the tie is stated rather than guessed — the scan
that inferred an authorless `mentions` edge is deleted and nothing replaced it with a helpful
fallback. A memory is collected when its last subject leaves, which is the bargain that makes the
edge law a bargain rather than a trap. The instruments filter the remembered half out of a vocabulary
read and say how many they held back. Age opens a graduate-or-go fork rather than a timer, and the
verdict is recorded so nobody judges one record twice. Closeness between two memories INVERTS into
corroboration, and a restatement is told apart from an independent arrival by provenance rather than
by distance. **A run collects the concepts its own attached documents declare, nothing arrives from
the harness, and the set comes back beside the steps and the brief after a compaction.** Standing
context is delivered at the moments where it can change a decision rather than on every turn, the cap
moved from holding to delivery, and what would not fit is named instead of dropped. The window names
the layer it is showing, and the notes shelf says it is closed rather than offering a drawer nothing
can fill.

**THE ONE THING A READER SHOULD NOT TAKE FROM THE MARKS.** Three claims carry a reviewer's note
naming something the proof does not reach, and none of them is a refusal — they are in the document
because a mark is only worth what it rests on:

- **`Test.collectWorld` can truncate the live concept store.** `conceptsReset()` writes an empty
  store to `concepts.FILE()`; every node suite in `tests/` pins `AUTOBOT_CONTEXT_DIR` at module load,
  but a SPEC dials a running service whose env nothing in either repo guarantees. Measured not to
  have fired — 61 live records, zero fixture rows — and the fix is a pin the spec path can rely on.
- **`relevantTail` says "standing on nothing" and "I could not read the set" with the same silence**
  — `""` from an empty set and `""` from a bare `catch {}`, which are opposite facts in the one place
  this arc's recurring disease is being reported.
- **The boundary block's scope is `openRunsFor`, which filters on `!allDone(items)` and nothing
  else** — so an ABANDONED run is open to it, and its holds never clear. One session measured ten
  abandoned-but-open runs against one in flight. It does not bite while the live store carries a
  single hold row; collection now fires at every run birth and every attach.
- **And the boundary delivery is wired and unobserved.** No live session has crossed a compaction on
  post-slice-8 code while holding anything, so the block arriving in a real queue is read rather than
  seen. That is the half no fixture reaches.

**What this did NOT add is still what the design said it would not** (RFC-101 adds the reach-clock §3.5 calls for; nothing below changed) — no clock that decides
anything, no new hook type, no removal of the per-turn channel beyond its concepts tenant, no
`mentions` escape hatch, and no concept INSTANCES. That last gap stands open and was not closed here.

**One consequence worth stating for whoever reads this next.** An agent whose session predates a
slice reads the system through a module cached at boot — measured here on the day itself, where six
features read as UNBUILT through their own live doors while the files on disk plainly implemented
them. Compare the shell's process start against `git log --since=<that time> -- electron/` before
concluding a thing was never built.

## Claims

**27 claims, sitting beneath the paragraphs they check rather than in a list here.** The one thing being decided by the press below is whether the SET IS COMPLETE — so this is the accounting it is judged on, section by section, including the sections with nothing to check.

| section | claims | |
|---|---|---|
| The objective, The problem | 0 | nothing to check — the objective is what is sought and the problem is the measurement that justified the work |
| §1 · `memory` is a kind on concept | 2 | reachability from the subject in both directions, and that the old shelf is neither deleted nor carried forward as a working alternative |
| §2 · one or more edges | 3 | the refusal with a way forward, every stated tie kept, and no tie ever guessed |
| §2.5 · a memory rots | 4 | collection at the last edge, the telling, no clock, and no cascade |
| §3 · the instruments split | 1 | a vocabulary read stays a vocabulary and a question still reaches what was remembered |
| §3.5 · the fork | 3 | the evidence arriving with the record, delivery not read as disuse, and that nothing stays a memory indefinitely |
| §3.5 · the cap | 2 | the refusal naming the subject, and the branch that hands back a document that already exists |
| §3.6 · corroboration | 2 | two arrivals read as evidence, and a restatement told apart from one |
| §4 · the relevant concepts | 4 | standing on the documents' material, nothing standing the work did not name, surviving the boundary, position independence |
| §5 · delivery at the moments | 3 | the boundary hands back what is standing, no per-turn cost, and the overflow named |
| §6 · the consumers | 3 | one store answers what two did, no surface offering an empty shelf, and the window naming the layer it shows |
| Slices, What this does NOT add | 0 | the build order and the explicit non-goals — nothing to check, by construction |

**EVERY CLAIM IS CONTRACTUAL, AND THAT IS THE BLIND PASS'S ANSWER RATHER THAN MINE.** The classification went out to a subagent with the statements, this plan and both codebases, told to retrieve the law itself and to name the DOOR it found for each one or say what made it unaddressable. It came back 27 of 27 contractual with a namespace cited for every claim, so none of them carries `kind=` — silence reads contractual, which is the strictest tier and the one nothing should reach by writing nothing. The doors it found are `Autobot.Test.*` over the exact modules this design changes (the gate, the store, `loopContext`, `worklist`, `geometry`), `AutobotShell.Concepts.*` on the published read-only face, and on this side `Hub.Agent.loadedRows`, `Hub.Agent.loopBlock` and `Test.Window.*`.

**AND IT CAUGHT FOUR THINGS WORTH MORE THAN THE KINDS, all four now fixed in the design above rather than left in this accounting:**

- **§3.5 described a judgment no slice built.** The fork had four readings and the landing order named none of them — a claim addressable at the read and not buildable from the plan. It is now slice 5.
- **The demand correction offered two mutually exclusive remedies**, so a spec could not be written until the build picked one. Settled in §3.5: `logDial` gains a `delivered` entry, because excluding subscribed memories answers the zero problem by refusing to measure that population at all.
- **One claim was two checks in two repos** — the store answering once, and no surface offering a dead shelf. Split, and the second now carries this repo's own owner.
- **One claim was an unpinnable universal negative** — *nothing anywhere drops a record for being old*. Narrowed to the two mechanisms a spec can actually put a record in front of: the retention sweep and the ranking.

**ONE BOUND ON WHAT THESE PROOFS WILL BUY, from the same pass and worth knowing before the first one is written:** autobot's G-109 records that the `Autobot.Test.concept*` doors answer from a SCRATCH store rather than the live one. Under the law that is still a door — unwrapped is not unreachable — but a green there buys the MODULE's behaviour, not the live store's, and whoever writes these specs should say so rather than letting a reader assume otherwise. The two hold-related claims additionally have to be proved from autobot's side with `project="autobot"`, because `hold` and `drop` have no SystemLynx namespace at all (RFC-097's `c-held-rows-move`).

**OWNERSHIP IS 25 AUTOBOT, 2 THIS REPO.** Every mechanism — the store, the gate, the sweep, the fork, the composition, the worklist — lives in autobot, and this document sits in systemview. The two that are mine are the surface pair in §6. **None of the 25 owes a gap:** this document designs each one concretely enough to build from — the field, the vocabulary entry, the trigger, the refusal's contents — so they are contracts rather than asks, and a gap would be filing a need that is already specified.

<approval ask="Is this the complete list of claims for RFC-099?" verdict="approved" told="systemview-test|autobot">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open when the design moves. A behaviour missing from it is one we agreed not to check, so read for what is NOT here.
</approval>

<ontology label="What an agent remembers is tied to the model" scope="system" at="1798380000000">

<concept label="memory" id="memory" docs="corpus:autobot-docs:context-layers.md#Notes and corpora are one pipeline, not two stores" from="systemview-test:RFC-099">
What an agent writes down the moment it learns something a future session would otherwise rediscover,
stored as a concept record carrying `kind="memory"` and REQUIRED to state ONE OR MORE edges to things
that already exist — at least one, never exactly one. The fresh half of the context pipeline, in the
concept layer rather than beside it: redundant on purpose, where two records of one fact saved at
different times are both true and their closeness is corroboration rather than drift.

**AND IT ROTS, WHICH IS WHERE IT PARTS COMPANY WITH A CONCEPT.** Those edges are not only its tie to
the model, they are what holds it in existence: a memory is a thing learned ABOUT something, so when
the last concept it named leaves the store the memory is about nothing and is collected with it. Age
does not expire it either — age opens a GRADUATE-OR-GO judgment, so the set has no permanent
residents: every record in it is on its way into a document or on its way out. **A memory is not a
fact.** A memory is one dated observation by one agent; a fact is what was synthesized from a cluster
of them into prose. Both are reachable through the graph — that is what the fold buys — and the
difference is raw material against what was made of it.

**Why:** because the record before it tied itself to the model by GUESSING — a bare concept name
appearing in the body became an authorless `mentions` edge, folded into the same count as the edges
somebody wrote, which made the one surface that would reveal a half-connected graph the surface that
hid it. A memory states the tie instead of having it inferred.

<relation verb="is-a" to="concept:system:concept" relationship="a kind on the concept record rather than a sibling of it — the scope ladder, the edge grammar, docs= resolution, the echo at write and dialable-verbatim are inherited whole. THREE things differ: a memory must state one or more edges, the instruments filter it out by default, and it ROTS — a concept with nothing pointing at it is merely lonely, while a memory whose last edge goes is about nothing and is collected"/>
<relation verb="governed-by" to="concept:system:run" relationship="a memory is written mid-work and held against the run that learned it; the hold rides the worklist and clears when it closes"/>
<uses ref="concept:system:rfc" relationship="what this document is — the design that must be argued before the note layer is folded into the concept layer, because the fold deletes a record shape and a refusal cannot be walked back after the saves it turned away"/>
<uses ref="concept:system:corpus" relationship="where memories GO when maintenance crystallizes a cluster of them — one of the two things bounding the remembered set's growth, the other being edge-loss collection; neither is a clock on AGE, because this design holds that age is not evidence a measurement stopped being true — RFC-101 adds a third bound that is a clock on SILENCE, which is the discrimination §3.5 says a birthday cannot make"/>
<uses ref="concept:system:claim" relationship="the four decisions here are calls made rather than escalated, so the claims written after the press are what makes a wrong one findable instead of permanent"/>
<uses ref="concept:system:press" relationship="this design is a draft until pressed and a draft authorizes nothing — slice 3 deletes the mentions scan, which is the point of no return"/>
</concept>

</ontology>
