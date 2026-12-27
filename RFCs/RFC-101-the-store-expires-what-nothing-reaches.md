# RFC-101 — The store expires what nothing reaches, and only a document is safe

<rfc id="RFC-101" arc="ARC-003-O-the-mortal-store"/>

<claims/>

**Terms**

- **`reach`** — one arrival of a record at an agent, through any of the five doors the store already logs: `lookup`, `search`, `traverse`, `held`, `delivered`.
- **the demand ledger** — `~/.autobot/context/concept-usage.jsonl`, one line per reach, read by `demandOn()` (`concepts.cjs`), which answers how often a record was reached, by whom, through which door, and **when it was last reached at all**.
- **anchor** — a tie that holds a record in existence: an edge it states, an edge pointing at it, a record filed under it, or a document declaring it.
- **coin** — a concept minted at write time by `remember({coin: true})`, into a scope rather than by a document's stanza.
- **graduate** — the `fork` verdict that moves a record's content into a document, where retention no longer applies to it as a store record.

Settled in conversation 2026-12-27, not in a planning report — he converged in the chat and commissioned the plan from it.

## The objective

Stored context stays small on its own, without anybody tending it, so writing things down stays cheap — an agent can coin and remember freely because the store drains itself.

What must last is in a document.

And the rate is **his**, not the system's: when the store starts getting noisy he can make it drain faster, from the window, without waiting for anybody.

## What it costs now

**Nothing in the store expires.** A record leaves three ways today: `forget()` by hand, collection when its last anchor leaves (`replaceFrom`, RFC-099 §2.5), and the `fork` verdict — which requires somebody to sit down and judge it. Age opens that judgment and never answers it, by design (RFC-099 §3.5). So in the absence of judgment, the store only grows.

**Measured on the live store today:** 244 records — 86 memories, 158 concepts. **127 of them (52%) have no reach on record through any door; 62 of 86 memories (72%) have none.** The usage ledger is 2.7 days old and holds 776 reaches, so that number is a floor on the evidence and not a verdict on the records — which is itself a design constraint rather than a footnote (§3.4).

**And the scope-minted coin is the one write with neither an anchor requirement nor a death.** A memory must state edges and is collected when the last one leaves. A document's concept retires when the document does. A coin minted into a scope requires no edge, so no anchor can ever leave, so nothing collects it — and nothing leads to it either, because the edges it never stated are what a walk would have followed.

**What degrades is not disk, it is the map.** Duplicate suspects, converging pairs, name collisions — the instruments measure that rot and nothing drains it. And every traversal of a well-remembered subject pays for a synthesis that never happened: twenty dated observations where one composed chapter belongs, re-synthesized at read time by whoever walks there.

**There is no dial.** `staleness.json` carries three knobs — `lambda`, `reabsorbBar`, `maxDelta` — and all three are about ATTENTION: how a held row decays, when it re-absorbs, when it fires. None is about LIFE. Nothing anywhere changes how fast anything in the store goes away.

## The design

### 3.1 · The clock runs from LAST REACH, not from birth

A record expires when **nothing has reached it** for the window. Not when it is old: the record dialed every week for eight months and the record untouched for eight months are the same age and are not the same record, which is the objection that kept a clock out of RFC-099 and it is correct. Reading the ledger instead of the birthday answers it — demand keeps a record alive, silence kills it, and age alone does neither.

The input exists and needs no new instrumentation: `demandOn({id, scope})` already returns `last`, the timestamp of the most recent reach through any door, `null` when nothing ever reached it. Where `last` is null the clock runs from the record's own `at`.

**Any door counts, `delivered` included.** A subscribed memory that meets an agent at every compaction is never looked up and is working every day; counting only pull-doors would expire exactly the records the system chose to push. This is the piece most worth rejecting and the approval block says so.

<claim id="c-silence-takes-a-record-and-any-reach-keeps-it" kind="contractual" owner="autobot" state="met" by="autobot" at="1798387861000" note="MET. Built in a75f548 (concepts.cjs expiring/sweepExpired). The clock reads demandOn().last and falls back to the record's own at, so AGE decides nothing: the world below holds seven records of one age and the sweep takes exactly one. THE FIVE DOORS ARE THE POINT and the single count is what proves all of them — five records each reached through exactly one door (lookup, search, traverse, held, delivered) plus one silent record plus one a document declares; expired reads 1 and names the silent one, so a door that failed to count would show up as 2 or more. THE PER-DOOR ISOLATION IS ALSO HELD SEPARATELY, in tests/expiry.js, which rebuilds the world once per door so each has its own store and no door can ride another's green — that is the row-per-door the authoring pass asked for, and it is in autobot's gate rather than only here. And delivered is asserted by name because it is the clause the approval block says is most worth rejecting: a subscribed record meets an agent without ever being looked up, and counting pull-doors alone would expire exactly what the system chose to push. BOUND: the gate's store is scratch per hub process, so this buys the module's behaviour through the real doors and not the live store's." told="autobot|systemview-test">
When an agent asks the store for what it holds after the sweep has run, a record nothing has reached for longer than the window is gone — and one reached inside that window is still there, whether somebody looked it up, searched it, walked to it, held it, or it was delivered to them at a moment without being asked for.

<run project="autobot" title="one age, seven records, five doors — the sweep takes only the silent one">
- Autobot.Test.conceptsReset({}){title="a fresh scratch store, so nothing here rides another spec's world"}
  - results.concepts = 0
- Autobot.Test.conceptsDeclare({"id":"anchor","scope":"agent:spec-gate","label":"anchor","body":"the subject every record below is about, declared by a document","home":"RFCs/RFC-101-fixture.md","at":1781120000000}){title="the anchor — document-declared and 200 days silent, so the clock must spare it"}
  - results.ok = true
- Autobot.Test.conceptsDeclare({"id":"silent","scope":"agent:spec-gate","kind":"memory","label":"silent","body":"nothing has reached this since it was written","at":1790624000000,"relations":[{"verb":"relates-to","to":"concept:agent:spec-gate:anchor"}]}){title="90 days old and never reached"}
  - results.ok = true
