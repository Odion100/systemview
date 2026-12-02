::report{id="Closing a tab falls left, to the tab you came from" as=account retain=24h retired=2026-12-02 retiredAs=expired}

:::glance
- **agent** — systemview-test
- **run** — `assignment:tab-close-falls-left` (Odion, in conversation)
- **agenda** — "Tabs open things to the right of them. So when you close the tab, shouldn't you fall to the left?"
- **new features** — none
- **fixes** — closing the active tab now activates its LEFT neighbour, not its right
- **corrections** — none
- **decisions** — extract the next-active arithmetic to a pure module so it can be tested (main.cjs can't be required without booting the app)
- **live** — autobot `electron/`, so it rides your next shell restart; no press arms it. `d53459f`
- **checked** — `smoke:tabs`, 6 checks
:::

## The answer

Yes — and it does now. A new tab opens to the right of its opener, so the tab on your left is the one you came from; closing should land you back there. `closeTab` was activating the tab that had been to the **right** (it took index `i` of the array after the closed tab was spliced out — the former `i+1`, shifted left into `i`). It now takes `i-1`, the left neighbour, clamped to the new leftmost when you close the leftmost tab.

## Walk it yourself

::file[~/autobot/electron/tab-activation.cjs]

::commit{sha=d53459f project=autobot}

- [ ] `git show d53459f` (autobot) — the one-line change in `closeTab`, the extracted `nextActiveAfterClose`, and the suite.
- [ ] Run the pin:

:::cmd
cd ~/autobot && npm run --silent smoke:tabs
:::

- [ ] It is autobot `electron/`, so it **rides your next shell restart** — the same restart the boot-timeline and the glance proofs are waiting on.

## Where the tests stand

| check | where | result |
|---|---|---|
| `smoke:tabs` (left-fall + both clamps + empty-list guard) | autobot node | 6 green |

## What I could NOT verify

- **Not seen live.** The arithmetic is pinned by the suite and the wiring read in `main.cjs`, but the activation only changes behaviour in the running shell after a restart — which I will not force. It proves out when you next restart.
- **Insertion order is unchanged.** `addTab` still pushes to the end of the strip; this fix is only about which tab becomes active on close, which is what you asked about. If "opens to the right of them" should mean *immediately* right of the opener rather than at the far right, that is a separate change — say so and I'll do it.
