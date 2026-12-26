<report id="held-context-staleness" as="planning" retain="permanent"/>
<members who="systemview-test"/>

# The held-context lifecycle — inject at collection, track every delivery, derive stale

<glance>
- **agent** — systemview-test
- **run** — skill:planning, opened 2026-12-25 late evening
- **agenda** — a system for when held context is considered STALE, and for injecting concepts at the moment they are collected — his opening, same evening G-139 landed references-collection
- **outcome** — TWO, declared: the machinery half (hold ledger, injection at collection, the staleness scheduler) converges here and hands to an RFC against autobot's `concepts.cjs`/loop-context; the WINDOW half (the Loaded Context surface) is plan-and-execute directly — the tasks block below tracks it, subagents carry the table work
</glance>

<decisions/>

## The opening position — his intent, restated

Held context is collected automatically now, so the lifecycle has a missing first beat: the
concepts a run collects should be **injected at the moment of collection** — the agent meets what
it now stands on, as a "these are the relevant concepts" block — rather than only at later
moments. And that injection must be **tracked on the hold**, the way the other records track their
use: a memory has a five-door ledger, a note has read counts, a hold should carry its deliveries.
From there he wants a **worked-out system for staleness** — derived from the cliff table rather
than intuited — and the math kept simple enough to reason about.

## What exists today — the ground, measured not recalled

**The cliff table** is concept-building §4's two-column table — the one artifact this whole
conversation stands on:

| | HELD — standing | LOADED — working context |
|---|---|---|
| meets you | at MOMENTS — the compaction boundary, decision points | once, when you read it |
| between moments | searchable, and that is enough | gone from attention, re-dialable by address |
| costs | a slot in what each moment DELIVERS | nothing after the read |
| depth | a clipped block; the full body one dial away | the whole span |
| a compaction | **SURVIVES** — recomposed from run state | **DELETED** — a paraphrase remains |
| ends | with the run, or when you drop it | as the conversation moves past it |

**Dial and re-dial** (his question, answered in chat the same turn): a *dial* is a full address —
`concept:system:claim`, `corpus:how-we-work:claims.md#What a claim is` — handed to the retrieval
layer, which returns the content it names VERBATIM; a dead address answers POINTER FAULT rather
than empty, so a stale pointer cannot pass as "nothing found". A *re-dial* is doing it again after
the loaded copy died — the conversation moved past it, or a compaction deleted it. The pointer is
what survives; the content is re-buyable for one dial. That is the whole reason the LOADED column
is allowed to be mortal.

**What a hold row records today** — read off autobot `electron/agents/concepts.cjs:1203`, not
recalled: `{id, scope, run, by, heldAt}`. So **collection IS tracked** (`heldAt`, per hold, per
run — `concepts({held:true})` already prints how long each has stood). **Delivery is NOT**: nothing
records whether a hold was ever actually delivered to a moment, or when, or how often.

**The precedent he is pointing at** ("just like the other ones"): a MEMORY tracks its five doors —
`lookup, search, traverse, held, delivered` (concepts.cjs:887) — precisely so a subscribed record's
zero search-count is not read as no-demand. A hold has the `heldAt` half and nothing else.

**And the injection he is describing half-exists since tonight.** G-139's fix makes the ATTACH
REPLY name what was collected — the referenced concepts, each carrying the author's `relationship=`
sentence. But that is a tool RESULT the attaching agent reads once; it is not an injection, it is
not delivered as a block, and it is recorded nowhere. His sentence — *"inject the concepts saying:
these are the relevant concepts"* — is the step past it.


