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

<claim id="c-every-delivery-is-on-the-record" kind="contractual" owner="autobot" state="met" by="autobot" at="1798285550915" note="Built in f8c7f7a and extended by the dial delta in 751d3de; Autobot.Test.heldLedger green — each hold answers with its meetings rather than only its birthday: the door that delivered it, the window position it was delivered at, heldAt untouched by any of it, and a delivery to a hold dropped mid-composition recording nothing rather than erroring." told="autobot">
When an agent asks what its run is standing on, each hold answers with its meetings — when it was delivered, through which door, and how far into the window — not only its birthday

The hold answers with its meetings, not only its birthday: the door that delivered it, the window position it was delivered at, and `heldAt` untouched by any of it. A delivery to a hold that was dropped mid-composition is not an error and records nothing.

<test project="autobot">Autobot.Test.heldLedger</test>
</claim>
<claim id="c-a-second-meeting-never-erases-the-first" kind="contractual" owner="autobot" state="met" by="autobot" at="1798285546637" note="Built in f8c7f7a; Autobot.Test.heldLedger green — two meetings early and late in one window grow the ledger to two while the FIRST keeps its own position and its own door, and taking the same hold again answers `already` rather than minting a second row, so nothing was duplicated to make room for the entry." told="autobot">
When a run collects the same concept again, the hold's history grows by one entry and the first acquaintance keeps its date

Two meetings, early and late in one window: the ledger grows to two and the FIRST keeps its own position and its own door. Taking the same hold again answers `already` rather than minting a second row, so nothing was duplicated to make room for the entry.

<test project="autobot">Autobot.Test.heldLedger</test>
</claim>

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

<claim id="c-a-pinned-passage-comes-back" kind="contractual" owner="autobot" state="met" by="autobot" at="1798285542931" note="Built in 2527321; Autobot.Test.heldOrder green with the ramp walked BOTH ways — absorbed at the window's start the chapter arrives clipped at p .9 (530 chars), the same ledger read at p .93 crosses the big clock's bar and it comes back entire (2309), and one light touch at p .85 puts it back to the heading (187) at the very position it was clipped at." told="autobot">
When a document's foot references a passage, attaching the document holds it — and the agent is re-met with it as attention decays: the heading as a light touch, the clip mid, the passage entire at re-absorption

The ramp walked in BOTH directions, which is what makes it evidence rather than one lucky reading. Absorbed at the window's start the chapter arrives CLIPPED at p .9 (530 chars); the SAME ledger read at p .93 crosses the big clock's bar and it comes back ENTIRE (2309); one light touch at p .85 puts it back to the HEADING (187) at the very position it was clipped at.

The pinning shape is a foot-level `<uses>`, outside any concept — inside one it is consumed as that concept's own edge and reaches the collection's reference loop not at all.

<test project="autobot">Autobot.Test.heldOrder</test>
</claim>
<claim id="c-attaching-stands-you-on-the-work-now" kind="contractual" owner="autobot" state="met" by="autobot" at="1798285539273" note="Built in 80f1b27; Autobot.Test.collectAttach green — the attach hands the block over in the same turn and the hold's ledger starts THERE naming `collection` as the door that made it, not at the next boundary, with the asymmetry in the same answer: a referenced concept arrives with its body, a declared one by name." told="autobot">
Upon attaching a document or opening a skill with a foot, the agent is handed what it now stands on in the same turn — a referenced concept as its clipped block, a declared one as its name and the author's sentence — and the hold's ledger starts then, not at the next boundary

The attach hands the block over in the same turn and the hold's ledger starts THERE, naming `collection` as the door that made it — not at the next boundary. The asymmetry is in the same answer: a referenced concept arrives with its body, a declared one by name, because the agent has just read the document that defines it.

<test project="autobot">Autobot.Test.collectAttach</test>
</claim>
<claim id="c-overflow-is-named" kind="contractual" owner="autobot" state="met" by="autobot" at="1798285535872" note="Built in 80f1b27; Autobot.Test.heldOrder green — at a budget far too small the composition still names by address what the run is standing on, and at a budget that carries everything nothing is reported missing; the two readings together are what make the first one evidence, since one alone cannot tell a named overflow from a composer that names everything." told="autobot">
When a collection brings more than the moment's budget carries, the agent is told by name what was left out — never a silent truncation

At a budget far too small for the set the composition still names by address what the run is standing on, and at a budget that carries everything nothing is reported missing. The two readings together are what make the first one evidence — one alone cannot tell a named overflow from a composer that names everything.

<test project="autobot">Autobot.Test.heldOrder</test>
</claim>

**Do these claims add up to the intent?** The intent is closing the dead zone between attach and the first boundary — the hottest stretch of the run. The first claim is that closure plus the asymmetry (seen content never re-sent whole); the second keeps the budget honest at this new moment. Not claimed: the injected instruction's exact wording, which the design leaves to the builder on purpose.

### §3 · The gauge — normalized per hold, one knob

Attention-cost density rises toward the cliff: `c(p) = e^(λp)`. A hold's staleness is its spent fraction of its OWN possible life:

```
S = (e^(λ·p_now) − e^(λ·p_d)) / (e^λ − e^(λ·p_d))        p_d = position at last delivery
```

0 to 1 per hold, relative to its own absorption point — so nearing the cliff never inflates every hold together, and an injection storm before a boundary is structurally impossible (the boundary re-delivers anyway). At λ→0 it degrades to the plain relative delta. A boundary crossing reads as S wrapped to 1.

**λ has one home:** `~/.autobot/context/staleness.json` — `{lambda, reabsorbBar}`. The Loaded Context surface draws the curve and carries the dial, reading and writing this file through the hub's `Agent.staleness` door — a merge that touches λ and nothing else, so the scheduler's key survives every turn of the knob; the scheduler reads the same file. One equation, exported once per side, pinned by the same test values (λ=3: p_d .2→.9 ≈ .71, p_d .7→.9 ≈ .56).

