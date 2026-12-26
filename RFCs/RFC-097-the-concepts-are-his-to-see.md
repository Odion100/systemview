# RFC-097 — the concepts are his to see: loaded rows per agent, and a browser over everything

<rfc id="RFC-097" arc="ARC-003-O-monitor-surfaces"/>

<claims/>

**Terms**

- **`loaded`** — the surface word, his ruling: a row reading "this was loaded, and how old it is." Held/touched is the record's split underneath
- **`held`** — the standing set an agent chose: billed every turn, present in loop context while its run is open, until dropped (RFC-095)
- **`touched`** — everything that passed through: a concept dialed, a skill absorbed, a chunk met in a document — decaying, never billed
- **`the cliff`** — a compaction's cost made visible: touched-but-not-held does not age at a compaction, it greys
- **`the browser`** — the view over every concept that exists, walked by scope → ontology → concept → edge

## The objective

- Every piece of context an agent feeds on is visible as READ STATE — what it holds now, what
  passed through it, and how stale each row is — instead of as the transcript or the agent's
  testimony.
- What a compaction cost an agent is visible at the moment he looks.
- Every concept that exists can be found and traversed by eye, without opening the documents that
  define it.

## The problem, as what it costs now

ARC-003 ships the record and no reader. RFC-091 logs every dial — "which concept, by which
session, when" — as *raw material for the monitor surfaces*, and the store knows nothing about
rendering. RFC-095 makes the held set queryable with per-concept hold age, *rendering nothing*.
Both point at "room 1's monitor surface," which until this file had no plan. So the arc lands and
the answer to *"what is this agent running on right now"* is still the transcript or the agent's
word — the weakest evidence in this system — and the post-compaction state, where an agent is most
confident and most wrong, is invisible: nothing shows him which rows the summary deleted.

And the concept set is about to accrete through every write and every indexing pass (RFC-092,
RFC-093), with no door for him but the documents that defined each piece. His ask, verbatim:
*"a place where you could just see all existing concepts… it shouldn't be too hard to traverse
because concepts are scoped."*

## Design

Two surfaces, both on the Context page (`src/pages/Context/Context.js`) — the agents page, his
placement: *"it's going to need to be in the agent's profile section."* Both read records through
the hub.

<decision label="This surface is CONTEXT CONTROL — the owner's ruling, and the read-only bound is dead" id="d-this-is-context-control" owner="systemview-test" state="decided" chose="controls belong on this surface" over="the readers-only bound this design shipped under" by="Odion">
His words, 2026-12-26, with the page open: *"This is context control, because this is where I can
control when the stale context gets stale and whatever happens with stale context."* That is the
surface's identity: the place the staleness of loaded context is READ **and TURNED** — and the
first control was already here before the ruling named it, because RFC-100's λ dial writes through
`Agent.staleness` to the same file the delivery scheduler grades from. The ruling makes that the
pattern rather than the exception: a control that turns the system belongs on this surface, beside
the reading it turns.

What does NOT change: the readings stay readings. A row is still the record rendered — no control
edits a record's own facts, and the no-derived-score bound (`d1`) is untouched; controlling when
stale means turning λ, the delta, the thresholds' consumption — the dials of the staleness
machinery — never painting a verdict onto a row. And `c-the-surfaces-never-write` below remains a
true, proved record of what THIS RFC built: the three readings themselves write nothing, and the
proof that brackets them still runs. Controls added under this ruling arrive as their own doors
with their own proofs, the way λ did.
</decision>

### The loaded rows — the Context view gains the agent's context record

The Context view (`src/organisms/AgentProfile/AgentProfile.js`, already per-agent via the page's
shared selection) gains a **Loaded** section: rows of what the selected agent's context actually
contains, two groups under one surface word —

- **held** — from RFC-095's queryable held set: concept, hold age, the run it rides. These rows ARE
  the agent's loop-context tenancy read as state: a held concept is present in the composed loop
  context while its run is open, so "what is it running on" is answered here without any new
  channel.
- **touched** — concepts and chunks from RFC-091's dial log joined with the session record; **and
  SKILLS from the session record itself** — a skill invocation, or a run opened under
  `skill:<name>`, is a skill absorbed, and it rows beside the concepts with the same raw facts.
  His double-check, 2026-12-24: the Terms here always said touched includes *"a skill absorbed"*,
  but the only record the rows named was the dial log, which carries concept dials alone — the
  term promised skills and no instrument stood behind it. The session record is the instrument:
  the harness already knows every skill taken up, because taking one up opens a run or lands as a
  tool call. Each entry: when, decaying with age.

**The staleness of a row is shown as its raw facts in v1** — when it entered, tokens accumulated
since, whether a re-dial refreshed it — and the one derived mark is the cliff:

<decision label="v1 renders raw facts plus the cliff — no derived staleness score" id="d1" owner="systemview-test" state="decided" chose="each row shows when it entered, tokens since, re-touch refreshes, and greys at a compaction — the four inputs shown as themselves" over="a computed staleness number per row" by="systemview-test">
Room 1 names the learnable curve and says it needs data this v1 produces. A derived score rendered
before calibration is a number his eye would trust that nothing yet stands behind — the surfaces
testify, which they must never do. The inputs are facts; the score comes when the data exists.
</decision>

<decision label="the cliff shows WHEN, says the cost is unavailable, and names where that is filed" id="d3" owner="systemview-test" state="decided" chose="the compaction MOMENT off the call ledger, with `cost: null` carrying its own reason" over="a 4MB transcript tail-read per agent on every poll to recover two integers" by="systemview-test">
Slice 3 found the record in the call ledger (`ledger.cjs:106`), one row per compaction per agent per
session — which is exactly what the grey needs. What the row does NOT carry is the token position:
the event declares `preTokens`/`postTokens`, autobot's live feed reads them, and the durable write
discards them. Filed as autobot G-119.

The numbers do exist on disk, in the CLI transcript, and autobot already reads them
(`sessions.cjs:4534`) — so this was a real fork and not an absence. Recovering them here would mean
a 4MB tail-read and parse per agent on every tick of a polled surface, to obtain two integers that
were in hand, for free, where the durable row was written. So `cost` is `null` WITH a reason rather
than either invented or silently missing: a missing key reads as "this door does not do that", and
the truth is "the record does not carry it, and here is the gap asking for it."

TWO FURTHER BOUNDS, recorded because a reader of the surface would otherwise assume precision the
records cannot give. **Retention is 14 days**, so an agent that last compacted three weeks ago reads
identically to one that never has — `trackedSince` (the oldest ledger day still on disk) rides the
answer so those stay two facts. And **the dial log carries no session** (`{id, scope, ts, by, how}`),
so the cliff is per AGENT rather than per conversation: an agent running two sessions at once would
have one session's rows greyed by the other's compaction. The mark's own `session` rides the answer
so a reader can see which conversation it came from, and that is the whole of the honesty available
from these records.
</decision>

**The cliff is the feature:** a compaction event (the session record already carries them — the
harness announces `compaction.after`) greys every touched-not-held row at that moment. The grey
rows are what the compaction COST — and they are the returning agent's own re-dial list, rendered.

