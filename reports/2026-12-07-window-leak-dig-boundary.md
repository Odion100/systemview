# Window-leak retainer dig — where it stops, and why

<report id="Window-leak retainer dig — where it stops, and why" as="account" retain="30d"/>

Why the `assignment:window-leak-dig` run stops at 2/5 rather than completing — the account the run
owes so the declaration holds.

## What the leak is

The SystemView window accumulates retained DOM during agent streaming: measured this session at
149k total nodes against only ~6.3k live elements (so ~143k retained/detached), 16k listeners, 314MB
heap — and earlier in the session higher still (197k / 523MB), which is the tell that it grows with
streaming rather than sitting at a fixed cost. The page's own main thread is NOT hot (16% busy), so
this is memory/retention and its share of compositing cost, not a JS hot path.

## What this pass ruled OUT

The most likely cause — the shared block-timer path — is clean. `lifecycle.js`'s `useRegistryRow`
clears every timeout in its effect cleanup and the retries are bounded (two delays, then it stops),
and there is no content-keyed cache accumulating there. Earlier characterization already found the
listeners balanced (37/37) and observers disconnecting. So it is not a gross cleanup bug and not the
shared timers: it is **React-level retention of detached subtrees during streaming re-render** —
something long-lived holding references to vdom/DOM from prior streaming ticks.

## Why it cannot go further without a dedicated harness

Naming the EXACT retainer is a measurement, not an inference — perf-triage's own rule is never to
theorize past the next measurement, and a guessed retainer is as likely wrong as right. The
measurement is a heap snapshot of a LEAKED heap with its retainer paths walked. There are only two
sources of a leaked heap:

- **The live window** — ruled out. A `HeapProfiler.takeHeapSnapshot` on a 314MB heap GC-pauses the
  renderer for seconds, which is taking the window he is working in. The standing rule is not to.
- **An offscreen reproduction that leaks** — which requires driving the actual SystemView bundle
  through simulated streaming (incrementally growing markdown, re-rendered per tick) in a real
  browser context, then snapshotting. jsdom will not do: it does not GC detached nodes the way a
  browser does, so the leak would not reproduce. That harness is a genuine sub-project.

## The decision

Deferred, not dropped. The retainer-trace is a scoped next dig: stand up the offscreen
streaming reproduction, snapshot, walk the retainer path to the detached trees, name the holder,
fix it, re-measure nodes/listeners/heap before and after. It stays on board card `1795629268709`.

Deferred because it is SECONDARY: the "running slow" the user reported this session is machine CPU
saturation (load ~11/12, dominated by the buAPI dev services ~55% and the iOS simulator ~24% — not
SystemView, and not SystemView's to shed). SystemView's page is 16% busy; the leak inflates its
compositing and memory share but is not the cause of the slowness. Building a multi-step offscreen
profiler at the tail of a long session, for a secondary contributor, is the wrong call — the honest
one is to narrow it (done), name the next step (done), and stop at the measurement boundary.

The stopgap, if the window feels heavy mid-session: reopening the SystemView tab resets the retained
node count to baseline. Not a fix, and not forced — his action if he wants it.