<tasks label="The window half — the Loaded Context surface (LoadedTenancy)">
<group label="Names and structure">
<task at="1798247654936">The tab says **Loaded Context** — wherever the surface is named</task>
<task at="1798247654936">The standing register reads **relevant context** (today: "relevant — the standing half")</task>
<task at="1798247654936">Skills pulled OUT of the touched register into their own **loaded skills** group, placed beside relevant context</task>
<task at="1798247654936">The touched register reads **context** (today: "touched — the mortal half")</task>
</group>
<group label="The curve">
<task at="1798247654936">The staleness curve DRAWN into the existing lanes/ruler timeline — the cost rises toward the cliff the chart already marks (`cliffPct`)</task>
<task at="1798247654936">The curve's one knob (λ) controllable FROM the Loaded Context surface — his dial; the equation lives in one place both halves read</task>
</group>
<group label="Reopened round — 2026-12-26">
<task at="1798294000000">The variations rail on Loaded Context — rows-first in, clocks-first rebuilding, switcher persisted, tenancy default</task>
<task at="1798294000000">Trim the base page's top — shows, never explains; the bottom legend keeps the prose</task>
<task at="1798294000000">The CONCEPT TABLE splits by citizen — definitions, memories, and chunked instances (doctrine/skills/RFCs with heading labels + aliases) are three different kinds and one flat table flattens the distinction the model earned</task>
<task at="1798294000000" became="~/.claude/skills/context-maintenance SKILL §3">context-maintenance gains the tie-to-the-run step — notes' relations aim at the run's own held concepts and attached documents first, so recall walks the work's edges back</task>
</group>
</tasks>

## Landed — the first beat of the lifecycle

<decision label="Inject at collection, asymmetrically — and the ledger opens there" id="d-inject-at-collection" state="decided" chose="inject at the moment of collection, weighted by what the conversation has not seen" over="delivery only at later moments, or every concept arriving at full weight" by="odion" at="1798245860696">

**The fork:** held concepts are delivered at moments — the compaction boundary, worklist movement, the nudge — which leaves a dead zone between ATTACHING a document and the first such moment. That stretch is the hottest of the run: the doctrine says attach at the front, and the agent starts building from the document immediately, which is exactly when a rule it does not know it is holding gets violated. The alternatives were to keep delivery at the existing moments only, or to inject everything collected at full weight.

**What was chosen, and the asymmetry that makes it affordable — inject what the conversation has NOT seen:**

- A **referenced** concept (a `uses` foot): its body was never in the conversation — the document carried only the address and the author's sentence. It arrives as its **clipped block**. These are the common case since G-139 made references collect.
- A **declared** concept: the agent just read the document that defines it; the body was in attention seconds ago. It arrives as **name and sentence** — injecting the body again is paying twice.

**The block is an instruction, not a list.** It opens by telling the agent what to do with what it now stands on — review these, explore these — rather than merely enumerating; the exact wording is the builder's call at build time.

**Collection becomes a MOMENT in the cliff table's own sense** — the same delivery budget as every other moment, overflow named, never silent. A fifth row in an existing list, not a new category of machinery.

**And the ledger opens at collection:** every injection writes the hold's first `deliveredAt` entry, which is what makes staleness computable from the first minute of a run instead of waiting for a boundary to write a row. **Re-collection APPENDS to the ledger, never resets it** — attaching the same document twice is two acquaintances with one concept, and the age of the first is part of the story.

**The tracking half had no counter-argument:** the hold row already carries `heldAt`; `deliveredAt[]` is the same shape the memory record proved out with its five doors. Without it, staleness is a feeling.

</decision>

<decision label="Staleness is the area under an exponential cost curve — one knob, his dial" id="d-staleness-curve" state="decided" chose="window-percentage delta, weighted non-linearly so distance costs more near the cliff — exponential; ranked, never thresholded; the knob lives on the Loaded Context surface" over="linear token/percentage delta, or hand-tuned thresholds" by="odion" at="1798247654936">

**The fork:** how stale a held concept's last delivery is. Linear delta treats 20 window-points the same at 40% and at 85%; his call is that it must NOT — the same distance matters more as the window approaches compaction, because the boundary is where the paraphrase replaces the reasoning.

**The shape that falls out, and it has exactly one constant — NORMALIZED PER HOLD, his catch.**
Attention-cost density rises exponentially with window position: `c(p) = e^(λp)`. A raw area
between delivery and now would inflate every hold together as the window nears the cliff — a burst
of injections right before a boundary that re-delivers everything anyway. So the gauge is each
hold's spent fraction of ITS OWN possible life, relative to where it was absorbed:

```
S = ∫c from p_delivered to p_now  ÷  ∫c from p_delivered to 1
  = (e^(λ·p_now) − e^(λ·p_d)) / (e^λ − e^(λ·p_d))      — 0 to 1, per hold
```