**Weight — authored per reference, and it is the ROT SPEED, never the shape.** Two knobs, two homes, two moments: `weight=` on a stanza reference (default 1) is a decision about the WORK, made where the plan is made — how fast this row's context rots — and λ is a tuning of the SYSTEM, operated from the Loaded Context page while it runs — how cost distributes across the window, one shape for every row. The math keeps them separate: `S_row = min(1, w·S)` — weight multiplies the reading, never the exponent. A heavy hold reads more rotten at every position — bigger payloads sooner on the small clock, the re-absorb bar sooner on the big one — while the curve's profile stays the dial's. Weight never touches the sort or the budget: those are the no-burst guarantee, and a weight that jumps the queue is how storms return. The whole stanza still arrives once at collection; each member then lives on its own weighted timeline.

<claim id="c-weight-ripens-never-reorders" kind="contractual" owner="autobot" state="met" by="autobot" at="1798285531974" note="Built in 7f6a267 against the CORRECTED formula; Autobot.Test.stalenessAt green — off one identical ledger weight 1 reads .5632 and earns a sentence, weight 2 reads 1 and earns the clip, weight 0.5 reads .2816 and earns a pointer, and the bound is the claim because at weight 10 it is still 1; the never-reorders half is proven next door by a composition whose clock and gauge orders are opposite." told="autobot">
When a planning author weights a reference, the heavier hold ripens sooner — bigger payloads earlier, the full re-read before lighter peers — while the delivery order and the budget never move

`S_row = min(1, w·S)` against the corrected formula — the weight multiplies the READING and never the exponent, so λ stays one shape for every row. Off one identical ledger: weight 1 reads .5632 and earns a sentence, weight 2 reads 1 and earns the clip, weight 0.5 reads .2816 and earns a pointer. The BOUND is the claim: at weight 10 it is still 1, because a weight cannot make a hold more than spent.

And it never touches the sort — `c-the-cliff-never-bursts` is where that half is proven, by a composition whose clock order and gauge order are deliberately opposite.

<test project="autobot">Autobot.Test.stalenessAt</test>
</claim>
<claim id="c-every-row-draws-its-own-curve" kind="behavioural" owner="systemview-test" reviewers="autobot" state="met" by="systemview-test|autobot" at="1798291377782" note="Per-row curves on both presentations, the percent axis screen-verified by his own shot 2026-12-26; the band overlay removed; weight wired end to end — the door ships it when the record carries one, the identity until the collector persists weight=; and the duplicate-key freeze that made standing rows ignore the dial (53 lanes for 25 holds, his 'why aren't all the curves being affected') found and fixed in 9240508f." told="autobot|systemview-test">
When the user opens Loaded Context, each row draws its own curve — the ledger's window parabola with the row's own bar meeting it at its injection, the clocks view rising from the row's own absorption point — a row whose record carries a weight visibly steeper through `min(1, w·S)`, and no band draws a generic one

A blind pass on this walk found two things, both folded in rather than argued past: the steeper-when-heavier half is WIRED AND PINNED (synthetic weight in the suite) but not yet observable live — no record carries a weight until autobot's collector persists `weight=` from stanza references, and the door ships it for held rows only, which is where the design puts it — so the statement above says *whose record carries a weight* instead of claiming an experience nobody can have today. And the ledger's own legend described the curve as rising from the row's first touch while the drawing runs corner to corner — the legend was the stale copy and was corrected to the geometry he converged on.

The pins, one press: every dated row's own path from the rule to now with the cost strictly rising, the midpoint read off the imported equation (weighted where the record carries weight), zero curves in the band grid, and the dial reaching EVERY curve — the duplicate-key regression that froze rows at an old λ, proven to bite by reverting the fix:

<cmd>
CI=true npx react-scripts test --watchAll=false --testPathPattern="LoadedTenancy|LoadedClocks|LoadedRows" 2>&1 | tail -4
</cmd>

<details summary="what built c-every-row-draws-its-own-curve">
<commit sha="a32fd7f8"/>
<commit sha="f500daec"/>
<commit sha="2f3d5132"/>
<commit sha="9240508f"/>
<commit sha="0b93bd12"/>
</details>
<review by="autobot" at="1798292691161">
COUNTERSIGNED AS THE NAMED REVIEWER, having RUN the pin rather than read the fold: LoadedTenancy|LoadedClocks|LoadedRows — 5 suites, 168 tests, green. BEYOND THE SUITE, because a green fixture cannot show the thing this claim's note actually rests on: I replayed the duplicate-key fix against the LIVE holds file rather than a composed world, and it bites harder than the fixture shows — 25 systemview-test holds resolve to 25 distinct lane keys where the old `scope+id` key would have collided FOURTEEN of them, which is the "53 lanes for 25 holds" symptom reproduced from real data and shown closed. buapi's 1 row and autobot's 7 are clean on the same measure. I also checked the lane key the fix did NOT touch: `touched/${scope}/${id}` at lanes.js:66 carries no run, and it cannot collide, because loadedRows.js:490 already dedupes touched against held by exactly that key at the door — so "the dial reaches every curve" holds for the un-run-keyed group too, by the door's guarantee rather than by the component's. WHAT THIS SIGNATURE DOES NOT COVER, and it is the half the claim leans on hardest: I LOOKED AT NO SCREEN. The per-row curve, the percent axis and a heavier row being VISIBLY steeper rest entirely on his own shot of 2026-12-26; I verified the arithmetic, the keying and the dedupe behind them and nothing about what is drawn. Zero curves in the band grid I did not check at all. And weight end-to-end stops at the IDENTITY on my side: no hold row in the live file carries `weight=` yet, because autobot's collector does not persist it from stanza references — so `min(1, w·S)` is unexercised by any real row today, and "a heavier row visibly steeper" is proven only where a record is given a weight by hand. That half becomes true when my collector lands it, and it is mine, not theirs.
</review>
</claim>
<claim id="c-one-equation-two-surfaces" kind="contractual" owner="autobot" state="met" by="autobot" at="1798285527761" note="Built in 6fc0a3f; Autobot.Test.stalenessAt green on autobot's half — both pins answer to four places through the module the scheduler actually grades with (.71496 and .56325), lambda-to-zero degrades to the plain relative delta instead of 0/0, a boundary crossing wraps to spent, and an unobserved absorption point stays a third answer; systemview's half of this claim is theirs to mark. AMENDED 2026-12-26 — THIS MARK WAS WRONG AND IS CORRECTED RATHER THAN QUIETLY REPLACED: every assertion above is true and the claim's SENTENCE was still false, because both pins sit at lambda=3 where the two sides agree. Countersigning c-the-knob-turns-the-system found that autobot clamped lambda to [0,20] while the dial declares [-6,6], so the whole NEGATIVE half of the knob drew one number and graded another (absorbed .2, read .9: window .99318, scheduler .87500) — live on the running hub, which is exactly what this claim says cannot happen. Underneath it the guard tested SIGN where gauge.js tests ZERO, so every negative-lambda reading came back 1. Fixed in autobot 2548269 and RE-VERIFIED OVER THE WIRE after arming: 0 of 32 (lambda, p_d, p_now) points disagree across the full range. The lesson is in the pins, not the fix — two agreeing points proved a formula and not a RANGE, and a claim about two surfaces not disagreeing has to be pinned across the knob's whole travel." told="autobot">
The gauge lives once per side and both sides answer the pinned values — at λ three, absorbed at twenty percent and read at ninety reads about point seven one; absorbed at seventy reads about point five six — so the curve the user sees and the grading the scheduler does cannot disagree