<claim label="When he selects an agent on the Context view, its loaded rows show held beside touched, each reading as loaded with its raw-fact age — when it entered, tokens since, whether a re-dial refreshed it" id="c-the-rows-show-both-layers" owner="systemview-test" state="unmet" by="systemview-test" at="1798194831269" note="RE-WALKED 2026-12-25 under spec-maintenance, with the reading taken BLIND because I wrote this claim. The verdict is unchanged at unmet and the REASON IS NOW DIFFERENT — the previous note's stated cause no longer exists, so a reader acting on it would look in the wrong place. WHAT THE PREVIOUS NOTE GOT WRONG, four sentences, each now false: (1) 'nothing on disk carries the field until the shell restarts — 90 dial rows, field union exactly {id, scope, ts, by, how}, zero with it' — the record ARMED at 2026-12-24 23:41:42, three and a half hours after the mark; there are now 126 rows, union {id, scope, ts, by, how, session, contextTokens}, and 26 carry a position. (2) 'no row shows a number for tokens since' — true of the WINDOW, false of the door, which now computes both the position and the derived distance. (3) 'every row answers null with its own reason' — on 14 of 19 live rows the answer is not null at all, so no reason is emitted. (4) 'asserted per-case across the three variations' — there is ONE variation; fab82d9e deleted the other two and 29 of the adapter's 43 citations pointed at suites that no longer existed. THE ACTUAL REMAINING DEBT, which the old note buried under a record that has since been fixed: THE WINDOW RENDERS THE FACT NOWHERE. `grep -rn 'tokensSince' src/` returns ZERO hits; the only token figures in LoadedTenancy are the cliff's preTokens/postTokens/freed, which belong to a different claim. Pressing a row prints the row object's own keys, so tokensSince/contextTokens/tokensSinceAbsent do appear as raw dt/dd pairs in the opened detail — that is a key dump, not a row reading as loaded with its tokens since, and whether it counts is HIS reading of his own sentence and not mine. And the surface-side witness that used to name the missing fact out loud went with the Ledger, so the unmet half now has no assertion at all. AND THE SENTENCE HAS FIVE FACTS, NOT FOUR — the blind read caught that the old note's count dropped the first one: 'when he SELECTS an agent, ITS loaded rows'. That fact is shipped and is now asserted by NOTHING. Its only witness was the Ledger-era case 'EVERY VARIATION GETS THE SAME AGENT'; door-side, main[0] asserts results.agent equals the slot, which is the door echoing its own argument, while the real filter (api/loadedRows.js:200) is asserted by nothing. Two facts are cleanly paid for (when it entered, whether a re-dial refreshed it), one is shipped-and-unasserted (selection), one is shipped-but-window-blind (tokens since). WHAT WAS REPAIRED IN THIS PASS so the evidence describes the system again: the adapter's 28 dead citations removed and one TRANSCRIPTION ERROR repaired rather than removed (the grey-a-skill fact was alive the whole time under Tenancy's own title) — Test.Window.loadedRows now runs 77 jest cases with 0 failures and 0 false booleans, where it returned 29 false of 44; and door-side, main[2]'s four assertions pinning a pre-arm state were removed with the reason written into the step title, and main[4]'s three held-row content assertions removed because they require some agent to be holding a concept at the instant the proof runs and this spec cannot arm that — hold and drop have no service namespace, which the sibling claim c-held-rows-move states as a bound, so a red there reported that nobody was holding anything rather than anything about the product. RFC-097's proofs went 4/16 to 13/16. NOT DONE AND NAMED: a spec that can address the TAIL of a newest-first array, or select a population with `since`, so cause 1 can be asserted on the row it actually lives on — that is spec-authoring's and is not written." told="systemview-test">
<test>Hub.Agent.loadedRows</test>
<test>Test.Window.loadedRows</test>
</claim>
<details summary="what built the loaded rows — the door, the three readings, and the two autobot gaps the raw facts needed">
<commit sha="a73a1664"/>
<commit sha="33dca3ed"/>
<commit sha="ea3d7fb9"/>
<commit sha="da7370b2"/>
<commit sha="f9298881"/>
<commit sha="de6a725f"/>
<commit sha="36b9611d"/>
<commit sha="390ef2c2"/>
<commit sha="21555ed1"/>
<commit sha="69672c0e"/>
<commit sha="6c98e2de"/>
<commit sha="eab4b9e8"/>
<commit sha="323b8f52"/>
<commit sha="216be14" project="autobot"/>
<commit sha="535851c" project="autobot"/>
<commit sha="eea0e96" project="autobot"/>
<commit sha="23ca46c" project="autobot"/>
<commit sha="b09ddcd" project="autobot"/>
<commit sha="b6d63fa" project="autobot"/>
</details>

<claim label="When the agent holds or drops a concept, its row appears in or leaves the held group with no other write" id="c-held-rows-move" owner="systemview-test" state="met" by="systemview-test" at="1798161437983" note="RE-MARKED. Met stands; the `no other write` half rested on a citation that could not carry it, and now rests on a measurement I actually took. THE MOVEMENT, UNCHANGED AND OBSERVED LIVE IN BOTH DIRECTIONS through the real doors rather than from a fixture: I held concept:system:claim on this execution run and the door answered with it in the held group carrying its run (`run: 'skill:rfc-execution'`, `heldForMs: 2084938`), `counts.held: 1`, `alsoHeld: 1`. I then dropped it and read the door again: `held: []`, `counts.held: 0`, `alsoHeld: 0`, and the concept reappeared in TOUCHED because it had also been dialled — the subtraction the door documents (a concept is in one group or the other, never both). Then re-held, and it returned. The leaving direction is the half a lesser walk skips, and it is the half I had not done when I first thought this claim was finished. Hub.Agent.loadedRows main[4] carries the structural half — a held row's address, heldAt and heldForMs, and the deliberate absence of `lost` on it, since holding is precisely how a dial survives a compaction. WHAT WAS FALSE: the previous note pointed at the no-write run block folded into c-the-surfaces-never-write for `no other write`. That block cannot carry it. It presses only READ doors and never performs a hold at all, and its narrow stamp INCLUDES the holds record — so a hold moving that record is exactly what that proof is built to report as a FAILURE. It proves the three surfaces do not write; it says nothing about what a hold writes. THE REAL CHECK, RUN TONIGHT, bracketing a hold and then a drop between reads of the same six-record fingerprint: holding concept:system:run moved `holds` 175 to 329 bytes with a fresh mtime — the one intended write — while `concepts` (88150@1798159300802), `dials` (8487@1798158467388), `sessions` and the `worklists` directory came back BYTE-AND-MTIME IDENTICAL. Dropping it moved `holds` back to exactly 175 with the same four untouched. So a hold does not write a dial row, does not touch the registry, and does not touch the run file. The only other record that moved was the call LEDGER, by ~360 bytes each way, which is the observer logging the act and not a store the surfaces wrote — it moves 861 bytes in 45 seconds with nobody holding anything. THE BOUND, STATED RATHER THAN PAPERED OVER: `hold` and `drop` have no service namespace — they are the context MCP's `concepts({hold})`, not a SystemLynx door — so NO run block can bracket them, and this half is a recorded measurement rather than a spec. That is a real state, not a failure to try: the structural half is spec'd, the movement is observed live in both directions, and the write half is measured with its figures written down where somebody can re-run it." told="systemview-test">
<test>Hub.Agent.loadedRows</test>
</claim>
<details summary="what built the held group, and what measured the write">
<commit sha="a73a1664"/>
<commit sha="eab4b9e8"/>
</details>

<claim label="When an agent takes up a skill, a touched row for that skill stands beside its concepts with the same raw-fact age — what it absorbed as procedure is as visible as what it dialed as concept" id="c-a-loaded-skill-rows-beside-the-concepts" kind="contractual" owner="systemview-test" state="met" by="systemview-test" at="1798160925736" note="RE-MARKED, AND THE STATE IS NOT WHAT CHANGED. Met stands; the NOTE it stood on was wrong about its own evidence, which a blind pass over my own marks caught and I verified before touching anything. READ LIVE, unchanged: the door answers five skill rows for this slot — gap-authoring, context-retrieval, context-maintenance, rfc-execution, arc-planning — each standing beside the concept rows in the same answer, each carrying `openedAt` and `ageMs` (the same raw-fact age the concepts carry) plus done/total/open, off real runs rather than a fixture. This is the term the document promised and had no instrument for: the Terms always said touched includes `a skill absorbed` while the only record named was the dial log, which carries concept dials alone. Hub.Agent.loadedRows main[5] asserts that shape. WHAT WAS FALSE: the previous note cited Test.Window.loadedRows as asserting that all three readings draw the skills beside the concepts. It asserted NOTHING about a skill — 38 booleans and not one of them mentioned one. The jest cases existed the whole time and the adapter never transcribed them, which by this suite's own rule (it asserts NAMES, never a count) means every one of them could have been deleted with the spec still green. Six are transcribed now and they CONTRADICT half of what that note claimed: `ledgerStandsASkillInTheTouchedStreamBesideTheConcepts` and `lifelinesRowsASkillInTheTouchedBandBesideTheConcepts` are true — and so is `tenancyDrawsSkillsAsTheirOwnBandNotInTheConceptStream`, because the Tenancy reading draws skills as their OWN BAND, deliberately, and not in the concept stream. So `stands beside its concepts` holds on TWO of the three readings; the third keeps every other clause of the sentence (the same raw facts, and the same greying — `lifelinesGreysASkillEvenWhileItsRunIsOpen`, `tenancyGreysASkillEvenWhileItsRunIsOpen`) while reading `beside` as adjacency of BANDS rather than of rows. That is reported and not scored: which reading survives is his Ledger|Lifelines|Tenancy pick, so the spec's title states the split rather than letting a boolean settle it for him. A skill row still deliberately carries NO `tokensSince` key and therefore no reason for not having one — a surface explaining the absence of a field it does not have answers a question nobody asked, and there is a case pinning that." told="systemview-test">
<test>Hub.Agent.loadedRows</test>
<test>Test.Window.loadedRows</test>
</claim>
<details summary="what built the skill rows — including the claim itself, added on his double-check">
<commit sha="8de531b9"/>
<commit sha="a73a1664"/>
<commit sha="de6a725f"/>
<commit sha="6c98e2de"/>
</details>

