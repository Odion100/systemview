# RFC-087 — the stanza practice: every writing procedure adopts the ontology

<rfc id="RFC-087" arc="ARC-003-O-stanza-practice"/>

<claims/>

**Terms**

- **`stanza`** — an `<ontology>` block at a document's foot, scoped to a real ladder rung (`project:<code>` or `agent:<slot>`), opening with its self-concept, with `home=` carrying the declaring document
- **`lookup-first`** — at coinage: reference the concept that exists, never redefine it; coining is the fallback
- **`governed-by`** — the edge from a subject concept to the one-or-two skills that OWN procedures on it
- **`concept-building step`** — the instructed step where an agent builds its context driven by the concepts: walks a skill's references, holds what it judges it needs, and loads the further context their pointers name
- **`held`** — the standing layer the step produces: concepts standing FOR THE RUN, delivered at moments (collection, the boundary, the nudge, re-absorption — RFC-100's lifecycle), searchable between them, until dropped; the budget is on what each moment delivers, never on holding
- **`loaded prose`** — the absorbed layer: what the pointers delivered into the conversation — working context, decaying, gone at a compaction, which is why the held layer exists

## The objective

From `ARC-003-O-stanza-practice`: the practice holds before any machinery exists — the run's
precedent (`o9`). Every document-writing procedure instructs the stanza; every coinage looks up
first; a skill's foot carries its concepts and the step that builds from them; and the habit's
absence is as visible as a missing run.

## The problem, as what it costs now

A document today says what it DECIDED and never what it is ABOUT, so "which decisions depend on this
concept" is eighteen blocks read by hand. Concepts get coined by every room that touches a subject —
measured as the store's convergence problem (`owb8`/`3lal`, one rule in two wordings for forty days).
And a skill's context arrives as hand-written loop-context strings: the author's guess, not the
agent's attention. The practice is the half that needs no code, which is why it lands first and
proves the grammar on real documents while the machinery is built.

## Design — the exact edits

All in `~/.claude/skills/`, each a named section so the diff is the spec:

1. **Five authoring skills gain the same instructions** — `planning`, `rfc-authoring`,
   `report-authoring`, `gap-authoring`, `arc-authoring`: (a) the document ends with its stanza,
   opening with the self-concept, local concepts only where genuinely new — and a reference
   points at DEFINITIONS and at DOCTRINE both: `<uses>` takes a corpus address
   (`corpus:<name>:<source>#<heading>`) beside a concept address, so the author curates which
   passages the agent is re-met with along the work's arc (RFC-100 §2's chunk rows), and a
   reference may carry `weight=` — the rot speed of that row, authored where the plan is made
   (RFC-100 §3); (b) LOOKUP-FIRST at every coinage — `concepts({id})` answers definitely and
   names the nearest existing ids; reference what exists by address, coin only on a true miss;
   (c) THE FOOT IS REVIEWED AT CLOSE — the document-closing steps include reading the foot
   against what the work actually leaned on: a coined concept is a definition in transit that a
   document's stanza absorbs or that dies with its document, and what proved load-bearing
   graduates into durable doctrine (his graduation ruling, the planning room's
   `d-the-foot-is-reviewed-at-close`). One shared wording, placed in each skill where its
   document-closing steps already live. The wording carries the WHY as a compressed menu with
   its pointer into the meta-ontology's reasons chapter — an author chooses what to set up BY
   REASON (a frame to return to · a node in the graph · the cuts · attention · routing), and the
   exemption is in the same breath: an ephemeral document may skip the stanza deliberately — a
   report that expires unpointed owes nothing. And `planning` alone keeps its third instruction
   with the mechanism now real — THE ROOM STANDS ON ITS CONCEPTS: attaching the room's document
   COLLECTS its stanza's references onto the run (G-139), so the agent holds BY HAND only what
   the room coined mid-flight. The payoff is the compaction mid-room: held state is recomposed
   from the run, so the returning agent comes back with the room's concepts standing —
   explorable, followed outward into their neighbours — instead of holding a paraphrase of an
   argument it can no longer walk. The room closing drops the frame on its own.

<claim id="c-a-room-holds-its-frame" owner="systemview-test">When a planning room coins or references a concept, it stands on the room's run — a compaction mid-room returns with the room's frame still standing, and the room closing drops it on its own</claim>
<claim id="c-the-foot-is-reviewed-at-close" owner="systemview-test" kind="behavioural">When a document closes under any of the five authoring skills, the procedure has its author read the foot against what the work leaned on — references the work never stood on come off, what it stood on uncredited goes in, and a coined concept either graduates toward doctrine or dies with its document</claim>
2. **`skill-authoring`'s template gains the three-part foot**, and TEACHES THE REASONS — a skill
   author chooses the foot's shape knowing what each piece buys (which uses from the menu this
   skill's ontology serves), not by filling a format: local concepts (rare) ·
   `<uses>` references to concepts defined elsewhere (common) · an instructed CONCEPT-BUILDING
   step — the agent builds its CONTEXT, driven by the concepts: walks the references, holds what
   it judges it needs, and loads the further context their pointers name. Two layers come out of
   it — the held concepts stand in LOOP CONTEXT while the run is open (RFC-095's tenancy, the
   mechanism not a side effect), and the loaded prose is working context that dies at the next
   compaction, which is what holding protects against. The judgment is the agent's, or the
   monitor shows the author's guess instead of the agent's attention.
