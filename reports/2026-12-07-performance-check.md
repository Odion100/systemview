<report id="Performance check: a cold-boot stall (fixed) and a window leak (named, not yet fixed)" as="account" retain="21d"/>

# Performance check — 2026-12-07

He reported SystemView running "subtly slow," then, after a full computer restart, that
SystemView "just takes a lot of loading" before the worklist and content appear. Two separate
problems; one fixed here, one characterized and handed to its board card.

## 1 · The cold-boot stall — FIXED

**Symptom:** after a reboot, ~67 seconds of "loading" before SystemView showed anything.

**Measured** from his restart's `boot-diag-*.jsonl`: the window navigated to `localhost:3000` at
676 ms and got `ERR_CONNECTION_REFUSED`, then ~59 s of silence, then a successful load at ~68 s.
The hub's own log carried **183 `ETIMEDOUT` cycles** connecting to `ballersunited.global`
(`68.183.111.250`).

**Cause:** `api/Connections.js refreshConnections` probed stored connections **serially**, and
systemlynx's `Client` has **no connect timeout**. `bu1` points at the remote `ballersunited.global`
droplet (unreachable from the laptop), four services — so each dead service blocked the whole
reconnect pass for the OS default (~75 s) × 3 internal attempts before the next was tried. The
window had no project/document data to render until that pass finished. Amplified by cold-reboot
machine saturation (iOS Simulator `BU.app` at ~193 % CPU, load average ~14 on 12 cores, swap 69 %).

**Fix:** probe every stored connection **in parallel**, each on an **8 s deadline**; a reachable
service answers in well under a second, an unreachable one is kept as an offline row (unchanged
semantics) after one timeout, not one per dead remote in series. Order preserved, so the dedupe is
unchanged; all 7 Connections tests green. Measured: two unroutable remotes **67 s+ → 2.0 s**.

<commit sha="6a786819"/>

Effective on the **next hub restart** — which is exactly when the stall happens, so the next reboot
comes up fast.

## 2 · The window leak — named, not yet fixed

**Measured** over CDP :9223 on the idle SystemView page: **68 % CPU while idle**, 43 style
recalcs/sec, **~197k retained DOM nodes vs only ~24.8k live** (~197k detached), ~24k JS listeners,
523 MB JS heap — and **growing +9k nodes / +1.5k listeners per 6 idle seconds**, tracking agent
streaming (the feed re-rendering). This is board card 1795629268709 (51k detached on 2026-11-25),
now ~4× worse and confirmed actively growing — the source of the "subtly slow."

**Ruled out** by code-reading (so a dig does not re-chase them): timer cleanup is clean (every
`setInterval` block effect clears on unmount); window/document listeners in the streamed block
components are all paired add/remove; there is no unbounded parse/render cache. The retainer is a
**held reference** keeping detached trees alive; the growing listener count is a symptom of the
retained nodes, not its own leak.

**Next instrument:** a heap-snapshot detached-retainer trace — the only thing that names the exact
retainer. Two routes: (a) snapshot his live window (fast, but a multi-second GC freeze, worse under
load — his call); (b) an offscreen window with the real bundle reproducing a streaming message
(touches nothing of his, bigger build). Not a guess-patch of the chat, which is his primary surface.

Full detail in note `z20j`; tracked on board card 1795629268709.

## What is owed

- The leak fix, via the instrument above — carried by the board card, reopenable as a run when the
  route is chosen or the offscreen harness is built.
- Standing offer: `bu1`/ballersunited is unreachable and was hammering the hub; disconnecting it
  stops the drain, but the boot fix now fast-fails it regardless, so it is no longer urgent.
