# RFC-088 — the procedures learn the concepts: three rewrites and the concept-building skill

<rfc id="RFC-088" arc="ARC-003-O-retrieval-procedures"/>

<claims/>

**Terms**

- **`concept-building`** — the skill: build your CONTEXT, driven by the concepts — navigate the references, hold what you judge you need, and load the further context their pointers name
- **`the instrument`** — the store's converging-pairs report (`O-geometry-instrument`): similarity readings over the concept space, per scope
- **`promotion`** — moving a load-bearing concept out of an expiring document into its scope's standing ontology
- **`the gate`** — `remember()`'s required-concept write path with its echo (`O-write-gate`)

## The objective

From `ARC-003-O-retrieval-procedures`: the three skills that run the store's whole life —
`context-maintenance`, `context-retrieval`, `doc-maintenance` — are rewritten around the concept
model, and the concept-building procedure becomes a skill of its own that every other skill's step
points at. Reading starts at concepts, writing's rules fire at the gate, and nothing instructs a
behaviour the machinery now enforces.

## The problem, as what it costs now

The write rules live in a skill that fires on a rhythm, so they are absent at the moment of every
write — the same classes of bad note get written between passes and caught afterwards, measured as
fifteen of twenty-six notes in one agent's scope being situational conclusions hardened into rules.
Retrieval's first move on a KNOWN subject is a similarity search that returns chunks shaped like the
question — the room's own words: *"a stupid-ass search that just brings back a whole bunch of
chapters based on similarity."* And the rebuild after a compaction assembles from a ranked list
instead of from a structure known to be there. Each is the same miss: the procedures predate the
concepts.

## Design

**1 · The `concept-building` skill — new, `~/.claude/skills/concept-building/SKILL.md`.** The
skill builds CONTEXT, driven by the concepts — his correction, so the reduction dies here: it is not
only keeping concepts. The procedure: declare what you believe you need → walk the reading list (the
host skill's bottom-of-file references, or the open run's subjects after a compaction) → navigate the
concepts, dialing each address verbatim — the relations fan out, and the `docs=` pointers LOAD the
further context each kept concept names → HOLD what you judge you need, drop the rest.

**What it builds is two layers of context, and the design says which is which:**

- **the held set rides LOOP CONTEXT** — the standing layer: dense concept blocks present in the
  composed loop context every turn while the run is open (`O-loop-context-concepts`, RFC-095,
  under its declared budget). This is the answer to "is it loop context?" — for the held half, yes,
  and that is the mechanism, not a side effect.