Absorbed at 20%, read at 90%: S ≈ 0.71 (λ=3) — stale. Absorbed at 70%, read at 90%: S ≈ 0.56 —
moderate, no scream. Near the cliff nothing jumps to 1 by position alone, so walking toward
compaction never triggers an injection storm — the delta is RELATIVE, starting point to ending
point, which is the requirement in his words.

**And the SORT never needed the curve at all** — at any moment, least-recently-delivered is the
ranking under any rising cost density; order cannot storm either. What λ shapes is the GAUGE: the
0-to-1 a row displays, a loud line reads, and the budget uses to decide how much to spend — never
the order. The dial steers urgency; the sort stays unbribable. At λ→0 the gauge degrades to the
plain relative delta `(p_now − p_d)/(1 − p_d)`.

**Where the knob lives:** the Loaded Context surface — the curve drawn into the timeline the chart already has (the ruler with its cliff mark), and the dial beside it, so the equation is seen and steered in the same place. One equation, one home; the delivery scheduler reads the same λ.

**A boundary crossing** reads as the delta wrapping to full — the strongest possible staleness — which is consistent with what the boundary already does (recompose and re-deliver the held set).

</decision>

<decision label="The unit of injection is the INSTANCE — the ontology block as the document's own node — on a two-clock cycle" id="d-inject-the-instance" state="decided" chose="inject the ontology (the document-as-instance) as the anchor unit: light touches between, full re-absorption when the delta from INITIAL absorption crosses the bar" over="injecting loose concepts on one clock" by="odion" at="1798248418005">

**The reframe that settles the payload question.** The ontology block at a document's foot is not
a bag of concept references — it is an INSTANCE of a concept: a skill's foot is that skill as a
node (an instance of `concept:system:skill`), a gap's foot is that gap as a node, and the stanza's
opening self-concept line has been saying exactly this all along without the model treating it as
one. The concepts inside need no definitions attached — the ontology resolves its definitions from
what its block references. Concepts never arrive alone in this system; they come WITH documents —
the collection already works that way (holds ride ATTACHED documents; `via=` already names which
document brought each concept). So injecting loose concepts was always a torn-off corner of the
real unit.

**The two-clock cycle, which is the lifecycle stated properly:**

- **The small clock** — delta since the LAST delivery — drives the light touches between:
  names, the author's sentence, the clipped block, graduated by the per-hold gauge already landed.
- **The big clock** — delta since the INITIAL absorption, never reset by light touches — drives
  FULL RE-ABSORPTION: past the bar, the system stops topping up and says re-absorb the whole
  thing — the skill itself, the stanza whole. A light touch cannot cure a very large delta from
  the initial read; only the document can.

Same gauge shape on both clocks; the bar on the big one is the second stop on the same λ dial.

**What this does NOT change:** the asymmetry at collection, the per-hold normalized gauge, the
unbribable sort — they all survive; the instance is what they deliver ABOUT.

</decision>

## The unresolved half he flagged — instances must be RESOLVABLE

Registering a stanza should register an INSTANCE — a node in the graph typed by its self-concept,
its `uses` references as its edges — and navigation must be able to traverse instances, not only
definitions. Today `concepts()` walks definitions; the registry rows exist but are not nodes.
The test case he named for where this goes: PEOPLE — "who is this person, who knows whom" is
answered by walking instances through their relationships, the exact move the model cannot make
yet. This is the biggest new piece the RFC owes; explicitly NOT designed in this room.

## The gap this closes on the ground — runs that stand on nothing

<decision label="An empty held set IS maximal staleness — one mechanism, a different payload" id="d-empty-is-maximally-stale" state="decided" chose="no separate detector: a run with zero holds reads as stale-from-birth on the same gauge, and the same delivery moments fire — the payload is GUIDANCE (attach what you are working on, build your context) instead of content" over="purpose-built detection of worklist-without-skill with its own reminder machinery" by="odion" at="1798249280672">

**His simplification, and it deletes a mechanism this room had half-designed.** The earlier sketch
was a detector: notice a worklist being used with no collection behind it, inject a reminder,
scale it by skill-call staleness. His better move: the staleness machinery already covers it as
the DEGENERATE CASE — no concepts means no context, which is the gauge pegged at maximum from
birth. The worklist's own lifecycle moments fire as they already do; nothing new watches anything.

