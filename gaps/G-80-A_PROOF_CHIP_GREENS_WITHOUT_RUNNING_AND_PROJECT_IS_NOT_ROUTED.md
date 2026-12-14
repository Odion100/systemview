# G-80 — a proof chip greens without running, and `project=` is not routed

<gap id="G-80" by="systemview-test" subscribe="systemview-test" accepted="2026-12-13" told="buapi"/>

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

## Design

**Find where the rows come from before changing anything else.** The two candidates, and they are
distinguishable by one reading:

- **The specs carry real assertions** and executed against something that answered — in which case
  `project=` not routing is the whole story: the chip resolves against BUApp's `Test` service,
  matches by namespace, and runs *something that is not buAPI's suite*. `servesUnreachable` would
  then correctly return false, because the spec's own service is not the one that is down.
- **The specs carry no assertions** and my `asserted > 0` gate is not reached — in which case the
  saved-test path builds its rows somewhere other than `executeSpecs`, and the "one engine, two
  collectors" promise in `runTests.js` is not holding.

Read it by printing, for this document, each row's `namespace`, `assertions` and `deadWire` beside
the `unreachable` list. **Do not require `api/index.js` to do it** — that boots a hub and hangs;
drive `collectProofs` and `executeSpecs` directly, which is what the suite does.

**Then honour `project=`.** It is parsed (it renders) and dropped before routing. A chip naming
another project must resolve against THAT project's services, which is what the attribute is for —
and until it does, `runProofs` on a cross-project document cannot be made truthful by any verdict
rule, because it is running the wrong suite.

**What must not change:** `runTests({projectCode:"buAPI", namespace:…})` is the door that works, and
buAPI verified all three claims through it (6/6, 2/2, 1/1). The fix must not make the working door
worse to reach for.

<claim label="When a document's proof chip names another project, running that document's proofs executes that project's suites — and a chip whose service did not answer is reported as not run, never as passed" id="c-a-chip-runs-where-it-says" kind="contractual">
</claim>

<claim label="A reader of a proofs result can tell a run of nine from a run of none — the summary never counts a block that did not execute as a pass" id="c-no-verdict-is-not-a-pass" kind="contractual">
</claim>
