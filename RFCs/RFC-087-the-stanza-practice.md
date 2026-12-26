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

<claim id="c-a-room-holds-its-frame" owner="systemview-test" state="met" by="systemview-test" at="1798293326599" note="The collection half is autobot's machinery, proven by their spec (attach collects the stanza's references onto the run in the same turn — G-139, RFC-100 c-attaching-stands-you-on-the-work-now). The survival half was MEASURED LIVE this session: a forced compaction mid-room, and the planning run (rmy493gc611) came back with its seven concepts re-delivered from run state in the first turn. The drop-on-close half leans on the collection layer's contract (a set clears when its run closes) — stated as a lean, not re-proven here." told="systemview-test">
When a planning room coins or references a concept, it stands on the room's run — a compaction mid-room returns with the room's frame still standing, and the room closing drops it on its own

The spec is the collection layer's own — the attach delivering in the same turn, the hold's ledger opening at `collection`:

<test project="autobot">Autobot.Test.collectAttach</test>
</claim>
<claim id="c-the-foot-is-reviewed-at-close" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798293326599" note="THE FOOT IS REVIEWED AT CLOSE placed into the one shared wording and verified present in all five authoring skills. A blind pass caught the half that made the statement false on disk: the paragraph existed but NO closing checklist routed an author to it — §5-Close and every Done-when walked past the foot. Fixed in the world rather than the words: all five closing checklists now end on the review bullet, so an author executing the close meets it." told="systemview-test">
When a document closes under any of the five authoring skills, the procedure has its author read the foot against what the work leaned on — references the work never stood on come off, what it stood on uncredited goes in, and a coined concept either graduates toward doctrine or dies with its document

<cmd>
grep -c "THE FOOT IS REVIEWED AT CLOSE" ~/.claude/skills/planning/SKILL.md ~/.claude/skills/rfc-authoring/SKILL.md ~/.claude/skills/report-authoring/SKILL.md ~/.claude/skills/gap-authoring/SKILL.md ~/.claude/skills/arc-authoring/SKILL.md
</cmd>
</claim>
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
4. **`assignment` stands the run on its subjects' concepts at open** — the generic procedure has
   the attach COLLECT them (and addresses declared by hand where no document carries the subject
   yet): the loader for the long tail of work no specific skill covers.
5. **`study`'s deliverables extend** — a study that ends in a corpus also ends in the concepts that
   address it; a corpus with no concepts is checkable as incomplete.
6. **`skill-maintenance` audits `governed-by` both ways** — a skill no concept owns, and a concept
   whose governed-by fan-out exceeds the one-or-two bound, are findings in its pass.
7. **`arc-dispatch` and `delegation` briefs point at concept addresses** for shared context rather
   than restating it — the why travels as an address.
8. **The meta-ontology defines `governed-by`** with its one-or-two bound (lands in RFC-085's
   corpus; named here because this practice is its consumer).

<claim id="c-five-skills-one-wording" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798293326599" note="One wording, and the blind pass measured it STRONGER than first reported: the five sections are byte-identical except the self-concept name and the document word in two template spots — zero other divergences. Extended once this run with the doctrine-pointer half (corpus addresses + weight=) and the close review, placed identically five times." told="systemview-test">
When an agent writes a document under any of the five authoring skills, the procedure has them close it with a stanza opening on the self-concept and look up before every coinage — and the five skills carry one shared wording, not five drifting copies

Three exact sentences grepped across the five files — a drifted copy breaks an exact match, so each count below reading 5 is the one-wording fact, pressable:

<cmd>
for t in "LOOKUP-FIRST AT COINAGE — reference an existing concept, NEVER redefine it" "THE FOOT IS REVIEWED AT CLOSE" "A REFERENCE POINTS AT DEFINITIONS AND AT DOCTRINE BOTH"; do grep -l "$t" ~/.claude/skills/planning/SKILL.md ~/.claude/skills/rfc-authoring/SKILL.md ~/.claude/skills/report-authoring/SKILL.md ~/.claude/skills/gap-authoring/SKILL.md ~/.claude/skills/arc-authoring/SKILL.md | wc -l; done
</cmd>
</claim>

