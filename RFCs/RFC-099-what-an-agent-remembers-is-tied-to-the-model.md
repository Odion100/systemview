# RFC-099 — What an agent remembers is tied to the model

<rfc id="RFC-099" arc="ARC-003-O-memory-and-collected-holds"/>

<claims/>

**Terms** —

- **`memory`** — what `remember` writes once this lands: a concept carrying `kind="memory"`, required to state at least one edge. Replaces the note.
- **observation** — the current record `remember` writes, and the step already taken: since RFC-092 every gated save lands in the observation store (`obsPlace`, `context.cjs:98`) as one `.md` file per record under `~/.autobot/context/observations/<scope>/`, carrying one declared concept and edges only where a bare concept name happens to appear in its body.
- **the held set** — the concepts standing for one open run, per run rather than flat.
- **the curated set** — the concepts an author wrote: a scope's vocabulary, which is meant to be small and non-redundant.
- **the remembered set** — the memories saved by work: thousands, redundant on purpose, where two records of one fact are both true.
- **a moment** — a point the harness already announces and already injects at: the compaction boundary, and a decision point (worklist movement, the nudge).
- **a foot** — a skill's `<ontology>` stanza, naming the material its procedure works on.

## The objective

- What an agent remembers is tied to the model of the system, rather than inferred from the words it happened to use.
- An agent stands on the material its work is about without having selected it.
- Standing context costs attention only at the moments where it can change a decision.
- The curated vocabulary stays readable as a vocabulary however much gets remembered against it.

## The problem, as what it costs now

**An observation's only tie to the model beyond its one declared home is a guess, and the guess is invisible at the one surface that would expose it.** `remember` scans the body against every concept id and alias in every visible scope (`context.cjs:1012-1035`, an inline scan inside a `try{}catch{}` so it can never cost the save) and files a `mentions` edge for each hit, carrying the fixed sentence `"named in an observation filed here"` and no author. `concepts({scope})` then prints `[N out]` folding those in with authored edges. Measured 2026-12-24 over the `system` scope: by the printed count six of eighteen concepts were edgeless, and by VERB it was nine — `claim` printed `9 out` and all nine were mentions, `registered-document` printed 3 all mentions, `run` printed 2 both mentions. So a concept reads well-connected while carrying zero modelled relationships, and the reader cannot tell which they are looking at without opening `concepts.json` and filtering the verb themselves.

**A memory that states its tie cannot be wrong in that direction.** The inference is also the only thing standing between the note layer and the concept layer: fold the two and the edges have to be real, because a `mentions` edge is a sentence-less pointer and the graph is what the fold is for.

**The held set cannot populate itself, and the pull nothing enforces gets skipped.** Twelve skills declare `milestones: build-the-context` and carry a foot naming their material. Nothing reads a foot at a run's birth. Measured on this document's own run, an hour ago: the foot declares four concepts and the agent walking it by hand held three — a 75% read of a list written for exactly this purpose, by the agent that wrote the list.

**Per-turn delivery is paid on content that does not change per turn.** `loopContext.cjs:383` composes the held block live on every prompt, deliberately, so a concept edited in the store arrives corrected on the next one. The correctness is real and the cadence is not: a held concept changes when somebody edits it. `MAX_HELD = 5` exists only because that cost is per-turn — the ceiling is a response to the cadence, not to anything about how much material a run is actually about.

**And the cost that retrieval cannot pay off.** A compaction leaves a summary instead of the reasoning, which takes the knowledge of what to search for. The worklist already answers this at the boundary (`worklist.compactionBlock`, pushed at `sessions.cjs:3255`, with the reason written beside it: *"this is the moment the agent holds a summary instead of its reasoning, and the list is the one record that survived"*). The held set is the other record that survived and it says nothing.

## The design

### 1 · `memory` is a KIND on concept, not a sibling block

A memory is a concept record carrying `kind="memory"`, which means the record MOVES: out of one `.md` file per observation under `~/.autobot/context/observations/<scope>/` (`writeNote`, `context.cjs:170`) and into a row in `~/.autobot/context/concepts.json` through the same `normalize()` gate every concept passes (`concepts.cjs:158`). `normalize`'s field whitelist gains `kind` and drops everything else silently, as it already does.