**What changes is only the payload.** A stale HOLD re-delivers content — the clips, the instance.
An EMPTY set has nothing to re-deliver, so the injection is INSTRUCTION: you are running an
assignment and standing on nothing — attach the documents the work is about, declare `relevant`,
build the context — pointing at the concept-building procedure rather than carrying content. The
payload table gains a zeroth row; the mechanism gains nothing, which is the point.

**G-139's empty-says-why slots straight in:** the injection can say WHICH empty this is — nothing
attached, references unresolved, a refused scope — because the collection layer already
discriminates them.

</decision>

**The assignment hole specifically:** most unheld work runs under `assignment:` — and the
assignment procedure has no step that attaches the documents the work is about, which is the whole
collection mechanism ("the documents are what you are actually working on"). The step belongs in
the assignment skill — attach what you are working on, or declare your concepts (`relevant`) when
no document carries them yet — and most other skills owe the same beat.

**How-we-work as concepts:** the practice itself should be conceptualized — different parts of
how-we-work matter to different document kinds (running an RFC stands on the RFC concepts AND the
code-writing practice), and a skill's foot should be able to stand on them. **Marked future by
him:** dialing weights on concepts to shape delivery — noted, not designed here.

## The two staleness axes — offered, not landed

Thinking back at his "some system of when something is considered stale": **stale is two different
facts wearing one word**, and the cliff table's two columns are exactly the two.

**Attention-stale** — *when did this last enter the conversation.* A held concept delivered 40,000
tokens ago is one the agent is now paraphrasing from memory, confidently — the LOADED column's
decay happening to a HELD concept's content. Cure: re-delivery at the next moment. Derivable only
if deliveries are tracked, which is his point: `deliveredAt[]` on the hold row makes
attention-staleness a subtraction instead of a feeling. The signals that exist to subtract from:
turns or tokens since last delivery, and compactions since last delivery (a boundary crossing is
the hardest reset — the summary keeps the topic and drops the constraint).

**Truth-stale** — *has the body changed under the hold.* The hold took an address, never the words
(`concepts.cjs:1203` says exactly this, on purpose) — so when the source document's stanza is
re-indexed, the hold silently points at NEW content, which is usually correct and occasionally the
rug moving. The corpora already solve this for chunks: a retrieved chunk prints **"⚠ the file has
CHANGED since this was indexed."** The same flag belongs on a delivered held block whose concept
was re-indexed since `heldAt`.

**His measure, offered mid-read: the window itself.** Staleness read as *when you absorbed the
context* against *the context-percentage delta since* — how many points of the window have moved
under you since the delivery. The window is a fixed size, so this unit is less arbitrary than raw
tokens, and the harness already instruments it: the usage hooks fire on percentage thresholds
today. A boundary crossing is the delta wrapping to a full reset. Folds cleanly into the sort:
rank by window-points since last delivery; the "louder line" already exists as pct-gated hooks.

**The inversion that may be the actual design:** the delivery budget at each moment currently has
no ranking principle. If deliveries are tracked, **the budget can spend itself on the most
attention-stale holds first** — freshness goes where attention has decayed most, and a concept
delivered last turn is not re-delivered at the next moment. Staleness stops being a judgment and
becomes the scheduler.


## Coining — landed as the foot's own lifecycle

