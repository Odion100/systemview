::report{id="The speaking gate is a unit test now, not a fixture that sprays" as=account retain=24h retired=2026-12-01 retiredAs=expired}

# The speaking gate is a unit test now, not a fixture that sprays

The chat suite failed and sprayed live sessions, and the filed fix tried to make an over-the-wire
gate test *safe* — hosted fixtures, throwaway rooms, honest "fixture down" reporting. That was the
wrong layer. The right question was why a pure decision was tested over the wire at all.

## The finding

`resolveSpeaker` decides one thing — who may speak as whom — from two facts: is `as` a connected
project, and is it kicked. It returns an identity or throws a sentence. It needed none of the
machinery around it. It was a closure inside `index.js`, reachable only over the network, so the
only way to exercise it was to stand a second service up: `chatSpeakingGate` spawned `LogSuite` on
:5558 purely to make a projectCode answer "known", and its `as:buAPI` probe is exactly what relayed
"driveby" into a live conversation. An integration test doing a unit's job — and spraying because of it.

## What I did

- Extracted the gate to `api/resolveSpeaker.js`, taking `{isKnownProject, chats}`. `index.js` wires
  the real `ConnectedServices` and `Chats`; behaviour is identical.
- `api/resolveSpeaker.test.js` proves every branch with stubs: the home agent passes, an unknown
  identity is refused with its fix, a known project is admitted and recorded as entered, a kicked one
  is bounced with a *when*. No process, no wire, nothing that can reach a room.
- Deleted the `chatSpeakingGate` spec **and** its fixture-spawning method, and the source-scrape in
  `Chats.kick.test.js` that read `index.js` as text because the gate could not be imported. Net −251
  lines.

::commit{sha=b695411c}

## Verified live — zero spray

Stood the fixtures up (`npm run services`) and ran the remaining chat suite against the hub:

| spec | result |
|---|---|
| `chatDeliveryRules` | ✓ pass — in the fixture's room, **no session listening** |
| `chatPluginRoom` | ✓ pass |
| `chatTvReadsCurrent` | ✓ pass |
| `chatOutboxFlush` | ✗ honest red — `fixturesRunning: false`, needs a live BUApp peer with a chat module; it *names* the dependency, no connection noise |
| `api/resolveSpeaker.test.js` + `test:api` | ✓ 464 pass (was 456) |

No message reached any live session: the gate test that used to relay is gone, and the rest run in
sessionless fixture rooms by construction.

## What's left

`chatOutboxFlush` needs a live BUApp peer to go green — a fixture-availability matter, not a defect
and not spray. Both harms the gap named — asserting a retired gate, and probes in live rooms — are
closed.

## Walk it yourself

- [ ] `git show b695411c` — the gate module, its unit test, and the 251 lines of fixture dance removed.
- [ ] `yarn test:api` — 464 green; `resolveSpeaker.test.js` is the gate's new home.
- [ ] `npm run services` then `runTests chat` — 3 green in sessionless rooms, the 4th honestly naming
      its BUApp-peer dependency.

Arms on a hub restart (api change); the node tests need nothing.