- Autobot.Test.conceptsDeclare({"id":"by-lookup","scope":"agent:spec-gate","kind":"memory","label":"by lookup","body":"same age as the silent one, reached only by lookup","at":1790624000000,"relations":[{"verb":"relates-to","to":"concept:agent:spec-gate:anchor"}]}){title="the same age as the silent record — only the ledger tells them apart"}
  - results.ok = true
- Autobot.Test.conceptsDeclare({"id":"by-search","scope":"agent:spec-gate","kind":"memory","label":"by search","body":"same age, reached only by search","at":1790624000000,"relations":[{"verb":"relates-to","to":"concept:agent:spec-gate:anchor"}]}){title="same age, one reach by search"}
  - results.ok = true
- Autobot.Test.conceptsDeclare({"id":"by-traverse","scope":"agent:spec-gate","kind":"memory","label":"by traverse","body":"same age, reached only by walking to it","at":1790624000000,"relations":[{"verb":"relates-to","to":"concept:agent:spec-gate:anchor"}]}){title="same age, one reach by traverse"}
  - results.ok = true
- Autobot.Test.conceptsDeclare({"id":"by-held","scope":"agent:spec-gate","kind":"memory","label":"by held","body":"same age, reached only by being held on a run","at":1790624000000,"relations":[{"verb":"relates-to","to":"concept:agent:spec-gate:anchor"}]}){title="same age, one reach by held"}
  - results.ok = true
- Autobot.Test.conceptsDeclare({"id":"by-delivered","scope":"agent:spec-gate","kind":"memory","label":"by delivered","body":"same age, never looked up — only delivered at a moment","at":1790624000000,"relations":[{"verb":"relates-to","to":"concept:agent:spec-gate:anchor"}]}){title="the clause most worth rejecting — a record nobody ever asked for"}
  - results.ok = true
- Autobot.Test.conceptsLogDial({"id":"anchor","scope":"agent:spec-gate","how":"search","by":"spec","at":1781120000000}){title="the HORIZON — evidence reaching back 200 days, so a 30-day question is answerable"}
  - results.ok = true
- Autobot.Test.conceptsLogDial({"id":"by-lookup","scope":"agent:spec-gate","how":"lookup","by":"spec","at":1798227200000}){title="one reach, two days ago, through the lookup door"}
  - results.ok = true
- Autobot.Test.conceptsLogDial({"id":"by-search","scope":"agent:spec-gate","how":"search","by":"spec","at":1798227200000}){title="one reach through the search door"}
  - results.ok = true
- Autobot.Test.conceptsLogDial({"id":"by-traverse","scope":"agent:spec-gate","how":"traverse","by":"spec","at":1798227200000}){title="one reach through the traverse door"}
  - results.ok = true
- Autobot.Test.conceptsLogDial({"id":"by-held","scope":"agent:spec-gate","how":"held","by":"spec","at":1798227200000}){title="one reach through the held door"}
  - results.ok = true
- Autobot.Test.conceptsLogDial({"id":"by-delivered","scope":"agent:spec-gate","how":"delivered","by":"spec","at":1798227200000}){title="one DELIVERY — never looked up, and it must still count"}
  - results.ok = true
- Autobot.Test.expirySweep({"windowDays":30,"now":1798400000000}){title="THE SWEEP, not the decider — the sentence says 'after the sweep has run', and a verdict removes nothing"}
  - results.ran = true
  - results.wrote = true
  - results.count = 1
  - results.expired[0].id = silent
  - results.expired[0].kind = memory
- Autobot.Test.gateDoorList({"limit":50}){title="AND THE STORE'S OWN ANSWER TO AN AGENT ASKING WHAT IT HOLDS — the published door, which is the sentence's actual subject"}
  - results.isError = false
  - results.text ~ by-delivered
- Autobot.Test.conceptsExists({"id":"silent","scope":"agent:spec-gate"}){title="the silent one is really gone from the store, not merely named in a verdict"}
  - results.found = false
- Autobot.Test.conceptsExists({"id":"by-delivered","scope":"agent:spec-gate"}){title="and the record kept ONLY by a delivery is still there — the clause most worth rejecting, read off the store"}
  - results.found = true
</run>
</claim>

**Do these claims add up to the intent?** The intent of §3.1 is that demand keeps a record alive and silence kills it, with age deciding nothing — and one look at a store holding both kinds of record answers all of it, which is why it is one claim and not three. The clause most likely to be wrong is inside it on purpose: a record reached ONLY by delivery is the case the approval block names as worth rejecting, so it is checked by the same look rather than left to be argued about later. What this claim does not cover is the sweep's own refusal and the account it gives, which are `3.4`'s.

**And its proof owes a row per door, not one count** — the sentence names five, so a single green can pass while one of them is wired wrong. Each of `lookup`, `search`, `traverse`, `held` and `delivered` gets its own reach written by its own real writer, and its own surviving record afterwards.

### 3.2 · A coin states its anchors, like a memory

`remember({coin: true})` refuses a mint that states no edge, in the same shape as the edgeless-memory refusal (RFC-092's gate, RFC-099's edge requirement): the nearest existing concepts, and what it would take. The bar is the one already set for memories — one or more, `relates-to` is a real answer — and the test is the author's own: *would you have coined it if you could not tie it to anything?*

A coin is then collected when its last anchor leaves, exactly as a memory is, and stands under the same clock as everything else in the store.

<claim id="c-a-coin-must-say-what-it-is-about" kind="contractual" owner="autobot" state="met" by="autobot" at="1798387922000" note="MET, and what it closed was a LEAK rather than an absent bar. The mint ran forty lines above the memory's edge law, so an edgeless coin:true MINTED THE CONCEPT AND THEN REFUSED THE SAVE — the agent told no, the store keeping a drawer with its name on it, on the refusal path where nobody looks. Measured through this door before the fix (refused law=edge, the concept standing in the rows after) and after (refused law=coin-anchor, nothing minted). The run below asserts the ORDER, which is the whole fix: refused AND not present. A SELF-EDGE IS NOT AN ANCHOR and that is asserted separately because the suite's own fixture was doing it — it stated an edge back to the concept being coined, which satisfies a law that only COUNTS edges while saying nothing about what the coin is about; that fixture is how the rule met a real instance on its first run. The kept control is in the same world so the refusal reads as a floor and not a wall. BOUND: scratch store per hub process." told="autobot|systemview-test">
When an agent mints a new concept without saying what it is about, it is refused and shown the nearest concepts that already exist — never handed an empty drawer with its name on it.
<thread id="t1">
</thread>

