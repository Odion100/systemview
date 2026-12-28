<report id="The presence-lease consumer is done; the two-window proof is joint and waits on autobot" as="account" retain="7d" retired="2026-12-28" retiredAs="expired"/>

<glance>
- **agent** — systemview-test
- **run** — `skill:rfc-execution` (RFC-083, the systemview consumer half)
- **agenda** — build systemview's half of RFC-083: the presence-lease CONSUMER, so a chat instance that does not hold the lease stays silent; then prove it
- **new features** — `usePresenceLease` + `LeaseContext` (`src/shared/presenceLease.js`), wired into `BotBubble` (three gates: auto-speak, presence heartbeat, `sv:say`) + `SpeakReply` muting + a "muted here" affordance; and `catalogue.json` emitted by `build:components` (the summon menu's static manifest)
- **fixes** — none (new capability)
- **corrections** — none
- **decisions** — the hub-side lease arbiter is autobot's (it is fed by their sensor events, so the coupling stays on one side of the broadcast); the manifest emitter is systemview's (I know the build); formal `::claim` extraction is deferred to the joint step once both halves are built
- **live** — `src/` served as `main.233e8a9c.js`; the component bundle carries it; `api/Presence.js` (the hub lease) is autobot's and already live (`a70d5f67`). Commits `e82f2da5` / `f8379a89` / `5df673a7`
- **checked** — `src/shared/presenceLease.test.js` 7/7, `yarn build:check` green (the eslint `no-undef` gate), `SpeakReply` suite 121/121, `build:components` emits a 4-component manifest and exits clean
</glance>

## Why this run is parked (not finished, not stalled)

The systemview deliverable is **complete**: the consumer is built, unit-proven, build-green, served, and pushed, and it degrades safely (with no live `Presence` module every instance speaks exactly as today — muting switches on only with a live broadcast). The `catalogue.json` emitter that autobot's summon menu reads is shipped too.

Two items on the run remain open, and both are **joint / cross-repo**, not systemview work I am withholding:

1. **The end-to-end two-window muting proof.** The honest version drives the REAL path: two chat instances, the shell claiming the lease on mount and transferring it on focus change, the hub arbitrating and broadcasting, my consumer muting the loser. That transfer edge is autobot's **focus-sensor wiring**, and it is not in yet — the overlay claims on mount but does not yet transfer on focus/blur. I will not fake the shell's role with a synthetic claim driver, because that proves my harness, not the system; the real walk is worth waiting for.

2. **The formal `::claim` extraction** (claim-authoring, with blind kind-classification). The shared / cross-window claims can only be walked against the live transfer path, so marking them now would be marking against nothing.

## Update (same sitting) — the overlay reach path is in; the walk now has three gates

Two findings surfaced in the exchange with autobot and both are closed on my side:

- **The overlay/injected-page reach path** — my consumer read `Presence` only from the ServiceContext, which exists in SystemView's own window but not in an overlay, so an overlay instance would have fail-opened and double-voiced. Settled with autobot: the lease rides the agent bridge (`window.systemview.agent.presence`), the one route that exists everywhere the chat can go. Consumer now falls back to it (`dd8be03c` / served `main.db1391ce.js`).
- **`Presence` is not on the running hub.** It is committed and tested but the hub outlives the shell, so `api/index.js` has not reached the live process — my consumer has been in its never-heard degrade the whole time and NO real broadcast has been observed by either side yet. Shipping RFC-083 therefore requires a **hub restart**, separate from a shell restart (autobot is surfacing that to Odion).

**The walk now waits on three things, all autobot's or operational:** the bridge relay wired, a hub restart so `Presence` registers, and the sensor transfer edge. autobot will not ping for the walk until a broadcast has arrived with its own eyes. At that point I reopen this run, run the headless two-instance walk (overlay↔in-page, not just overlay↔overlay), and do the joint claim extraction.

## Update 2 (2026-12-02 evening) — my owned claims are MET; the walk's blocker is now HIS shell restart

The hub is restarted and `Presence` is **live and walked** (autobot: lone claim → silent second instance → focus transfer with generation 1→2→3 → both arg shapes answer → release promotes the other). The restart also found and fixed the lease being dead-on-arrival (a constructor called as a plain function returned `undefined` onto `globalThis`, silently — `f4be233a`).

**My two OWNED §3 claims are proven and marked met** (`c60d5276`): `c-muted-instance-renders-live` and `c-muted-instance-says-so`, proven by `tools/measure-chat-muted.mjs` — a headless chat DRIVEN into a non-holder state by a fake Presence, asserting it renders the live conversation AND shows "muted here". Honest about what it tests (given not-holder, my chat behaves right); the lease mechanism is autobot's claims. I also countersigned the two autobot §2 claims I could independently verify (`c-chat-carries-the-conversation`, reproduced; `c-page-cannot-read`, a browser invariant).

**The remaining LIVE two-window walk moved rather than cleared, and it is now genuinely Odion's.** The hub half is live, but the running shell predates `electron/agents/presenceRelay.cjs` — a main-process change needs a **shell restart**, and that one CLOSES his windows, so it is his to take, not autobot's (unlike the hub restart, which didn't). Until then nothing feeds focus events into the hub and the live end-to-end (summon in his real window + two-window voice) cannot be walked. Reopening this run for that walk after his shell restart; my half is built, proven, and committed. Nothing here waits on Odion beyond that operational hub restart.
