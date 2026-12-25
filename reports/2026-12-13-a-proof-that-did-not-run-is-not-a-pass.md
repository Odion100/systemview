# A proof that did not run is not a pass — the account of a run that stopped at the dial

<report id="A proof that did not run is not a pass" as="account" retain="30d"/>

The account of `assignment:a-proof-that-did-not-run-is-not-a-pass`, declared abandoned at 5 of 6.
Written because the declaration alone does not end a run, and because the one item left is the one
that matters.

## What was wrong

`runProofs({projectCode:"BUApp", document:"RFC-59"})` answered **9 tests — 9 passed, 0 failed**,
every row 0ms, 1ms total, and its own footer closed with **"did not answer: Test
(http://127.0.0.1:4700/bu/api/test)"**. buAPI measured it; I reproduced it through the live door
before touching anything. The chips are `<test project="buAPI">Profiles.Users.signIn</test>` —
BUApp's RFC, buAPI's claims, buAPI's proofs.

A claim marked `met` above such a chip is indistinguishable, to a reader and to the claims bar, from
a claim whose proof runs. That is the failure class this system is written against.

## What landed

`7ea54bfa` — two genuine defects in the verdict layer, each sufficient on its own, both pinned by
tests (523 api green, `yarn verify` green):

- **`isDeadWire` opened with `!failures.length → false`.** A spec that ran nothing against a service
  that was down was therefore neither failed nor dead — and not-dead meant green. The structural
  check (`servesUnreachable`: is this spec's OWN service the one that is down) sat *below* that
  guard and was never asked. It runs first now.
- **`passed: !failures.length`** answers *did anything go wrong*, which is a different question from
  *did anything happen*. `asserted` is computed three lines above that verdict, under a comment
  saying an agent reading `passed: true` cannot tell four assertions from none — and the verdict did
  not read it.

An existing assertion had pinned the bug **and stated it as its reason**: *"a row with no failures is
not an outage, it passed."* That sentence is the defect. It was corrected in place with the
measurement rather than deleted, so the next reader meets why it changed.

## Why it stopped — and why that is a finding rather than a stall

**The fixes are real and the symptom did not move.** I restarted the hub, re-ran it, and it still
answered nine passed.

A third gate followed — refusing a pass unless some step carried a result — and it did not move the
symptom either. **It was reverted rather than shipped.** A guard that cannot be demonstrated catching
anything is speculative machinery in a hot path, and patching the layer that is not the cause moves a
wrong answer to a different bucket while looking like progress.

Three attempts at one layer stopped being a run of near-misses and became evidence about where the
fault is not. The structural reason they could never have worked: `savedEvaluations` is derived from
the spec's **definition** (`testing-utilities/runSpec.js` builds it from the saved checks), so
`asserted` counts what a spec *declares*, never what it executed — a collected-but-never-dialled spec
and a fully executed one are byte-identical at that layer.

**What localized it was a second route, not a better rule.** buAPI ran the same invocation against a
same-project chip:

| chip, one run, one dead service | result |
|---|---|
| BUApp's own (`Test.Effects.*`, its own service) | **3006ms each, every assertion RED** |
| cross-project (`project="buAPI"`) | **0ms each, nine GREEN** |

Nothing is being timed because nothing is being tried, and the executor is proven correct on the
same-project route by that same control. Collection already knows the project — a dryRun lists those
chips by their buAPI **spec titles**, strings that exist only in buAPI's spec files. So `project=` is
honoured for collection and dropped at the dial.

**It was half-fixed nine days earlier and the failure flipped rather than closed.** `75251461`
(2026-12-05) taught the collection pool to follow each chip's declared `project=`, as a `:::run`
block's pool already did, and left the executor dialling the holding project's registry. Before that
commit a cross-project chip failed loudly — *"no saved test matching …"*. After it, the spec is found
and then passed without being called. A loud miss became a silent pass, which is why nine days went
by: somebody was actively improving the thing when it inverted.

## What the next session needs, and why it is not this one

The fix is an executor that builds a client for the project each chip **names**, the way the pool
already does. It is specified in **systemview G-135** with buAPI's controls, the commit to read
beside it, and what is excluded — the short-address failure is not this bug, because all three of
buAPI's labels are fully qualified.

It wants a session with room rather than the tail of one that has already spent its attention
elsewhere. Starting a routing change at this point would be the fourth attempt on a tired read, and
the third one is already the argument against that.

**Also untouched, and named rather than folded in:** buAPI's smaller finding that
`mcp__systemview__mark` discards a corrected `note` when the claim is already `met` and already
signed by the caller — answering *"buAPI already signs this mark"*, which reads as a confirmation
rather than a refusal. A note is the only part of a mark that carries evidence.

## What it cost, and what it bought

One probe hung: `require("api/index.js")` to take a reading boots a hub. Drive `collectProofs` and
`executeSpecs` directly, as the suite does — recorded in the gap so nobody repeats it.

Against that: two real defects are fixed and tested, the verdict layer is **eliminated** as the cause
rather than suspected, and the general lesson is in the store as `oani` — when an absence and a
success are the same shape at a layer, no rule at that layer can separate them; only a second route
can.

<commit sha="7ea54bfa"/>
<commit sha="8ddcdd11"/>
<commit sha="5f8cb8ff"/>
<commit sha="73ddf27f"/>