<run project="autobot" title="an edgeless coin is refused AND nothing is minted — then the same save with a real anchor is kept">
- Autobot.Test.conceptsReset({}){title="a fresh scratch store"}
  - results.concepts = 0
- Autobot.Test.conceptsDeclare({"id":"real-anchor","scope":"agent:spec-gate","label":"real anchor","body":"a concept that already exists, so nearest has something true to say and a coin has something to be about"}){title="the world — one existing concept"}
  - results.ok = true
- Autobot.Test.gateRemember({"text":"An observation stating no edges at all, naming a concept that does not exist.","title":"would be drawer","concept":"would-be-drawer","coin":true}){title="the refusal — it names the anchor law, AND it shows the nearest concepts that already exist, which is the second half of the sentence and was going unasserted in a world built for it"}
  - results.refused = true
  - results.law = coin-anchor
  - results.nearest[0].id = real-anchor
- Autobot.Test.conceptsExists({"id":"would-be-drawer","scope":"agent:spec-gate"}){title="THE ORDER IS THE FIX — the refused mint left nothing behind"}
  - results.found = false
- Autobot.Test.gateRemember({"text":"An observation whose only stated edge points back at the concept being coined.","title":"self drawer","concept":"self-drawer","coin":true,"relations":[{"verb":"relates-to","to":"concept:self-drawer"}]}){title="a self-edge satisfies a law that only counts — it is not an anchor"}
  - results.refused = true
  - results.law = coin-anchor
- Autobot.Test.conceptsExists({"id":"self-drawer","scope":"agent:spec-gate"}){title="and that one minted nothing either"}
  - results.found = false
- Autobot.Test.gateRemember({"text":"An observation about something that already exists.","title":"proper coin","concept":"proper-coin","coin":true,"relations":[{"verb":"relates-to","to":"concept:agent:spec-gate:real-anchor"}]}){title="THE CONTROL — the same save with a real anchor is kept, so the refusal is a floor and not a wall"}
  - results.coined = true
- Autobot.Test.conceptsExists({"id":"proper-coin","scope":"agent:spec-gate"}){title="the anchored coin is really in the store"}
  - results.found = true
</run>
</claim>

**Do these claims add up to the intent?** §3.2 asks for two things: the refusal at the write, and collection when the last anchor leaves.

**AND THE SECOND HALF WAS WRITTEN HERE ON A WRONG FACT, corrected rather than annotated.** This paragraph said collection "rides the path RFC-099 already proved for memories" and that claiming it again would be a second contract over one mechanism. It was not riding anything: `collect()` returned early on every row whose kind was not `memory`, so a coin's anchor could leave and nothing would ever take the coin — measured 2026-12-27, a coin with one anchor, that anchor removed, `collected: []`. The mechanism had to be built, and was (slice 1, `home` as the predicate). The claim still takes only the refusal, which is the right split for a different reason than the one given: the refusal is what an agent MEETS, and collection is now asserted in the guard suite and in `3.3`'s run, where the discriminating twin makes it checkable.

The deliberate remainder stands: nothing here claims a coin is good, only that it is tied to something, because whether a concept was worth minting is a judgment no check can make.

<details summary="what built the coin's anchor and the clock">
<commit sha="a75f548" project="autobot"/>
</details>

### 3.3 · Only a document is safe