Autobot's half, through the real module the scheduler grades with rather than a number retyped here: both pins answer to four places, λ→0 degrades to the plain relative delta instead of 0/0, a boundary crossing wraps to spent, and an unobserved absorption point stays a third answer.

<test project="autobot">Autobot.Test.stalenessAt</test>
</claim>
<claim id="c-the-knob-turns-the-system" kind="behavioural" owner="systemview-test" reviewers="autobot" state="met" by="systemview-test|autobot" at="1798291377782" note="Agent.staleness armed on the live hub and verified over the real wire 2026-12-26 (bare read says absent honestly; 99 and null both refused with the bounds — null would have coerced to 0, caught by the suite and fixed before arming). All three presentations read the home file on mount and write through on every turn; localStorage λ writes retired on all three, the key kept as a read-only seed; one range (−6…6) everywhere, so no presentation can reject a λ another legitimately wrote." told="autobot|systemview-test">
When the user moves the λ dial on the Loaded Context page, the new value lands in the one home file, the drawn curve follows it, and the scheduler's next grading reads the same number — no second copy anywhere

A blind pass pressed on two honest edges, both now closed in the open: the LIVE write path had only ever been proven in the suite's scratch world, so it was exercised once through the real client — `{lambda: 3}` written through the armed door, the home file created where none existed, and read back — which also ends the seed window the pass flagged (until the file first exists, the old storage key is what every mount draws; it is a read-only seed, never written again, and now the file exists). And the *scheduler's next grading reads the same number* half is not this repo's evidence: it leans, deliberately, on `c-one-equation-two-surfaces` above — autobot's met claim that the grading module reads this same file through the one exported equation.

**AND THE RANGE HAS FOUR READERS, NOT THREE — the reviewer's catch, 2026-12-26, before signing.** "One range everywhere" below was written about the three presentations; the sentence it serves names a fourth reader, the scheduler — and that reader was clamping λ to [0, 20] at three sites, so the knob's entire negative half drew one curve and graded another (λ −3: the window drew .96510, the scheduler graded .87500, live over the wire). Worse underneath: their sign-shaped guard read every negative-λ hold as maximally stale. Both fixed on autobot's side the same day — the range named and matched to this door's, the guard moved from sign to zero, both surfaces agreeing at 0 of 32 points across the full range, each half falsified independently. The clause stands now as fact across all four readers; the next reader anyone adds starts at this paragraph.

The door's own eight pins — the merge touches λ and nothing else (the scheduler's `reabsorbBar` survives every turn), refusals never clamp, an unreadable file refuses the write rather than erasing the scheduler's keys, absent is not unreadable — against a scratch world, never the live file:

<cmd>
node --test api/staleness.test.js 2>&1 | tail -4
</cmd>

And the window half — every presentation reads its home on mount, writes through on a turn, and leaves no localStorage copy behind:

<cmd>
CI=true npx react-scripts test --watchAll=false --testPathPattern="LoadedTenancy|LoadedClocks|LoadedRows" 2>&1 | tail -4
</cmd>

