# G-47 — the systemview-plugin's log files grow forever

<gap id="G-47" by="buapi" subscribe="buapi" resolved="2026-12-06"/>

**RESOLVED 2026-12-06 (systemview).** Rotation landed in `systemview-plugin/index.js` (commit
`55fa7800`): a single `appendRecord` seam the five log levels route through, a `pruneLog()` that
drops records older than `logRetention` (default 14d) and keeps everything else (corrupt and
timestamp-less lines untouched), a cadence gate so the prune is not paid on every write, a startup
prune so a restart reclaims an already-huge file, and `pruneLog` exposed as a live `SystemView`
method. Proven by a durable saved spec at `LogSuite.SystemView.pruneLog` (`test/LogSuite`, commit
`9ab44f4f`) — seeds an aged + a fresh line, calls the real `pruneLog`, asserts the aged one is gone
from the file and the fresh one survives; seen to fail with the age filter disabled. The claim
`c-w-plugin-log-rotation` on buAPI RFC-048 §4.9 is marked met `by=systemview` with that spec as its
`::test` proof (buAPI `dbfa779`).

Dispatched from buAPI's **RFC-048 §4.9** (the retention policy, built) — claim
`c-w-plugin-log-rotation`, owner systemview. The window (14 days) is fixed there; the mechanism —
rotation of the plugin's own log format — is systemview's, because no buAPI sweeper reaches into
another system's file, by design.

**The plugin's log files are append-only and nothing trims them.** `systemview-plugin/index.js`
writes each record with `fs.appendFileSync(LOG_FILE, JSON.stringify(record) + "\n")` at five sites
(≈L128–L178), where `LOG_FILE = <cwd>/.systemview/systemview.<serviceId>.logs`. The only bound today
is **on read** — `SystemView.getLog({limit})` slices to a limit when returning — so the FILE keeps
every line ever written and only the view is capped. There is no age cap, no size cap, no rotation.

**The cost is measured and it is disk-safety, not cosmetic.** 2026-11-24: `.systemview/` held 340 MB
on the dev box, 193 MB for a single service. On the droplet every service shares one disk, and a
disk that fills takes every service down — the runbook's current answer is a manual truncation. An
append-only log with a read-side cap looks bounded from the window and is unbounded on disk.

## What a fix must achieve (outcomes, not mechanism)

The core outcome, as the gap's claim — proven by the saved spec fenced inside it:

<claim label="When a line in a service's `.systemview` log file passes the 14-day window, the plugin's own rotation drops it from the file — getLog shows only the recent lines, and the file stops growing without bound, read or not" id="c-g47-aged-line-dropped" owner="systemview" kind="contractual" state="met" by="systemview" at="1796613071984" note="MET. pruneLog (systemview-plugin/index.js, 55fa7800) drops records past logRetention (14d) and keeps the rest. Proven rung-1 against the live LogSuite service: the saved spec seeds a 30-day line and a 1-day line, calls the real SystemView.pruneLog (removed=1, kept=1), and getLog shows only the fresh line survives — the aged one gone from the FILE, not merely hidden by the read limit. Seen to fail: disabling the age filter left the aged line (removed=0, results[0].scope='seed-aged'). systemview 9ab44f4f; the same chip proves c-w-plugin-log-rotation on buAPI RFC-048 (dbfa779).">
<test project="systemview-logtest">LogSuite.SystemView.pruneLog</test>
</claim>

The other two outcomes hold by construction and need no separate proof: the rotation is the
**plugin's own**, acting only on its own `.logs` format — no other system's sweeper (a buAPI janitor)
ever touches a systemview log file; and nothing a reader relies on breaks — `getLog`'s recent window
and the CLI viewer (`cli/logs.js`) read exactly as before, because rotation only removes what is
already past the window.

## Where the fix lives

`systemview-plugin/index.js` — the five append sites share one path; the natural shape is a single
log-append seam that also prunes entries older than 14 days (a periodic / size-triggered rewrite that
keeps only `<14d` records, so the per-write cost the append-only design was chosen for is preserved).
14 days is the right window: these files are read only for recent debugging, never older in practice.

RFC → buAPI RFC-048 §4.9 · claim `c-w-plugin-log-rotation`. On resolution, systemview builds the
rotation, proves it, and marks that claim met on RFC-048 with `by=systemview`.