Expiry and collection apply to **store records**: memories, and concepts minted into a scope. They do not apply to a concept a document DECLARES — that one has a home which already owns its life (`home=`, retired wholesale when the document's source is re-indexed), and it is safe because it is in a document.

So the escape is graduation and there is no other: a record whose content belongs to the system goes into a document's prose or stanza, through `fork`'s graduate verdict, and what stays behind in the store is on a clock. The judged path is unchanged; the clock is the default fate of the unjudged.

<claim id="c-a-document-s-concepts-are-not-on-the-clock" kind="contractual" owner="autobot" state="met" by="autobot" at="1798387983000" note="MET. `home` is the whole predicate and it already existed — replaceFrom stamps the declaring document's path on every concept a document declares, so this needed no new field: 143 of the 158 concepts in the live store carry one and are untouchable, and the 15 without are the governed set. THE DISCRIMINATOR IS THE POINT and the run carries it: a scope-minted TWIN under identical silence, same age, same ledger, which DOES go. Without that twin the assertion is satisfied by a sweep that never ran, and 'a document held it' could not be told from 'nothing happened' — which is exactly how this claim would read true while being unimplemented. The dial afterwards is through the store's own door, so what is asserted is that an agent asking for the concept GETS IT, not merely that a row survived in a file." told="autobot|systemview-test">
While a document declares a concept, an agent dialing that concept gets it back however long it has been since anybody reached for it — the clock never takes what a document is holding.

<run project="autobot" title="a document's concept survives what takes its scope-minted twin">
- Autobot.Test.conceptsReset({}){title="a fresh scratch store"}
  - results.concepts = 0
- Autobot.Test.conceptsDeclare({"id":"held-by-a-document","scope":"agent:spec-gate","label":"held by a document","body":"declared in a document's stanza, so its life is that document's","home":"RFCs/RFC-101-fixture.md","at":1781120000000}){title="200 days old, never reached, and a document is holding it"}
  - results.ok = true
- Autobot.Test.conceptsDeclare({"id":"minted-into-a-scope","scope":"agent:spec-gate","label":"minted into a scope","body":"the same silence and the same age, with no document behind it","at":1781120000000,"relations":[{"verb":"relates-to","to":"concept:agent:spec-gate:held-by-a-document"}]}){title="THE TWIN — identical silence, identical age, no home"}
  - results.ok = true
- Autobot.Test.conceptsLogDial({"id":"held-by-a-document","scope":"agent:spec-gate","how":"search","by":"spec","at":1781120000000}){title="the horizon, so the guard lets the sweep run at all"}
  - results.ok = true
- Autobot.Test.expirySweep({"windowDays":30,"now":1798400000000}){title="the sweep takes the twin and spares the document's — one ran, one went"}
  - results.ran = true
  - results.count = 1
  - results.expired[0].id = minted-into-a-scope
- Autobot.Test.conceptsAt({"id":"held-by-a-document","scope":"agent:spec-gate"}){title="AND AN AGENT DIALING IT STILL GETS IT — the claim is about the answer, not about a surviving row"}
  - results.ok = true
  - results.concept.id = held-by-a-document
- Autobot.Test.conceptsExists({"id":"minted-into-a-scope","scope":"agent:spec-gate"}){title="the discriminator — the twin really is gone, so sparing is not just 'nothing ran'"}
  - results.found = false
</run>
</claim>

**Do these claims add up to the intent?** This is the sentence the whole design rests on — *only a document is safe* — and it is the one a mistake would be most expensive in, because a sweep that reached a document's concepts would delete the system's own vocabulary while every surface still pointed at it. One dial after a sweep answers it. The other half of §3.3, that graduation is the only escape, needs no claim of its own: it is true by construction once this one holds and `fork` is unchanged.

### 3.4 · The sweep, and the guard that stops it eating the store on its first run

The sweep rides **session arrival**, beside `retireExpired` in `sweepDocuments` (`electron/agents/sessions.cjs`) — the moment where housekeeping already happens. No new process, no timer of its own.

For each store record: `last = demandOn(record).last ?? record.at`; if `now − last > window`, collect it through the path collection already takes.

**THE GUARD: the sweep does not run while the demand ledger is younger than the window.** The ledger spans 2.7 days today and the window will be measured in weeks, so an unguarded first run would read "never reached" off a log that simply did not exist yet and collect most of the store. The sweep reads the ledger's oldest entry, refuses when the horizon is short, and says which it did — a refusal somebody can see beats a deletion nobody can undo.

**It reports what it took**, in the arrival's own answer, by count and address. RFC-099's `c-nothing-disappears-silently` is a met claim about collection and this inherits it rather than carving an exception.

<claim id="c-the-sweep-refuses-an-evidence-horizon-shorter-than-its-window" kind="contractual" owner="autobot" state="met" by="autobot" at="1798387800000" note="MET, AND THE SENTENCE WAS NARROWED FIRST — it said 'an agent ARRIVING finds … and IS TOLD', and a blind pass on this document found nothing delivers either: the arrival calls sweepDocuments().catch(() => {}) and discards the result, so no agent is told anything. The delivery is now its own claim below and is UNMET; this one keeps what the runs actually prove. TWO ABSENCES THAT FAIL DIFFERENTLY, both asserted: an EMPTY ledger (a fresh install, where a horizon of nothing must read as no evidence and not as nothing-was-reached) and a SHORT one (today's real case — the live ledger spans 2.7 days where the window will be weeks). Either alone leaves the other open, and the empty case is the one that would have taken most of the store on a first arrival. The refusal says how far the evidence actually goes back, so the reason is readable rather than inferable. AND THE GUARD IS PROVEN TO LIFT, which is the control that stops the two refusals passing against a sweep that simply never runs: the same world with evidence outrunning the question runs and takes the record. The store-untouched half is asserted by count rather than by trusting the verdict's own word." told="autobot|systemview-test">
When the record of what has been reached does not go back as far as the window, the store is left untouched and the sweep's own answer says it stood down and how far back the evidence actually goes — rather than sweeping on evidence that did not exist yet.

<run project="autobot" title="an empty ledger and a short one both refuse — and the guard lifts when the evidence is long enough">
- Autobot.Test.conceptsReset({}){title="a fresh scratch store"}
  - results.concepts = 0
- Autobot.Test.conceptsDeclare({"id":"horizon-bearer","scope":"agent:spec-gate","label":"horizon bearer","body":"a document's concept whose reaches set how far the evidence goes back — never the record being measured","home":"RFCs/RFC-101-fixture.md","at":1772480000000}){title="the horizon is carried by a DIFFERENT record — stamping it on the subject would reach the thing being measured"}
  - results.ok = true
- Autobot.Test.conceptsDeclare({"id":"never-reached","scope":"agent:spec-gate","kind":"memory","label":"never reached","body":"300 days old and nothing has ever reached it — the record a bad sweep takes first","at":1772480000000,"relations":[{"verb":"relates-to","to":"concept:agent:spec-gate:horizon-bearer"}]}){title="the record at risk — old, and silent because nothing was ever written about reaching it"}
  - results.ok = true
- Autobot.Test.expiringAt({"windowDays":30,"now":1798400000000}){title="AN EMPTY LEDGER IS NO EVIDENCE, not 'nothing was reached' — the fresh-install case"}
  - results.ran = false
  - results.refused = horizon
  - results.count = 0
  - results.horizonDays = 0
- Autobot.Test.conceptsLogDial({"id":"horizon-bearer","scope":"agent:spec-gate","how":"lookup","by":"spec","at":1798227200000}){title="now a ledger exists, but it only reaches back two days"}
  - results.ok = true
- Autobot.Test.expiringAt({"windowDays":30,"now":1798400000000}){title="A SHORT LEDGER REFUSES TOO, and says how far back it actually goes — today's real case"}
  - results.ran = false
  - results.refused = horizon
  - results.horizonDays = 2
- Autobot.Test.conceptsExists({"id":"never-reached","scope":"agent:spec-gate"}){title="and the store is untouched — asserted, not taken on the verdict's word"}
  - results.found = true
- Autobot.Test.conceptsLogDial({"id":"horizon-bearer","scope":"agent:spec-gate","how":"search","by":"spec","at":1781120000000}){title="evidence now reaching back 200 days — further than the question"}
  - results.ok = true
- Autobot.Test.expiringAt({"windowDays":30,"now":1798400000000}){title="THE CONTROL — the guard lifts, so the refusals above are a guard and not a sweep that never runs"}
  - results.ran = true
  - results.count = 1
</run>
</claim>

<claim id="c-nothing-goes-without-being-named" kind="contractual" owner="autobot" state="met" by="autobot" at="1798387800000" note="MET, AND THE SENTENCE WAS CORRECTED BECAUSE IT READ FALSE COLD. It said the agent whose arrival ran the sweep 'is told … in that same arrival'. A blind pass traced the chain: sweepDocuments returns { parsed, unchanged, expiry } and its one production call site is sweepDocuments().catch(() => {}) — the report is handed back to a discard, and a grep across autobot's electron/ and systemview's api/, src/ and cli/ finds no consumer of .expiry anywhere. No agent was ever told. My own note said 'which is what sessions.cjs hands back on the arrival that ran it', which was exactly half the chain. What is true and now contracted: the answer NAMES what it took, and the removal is RECORDED — store-sweeps.jsonl, one line per run of the clock, refusals included, written after the write so it can never claim a removal that did not land. The delivery to an arriving agent is its own claim below, unmet, with a gap filed. Asserted on the address rather than only the count, because a number alone is not a thing anybody can walk back to; each row also carries how long it had been silent, which is the evidence for the removal rather than an assertion of it. AND THE FAILURE IS SAID RATHER THAN SWALLOWED — the call site wraps the sweep and, on a throw, hands back ran:false with the error on it; a bare catch there would read downstream as 'nothing expired', which is the same shape as a clean sweep and the one state a destructive feature must never have. That path was a real defect while building: concepts was not a module-level binding in sessions.cjs, so the first wiring threw a ReferenceError straight into a catch and the sweep would have silently never run." told="autobot|systemview-test">
When the sweep does take records, its own answer names how many went and which ones by address, and the removal is written to a record anybody can read afterwards — never a smaller store with no account of what left it.

<run project="autobot" title="the sweep's own answer carries the count and the addresses">
- Autobot.Test.conceptsReset({}){title="a fresh scratch store"}
  - results.concepts = 0
- Autobot.Test.conceptsDeclare({"id":"anchor","scope":"agent:spec-gate","label":"anchor","body":"the subject, held by a document","home":"RFCs/RFC-101-fixture.md","at":1781120000000}){title="the world's anchor"}
  - results.ok = true
- Autobot.Test.conceptsDeclare({"id":"goes-quietly","scope":"agent:spec-gate","kind":"memory","label":"goes quietly","body":"the record this claim is about — it must not be able to leave without being named","at":1790624000000,"relations":[{"verb":"relates-to","to":"concept:agent:spec-gate:anchor"}]}){title="one silent record, so the answer has something to name"}
  - results.ok = true
- Autobot.Test.conceptsLogDial({"id":"anchor","scope":"agent:spec-gate","how":"search","by":"spec","at":1781120000000}){title="the horizon"}
  - results.ok = true
- Autobot.Test.expirySweep({"windowDays":30,"now":1798400000000}){title="the count, the ADDRESS, and how long it had been silent — all on the answer the arrival gets"}
  - results.ran = true
  - results.wrote = true
  - results.count = 1
  - results.expired[0].id = goes-quietly
  - results.expired[0].address = concept:agent:spec-gate:goes-quietly
  - results.expired[0].silentDays = 90
- Autobot.Test.conceptsExists({"id":"goes-quietly","scope":"agent:spec-gate"}){title="it really went — the naming is of a removal, not instead of one"}
  - results.found = false
</run>
</claim>

<claim id="c-an-arriving-agent-is-told-what-the-sweep-took" kind="contractual" owner="autobot" state="unmet" by="systemview-test" at="1798387800000" note="NOT MET, and it is the largest hole in this design. §3.4 says the sweep 'reports what it took, in the arrival's own answer'. WHAT HAPPENS INSTEAD: sweepExpired composes the report, sweepDocuments carries it out as { parsed, unchanged, expiry }, and the arrival drops it — sweepDocuments().catch(() => {}) at sessions.cjs, with no consumer of .expiry anywhere in either repo. So a record can leave and no agent ever learns it from the system; the only way to find out is to read store-sweeps.jsonl, which this slice added and which is a record rather than a telling. WHY IT IS NOT BUILT RATHER THAN HALF-BUILT: the delivery is a real design decision the plan states in one sentence and does not design — which moment it rides (session-start composes from subscriptions and returns early when there are none), what budget it takes, and how it survives a compaction. Wiring a new block into every session's arrival at the end of this build is the kind of change that should be designed, not improvised. THE RISK IT CARRIES TODAY IS LOW AND MUST NOT STAY THAT WAY: the window ships at 0, so nothing is being swept at all — this debt has to be paid BEFORE the clock is ever turned on, because the first thing it protects against is a removal nobody saw. Filed as autobot G-160." told="autobot|systemview-test">
When the sweep takes records on an agent's arrival, that agent is told what went in the arrival itself — never left to discover a smaller store, or to go and read a log to find out.
</claim>

**Do these claims add up to the intent?** These two are the safety half of the design and they fail in opposite directions, which is why they are not one: the first is about a sweep that should not run, the second about one that did. Together they make the destructive act accountable — it cannot fire on evidence it does not have, and it cannot take anything quietly. What is deliberately unclaimed is WHERE the sweep runs: riding session arrival rather than a timer is a mechanism, and a timer that behaved identically would satisfy everything agreed here.

**AND A THIRD CLAIM JOINED THEM AFTER THE COMPLETENESS PRESS, which is a visible edit to an approved contract and is said as one rather than slipped in.** Both sentences above originally promised that an agent ARRIVING IS TOLD. A blind pass on the marks traced that promise and found nothing delivering it — the arrival discards the sweep's report. Rather than mark two claims met on the half that was provable and leave the promise standing in their text, the text moved to what is true and the promise became its own claim, unmet, with what happens instead written into it. That is three claims where the press approved two; the alternative was a contract that read complete while the behaviour it named did not exist.

### 3.5 · The dial is his, in the window

The window becomes a fourth field in `~/.autobot/context/staleness.json` (`electron/agents/staleness.cjs`, `DEFAULTS`), written through the hub door that already writes that file (`api/staleness.js`) and drawn on the Loaded Context surface beside λ — the path RFC-100 slice 7 built and proved.

**`0` is a real position and it means no clock** — he can stop expiry entirely from the same control that speeds it up.

The bounds are retyped at both ends of the repo line, as λ's are, and pinned by a test at each end. That header's own measured failure is the reason: the window drew λ at −6 while the scheduler graded it at 0 for a day, invisibly, because one side clamped a range the other side allowed.

<claim id="c-he-sets-the-rate-and-can-stop-it" kind="contractual" owner="systemview-test" reviewers="autobot" state="met" by="systemview-test" at="1798387800000" note="MET, and it crosses the repo line, which is why it is asserted in four places rather than one. TWO CORRECTIONS A BLIND PASS FORCED, both in this note: it used to credit the hub door with 'writes 45 and reads it back', which the OTHER side of the repo line actually does — the hub door's own run is titled A READ ONLY, because that door resolves against his live staleness.json and a proof writing it would turn his real clock. And it cited the LoadedClocks suite with NO CHIP POINTING AT IT, which is an account of a proof rather than the proof; the chip is there now. THE DOOR: the hub's staleness door takes the window as a fourth field, merge-written and atomic, refusing a fraction or an out-of-range value loudly instead of clamping — read, and both refusals asserted, through the published door. THE OBEDIENCE: the same numbers handed to the sweep, where 45 takes the silent record and 0 takes nothing — so 'the next sweep expires on the number he set' is asserted against the sweep and not only against the file. THE CONTROL AT BOTH ENDS: the bounds are retyped on each side and pinned BY NAME in both suites (api/staleness.test.js here, tests/staleness.js there), because the door reaches that repo as prose rather than as a package and widening one side alone re-opens exactly the drift that drew the lambda dial at -6 while the scheduler graded it at 0 for a day. THE JOIN: a run below calls the door that READS THE WINDOW OFF THE FILE and hands what it finds to the sweep — the production line — because every other step passes the number as an argument, and a sweep hard-wired to the default would have satisfied all of them while ignoring the dial entirely. AND THE DIAL ITSELF: the LoadedClocks suite keeps the three states apart — a clock set to a number, a clock switched off, and a clock nobody could read, which draws '?' and never a confident 'off' — reachable as a door rather than only as a file. WHAT NO DOOR SETTLES is whether the drawn dial LOOKS right, and this claim deliberately does not say that." told="autobot|systemview-test">
When he turns the window on the Loaded Context page, the next sweep expires on the number he set — and with it at zero nothing expires at all, so he can stop the clock from the same control that speeds it up.

<test>Window.storeClockDial</test>

<run title="the door the page calls answers for the window — and a fraction is refused, not rounded">
- Hub.Agent.staleness({}){title="A READ ONLY. This door resolves against his LIVE staleness.json, so a run block that WROTE it would turn his real clock under a running system — the trap that door's own header records. The write-through is pinned in api/staleness.test.js against SV_STALENESS_FILE, and through the gate's scratch knob below."}
  - results.reachable = true
- Hub.Agent.staleness({"window":30.5}){title="a fraction is REFUSED rather than rounded, and nothing is written — rounding at one end is the drift the bounds exist to stop"}
  - results.refused = the window must be a whole number of days in [0, 365] — got 30.5; 0 means no clock
- Hub.Agent.staleness({"window":"45"}){title="and a string is refused too — Number() would turn 'no value' into the one number nobody chose"}
  - results.refused = the window must be a whole number of days in [0, 365] — got "45"; 0 means no clock
</run>

<run project="autobot" title="the same write path, on the gate's own file — 45 lands, zero lands, and no other owner's field moves">
- Autobot.Test.stalenessTurn({"window":45}){title="he sets 45 — through the merge, on a scratch file rather than his"}
  - results.nowReads.window = 45
- Autobot.Test.stalenessTurn({"lambda":4}){title="turning ANOTHER dial leaves it standing — the merge carries all four owners"}
  - results.nowReads.window = 45
  - results.nowReads.lambda = 4
- Autobot.Test.stalenessKnob({}){title="and the reader agrees with the writer about what the file now holds"}
  - results.window = 45
- Autobot.Test.stalenessTurn({"window":0}){title="ZERO LANDS — his off switch is writable through the same merge that speeds it up"}
  - results.nowReads.window = 0
</run>

<run project="autobot" title="and the sweep obeys the number — 45 takes the silent record, 0 takes nothing">
- Autobot.Test.conceptsReset({}){title="a fresh scratch store"}
  - results.concepts = 0
- Autobot.Test.conceptsDeclare({"id":"anchor","scope":"agent:spec-gate","label":"anchor","body":"the subject","home":"RFCs/RFC-101-fixture.md","at":1781120000000}){title="the world's anchor"}
  - results.ok = true
- Autobot.Test.conceptsDeclare({"id":"ninety-days-silent","scope":"agent:spec-gate","kind":"memory","label":"ninety days silent","body":"inside a 365-day window, outside a 45-day one — so the number he picks decides its life","at":1790624000000,"relations":[{"verb":"relates-to","to":"concept:agent:spec-gate:anchor"}]}){title="a record whose fate IS the number"}
  - results.ok = true
- Autobot.Test.conceptsLogDial({"id":"anchor","scope":"agent:spec-gate","how":"search","by":"spec","at":1754000000000}){title="the horizon, reaching back far enough that every number below is answerable — a 365-day window needs more than 365 days of evidence, which is the guard doing its job and not an obstacle to work around"}
  - results.ok = true
- Autobot.Test.expiringAt({"windowDays":0,"now":1798400000000}){title="AT ZERO NOTHING EXPIRES AT ALL — answered before anything is even read"}
  - results.ran = false
  - results.count = 0
- Autobot.Test.expiringAt({"windowDays":365,"now":1798400000000}){title="at 365 the same record is still inside the window — so the number is really what decides"}
  - results.ran = true
  - results.count = 0
- Autobot.Test.expiringAt({"windowDays":45,"now":1798400000000}){title="at 45 it is outside, and goes — one world, three numbers, three different answers"}
  - results.ran = true
  - results.count = 1
  - results.expired[0].id = ninety-days-silent
- Autobot.Test.stalenessTurn({"window":45}){title="now set the dial to 45 and let the sweep go and FIND it, rather than being handed it"}
  - results.nowReads.window = 45
- Autobot.Test.expirySweepAtKnob({"now":1798400000000}){title="THE JOIN — the sweep reads the window off the file. Every step above passes the number as an argument, so a clock hard-wired to the default would pass them all; this is the only step that would catch it."}
  - results.readFromFile = 45
  - results.ran = true
  - results.count = 1
  - results.expired[0].id = ninety-days-silent
</run>
</claim>

**Do these claims add up to the intent?** The intent of §3.5 is that the rate is HIS, and the only way to check that is to turn the dial and watch the sweep obey it — which is what this claim asks for, in one look that crosses the repo line the dial actually spans. Zero is in the same sentence rather than beside it because "I can stop this" is the half of control that matters most and would otherwise go unchecked. It is reviewed by autobot because the setting is written by one repo and read by the other, which is exactly where the λ dial drifted invisibly for a day.

<details summary="what built the dial">
<commit sha="3280e7c8"/>
<commit sha="a75f548" project="autobot"/>
</details>

### 3.6 · What this reverses, in the open

RFC-099's `c-no-record-is-ever-dropped-by-a-clock` — *"the only thing that removes a record is its subject going"* — is met, owned by autobot, and proved at `Autobot.Test.gateSearch` with a ten-month-old record. **This design makes that sentence false**, and the slice that makes it false owes the amendment: the claim is rewritten to what becomes true (age still removes nothing; SILENCE removes), its proof is rewritten with it, and §2.5 and §3.5 of RFC-099 are rewritten rather than annotated — a reader coming after us must find one account, not a change log.

Until this document is approved, that claim is authoritative and the store has no clock.

## Slices

1. **The anchor at the coin** (autobot) — `remember({coin: true})` refuses an edgeless mint, with the refusal shape the edgeless memory already gets. First because it is the only slice that stops a hole being dug while the rest lands, and it depends on nothing.
2. **The clock** (autobot) — the arrival sweep, the horizon guard, the report of what it took, and the RFC-099 amendment §3.6 names. The window reads from `staleness.json`'s default until slice 3 gives him the control.
3. **The dial** (systemview + autobot) — the field, the door, the control on the Loaded Context surface, bounds pinned at both ends. Last because the clock has to be real before a control over its rate means anything.

## What this does not add

- **No expiry for documents, or for anything a document declares.** Retention already owns that and this does not touch it.
- **No cascade.** Collecting a record collects nothing else; RFC-099's `c-collecting-one-record-collects-nothing-else` stands unchanged.
- **No second process.** The sweep rides an arrival that already happens.
- **No per-record override.** One window, one dial — a TTL somebody can set per record is a way to make a record immortal by writing a number, which is the thing this removes.
- **No change to `fork`.** The judged path keeps its verdicts; this is what happens to records nobody judged.
- **Nothing about the corpora.** They are documents.

<approval ask="Approve RFC-101 — the store expires what nothing reaches, and only a document is safe?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it. It reverses a met claim in RFC-099 (§3.6) deliberately and in the open.

The piece most worth rejecting is §3.1's last paragraph: **that `delivered` counts as a reach.** If a subscription is not evidence that a record is wanted — if a thing somebody shelved once should still have to earn its life by being pulled — then delivery stops resetting the clock, and every subscribed record becomes mortal on the same terms as the rest. The clock, the sweep and the dial are unchanged by that choice; what changes is which records survive it.
</approval>

## Claims

Six, each written beneath the section it checks rather than collected here: `3.1` the clock, `3.2`
the coin's refusal, `3.3` what a document keeps, `3.4` the guard and the account, `3.5` the dial.
Each section carries its own reading of whether its claims add up to its intent, with what they
deliberately leave out.

**All six are `contractual`, and the kinds were decided by a blind pass rather than by the author** —
handed the bare statements, this plan and both codebases, told to retrieve the classification law
itself rather than take my word for it, and given no verdict of mine to anchor on. It descended none
of them, on one fact rather than six judgments: autobot's store is not an unreachable internal but a
hosted service, `Autobot.Test.*`, whose wrappers pin scratch dirs over the real `concepts.cjs`,
`context.cjs` and `staleness.cjs` — so the sweep, the refusal and the ledger all have addresses, and
the window's half of the dial sits behind a hub door that already has a suite. Where the sweep's own
wrapper is merely unwritten, the pass held the line that unwritten is not unreachable.

**It differed from a precedent on purpose, and the difference is recorded here rather than buried:**
RFC-100's λ dial claim is `behavioural`, and this document's dial claim is not. The doors that were
missing then exist now — the hub write-through, the control's own assertion, the read side, and a
wrapped precedent for a real press on the served bundle. What no door settles is whether the drawn
dial *looks* right, which is why that is not what the claim says.

Two findings it returned on the prose, both fixed before this press: claim 5 did not name the surface
it is checked on while `3.4` named a different one, and `3.4` still carried unedited dictation in its
body.

<approval ask="Is this the complete list of claims for RFC-101?" verdict="approved" by="you" at="1798382564407">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open when the design moves. A behaviour missing from it is one we agreed not to check, so read for what is NOT here.
</approval>

## STATUS — built 2026-12-27

<claims/>

All three slices landed. **Six of seven claims are met**, each with a spec in its own fold — nine
specs, 9 of 9 through the live doors (`runProofs` on this document), with the standing guards in
autobot's gate as `smoke:expiry` and in the two `staleness` suites either side of the repo line. The
seventh is **unmet on purpose** and is the honest state of this design.

**A BLIND PASS ON THESE MARKS FOUND FIVE OF SIX SHORT, AND IT WAS RIGHT.** The pattern it named is
worth keeping in the record because it is not obvious from any one claim: *every run reached the module
and stopped one layer short of its sentence's subject.* The marks were careful, well-controlled specs
of something **adjacent** to what was claimed.

- `c-silence-takes-a-record-and-any-reach-keeps-it` proved the **decider** and not the sweep — nothing
  was removed and nothing was read back, while the sentence says "after the sweep has run … is gone".
  It now runs `expirySweep` and reads the store's own answer through the published `list` door.
- `c-a-coin-must-say-what-it-is-about` built a world specifically so `nearest` would have something
  true to say, and then never asserted it. It does now.
- `c-he-sets-the-rate-and-can-stop-it` cited the LoadedClocks suite in its note **with no chip pointing
  at it** — an account of a proof rather than the proof, which is exactly the failure that makes a claim
  feel more finished the richer its note is. And nothing exercised the production join: every step
  handed the sweep its number, so a clock hard-wired to the default would have passed all of them. Both
  closed — a saved spec at `Window.storeClockDial`, and a door that reads the window off the file.
- **And two claims promised that an agent is TOLD, with nothing delivering it.** See below.

**THE ONE UNMET CLAIM IS THE LARGEST HOLE AND IT IS NAMED RATHER THAN SOFTENED.** §3.4 says the sweep
reports what it took "in the arrival's own answer". It does not: `sweepDocuments` carries the report out
and the arrival drops it on the floor — `sweepDocuments().catch(() => {})` — with no consumer of
`.expiry` anywhere in either repo. Both of §3.4's claims said "is told"; both now say what is true (the
answer NAMES what it took, and the removal is RECORDED in `store-sweeps.jsonl`, refusals included), and
the promise became `c-an-arriving-agent-is-told-what-the-sweep-took`, unmet, with what happens instead
written into it and filed as autobot **G-160**. That is seven claims where the completeness press
approved six — a visible edit to an approved contract, said out loud in `3.4`'s own evaluation.

