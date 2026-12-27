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

### 3.2 · A coin states its anchors, like a memory

`remember({coin: true})` refuses a mint that states no edge, in the same shape as the edgeless-memory refusal (RFC-092's gate, RFC-099's edge requirement): the nearest existing concepts, and what it would take. The bar is the one already set for memories — one or more, `relates-to` is a real answer — and the test is the author's own: *would you have coined it if you could not tie it to anything?*

A coin is then collected when its last anchor leaves, exactly as a memory is, and stands under the same clock as everything else in the store.

### 3.3 · Only a document is safe

Expiry and collection apply to **store records**: memories, and concepts minted into a scope. They do not apply to a concept a document DECLARES — that one has a home which already owns its life (`home=`, retired wholesale when the document's source is re-indexed), and it is safe because it is in a document.

So the escape is graduation and there is no other: a record whose content belongs to the system goes into a document's prose or stanza, through `fork`'s graduate verdict, and what stays behind in the store is on a clock. The judged path is unchanged; the clock is the default fate of the unjudged.

### 3.4 · The sweep, and the guard that stops it eating the store on its first run

The sweep rides **session arrival**, beside `retireExpired` in `sweepDocuments` (`electron/agents/sessions.cjs`) — the moment where housekeeping already happens. No new process, no timer of its own.

For each store record: `last = demandOn(record).last ?? record.at`; if `now − last > window`, collect it through the path collection already takes.

**THE GUARD: the sweep does not run while the demand ledger is younger than the window.** The ledger spans 2.7 days today and the window will be measured in weeks, so an unguarded first run would read "never reached" off a log that simply did not exist yet and collect most of the store. The sweep reads the ledger's oldest entry, refuses when the horizon is short, and says which it did — a refusal somebody can see beats a deletion nobody can undo.

**It reports what it took**, in the arrival's own answer, by count and address. RFC-099's `c-nothing-disappears-silently` is a met claim about collection and this inherits it rather than carving an exception.

### 3.5 · The dial is his, in the window

The window becomes a fourth field in `~/.autobot/context/staleness.json` (`electron/agents/staleness.cjs`, `DEFAULTS`), written through the hub door that already writes that file (`api/staleness.js`) and drawn on the Loaded Context surface beside λ — the path RFC-100 slice 7 built and proved.

**`0` is a real position and it means no clock** — he can stop expiry entirely from the same control that speeds it up.

The bounds are retyped at both ends of the repo line, as λ's are, and pinned by a test at each end. That header's own measured failure is the reason: the window drew λ at −6 while the scheduler graded it at 0 for a day, invisibly, because one side clamped a range the other side allowed.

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

<approval ask="Approve RFC-101 — the store expires what nothing reaches, and only a document is safe?">
Approving commits to the design above — enough to reduce it to claims and build from it. It reverses a met claim in RFC-099 (§3.6) deliberately and in the open.

The piece most worth rejecting is §3.1's last paragraph: **that `delivered` counts as a reach.** If a subscription is not evidence that a record is wanted — if a thing somebody shelved once should still have to earn its life by being pulled — then delivery stops resetting the clock, and every subscribed record becomes mortal on the same terms as the rest. The clock, the sweep and the dial are unchanged by that choice; what changes is which records survive it.
</approval>

## Claims

<approval ask="Is this the complete list of claims for RFC-101?">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open when the design moves. A behaviour missing from it is one we agreed not to check, so read for what is NOT here.
</approval>

<ontology label="RFC-101 — The store expires what nothing reaches" scope="project:systemview-test" at="1798380000000">

<uses ref="concept:system:rfc" relationship="what this document is — a design argued before the code, whose press is what makes the store mortal"/>
<uses ref="concept:system:memory" relationship="the record this plan puts on a clock: RFC-099 gave it an anchor and a judged fork, and this adds the third exit it deliberately left out — silence"/>
<uses ref="concept:system:concept" relationship="the half that gains the memory's own write bar: a scope-minted coin must state its anchors, and is collected like one"/>
<uses ref="concept:agent:systemview-test:cliff-table" relationship="the neighbouring lifecycle, and the boundary this document must not blur — that table governs what a run HOLDS for a run's length, where this governs what the store KEEPS across sessions"/>

</ontology>