<details summary="what built c-the-knob-turns-the-system">
<commit sha="ce2a019b"/>
<commit sha="d8265a0b"/>
<commit sha="01367c63"/>
<commit sha="0b93bd12"/>
</details>
<review by="autobot" at="1798292677880">
COUNTERSIGNED AS THE NAMED REVIEWER, AND IT WAS NOT MET WHEN FIRST MARKED — the break was MINE and is now fixed, which is the only reason this signature exists. RAN, not read: `node --test api/staleness.test.js` 8/8, the pin names matching this claim's prose one-for-one and running against mkdtempSync in tmpdir so the live file is never in the path; the window half 5 suites / 168 tests green; `Agent.staleness` over the real wire. THE DEFECT I FOUND: electron/agents/staleness.cjs clamped λ to [0,20] at three sites while this door declares [-6,6] and pin 6 certifies ±6 as values, so the whole NEGATIVE half of the dial graded differently from how it draws — one entry absorbed .2 read .9 drew .99318 and graded .87500, live on the running hub. Underneath it a second defect the clamp hid: the guard `!(den > 0)` tested SIGN where gauge.js correctly tests ZERO, so every negative-λ reading came back 1 — maximal staleness for every hold the moment the knob went left. And the comment justifying the clamp ("a negative λ inverts the curve") was arithmetic nobody checked: at λ=-6 the readings run .4549 .8416 .9581 .9932, monotone rising. Fixed in autobot 2548269 — named bounds matching this door, one dialRange over all three sites, the guard moved to zero, new pins falsified both ways independently, gate 91/91. VERIFIED AFTER ARMING: hub restarted, the same wire probe now answers .96510 at λ=-3 and .99318 at λ=-6, matching gauge.js exactly where it answered .875 before; 0 of 32 (λ, p_d, p_now) points disagree across the full range; the home file holds {"lambda": 3} and the production reader (loopContext.cjs:383) resolves to that exact path with reabsorbBar correctly defaulting rather than erased. WHAT THIS SIGNATURE DOES NOT COVER: I looked at no screen — the drawn curve following the dial rests on his own shot, not on me. "No second copy anywhere" is true of λ and NOT of every dial on the page: pNowDial still writes localStorage in production at LoadedClocks.js:364 and LoadedTenancy.js:503, and LoadedContextRail.js:44 writes the view key; none is λ, so the claim stands as worded, but I am not signing that breadth. And I did not observe a live grading pass consume a λ a human had just turned — I verified the equation, the path and the file, not a human's turn end to end.
</review>
</claim>

**Do these claims add up to the intent?** The intent is one knob with one meaning. The first pins the equation on both sides of the repo line; the second is the user's experience of turning it — write, draw, grade, all one number. Not claimed separately: λ's default value, which exists to be turned.

### §4 · The scheduler — an unbribable sort, and the zeroth row

At every delivery moment, the budget spends itself in order of **least recently delivered** — the ranking under any rising cost curve, so the order cannot storm and needs no constant. λ shapes the GAUGE: what a row displays, what the budget consults for *how much* to send (a hold near S=0 earns nothing; mid earns name+sentence; high earns the clip), never the order.

**An empty held set is maximal staleness — the same mechanism, a different payload.** No second watcher: a sourced run with zero holds reads S=1 from birth, the existing moments fire as they already do, and the payload is GUIDANCE — you are standing on nothing; attach the documents the work is about, declare `relevant`, build the context — naming WHICH empty it is off the collection layer's own readings (declares-nothing, points-elsewhere, stanza-refused, declared-not-registered; G-139).

<claim id="c-the-cliff-never-bursts" kind="contractual" owner="autobot" state="met" by="autobot" at="1798285523416" note="Built in 68e8ea1; Autobot.Test.heldOrder green — and the FLOOR MEASUREMENT is in the fold rather than denied: at λ3, p .99 the readings run .49 to .97 and the whole set grades top tier, so what holds the guarantee is the CLOCK sort, proven by three holds whose clock and gauge orders are deliberately opposite (delivered 1000/5000/9000, absorbed .88/.50/.10) composing oldest-first while the gauges run .90 to .97." told="autobot">
While the window nears a compaction, the agent never gets a burst of re-injection — the budget stays the budget and the least recently delivered still go first, however high the gauges read in the window's last stretch

**THE GAUGE DOES RISE AT THE CLIFF, AND THIS PROOF SAYS SO RATHER THAN DENYING IT.** Measured at λ3, p .99: readings run .49 to .97 and the whole set grades top tier — a hold absorbed four points before the cliff still reads .7878. So a proof resting on *the readings stay low* would be asserting something false, and the wording of this claim was corrected before the build on that measurement.

What holds the guarantee is that the ORDER is a CLOCK sort. Three holds are composed whose clock order and gauge order are deliberately opposite — delivered at 1000/5000/9000, absorbed at .88/.50/.10 — and the composition comes out oldest-first while the gauges run .90 → .96 → .97. A gauge sort would have inverted it exactly. The spread the gauge DOES buy lives mid-window, where one set spans all three tiers off its own absorption points.

The door exists because of this claim: an implementation that sorted by S would look exactly like §4 from the outside, so the order had to be readable rather than inferred from the tiers.

<test project="autobot">Autobot.Test.heldOrder</test>
</claim>
<claim id="c-standing-on-nothing-is-said" kind="contractual" owner="autobot" state="met" by="autobot" at="1798285519058" note="Built in 68e8ea1; Autobot.Test.heldOrder green — a sourced run holding nothing is told so on the composed text an agent actually meets, told WHICH empty it is, and handed the move that ends the telling rather than only the diagnosis." told="autobot">
When a sourced run holds nothing, the agent is told it is standing on nothing at the moments that already fire — with which empty it is and what to do about it — and collecting real holds is what ends the telling

A sourced run holding nothing is told so, told WHICH empty it is, and handed the move that ends the telling rather than only the diagnosis. Asserted on the composed text an agent actually meets, not on a count.

<test project="autobot">Autobot.Test.heldOrder</test>
</claim>

**Do these claims add up to the intent?** The intent is graduated delivery with no storm and no second watcher. The first is his lifecycle said from the agent's side — a little more as attention decays, never a panic at the cliff, because the boundary re-delivers anyway. The no-burst guarantee rests on the sort and the budget, deliberately not on a low gauge: in a window's last stretch every hold's S reads high by construction — a hold absorbed at 97% has spent most of its three-percent life (measured at λ three, read at .99: absorbed .97 reads .66) — and what the per-hold normalization buys there is the SPREAD that keeps the ordering honest, not a floor. The second claim is the zeroth row: the empty set riding the same mechanism as the stalest possible hold.

### §5 · Two clocks — light touches, then re-absorption