All concepts SHOULD come from documentation — hand-coining is how edgeless orphans with no home
happen — and yet coining must stay allowed; the resolution: a COINED concept is born carrying a
DEBT. It is provisional until a document absorbs it, and when one does, the coined record is
superseded by the document's declaration — the indexer's wholesale-replace already does this. The
parallel already in the system: the memory fork one layer up — a memory is a record in transit
that graduates into a chapter or drops, and a coined concept is a definition in transit that
graduates into a document's stanza or gets flagged as the thing to fix. **This is
d-the-foot-is-reviewed-at-close applied to the coined record** — his graduation sentence ("these
ontologies will naturally clean themselves up, then come back in if they graduate") presses the
lifecycle at both tiers, and it runs on machinery that exists.

## Reopened 2026-12-26 — the foot points at the DOCTRINE, not only the definition

The room reopened on his return, and the piece connects the three citizens the model now has —
concepts (definitions), memories (dated observations), chunks (instances): the stanza at a
document's foot becomes a curated delivery list that can reference PASSAGES beside definitions.

<decision label="A stanza references chunks, and the lifecycle feeds them" id="d-point-at-the-doctrine" owner="odion" state="decided" chose="uses leaves accept corpus addresses; chunk-holds ride the same ledger, gauge and clocks as concept-holds" by="him, directing it into the RFC: 'you don't just point to definitions, you point to the actual doctrine'">

**What drove it:** a foot can only remind an agent of vocabulary today, and the rule broken at
3am is prose — a bound, a step, a refusal — living in a chunk. `docs=` made passages one dial
away, and a dial is only turned by an agent that already knows it needs to: the cliff table's own
row, the failure retrieval cannot fix. His framing: the author PURPOSELY TWEAKS what the foot
carries — "the important relevant ontologies the agent should be reminded of," now including the
passages themselves — and the skill's shape (spec-authoring was his example) decides what stays
in focus for the arc of the work.

**The mechanism, riding what is already approved:** a `<uses>` leaf accepts a corpus address
(`corpus:<name>:<source>#<heading>`) beside a concept address; collecting one opens a CHUNK-HOLD
— §7's record, written at authoring time instead of maintenance time (the stanza leaf IS the
authored edge that persists it). §2's asymmetry extends: a chunk from the attached document
itself is declared (name only — the agent just read it); a chunk from elsewhere is referenced
(the clip). The graduated payload: heading on the small clock's light touches, the clip mid, THE
PASSAGE ENTIRE at re-absorption. The ledger, the gauge, λ, the sort — unchanged, now with two
kinds of holds in them.

**The bar that keeps it honest:** chunks are heavier than clipped definitions, so the curation
bar stays the stanza's — the few whose absence causes the mistake — and `relationship=` stays
mandatory on a chunk ref: the sentence is what lets the next agent prune a pinned passage.

<question id="q-the-chunk-type" options="docs-joined concept, doctrine as floor|always doctrine|always the joined concept" answer="docs-joined concept, doctrine as floor" told="systemview-test">His circling: "chunks are instances of a concept of chunks… or we can call it doctrine… may be it or a part of it." No `doctrine` concept exists on the ladder (checked, definite). The landed read: where a concept's `docs=` claims the passage, the chunk is an instance OF that concept — a passage about claims is claim's own doctrine; where nothing claims it, `doctrine` is the generic type, coined as the how-we-work corpus's self-concept, which it is owed anyway.</question>

</decision>

<decision label="The curve is per row, and weight is authored in the foot" id="d-weight-bends-the-clock" owner="odion" state="decided" chose="each row draws its own curve from its own last delivery; a reference carries weight=, which steepens that hold's own λ — never the sort, never the budget" over="one generic curve per band; a global weight dial; weight that reorders delivery" by="him: 'the curve is per row… each row can have its own weight, defined in the document'">

**What drove it:** he watched the band-level curve and it only read true when a table happened to
hold one row — because S was always per hold, normalized from its own last delivery, and a generic
λ-shape per band draws no hold at all. And the per-row curve is what makes weight MEAN something:
"we can't control the curve overall, but we can control the curve on each row."

**The mechanism — two knobs, two homes, his split:** weight is the ROT SPEED and λ is the SHAPE,
and they are controlled from different places because they are different kinds of decision.
`weight=` on a stanza reference (default 1) is authored where the plan is made — a decision about
the work — and multiplies the reading, never the exponent: `S_row = min(1, w·S)`. A heavy hold
reads more rotten at every position — bigger payloads sooner, the re-absorb bar sooner — while
the curve's profile stays the λ dial's, operated from the Loaded Context page while the system
runs. (The first landing wrote `λ_row = w·λ`, which fused speed into shape; he caught it —
"the curve is really controlled by this operating page.") **What weight never touches:** the
sort and the budget, which are the no-burst guarantee the floor measurement just proved —
a weight that jumps the queue is how storms return. This reverses the not-add line "no
per-concept weights" — his future, arrived; the dialing half (a per-concept UI dial) stays out,
though the operating page is where per-row overrides would live if they ever earn their way in.