<claim id="c-a-new-skill-is-born-with-its-foot" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798293326599" note="skill-authoring carries the three-part foot (the table: concept / uses / build step), lookup-first as a refusal, the reasons menu with the meta-ontology pointer (placed this run), and the milestone declared as a WRITE-DOOR REFUSAL — measured live today: my own context-retrieval run was refused until its item carried id=build-the-context." told="systemview-test">
When somebody authors a new skill from the template, it is born with the three-part foot — local concepts, uses references, the concept-building step — and the step declared as the run's required first milestone

<cmd>
grep -c "three-part\|the build step\|milestones: build-the-context\|CHOOSE THE FOOT'S SHAPE BY REASON" ~/.claude/skills/skill-authoring/SKILL.md
</cmd>
</claim>

<claim id="c-the-step-is-a-pointer" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798293326599" note="The gap this walk found and closed: 13 skills declared the milestone and NOT ONE body said what the step was — an agent met the write-door refusal with no pointer (lived today). The pointer line is now in all 12 carriers (the 13th is concept-building itself), and the restated-copy search still finds only the one spelling." told="systemview-test">
An agent never meets a second spelling of the concept-building procedure — every skill's step is one pointer line to the concept-building skill, and a search for a restated copy finds nothing

First count: carriers of the pointer line (12). Second: carriers of the milestone (13 — the extra one is concept-building, which IS the procedure). Third: files restating the procedure's own opening step — exactly one, the skill itself:

<cmd>
grep -rln "milestone's step is ONE POINTER LINE" --include=SKILL.md ~/.claude/skills | wc -l && grep -rln "^milestones: build-the-context" --include=SKILL.md ~/.claude/skills | wc -l && grep -rln "Declare what you believe you need" --include=SKILL.md ~/.claude/skills
</cmd>
</claim>

<claim id="c-an-assignment-opens-pulling" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798293326599" note="assignment/SKILL.md carries it — and the blind pass caught the original statement using the exact word the skill retires in bold (IT IS NO LONGER A PULL — the run COLLECTS, the one act is attach, line 200), so the statement was amended in the open to the collection verb the mechanism actually uses." told="systemview-test">
When an agent opens an assignment, the run is STOOD ON the concepts of the subjects it opens on — the attach collects them, and where no document carries the subject yet, the addresses are declared on the run by hand

<cmd>
grep -n "stands the run on every concept those documents declare\|declare \`relevant\` concept addresses" ~/.claude/skills/assignment/SKILL.md
</cmd>
</claim>

<claim id="c-a-study-ends-in-concepts" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798293326599" note="study/SKILL.md's deliverables carry it, and the incompleteness is PRINTED BY THE MACHINERY rather than audited: the retrieval layer's own 'N of M claimed by no concept' line is named as the study's own incompleteness reading." told="systemview-test">
When an agent finishes a study that produced a corpus, the procedure makes a corpus with no concepts addressing it read as incomplete

<cmd>
grep -n "claimed by no concept\|the study's own incompleteness" ~/.claude/skills/study/SKILL.md
</cmd>
</claim>

<claim id="c-maintenance-audits-the-ownership" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798293326599" note="skill-maintenance carries the section AUDIT governed-by BOTH WAYS with both findings — plus a third the pass measured into existence: a governed-by whose target does not resolve, checked with the exact lookup — concepts with the bare id — which refuses by name." told="systemview-test">
When skill-maintenance runs its pass, a skill that no concept owns and a concept whose governed-by fan-out exceeds the one-or-two bound both surface as findings

<cmd>
grep -n "AUDIT \`governed-by\` BOTH WAYS\|fan-out exceeds ONE OR TWO" ~/.claude/skills/skill-maintenance/SKILL.md
</cmd>
</claim>

<claim id="c-briefs-carry-addresses" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798293326599" note="Both dispatch procedures carry the rule with a worked example line (Context you will need: concept:system:run · concept:system:claim) — the address travels, the restatement does not." told="systemview-test">
When an agent dispatches an arc or delegates work, the brief points at concept addresses for shared context rather than restating it

<cmd>
grep -n "Shared context goes in a brief as an ADDRESS" ~/.claude/skills/arc-dispatch/SKILL.md ~/.claude/skills/delegation/SKILL.md
</cmd>
</claim>

