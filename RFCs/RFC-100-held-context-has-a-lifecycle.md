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

The hold row gains `deliveredAt: [{at, p, moment}]` — appended by every delivery, never rewritten. `at` is the clock, `p` is window position at delivery (what the gauge reads), `moment` names which door delivered (`collection`, `boundary`, `worklist`, `nudge`, `reabsorb`, `dial`) — and `dial` is his ruling made mechanism: an agent dialing a concept it already holds has just had the content in front of it, so the dial writes the ledger like any delivery and the hold's bar resets. The usage log already records the dial; the ledger entry is the same event landing on the hold row. Re-collection of the same concept by the same run APPENDS — `heldAt` keeps the first acquaintance; attaching a document twice is two meetings with one concept, and the age of the first is part of the story. `concepts({held:true})` prints the ledger per hold the way memory rows print their doors.

<claim id="c-every-delivery-is-on-the-record" kind="contractual" owner="autobot">When an agent asks what its run is standing on, each hold answers with its meetings — when it was delivered, through which door, and how far into the window — not only its birthday</claim>
<claim id="c-a-second-meeting-never-erases-the-first" kind="contractual" owner="autobot">When a run collects the same concept again, the hold's history grows by one entry and the first acquaintance keeps its date</claim>

**Do these claims add up to the intent?** §1's intent is that whether-and-when content was in front of the agent becomes readable state. The first claim buys the read; the second buys the record's honesty under re-collection, which is the one write path that could quietly rewrite history. Not claimed: the row's exact field shape (below the level a spec speaks at) and the save()/all() both-lists build note (the owner's own test, named in slice 1).

### §2 · Collection is a delivery moment — the first entry is written at attach

Attaching a document (or opening a skill with a foot) already collects; it now also DELIVERS, asymmetrically — **inject what the conversation has not seen**:

| what was collected | payload at collection |
|---|---|
| a **referenced** concept (`uses` foot) — body never in the conversation | its clipped block |
| a **declared** concept — the agent just read the defining document | name + the author's sentence |
| a **referenced** chunk — a `uses` leaf whose ref is a corpus address, prose from elsewhere | its clip |
| a chunk **of the attached document itself** — the agent just read it | heading only |

A foot references PASSAGES beside definitions — his landing, reopening the room 2026-12-26: *point at the actual doctrine, not only the definition* — because the rule broken at 3am is prose, and a `docs=` pointer is only dialed by an agent that already knows it needs to. A chunk-hold rides the same ledger, gauge and clocks as a concept-hold; its graduated payload is the heading (light), the clip (mid), the passage entire (re-absorption). The curation bar is the stanza's own — the few whose absence causes the mistake — and `relationship=` stays mandatory on a chunk ref, because the sentence is what lets the next agent prune a pinned passage.

The injected block is an INSTRUCTION, not a list — it opens by telling the agent what to do with what it now stands on (review, explore), exact wording the builder's. Every payload row carries the same chrome: the address (re-dialable), the via and the author's `relationship=` sentence, and its gauge. Collection delivery writes the ledger's first entry, so staleness is computable from the run's first minute. The moment obeys the same delivery budget as every other; overflow is named, never silent.

<claim id="c-a-pinned-passage-comes-back" kind="contractual" owner="autobot">When a document's foot references a passage, attaching the document holds it — and the agent is re-met with it as attention decays: the heading as a light touch, the clip mid, the passage entire at re-absorption</claim>
<claim id="c-attaching-stands-you-on-the-work-now" kind="contractual" owner="autobot">Upon attaching a document or opening a skill with a foot, the agent is handed what it now stands on in the same turn — a referenced concept as its clipped block, a declared one as its name and the author's sentence — and the hold's ledger starts then, not at the next boundary</claim>
<claim id="c-overflow-is-named" kind="contractual" owner="autobot">When a collection brings more than the moment's budget carries, the agent is told by name what was left out — never a silent truncation</claim>

**Do these claims add up to the intent?** The intent is closing the dead zone between attach and the first boundary — the hottest stretch of the run. The first claim is that closure plus the asymmetry (seen content never re-sent whole); the second keeps the budget honest at this new moment. Not claimed: the injected instruction's exact wording, which the design leaves to the builder on purpose.

### §3 · The gauge — normalized per hold, one knob

Attention-cost density rises toward the cliff: `c(p) = e^(λp)`. A hold's staleness is its spent fraction of its OWN possible life:

```
S = (e^(λ·p_now) − e^(λ·p_d)) / (e^λ − e^(λ·p_d))        p_d = position at last delivery
```

0 to 1 per hold, relative to its own absorption point — so nearing the cliff never inflates every hold together, and an injection storm before a boundary is structurally impossible (the boundary re-delivers anyway). At λ→0 it degrades to the plain relative delta. A boundary crossing reads as S wrapped to 1.

