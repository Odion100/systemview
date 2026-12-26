# RFC-100 — held context has a lifecycle: delivered at collection, tracked per hold, re-absorbed by the clock

<rfc id="RFC-100"/>

<claims/>

**Terms**

- **`hold`** — one concept standing for one run: `{id, scope, run, by, heldAt}` today (autobot `electron/agents/concepts.cjs:1203`)
- **`delivery`** — a hold's content reaching the agent at a moment (RFC-095's supersession: the compaction boundary, worklist movement, the nudge)
- **`p`** — window position: context consumed as a fraction of the window, 0 to 1; already instrumented (the usage hooks fire on it)
- **`S`** — the staleness gauge, 0 to 1 per hold, defined in §3
- **`λ`** — the gauge's one constant: how much harder distance weighs near the cliff; adjustable, one home
- **`the instance`** — a document's ontology stanza read as a node: the document AS an instance of its self-concept (a skill's foot is that skill, a gap's foot is that gap)

## The objective

- An agent that takes up work is standing on that work's concepts from the first minute, not from the next boundary.
- Whether a held concept's content has been in front of the agent — and how long ago — is readable state, not a feeling.
- Re-delivery spends itself where attention has decayed most, and approaching a compaction never produces a burst of it.
- A run standing on nothing is told so, with what to do about it, through the same mechanism — not by a second watcher.
- What a stanza registers is reachable as a node: the document-as-instance, traversable like a definition.

## The problem — what it costs now

**A hold records its birth and nothing after.** The row is `{id, scope, run, by, heldAt}` — no delivery has ever been written down, so "has this agent actually seen what it is standing on, and when" is unanswerable from disk. Staleness judgments are made by vibe or not at all. The memory record solved this for itself with a five-door usage ledger (`lookup, search, traverse, held, delivered`, concepts.cjs:887) precisely because a zero that cannot distinguish *unused* from *delivered-by-design* lies; holds have the same blindness today and no ledger.

**The dead zone between attach and the first moment is the hottest stretch of the run.** Doctrine says attach the work's documents at the front; delivery happens at the NEXT boundary, worklist write, or nudge. An agent attaches an RFC and builds from it immediately — exactly when the rule it does not know it is holding gets broken. Measured cost of the paraphrase this invites: finished work sat unfinished on a summary's wrong word (2026-11-08), and RFC-095's own measurement — four concepts held across 35 minutes changed what the agent did **twice**; everything else the per-turn channel delivered was rent. The two incidents bound the design from both sides: delivery must land where it changes action, and standing cost must stay near zero.

**Runs stand on nothing, invisibly, in bulk.** Twelve of this agent's thirteen open runs tonight carry stale or empty holds; today's own assignment runs ran bare until an unrelated skill happened to instruct an attach. The half-designed remedy was a purpose-built detector (watch worklists for missing collections, inject reminders, scale by skill-call staleness) — a second watcher with its own rules, deleted in planning when the staleness mechanism was seen to cover it as a degenerate case.

**The graph has definitions and no things.** `concepts()` resolves and traverses what things ARE; the stanza that registers a skill or a gap mints no node for the skill or the gap itself. "Which documents stand on this concept" is answerable only through `home=` joins, and "walk from this gap to what it references to who else references that" is not answerable at all. The model's intended future — people, with relationships, asked about by traversal — has nothing to stand on.

## The design

Everything below is autobot's machinery (`electron/agents/concepts.cjs`, the delivery sites that replaced loop-context, `worklist` attach) plus one shared constant. The planning record with the argued decisions is `reports/2026-12-25-held-context-staleness-planning.md`.

### §1 · The ledger — `deliveredAt[]` beside `heldAt`

The hold row gains `deliveredAt: [{at, p, moment}]` — appended by every delivery, never rewritten. `at` is the clock, `p` is window position at delivery (what the gauge reads), `moment` names which door delivered (`collection`, `boundary`, `worklist`, `nudge`, `reabsorb`). Re-collection of the same concept by the same run APPENDS — `heldAt` keeps the first acquaintance; attaching a document twice is two meetings with one concept, and the age of the first is part of the story. `concepts({held:true})` prints the ledger per hold the way memory rows print their doors.