<claim id="c-the-bound-is-askable" owner="systemview-test" state="met" by="systemview-test" at="1798293326599" note="Asked live this run — 'what does governed-by mean and how many skills may it name' against the meta-ontology corpus — and the chapter 'governed-by — one or two skills OWN a subject' answered at 0.68 with the bound in its first paragraph. HONESTY ON THE SPEC: the ask travels through the shell's retrieval MCP, which has no loop-addressable door from this repo, so the contractual spec is a NAMED MISSING OBSERVABLE rather than a faked shape — the cmd below asserts the file the chunks derive from, which is the half this repo owns; the retrieval half stands on one live observation and is the shell's to make re-checkable." told="systemview-test">
When anyone asks the meta-ontology what governed-by means, the answer carries the one-or-two bound

<cmd>
grep -n -A4 "^## governed-by — one or two skills OWN a subject" docs/ontology/the-concept-grammar.md | head -8
</cmd>
</claim>

## Slices, in order

1. **The shared wording, written once** — the stanza instruction and the lookup-first rule drafted
   as one text, then placed into the five authoring skills. First because every later edit quotes it.
2. **`skill-authoring`: the three-part foot + the milestone declaration** — the template change that
   every future skill inherits.
3. **`assignment` + `study` + `skill-maintenance` + brief-pointer edits** — the consumers.
4. **The proof-by-use**: the next planning room opened after this lands coins its concepts
   lookup-first — checkable on that room's own document.

<claim id="c-the-next-room-proves-it" owner="systemview-test" kind="experiential" state="met" by="systemview-test" at="1798293326599" note="The held-context planning room (2026-12-25) opened after the five skills carried the wording, and its document shows the practice live: the chunk-type coinage ran the lookup first and recorded its result in the deciding sentence — 'No doctrine concept exists on the ladder (checked, definite)' — coining only on that true miss (the blind pass searched for counter-evidence: zero concept blocks in the document, so no un-looked-up coinage exists anywhere in it), and its foot references standing concepts by address. Strictly: the coinage is a DECISION the document records, landing in the how-we-work corpus rather than in the document's own foot — said so a reader is not sent hunting for a concept block that deliberately is not there. Read off the document by me, and he was in that room." told="systemview-test">
When a planning room opens after this lands, its document's coinages reference existing concepts by address and coin only on a true miss — readable off that room's own document

The room's own record — the lookup-first moment is in the deciding question itself:

<file>reports/2026-12-25-held-context-staleness-planning.md</file>
</claim>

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

## STATUS — built 2026-12-26

<claims/>

Every claim resolved. The practice was largely standing — the arc's life built it — and this walk is what made each clause TRUE AND PROVEN rather than assumed: the shared wording extended once with the doctrine-pointer half (corpus addresses, `weight=`) and the close review, then verified byte-identical across the five; the pointer-line gap closed (thirteen skills declared the milestone and not one body named the step — an agent met the refusal with no pointer, lived before it was fixed); the five closing checklists now route to the foot review, which a blind pass caught existing as a paragraph no close ever reached. Two statements were amended in the open where the blind pass found them wearing false verbs — the assignment claim said "pull" against the skill's own bold retirement of that word, and the reconciliation is in each claim's note. One named missing observable stands: the bound's retrieval half rests on one live observation, with no loop-addressable door onto the shell's retrieval from this repo — the shell's to make re-checkable, said rather than faked.

<ontology label="RFC-087 — the stanza practice" scope="project:systemview-test" at="1798293326599">

<uses ref="concept:system:rfc" relationship="what this document is — the design that instructs the stanza across every writing procedure, and the first RFC whose own foot was owed by its own §1"/>
<uses ref="concept:system:stanza" relationship="the subject entire — this design is where the stanza stops being one document's habit and becomes every authoring skill's instruction"/>
<uses ref="concept:system:skill-authoring" relationship="the procedure that owns the foot's three-part shape; §2 and §3 are edits to it, and governed-by routes the material here"/>
<uses ref="concept:agent:systemview-test:concept-building" relationship="what the instructed step points at — one pointer line per skill, the procedure living in one place (§3, c-the-step-is-a-pointer)"/>
<uses ref="concept:agent:systemview-test:held-set" relationship="what the practice produces at run-open: the collected frame a mid-room compaction recomposes (c-a-room-holds-its-frame)"/>

</ontology>
