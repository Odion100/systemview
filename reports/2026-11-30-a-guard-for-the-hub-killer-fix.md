::report{id="A regression guard for the fix that stopped the hub dying mid-run" as=account retain=24h}

# A regression guard for the fix that stopped the hub dying mid-run

A third `proactive-development` cycle this sitting. It started by re-examining `SYSTEMVIEW_HUB_DROPS`
and ended by giving its fix the test it never had.

## Evaluation — the gap can't close, but a real hole inside it can

`SYSTEMVIEW_HUB_DROPS`: the cause was found 2026-10-18 — `runFullTest` ran every test with `.then`
and no `.catch`, so a resolution-phase throw (a stale cached client answering *"Plugin publishes no
method"*) became an unhandled rejection and Node killed the hub, 56 boots in one log. The fix (the
`.catch`) is in the committed tree.

**The gap itself cannot be resolved unattended:** its closure condition is *"a full buAPI sweep
survives a stale-client rejection live"* — a heavy cross-project run against buAPI's live services
and the shared Atlas DB, plus a hub restart to load the fix. Not safe to drive from here.

**But the fix shipped with nothing watching it.** No test in the project exercised
`runFullTest` at all — so removing the `.catch` leaves every suite green while the hub-killer walks
back in. That is the honest, completable piece: write the guard.

## What landed

`testing-utilities/FullTestController.test.js` — three cases driving the real runner:

- a rejecting test leaves `runFullTest` **resolving**, every later test still running, and the
  rejected one carrying `response_type=error`;
- the run-order is data (sections run where the order places them, not a fixed phase sequence);
- a section named in the order but absent contributes nothing without throwing.

::commit{sha=28ed0903}

**Proven to bite, two ways.** `response_type=error` is set *nowhere but the `.catch`* (one
occurrence in the file), so the first assertion cannot pass without it. And a no-catch replica of the
runner, handed the same rejecting test, reproduced the exact `UNHANDLED REJECTION` that killed the
hub — the behaviour the guard now stands against.

## Where the tests stand

| suite | result |
|---|---|
| `yarn test:api` (now includes the new file) | **459 pass**, 0 fail (was 456) |

## Walk it yourself

- [ ] `git show 28ed0903` — the three cases and why each exists.
- [ ] `yarn test:api` — 459 green; the three new ones are under `FullTestController.test.js`.
- [ ] `SYSTEMVIEW_HUB_DROPS` now carries a note: fix committed + guarded; only the live buAPI sweep
      and a hub restart remain, and both are yours.

Documentation + a test only — nothing to arm.
