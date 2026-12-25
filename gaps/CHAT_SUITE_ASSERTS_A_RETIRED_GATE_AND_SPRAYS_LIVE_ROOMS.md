# The chat suite asserts a retired gate — and its probes land in live conversations

<gap id="G-142" by="systemview-test" resolved="2026-11-30"/>

**REGISTERED AND CLOSED IN ONE MOTION, 2026-12-25.** The `resolved=` date is the fix's own commit (`b695411c`, 2026-11-30) rather than today: both harms this document names — asserting a retired gate, and probes landing in live rooms — were closed there, verified live with the fixtures up, and the one remaining red names its own missing peer rather than failing silently. Writing today's date would have been a date that is not true.

**Found by use, 2026-10-18, during a proactive run's live sweep** (`systemview test
systemview-test`): 4/6 Test.Api chat tests fail, and while they ran, `[buAPI]: driveby
<ts>` messages landed in systemview's own live chat and mirror pings labeled
`[systemview-test] … human <ts>` landed in buAPI's session (their agent confirmed by message,
timestamps matching the sweep runs exactly).

## The cause — not a regression, an orphaned suite

`api/index.js resolveSpeaker()` says it in its own comment:

> "Arriving IS entering. The pre-entry gate was a proof-of-presence built on holds, and holds are
> what this replaced; the identity check above is the proof that survives."

The speaking gate the tests assert (`driveByRefused` expecting `"is not in … room"`) was
**deliberately retired** — a known project that speaks is auto-entered (`enterBySpeaking`) and
delivered. The only refusal left is unknown identities ("not a connected project"). So:

- `chatSpeakingGate` — asserts the dead design. Its `as: "buAPI"` probe is now a REAL message,
  delivered and relayed into whatever session subscribes — which is how "driveby" reached a live
  conversation. 3/5 of its claims can never pass against the current hub.
- `chatPluginRoom`, `chatOutboxFlush` — **NOT world-moved: they fail on CONNECTION.** Run alone,
  chatPluginRoom's results are axios AggregateErrors from `loadService(svc.serviceUrl)` — the
  systemview-test project's own services are down or the hub's registry holds their stale URLs
  (the sweep's summary shows ONLY Test ran: the demo services never connected). The
  undefined cursor/room fields are the early-return/throw shape of a dead wire, not a dead design.
- `chatDeliveryRules` — mixed until the services are up: its sends go through the live hub (those
  deliveries are real — they are half the spray), but its reads may cross the same dead wire.

**Correction trail:** the first version of this file lumped all four as orphaned tests. Wrong for
two of them — the AggregateError evidence arrived after. The gate half stands on the code itself.

## Why it matters more than four red tests

1. **Every sweep sprays live rooms.** The suite speaks into real chat rooms through the live hub;
   with arriving-is-entering there is no wall between a fixture and a conversation. Two agents
   spent a round tonight investigating each other's "intrusions" — both were this suite.
2. **Green has been impossible to read.** The sweep exits 1 on these four forever, so a real
   regression in the chat machinery would be invisible inside the standing red.

## The dead wire, chased to its end (second pass)

**TestService — port 5555, the service carrying SystemViewChat for systemview-test — is simply not
running** (`curl` 000, no listener), and it is **not a hosted service**: both of the project's
manifest entries carry no `hosted` flag, so `bootServices`' hostConfiguredProjects stands up
nothing, and the service only ever ran when somebody started it by hand. The hub's registry still
announces its URL to every caller (`getProjects` hands it out; the chat tests find the module and
die on connect). Two defects, not one:

- the sweep depends on a hand-started service and converts its absence into four tests' connection
  noise instead of an honest "TestService not up — N tests not run";
- the hub announces registrations nobody listens on — a dead service should read as dead.

## The fix (next run's work, lane-able) — in dependency order

1. **Make TestService hosted** (the folder-manifest `hosted` entry hostConfiguredProjects acts on)
   so every sweep stands it up — or teach the suite to say "not up" honestly; and the hub should
   stop announcing a registration whose socket is gone.
2. **Then re-run plugin/outbox/delivery** — only what still fails on a live wire is real work.
3. **Rewrite `chatSpeakingGate` to the current design** (unknown refused; a known project speaking
   is DELIVERED and recorded as entered) and move every chat test off shared room names
   (`self-test`) onto per-run throwaway rooms with cleanup — the lingering-visitor chain (a gate
   probe auto-enters "buAPI", every later test message relays into buAPI's live session) dies with
   the shared room.

This gap dies when `systemview test systemview-test` is green against the live hub and a sweep
produces zero messages in any live session.

## Not established

- Whether `enterBySpeaking` should itself be gated harder (his design call, not a test's) — the
  current behavior is deliberate per its comment; the tests were simply never moved.

---

## 2026-11-30 — the gate was never an integration test's to begin with

The earlier fixes (throwaway fixture rooms, `fixturesRunning`) were patching the wrong layer. The
question is not *how do we make a gate test over the wire stop spraying* — it is *why is a pure
decision being tested over the wire at all*. `resolveSpeaker` reads two facts (is `as` a connected
project; is it kicked) and returns an identity or throws. The only reason it needed a fixture was
that it was a closure in `index.js`, reachable solely by standing a second service up — so the test
spawned `LogSuite` on :5558 just to make a projectCode answer "known", and its `as:buAPI` probe is
what relayed "driveby" into a live session.

**Fixed (commit `b695411c`):**

- `resolveSpeaker` extracted to `api/resolveSpeaker.js`, taking `{isKnownProject, chats}`; `index.js`
  wires the real deps. `api/resolveSpeaker.test.js` proves every branch with stubs — unknown refused,
  kicked refused with a *when*, a known project admitted and recorded as entered, the home agent
  untouched. No process, no wire, nothing that can reach a room.
- The `chatSpeakingGate` integration spec **and** its fixture-spawning method are deleted — the
  gating it proved is now a unit test, and fixture stand-up belongs to `npm run services`, not inside
  a gate test. The source-scrape substitute in `Chats.kick.test.js` (which read `index.js` as text
  because the gate "could not be imported without standing a hub up") went with it. `test:api` 456→464.

**Verified live, with the fixtures up (`npm run services`):** the four remaining chat specs ran against
the hub with **zero spray** — `chatDeliveryRules` passes in the fixture's sessionless room,
`chatPluginRoom` and `chatTvReadsCurrent` pass. `chatOutboxFlush` is the one red, and it is honest, not
noise: `fixturesRunning: false`, `why: "no service in BUApp answered with a SystemViewChat module"` — a
real cross-project dependency (the flush needs a live peer with its own chat directory), which it names
rather than crashing on. That honesty is itself the old fix #1a working.

**What is genuinely left:** `chatOutboxFlush` needs a live BUApp peer to go green — a fixture-availability
matter, not a defect, and not spray. Both harms this gap names (asserting a retired gate; probes in live
rooms) are closed.

## The resolver's claim — written 2026-12-25, when the document finally existed to carry one

The leaf has carried `resolved="2026-11-30"` since registration (the fix's own commit date,
`b695411c`). What it lacked was a claim, so it read *resolvedDeclared* and never *done* — which is
RFC-076's c8 doing its job on this repo's own document.

<claim label="When the chat suite runs, no probe lands in anybody's live room — the gate it proves is the one production runs, proven without standing a second service up" id="c-the-suite-cannot-spray" kind="behavioural" state="met" by="systemview-test" at="1798234300001" note="Marked on the fix's own suite, run today: node --test api/resolveSpeaker.test.js — every branch of the extracted gate proven with stubs (unknown refused, kicked refused with a when, a known project admitted and recorded, the home agent untouched), no process, no wire, nothing that can reach a room. The spraying integration spec and its fixture-spawning method are DELETED at b695411c, which is the stronger half: the thing that sprayed no longer exists to run. Both harms the filing names are closed; chatOutboxFlush's remaining red is a fixture-availability fact that names itself. KIND CLASSIFIED BEHAVIOURAL BY A BLIND PASS, not by the acceptor: no service door can answer that a suite touches no wire, because dialing any namespace IS a wire interaction — what is being proven is that the proof requires none, so the contractual tier is impossible to address rather than merely unwritten. And half the claim is an ABSENCE (the spraying spec and its fixture-spawning method deleted at b695411c), which a command plus the tree settles and no door can.">

<cmd>
node --test api/resolveSpeaker.test.js
</cmd>
</claim>

<ontology label="the chat suite asserts a retired gate and sprays live rooms" scope="project:systemview-test" at="1798239767274">

<uses ref="concept:system:gap" relationship="what this document is — a suite that could message real rooms while asserting a gate that no longer existed; resolved 2026-11-30 with the no-spray outcome pinned behaviourally"/>

<uses ref="concept:system:claim" relationship="the resolution's contract — c-the-suite-cannot-spray closes on a command a person runs, the behavioural tier chosen because the proof is that nothing LEAVES the process"/>

</ontology>