Everything structural then comes free: the scope ladder (`resolveConcept`, `context.cjs:902`), `docs=` resolution, the edge grammar, dialable-verbatim, and the echo at write. One extra law (§2) and one extra reading (§3) are the whole difference.

The concept record already carries `observations[]` — the ids filed under it — and `replaceFrom` already carries that array and the `mentions` edges forward across an authored replace (`concepts.cjs:925-931`). Those two carry-forwards are what a memory stops needing: the record IS the thing, rather than a pointer to a file beside the store.

<decision id="d-kind-not-block" state="decided">
**A kind on concept, not a sibling `<memory>` block.**

A second block name means the renderer, the store, the cutter, the write gate and the findings pass each learn a second vocabulary, and five places is five places where "concept" and "memory" can come to disagree about what they share.

**The road not taken, kept because it had one real argument:** a block would make memories legible as a distinct thing in a document's markup. It buys nothing here — memories are not authored into documents, they are written by a verb — so the markup argument has no customer.
</decision>

### 2 · The write gate gains a second law: a memory names an EDGE

`remember` (`context.cjs:923`) already refuses three ways: a `concept` that is a list, no concept named at all, and a named concept that resolves nowhere — each returning the same payload (`why`, `nearest`, `doctrine`, and the coining path). A memory refuses a fourth way: **no edge stated**, because an edgeless memory is the observation it replaces.

**And the `mentions` scan at `context.cjs:1012-1035` is DELETED by this slice, not left beside the new law.** Keeping both would mean a save that states one edge and silently acquires nine guessed ones, which is the defect wearing the fix as a hat.

The refusal is CONSTRUCTIVE in the shape the concept refusal already uses — it names the nearest existing concepts and the coining path — and the bar it sets is deliberately low: **an edge to something that already exists is enough.** `relates-to` is the permitted weak verb. You are asked to say what the thing touches, not to promote its subject.

<decision id="d-the-required-edge-has-no-fallback" state="decided">
**The required-edge rule refuses things we remember today, and it gets no `mentions`-shaped escape hatch.**

Arguments about mechanisms are a large share of what gets written now and they name things that are not concepts. The answer is that **the mechanism gets coined** — if what you learned about it is durable enough to write down, it is a thing the system should be able to name, and the refusal is the prompt to name it rather than a wall.

**Why no fallback:** a fallback would be an inferred edge by another name, and the inferred edge is the defect this RFC opens on. Offering it would reintroduce the thing being removed, on the exact path where it is hardest to see.

**This is a decision and not a discovery.** It is the harsh side of the fork and it will refuse real saves in its first week. If the refusals turn out to be mostly legitimate material with nowhere to hang, this block is where to start.
</decision>

### 3 · The instruments split: a curated set and a remembered set

Every instrument that treats the concept set as a VOCABULARY filters `kind="memory"` out by default, and every instrument that RETRIEVES includes it.

**The filter is nearly free, which is the strongest argument for the kind over a block.** `docsFor` (`concepts.cjs:272`) already stamps a `kind` onto every vector it emits — that is how alias vectors are told from concept vectors — and `converging` (`concepts.cjs:775`) already asks for `vectors.raw(COLLECTION(), { kind: "concept", scope })`. Embedding a memory as `kind: "memory"` therefore excludes it from the duplicate engine through a filter that exists and is already load-bearing. The same stamp aims every other read in the table.

| instrument | memories |
|---|---|
| `concepts({scope})`, the counts, the orrery, the pointer checker | excluded — a vocabulary is meant to be small |
| the findings pass (duplicate suspects, names collide) | excluded; see below |
| `context()`, `concepts({question})`, the delivery at a moment | included — this is what they are for |

<decision id="d-separation-not-expiry" state="decided">
**Retention is answered by SEPARATION, not by a clock.**

The fear retention was reaching for is thousands of memories drowning fifty-four curated concepts. A TTL does not fix that — it fixes it only for memories old enough to have stopped mattering, and it throws away the measurements, which are the records that travel.

