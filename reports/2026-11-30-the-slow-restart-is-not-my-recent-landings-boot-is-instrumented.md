::report{id="The slow restart is not my recent landings — boot is instrumented to say what it is" as=account retain=7d retired=2026-12-09 retiredAs=expired}

:::glance
- **agent** — systemview-test
- **run** — `assignment:boot-slowness`
- **agenda** — he reported a slow, janky-in-spurts shell restart (twice), unresponsive until it settles; wondered if a new project (Relative Scale) or my recent changes caused it
- **new features** — a boot-timeline diagnostic: `~/.autobot/boot-timeline.json`, overwritten each boot
- **fixes** — none yet; the cause is not found, so nothing is "fixed"
- **corrections** — none landed; but my own prime suspect (the G-45 boot sweep) was DISPROVEN by measurement before I could ship a fix for it
- **decisions** — measure before claiming; do not land a speculative fix for an unconfirmed cause
- **live** — the instrumentation rides his next shell restart (autobot `electron/`, no press); `34283e0`
- **checked** — doc-registry sweep 103ms (all-skip) · cold embed 199ms / warm 5ms / batch-50 77ms · origin gate microseconds · live `ps` calm
:::

## Terms

- **the boot sweep** — `ensureRegistryCorpora` (G-45), which at shell boot ensures every project has its doc-registry corpus
- **the embedder** — the local bge-small model, run in a forked child process, that turns a document chunk into a vector
- **hash-skip** — a file whose stored hash matches is skipped with zero embedding calls, so an unchanged corpus costs nothing

## The answer

**It is not the three things I shipped this session.** I measured each and they are cheap; I was about to blame the G-45 boot sweep plus his new project, and the numbers said no. The cause is not yet found — I will not name one I cannot show — so rather than guess further I instrumented the boot, and his next restart will write a timeline that localizes it.

## What was measured, and ruled out

| suspect | measured | verdict |
|---|---|---|
| G-45 boot sweep (`ensureRegistryCorpora`) | 103ms total, all 9 projects skipped, zero embeds (steady state) | not it — and it is fire-and-forget, after the embedder host, never blocking window creation |
| the embedder | cold fork + model-load + 1 chunk = 199ms; warm embed 5ms; batch of 50 = 77ms | not it — and Relative Scale is already indexed (its 5 chunks skip), so his SECOND slow boot had nothing new to embed |
| the hub origin gate (`api/originGate.js`, G-16) | its one computed value is built once at mount; per-request is two Set lookups | not it — microseconds |
| live system, now | `ps` shows electron ~14%/11%, hub ~3%, no `vectors-worker` alive | calm — the slowness is a BOOT transient, not sustained load (matches "until it settles down") |

The hash-skip is the reason the sweep is cheap in steady state: `index()` reads and hashes each registered doc and only embeds the ones whose hash changed. Churny repos (systemview, autobot — I edited gaps and reports all session) do re-embed a little on each boot, but a 50-chunk batch is 77ms, so even that is not seconds.

## The instrument

`~/.autobot/boot-timeline.json`, overwritten each boot (never grows), records timestamped phase marks across `app.whenReady`: perf watcher, chrome window created, chrome content-load called, hosts registered, the doc-registry sweep's real finish time, tabs/apps opened, and the chrome's first paint (`did-finish-load`). The marks are built to answer the localizing question with DATA: **if they grow, the autobot main process is the burn (whole shell dead); if they stay small while the window still feels slow, it is the tab or the hub, not the shell.**

::commit{sha=34283e0 project=autobot}

## What I could NOT do or verify

- **I did not reproduce the slow boot.** Everything above is steady-state measurement of the parts I changed; it rules those parts OUT, it does not find the cause. A boot I could trigger myself would mean restarting his shell, which takes his window — the one thing I must not do.
- **The remaining honest candidates are off the paths I changed** and I did not measure them: the SystemView window's own initial render, the hub parsing documents on demand as the window loads (that parse load genuinely grew this session — a new project plus the gaps/reports I added), and the boot-time `isUp()` app-adoption health checks, which can stall on a slow or down service. The timeline brackets all of these.
- **This run is parked, not finished.** It waits on him: a restart of the instrumented build (to write the timeline) and, if he has it, his recollection of whether the frozen shell was the whole chrome or just the page content. It reopens under the same source the moment `boot-timeline.json` lands.