**The whole stanza still arrives once at collection** — then each member lives on its own
weighted timeline, which is the sentence he said it in.

**Refined on his next pass, 2026-12-26:** the page-level λ is the DEFAULT curve, rows keep their
individual ones, and the operating page may carry a reset-all — one press snapping every row back
to the default without touching what the documents authored. And a DIAL of a held concept is a
delivery: it writes the ledger and resets that hold's bar (landed into RFC-100 §1 as the `dial`
moment). His bound on the look: when weights arrive they must land seamlessly — and he handed the
seamless solution himself: ROWS ALREADY OPEN ON CLICK, so the weight dial lives INSIDE the opened
row's detail, and the page at rest changes by nothing. His second look-ruling, same pass: the TOP
of the page must not read like an article — less explanation, more showing; the legend at the
bottom is where prose belongs, and the trim rides the rail bring-in.

**And the registers earn different charts, his read:** relevant concepts and loaded skills are
the TRACKING tables — held, clocked, where per-row curves belong — while loaded context is the
raw list of what the conversation has read: its decay IS the conversation, so it lists rather
than tracks. The cliff table's two columns, drawn as two chart kinds.

</decision>

<decision label="The foot evolves, is reviewed at close, and graduates or dies" id="d-the-foot-is-reviewed-at-close" owner="odion" state="decided" chose="authoring procedures gain a close-step: review the foot against what the work actually leaned on; ephemeral feet die with their documents; what proved load-bearing graduates into durable doctrine" by="him: 'you write the ontologies as you go, but there's a review… over time, as you learn, update the ontologies… these ontologies will naturally clean themselves up, then come back in if they graduate'">

**What drove it:** a foot written only at authoring time is the author's first guess frozen — the
work itself discovers which references mattered and which parts of the document the next agent
actually needs pointed at. The review at close is where the guess is corrected by evidence.

**Where it lands:** procedure work, not machinery — rfc-execution's close, report-authoring's
retention walk, skill-maintenance each gain the step. The cleanup is the retention gradient doing
what it already does: an expiring report takes its foot with it, and graduation (the fork
machinery's shape, one tier up) is how a foot's proven references re-enter as durable doctrine —
the coining-lifecycle thread this room parked, arriving from the other side. Still parked as its
own design; this decision only names the review step and the gradient's role.

</decision>

## Reopened 2026-12-26 — the agent chooses what it reads, and retrieval flows through what you hold

<decision label="context() answers with labels; the agent dials what it reads" id="d-labels-first" owner="odion" state="decided" chose="labels-first: one answer carries the labels of concept-citizens — chunk headings, concept names — and the agent dials the ones it reads whole" by="him, twice, uncontested: 'you get to see what they actually read, not what they searched', then the recall argument">
**What drove it: attribution and recall.** The dial is attributable — the ledger already splits
`search` from `lookup`, so deliveredAt starts meaning MET and the gauge inherits honest inputs.
And labels are cheap: one answer carries MANY more candidates than bodies ever could — a wide
shallow set ranks better than a narrow deep one, so the menu beats the guess on coverage, not
just on attribution. The cost he named: multiple calls. The risk weighed against it: an agent
that skims labels and acts on label text is acting on a paraphrase — the cliff failure
manufactured by its own cure — which is what the shape question decides.

<question id="q-pure-or-hybrid" options="pure labels|top hit whole, the rest labels" told="systemview-test">The hybrid puts the body exactly where ranker confidence is highest and the choice where it drops; pure keeps the attribution clean on every read. systemview leans pure.</question>
</decision>

<decision label="Retrieval is required on an open run, and it flows through the held set" id="d-retrieval-through-the-held-set" owner="odion" state="decided" chose="the held set is door 0 on any open run — its labels, docs= and edges are where reading starts; an empty sourced set routes to concept-building before any search; the concept-body search leaves the door order" by="his press, 2026-12-26: 'I agree'">
His words: *"if you have an open run, context retrieval is required, and it all needs to be
flowing through your relevant concepts if you have them. If you don't have any relevant concepts,
you definitely need context retrieval."* Half was already pressed arithmetic — RFC-100 §4's
empty-set zeroth row reads S=1, and c-standing-on-nothing-is-said is the enforcement moment — so
what landed here is the doctrine half, and the context-retrieval skill is rewritten to carry it.
The bound kept in the landing: the held set AIMS the search and never WALLS it — a filter scoped
to what you hold cannot find the rule you don't know you're breaking, the cliff table's own
argument — and requiredness is arithmetic + nudge, never a ceremony gate on run-open.
</decision>

<decision label="Moment toggles live on the Loaded Context page" id="d-moment-toggles-on-the-control-panel" owner="odion" state="decided" chose="experiment-era moment switches become controls on the operating page, beside the λ dial" by="him: 'some of these configurable from my control panel, which is the loaded context'">
The tuning era is experiments, and the operating page is where experiments belong — which moments
deliver is his knob, beside the curve it interacts with.
</decision>

<decision label="One read door — the search collapses into context(); concepts keeps what is not search" id="d-one-read-door" owner="odion" state="decided" chose="context() is the ONE search over every citizen — the read-time kind filter comes off, the answer reserves PER-KIND SLOTS (definitions / memories / chunks), and an address dial through it answers the NODE view (OUT, IN, REFERENCED BY); concepts keeps standing (held/hold/drop), the coining gate's definite no, findings and edge-writes" by="him: 'maybe just searching the regular context will get you what you want… the relevant concepts — what you're holding right now — will tell you how to search', then 'once I approve an RFC… you're gonna amend it freely… you should be updating our RFC'">
**The ground:** §6–§7 make every citizen concept-shaped, so two search doors over one graph was a
seam with no cut under it — and labels-first is the same convergence as the answer form.

**Autobot measured it twice, same day, and both numbers shaped the design.** First: there is
already ONE INDEX — both searches hit `concepts.COLLECTION()`, and `context.cjs:1591` filters
definitions OUT at read time, so the collapse is deleting a filter clause; nothing re-embeds, and
§7's chart bound is structurally safe (`converging()` filters on the kind field separately, never
through the search path). Second: merging naively DISPLACES — six questions run both ways, **17
of 30 memory hits pushed out of the top five, one question losing all five**, and the displacement
is systematic: it tracks concept coverage, so the best-defined subjects lose every dated gotcha
exactly where the answer looks most authoritative. That is what makes per-kind slots a
requirement, not a tuning — every answer already labels its layer, so the structure exists.