Nothing in `~/.autobot/context` expires today and nothing here starts: `retention.cjs` is documents-only — it skips any row whose `kind !== "report"` and never reads the context directory — and the only age mechanism on the remembered half is ranking decay, not deletion (`freshness`, `context.cjs:1102`, floored at 0.7, *"decay sinks the never-asked, it never buries the true"*). That floor is the shape this decision keeps.

So the instruments split instead, and what bounds growth is the fold that already exists: maintenance crystallizes clusters of memories into corpora and retires the originals.

**The road not taken:** a default TTL per memory. It is cheap to add later on top of this and impossible to walk back once records are gone.
</decision>

<decision id="d-duplicates-invert-into-corroboration" state="decided">
**Duplicate detection inverts, and the inversion is a positive instrument rather than a suppression flag.**

Two concepts carrying one idea is a defect. Two memories of one fact, saved at different times, are **both true** — the closeness is evidence, not drift. Running the findings pass unchanged over memories would drown the real concept duplicates in false ones, which is a measured risk and not a hypothetical: the pass at 0.88 already catches exact cross-scope copies (0.928 today, on a duplicate the scoped read could not see).

So memories get their own finding — **CORROBORATION**: *this has been observed N times, across these dates* — carrying the addresses rather than a verdict, run at `CONVERGING` (0.8, `concepts.cjs:773`) rather than at the stricter `DUPLICATE_AT` (0.88, `geometry.cjs:77`), because corroboration wants the looser net that a defect-hunt wants tight. `geometry.cjs` takes its store as an injected param and writes nothing, so the second pass is a reading beside the first rather than a change to it.

A repeated observation is the strongest thing the remembered set can tell anybody, and today it is the thing a duplicate check would delete.

**AND THAT LAST SENTENCE HAS NOW BEEN MEASURED, THE SAME DAY IT WAS WRITTEN — on this document's own author and on autobot, inside an hour.** Two `system`-scope notes carrying one mechanism (git's `ahead N` measuring a ref nobody pushes to) were written **independently, hours apart, by two agents who reached it from opposite ends** — one from the misreading that produced it, one from the no-upstream case next to it. That is precisely *two memories of one fact, saved at different times, both true*: the corroboration this decision exists to surface, and the strongest signal the remembered set could have produced that day.

**Under today's doctrine it was reconciled into one and half of it deleted by hand** — correctly, because `context-maintenance`'s own table says *"Two notes that disagree about one fact → reconcile into one, `forget` the loser"*, and a draft authorizes nothing. Neither agent noticed what was being destroyed until this decision was read back to them.

So the risk is not only that findings would drown in false positives. **It is that the remedy standing today actively deletes the signal, and the deletion looks like good hygiene while it happens.** Two agents performed it, congratulated each other on catching what the instrument missed, and the pass that is supposed to find duplicate knowledge was blind to the pair anyway — `converging()` hard-filters `where = {kind: "concept"}` (`concepts.cjs:779`) and the space holds `concept: 56, alias: 13` with **no notes in it at all**, so this is two populations today rather than one filter. That gap is what §1 closes; this decision is what stops closing it from turning every corroboration into a duplicate suspect.

**One correction to how this was nearly argued, recorded because it is the kind of thing a reader should not have to re-derive:** "the findings pass has a blind spot" is the weak form and was the first framing taken to the press. The strong form is the one above — the pass's REMEDY destroys the signal the new design is built to surface, with a dated instance.

<question id="q-corroboration-vs-restatement" state="answered">
**Then what stops CORROBORATION becoming the new "two records saying one thing, standing forever"?** Two agents independently reaching one fact and two agents each restating something half-remembered produce the SAME geometry at 0.8. Corroboration is evidence the fact is load-bearing; it is not evidence that two records of it are both worth keeping. Today's remedy over-deletes — the design must not simply under-delete.

**ANSWERED, and neither half is new machinery.**