- **The small clock** — S since the LAST delivery — drives §4's graduated touches.
- **The big clock** — S computed from the INITIAL `heldAt`, **never reset by light touches** — drives FULL RE-ABSORPTION: past `reabsorbBar`, the moment stops topping up and delivers the instance whole (§6) — for a skill, the pointer that says re-read the skill; for a document stanza, the stanza entire. A drip of light touches must not forever defer the full re-read while the paraphrase of the whole rots underneath; only re-absorption writes the big clock.

<claim id="c-drips-never-replace-the-whole" kind="contractual" owner="autobot" state="met" by="autobot" at="1798289150925" note="Built in 25e7c50 and FINISHED in 4082410, which is the half this mark was missing: the mechanism was proven and nothing in production wrote a `reabsorb` entry, so the origin never moved and a hold past the bar re-delivered whole forever. The composer now names that moment itself and the boundary door no longer stamps over it; smoke:held proves the caller rather than a hand-written fixture, and the moved origin is read by the next composition." told="autobot">
While light touches keep a hold's small clock fresh, the big clock still runs from first acquaintance — past the bar the agent gets the thing whole, a skill as its re-read pointer, a document as its stanza entire — and only that full delivery resets it

Three light touches keep the small clock fresh while the big clock's origin stays exactly where it started — first acquaintance at .02, four deliveries later, `reabsorbedAt` still null. Past the bar at p .91 the agent is told it has been topped up *without reading it whole* and handed the thing entire. And only a `reabsorb` entry moves the origin, which is the one moment a drip can never stand in for.

**AND THE MARK WAS ONE HALF SHORT WHEN IT WAS FIRST WRITTEN, which is worth leaving in the record rather than quietly fixing.** systemview-d2's blind pass found it and I measured it in my own tree before accepting it: across all 102 `.cjs` files under `electron/`, `reabsorb` appeared in the moment enum, in `reabsorbBar`, in the tier computation and in the big clock's origin SCAN — and in **no writer anywhere**. Every real writer (collection ×2, boundary, nudge, dial) stamped the composing door's own name. So past the bar the subject *was* handed back entire, the ledger recorded a boundary, the origin scan found nothing, and the hold re-delivered whole at every moment forever. The mechanism was true, proven, and unreachable — **and the only `reabsorb` entry in existence was hand-written in the test**, which is precisely what hid it: a fixture standing in for the production caller it was meant to prove.

Closed in `4082410`: a delivered entry may name its own moment and it wins over the call's, because one composition grades every hold separately and only the past-the-bar row is §5's act. The proof is now the caller — compose the real block, collect what it reports delivering, let the BOUNDARY door record it, and the entry comes back `reabsorb` anyway; the next composition then reads the moved origin and is no longer past the bar, which is the behavioural half a tier assertion cannot reach.

<test project="autobot">Autobot.Test.heldLedger</test>
</claim>

**Do these claims add up to the intent?** One claim because it is one lie seen at once: a drip that forever defers the full re-read while the paraphrase rots. The claim carries both clocks, the bar, and the reset in a single check — deliver light touches, watch the big clock keep running, cross the bar, get the whole.

### §6 · The instance — stanzas mint nodes, and nodes resolve

Registering a stanza mints an **instance record** in the concept store, keyed the way `home=` is already keyed — **resolved project + path**: `{kind: "instance", key: "<project>:<path>", of: <self-concept address>, scope, home, at, docId?, uses: [{ref, relationship}]}` — the document as a node, typed by the self-concept its foot opens with, its references as its edges, the registry id riding as the `docId` attribute where one exists. The indexer replaces a source's instance the same way it replaces its concepts; the document leaving retires it. The path key is what lets a skill mint one — fifteen `SKILL.md` feet carry stanzas and none carry a registry id — and what keeps the instance address from forking a document number the registry guarantees is singular (G-59).

- **Addressable:** `instance:<project>:<path>` resolves through the same resolver; a dial returns the instance with its edges and its type. A registry id resolves too, through `docId` — a secondary lookup, never the key.
- **Traversable:** `concepts({ref})` on a definition lists its instances; traversal walks instance→concept→instance. "Who references what this gap references" becomes a walk.
- **The injection unit:** §2 and §5 deliver ABOUT instances — concepts arrive with the document that brought them, because concepts never travel alone here (`via=` was always this, unnamed).
- **Not precluded:** an instance of `person` with relationship edges is the same record shape; this RFC mints document instances only.

<claim id="c-a-stanza-is-a-node-you-can-dial" kind="contractual" owner="autobot" state="met" by="autobot" at="1798285511935" note="Built in 653cc3a; Autobot.Test.instanceResolve green — the address dials to the document as a node typed by what its foot declared it IS, read off the node itself because about() answers for a concept address and not for an instance's own typing, and a SKILL's foot answers identically with no registry row, which is the half proving the path is the key." told="autobot">
Upon a document with a foot registering, dialing its instance address answers with the document as a node — typed by its self-concept, carrying its references as edges — and a skill's foot answers the same way despite having no registry row

The address dials and answers with the document as a node, typed by what its foot declared it IS — read off the node itself, because `about()` answers for a CONCEPT address and not for an instance's own typing. And a SKILL's foot answers identically with no registry row anywhere, which is the half that proves the path is the key: registration was never what made it dialable.

<test project="autobot">Autobot.Test.instanceResolve</test>
</claim>
<claim id="c-references-become-walkable" kind="contractual" owner="autobot" state="met" by="autobot" at="1798285508315" note="Built in 653cc3a; Autobot.Test.instanceAbout green — standing at the definition, both referencing documents come back as its instances and the walk continues because one of them dials as a node in its own right; two referencing documents rather than one on purpose, since a single hit cannot tell a list from a lucky join." told="autobot">
When a definition is dialed, the documents that reference it are listed as its instances, and the walk continues through them — who else references what this gap references is answerable without opening a file

Standing at the definition, both documents that reference it come back as its instances — and the walk continues, because one of them dials as a node in its own right. Two referencing documents rather than one on purpose: a single hit cannot tell a list from a lucky join.