### §2 · Collection is a delivery moment — the first entry is written at attach

Attaching a document (or opening a skill with a foot) already collects; it now also DELIVERS, asymmetrically — **inject what the conversation has not seen**:

| what was collected | payload at collection |
|---|---|
| a **referenced** concept (`uses` foot) — body never in the conversation | its clipped block |
| a **declared** concept — the agent just read the defining document | name + the author's sentence |

The injected block is an INSTRUCTION, not a list — it opens by telling the agent what to do with what it now stands on (review, explore), exact wording the builder's. Every payload row carries the same chrome: the address (re-dialable), the via and the author's `relationship=` sentence, and its gauge. Collection delivery writes the ledger's first entry, so staleness is computable from the run's first minute. The moment obeys the same delivery budget as every other; overflow is named, never silent.

### §3 · The gauge — normalized per hold, one knob

Attention-cost density rises toward the cliff: `c(p) = e^(λp)`. A hold's staleness is its spent fraction of its OWN possible life:

```
S = (e^(λ·p_now) − e^(λ·p_d)) / (e^λ − e^(λ·p_d))        p_d = position at last delivery
```

0 to 1 per hold, relative to its own absorption point — so nearing the cliff never inflates every hold together, and an injection storm before a boundary is structurally impossible (the boundary re-delivers anyway). At λ→0 it degrades to the plain relative delta. A boundary crossing reads as S wrapped to 1.