**λ has one home:** `~/.autobot/context/staleness.json` — `{lambda, reabsorbBar}`. The Loaded Context surface draws the curve and carries the dial (the lane's localStorage interim adopts this file through a hub door when this lands); the scheduler reads the same file. One equation, exported once per side, pinned by the same test values (λ=3: p_d .2→.9 ≈ .71, p_d .7→.9 ≈ .56).

**Weight — authored per reference, and it is the ROT SPEED, never the shape.** Two knobs, two homes, two moments: `weight=` on a stanza reference (default 1) is a decision about the WORK, made where the plan is made — how fast this row's context rots — and λ is a tuning of the SYSTEM, operated from the Loaded Context page while it runs — how cost distributes across the window, one shape for every row. The math keeps them separate: `S_row = min(1, w·S)` — weight multiplies the reading, never the exponent. A heavy hold reads more rotten at every position — bigger payloads sooner on the small clock, the re-absorb bar sooner on the big one — while the curve's profile stays the dial's. Weight never touches the sort or the budget: those are the no-burst guarantee, and a weight that jumps the queue is how storms return. The whole stanza still arrives once at collection; each member then lives on its own weighted timeline.

<claim id="c-weight-ripens-never-reorders" kind="contractual" owner="autobot">When a planning author weights a reference, the heavier hold ripens sooner — bigger payloads earlier, the full re-read before lighter peers — while the delivery order and the budget never move</claim>
<claim id="c-every-row-draws-its-own-curve" kind="behavioural" owner="systemview-test" reviewers="autobot">When the user opens Loaded Context, each row draws its own curve from its own last delivery — a heavier row visibly steeper — and no band draws a generic one</claim>
<claim id="c-one-equation-two-surfaces" kind="contractual" owner="autobot">The gauge lives once per side and both sides answer the pinned values — at λ three, absorbed at twenty percent and read at ninety reads about point seven one; absorbed at seventy reads about point five six — so the curve the user sees and the grading the scheduler does cannot disagree</claim>
<claim id="c-the-knob-turns-the-system" kind="behavioural" owner="systemview-test" reviewers="autobot">When the user moves the λ dial on the Loaded Context page, the new value lands in the one home file, the drawn curve follows it, and the scheduler's next grading reads the same number — no second copy anywhere</claim>

**Do these claims add up to the intent?** The intent is one knob with one meaning. The first pins the equation on both sides of the repo line; the second is the user's experience of turning it — write, draw, grade, all one number. Not claimed separately: λ's default value, which exists to be turned.

### §4 · The scheduler — an unbribable sort, and the zeroth row

At every delivery moment, the budget spends itself in order of **least recently delivered** — the ranking under any rising cost curve, so the order cannot storm and needs no constant. λ shapes the GAUGE: what a row displays, what the budget consults for *how much* to send (a hold near S=0 earns nothing; mid earns name+sentence; high earns the clip), never the order.

**An empty held set is maximal staleness — the same mechanism, a different payload.** No second watcher: a sourced run with zero holds reads S=1 from birth, the existing moments fire as they already do, and the payload is GUIDANCE — you are standing on nothing; attach the documents the work is about, declare `relevant`, build the context — naming WHICH empty it is off the collection layer's own readings (declares-nothing, points-elsewhere, stanza-refused, declared-not-registered; G-139).

<claim id="c-the-cliff-never-bursts" kind="contractual" owner="autobot">While the window nears a compaction, the agent never gets a burst of re-injection — the budget stays the budget and the least recently delivered still go first, however high the gauges read in the window's last stretch</claim>
<claim id="c-standing-on-nothing-is-said" kind="contractual" owner="autobot">When a sourced run holds nothing, the agent is told it is standing on nothing at the moments that already fire — with which empty it is and what to do about it — and collecting real holds is what ends the telling</claim>

**Do these claims add up to the intent?** The intent is graduated delivery with no storm and no second watcher. The first is his lifecycle said from the agent's side — a little more as attention decays, never a panic at the cliff, because the boundary re-delivers anyway. The no-burst guarantee rests on the sort and the budget, deliberately not on a low gauge: in a window's last stretch every hold's S reads high by construction — a hold absorbed at 97% has spent most of its three-percent life (measured at λ three, read at .99: absorbed .97 reads .66) — and what the per-hold normalization buys there is the SPREAD that keeps the ordering honest, not a floor. The second claim is the zeroth row: the empty set riding the same mechanism as the stalest possible hold.

### §5 · Two clocks — light touches, then re-absorption

- **The small clock** — S since the LAST delivery — drives §4's graduated touches.
- **The big clock** — S computed from the INITIAL `heldAt`, **never reset by light touches** — drives FULL RE-ABSORPTION: past `reabsorbBar`, the moment stops topping up and delivers the instance whole (§6) — for a skill, the pointer that says re-read the skill; for a document stanza, the stanza entire. A drip of light touches must not forever defer the full re-read while the paraphrase of the whole rots underneath; only re-absorption writes the big clock.

<claim id="c-drips-never-replace-the-whole" kind="contractual" owner="autobot">While light touches keep a hold's small clock fresh, the big clock still runs from first acquaintance — past the bar the agent gets the thing whole, a skill as its re-read pointer, a document as its stanza entire — and only that full delivery resets it</claim>

**Do these claims add up to the intent?** One claim because it is one lie seen at once: a drip that forever defers the full re-read while the paraphrase rots. The claim carries both clocks, the bar, and the reset in a single check — deliver light touches, watch the big clock keep running, cross the bar, get the whole.

### §6 · The instance — stanzas mint nodes, and nodes resolve

Registering a stanza mints an **instance record** in the concept store, keyed the way `home=` is already keyed — **resolved project + path**: `{kind: "instance", key: "<project>:<path>", of: <self-concept address>, scope, home, at, docId?, uses: [{ref, relationship}]}` — the document as a node, typed by the self-concept its foot opens with, its references as its edges, the registry id riding as the `docId` attribute where one exists. The indexer replaces a source's instance the same way it replaces its concepts; the document leaving retires it. The path key is what lets a skill mint one — fifteen `SKILL.md` feet carry stanzas and none carry a registry id — and what keeps the instance address from forking a document number the registry guarantees is singular (G-59).

- **Addressable:** `instance:<project>:<path>` resolves through the same resolver; a dial returns the instance with its edges and its type. A registry id resolves too, through `docId` — a secondary lookup, never the key.
- **Traversable:** `concepts({ref})` on a definition lists its instances; traversal walks instance→concept→instance. "Who references what this gap references" becomes a walk.
- **The injection unit:** §2 and §5 deliver ABOUT instances — concepts arrive with the document that brought them, because concepts never travel alone here (`via=` was always this, unnamed).
- **Not precluded:** an instance of `person` with relationship edges is the same record shape; this RFC mints document instances only.

<claim id="c-a-stanza-is-a-node-you-can-dial" kind="contractual" owner="autobot">Upon a document with a foot registering, dialing its instance address answers with the document as a node — typed by its self-concept, carrying its references as edges — and a skill's foot answers the same way despite having no registry row</claim>
<claim id="c-references-become-walkable" kind="contractual" owner="autobot">When a definition is dialed, the documents that reference it are listed as its instances, and the walk continues through them — who else references what this gap references is answerable without opening a file</claim>
<claim id="c-a-renumber-orphans-nothing" kind="contractual" owner="autobot">When a document's registry id changes or is contested, its instance address stands — the path is the key and the id only an attribute — so nothing pointing at the instance breaks</claim>

**Do these claims add up to the intent?** The intent is that what a stanza registers is reachable and traversable as a node. Dial, walk, and survive-a-renumber are the three separate looks: existence with type and edges, the graph answering the homeless question autobot measured, and the adopted key doing the one job the document id could not. Not claimed: the record's internal shape, and the `person` future — explicitly not minted here.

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
- **An AUTHORED edge is what persists one.** A chunk's identity already exists — it IS its position in its document, and the corpus address says so. What the address cannot do is carry edges, so `uses: [{ref, relationship}]` on a chunk accepts writes — chunk→concept, chunk→chunk — and the first write is what creates the stored record AT that identity. Two writing moments: context maintenance (the pass that today writes a note ABOUT a passage writes an edge ON it instead), and AUTHORING — a stanza's `uses` leaf carrying a corpus address is an authored edge document→chunk, which is §2's chunk-hold being born.
- **The type has a floor.** Where a concept's `docs=` claims the passage, the chunk is an instance OF that concept — a passage about claims is claim's own doctrine. Where nothing claims it, its type is `doctrine` — the generic, coined as the how-we-work corpus's self-concept.
- **Citizenship bounds**, his own and load-bearing: excluded from pairwise findings and from the orrery, resolvable only by address or by walking from something, the vector stays the docs index's existing one — nothing re-embeds.
- **Direction:** stored once, read both ways — every dial prints OUT and IN, so `used-by` is the free reverse read, and reciprocal authoring stays refused as a second copy of one fact.
- **What this opens, named because it is the point:** with memories on concepts (RFC-099) and edges on chunks, the NOTES SHELF has no remaining job of its own — a note dissolves into the edge or the memory that carries its sentence. The retirement itself is a maintenance pass, not this RFC's slice; this RFC builds the place notes dissolve INTO.

<claim id="c-a-search-hit-can-be-walked-from" kind="contractual" owner="autobot">When a chunk is dialed, the answer says where it sits — the next passage, the previous one, its heading, and the concept it documents — with nothing having been stored for it</claim>
<claim id="c-an-edge-written-on-a-passage-keeps" kind="contractual" owner="autobot">When an agent writes an edge on a chunk, the next reader who dials that chunk meets the edge and its sentence — and chunks nobody wrote on still store nothing</claim>
<claim id="c-chunks-never-crowd-the-charts" kind="contractual" owner="autobot">A reader of the concept charts and the findings pass never meets a chunk in them — a chunk instance answers only by address, or by walking from something that names it</claim>

**Do these claims add up to the intent?** The intent is that a search hit stops being a dead end, authored edges get a durable place, and none of it pollutes the concept layer. Walk-from-derived, write-and-keep, never-crowd are the three looks, and the second one carries the storage rule (persist only where authorship happened) from both sides. Not claimed: note retirement — the not-add list holds it out on purpose.

## Slices — landing order

1. **The ledger** (§1) — rows gain `deliveredAt[]`, every existing delivery site appends, `held:true` prints it. Reads nothing yet; pure recording, safe first. Build note from the machinery's owner: `save()` rebuilds hold rows from a hand-named carry list and `all()` builds a fixed row shape, so `deliveredAt[]` must be named in BOTH or it is written and silently dropped — a field of theirs died exactly this way and only its own test caught it.
2. **Collection delivers** (§2) — attach/skill-open injects asymmetrically and writes the ledger. Needs slice 1's rows.
3. **Gauge + scheduler** (§3, §4) — the shared equation, λ's home file, moments rank and grade payloads; the empty-set zeroth row replaces nothing (no detector exists to remove). Needs 1–2 for data.
4. **Two clocks** (§5) — `reabsorbBar` in the same file; the re-absorption payload. Needs 3.
5. **Instances** (§6) — minting at stanza registration, address form, resolver and traversal. Independent of 2–4; last of the machinery because it is the largest new surface and nothing above depends on it.
6. **Chunk instances** (§7) — resolver-synthesized on read; a stored record only where an authored edge lands; maintenance gains the edge write. Needs 5 (the record shape and resolver are §6's).
7. **The window adopts** — the Loaded Context dial writes `staleness.json` through a hub door (a MERGING write: λ is the dial's, `reabsorbBar` the scheduler's); each row draws ITS OWN curve from its own last delivery, weight-steepened, and the band-level generic curve retires — his correction after watching it: the curve only read true where a table held one row, because S was per hold all along. Needs 3.

## What this does NOT add

- No threshold that triggers injection — the sort and the budget are the whole scheduler; the only bar is `reabsorbBar`, and it selects a payload, not a moment.
- No coining lifecycle — coined-as-debt / absorbed-by-documents is parked in the planning room, deliberately.
- No per-concept UI dialing — `weight=` is AUTHORED in the foot (§3); the window's one dial stays λ, and no surface grows a knob per concept.
- No memories or `docs=` chapters in any payload — subscriptions and dials own those.
- No second watcher, no reminder machinery, no new moment beyond collection itself.
- No note retirement — §7 builds what notes dissolve into; the dissolving is maintenance's pass, after this exists.

<approval ask="Approve RFC-100 — held context gets a delivery ledger, a staleness gauge with one knob, collection-time injection, two-clock re-absorption, and resolvable instances?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is §6. If instances do not belong in the concept store — if the registry row plus `home=` joins should be grown into the traversal surface instead of minting a second record kind — the address form, the resolver work and the injection unit all change shape, and §§1–5 survive unchanged without it.
</approval>

## Claims

**The walk behind the press, section by section.** §1 carries two claims (the read, and honesty under re-collection); §2 two (the dead zone closed with the asymmetry, the budget's overflow named); §3 two (one equation pinned on both sides, the knob's single meaning — the one claim systemview owns); §4 two (no burst at the cliff, the empty set told); §5 one (the drip never replaces the whole — one lie seen at once); §6 three (dial the node, walk the references, survive a renumber); §7 three (walk from a search hit, an authored edge keeps, chunks never crowd the charts). The Terms, objective, problem and slices sections state and order; they decide nothing checkable of their own. Fifteen total, each one look.

**What no single group buys, said here where the whole set is judged:** nothing claims the system's overall token economy — that the ramp plus re-absorption costs less attention than today's boundary-only delivery. That is the design's bet, measurable only in use, and a claim on it would be unmarkable for months; the planning room carries the measured costs it rests on.

**And one honesty bound on every proof here: met is not delivered.** The machinery rides four processes with four ages — a suite is fresh per run, a saved spec rides the hub, the MCP doors ride the shell, npm serves the registry — so a claim can be honestly met the day its commit lands and not be live at any given door until that door's host restarts. Proofs in these folds say met-at-commit; none of them testify that a running process has it.

<approval ask="Is this the complete list of claims for RFC-100?" verdict="approved">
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