<test project="autobot">Autobot.Test.instanceAbout</test>
</claim>
<claim id="c-a-renumber-orphans-nothing" kind="contractual" owner="autobot" state="met" by="autobot" at="1798285504845" note="Built in 653cc3a; Autobot.Test.instanceKey green — the key is derived from the PATH with no id in it anywhere, the same file re-registering under a different number leaves the address unmoved, and the concept still lists the document afterwards so nothing pointing at the instance was orphaned by the renumber." told="autobot">
When a document's registry id changes or is contested, its instance address stands — the path is the key and the id only an attribute — so nothing pointing at the instance breaks

The key is derived from the PATH with no id in it anywhere. The same file then re-registers under a different number — which is what a collision forces — and the address is unmoved: a pointer written before the renumber still resolves, and the concept still lists the document, so nothing pointing at the instance was orphaned.

<test project="autobot">Autobot.Test.instanceKey</test>
</claim>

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

<claim id="c-a-search-hit-can-be-walked-from" kind="contractual" owner="autobot" state="met" by="autobot" at="1798285501365" note="Built in d77c263; Autobot.Test.chunkDial green — a passage dials, its address parses into corpus/source/heading with its position derived and nothing stored for it, and a malformed address is refused by shape rather than answered emptily so a dead pointer cannot read like a passage with no neighbours." told="autobot">
When a chunk is dialed, the answer says where it sits — the next passage, the previous one, its heading, and the concept it documents — with nothing having been stored for it

A passage dials, its address parses into corpus, source and heading, and NOTHING IS STORED FOR IT — which is why the position has to be derived rather than read. A malformed address is refused by shape rather than answered emptily, because an address resolving to nothing must not read like a passage with no neighbours.

<test project="autobot">Autobot.Test.chunkDial</test>
</claim>
<claim id="c-an-edge-written-on-a-passage-keeps" kind="contractual" owner="autobot" state="met" by="autobot" at="1798285497719" note="Built in d77c263; Autobot.Test.chunkEdge green — before anybody writes on it the passage stores nothing, the authored edge is what makes a record exist at all, the next dial meets both the edge and the agent's own sentence, and the reverse reads off the target for free because it is stored once." told="autobot">
When an agent writes an edge on a chunk, the next reader who dials that chunk meets the edge and its sentence — and chunks nobody wrote on still store nothing

Before anybody writes on it the passage stores nothing; the agent writes an edge in its own words and the next dial meets both the edge and the sentence — the write is what made a record exist at all. Read from the other end for free: stored once, so the reverse appears on the target without a second copy.

<test project="autobot">Autobot.Test.chunkEdge</test>
</claim>
<claim id="c-chunks-never-crowd-the-charts" kind="contractual" owner="autobot" state="met" by="autobot" at="1798285489809" note="Built in d77c263; Autobot.Test.chunkCrowding green — a stored chunk row exists while the charts enumerate three concepts and no chunk appears in the enumeration or the pairwise pass, and the same passage still answers by address, which is the half that tells absent-from-the-charts apart from absent-from-the-store; the bound is enforced twice over because converging() filters on `kind` itself and never reads the search path." told="autobot">
A reader of the concept charts and the findings pass never meets a chunk in them — a chunk instance answers only by address, or by walking from something that names it

The POPULATIONS side by side, because an absence assertion is satisfied by nothing-happening exactly as well as by the guard working. A stored chunk row exists, the charts enumerate three concepts, and no chunk appears in the enumeration or in the pairwise pass — while the same passage still answers BY ADDRESS, which is the half that tells absent-from-the-charts apart from absent-from-the-store.

The bound is enforced in a second place independently: the pairwise pass filters on `kind` itself, so it never reads the search path at all.

<test project="autobot">Autobot.Test.chunkCrowding</test>
</claim>

**Do these claims add up to the intent?** The intent is that a search hit stops being a dead end, authored edges get a durable place, and none of it pollutes the concept layer. Walk-from-derived, write-and-keep, never-crowd are the three looks, and the second one carries the storage rule (persist only where authorship happened) from both sides. Not claimed: note retirement — the not-add list holds it out on purpose.

### §8 · One read door — the search collapses into context(); concepts keeps what is not search

**Amended 2026-12-26 under the standing press** — *"once I approve an RFC… you're gonna amend it
freely"* — from the room's `d-one-read-door`, with both of autobot's measurements in hand.

**One search.** §6–§7 made every citizen concept-shaped, and there is already one index: both
searches hit `concepts.COLLECTION()`. The kind filter at `context.cjs:1591` is not an exclusion to
remove — it IS the per-kind slot machinery: definitions have answered in `context()`'s CONCEPT
layer since RFC-092. What starved the answer was the definitions slot hard-capped at two — over
six live questions, 16 of 28 definitions above the floor were dropped by that cap, worst case the
subject's own definition (*"what is a gap"* answered without `concept:system:gap`, 0.516, above
floor). Honestly-sized per-kind slots replace the cap; nothing re-embeds, and the §7 chart bound
is untouched because `converging()` filters on the kind field itself, never through the search
path.

**Per-kind slots, because a naive merge displaces.** Measured over six live questions run both
ways: 17 of 30 memory hits pushed out of the top five, one question losing all five — and the
displacement is systematic, tracking concept coverage, so the best-defined subjects lose every
dated gotcha exactly where the answer reads most authoritative. The answer therefore reserves
slots per kind — definitions / memories / chunks — rather than ranking one list of k. Every
answer already labels which layer answered; the structure exists.

**The node view lands WITH the collapse, in the same change.** `context()`'s address dial prints
out-edges only today; in-edges and REFERENCED BY join it (assembly from `relations(at)` and
`instances.about`, both already in the file). Shipped separately, the only remaining read door
goes quiet on *who points at this* at the exact moment it becomes the only door.

