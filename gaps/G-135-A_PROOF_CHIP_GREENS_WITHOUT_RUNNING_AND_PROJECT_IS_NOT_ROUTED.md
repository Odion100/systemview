# G-135 — a proof chip greens without running, and `project=` is not routed

<gap id="G-135" by="systemview-test" subscribe="systemview-test" accepted="2026-12-13" told="buapi|systemview-test" resolved="2026-12-14"/>


> **RENUMBERED G-80 → G-135, 2026-12-25.** This document's id collided with **autobot**'s `G-80`, and gap ids are a GLOBAL namespace keyed by id — one row, one holder. The registry refused this document's registration and kept the incumbent's, which is G-59's remedy working exactly as designed: nothing was evicted, and the contest stayed visible until somebody renumbered. **The side that moves is the one without the row** — `registry.get("G-80")` answered autobot, so this one moves — and the new number is the GLOBAL registry max + 1, which is the rule the refusal itself states. Found by buAPI sweeping every `gaps/` folder across seven repos, replicated here before anything was touched; this was one of five collisions and three of the five were systemview's.

**Filed by me against my own repo, on buAPI's measurement, because two fixes landed and the symptom
did not move.** Saying that plainly is the point of the document: a partial fix reported as a fix is
how the next session stops looking.

## What buAPI measured, and I reproduced through the live door

```
runProofs({projectCode: "BUApp", document: "RFC-59"})
BUApp: 9 tests — 9 passed, 0 failed
  ✓ Should sign in 0ms  [RFC-59#L410]      (and eight more, every one 0ms)
ran against: Test http://127.0.0.1:4700/bu/api/test, Test (…)
  ·  1ms  ·  did not answer: Test (http://127.0.0.1:4700/bu/api/test), Test (…)
```

Nine ticks, one millisecond total, against a service the same line reports as **did not answer**. The
chips are `<test project="buAPI">Profiles.Users.signIn</test>` — BUApp's RFC, buAPI's claims, buAPI's
proofs.

Asked from the other side the chips are invisible — `runProofs({projectCode:"buAPI",
document:"RFC-59"})` answers *"RFC-59 carries no run or test blocks"*, correctly, because the
document is registered under BUApp. **So no caller can currently run these proofs at all:** from the
document's project they false-green, and from the chip's project they do not exist.

**Why it is worse than one document.** ARC-001 is cross-project by construction — a client's RFC
carries claims whose proof lives in a backend service. Every such chip is in this state, and a claim
marked `met` above one is indistinguishable, to a reader and to the claims bar, from a claim whose
proof runs.

## What is already fixed — and why it was not enough

`7ea54bfa` corrected two real faults in the verdict logic, each sufficient on its own, both pinned by
tests (523 api green):

