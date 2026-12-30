<report id="The tab-switch stutter was the reply wave animating height" as="account" retain="30d" retired="2026-12-30" retiredAs="expired"/>

# The tab-switch stutter was the reply wave animating `height`

**Answer first:** the shell's tab-switch stutter and "machine feels slow" were not the tab swap
(measured at ~0.2ms). They were a CSS animation burning the renderer and GPU continuously. The
three bars of SystemView's reply-wave animated `height` on flex items — relayout + repaint every
frame, forever. Fixed by moving the animation to `transform: scaleY()`, which rides the compositor.

## How it was found (every step a measurement)

- **Process:** a renderer and the GPU process caught together at ~51% / ~43% CPU, settling to
  ~15% — intermittent, which read as "delay for a moment."
- **Page:** `Performance.getMetrics` (CDP :9223) sampled twice, 3s apart, per visible page. The hub
  page (`localhost:3000`) was **37% main-thread busy at 4% script** — the gap is paint, i.e. an
  animation. Every other page ~0%.
- **Animation:** all-animations-off dropped the page **38% → 4%**. Disabling each by name in turn:
  `speak-reply-bar` was **38% → 5%** — the whole burn. The others (`sv-brand-shimmer`,
  `sv-speech-pulse`, `system-nav-cooking`) moved it 1–5 points each.
- **Cause:** `@keyframes speak-reply-bar` animated `height: 3px → 10px` on three `<i>` flex items
  (`src/molecules/SpeakReply/styles.scss`). Height is layout + paint, per frame, per bar.

## The fix

`transform: scaleY(0.3 → 1)` from a `bottom` origin — identical wave, compositor-only. Proven live
before building by injecting the transform version over the running page: **37% → 12%** (the bars'
share from ~33 points to ~3). `transform` and `opacity` are the only properties that composite.

<commit sha="9ea01b14"/>
<commit sha="5ac9ae10"/>

## What is NOT yet confirmed

The before/after above is from the injected simulation, not the shipped bundle — the window
self-updates on its own idle clock and must not be force-reloaded. Final confirmation: re-run the
same `Performance.getMetrics` probe once the window has taken the new bundle; expect the hub page
to sit near the all-off floor plus the remaining minor animations (~8–12%).

**Open, smaller:** why is the reply wave animating at all on an idle page? Three bars running
continuously suggests a SpeakReply is held in its speaking state when nothing is being spoken. The
transform fix makes it cheap either way; whether the wave should be *shown* when idle is a separate
question worth a look.
