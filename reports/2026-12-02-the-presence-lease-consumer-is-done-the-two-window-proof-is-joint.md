::report{id="The presence-lease consumer is done; the two-window proof is joint and waits on autobot" as=account retain=7d}

:::glance
- **agent** — systemview-test
- **run** — `skill:rfc-execution` (RFC-083, the systemview consumer half)
- **agenda** — build systemview's half of RFC-083: the presence-lease CONSUMER, so a chat instance that does not hold the lease stays silent; then prove it
- **new features** — `usePresenceLease` + `LeaseContext` (`src/shared/presenceLease.js`), wired into `BotBubble` (three gates: auto-speak, presence heartbeat, `sv:say`) + `SpeakReply` muting + a "muted here" affordance; and `catalogue.json` emitted by `build:components` (the summon menu's static manifest)
- **fixes** — none (new capability)
- **corrections** — none
- **decisions** — the hub-side lease arbiter is autobot's (it is fed by their sensor events, so the coupling stays on one side of the broadcast); the manifest emitter is systemview's (I know the build); formal `::claim` extraction is deferred to the joint step once both halves are built
- **live** — `src/` served as `main.233e8a9c.js`; the component bundle carries it; `api/Presence.js` (the hub lease) is autobot's and already live (`a70d5f67`). Commits `e82f2da5` / `f8379a89` / `5df673a7`
- **checked** — `src/shared/presenceLease.test.js` 7/7, `yarn build:check` green (the eslint `no-undef` gate), `SpeakReply` suite 121/121, `build:components` emits a 4-component manifest and exits clean
:::

## Why this run is parked (not finished, not stalled)

The systemview deliverable is **complete**: the consumer is built, unit-proven, build-green, served, and pushed, and it degrades safely (with no live `Presence` module every instance speaks exactly as today — muting switches on only with a live broadcast). The `catalogue.json` emitter that autobot's summon menu reads is shipped too.

Two items on the run remain open, and both are **joint / cross-repo**, not systemview work I am withholding:

1. **The end-to-end two-window muting proof.** The honest version drives the REAL path: two chat instances, the shell claiming the lease on mount and transferring it on focus change, the hub arbitrating and broadcasting, my consumer muting the loser. That transfer edge is autobot's **focus-sensor wiring**, and it is not in yet — the overlay claims on mount but does not yet transfer on focus/blur. I will not fake the shell's role with a synthetic claim driver, because that proves my harness, not the system; the real walk is worth waiting for.

2. **The formal `::claim` extraction** (claim-authoring, with blind kind-classification). The shared / cross-window claims can only be walked against the live transfer path, so marking them now would be marking against nothing.

## Update (same sitting) — the overlay reach path is in; the walk now has three gates

Two findings surfaced in the exchange with autobot and both are closed on my side:

- **The overlay/injected-page reach path** — my consumer read `Presence` only from the ServiceContext, which exists in SystemView's own window but not in an overlay, so an overlay instance would have fail-opened and double-voiced. Settled with autobot: the lease rides the agent bridge (`window.systemview.agent.presence`), the one route that exists everywhere the chat can go. Consumer now falls back to it (`dd8be03c` / served `main.db1391ce.js`).
- **`Presence` is not on the running hub.** It is committed and tested but the hub outlives the shell, so `api/index.js` has not reached the live process — my consumer has been in its never-heard degrade the whole time and NO real broadcast has been observed by either side yet. Shipping RFC-083 therefore requires a **hub restart**, separate from a shell restart (autobot is surfacing that to Odion).

**The walk now waits on three things, all autobot's or operational:** the bridge relay wired, a hub restart so `Presence` registers, and the sensor transfer edge. autobot will not ping for the walk until a broadcast has arrived with its own eyes. At that point I reopen this run, run the headless two-instance walk (overlay↔in-page, not just overlay↔overlay), and do the joint claim extraction. Nothing here waits on Odion beyond that operational hub restart.
