---
name: perf-triage
description: Hunt down a sustained CPU burn in the shell or a hosted page — triggered by a perf.hot event or by anyone saying the machine/window feels slow. Finds WHICH process burns, WHICH page, and WHICH animation or loop, by measurement at every step, then fixes it under the compositor rule and proves the fix with the same probe. Do NOT use it for slow code paths in a script or API (profile those directly) — this is for the window-and-shell class of burn where the symptom is a hot GPU/renderer and a machine that crawls.
---

# Perf triage — the burn has an address

Born 2026-10-28: one CSS animation held the GPU process at ~110% and a renderer at ~58% for an
evening. The machine crawled through two reboots; the human diagnosed it by feel. The whole hunt,
once run by measurement, took minutes — this skill is that hunt, so nobody re-derives it.

**The posture: never guess, never theorize past the next measurement.** Every step below produces
a number; the number picks the next step. Your own changes are suspects like everything else —
and so is code that was innocent yesterday (this fire was an old animation made lethal by a new
layout that kept it on screen).

## Executing this skill

**The worklist is how this skill starts, advances and finishes.** Not a log written afterwards: the
system reads the list to know whether the procedure was followed, and this skill is complete when
every item on it is done — nothing else marks it complete.

1. **Before step 1**, put your plan for this run on the worklist with `source: "skill:perf-triage"` —
   the real steps you are about to take, named for the work in front of you, covering the steps
   below without transcribing them. A copied-out procedure records nothing; a list of what you are
   actually doing shows how you read it, which is where a misread becomes visible before the output
   is wrong. `job:`, `skill:`, `lane:` and `assignment:` are the prefixes YOU write. There is
   a fifth the system reads — `correction:`, written by the assign verb when work is handed to
   ANOTHER agent, never chosen for a list of your own. Any other prefix is written to disk, draws
   no row, and is never nudged, so it runs unheld and invisible. And a **`brief`** when the work
   will outlive this conversation — a sentence or two of WHY: a compaction leaves the steps and
   takes the reason, and `get` hands the brief back beside them.
2. **Mark one active** as you reach it and **done** as you finish it. `set` REPLACES the whole
   list, so send every item every time — one omitted item is one deleted item. A list written once
   and never moved is indistinguishable from a procedure abandoned at step 1.
3. **The list is yours — every item is work you do.** Human confirmation is not on it: a step only
   somebody else can check off never reaches done, so the procedure could never complete.
4. **Attach what the run produced BEFORE the write that finishes it** — `attach({kind, ref})`, by
   address, never a path. The write that marks the last item done CLOSES the run, and `attach` is
   NOT refused on a closed one — it silently lands on your most-recently-touched OTHER open run,
   filing the account against the wrong procedure. A refusal would at least stop you; this does
   not, which is why the order is not style.
5. **A run ends exactly two ways.** Every item done — or `attach` the account and then
   `status("abandoned — <why>")`. There is no third. A status of "blocked" does not stop the
   nudging, and neither does stopping quietly: an open run is nudged until it closes or is
   declared. If the work is genuinely waiting on him, that IS the abandoned path — say what it
   waits on and from whom, and reopen it later by writing the list again under the same source.
6. **If you stop early, leave the list where it stopped.** Do not tidy it, and never mark an item
   done to quiet a nudge. Where a procedure dies is the single most useful thing it can tell
   anyone — declare it (5) rather than dressing it.

## 1 · Which process

`ps aux | sort -k3 -rn | head -12`. Electron helpers name their type in args:
`ps -p <pid> -o args` → `--type=gpu-process`, `--type=renderer`, or a utility running a worker
(`voice-worker.cjs` burning while dictation runs is load, not a leak). A `perf.hot` event already
hands you `pid`, `type`, `pct`.

## 2 · Which page

The shell serves CDP on **:9223** (read-only door). `curl -s http://localhost:9223/json` lists
targets. Per page, `Performance.getMetrics` sampled twice a few seconds apart gives main-thread
busy%: `ΔTaskDuration / ΔTimestamp`. Also read `ScriptDuration`, `LayoutDuration`,
`RecalcStyleDuration` — **script ≈ 0 with busy high means PAINT, which means animation.**

**A PAGE THAT WILL NOT ANSWER IS THE ANSWER.** When `Performance.getMetrics` times out, do not read
it as CDP being broken and do not go looking for a different door: a main thread with nothing left
over cannot service the protocol either. Measured 2026-11-21 — the hot page returned ZERO snapshots
across seven seconds while its siblings answered instantly, and that contrast located the page
faster than any number would have. So treat a timeout as a positive identification, and keep the
siblings in the sweep precisely so the silence has something to be silent against.

**Then reach for `sample <pid> 3`**, because the next two steps need a page that can run your
probes and this one cannot. It needs no cooperation from the renderer and it distinguishes the two
shapes that matter: frames deep in `v8::Function::Call` with a descending sample count down a long
chain is JS RECURSION, where a flat hot leaf under the compositor is paint. Electron's framework is
stripped, so the JS frames read as `???` — the SHAPE is the finding, never the symbol names.

**And a pegged renderer does not recover when you fix the cause.** It is still running the thing it
already loaded, so it takes neither a corrected file nor a fresh bundle; the tab has to be closed.
Say that when you report the fix, or he presses nothing and concludes the fix failed.

## 3 · Which animation

`Runtime.evaluate` on the hot page: `document.getAnimations().map(a => a.animationName + " on " +
a.effect?.target?.className)`. Then the decisive move — **family toggles**: inject
`<style>` disabling ONE family at a time and watch the process CPU:

```js
// inject: const s=document.createElement("style"); s.id="probe-x";
// s.textContent=".the-family{animation:none!important}"; document.head.appendChild(s);
// ...measure ~6s... then remove the style tag. ALWAYS remove it — it is his live window.
```

Hold each case several seconds; `ps` CPU is smoothed. An all-off case first tells you the ceiling
(if all-off stays hot, it is not animations — go profile script via `Profiler.start/stop`).

## 4 · The fix rule

**Only `transform`, `opacity`, `filter` on HTML elements ride the compositor.** Everything else
repaints per frame, at the size of the element's paint area:

- `stroke-dashoffset`, `background-position`, width/height/top/left — repaint, always.
- **SVG children composite NOTHING** — even `opacity` on a `<path>` repaints the SVG.
- An animation over/on `backdrop-filter` re-blurs every frame.
- A cheap animation becomes expensive when layout pins it permanently on screen.

Travel effects the cheap way: **sample the path into `transform` keyframes** (~50 translate+rotate
steps covers a bezier smoothly), or a `transform` slide under a static CSS `mask` of the shape.
`offset-path`/`offset-distance` reads as transform-family and is NOT — measured 2026-10-28 at
~47% GPU for three 10px pills; the same travel as sampled transforms ran at ~11%. Measure, never
trust the property's family.

## 5 · Prove it, with the same probe

After the fix lands and the window takes the bundle (never force its reload), re-run step 2/3 and
**report before/after numbers**. A fix you did not re-measure is a theory. If the look changed,
say so — the human judges the look; the probe judges the cost.

## Done when

- The burn has a named process, page, and cause — each established by a measurement
- The fix follows the compositor rule, or the burn is declared legitimate load (and said so)
- Before/after numbers are in the report, measured by the same instrument
- Every probe style injected into the live window was removed