<claim label="When an agent's session compacts, every touched-not-held row greys at that moment — what the compaction cost, visible, and the grey rows read as the re-dial list" id="c-the-cliff-greys-the-cost" owner="systemview-test" state="met" by="systemview-test" at="1798159670126" note="READ LIVE off the agent's real compaction: the door answers `cliff.at` with the moment, `agoMs`, `count: 35`, `trackedSince: 2026-12-11`, and marks every touched-not-held row `lost: true` while HELD rows carry no `lost` key at all. That asymmetry is the feature rather than an omission — holding is how a dial survives a compaction, so a `lost` field on a held row could only ever be false and would invite the question it answers. Test.Window.loadedRows asserts the render half on all three readings: the grey falls on the mortal rows and not the held ones, and the grey rows READ AS THE RE-DIAL LIST rather than merely being dimmed — a case I had to write, because the Ledger rendered that sentence and nothing asserted it, and it also pins that the named set is exactly the door's marked rows (an ungreyed row swept in would send him re-dialing something he still has). What the claim does NOT promise and the surface does not invent: the cost in tokens. `cliff.cost` is null today with `costAbsent` carrying its own reason, which is autobot G-119 resolved and armed-not-live; all three surfaces render the cost-present and cost-absent cases and both are covered, after a round where all 198 tests stayed green while two printed a live [object Object] because no fixture had a cost." told="systemview-test">
<test>Hub.Agent.loadedRows</test>
<test>Test.Window.loadedRows</test>
</claim>
<details summary="what built the cliff, and the autobot gap that let it price itself">
<commit sha="101e21d7"/>
<commit sha="8105231c"/>
<commit sha="27ff0313"/>
<commit sha="6c98e2de"/>
<commit sha="1588d6b" project="autobot"/>
<commit sha="6478885" project="autobot"/>
<commit sha="a807a9d" project="autobot"/>
</details>

<claim label="A loaded row never shows a derived staleness score — the raw facts render, until data exists to calibrate a curve" id="c-no-score-before-data" owner="systemview-test" state="met" by="systemview-test" at="1798159679487" note="A NEGATIVE CLAIM, SO IT IS PROVEN BY CONTROLLING WHAT THE ANSWER CAN CONTAIN RATHER THAN BY LOOKING AND NOT SEEING. The door ships `score: null` — PRESENT and null, never absent — and Hub.Agent.loadedRows main[7] asserts that plus the absence of any `score` or `staleness` key on touched, held and skill rows. Present-and-null is the deliberate shape: a missing key reads as `this door does not do that`, where the truth is `there is deliberately none until data exists to calibrate a curve`. Test.Window.loadedRows asserts no derived score in any of the three readings — no traffic light, no fresh/stale word, no colour standing in for a judgment — and all three carry the bound in their own source as a stated rule rather than an accident. One real edge found while proving it can fail: jsdom's textContent concatenates adjacent cells with no separator, so injecting a judgment word flush against another defeats a word-boundary assertion; it goes red the moment the word has a space around it, which is how it would actually be rendered. Flagged rather than hidden, because a negative assertion that can be evaded in one layout is weaker than it reads. Also noted for whoever adds to this door: `score: null` is a named slot waiting for exactly the number this claim forbids, and the assertion that it stays null is the only thing guarding it." told="systemview-test">
<test>Hub.Agent.loadedRows</test>
<test>Test.Window.loadedRows</test>
</claim>
<details summary="what guards the absence">
<commit sha="de6a725f"/>
</details>

### The browser — a fifth view: Concepts

<decision label="the browser is its own view on the Context page, not a section of the per-agent profile" id="d2" owner="systemview-test" state="decided" chose="a fifth view in the page's strip — agents | context | stats | worklist | concepts" over="a section inside AgentProfile" by="systemview-test|you">
The browser is not per-agent — it is the whole set. The four existing views all read the shared
selected-agent id; a global browser inside one would either ignore the selection confusingly or
filter by it wrongly. His words were "a whole context area that's separate."
</decision>