**The node view lands WITH the collapse, never after:** `context()`'s dial prints OUT edges only
today — IN and REFERENCED BY are assembly from calls already in that file (`relations(at)`,
`instances.about`) — and shipping the collapse without them makes the only remaining read door go
quiet on *who points at this*.

**And his same-day extension — memories ride the edges:** tie memories to the work's concepts
(the maintenance step already landed) and post-compaction the collection hands back the concepts
with their memories one edge away in the node view — search slots protect the SEARCH door,
edges carry the dated records through the STANDING door, and both directions already exist
because an edge is stored once and read both ways. One measurement rides the amendment: autobot's
crowding check stays beside it. → lands as the RFC-100 amendment, announced to the marking pass
before the file is touched.
</decision>

<decision label="The ledger's axis is PERCENT of context, and the line ahead is the boundary" id="d-the-axis-is-percent" owner="odion" state="decided" chose="the Loaded Context axis converts from log-time to percent-of-window: 0% at the cliff, the auto-compact boundary at the far edge, now where the session actually sits; each row's bar is ITS OWN DELTA — absorption point to now, resetting on delivery; each row's curve is its own gauge from its own p_d; λ extends so the curve can bend both ways" by="him, third telling: 'if the chart said percentage like I told you… that should line up with our auto-compaction line' and 'the bar expresses your delta from the context at injection up to the compaction line… one hour doesn't make any sense'">
**Why the time axis could never be fixed by any λ:** the gauge lives in window coordinates —
delta from each row's own absorption position toward the boundary — and it was being drawn in
log-time, where the live hour is squeezed into the right fifth. Every curve crossed every bar
early; flattening the dial to 0.5 was the only way it stopped lying, which was the tell that the
SPACE was wrong, not the shape. **And the line drawn today is the LAST cliff, behind the session;
the line the page is about is the boundary AHEAD** — on the percent axis the cliff is the left
edge and the auto-compact threshold is what every bar grows toward. Dependency named, not hidden:
the records carry time, not token position (autobot G-122), so the geometry builds against the
declared stand-in mapping and snaps to true p the day per-entry positions ship. The cost strip
already proves the door knows window sizes at the cliff (551,617 → 30,214 measured on his own
session).
</decision>