**λ has one home:** `~/.autobot/context/staleness.json` — `{lambda, reabsorbBar}`. The Loaded Context surface draws the curve and carries the dial (the lane's localStorage interim adopts this file through a hub door when this lands); the scheduler reads the same file. One equation, exported once per side, pinned by the same test values (λ=3: p_d .2→.9 ≈ .71, p_d .7→.9 ≈ .56).

### §4 · The scheduler — an unbribable sort, and the zeroth row

At every delivery moment, the budget spends itself in order of **least recently delivered** — the ranking under any rising cost curve, so the order cannot storm and needs no constant. λ shapes the GAUGE: what a row displays, what the budget consults for *how much* to send (a hold near S=0 earns nothing; mid earns name+sentence; high earns the clip), never the order.

**An empty held set is maximal staleness — the same mechanism, a different payload.** No second watcher: a sourced run with zero holds reads S=1 from birth, the existing moments fire as they already do, and the payload is GUIDANCE — you are standing on nothing; attach the documents the work is about, declare `relevant`, build the context — naming WHICH empty it is off the collection layer's own readings (declares-nothing, points-elsewhere, stanza-refused, declared-not-registered; G-139).

### §5 · Two clocks — light touches, then re-absorption

- **The small clock** — S since the LAST delivery — drives §4's graduated touches.
- **The big clock** — S computed from the INITIAL `heldAt`, **never reset by light touches** — drives FULL RE-ABSORPTION: past `reabsorbBar`, the moment stops topping up and delivers the instance whole (§6) — for a skill, the pointer that says re-read the skill; for a document stanza, the stanza entire. A drip of light touches must not forever defer the full re-read while the paraphrase of the whole rots underneath; only re-absorption writes the big clock.

### §6 · The instance — stanzas mint nodes, and nodes resolve

Registering a stanza mints an **instance record** in the concept store, keyed the way `home=` is already keyed — **resolved project + path**: `{kind: "instance", key: "<project>:<path>", of: <self-concept address>, scope, home, at, docId?, uses: [{ref, relationship}]}` — the document as a node, typed by the self-concept its foot opens with, its references as its edges, the registry id riding as the `docId` attribute where one exists. The indexer replaces a source's instance the same way it replaces its concepts; the document leaving retires it. The path key is what lets a skill mint one — fifteen `SKILL.md` feet carry stanzas and none carry a registry id — and what keeps the instance address from forking a document number the registry guarantees is singular (G-59).

- **Addressable:** `instance:<project>:<path>` resolves through the same resolver; a dial returns the instance with its edges and its type. A registry id resolves too, through `docId` — a secondary lookup, never the key.
- **Traversable:** `concepts({ref})` on a definition lists its instances; traversal walks instance→concept→instance. "Who references what this gap references" becomes a walk.
- **The injection unit:** §2 and §5 deliver ABOUT instances — concepts arrive with the document that brought them, because concepts never travel alone here (`via=` was always this, unnamed).
- **Not precluded:** an instance of `person` with relationship edges is the same record shape; this RFC mints document instances only.


**THE KEY IS THE PART TO CHANGE, AND IT IS NOT THE RECORD — autobot, 2026-12-26.** The approval block asks whether instances belong in the store at all. They do, and the reason is measurable in the store rather than arguable: a document's DECLARED concepts are already durable through the `home=` join, but what a document POINTS AT is not. `collectFor` re-reads the file on every collection (`declarationOf(n.abs)`, `concepts.cjs:1694`) and persists the result only as per-run hold rows keyed `{id, scope, run, by}` — which clear when the run closes. So *"walk from this gap to what it references"* has no durable record behind it anywhere, and neither the registry row nor a `home=` join can grow one. §6 is storing a fact with no existing home. Build it.

**What has to change is `id: <document id>` and the `instance:<scope>:<document-id>` address.** Three measurements, all from the machinery this slice lands in:

- **The largest population of stanzas has no document id at all.** Fifteen `SKILL.md` files carry an `<ontology>` foot; **zero** carry a registration leaf, so zero have an id. `homeOf` already has two branches for exactly this — `concepts.cjs:1449` synthesises `"<name>/SKILL.md"` for a skill because there is no row to look up, while `:1490` takes `row.path` for a registered document. **Both branches converge on a PATH**, and one of them does so because it has no alternative.
- **A document id is a CONTESTED global namespace with an open gap against it.** G-59, in this very repo: `~/.autobot/documents.json` is one namespace keyed by id, eleven ids are contested across five repos right now, and `upsert` refuses a second live claimant precisely because *"the number is what everything attaches to, so it cannot be allowed to split."* A per-scope instance address forks it in both directions at once — two documents sharing an id under different scopes mint two addresses for what the registry insists is one identity, and two stanzas that both declare `scope="system"` while sharing an id collapse to one address for two different things.
- **A stanza's scope is not the document's project**, so the scope cannot disambiguate the id either: `concept-building/SKILL.md` declares `scope="agent:systemview-test"` while living nowhere near that agent's repo.

**So key the instance the way `home=` is already keyed — the resolved project plus path** (57 of 95 live concept records carry a path-shaped `home` today) — and let the document id ride as an ATTRIBUTE on the instance rather than as its address. Everything §6 promises survives intact: `of:` still types it, `uses:` still carries its edges, traversal still walks instance→concept→instance. What changes is that a skill can have one, and that the address can no longer fork a number the registry guarantees is singular.

**ADOPTED — the author, same night.** §6 above now specifies the path key with `docId` as the riding attribute; the three measurements stand as its justification. This thread is resolved, pre-press.

### §7 · The chunk is an instance too — nameless, and authored edges are why it exists

Search returns chunks, and a chunk is a dead end: an address (`corpus:<name>:<source>#<heading>`), a vector in the docs index, and nothing to walk. §7 gives it §6's record shape one rung down — **nameless**: no label, no aliases, never compared.

- **Nothing mints at index time.** The resolver SYNTHESIZES a chunk instance on read: its key is the corpus address, its type is the `docs=` join reversed (the chunk is an instance OF the concept whose `docs=` names it), and its positional edges — next passage, previous passage, parent heading, same source — are derived from the chunk list at answer time. Derived means never stored and never drifting; 600 chunks do not get 600 records.
- **An AUTHORED edge is what persists one.** A chunk's identity already exists — it IS its position in its document, and the corpus address says so. What the address cannot do is carry edges, so `uses: [{ref, relationship}]` on a chunk accepts writes — chunk→concept, chunk→chunk — and the first write is what creates the stored record AT that identity. Context maintenance is the writing moment — the pass that today writes a note ABOUT a passage writes an edge ON it instead.
- **Citizenship bounds**, his own and load-bearing: excluded from pairwise findings and from the orrery, resolvable only by address or by walking from something, the vector stays the docs index's existing one — nothing re-embeds.
- **Direction:** stored once, read both ways — every dial prints OUT and IN, so `used-by` is the free reverse read, and reciprocal authoring stays refused as a second copy of one fact.
- **What this opens, named because it is the point:** with memories on concepts (RFC-099) and edges on chunks, the NOTES SHELF has no remaining job of its own — a note dissolves into the edge or the memory that carries its sentence. The retirement itself is a maintenance pass, not this RFC's slice; this RFC builds the place notes dissolve INTO.

## Slices — landing order

1. **The ledger** (§1) — rows gain `deliveredAt[]`, every existing delivery site appends, `held:true` prints it. Reads nothing yet; pure recording, safe first. Build note from the machinery's owner: `save()` rebuilds hold rows from a hand-named carry list and `all()` builds a fixed row shape, so `deliveredAt[]` must be named in BOTH or it is written and silently dropped — a field of theirs died exactly this way and only its own test caught it.
2. **Collection delivers** (§2) — attach/skill-open injects asymmetrically and writes the ledger. Needs slice 1's rows.
3. **Gauge + scheduler** (§3, §4) — the shared equation, λ's home file, moments rank and grade payloads; the empty-set zeroth row replaces nothing (no detector exists to remove). Needs 1–2 for data.
4. **Two clocks** (§5) — `reabsorbBar` in the same file; the re-absorption payload. Needs 3.
5. **Instances** (§6) — minting at stanza registration, address form, resolver and traversal. Independent of 2–4; last of the machinery because it is the largest new surface and nothing above depends on it.
6. **Chunk instances** (§7) — resolver-synthesized on read; a stored record only where an authored edge lands; maintenance gains the edge write. Needs 5 (the record shape and resolver are §6's).
7. **The window adopts** — the Loaded Context dial writes `staleness.json` through a hub door; per-hold S rendered on the rows the lane built. Needs 3.

## What this does NOT add

- No threshold that triggers injection — the sort and the budget are the whole scheduler; the only bar is `reabsorbBar`, and it selects a payload, not a moment.
- No coining lifecycle — coined-as-debt / absorbed-by-documents is parked in the planning room, deliberately.
- No per-concept weights or dialing — named future by him, out of scope.
- No memories or `docs=` chapters in any payload — subscriptions and dials own those.
- No second watcher, no reminder machinery, no new moment beyond collection itself.
- No note retirement — §7 builds what notes dissolve into; the dissolving is maintenance's pass, after this exists.

<approval ask="Approve RFC-100 — held context gets a delivery ledger, a staleness gauge with one knob, collection-time injection, two-clock re-absorption, and resolvable instances?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is §6. If instances do not belong in the concept store — if the registry row plus `home=` joins should be grown into the traversal surface instead of minting a second record kind — the address form, the resolver work and the injection unit all change shape, and §§1–5 survive unchanged without it.
</approval>

## Claims

<approval ask="Is this the complete list of claims for RFC-100?">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>

<ontology label="RFC-100 — held context has a lifecycle" scope="project:systemview-test" at="1798250000000">

<uses ref="concept:system:rfc" relationship="what this document is — the design that turns the planning room's seven decisions into buildable slices"/>
<uses ref="concept:agent:systemview-test:cliff-table" relationship="the ground this design derives from — the gauge, the ledger and the two clocks are this table's compaction row given arithmetic, so whoever executes a slice must be standing on the table itself, not a paraphrase of it"/>
<uses ref="concept:agent:systemview-test:held-set" relationship="the subject — this design gives the held set its ledger, its gauge, and its lifecycle"/>
<uses ref="concept:agent:systemview-test:working-context" relationship="the decay this design measures: attention-staleness is this layer's mortality happening to held content, now read off the window position"/>
<uses ref="concept:system:memory" relationship="the precedent for the ledger — the five-door usage record that stops a zero from lying is what deliveredAt[] is for holds"/>
<uses ref="concept:system:run" relationship="holds ride runs; the empty-set zeroth row is a RUN standing on nothing, told so through its own lifecycle moments"/>
<uses ref="concept:system:stanza" relationship="the stanza stops being only a declaration: registering one mints the document's own instance node, which is §6 entire"/>

</ontology>