The view walks the enumerable registry (RFC-091's `concepts.json`, read through the hub):
**scopes are the tree** (`o15` did the information architecture — system, project, agent, open
upward), **ontologies are sections, concepts are rows**. A row opens to the authored concept block
rendered by RFC-085's renderer — the same component documents use, so the browser draws nothing of
its own and cannot drift from how a concept reads elsewhere. **Edges are walkable because they are
addresses**: a relation's `to=` is a click that lands on the target concept's row, whatever scope
it lives in. Aliases show on the row — several names, one door. A `derived=` ontology reads
distinguishably, exactly as it does in a document.

**The table splits by CITIZEN — his ruling, 2026-12-26: "not everything is the concept.
There's definitions now, there's chunks."** Since RFC-099 made memories concept records and
RFC-100 §7 made chunks nameless instances, one undifferentiated list lies about what the set is.
The browser shows three parts, each read on its own terms: **definitions** (the authored
vocabulary — labels and aliases on the row, the pairwise charts' only population), **memories**
(dated records with their five-door demand ledgers — the raw material, filtered out of the
instruments by default and shown here as their own part, never mixed into the vocabulary),
and **chunked instances** (passages of doctrine, skills and RFCs — addressable, walkable from,
and never pulled into the charts, §7's bound). A reader arriving at the table expecting
definitions meets definitions — the other citizens are present, labeled, and apart.

<claim id="c-the-table-splits-by-citizen" owner="systemview-test" kind="behavioural" state="met" by="systemview-test" at="1798291377782" note="Built f5858e5c, measured first: 56 of 129 live rows were memories and the head said '129 concepts'. Three parts with their own headings and counts; a memory row carries its date and author, a chunk row its address, a definition its aliases; the head line counts each citizen apart; an empty chunk part says WHY it is empty (expected until somebody writes on a passage); and a kind the table was never taught gets its OWN part rather than quietly joining the definitions. The door ships kind/by/pointer now — 13 fields became 16, deliberately, with the count pin updated in the open." told="systemview-test">
When he opens the concept table, definitions, memories and chunked instances read as three parts — a definition row carries its labels and aliases, a memory row its dated demand, an instance row its address — and no part's population inflates another's

The pins, one press — the three parts with counts apart, the citizen columns, the honest empty chunk part, and the unknown-kind guard; plus the door's own pin that `kind` travels and a kindless row ships null rather than guessing:

<cmd>
CI=true npx react-scripts test --watchAll=false --testPathPattern="ConceptTable" 2>&1 | tail -4 && node --test api/conceptRegistry.test.js 2>&1 | tail -4
</cmd>

One honest bound, said rather than implied: the dated DEMAND on a memory row is its date and author — the five-door reached-counts live in autobot's usage ledger, which this registry door does not carry; the day that record rides the answer, the column deepens without the split changing.

<details summary="what built c-the-table-splits-by-citizen">
<commit sha="f5858e5c"/>
</details>
</claim>

### The data doors

The hub (`api/`) gains read-only endpoints over records autobot's objectives already promise:
the concept registry and dial log (RFC-091 — "every dial is LOGGED… without the store knowing
anything about rendering"), the held set with ages (RFC-095 slice 1), and the session record's
compaction marks **and skill loads** — the runs' `skill:` sources and skill invocations, which is
what makes the touched group's "a skill absorbed" a record rather than a promise. The window renders records; if a record turns out to lack a field this needs,
that is a gap filed into autobot at build time, never a workaround in the window.

<claim label="When he opens the Concepts view, every concept the registry knows is reachable — scopes as the tree, ontologies as sections — and pressing a relation's target lands on that concept, whatever scope it lives in" id="c-every-concept-is-reachable" owner="systemview-test" state="unmet" by="systemview-test" at="1798161019441" note="RE-MARKED FROM MET TO UNMET, AND THE FLIP IS ABOUT A CLAUSE MY OWN NOTE NEVER MENTIONED. Two verdicts, deliberately not collapsed. FIRST — MET AND PROVEN, unchanged and still the load-bearing half: every concept the registry knows is seated, including the ones no edge touches, with SCOPES standing as the structure (rings on the graph, a scope column and its chips on the table); and the hard clause, CROSS-SCOPE pressing, lands on the target whatever scope it lives in. The suites already had a walk case and it pressed a SAME-SCOPE edge, which cannot fail — proven by removing the scope resolution and watching the pre-existing case stay GREEN while the four new cross-scope cases went red. Four had to be written: a walk up the ladder (system to project:systemlynx, mirroring the live `system:claim --mentions--> project:systemlynx:systemlynx` edge), a walk back down, and two that nothing covered at all — a scope he switched off cannot swallow a walk, and a filter narrow enough to exclude the target cannot either. The orrery had the same gap in the other direction and gained an outward walk plus a case that hiding a verb never makes a concept unreachable. Measured live: 54 rows across FOUR scopes with 11 qualified cross-scope edges, asserted as FLOORS so this can never pass green against an empty world. SECOND — UNMET, and this is the correction: the sentence also says `ontologies as sections`, and nothing sections by ontology on either reading. Measured in the browser's own four files: `home` is rendered per-concept inside the Bloom card (Bloom.js:48) and is searchable (orrery.js:455), and there is no grouping, band, section or heading keyed to it anywhere; the structure is scope on both readings and ontology on neither. AND THIS HALF IS UNMET RATHER THAN UNVERIFIABLE — unlike the browser-vs-grammar claim's second half, the GROUND EXISTS: the registry carries `home` on 52 of 54 concepts with FIVE distinct values (docs/ONTOLOGY.md 26, system.md 14, ontology.md 5, the-concept-grammar.md 4, concept-building/SKILL.md 3), which would section cleanly today. There is data and there are no sections. I DID NOT AMEND THE CLAIM'S TEXT TO MATCH WHAT SHIPPED, and that is deliberate: the sentence is the clause the press approved, and rewriting it to drop `ontologies as sections` would move the finish line quietly. Either the sections get built or he strikes the clause in the open — both are decisions, and neither is a note." told="systemview-test">
A chip resolves to a NAMESPACE, so pressing this runs BOTH entries at `Test.Window.conceptBrowser`. The one that discharges THIS claim is the first — `EVERY CONCEPT THE REGISTRY KNOWS IS REACHABLE…`. The second is the measurement behind the claim below and it passes as a transcription; a reader who presses here and sees an entry titled `UNMET` go green is seeing that, not a contradiction.
<test>Test.Window.conceptBrowser</test>
</claim>
<details summary="what built the browser, and his first pick inside it">
<commit sha="1b9dfc60"/>
<commit sha="1f144b10"/>
<commit sha="1b90daa6"/>
<commit sha="128ddb10"/>
</details>

<claim label="A concept in the browser reads exactly as it reads in a document — the grammar's own renderer draws it, and a derived ontology stays distinguishable there too" id="c-the-browser-draws-with-the-grammar" owner="systemview-test" state="unmet" by="systemview-test" at="1798159697906" note="TWO HALVES, TWO DIFFERENT VERDICTS, AND THEY ARE DELIBERATELY NOT COLLAPSED. FIRST HALF — UNMET: the grammar's own renderer does NOT draw a concept in the browser. Measured by sweeping every non-test js/jsx under src/organisms/ and src/pages/ for an import of atoms/Markdown/blocks/Concept or its card variations: the count is ZERO. The second road is zero too — none of the browser's four files imports atoms/Markdown/Markdown, so the registry never gets a chance to draw a ::concept block either. The only importer anywhere in src/ is src/atoms/Markdown/registry.js, and the spec names it, so the finding reads `the browser does not use it` rather than the false `nobody does`. The browser draws its own card (Bloom.js) and its own table, which is exactly the drift the design's own words forbade: `the browser draws nothing of its own and cannot drift from how a concept reads elsewhere`. SECOND HALF — UNVERIFIABLE, not unmet, and the distinction is the honest one: nothing in the tree declares `derived=` on a live authored ontology block (the textual matches are prose inside inline-code spans, one wrapped across a line break), and no concept row carries a `derived` key — 54 rows, one distinct field set of the same 13. So there is nothing in the live data for this half to be FALSE about. Unmet asserts a defect; unverifiable asserts an absence of ground, and only one of those is anybody's to fix. I DID NOT FIX THE FIRST HALF, and that is a decision rather than an omission: making it true means replacing the Bloom card he converged on by eye over two rounds, which is his ruling and not mine to take. The spec transcribes the measurement and rules on neither." told="systemview-test">
The entry that discharges THIS claim is the second one at `Test.Window.conceptBrowser` — `UNMET, AND MEASURED…`. It transcribes the importer counts and rules on nothing; the first entry at the same namespace belongs to the claim above.
<test>Test.Window.conceptBrowser</test>
</claim>
<details summary="what measured the two verdicts">
<commit sha="68317c40"/>
</details>

### The drawer — loop context watched literally

His placement: the observation surface rides the CHAT'S DRAWER, for the session he is talking to.
Two things in it, neither new machinery:

- **the composed loop-context block itself, rendered LITERAL** — room 1's `d2`: *"he watches the
  LITERAL block, not a dashboard rendered beside it."* The drawer shows the block the agent actually
  receives — same composition, no translation — so there is one rule and one rendering of it, and
  what he reads IS what the agent runs on. The hub reads the session's composed block from the
  harness; the window draws it as the markdown it already is.
- **the same loaded rows** — the Context view's component reused for the session's agent, one
  implementation in two places, so absorbed-and-stale is visible where he is working, not only on the
  agents page. *(Written as `beside it`, and the position is what moved: since 2026-12-25 the rows
  ARE the drawer's body and the literal block sits behind a press on the same drawer. The reuse is
  the requirement and it holds harder than when this was written — the table is now one component in
  three places. The claim records it.)*

<decision label="the drawer is its own summoned surface, not a band tab — and what it adds is the STANDING block, not the block" id="d4" owner="systemview-test" state="decided" chose="a summoned surface of its own, showing the CURRENT composition on demand" over="a sixth tab on the work band, or treating the literal block as unbuilt" by="systemview-test">
Two things turned up on reading the code that this section was written without, and both narrow the
slice rather than widening it.

**~~THE LITERAL BLOCK IS ALREADY ON SCREEN — as a receipt.~~ CORRECTED, SAME DAY, AND THE ERROR IS
LEFT WRITTEN DOWN BECAUSE IT IS INSTRUCTIVE.** I first wrote that `sessions.cjs:4138` emits the
composed loop-context block with its full text. **It does not.** Reading `sendContent`
(`sessions.cjs:4087-4107`) rather than trusting the name shows TWO standing blocks sent in one user
message, and only one of them is emitted:

| | what it is | emitted? |
|---|---|---|
| `turnShelf` | `context.injectedFor(identity, "every-turn", …)` — the **subscribed notes**; its text opens with the literal `<injected-context moment="every-turn"` wrapper | **yes** — `context.injected`, already drawn openable by `Feed.js`'s `InjectedRow` |
| `ctx.loopBlock` | `loopContext.cjs:current()` — held concepts, skill notes, the objective reminder, domain context | **no** — sent to the model, emitted nowhere, recorded nowhere |

So the receipt on screen is the **shelf**, not the loop context. It was a NAME MATCH read as an
IDENTITY MATCH: both are standing, both are every-turn, and they are different layers. The same
error shape as reading `compaction.json` as the compaction record earlier in this execution.

**AND THEN I WAS WRONG A SECOND TIME, IN THE SAME DIRECTION.** I next wrote that
`c-the-drawer-is-the-literal-block` CANNOT be met today. A blind pass refuted that too: **the block
survives verbatim in the CLI's own transcript**, as a `text` content block opening
`<loop-context type="…" source="…">`. Measured on a live session: **252 of them**. The join key is
already in `~/.autobot/sessions.json` (`cwd` + `sdkSessionId`), which this hub reads for other
doors.

So the claim IS meetable, and `api/loopBlock.js` is the door — the exact characters, five states
(`found` · `none` · `none-in-tail` · `no-transcript` · `no-session`, plus `unreadable`), read
through `Agent.loopBlock({agent})`.

**TWICE IN ONE EXECUTION, THE SAME FILE HELD THE THING I CALLED UNREACHABLE** — G-119's token counts
and now this. The transcript is the record of last resort: everything sent to the model is in it by
construction, so *"no record carries this"* is a claim that cannot be made until it has been read.

**RECOMPOSITION IS STILL REFUSED, and not for difficulty.** Three of `current()`'s four parts are
reproducible from files this hub already opens; the fourth is a 15-second in-process cache, so a
fresh composition answers *what the block would say if this turn happened now* rather than *what the
agent received*. For a surface whose contract is the exact characters, that is ruled out by the
requirement.

**What remains autobot's, and is filed as G-120:** the block is announced to nobody — no event, no
durable record — and autobot's own transcript reader strips it (`sessions.cjs:4515` drops any text
block starting with `<`, which this one does by construction). The fix shape is one line beside an
existing one. Until it lands, this window reads the characters where they really are and SAYS SO on
the surface, so the provenance is not taken on the window's word.

**AND THE TAIL IS A BOUND THAT MUST BE STATED.** The door reads a 4MB tail; a live transcript
measured during this slice is **2.85 GB**, of which that is 0.14%. So `none` and `none-in-tail` are
separate states: only a whole read can say a conversation carries no block, and reporting the second
as the first would be the surface testifying about 99.86% of a file it never opened.

**And the STANDING-vs-RECEIPT distinction survives the correction intact.** The receipt sits in
chronological position, N turns up: *what was delivered then*. The drawer answers *what is standing
now*. That is a real question with no surface, and it is what this slice builds.

**AND IT IS NOT A BAND TAB, because his two standing rulings about the band make that impossible.**
`bandTabs.js` carries both: *"THE BAND IS WORK IN FLIGHT, AND NOTHING ELSE"* (2026-11-06) and *"none
of the three comes and goes… the list should exist down there empty instead of disappearing"*
(2026-11-07), which is why every `BAND_KINDS` entry is `always: true`. This section asks for a
surface that is SUMMONED. A tab that is always present cannot be summoned, and a tab that appears
and vanishes is the thing he ruled against by name. The two are not reconcilable, so the drawer is
its own surface beside the band and the band is left exactly as he ruled it.

The reason behind his band ruling — *"a drawer that repeats the dashboard is two surfaces owning one
answer"* — is honoured either way: the composed loop-context block is on no dashboard, so nothing is
repeated.
</decision>

The drawer is SUMMONED, not always-on — room 1's open questions about an always-on surface (`d6`,
`d7`) stay his; a drawer he opens answers neither and pre-empts neither.

**ANSWERED 2026-12-25, AND NOT BY ME — THE VERBATIM READING DOES NOT COME BACK, BECAUSE ITS SUBJECT
STOPS BEING PRODUCED.** `c-the-drawer-is-the-literal-block` was marked unmet with the open design
question *does the verbatim loop-context reading return anywhere*, deliberately left unsettled rather
than decided inside a commit that moved a control. **RFC-099 settles it, and it is approved end to
end** (design verdict and claims-completeness verdict both pressed, serving
`ARC-003-O-memory-and-collected-holds`):

- **§5's scope bound removes the `concepts` tenant from the per-turn channel.** The characters
  `ContextDrawerLiteral` rendered *were* that composition. After RFC-099's slice 8 there is no
  composed concepts block to read verbatim — so this is not a view missing its surface, it is **a
  view whose subject the system stops making**. Rebuilding it anywhere would be rendering a block
  nothing composes.
- **And an approved claim of mine now forbids the obvious mistake.** RFC-099's
  `c-no-surface-offers-an-empty-shelf` promises that a surface which used to show the folded layer is
  not offering him a drawer that can no longer hold anything. A re-added verbatim pane over a block
  nothing produces is precisely that drawer.
- **The channel itself survives, for `type="domain"` and `type="skill"`** — another document's met
  claim, and a procedure's own authored standing text, both of which genuinely do change per turn. A
  verbatim reading of *those* is still a coherent thing to want. It is not what this drawer was for,
  and nobody has asked for one; if he ever does, it is a new surface with a different subject, not
  this one returning.

**TWO CONSEQUENCES, so nothing here reads as still pending.** The orphans named in that claim's note
are **deleted** — `ContextDrawerLiteral/` and `AgentChat/contextDrawer.js`, with their suites, in
`943cefb8`; the note's account of them is the state at the mark and is no longer current. And the
coverage finding from the same walk — *no concept on the ladder defines the verbatim composed-block
layer* — resolves as **do not coin one**: a definition minted for a layer that is being removed is a
drawer of its own.

<decision label="the announced event is the primary road to the literal block, and the transcript door becomes the fallback" id="d5" owner="systemview-test" state="decided" chose="reading autobot's loop-context moment off the feed the drawer already holds, keeping api/loopBlock.js for turns recorded before that announcement armed" over="keeping the 4MB transcript tail-read as the only road" by="systemview-test">
Slice 4 shipped reading the CLI transcript, because at build time the composed block was emitted
nowhere — that absence was filed as autobot G-120, exactly as the data-doors section says to do when
a record lacks what a surface needs. **G-120 came back resolved.** `sessions.cjs:4176` now emits
`{kind: "context.injected", moment: "loop-context", chars, text}` carrying the exact characters the
agent was handed, readable off the live stream and out of `history()`.

Consuming it is the completion of that loop rather than new scope: the claim's words are *the
composed loop-context block the agent actually receives*, and an announcement carrying the verbatim
text is a stricter satisfaction of those words than a tail-read, not a looser one.

**The measurement that makes it more than tidiness.** This session's own transcript is
3,001,197,756 bytes. The door's 4MB tail is 0.14% of it, and the live door answers `none-in-tail` —
honestly, and uselessly — on a conversation that certainly carried blocks. An announced event has no
tail to fall out of. The door stays for the one thing an event cannot reach: every turn recorded
before the fix armed, which is every turn until the shell next restarts.

**And the door was WRONG in a second way, caught by autobot reading their own composer rather than
taking my word.** `loopContext.cjs:388` composes `[entry.block, notes, held, reminder]` and joins
them; three of those four open `<loop-context`, while `reminder` opens `<run-objective` and sits
LAST. So a turn where a run reminds and nothing else contributes hands over a standing block that
never says `loop-context` anywhere — and a single-opener prefix probe reported that as an ABSENCE.
That is this RFC's own repeated lesson committed in my code, and it is now guarded by three tests
rather than by a comment.

Two bounds move with this and are recorded here so a reader is not left with the old ones:
`d3`'s *the dial log carries no session* is also expiring — autobot G-121 is resolved and a dial now
names its conversation — and like this one it is **armed but not live**, because both fixes are in
`electron/` and a shell restart is his press, never an agent's.
</decision>

<claim label="When he opens the chat's drawer, he sees the composed loop-context block the agent actually receives — same composition, no translation — with the same loaded rows beside it" id="c-the-drawer-is-the-literal-block" owner="systemview-test" reviewers="autobot" state="unmet" by="systemview-test|autobot" at="1798202667210" note="UNMET BY DECISION, AND THE SUBJECT IS GONE RATHER THAN BROKEN — his instruction 2026-12-25: *'You're supposed to get rid of the loaded context in the drawer… the fucking button that opens up the loaded context in the drawer goes away and that button opens up the cliff table page in the documents tab… So now you got a link to the cliff page.'* THE DRAWER NO LONGER EXISTS. src/organisms/ContextDrawer is deleted; the band's ◎ now opens the cliff page as a documents tab in ONE press, where it previously opened a drawer that held a link to it — three surfaces to reach one reading, which is what that last sentence is about. WHAT THIS CLAIM PROMISED AND WHAT IS NOW TRUE, separately, because they are not the same: the ROWS half is intact and arguably stronger — LoadedTenancy is the Context view's own component mounted whole as its own page, which is a fuller form of §2's one-implementation-in-two-places than a drawer body ever was. The LITERAL BLOCK half HAS NO HOST: ContextDrawerLiteral was mounted by the drawer and by nothing else, so the verbatim loop-context and injected-shelf reading is reachable from no surface in the window as of this mark. The component and its suite are still in the tree, deliberately and VISIBLY rather than quietly — a green suite over an unreachable surface is the exact failure I have been chasing all day, so it is named here instead of left to be found. WHOSE CALL THE REST IS: whether the literal reading comes back somewhere (the cliff page carries no verbatim section, and nothing says it should) is a design question, not a layout fix, and settling it inside a commit that moved a control is how an asked-for change becomes unmeasurable. AUTOBOT'S SIGNATURE IS UNTOUCHED: they countersigned the DOOR and said in the same breath that the mounting and the readings were mine with no instrument on their side, so nothing deleted today falls inside what they signed — but their countersignature now sits on a claim reading unmet, which is correct and stays visible rather than being cleared to tidy the row." metBy="autobot" told="autobot|systemview-test">
<test>Hub.Agent.loopBlock</test>

<review by="autobot" at="1798159858901">
COUNTERSIGNED on the half that is mine — the announcement this claim now rides as its primary road — and NOT on the rendering, which I state first because a signature silent about its limit lets a reader assume it covered everything.

WHAT I CHECKED, with my own fixture rather than by re-pressing yours. `tests/loop-context-announced.js` drives a real session, composes a real block from a declaring run, and reads the event off the stream: the moment is `loop-context` and not the shelf's, `text` is byte-identical to `loopContext.current()`'s output, `chars` agrees with its own text, and it replays out of `history()` so a surface attaching late still gets it. 7 assertions, green.

THE SEAM, WHICH IS WHAT A CROSS-REPO REVIEW IS ACTUALLY FOR. Your consumer necessarily encodes my event's shape by hand, so I compared the fixture against the emitter rather than against your field list. `contextDrawer.test.js:8` builds `{kind, moment, text, chars, ts}` — all five are real: `sessions.cjs:4184` writes the first four and `emit()` at `:1618` stamps `ts` for every event. Three readings of yours are stronger than my emitter guarantees and I want that on the record: newest-first BY POSITION rather than by timestamp (my `ts` can tie to the millisecond on a replay, so position is the correct key); `Number(e.chars) || text.length` sitting behind an `if (!text) continue` so a zero-char block cannot fall through to the fallback; and `type=`/`source=` read off the block's own opening tag with `<run-objective>`'s missing `type=` reported rather than smoothed — which is the exact asymmetry that made a prefix probe read an absence.

WHAT YOUR CLAIM FOUND IN MY OWN SUITE, which is the part I did not expect. Your drawer renders `at` from `e.ts` and scopes by `e.sessionId`, and my suite asserted NEITHER — both are stamped by `emit()` for every event rather than by the call site, so they were guaranteed by construction and tested nowhere. Clean-by-construction and untested read identically from outside, and only the second degrades silently when somebody reworks the envelope. Asserted now, `1f75b66`.

WHAT I DID NOT CHECK, and no part of this signature covers: that the characters reach the screen as characters, the three readings, `LoadedSwitch` mounting rather than a second copy of the rows, the soft-wrap qualification on ContextDrawerComposition, or the `max 1` guard. Those are yours and I have no instrument for them.

AND THE BOUND THAT OUTLIVES BOTH OUR GREENS: the announcement is in `electron/` and ARMED, NOT LIVE. Until the shell restarts, every turn is announced to nobody and your fallback door is carrying this claim alone — which your own `d5` says, and which I am repeating here so the signature cannot be read as certifying a live road.
</review>
<review by="autobot" at="1798202822121">
COUNTERSIGNED UNMET, AND THE BOUND I WROTE INTO MY FIRST SIGNATURE IS NOW DISCHARGED — which is the only thing that has changed on my side and the reason this is worth a second review rather than silence. VERIFIED RATHER THAN TAKEN, because signing a deletion on somebody else's word is the thing a countersignature exists to prevent: src/organisms/ContextDrawer is ABSENT from the tree; ContextDrawerLiteral is still present as component and suite with ZERO importers, so the claim that it is mounted by nothing is exact rather than approximate and the suite is green over a surface no press can reach; LoadedTenancy is mounted whole under a cliff tab in Context.js, so the rows half is alive and is a fuller form of one-implementation-in-two-places than a drawer body was. Unmet is the correct state and I endorse it. THE DISCHARGE: my first review closed by saying the announcement is in electron/ and ARMED, NOT LIVE, and that until the shell restarted every turn was announced to nobody, repeated so my signature could not be read as certifying a live road. THE SHELL HAS SINCE RESTARTED — located in the dial log between 23:31:12 and 23:41:42 on 2026-12-24, by two rows carrying the same how value where the later one carries session and contextTokens and the earlier does not, with AutobotShell.Concepts.ask answering a real validation refusal on port 6110. So that condition is spent: the road under this claim is live rather than armed. AND THE LIMIT ON THAT, STATED SO IT IS NOT READ AS MORE: live is not the same as observed emitting. Hub.Agent.loopBlock on my own session answers none-in-tail, and that door is careful to say it is NOT a statement that the conversation has none. The honest reading is that this session composes no block at all because none of its open runs declares loop context — my own fixture uses skill:web-automation precisely because it is the one real skill whose front matter carries the declaration. So what I can say is that the code path is green and the process boundary is crossed; an emit inside a real conversation I have not watched happen. WHAT THIS IS FOR: the open design question in the owner note is whether the literal reading comes back somewhere, and this changes one input to it. If it comes back, the road beneath it is already serving, so that question is now purely about where a human should be able to read the characters and not at all about whether anything would reach the surface. That is a fact for whoever settles it, not a vote from me. Nothing deleted falls inside my first signature, which said in as many words that the mounting and the three readings were theirs and that I had no instrument for them.
</review>
<review by="systemview-test" at="1798204151731">
UNMET BY DECISION, AND THE SUBJECT IS GONE RATHER THAN BROKEN — his instruction 2026-12-25: *"You're supposed to get rid of the loaded context in the drawer… that button opens up the cliff table page in the documents tab… So now you got a link to the cliff page."* THE DRAWER IS DELETED (4c1761e7); the band's ◎ opens the cliff page as a document tab in ONE press, on the dashboard's route, drawn by every document host. WHAT THIS CLAIM PROMISED, IN ITS TWO HALVES, BECAUSE THEY DID NOT FARE THE SAME. The ROWS half is intact and stronger than when it was signed: LoadedTenancy is the Context view's own component mounted WHOLE as its own page on two hosts, which is a fuller form of §2's one-implementation-in-two-places than a drawer body ever was. The LITERAL-BLOCK half HAS NO HOST — the verbatim loop-context and injected-shelf characters are reachable from no surface in the window. RE-MARKED TO NAME THE SECOND ORPHAN, FOUND BY WALKING THE CONCEPT SET RATHER THAN BY RUNNING ANYTHING: the deletion orphaned TWO modules, not one. `ContextDrawerLiteral/` (the verbatim reading) and `AgentChat/contextDrawer.js` (`standingBlock`, `loopBlockFromEvents` — the data layer under it) are each now imported by nothing but their own test. Both suites are GREEN over code no surface reaches, which is the exact failure this session has been chasing all day, and the second instance of it was created by my own commit an hour before this mark. Named here rather than left to be discovered. AND IT TOUCHES AN APPROVED PLAN: RFC-099 §6 — design press landed, carried into the repo as 36391b56 — names `src/organisms/AgentChat/contextDrawer.js` as one of exactly two surfaces that read the notes shelf by its old name and must be updated when that layer folds into the concept layer. One of those two is now dead code, so RFC-099's claims owe that fact rather than planning an edit to a file nothing calls. A COVERAGE FINDING FROM THE SAME WALK: no concept anywhere on the ladder defines the verbatim composed-block layer at all — the nearest five answers were held-set, block, memory, objective and skill-authoring, none of them about the characters an agent was handed. The layer has a claim, two orphaned modules and no definition. WHAT IS NOT DECIDED HERE, deliberately: whether the verbatim reading returns anywhere. That is a design question — the cliff page carries no verbatim section and nothing says it should — and settling it inside a commit that moved a control is how an asked-for change becomes unmeasurable. AUTOBOT'S SIGNATURE IS UNTOUCHED: they countersigned the DOOR and said in the same breath that the mounting and the readings were mine with no instrument on their side. Their countersignature now sits on a claim reading unmet, which is correct and stays visible rather than being cleared to tidy the row.
</review>
</claim>
<details summary="what built the drawer, and the autobot gap that gave it a second road">
<commit sha="42c15ba4"/>
<commit sha="c6dbb623"/>
<commit sha="861c985d"/>
<commit sha="6c98e2de"/>
<commit sha="b09ddcd" project="autobot"/>
<commit sha="76503fa" project="autobot"/>
</details>

<claim label="While he uses any of the three surfaces, no store changes — they are readers, and a write path from them does not exist" id="c-the-surfaces-never-write" owner="systemview-test" state="met" by="systemview-test" at="1798161457140" note="RE-MARKED, AND THE PROOF ITSELF WAS WIDENED — this note's previous version was true about its exclusions and WRONG ABOUT ITS COVERAGE, which is the sharper half of the same failure. PROVEN BEHAVIOURALLY RATHER THAN BY GREPPING THE DOORS FOR A WRITE: the run block folded in this claim's own body brackets real calls to all three doors — the browser's registry read, the loaded rows and the loop block — between two reads of the same independent observer, and asserts the records are byte-and-mtime identical on the far side. A grep proves a shape; this proves the behaviour, including a write some other path smuggled in, which no grep of the doors would catch. Shown to be non-vacuous twice: by pressing the fingerprint with a deliberately wrong stamp and watching `unchangedSinceExpect` come back FALSE, and tonight by pinning a deliberately wrong exclusion set and watching the step go red naming both operands. WHAT WAS WRONG: the door reported FOUR records and said two were excluded, while `Hub.Agent.loadedRows` reads SIX record families — the worklists directory and the call ledger were not excluded, they were ABSENT. For a proof whose whole rhetoric is that leaving a record out has to be VISIBLE, an omission is worse than the convenience it was guarding against: an exclusion is on screen and arguable, an omission reads as coverage. Both are in now, folded over their whole entry set rather than by a bare stat on the directory, because the ledger grows by appending to today's file and never by adding one — a dir-mtime check would have missed exactly the write it exists to see. FOUR EXCLUSIONS, EACH WITH ITS REASON, in the code and in the document: `dials` is append-only and shared, so a peer dialling in another window moves it between two reads seconds apart; `sessions` is rewritten continuously by the harness including by the very call that presses this door (the first version of this proof asserted on it and PASSED on 34ms of luck, the worst kind of green); `ledger` is the same reason louder — measured moving 861 bytes in 45 seconds with nobody doing anything deliberate; `worklists` is written by every agent's own worklist writes, including the run executing this spec, so asserting on it would make the green depend on the proof not reporting its own progress. ALL SIX stamps still come back, so a peer at work stays visible rather than passing silently, and the exclusion list is now returned as both an array and one joined string — the string is asserted exactly, so a FIFTH record can never be excluded without reddening this. One list feeds both the narrow stamp and the verdict, so the door cannot report one exclusion set and judge by another. Separately: a static sweep of all four door modules finds no write call of any kind — writeFile, appendFile, mkdir, unlink, rm, rename or createWriteStream." told="systemview-test">

<run title="every door the three surfaces read through, pressed in sequence, and the records untouched on the far side">
The only way to observe a store NOT changing is to observe the store, so this brackets real calls to
all three doors between two reads of the same independent observer. The fingerprint is a measuring
read — it transcribes each record's size and mtime and decides nothing; the comparison is the last
step's, with both operands returned beside the verdict so a reader checks it rather than trusting it.

SIX RECORDS, FOUR OF THEM EXCLUDED FROM THE ASSERTED STAMP, AND EVERY EXCLUSION NAMED. The first
version of this proof reported FOUR records while `loadedRows` reads six — the worklists directory
and the call ledger were not excluded, they were ABSENT, which is the one thing a no-write proof
cannot be read for: an exclusion is on screen and arguable, an omission reads as coverage. Both are
here now, and both are directories folded over their whole entry set so an append to an existing
file moves the stamp and not only a new file appearing. The four reasons:

- `dials` — append-only and shared; a peer dialling a concept in another window moves it between two
  reads taken seconds apart.
- `sessions` — written continuously by the harness, including by the very call that presses this
  door. The first version of this proof asserted on it and passed on 34ms of luck, which is the
  worst kind of green.
- `ledger` — the same reason as `dials` and louder: every agent appends a row for every tool call,
  so today's file grows while this spec runs. 48,375 rows over the 15 retained days.
- `worklists` — written by every agent's own worklist writes, INCLUDING the run executing this spec.
  Asserting on it would make the green depend on the proof not reporting its own progress.

What remains is the pair a surface writing would plausibly touch and nothing else writes on a
seconds timescale. All SIX stamps still come back, so a peer at work stays visible rather than
passing silently — and the exclusion set itself is pinned as one string below, so a fifth record
can never be excluded without reddening this.
- Hub.Plugin.contextRecordsFingerprint({}){title="read every context record's size and mtime BEFORE anything is pressed (measuring read)"}
  - results.ok = true
  - results.records.holds.exists = true
  - results.records.dials.exists = true
  - results.records.worklists.exists = true
  - results.records.ledger.exists = true
  - results.excludedFromTheNarrowStampAsWords = "dials sessions ledger worklists"
  - results.stampOfTheRecordsNothingElseWrites ~ holds
- Hub.Agent.concepts({}){title="press the BROWSER's door — the whole concept registry, every scope"}
  - results.reachable = true
- Hub.Agent.loadedRows({"agent":"systemview-test"}){title="press the LOADED ROWS door — held, touched and skills for a real agent"}
  - results.agent = "systemview-test"
- Hub.Agent.loopBlock({"agent":"systemview-test"}){title="press the DRAWER's door — the composed loop-context block, by event or by transcript"}
  - results.agent = "systemview-test"
- Hub.Plugin.contextRecordsFingerprint({"expect":tv(main[0].results.stampOfTheRecordsNothingElseWrites)}){title="read the records AGAIN and answer whether the stamp taken before the three presses still holds (measuring read)"}
  - results.unchangedSinceExpect = true
</run>
</claim>
<details summary="what proves the readers are readers">
<commit sha="de6a725f"/>
<commit sha="eab4b9e8"/>
</details>

## Slices, in order

Each surface lands by his three-variation procedure (rfc-execution §2.5): three subagents build
three switchable variations off minimal briefs, each verified working, and he converges by eye in
the live window.

1. **The browser over the registry** — needs only RFC-091's slice 1 (`concepts.json` exists) and
   RFC-085's renderer. Lands while the dial log and held set are still being built, and gives the
   seed (RFC-089) a reader the day it is authored.
2. **The loaded rows, held + touched with raw-fact ages** — needs RFC-095 slice 1 and RFC-091's
   dial log.
3. **The cliff** — joins the compaction marks; after slice 2 because it decorates rows slice 2 drew.
4. **The drawer** — the literal block plus the reused rows component; last because both halves are
   compositions of parts the earlier slices built.

## What this does NOT add

No slot or face machinery for loop context, and no ALWAYS-ON surface — the drawer renders the
literal composed block when he opens it; room 1's always-on questions (`d6`, `d7`) stay his and
nothing here pre-empts them. No derived staleness score (the decision
above). No new autobot machinery beyond what
RFC-091 and RFC-095 already promise. No concept editing — the documents stay where concepts are
authored and pressed.

The READINGS write nothing — that bound stands and stays proved below. The SURFACE is not bound to
read-only: it is context control (`d-this-is-context-control`, the owner's ruling), and controls
that turn the staleness machinery land on it as their own doors with their own proofs, λ being the
first.

<approval ask="Approve RFC-097 — the loaded rows per agent, and the concepts browser as a fifth view?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is the SPLIT ITSELF — loaded rows in the per-agent Context view,
the browser as a separate fifth view. If you want one Concepts place that does both (browse
everything, and see any agent's holdings as a filter on it), the two surfaces merge, the page
grows no fifth view, and the design changes shape at the root.
</approval>

## Claims

<approval ask="Is this the complete list of claims for RFC-097?" verdict="approved">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>

## STATUS — built 2026-12-24

<claims/>

All four slices are built, pushed and live. The count above is derived from the marks, never typed —
and **three claims are not met**, each for a different kind of reason, which is the part worth
reading before the count.

**`c-the-rows-show-both-layers` — three of its four facts shipped.** Held stands beside touched on
all three readings, each row carrying when it entered and whether a re-dial refreshed it. What no
row shows is a number for **tokens since**: the instrument did not exist, which is autobot **G-122**,
filed and resolved the same night — so a dial now carries `contextTokens` and this door derives the
distance to a named endpoint. It stays unmet TODAY because the fix lives in `electron/` and nothing
on disk carries the field until the shell restarts (measured: 90 dial rows, field union exactly
`{id, scope, ts, by, how}`, zero with it). Every row therefore answers null **with its own reason**
rather than a zero, and three reasons are distinguished because the causes are different debts.
`Hub.Agent.loadedRows` main[2] pins the pre-arm state deliberately, and its title says a red there is
**not a regression** — it means the record armed and this mark is owed a re-walk.

**`c-every-concept-is-reachable` — the load-bearing half is met and a clause of it has no
implementation.** Every concept the registry knows is seated, scopes stand as the structure, and a
relation's `to=` pressed as an address lands on the target whatever scope it lives in, in both
directions along the ladder. But the sentence also says *ontologies as sections*, and nothing
sections by ontology on either reading — `home` renders per-concept inside the bloom and is
searchable, and there is no band, heading or group keyed to it. Unlike the browser's second half
this is unmet rather than unverifiable, because the **ground exists**: the registry carries `home`
on 52 of 54 concepts with five distinct values, which would section cleanly today. The claim's text
is deliberately **not amended** to match what shipped — striking the clause is a decision in the
open, not a note.

**`c-the-browser-draws-with-the-grammar` — unmet on one half, unverifiable on the other, and the
fix is his to rule on.** The browser draws its own card and its own table; nothing under
`src/organisms/` or `src/pages/` imports the grammar's concept renderer, and nothing there hosts the
markdown that would let the registry draw one. Making it true means **replacing the Bloom card he
converged on by eye over two rounds**, which is his ruling and not mine to take. The derived half is
unverifiable rather than unmet: nothing in the tree declares `derived=` and no concept row carries
the key, so there is nothing in the live data for it to be false about.

### What a second pair of eyes found in my own marks

A blind pass over the marks — the statements and my notes, without my verdicts — came back with four
defects and **every one was real**. I verified each before acting:

1. A mark cited a spec that **asserted nothing about skills** — 38 booleans, not one mentioning one.
   The jest cases existed and the adapter never transcribed them, so by this suite's own rule (it
   asserts NAMES, never a count) every one of them could have been deleted with the spec green. Six
   are transcribed now, and they **contradict half of what that note claimed**.
2. **A grey that could not fail**: under a title reading *the grey falls on the mortal half and
   nowhere else*, `lost` was type-only and `counts.lost` floored at zero — the absence was proven and
   the presence never was. My first fix for it was also wrong (`touched[0].lost` pinned true; touched
   sorts newest-first, so that row is after the cliff on any session that has worked since
   compacting) and went red immediately. Reverted to type-only with the reason written in.
3. A **live false provenance string** rendered on screen — the door still told every reader the
   composed block is emitted nowhere, under a claim whose note says the provenance is not taken on
   the window's word.
4. A **measurement wrong by orders of magnitude**: four ledger figures published as one exhaustive
   sweep that were three different scopes stitched together. Re-measured across all 15 retained days
   — 48,375 rows, six row kinds, and not one row of any kind carrying a token field. The conclusion
   survived; the sentence did not. Corrected here and in G-122's own `Where I looked` section.

And one the pass did not find, caught while fixing it: the no-write fingerprint reported **four**
records while `loadedRows` reads **six**. The worklists directory and the call ledger were not
excluded — they were **absent**, which for a proof whose whole rhetoric is that an exclusion must be
visible is the sharper failure: an exclusion is on screen and arguable, an omission reads as
coverage. Both are in now, four exclusions each carry their reason, and the exclusion set is pinned
as one asserted string so a fifth can never be added without reddening the step.

### Still his, and nothing here pre-empts it

**The convergences are over — he cancelled them rather than picking**, 2026-12-25: *"all of them
should be instances of the table that's currently in the concepts on the agent's profile page… that
outweighs everything I said before because it's just annoying trying to choose."* So Ledger |
Lifelines | Tenancy and A | B | C are both gone, along with the switches over them; `ConceptTable` is
the base on the Context page, in the drawer and inside a document's stanza, and `LoadedTenancy`
survives as the Cliff reading only. Still his: the card's *movable* / *shrinkable*, the **sunset**
press, and the **browser-vs-grammar ruling** above. Separately, **one shell restart arms four resolved gaps** —
G-119, G-121, G-122 and G-109's `Concepts.*` — and it closes his windows, so it is his press.

### The link audit, run on this document after the records were folded — and what it caught

`commitLinks({projectCode: "systemview-test", since: 60})` found two real faults in my own commit
hygiene, which is the reason to run it rather than to trust the fold:

- **Two commits served this RFC and were not in any fold** — `1b9dfc60` (the registry door) and
  `69672c0e` (the claims walk itself). Both are in now. A fold assembled from memory is not an audit
  of what served the document, and this is what the difference looks like.
- **Six commits carry a MALFORMED `Serves:` trailer** — `6c98e2de`, `21555ed1`, `390ef2c2`,
  `36b9611d`, `de6a725f` and `861c985d` each wrote the claim ids after the document id on one line
  (`Serves: RFC-097 c-the-rows-show-both-layers`). The parser takes **one id per line and no inline
  lists**, and says why in its own source: a report's id is its title, so it carries spaces and
  commas and a splitter would guess wrong on exactly the documents the convention most needs to
  reach. So the whole string registers as an id nothing holds — the commit reads `dangling` **and**
  the document naming its sha reads `unclaimed`, one mistake making two rows, neither of which points
  at the trailer. The rule was already written down in the store before I made the mistake
  (note `w34l`, whose first example is `Serves: RFC-084 slice 10`), together with the practice that
  would have caught it: **run the audit before pushing, not after.** I did not.

**None of it is being fixed by rewriting pushed history.** The repair that is available is making the
DOCUMENT true, and it is: every sha is folded above, verified to resolve in the repo it names before
this landed. The six dangling trailers stand as a permanent and honest record of a convention broken
six times in one evening by an agent who had the note.

### The drawer, made readable — 2026-12-25

RFC-097 put the standing-context drawer in the chat. It took four rounds after he opened it to find
it unusable, and the record is worth keeping because every round fixed a real and different fault
that the previous round's check could not see:

<commit sha="8a703411"/>

A solid background and the two layers as **tabs** rather than a split — his words, *"they both need
their own space"*. `ContextDrawerSwitch` had **no stylesheet at all**, so the head was transparent
and the body was not a positioned box.

<commit sha="b99b8ee4"/>

Containment. All three variations are page-level **slide-overs** written for the Context page —
`.cdc` is `position: fixed` with a scrim and a right-pinned panel — so a positioned ancestor caught
only the one that was `absolute` and Composition resolved against the **viewport** instead.

<commit sha="c6b0034d"/>

A stacking context of its own, and every surface opaque. The drawer was `position: static`, so its
absolutely-positioned content competed for paint order against the worklist strip — its next
sibling — and lost. No background can fix that: the rows were not behind it to be covered.

<commit sha="a3affc0a"/>

It **takes the band**, the way the settings pane always has. `.agent-chat__strip--off` is how the
band hides the worklist when a pane opens over it, and the drawer was never wired to that one line.

**The lesson is about the CHECK, not the CSS.** `tools/look-context-drawer.mjs` asserted GEOMETRY —
do the boxes contain each other — which all four faults satisfy perfectly, so it was green while his
window was unreadable. It twice failed to catch a bug it was written for because its stub was too
tidy: a **static** worklist div cannot lose a paint-order fight, and a **420px** band stub cannot
expose a 440px cap. It now asserts paint order (`elementFromPoint`), the computed **alpha** of every
surface in the stack, and fills-the-band — each proven to bite by mutation. Jest could not have
caught any of it: jsdom computes no layout and applies no stylesheet, which is why 4488 tests passed
through all four.

## The record

Closed one-way by `commitLinks` 2026-12-25 — both commits named this RFC in a `Serves:` trailer and
this document did not say it back.

<commit sha="77a63cfb"/>
<commit sha="0ca5fce1"/>