1. **`isDeadWire` opened with `!failures.length → false`**, so a spec that ran nothing against a
   service that was down was neither failed nor dead — and not-dead meant green. The structural
   check (`servesUnreachable`: is this spec's OWN service the one that is down) sat below that guard
   and was never asked. It runs first now.
2. **`passed: !failures.length`** answers *did anything go wrong*, which is a different question from
   *did anything happen*. `asserted` is computed three lines above that verdict, under a comment
   saying an agent reading `passed: true` cannot tell four assertions from none — and the verdict did
   not read it. It does now.

An existing assertion had pinned the bug and stated it as its reason — *"a row with no failures is
not an outage, it passed"*. That sentence is the defect; it was corrected in place with the
measurement rather than deleted.

**AND THE LIVE DOOR STILL ANSWERS NINE PASSED.** I restarted the hub and re-ran it. So the nine
greens arrive through a path neither fix gates, which means at least one more fault, and the verdict
logic is now eliminated as its cause rather than suspected.

## The cause, measured — not the verdict layer, and I tried three times

**buAPI's discriminating comparison settles it.** One run, one project, one dead `Test` service at
`:4700`:

| chip | result |
|---|---|
| BUApp's OWN (`RFC-74` → `Test.Effects.*`, its own service) | **3006ms each, every assertion RED** |
| cross-project (`RFC-59` → `<test project="buAPI">Profiles.Users.signIn</test>`) | **0ms each, nine GREEN** |

Same invocation, same outage. A chip whose namespace does not resolve is timed for three seconds and
goes red; a chip carrying `project=` returns in 0ms and goes green. **Nothing is being timed because
nothing is being tried.**

**And the collection stage already knows the project.** `runProofs({projectCode:"BUApp",
dryRun:true})` lists those chips by their **buAPI spec titles** — strings that exist only in buAPI's
spec files. So `project=` is honoured for COLLECTION and dropped at the DIAL.

**It was half-fixed nine days ago, and the failure flipped rather than closed.** `75251461`
(2026-12-05) taught the collection pool to follow each chip's declared `project=`, exactly as a
`:::run` block's pool already did. The executor was left dialling the holding project's registry.
Before that commit a cross-project chip failed LOUDLY — *"no saved test matching …"*. After it, the
spec is found and then passed without being called. **A loud miss became a silent pass, which is why
nine days went by.**

**The two notes, and they are not interchangeable** — a wrong id here answers confidently to whoever
reads this next. `jhjo` carries the MEASUREMENT: both sides' runs, the same-project 3006ms control,
the dryRun titles reading and the header/rows mismatch. `ix95` carries the HISTORY: `75251461`, and
the separate requirement that a chip's label be the full `Service.Module.method` because `project=`
never supplies the service.

**Three attempts at the verdict layer did not move it, and that is now evidence rather than noise.**
`7ea54bfa` fixed two genuine defects there (below) and the nine greens survived both. A third gate —
refusing a pass unless some step carried a result — also did not move it and was REVERTED rather than
shipped: a guard I cannot demonstrate catching anything is speculative machinery in a hot path, and
patching the layer that is not the cause is how a wrong answer moves bucket and looks like progress.

**So the verdict layer is exonerated by measurement.** The fix is in the dial: an executor that
builds a client for the project each chip NAMES, the way the pool already does. Read `75251461`
beside it — it is the commit that moved one half.

## Design

**The dial follows the chip, the way the pool already does.** `75251461` moved the collection pool;
the same `project=` must reach the client the executor dials, so a chip naming buAPI is called
against buAPI's registry and its own `Test` service. Everything downstream is already correct — the
same-project control proves the executor handles an unreachable service properly, with real timeouts
and red rows.

**AND THE SHORT ADDRESS IS NOT THIS BUG** — worth stating, because it is the easy way to misread the
measurement. `project=` never supplies the SERVICE; the chip's label must be the full
`Service.Module.method`. buAPI's three are `Profiles.Users.signIn`, `Profiles.Users.sweepUnverified`
and `Mocks.People.createUsers`, all fully qualified, so the short-address failure is not what is
happening here.

**Do not require `api/index.js` to take a reading** — it boots a hub and hangs. Drive `collectProofs`
and `executeSpecs` directly, the way the suite does. That cost a probe.

**A third finding from the same output, probably the same line:** `RFC-74` printed
`0 tests — 0 passed, 0 failed` as its header while listing three ✗ rows beneath it. Whatever counts
the header is not what counts the rows — the same family as `passed: !failures.length`.

**What must not change:** `runTests({projectCode:"buAPI", namespace:…})` is the door that works, and
buAPI verified all three claims through it (6/6, 2/2, 1/1). The fix must not make the working door
worse to reach for.

<claim label="When a document's proof chip names another project, running that document's proofs executes that project's suites — and a chip whose service did not answer is reported as not run, never as passed" id="c-a-chip-runs-where-it-says" kind="contractual" state="met" by="systemview-test" at="1797231361865" note="Ran runProofs on BUApp RFC-59 through the live door before and after, same services, same outage. Before: 8 passed, 0ms each, 1ms total, nothing dialled. After: 0 passed, 565-2128ms per row, 6418ms total, and the failures are answers from buAPI's Profiles service — error.status expected 404 got 401, and results.teams[0]._id expected 6b1f92a8a300c8724ed169b3 got 6b1f9189a300c8724ed16997. executePool now unions the document's services, every cross-project chip's, and every :::run block's declared project. The second half of the claim is carried by the fullTestRun catch recording a resolution throw into step.errors, the channel failuresOf actually reads, so a spec that cannot reach its service reports the reason instead of no failures. 72 api assertions, 8 in the window's loop, yarn verify green. d935e4e6.">
**Why this still reads unproved to the counter, and that is honest:** the claim is contractual, and its standing defence is the project's own node/jest suite — which the proofs loop has no namespace to address (the same cross-repo/in-process limit G-46 names). The pressable bridge, green 2026-12-25:
<cmd>
node --test api/proofs.test.js 2>&1 | tail -4
</cmd>
executePool's union — the document's services, every cross-project chip's, every run block's — is pinned in this suite; the live before/after measurement is the note's.
</claim>

<claim label="A reader of a proofs result can tell a run of nine from a run of none — the summary never counts a block that did not execute as a pass" id="c-no-verdict-is-not-a-pass" kind="contractual" state="met" by="systemview-test" at="1797231368821" note="Two separate things had to be true for this one and the second was found only because the first was fixed. (1) A spec that never ran now carries its reason: the crash-safe catch in src/shared/fullTestRun.js records the resolution throw into step.errors as well as results/response_type, so failuresOf sees it and passed cannot read true off an assertion count derived from the spec's declaration. (2) The header stopped disagreeing with the rows: WIRE_NOISE held a bare `connect` substring and the 'publishes no method' error enumerates getConnection, __setConnection and __connectionData, so a service that answered and merely lacked a method was classified a dead wire and dropped from the count — the live door printed '4 tests - 0 passed, 4 failed' above EIGHT failing rows. With \bconnect\b it reads '8 tests - 0 passed, 8 failed' above eight rows. Pinned by four new assertions including node's own connect ECONNREFUSED wording still reading as an outage. d935e4e6.">
**Why this still reads unproved to the counter, and that is honest:** the claim is contractual, and its standing defence is the project's own node/jest suite — which the proofs loop has no namespace to address (the same cross-repo/in-process limit G-46 names). The pressable bridge, green 2026-12-25:
<cmd>
CI=true npx react-scripts test --watchAll=false src/shared/fullTestRun.test.js 2>&1 | tail -4
</cmd>
The crash-safe catch and the \bconnect\b wire-noise boundary both live in fullTestRun; node's own ECONNREFUSED wording still reads as an outage, asserted.
</claim>

## Resolved — the dial follows the chip, and the absence testifies

Three faults, found in that order, each one hidden behind the one before it.

**1 · The dial was handed the wrong pool.** `runProofs` built `collectPool` following every chip's
`project=` — `75251461`'s half — and then called `execute(specs, { services })` with the DOCUMENT's
services. `Test.class getConnection` looks a spec's `serviceId` up in whatever pool it is given,
missed, `console.warn`ed *"connection data not found"*, and handed back a step with no connection.
Nothing was timed because nothing was tried.

Fixed with `executePool`: the union of the document's own services, every cross-project CHIP's
services, and every `:::run` block's declared project. **The last of those three is not what the
measurement showed** — `crossProjects` is derived from `namespaces`, so a run block naming another
project would have kept the old silent miss. It was found by reading the fix rather than by the bug,
and `builtProjects` exists for it.

**2 · And when the dial missed, the throw went into a channel nobody reads.** `runTest` already
threw the right sentence — *"this run holds no connection for service Profiles"* — and
`src/shared/fullTestRun.js`'s crash-safe catch recorded it to `results` + `response_type`, while
`failuresOf` builds a row's failures from `step.errors` and from nothing else. Zero failures, and
`asserted` counts what a spec DECLARES, so `passed` read true.

This is why three attempts at the verdict layer could never have worked, and it is the same disease
as the fourteen tag-grammar sites: **the recorder and the reader on different channels.** The catch
now records in both.

**3 · Then the third finding in this document reproduced, from a new direction.** With the specs
finally executing, the header read `4 tests — 0 passed, 4 failed` above EIGHT failing rows. Cause:
`WIRE_NOISE` carried a bare `connect` substring, and the *"publishes no method"* error helpfully
enumerates the module's forty methods — three of which are `getConnection`, `__setConnection` and
`__connectionData`. So `failures.every(isNoise)` went true and a service that ANSWERED and merely
lacked a method was counted as a service that never answered. `\bconnect\b` fixes it; every real
case the bare form caught is already caught by a more specific token on the same line.

The comment three lines above it had already named the risk — *"the message sniffing below is a
guess about a string"*. The richer the error got, the more confident the guess became.

### The measurement, same document, same services, before and after

| | header | per-row | total | evidence |
|---|---|---|---|---|
| before | `8 tests — 8 passed, 0 failed` | 0ms each | 1ms | none |
| after | `8 tests — 0 passed, 8 failed` | 565–2128ms | 6418ms | real responses |

It is calling buAPI's `Profiles` now, and the failures are answers from a service rather than
silence: `error.status → expected 404, got 401`, and
`results.teams[0]._id → expected "6b1f92a8a300c8724ed169b3", got "6b1f9189a300c8724ed16997"`.

**What the red now says is buAPI's business, not this gap's** — `Profiles.Plugin` publishes none of
the spec facilitators those specs call (`verifyMockUsers`, `specSessionsFor`, `specSeedVerifyToken`
and the rest), which is either a service that registered before they were added or facilitators that
do not exist. Either way it is now VISIBLE instead of being eight green ticks, which is the whole
point of the fix.

<cmd>
cd ~/Systemly/systemview && node --test api/proofs.test.js api/runTests.test.js
</cmd>

<cmd>
cd ~/Systemly/systemview && CI=true npx react-scripts test src/shared/fullTestRun.test.js --watchAll=false
</cmd>

72 assertions across the two api files, 8 in the window's. Four are new and each pins one of the
faults above: the executor's pool carries the chip's project; a caught resolution throw reaches
`errors`; a service that answered and lacks a method is not a dead wire; and node's own
`connect ECONNREFUSED` wording still is one.

**The test that already existed and stopped one step short is worth naming** — *"a ::test chip
naming another project collects that project's saved tests"* runs `dryRun: true`, which is precisely
where the bug began. The collection half had been pinned since RFC-084; the dial half never was.

<ontology label="a proof chip greens without running and project= is not routed" scope="project:systemview-test" at="1798239767274">

<uses ref="concept:system:gap" relationship="what this document is — eight passes at 0ms each against an outage; the dial was handed the wrong pool, and 3ms-says-the-wire became this system's standing discriminator between a failed call and a call that never happened"/>

<uses ref="concept:system:claim" relationship="what the fix was checked against — a chip runs where it SAYS, and a block that did not execute is never counted as a pass; both live in the same suites the inconclusive state rides"/>

</ontology>