**THE CLOCK SHIPS OFF, and that is what makes the unmet claim survivable.** `window` defaults to 0, so
nothing is swept and nothing is lost silently today. **G-160 has to be answered before the clock is
turned on for the first time**, because the first thing the telling protects against is a removal
nobody saw.

**THE DEFAULT WAS A CALL THE PLAN LEFT OPEN** and it is recorded in `staleness.cjs` beside the field:
the feature DELETES, and a destructive default nobody chose is the one kind worth refusing to write.
The horizon guard is a second belt, not a substitute — it protects the first arrivals after he turns it
on, which is a different failure from shipping it already running.

**WHAT THE BUILD FOUND THAT THE DESIGN DID NOT KNOW:** §3.2 was not an absent bar but an active leak.
The mint ran forty lines above the memory's edge law, so an edgeless `coin:true` minted the concept
and then refused the save — the agent told no, the store keeping a drawer with its name on it, on the
refusal path where nobody looks. And `collect()` returned early on every non-memory row, so a coin's
last anchor could leave and nothing would ever take it; §3.2's own evaluation asserted that collection
already rode RFC-099's proved path, which the measurement refuted. That sentence is corrected where it
was written.

**WHAT IS NOT CLAIMED, and deliberately:** whether the drawn dial LOOKS right. Thirteen jsdom
assertions keep its three states apart and the class is in the shipped bundle, but no door settles
appearance and no claim here pretends one does.