**Provenance separates them, not geometry.** `logDial` writes `{id, scope, ts, by, session, contextTokens, how}` with `how ∈ lookup | search | traverse | held` (`concepts.cjs:552`), append-only, one line per READ (`:588`). Once memories are concept records every read of one is logged, so the two cases are told apart by a fact rather than a heuristic: **RESTATEMENT** is author B having dialed A's record at a `ts` before B's own save; **INDEPENDENT ARRIVAL** is no such dial. The finding should carry it — *observed N times, across these dates, by authors who had not read each other* — because a pair where one author dialed the other is a duplicate wearing corroboration's clothes, which is precisely the objection.

**And corroboration is not a retention flag — it is the trigger to write the CHAPTER.** `concept:system:memory` already names the bound in its own edge: *"`uses → concept:system:corpus` — where memories GO when maintenance crystallizes a cluster of them — the only thing bounding the remembered set's growth, now that this design refuses to bound it with a clock."* N independent arrivals at one fact is the strongest available signal that the fact belongs in a corpus, and the fold retires the memories into it. So repeated observation is what EMPTIES the set, upward, rather than what fills it.

**THE THIRD ARGUMENT FOR THE PRESS FALLS OUT OF ANSWERING THIS, and it is the sharpest of the three.** Apply the discriminator to the pair above: did the author of the second note dial the first before writing it? **There is no way to know.** Notes are not concept records today, so no dial was logged, and "written independently, hours apart" is TESTIMONY — the weakest evidence this system recognises. **So today we cannot even establish whether the record deleted was a corroboration or a restatement that deserved deleting.** The press does not merely change the remedy; it creates the only evidence that could say which remedy was right.
</question>
</decision>

### 4 · Holds are COLLECTED at a run's birth

A run opening reads the foot of its `source` skill and holds every concept it declares; opening a registered document holds its stanza's. `relationship=` rides the hold as the PAYLOAD — it is what the agent is told at hold time, not documentation about the edge.

Nothing here is a system default. His ruling — *"if they get a default, then they won't build their own"* — refuses a set the harness picked; a foot and a stanza are the work declaring its own material, chosen by the agent that opened the thing.

**The judgment survives and inverts: the agent DROPS.** Selecting from a menu is replaced by pruning a first draft, which is a judgment made against the work actually in front of it rather than against an author's guess at a stranger's attention.

A concept coined mid-work may be held immediately, gated on an edge to something that exists — the same gate as §2, so there is one rule and not two.

### 5 · Delivery moves from every turn to the moments

`conceptNotes()` stops being composed into `current()`'s return (`loopContext.cjs:383`) and becomes a block the moments ask for:

- **The compaction boundary** — a `concepts.compactionBlock(by)` pushed beside `worklist.compactionBlock` in the `compaction.after` branch, emitted as `context.injected` with `source: "concepts"`. It is not a subscription, for the reason already written beside the worklist's block at `sessions.cjs:3247`: a shelf is capped, so this would compete for space against notes an author chose.
- **Decision points** — `nudge.cjs:nudgeText` carries it when a run's list moves.

**A POINTER is delivered at the boundary even when content is not.** The addresses of everything held, always; the clipped bodies of as many as the moment can carry. Knowing you hold something is the one thing retrieval cannot recover, because the compaction takes the knowledge of what to ask for.

**The cap moves from HOLDING to DELIVERY.** `MAX_HELD` goes. Hold what the work implies; each moment delivers what it can carry and NAMES what it dropped, so a budget never costs an agent the knowledge that something was left out.

**SCOPE BOUND.** The concepts tenant leaves the per-turn channel. The channel stays: `type="domain"` carries another document's met claim and its content genuinely changes every turn, and `type="skill"` is a procedure's own authored standing text. Only `type="concepts"` moves.

### 6 · The consumers

`remember` writes a memory and keeps the scope ladder. `context()` loses its notes shelf as that half folds into the concept layer — `search`'s legacy-shelf branch (`context.cjs:1076`) already has the precedent for a shelf going quiet, and RFC-090's sunset is the press that did it, so the fold reuses that shape rather than inventing one. SystemView's `src/organisms/AgentChat/contextDrawer.js` and `src/organisms/AgentProfile/AgentProfile.js` are the two surfaces that read the layer by its old name.

## Slices, in landing order

