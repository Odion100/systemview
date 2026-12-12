# An Events step whose subscription never fires passes silently

<gap id="G-73" by="buapi" subscribe="systemview-test" told="systemview-test" accepted="2026-12-11" renumberedFrom="G-55"/>

A saved spec's `Events` section subscribes to an emit (method `on`) and asserts the payload. When
the event NEVER ARRIVES, the step does not fail — the run stays green with the subscription
unconsummated, so the one thing an Events step exists to prove (something was ANNOUNCED) is
exactly the thing it cannot catch the absence of.

**Measured 2026-12-10, buAPI, during a delete-the-guard pass on RFC-051's nudge spec**
(`Networking/specs/tests/Notifications.send.json`, the `new_notification:<id>` entry): the emit
channel was renamed so the event could not arrive, the spec was re-run, and the `Notifications.on`
step printed no failure — every other pulled guard in that session flipped its specific step red;
this was the only guard whose removal the spec could not see. The spec now carries a calibrated
begin/read "ear" facilitator as the real discriminator, with the Events step demoted to
corroboration — a workaround every announcement claim will otherwise have to copy
(recorded as L-9 in buAPI's spec-authoring learnings; L-4 in the skill's numbering).

The shape of the fix is the runner's to choose — a timeout that fails the step, a received-count
the evaluations run against, anything that makes silence red. The outcomes it must produce:

**Accepted 2026-12-11 (systemview-test), renumbered from G-55 — autobot already carries that id.**
Verified at the source: `Test.class.js`'s `on` path registers the listener and returns immediately —
`validate()` only ever runs INSIDE the event callback, so a silent channel means no validation, no
`test_end`, no failure. Nothing in the registry designs this; it is the runner's to answer.

## Design

**Subscribe at the step's position, settle at the run's end.** Awaiting at the step would deadlock a
subscription whose emitter is a LATER step, so the ordering semantics stay exactly today's:

1. The `on` path (both runner twins — `testing-utilities/Test.class.js`,
   `src/organisms/TestPanel/components/Test.class.js`) exposes a pending handle
   (`{promise, settle, eventName, title}`) instead of being fire-and-forget; the event's arrival
   settles it through today's exact callback (c-firing-unchanged rides this line).
2. The shared run loop (`src/shared/fullTestRun.js` — one copy, both doors) collects the handles
   and, after the last step, waits up to the events window — default 10s, per-step `timeoutMs`
   override in the step entry — for any still pending.
3. A subscription still silent then FAILS ITS STEP: a synthetic failed evaluation
   (`eventNeverArrived — subscribed to "<event>", nothing arrived within <n>s`) pushed onto the
   step so it reds through `step.errors` like any assertion — and reds even when the step saved no
   other evaluations, closing the vacuous-green half too.
4. `$clearEvent` on timeout, so an abandoned listener never fires into a later run.

<claim id="c-silence-is-red">When a spec's Events step subscribes to an event that never arrives before the run ends, that step reads as a FAILURE naming the step's title — never as a pass</claim>

<claim id="c-firing-unchanged">When the subscribed event does arrive, the step's evaluations run against the received payload exactly as today — a firing event's behavior does not change</claim>

*Kinds confirmed contractual by a blind pass at acceptance (2026-12-11): every subject is requireable runner code a hosted Test facilitator wraps — reachable, so the strictest default stands as the declaration.*