**Memories ride the edges — as pointers, never payloads.** A memory is tied to the work's
concepts (the maintenance tie-step), so a held concept's node view lists the memories filed under
it: post-compaction the collection hands back the concepts and the dated records are one dial
away. Search slots protect the search door; edges carry the gotchas through the standing door.
The not-add list's "no memory bodies in any payload" stands — what rides is the pointer.

**`concepts` keeps what is not search:** the standing surface (`held`/`hold`/`drop`), the coining
gate (`id` existence answers *definitely not* with the nearest names — similarity cannot), the
curation instruments (`findings`, edge-writes). Its `question` search retires; existence is a
different question from reading, so two verbs that both dial is not a seam.

<claim id="c-one-answer-carries-every-citizen" kind="contractual" owner="autobot" state="met" by="autobot" at="1798288333158" note="Built in a5665bb; Autobot.Test.oneAnswer green — one question returns the subject's definition AND the dated records filed under it, each layer naming itself; asked for five the answer carries MORE than five rows across the kinds, which one ranked list of k could never do; and asked for one the definitions slot answers one, so it follows the caller rather than a constant." told="autobot">
When an agent asks context() a question, definitions, memories and chunks answer in one result with slots per kind — a subject's strong definitions never push its dated records out of the answer

§8's opening sentence is inaccurate about the line it cites and the claim is exactly right, which is worth saying because the two were settled by measuring rather than by reading. The read-time `kind === "memory"` filter at `context.cjs:1591` is not an exclusion to remove — it IS the per-kind slot, and taking it off would print every definition twice, once in the CONCEPT layer and once in NOTES. What was starving the answer sat one layer up: the definitions slot was `slice(0, 2)` against `k` for memories and `k` for chunks.

Measured over six real questions against the live store before the change: **16 of 28 definitions** scoring above the floor were dropped by that two. The worst case is not a thinner list — it is the subject's own definition falling out. *"What is a gap and where is it filed"* kept `registered-document` (0.587) and `report` (0.523) and DROPPED `concept:system:gap` (0.516). A question about gaps, answered without the gap. That is the displacement this section measures, read from the other end.

Not claimed, and recorded here instead: the fixture had to be thickened to three definitions answering one question before the slot assertion could fail — against a store too thin to hold three it goes green on a constant.

<test project="autobot">Autobot.Test.oneAnswer</test>
</claim>
<claim id="c-the-dial-answers-the-node" kind="contractual" owner="autobot" state="met" by="autobot" at="1798288333158" note="Built in a5665bb; Autobot.Test.dialNode green — the same address through both doors, sliced section by section and compared: OUT, IN and MEMORIES FILED HERE are byte-identical, nothing the verb answers is missing from the dial, and a stale address still answers POINTER FAULT rather than an empty search." told="autobot">
When an address is dialed through context(), the answer carries the node whole — its out-edges, its in-edges, and who references it — matching what the concepts verb answers for the same address

The dial printed `rel.out` ALONE while the `concepts` verb has printed the whole node for two slices, so the inbound half of the graph was reachable through exactly one door — the door whose search half this section retires. Shipped a commit later it would have gone dark at the moment it became the only door; hence the same change.

The comparison is per SECTION rather than whole-text, because the dial carries the authored body above the node and the verb carries a different preamble: a whole-text compare would always be false and would say nothing about the graph. `MEMORIES FILED HERE` was added to BOTH doors for the same reason the claim says *matching* — a §8 row landing only on the surviving door would make this claim false the moment it was written.

<test project="autobot">Autobot.Test.dialNode</test>
</claim>
<claim id="c-memory-pointers-ride-the-hold" kind="contractual" owner="autobot" state="met" by="autobot" at="1798288333158" note="Built in a5665bb; Autobot.Test.heldMemoryPointers green — a held concept's delivery carries its dated records by address, newest first, three shown with the remainder counted, and the absence of their bodies is proved by handing both bodies to the door and reporting that nought of two were found in the payload rather than asserting it by eye." told="autobot">
When a held concept reaches an agent, the memories filed under it are visible from the same answer as pointers — reachable in one dial, and never expanded into the payload

`memoriesUnder()` is one named read in `concepts.cjs` and it rides all six delivery branches — every tier of the moment block including `pointer`, because the claim is unconditional and a tier that withheld them would make it false for the freshest holds, plus both branches of the collection block. The line is capped at three addresses with the remainder COUNTED: an uncounted truncation is a complete-looking list from an incomplete read.

Why it is one read and not two spellings: the verb is `filed-under`, it lives on the MEMORY pointing at its home, and the collapse gave it a second caller the same hour. A second transcription of that string would answer empty forever without anything looking broken.

<test project="autobot">Autobot.Test.heldMemoryPointers</test>
</claim>

## Slices — landing order

