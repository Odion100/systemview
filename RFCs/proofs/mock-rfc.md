# MOCK — an RFC you can push around

<report id="MOCK-RFC-SPEC" as="spec" retain="permanent" title="MOCK — an RFC you can push around"/>

<glance>
- **agent** — systemview-test
- **run** — the RFC lifecycle walk (a fixture)
- **agenda** — carry the blocks an RFC's lifecycle reads, so every state can be walked
- **new features** — none
- **fixes** — none
- **corrections** — none
- **decisions** — none
- **live** — nothing; it is a fixture pushed through states by hand
- **checked** — the walk's `cmd` presses, plus `lifecycleState.test.js`
</glance>

**At rest, this document is a SPEC.** It is the fixture for the RFC lifecycle: it decides nothing
and designs nothing — it carries the blocks an RFC's lifecycle reads, so every state can be walked
by hand in the order of RFC-076 §2's table. The walk below RAISES a mock RFC inside it, pushes that
RFC through every state, and tears it back down to this spec. While the test runs, the document
carries two leaves and two registry rows — each row deriving by its own kind (RFC-073), and the
spec row standing untouched through all of it. The id says MOCK so nobody has to wonder. While
raised, it also serves the mock arc's O-last-act, so the arc's own walk moves this leaf — that is the
upward derivation being demonstrated, not interference.

<prompt text="Run the full demo of the mock-rfc fixture, live in my window: raise it, walk the lifecycle forward with the facilitation ladder, show the gate and a backward path, and tear it down to the spec. Use the fixture's own commands and verify the stage before each beat.">demo this fixture</prompt>

## Raise it — creation is the first state

An RFC's first state is EXISTING, and nothing can press a document into being — so creation is a
command, never a button on the trail. This turns the commented leaf below into the real thing:
watch a MOCK-RFC row appear beside this spec's own, with the trail armed on the leaf.

<cmd>
node RFCs/proofs/mock.js rfc on
</cmd>

And its opposite — the teardown lives here beside the raise (and again at the bottom, where a
finished walk wants it): strip the leaf, the row follows, the document is a spec again.

<cmd>
node RFCs/proofs/mock.js rfc off
</cmd>

<rfc id="MOCK-RFC" title="MOCK — an RFC you can push around" retired="2026-10-30" retiredAs="shelf" arc="MOCK-ARC-O-last-act" settled="2026-11-16"/>

<claims/>

## Walk it — one press per state, in the table's order

Watch the trail on the leaf above after each press.

**`draft`** — no verdict anywhere. Every other state needs the verdicts present, so draft is their
complement: pull the verdicts and everything above breaks at once.

<cmd>
node RFCs/proofs/mock.js rfc draft
</cmd>

**still `draft`, with one of two approved** — the slice-1 defect, as a press. The verdict is read
off EVERY approval block and the weakest answer wins, so one approval of two moves nothing.

<cmd>
node RFCs/proofs/mock.js rfc half-approved
</cmd>

**`approved`** — every block carries its verdict, and the claims are not all met.

<cmd>
node RFCs/proofs/mock.js rfc approved
</cmd>

**`rejected`** — one reviewer saying no is the decision, whatever the other blocks say. The trail
redraws as draft → rejected: the stations it will never reach are not drawn as still coming.

<cmd>
node RFCs/proofs/mock.js rfc rejected
</cmd>

**`built`** — the verdicts back, plus the dated STATUS heading at the end of the file. A press can
reach built (it writes the heading) and can never leave it backward — setAttr cannot unwrite a
heading, and the refusal says so by name.

<cmd>
node RFCs/proofs/mock.js rfc built
</cmd>

**`settled`** — `settled=` lands on the leaf. The modification stopped because nothing is left to
modify; a declaration, never derived from quiet.

<cmd>
node RFCs/proofs/mock.js rfc settled
</cmd>

**`retired`** — a hand with a reason. Pressing retire on the trail asks WHY instead of refusing;
this jumps straight there with `retiredAs=shelf`, a pause — so the document stays listed, showing
its reason. Change it to `cancelled` on the leaf and it leaves the drawer entirely.

<cmd>
node RFCs/proofs/mock.js rfc retired
</cmd>

## The approval blocks the walk drives

<approval ask="MOCK — approve the first half?">
Nothing happens when you press this. That is the point.
</approval>

<approval ask="MOCK — approve the second half?">
The block the old code could not see: it read the FIRST approval only, so this one could sit
unanswered while the document called itself approved.
</approval>

## Every claim state at once — the styling surface

A claim is met when it is marked met **and** carries the proof its kind owes. The rows below are
every state a claims bar can say — met, not-met, experiential-met, unchecked — so if one renders
wrong, it renders wrong here first. Each mark is HONEST: a claim with nothing to prove it is not
marked met, because a met mark the bar would only derive back to unproved is a standing lie the
work-audit rightly catches.

<claim label="a behavioural claim, marked met, carrying a spec → counts as met" id="m1" state="met" by="systemview-test|you" note="the run block below is the spec — it re-runs and can go red on its own">
<run title="MOCK — a claim's own spec, collected and runnable">
- Math.add { "a": 1, "b": 1 }
  - results.sum = 2
</run>
</claim>

A `:::run` and not a `:::cmd`, and the difference is the one worth learning here: **every kind's
proof satisfies its own tier, and only run blocks and test blocks are DEFENCES** — the pair the
change loop re-runs with nobody remembering to. A cmd is the behavioural tier's own proof — a
person presses it, and it is true while somebody does — so it is never collected into a headless
run, because executing shell nobody pressed and reporting it as a passing defence is the failure
the line exists to prevent. If something a cmd does needs defending after the conversation ends,
wrap it in a run block, which is what this claim now does.

<claim id="m2" state="unmet" by="systemview-test|you" note="a met mark here would derive UNPROVED — the bar refuses it, so the honest mark is not-met">a behavioural claim with nothing in it → not met, because met owes a proof</claim>

<claim label="a behavioural claim backed only by a picture → not met; shown evidence is the eye's tier" id="m3" state="unmet" by="systemview-test|you" note="a picture is the experiential tier's evidence — a behavioural claim owes something programmatic, a :::cmd or above">
<file>RFCs/proofs/hww-trails.png</file>
</claim>

<claim label="an experiential claim with shown evidence → met; kind exempts the spec, never the proof" id="m4" kind="experiential" state="met" by="systemview-test|you" note="the eye settles this one">
<file>RFCs/proofs/hww-retire-reasons.png</file>
</claim>

<claim id="m5" state="unmet" by="systemview-test|you" note="nothing happens, which is the finding">a claim marked NOT met → the valuable outcome</claim>

<claim id="m6">a claim nobody looked at → unchecked, never the same as met</claim>

## When you are done — back to a spec

The teardown strips the RFC leaf; its row follows on the next parse, and the document is just this
spec again — the spec row never flickered. Reversible, like everything here: the raise command at
the top brings it back.

<cmd>
node RFCs/proofs/mock.js rfc off
</cmd>




## STATUS — built 2026-10-30