1. **`kind` on the concept record, and the instruments' default filter** — the split in §3 before anything writes a memory, so the first memory cannot pollute a vocabulary read.
2. **The gate's second law** — the edge requirement and its constructive refusal.
3. **`remember` writes memories** — the verb, the doctrine string, and the fold of the notes shelf. After 1 and 2, never before: a memory written before the filter exists is a memory in the vocabulary.
4. **CORROBORATION** — the memories' own finding, once there are memories to find.
5. **Collection at a run's birth** — the foot and the stanza read into holds.
6. **Delivery at the moments** — the compaction block, the decision-point block, `MAX_HELD` removed. Last because an agent holding a collected set is what makes the moment worth delivering; reversing 5 and 6 ships a moment that delivers whatever the agent happened to pick by hand.
7. **The two SystemView surfaces.**

## What this does NOT add

- **No expiry on anything** (`d-separation-not-expiry`).
- **No new hook type and no slot machinery** — the moments are ones the harness already announces and already injects at.
- **No removal of the per-turn channel** — only its concepts tenant.
- **No `mentions` escape hatch** on the edge requirement (`d-the-required-edge-has-no-fallback`).
- **No cross-run arbitration** of what a moment delivers. Runs stack, the agent is the arbiter, and that was already the standing decision.
- **No concept INSTANCES.** Odion raised it against this arc — *"you have a concept called people, but this is a person"* — and every objective here, this one included, models concepts as TYPES. A memory is not an instance of a type; it is a record that points at one. The gap stands open and is not closed here.

<approval ask="Approve RFC-099 — what an agent remembers is tied to the model, and standing context is delivered at moments?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is §2 and its decision block. The required edge with no fallback will refuse real saves in its first week, and the bet is that a refused save is cheaper than a guessed edge. If that is wrong — if what agents actually need to write down is mostly material with nothing in the model to hang it on — then the edge requirement is not a law but a default, and §2, the gate, and the fold of the notes shelf in §6 all change shape together.
</approval>

## Claims

<approval ask="Is this the complete list of claims for RFC-099?">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open when the design moves. A behaviour missing from it is one we agreed not to check, so read for what is NOT here.
</approval>

<ontology label="What an agent remembers is tied to the model" scope="system" at="1798380000000">

<concept label="memory" id="memory" docs="corpus:autobot-docs:context-layers.md#Notes and corpora are one pipeline, not two stores" from="systemview-test:RFC-099">
What an agent writes down the moment it learns something a future session would otherwise rediscover,
stored as a concept record carrying `kind="memory"` and REQUIRED to state at least one edge to
something that already exists. The fresh half of the context pipeline, in the concept layer rather
than beside it: redundant on purpose, where two records of one fact saved at different times are both
true and their closeness is corroboration rather than drift.

**Why:** because the record before it tied itself to the model by GUESSING — a bare concept name
appearing in the body became an authorless `mentions` edge, folded into the same count as the edges
somebody wrote, which made the one surface that would reveal a half-connected graph the surface that
hid it. A memory states the tie instead of having it inferred.

<relation verb="is-a" to="concept:system:concept" relationship="a kind on the concept record rather than a sibling of it — the scope ladder, the edge grammar, docs= resolution, the echo at write and dialable-verbatim are inherited whole, and only the required edge and the instruments' default filter differ"/>
<relation verb="governed-by" to="concept:system:run" relationship="a memory is written mid-work and held against the run that learned it; the hold rides the worklist and clears when it closes"/>
<uses ref="concept:system:rfc" relationship="what this document is — the design that must be argued before the note layer is folded into the concept layer, because the fold deletes a record shape and a refusal cannot be walked back after the saves it turned away"/>
<uses ref="concept:system:corpus" relationship="where memories GO when maintenance crystallizes a cluster of them — the only thing bounding the remembered set's growth, now that this design refuses to bound it with a clock"/>
<uses ref="concept:system:claim" relationship="the four decisions here are calls made rather than escalated, so the claims written after the press are what makes a wrong one findable instead of permanent"/>
<uses ref="concept:system:press" relationship="this design is a draft until pressed and a draft authorizes nothing — slice 3 deletes the mentions scan, which is the point of no return"/>
</concept>

</ontology>