- **the loaded prose is WORKING CONTEXT** — the absorbed layer: what the pointers delivered lives in
  the conversation, logged as touches (RFC-091's dial log), decaying, and DELETED at a compaction —
  which is exactly why the held half exists, and what the monitor's touched rows and cliff render
  (RFC-097).

**And the skill advises the choice — pros and cons, so holding is a judgment, never a default:**

| | HOLD — loop context | LOAD — working context |
|---|---|---|
| meets you | every turn, at the moment of the decision | once, when you read it |
| cost | bills attention every turn — one of few slots | free after the read |
| depth | a clipped block; the full body one dial away | the whole span, concept-complete |
| a compaction | SURVIVES — recomposed from run state | DELETED — a paraphrase remains |
| ends | with the run, or when you drop it | as the conversation moves past it |

The advice the skill carries: HOLD the few things whose absence causes the mistake — the rule you
would violate, the distinction you would flatten, the door you would hand-roll past (`o5`: knowing
it exists is what prevents it). LOAD the material you reason from once and can re-dial by address —
the pointer costs one dial (the dialable-verbatim rule). The tell each way: holding what you merely
read bills attention for nothing; only loading what must govern every step is how you act on the
paraphrase after the cliff takes it.

<claim label="An agent reading the concept-building skill meets the pros and cons of holding against loading — the choice is advised on the difference, never defaulted" id="c-the-choice-is-advised" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798139962692" note="The skill's §4 carries a five-row table of the difference (when each layer meets you, what it costs, its depth, what a compaction does to it, how it ends) and then names the failure in BOTH directions, so neither is the default: holding what you merely read bills attention for nothing, loading what must govern every step is how you act on the paraphrase after the cliff. The blind pass agreed and pressed on the one absolute in the section — 'no case for holding a chapter' — which is a consequence of the table's own last row rather than a default, since a chapter is re-dialable by address and so fails the test the advice sets. Said in the fold rather than left for a reader to wonder about." told="systemview-test">

<cmd title="the hold-vs-load table and the tell each way">grep -A7 'HOLD — loop context' ~/.claude/skills/concept-building/SKILL.md</cmd>

Five rows of difference, then the failure in each direction — holding what you merely read bills
attention for nothing; loading what must govern every step is how you act on the paraphrase after
the cliff. The one absolute in the section ("no case for holding a chapter") is a CONSEQUENCE of the
table's last row rather than a default: a chapter is re-dialable by address, so it fails the test
the advice sets rather than bypassing it.
</claim>

**With NO open run, only the second layer builds.** A hold rides a run (RFC-095), so a bare cold
start — records read, no worklist open yet — builds working context and not the loop: the concepts
still drive the walk, the pointers still load, and nothing stands because there is nothing for it to
stand on. The skill carries this caveat itself; the loop layer starts when a run opens and the holds
ride it.

Its run surface, declared here because the plan commissions it:

- invoked STANDALONE (post-compaction, cold open) it opens its own `skill:concept-building` run
- as the FIRST STEP inside another skill's run it rides the host's REQUIRED FIRST MILESTONE — no
  second run (the cold-start precedent, context-retrieval's own rule)
- it carries its own ontology at its bottom — the skill demonstrates itself
- no loop-context block of its own: what it builds IS the loop-context tenancy
  (`O-loop-context-concepts`); a second standing block would be the doubled rule

<claim label="When an agent invokes concept-building standalone, it opens its own run; as the first step inside another skill's run it rides the host's required milestone — never a second run" id="c-the-skill-opens-its-own-run-or-rides" owner="systemview-test" state="met" by="systemview-test" at="1798139969110" note="Contractual by silence, so it owes a spec and has one: Autobot.Test.runMilestones, both legs on REAL sources. skill:concept-building declares build-the-context and the worklist writer refuses a standalone list missing it, naming it; skill:context-retrieval declares the same post, so a step inside that host's run has something on the host's own list to ride. Seen to fail — deleting the milestone line from the real skill turned six assertions red. TWO THINGS THE BLIND PASS CHANGED, both built rather than argued with: it said plainly that the spec proves the declaration is ENFORCED and cannot observe a second run never being opened (nothing can watch a run not being created), which is now stated in the fold; and it found that NO host declared the post at all, so 'rides the host's required milestone' named something no host had — context-retrieval declares it now and the spec's inline leg asserts that rather than a host which declares nothing." told="systemview-test">

<test project="autobot">Autobot.Test.runMilestones</test>

<details summary="what built the run surface">
<commit sha="58cc185" project="autobot"/>
<commit sha="7514feb" project="autobot"/>
</details>

Both legs on real sources, not fixtures: `skill:concept-building` declares `build-the-context` and
the writer REFUSES a standalone list missing it, naming it; `skill:context-retrieval` declares the
same post, so a step inside that host's run has something on the host's own list to ride. Seen to
fail: deleting the milestone line from the real skill turned six assertions red.

**What the spec cannot observe, said rather than implied:** it proves the declaration is ENFORCED,
not that a second run is never opened — nothing can watch a run not being created. The blind pass
pressed exactly here, and it also found that no host declared the post at all when the claim was
first walked, which is why context-retrieval declares it now.
</claim>

<claim label="An agent reading the concept-building skill meets its own ontology at its foot and no standing loop-context block — what it builds is the tenancy, declared nowhere twice" id="c-the-skill-demonstrates-itself" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798139975448" note="Three concepts at the foot — concept-building, held-set, working-context — with their relations, parsing clean (lostBlocks 0) and registered live, so the skill's own vocabulary is dialable: context('concept:agent:systemview-test:held-set') returns the authored block verbatim through the dial built the same afternoon. The absence is real at the MECHANISM rather than asserted: no '## Loop context' section and no loopContext: key, which are the two things the run-config reader looks for, confirmed by the blind pass greping for the exact heading. Its caveat was a genuine embarrassment and is fixed: working-context's docs= named a depth-1 ROOT heading — the precise fault doc-maintenance §6.5 was written in this same execution to forbid — so the skill that demonstrates itself was demonstrating that one wrong. Narrowed to the ## section, re-registered, dialing." told="systemview-test">

<cmd title="three concepts at the foot, and the deliberate absence of a standing block">cd ~/.claude/skills&&grep -c '^.concept id=' concept-building/SKILL.md;grep -rc '## Loop context' */SKILL.md|grep -v ':0'||echo "no standing block anywhere"</cmd>

<details summary="the repair — this proof was rendering as nothing until 2026-12-24">
<commit sha="d4731081"/> a `<` in a tag block's BODY stops the whole block translating, so the cmd
above rendered as visible text and `runProofs` collected it never. Found by autobot's
`blocks-testify`, not by this document. Same command, written without an angle bracket.
</details>

Three concepts (`concept-building`, `held-set`, `working-context`) with their relations, registered
live and dialable — `context("concept:agent:systemview-test:held-set")` returns the authored block
verbatim. The absence is real at the mechanism, not merely asserted: no `## Loop context` section
and no `loopContext:` key, which are the two things the run-config reader looks for.
</claim>

**2 · `context-retrieval` reframed around building.** Its rebuild half FOLDS INTO the new skill —
§0's post-compaction walk becomes: records first (unchanged), then concept-building with the open
run's subjects as the reading list — the concepts come to you. The doors become three, in order:
concept lookup (exact, the navigating door) · semantic search over concepts · chunk search as the
fallback, each answer saying which layer answered. No step suggests a bare similarity search as the
first move on a known subject. The skill keeps its name and its triggering phrases — no regression
in when it fires.

<claim label="When an agent holding a known subject follows context-retrieval, the first door is the exact concept lookup, chunk search is the fallback, and no step suggests a bare similarity search as the first move" id="c-the-doors-come-in-order" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798139982765" note="The doors are numbered 1 concept-by-address, 2 concept bodies, 3 the chunk search labelled the fallback, under a heading that says the first door on a nameable subject is the exact lookup and not a search. The blind pass read the WHOLE file for a reversal and found none: list is bounded with 'a subject you can NAME never starts here', the closing cost line is 'asking in prose what you could have DIALED', §0's second move is the build step rather than a query, and the done-when restates the order negatively. Its one finding — the doc-registry row sitting outside the order — is answered rather than deleted: it is now door 3b, with the reason similarity is RIGHT there spelled out, which is that you are asking who ARGUED a thing and no concept answers that." told="systemview-test">

<cmd title="the first door is the exact lookup, and the fallback is labelled as one">grep -n 'FIRST DOOR ON A SUBJECT\|the fallback' ~/.claude/skills/context-retrieval/SKILL.md</cmd>

Numbered 1 concept-by-address · 2 concept bodies · 3 the chunk search, labelled the fallback. The
whole file holds the order rather than just the table: `list` is bounded with *"a subject you can
NAME never starts here"*, the closing cost line is *"asking in prose what you could have DIALED"*,
and the doc-registry row is placed as door 3b with the one reason similarity is right on a nameable
subject — you are asking who ARGUED a thing, which no concept answers.
</claim>

<claim label="When an agent comes back from a compaction, context-retrieval's walk is records first, then concept-building with the open run's subjects — the rebuild procedure lives in the skill it points at, restated nowhere" id="c-the-rebuild-lives-in-one-place" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798139991005" note="MET ONLY AFTER THE BLIND PASS JUDGED IT UNMET, and it was right — this is the one claim I would have marked wrongly. The first version of §0 restated concept-building's declaration step near-verbatim: the three-to-six sentences, the 'nothing judges it', the reality-not-the-store corollary, the delta as the measurement — all of it sitting in context-retrieval while the section claimed the rebuild was restated nowhere. Two copies of a procedure, in the one skill whose argument is that a pointer costs a single dial. Rewritten in response: §0 is now RECORDS first (which is also what this claim's own sentence says, and what the plan's design sentence said) and then ONE pointer at Skill(concept-building), whose §1 is the declaration — so his 'declare, then retrieve' design is intact and intact once, because the declaration opens the building step rather than preceding it from a second home. The fold's count reads 0 in context-retrieval and 1 in the skill. The pass also noted my order had been declare-first, contradicting the claim; that is gone with the duplication." told="systemview-test">

<cmd title="the walk points at the skill, and the declaration lives in ONE place">cd ~/.claude/skills&&grep -n 'Skill(concept-building)' context-retrieval/SKILL.md;grep -c 'Three to six sentences' context-retrieval/SKILL.md concept-building/SKILL.md</cmd>

**The blind pass judged this UNMET and was right.** The first version of §0 restated the declaration
step near-verbatim — the three-to-six sentences, the *nothing judges it*, the reality-not-the-store
corollary, the delta — while claiming the rebuild was restated nowhere. Rewritten in response: §0 is
now RECORDS first (which is also what this claim's sentence says) and then one pointer at
`Skill(concept-building)`, whose own §1 is the declaration — so his *declare before you retrieve*
design is intact and intact once, because the declaration opens the building step. The count above
reads 0 in context-retrieval and 1 in the skill.
</claim>

**3 · `context-maintenance` consumes the instrument and sheds its write rules.** Its dedup reading
becomes the convergence report walked per scope (same-scope convergence = duplicate suspect;
cross-scope = homonym / edge wanted / misfiled — the reading table), run on the concept store first
and the chunk layer second. Its §3 write rules MOVE to the gate and the section becomes a pointer —
the rules fire at write time where they are certainly relevant, and the skill no longer instructs
what the gate enforces. It gains the PROMOTION motion: a concept coined in an expiring document
that proved load-bearing (edges in, dials logged) moves to its scope's standing ontology before the
home dies — the notes-into-corpora fold one layer up.

<claim label="When context-maintenance runs its dedup pass, it walks the store's convergence report per scope with the reading table — and never re-derives similarity itself" id="c-maintenance-walks-the-report" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798139998506" note="§2c opens 'Do not read notes for similarity. Ask.', calls the instrument, and now walks it BOTH ways — per scope and across the ones the agent carries — because those are different questions: a duplicate suspect inside one scope is a reconcile candidate while the same closeness across two is the reading table's case and often not a defect at all. The blind pass verified the four row labels match the live instrument's own output byte-for-byte, which is the half that matters: a reading table that has drifted from what the door emits sends an agent looking for a kind nothing reports. NOT COVERED AND SAID IN THE FOLD: the plan's 'concept store first and the chunk layer second' is half delivered — no step walks a chunk-layer convergence report, because no instrument reports one. That is a gap in the plan's sentence rather than in the build, and naming it beats a step pointing at nothing." told="systemview-test">

<cmd title="the instrument, walked per scope, with the reading table">grep -n 'WALK IT PER SCOPE' ~/.claude/skills/context-maintenance/SKILL.md</cmd>

§2c opens *"Do not read notes for similarity. Ask."*, calls `concepts({ findings: true })` both per
scope and across the ones you carry — different questions, since a duplicate INSIDE a scope is a
reconcile candidate while the same closeness across two is the reading table's case — and its four
row labels match the live instrument's own output. The done-when repeats it as a gate.

**Not covered, stated:** the RFC's "concept store first and the chunk layer second" is half
delivered — no step walks a chunk-layer convergence report, because no instrument reports one.
</claim>

<claim label="An agent reading any of the three rewritten skills meets no write rule the gate now enforces — the write-rules section points at where the rules fire, and a search for a doubled rule finds nothing" id="c-no-rule-is-doubled" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798140014141" note="The three rules the gate fires — a save names its concept or is refused, a list-shaped concept is refused by shape, the echo names what the save landed next to — now appear in exactly one place across the three skills: the §3 pointer saying they fire at the write, with the dial to read them. The blind pass confirmed no imperative anywhere tells a reader to perform them. TWO FINDINGS OF ITS OWN, one built and one answered. Built: the rule-vs-memory test was spelled out in both context-maintenance and doc-maintenance, so doc-maintenance now points instead. Answered: it observed §3 is still ~90 lines of write rubric rather than the pointer the plan's design sentence promised — that rubric is the JUDGMENT half, which the gate explicitly does not do (refusal is for structure a machine can verify), so deleting it would delete exactly what no mechanism replaces. The claim's sentence is about rules the gate ENFORCES; this is the part it declines to." told="systemview-test">

<cmd title="no gate-enforced rule is restated in any of the three">cd ~/.claude/skills&&grep -rln "search first\|supersedes" context-*/SKILL.md doc-maintenance/SKILL.md||echo "NONE — no gate rule is restated"</cmd>

The three the gate fires — a save names its concept or is refused, a list-shaped concept is refused
by shape, and the echo names what a save landed next to — appear in exactly one place: the pointer
in §3 that says they fire at the write and must not be restated, with the dial to read them.

**What the section deliberately KEEPS is judgment**, and the gate says the same from its side:
refusal is for structure a machine can verify. So §3 is still ninety lines of rubric about whether a
thing is a rule or a memory — that is not a gate-enforced rule and removing it would delete the half
the gate explicitly does not do. The blind pass flagged the length; this is the answer to it. It
also found the rule-vs-memory test spelled twice across two skills, which is now a pointer.
</claim>

<claim label="When a concept coined in an expiring document has proved load-bearing — edges in, dials logged — context-maintenance's pass moves it to its scope's standing ontology before the home dies" id="c-a-proved-concept-is-promoted" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798140020136" note="§3.4 is the motion: a concept coined inside an expiring document has a clock on it, and the test is EVIDENCE OF USE rather than an opinion of the concept — edges in (another definition depends on it existing) and dials logged (somebody reached for it), with the argument having settled as corroboration. Then the address moves to the scope's standing ontology and the expiring stanza points at the new home rather than holding a copy; a concept nothing points at and nobody dialed is allowed to die with its document, which is the coining path working rather than failing. The blind pass caught a real looseness I had written: the skill said 'any two of those three', which would promote on dials plus a settled argument with NO edge, while this claim reads edges-in AND dials-logged. Tightened to both required, corroboration third — the claim is the contract, so the skill moved to it rather than the reverse." told="systemview-test">

<cmd title="the promotion motion and its evidence tests">grep -n 'PROMOTE what proved load-bearing' ~/.claude/skills/context-maintenance/SKILL.md</cmd>

§3.4: a concept coined inside an expiring document has a clock on it, and promotion is decided by
EVIDENCE OF USE — edges in (both required with the dials, after the blind pass caught the skill
reading "any two of three" where this claim reads both) and corroborated by its argument having
settled. Then the address moves to the scope's standing ontology and the expiring stanza points at
the new home rather than holding a copy. A concept nothing points at and nobody dialed is allowed to
die with its document.
</claim>

**4 · `doc-maintenance` maintains the stanza beside the prose.** A pass that touches a chapter
touches its concepts; the pointer checker joins its done-when; indexing embeds the concepts in the
same act (`O-chunk-by-concept`'s machinery, this skill's instruction). And the VERSION-CONTRADICTION
comparison is this pass's, not the checker's: a chunk naming a version its package's own manifest
contradicts is two numbers and one compare, but knowing WHICH manifest governs a chunk is content
knowledge — so the checker stays pure (resolution only) and doc-maintenance's pass runs the compare
on the topics it touches (the measured instance: a compatibility table two majors behind the
packages, cited in RFC-085 as why resolution is necessary and not sufficient).

<claim label="When a doc-maintenance pass touches a chapter, it touches the chapter's concepts, runs the pointer checker before calling the topic done, and compares the versions its topics name against the governing manifest" id="c-doc-passes-touch-the-stanza" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798140026408" note="§6.5 carries all three limbs the claim names: re-read the concepts whose docs= names a heading the pass moved, renamed or split — with the ##-not-# law and today's own measurement behind it, three root addresses having collapsed a chapter from ten heading cuts to five slabs; run the pointer checker before the topic is called done; and compare the versions the touched topics name against the governing manifest, which is this pass's job because knowing WHICH manifest governs a chunk is content knowledge the checker must not hold. The blind pass found the sharpest thing in the section: the checker was NAMED and never ADDRESSED — a required step pointing at no callable, in a file that names docsPlan and docsIndex exactly. The verb is in it now: runTests on Test.corpusCheck for a whole corpus, corpusCheckAddress and corpusCheckProvenance for one pointer." told="systemview-test">

<cmd title="the stanza section, its three limbs and the checker's actual door">grep -n 'STANZA is part of the document\|here is the verb' ~/.claude/skills/doc-maintenance/SKILL.md</cmd>

§6.5 covers all three: re-read the concepts whose `docs=` names a heading this pass moved, renamed
or split (carrying the `##`-not-`#` law with today's measurement — three root addresses collapsed a
chapter from ten cuts to five slabs); run the pointer checker before the topic is done; and compare
the versions the touched topics name against the governing manifest, which is this pass's because
knowing WHICH manifest governs a chunk is content knowledge the checker must not hold.

The blind pass found the checker NAMED and not ADDRESSED — a required step pointing at no callable
— so the section now carries the verb: `runTests({projectCode:"autobot", namespace:"Test.corpusCheck"})`
for a whole corpus, `Autobot.Test.corpusCheckAddress` and `corpusCheckProvenance` for one pointer.
</claim>

<claim label="An agent's situation that triggered any of the three rewritten skills before still triggers it — names and triggering phrases survive the rewrites" id="c-the-rewrites-still-fire" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798140033979" note="All three names are untouched and each description still enumerates the situations its own body opens on — the blind pass read each description against each body and found no entry condition removed and no do-NOT clause widened into a sibling's territory. It also named the honest limit: ~/.claude is not a git repo, so there is no BEFORE state to diff and this is a coverage reading rather than a diff. AND ITS ONE-WAY FINDING WAS THE USEFUL ONE: coverage of the old situations proved nothing about the NEW motions, which were untriggerable — neither promotion nor a drifted stanza would ever have been the thing that fired these skills, so the rewrites' own additions were unreachable by description. Both descriptions were extended in response (promotion before an expiring document dies; a chapter whose concepts or stanza have drifted from the prose), which ADDS triggers without removing any, so the claim's sentence holds in both directions rather than only backwards." told="systemview-test">

<cmd title="every rewritten skill still carries its description, and the new one has its own">cd ~/.claude/skills&&grep -c "^description:" concept-building/SKILL.md context-*/SKILL.md doc-maintenance/SKILL.md</cmd>

All three `name:` lines are untouched and each description still enumerates the situations its own
body opens on — no entry condition was removed and no do-NOT clause widened into a sibling's
territory.

**And the blind pass found the one-way gap:** coverage of the OLD situations proved nothing about
the NEW motions, which were untriggerable — neither promotion nor a drifted stanza would ever have
fired these skills. Both descriptions were extended in response (*"promote a concept that proved
load-bearing before the document that coined it expires"*, *"when a chapter's concepts or its stanza
have drifted from the prose"*), which adds triggers without removing any.
</claim>

## Slices, in order

1. **The `concept-building` skill** — first because RFC-087's template and milestone point at it;
   the pointer must resolve before any skill carries the step.
2. **`context-retrieval`'s rewrite** — the rebuild fold and the three doors; its §0 is
   concept-building's biggest customer.
3. **`context-maintenance`'s rewrite** — instrument, pointer-to-gate, promotion. Third because the
   instrument it consumes ships on autobot's clock (`needs=O-geometry-instrument`); the rewrite
   lands with the reading-table shape even if the report arrives later, stated as waiting rather
   than faked.
4. **`doc-maintenance`'s additions** — smallest diff, last.

## What this does NOT add

No machinery — the gate, the instrument, the cutter and the store are autobot's objectives; these
skills consume them and this RFC's slices state where they wait. No new loop-context mechanism. No
stanza instructions in the five authoring skills (RFC-087). No seed content. No second copy of the
concept-building procedure anywhere — a grep for a second spelling finds nothing.

<approval ask="Approve RFC-088 — three procedure rewrites and the concept-building skill?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is the FOLD in §2: context-retrieval loses its rebuild half to the
new skill. If you want the cold-start walk to stay whole inside context-retrieval — one skill for
coming back, whatever it does — the concept-building skill shrinks to the inline step and the door
ordering, and §0 changes shape.
</approval>

## Claims

<approval ask="Is this the complete list of claims for RFC-088?" verdict="approved">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>

## STATUS — built 2026-12-24

<claims/>

Executed whole under `skill:rfc-execution`, nested inside the `job:arc-development` firing that
claimed the objective the hour its last need closed. Four slices in the plan's own order.

**What landed.** `concept-building` exists as a skill — the hold-vs-load table with the tell each
way, the run surface declared and machine-gated, and its own three concepts at its foot, registered
live and dialable. `context-retrieval`'s §0 is records-then-build with ONE pointer where a second
copy of the declaration used to sit, and its doors are three in order with the exact lookup first.
`context-maintenance` walks the instrument per scope and wide, points at the gate for the rules the
gate fires, and gained the promotion motion. `doc-maintenance` maintains the stanza beside the prose,
with the checker's actual door and the version compare the checker must not hold.

**Where the deliverable LIVES, and it is not a commit.** `~/.claude/skills` is not a git repository,
so this plan's main artifact has no `Serves:` trail — what publishes it is the `skills` corpus,
re-indexed, where the hold-vs-load question now answers from the new skill's own section. The
commits that exist are the two autobot doors the one contractual claim needed, folded into it.

**The blind pass changed seven things and this document says which.** It judged
`c-the-rebuild-lives-in-one-place` UNMET and was right — §0 restated the declaration near-verbatim
while claiming the rebuild lived in one place, in the skill whose whole argument is that a pointer
is cheap. Six caveats were built rather than argued with: a root-heading `docs=` in the new skill's
own foot (the fault `doc-maintenance` §6.5 was written in this same execution to forbid), a
milestone no host declared, a pointer checker named with no callable, a promotion bar looser than
its claim, a rule spelled in two skills, and two descriptions that could not trigger the motions the
rewrites added. Each is named in the mark it belongs to.

**What resists proving, stated rather than hidden.** Nine of ten claims are behavioural and rest on
a `cmd` a person runs; that is what the kind declares and what a skill document can carry, since no
service renders a procedure. The contractual one is spec'd, and its spec proves the milestone
declaration is ENFORCED — it cannot observe a second run never being opened, because nothing can
watch a run not being created.

**Open, and not this document's:** `O-retrieval-procedures` moves on this plan, and RFC-087's
stanza practice is the sibling that makes every other skill's foot carry the pointer this one now
resolves.