3. **The concept-building step is a REQUIRED FIRST MILESTONE** on the skill's run surface — the
   worklist's existing milestone machinery, no new mechanism: the chase sees an unbuilt context,
   the milestone proves the step ran, room 1's monitor keeps its quality honest. Declared in
   `skill-authoring` §7.5 (the run-surface walk), executed by the `concept-building` skill
   (RFC-088's subject — the step is one pointer line to it).
4. **`assignment` pulls concepts at open** — the generic procedure instructs pulling the concepts
   for the subjects the assignment opens on: the loader for the long tail of work no specific
   skill covers.
5. **`study`'s deliverables extend** — a study that ends in a corpus also ends in the concepts that
   address it; a corpus with no concepts is checkable as incomplete.
6. **`skill-maintenance` audits `governed-by` both ways** — a skill no concept owns, and a concept
   whose governed-by fan-out exceeds the one-or-two bound, are findings in its pass.
7. **`arc-dispatch` and `delegation` briefs point at concept addresses** for shared context rather
   than restating it — the why travels as an address.
8. **The meta-ontology defines `governed-by`** with its one-or-two bound (lands in RFC-085's
   corpus; named here because this practice is its consumer).

<claim id="c-five-skills-one-wording" owner="systemview-test" kind="behavioural">When an agent writes a document under any of the five authoring skills, the procedure has them close it with a stanza opening on the self-concept and look up before every coinage — and the five skills carry one shared wording, not five drifting copies</claim>

<claim id="c-a-new-skill-is-born-with-its-foot" owner="systemview-test" kind="behavioural">When somebody authors a new skill from the template, it is born with the three-part foot — local concepts, uses references, the concept-building step — and the step declared as the run's required first milestone</claim>

<claim id="c-the-step-is-a-pointer" owner="systemview-test" kind="behavioural">An agent never meets a second spelling of the concept-building procedure — every skill's step is one pointer line to the concept-building skill, and a search for a restated copy finds nothing</claim>

<claim id="c-an-assignment-opens-pulling" owner="systemview-test" kind="behavioural">When an agent opens an assignment, the procedure has it pull the concepts for the subjects the assignment opens on</claim>

<claim id="c-a-study-ends-in-concepts" owner="systemview-test" kind="behavioural">When an agent finishes a study that produced a corpus, the procedure makes a corpus with no concepts addressing it read as incomplete</claim>

<claim id="c-maintenance-audits-the-ownership" owner="systemview-test" kind="behavioural">When skill-maintenance runs its pass, a skill that no concept owns and a concept whose governed-by fan-out exceeds the one-or-two bound both surface as findings</claim>

<claim id="c-briefs-carry-addresses" owner="systemview-test" kind="behavioural">When an agent dispatches an arc or delegates work, the brief points at concept addresses for shared context rather than restating it</claim>

<claim id="c-the-bound-is-askable" owner="systemview-test">When anyone asks the meta-ontology what governed-by means, the answer carries the one-or-two bound</claim>

## Slices, in order

1. **The shared wording, written once** — the stanza instruction and the lookup-first rule drafted
   as one text, then placed into the five authoring skills. First because every later edit quotes it.
2. **`skill-authoring`: the three-part foot + the milestone declaration** — the template change that
   every future skill inherits.
3. **`assignment` + `study` + `skill-maintenance` + brief-pointer edits** — the consumers.
4. **The proof-by-use**: the next planning room opened after this lands coins its concepts
   lookup-first — checkable on that room's own document.

<claim id="c-the-next-room-proves-it" owner="systemview-test" kind="experiential">When a planning room opens after this lands, its document's coinages reference existing concepts by address and coin only on a true miss — readable off that room's own document</claim>

## What this does NOT add

No machinery: no store, no verb, no cutter (autobot's objectives — this needs only the grammar).
Not the `concept-building` skill itself (RFC-088, `O-retrieval-procedures`): here is only the
template's pointer to it and the milestone that chases it. No stanza on existing documents
(`O-seed-system` and the campaign own retroactive work).

<approval ask="Approve RFC-087 — the stanza and lookup-first instructed across the writing procedures?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is the MILESTONE (§3): required-first on every skill run is the one
edit agents will feel on every single run, and if the concept-building step should be chased softer
— or not on EVERY skill — the template and the monitor both change shape.
</approval>

## Claims

<approval ask="Is this the complete list of claims for RFC-087?" verdict="approved">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>