## What is still open

- **Is worklist-movement really a moment?** — his doubt, 2026-12-26: it may be an idea from
  before the curve was ironed out, and with the gauge pacing delivery the moment set may be
  slimmer than RFC-095's inheritance. Open by his own framing ("just me talking") — the moment
  stands until a ruling.
- **Does a FULL-BODY dial satisfy the big clock?** — his reading, 2026-12-26, offered as musing
  and parked as exactly that: an agent that grabs its concepts on its own may never owe the hard
  re-read. True for the small clock by design (self-maintenance is the property). The big clock is
  deaf to dials on purpose — a question-dial returns a clip — but an ADDRESS-dial returns the
  whole body, so per-concept big-clock credit for full-body dials is a defensible refinement; the
  document-level re-absorption stays deaf regardless, since one concept dialed is not the stanza
  re-read. As pressed the design chooses redundancy over staleness. Unlanded.
- **One read door — do the two MCPs collapse?** — his, 2026-12-26, on the far side of watching a
  retrieval run: "if everything has been wrapped like a concept, even chunks, then maybe just
  searching the regular context will get you what you want… where we get the benefits is that the
  relevant concepts — what you're holding right now — will tell you how to search. You don't need
  to search THROUGH concepts." The ground under it: §6–§7 make every citizen concept-shaped
  (definitions, memories, chunk instances), so two search doors over one graph is a seam with no
  cut under it — and labels-first (the open thread above) is the same convergence from the other
  side, one answer carrying labels of concept-citizens, each dialable by address. The shape on the
  table, not landed: `concepts` stops being a SEARCH door and keeps what is NOT search — the
  standing surface (held / hold / drop) and the curation surface (findings, edge-writes, the
  id-existence refusal that gates coining, which similarity cannot answer because a search misses
  by phrasing while coining needs a definite no). All READING flows through `context()` — which
  today does NOT index definition bodies, so "move some things over" is real: one index of all
  three citizens, chunks staying out of the charts per §7's bound. His collection argument closes
  door 2 of the retrieval skill: the work already hands you your concepts, so finding-a-concept-
  by-search stops being a door and becomes a label in the one answer. **Autobot measured it
  against the code same-day, and the cut got cheaper:** there is already ONE INDEX — both
  searches hit `concepts.COLLECTION()`, and `context.cjs:1591` filters definitions OUT at read
  time, so "move things over" is deleting a filter clause, nothing re-embeds. §7's bound is
  structurally safe (`converging()` filters on the kind field separately, never through the
  search path). The node view is the half that must land WITH the collapse: `context()`'s dial
  prints OUT edges only — IN and REFERENCED BY are absent today, and both are assembly from calls
  already in that file (`relations(at)`, `instances.about`) — otherwise the only remaining door
  goes quiet on *who points at this* at the exact moment it becomes the only door. `concepts`
  keeps existence (the coining gate's definite no), standing, and curation — existence is a
  different question from reading, so two verbs that both dial is not a seam. One measurement
  owed before ship: `k*4`/FLOOR were tuned with definitions filtered out, and a definition and a
  memory about it are close by construction — run the same questions both ways and read what
  falls off the bottom. OPEN on his press — the cut is now defined and cheap; it lands as an
  RFC-100 amendment with autobot's crowding number beside it.

<ontology label="The held-context lifecycle — inject, track, derive stale" scope="project:systemview-test" at="1798243200000">

<uses ref="concept:system:report" relationship="what this document is — a planning-kind report: the room where the staleness system is argued before any RFC exists"/>
<uses ref="concept:agent:systemview-test:held-set" relationship="the subject — this planning exists to give the held set a delivery ledger and a staleness reading"/>
<uses ref="concept:agent:systemview-test:working-context" relationship="the other column of the cliff table — attention-staleness is this layer's decay happening to held content"/>
<uses ref="concept:system:memory" relationship="the precedent he named: a memory's five-door ledger is what a hold's delivery tracking should look like"/>

</ontology>