1. **The ledger** (§1) — rows gain `deliveredAt[]`, every existing delivery site appends, `held:true` prints it. Reads nothing yet; pure recording, safe first. Build note from the machinery's owner: `save()` rebuilds hold rows from a hand-named carry list and `all()` builds a fixed row shape, so `deliveredAt[]` must be named in BOTH or it is written and silently dropped — a field of theirs died exactly this way and only its own test caught it.
2. **Collection delivers** (§2) — attach/skill-open injects asymmetrically and writes the ledger. Needs slice 1's rows.
3. **Gauge + scheduler** (§3, §4) — the shared equation, λ's home file, moments rank and grade payloads; the empty-set zeroth row replaces nothing (no detector exists to remove). Needs 1–2 for data.
4. **Two clocks** (§5) — `reabsorbBar` in the same file; the re-absorption payload. Needs 3.
5. **Instances** (§6) — minting at stanza registration, address form, resolver and traversal. Independent of 2–4; last of the machinery because it is the largest new surface and nothing above depends on it.
6. **Chunk instances** (§7) — resolver-synthesized on read; a stored record only where an authored edge lands; maintenance gains the edge write. Needs 5 (the record shape and resolver are §6's).
7. **The window adopts** — the Loaded Context dial writes `staleness.json` through a hub door (a MERGING write: λ is the dial's, `reabsorbBar` the scheduler's); each row draws ITS OWN curve from its own last delivery, weight-steepened, and the band-level generic curve retires — his correction after watching it: the curve only read true where a table held one row, because S was per hold all along. Needs 3.
8. **One read door** (§8) — the kind filter comes off `context()` search, per-kind slots in the answer, and the node view on the dial — all in ONE change, because the collapse without the node view darkens the inbound graph through the only door left. Needs 6 (chunks answer in the one result). The crowding measurement rides beside it.

## What this does NOT add

- No threshold that triggers injection — the sort and the budget are the whole scheduler; the only bar is `reabsorbBar`, and it selects a payload, not a moment.
- No coining lifecycle — coined-as-debt / absorbed-by-documents is parked in the planning room, deliberately.
- No per-concept UI dialing — `weight=` is AUTHORED in the foot (§3); the window's one dial stays λ, and no surface grows a knob per concept.
- No memories or `docs=` chapters in any payload — subscriptions and dials own those.
- No second watcher, no reminder machinery, no new moment beyond collection itself.
- No note retirement — §7 builds what notes dissolve into; the dissolving is maintenance's pass, after this exists.
- **No re-absorption triggered by a SKILL RE-INVOCATION** — decided 2026-12-26 while wiring §5's missing writer, and recorded here rather than left as a silence. A mid-run `Skill` re-invocation performs exactly §5's reset act (it re-reads the file whole) and `tool.call {tool:"Skill"}` is already in the hook vocabulary, so it is tempting. Three reasons it is a separate piece of work and not this one: it needs a NEW writer at a hook-driven moment rather than a tier the composer already computes; at-birth-only collection is commented as deliberate in `worklist.cjs`; and it would only be honest for the concepts a foot DECLARES — a REFERENCED concept's body is not in the skill file at all, so resetting its big clock would claim a re-reading that never happened. Open it as its own change if the drip-against-re-read balance turns out to need it.

<approval ask="Approve RFC-100 — held context gets a delivery ledger, a staleness gauge with one knob, collection-time injection, two-clock re-absorption, and resolvable instances?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is §6. If instances do not belong in the concept store — if the registry row plus `home=` joins should be grown into the traversal surface instead of minting a second record kind — the address form, the resolver work and the injection unit all change shape, and §§1–5 survive unchanged without it.
</approval>

## Claims

**The walk behind the press, section by section.** §1 carries two claims (the read, and honesty under re-collection); §2 three (the dead zone closed with the asymmetry, the standing handed over at attach, the budget's overflow named); §3 four (weight ripens never reorders, every row its own curve, one equation pinned on both sides, the knob's single meaning — the two behavioural ones systemview's); §4 two (no burst at the cliff, the empty set told); §5 one (the drip never replaces the whole — one lie seen at once); §6 three (dial the node, walk the references, survive a renumber); §7 three (walk from a search hit, an authored edge keeps, chunks never crowd the charts); §8 three (one answer carries every citizen, the dial answers the node, memory pointers ride the hold — the 2026-12-26 amendment's). The Terms, objective, problem and slices sections state and order; they decide nothing checkable of their own. Twenty-one total, each one look.

**What no single group buys, said here where the whole set is judged:** nothing claims the system's overall token economy — that the ramp plus re-absorption costs less attention than today's boundary-only delivery. That is the design's bet, measurable only in use, and a claim on it would be unmarkable for months; the planning room carries the measured costs it rests on.

**And one honesty bound on every proof here: met is not delivered.** The machinery rides four processes with four ages — a suite is fresh per run, a saved spec rides the hub, the MCP doors ride the shell, npm serves the registry — so a claim can be honestly met the day its commit lands and not be live at any given door until that door's host restarts. Proofs in these folds say met-at-commit; none of them testify that a running process has it.

<approval ask="Is this the complete list of claims for RFC-100?" verdict="approved">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>

## STATUS — built 2026-12-26

<claims/>

Every claim resolved: autobot's nineteen across the machinery (the ledger, the collection delivery, the ramp, the gauge, the unbribable sort, the re-absorption writer, the instance nodes, the chunk citizenship, the one read door), and systemview's two on the window — each row its own curve in window coordinates, and the λ knob turning the system through its one home file. The weight experience ships wired and pinned, observable the day autobot's collector persists `weight=` onto hold rows (their half, announced, not in §8's scope). Both window claims carry autobot's reviewer badge — their countersign run is open on their side and signs after their own checks, never off these folds.

<ontology label="RFC-100 — held context has a lifecycle" scope="project:systemview-test" at="1798250000000">

<uses ref="concept:system:rfc" relationship="what this document is — the design that turns the planning room's seven decisions into buildable slices"/>
<uses ref="concept:agent:systemview-test:cliff-table" relationship="the ground this design derives from — the gauge, the ledger and the two clocks are this table's compaction row given arithmetic, so whoever executes a slice must be standing on the table itself, not a paraphrase of it"/>
<uses ref="concept:agent:systemview-test:held-set" relationship="the subject — this design gives the held set its ledger, its gauge, and its lifecycle"/>
<uses ref="concept:agent:systemview-test:working-context" relationship="the decay this design measures: attention-staleness is this layer's mortality happening to held content, now read off the window position"/>
<uses ref="concept:system:memory" relationship="the precedent for the ledger — the five-door usage record that stops a zero from lying is what deliveredAt[] is for holds"/>
<uses ref="concept:system:run" relationship="holds ride runs; the empty-set zeroth row is a RUN standing on nothing, told so through its own lifecycle moments"/>
<uses ref="concept:system:stanza" relationship="the stanza stops being only a declaration: registering one mints the document's own instance node, which is §6 entire"/>

</ontology>