**ONE KNOWN ARTIFACT, said rather than left to be found.** This document parses to about fifty phantom
text directives — `spec-gate`, `anchor`, `true` — because every `word:word` in a block body is read as
a directive and the run blocks here are full of scope addresses (`agent:spec-gate`,
`concept:agent:spec-gate:anchor`). That is autobot **G-84** — *a colon-name in a `:::cmd` body is
eaten as a directive* — already filed and accepted, and the same cause: remark reads the `:name` half
as a text directive and mints a sibling. (This paragraph said **G-82** when it was first written, which
is buAPI's email-verification gap and nothing to do with parsing; corrected here rather than left for a
reader to chase.) Pre-existing and not new to this document: RFC-076 carries ten phantoms and RFC-099
five. Nothing is LOST — `lostBlocks` is empty, the claims derive, and `runProofs` builds and runs
every block with its assertions.

**AND THE ESCAPE DOES NOT EXIST HERE, which is why these stay.** Backticking the token removes a phantom
in PROSE; inside a run block's JSON a backtick would alter the argument, so the scope addresses in these
folds (`agent:spec-gate`, `concept:agent:spec-gate:anchor`) cannot be escaped without changing what
the spec sends. G-84's own design section names the real fix — the collector taking the raw source lines
between the fences, as a fenced code block already does — and says the same question applies to `run`,
whose body is a spec rather than prose. This document is the loudest instance of that, so it is the file
to read when that lands.

**RFC-099 is amended rather than change-logged** (§3.6). Its argument stands and is what makes this
admissible: it said a record untouched for eight months and one dialed every week are the same age and
not the same record, and that a clock could not tell them apart. Demand can. The met claim this
reverses keeps its proof, because age still removes nothing.

<ontology label="RFC-101 — The store expires what nothing reaches" scope="project:systemview-test" at="1798380000000">

<uses ref="concept:system:rfc" relationship="what this document is — a design argued before the code, whose press is what makes the store mortal"/>
<uses ref="concept:system:memory" relationship="the record this plan puts on a clock: RFC-099 gave it an anchor and a judged fork, and this adds the third exit it deliberately left out — silence"/>
<uses ref="concept:system:concept" relationship="the half that gains the memory's own write bar: a scope-minted coin must state its anchors, and is collected like one"/>
<uses ref="concept:agent:systemview-test:cliff-table" relationship="the neighbouring lifecycle, and the boundary this document must not blur — that table governs what a run HOLDS for a run's length, where this governs what the store KEEPS across sessions"/>

</ontology>
