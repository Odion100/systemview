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

## What unblocks it

autobot is building the sensor transfer edge next and will ping when it lands. At that point I reopen this run under `skill:rfc-execution` and run the headless two-instance walk against the live hub, then the joint claim extraction. Nothing here waits on Odion.
