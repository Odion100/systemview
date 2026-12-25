# The window leak is not in the markdown path, and the number everybody was quoting was wrong

<report id="The window leak is not in the markdown path 2026-12-25" as="account" retain="7d"/>

<glance>
- **agent** — systemview-test
- **run** — `assignment:window-leak-fix`, reopened after it died at 0 of 7 on its recon item
- **agenda** — the oldest thing standing: characterized three times, never named. Mine to pick off the default list
- **new features** — three instruments: `tools/measure-stream-leak.mjs`, `tools/trace-detached.mjs`, `tools/watch-leak.mjs`
- **fixes** — none in the product. Nothing was found to fix yet, and saying otherwise is the thing this report exists to stop
- **corrections** — two, both mine. The detached count in every prior characterization was computed from an ELEMENT count and overstated by ~2x. And `z20j` said the leak was measured "on the idle page", which reads as time being the variable; it is streaming
- **decisions** — the hunt stops at a named boundary rather than continuing into a fourth characterization. The one instrument left needs his window
- **live** — nothing in `src/`, so no rebuild and the bundle is untouched. The three tools are committed and pushed
- **checked** — his live window re-measured read-only over CDP twice (45s and 20s, zero growth both times); 3 offscreen modes x 40 rounds with a forced GC per sample; one heap snapshot decoded (416,240 nodes); `smoke:lost-blocks` green at 802 documents
</glance>

## Terms

- **detached node** — a DOM node no longer reachable from `document` but still held by a live JS reference, so the collector cannot take it.
- **`Performance.getMetrics().Nodes`** — Chrome's count of every node in the renderer, *including text and comment nodes*, and including nodes not in the document.
- **retainer** — the object whose reference is what keeps something alive. A *layer* ("React-level retention") is not one; only an object with an edge into the thing is.
- **forced GC** — `HeapProfiler.collectGarbage` before a sample. Without it a rising count means *not collected yet*, not *retained*.

## The answer

**The leak is not in `src/atoms/Markdown/`, which is where all three prior passes were pointed.** Reproduced offscreen in real headless Chrome, three motions, forty rounds each, every sample taken after a forced collection:

| motion | result |
|---|---|
| **GROW** — the streaming message gets longer | nodes/char **flat** (0.2397 → 0.2349). Growth is content |
| **CHURN** — messages appended, oldest dropped, subtrees unmount | back to baseline; **3** nodes detached |
| **RERENDER** — identical content redrawn, content held fixed | **+0 nodes, +0 listeners over 40 rounds** |

RERENDER is the decisive one, and it is why the other two can be trusted: with the content held fixed there is nothing for growth to be explained away by. The markdown render path retains nothing.

<commit sha="ea22ac1f"/>

## The correction, and it is the more useful half

**Every detached figure in this investigation's history was computed wrong, mine included, and in the direction that made it look worse.**

`Performance.getMetrics().Nodes` counts text and comment nodes. Subtracting `document.getElementsByTagName('*').length` — an **element** count — leaves every text node sitting in the answer and labels the lot detached. Counting every node in the document with a `TreeWalker` over `SHOW_ALL` is what makes the difference mean something:

| | wrong (minus elements) | right (minus every node) |
|---|---|---|
| his live window | 26,693 detached | **12,482** |
| the offscreen GROW run | 1,805 detached | **3** |

The first run of my own harness printed **"REPRODUCED: 98 nodes/round"** on that arithmetic, and it was reporting content growth as a leak. I nearly shipped it as a finding.

**And `z20j`'s framing was wrong in a way that would have wasted the whole build.** It recorded the 2026-12-07 measurement as taken "on the idle page", which reads as *time* being the variable. The page was idle; the **app was streaming** — eight cooking animations live. A harness built to load the bundle and wait would have measured a flat line and reported *cannot reproduce*. Corrected in place before the harness was written, which is the only reason the harness streams.

## Where the leak actually is, as far as this run can say

His window, re-measured read-only twice today — `Performance.getMetrics` is a read, no snapshot, no pause:

```
Nodes 43,611 · in document 31,129 · DETACHED 12,482 · elements 16,771 · listeners 8,141 · heap 119MB
growth over 45s: +0 nodes.   heap: 523MB (2026-12-07) → 119MB and falling
```

So: **12,482 genuinely detached nodes, static, not accumulating.** Four hypotheses for what they are, each checked and each refuted — this is the part that matters, because every one of them would have been a cheap wrong answer:

| hypothesis | checked | result |
|---|---|---|
| an iframe's document | `querySelectorAll('iframe')` | **0** |
| shadow roots | walked every element for `shadowRoot` | **0** |
| `<template>` content (its own inert owner document, which would explain `Documents: 2` exactly) | counted templates and their contents | **0** |
| `DOMParser` / `createHTMLDocument` in a dependency | grepped the **shipped bundle** | **0 occurrences** |

Nothing adopted from another document either. Those 12,482 nodes are genuinely unreachable subtrees held by a live JS reference, and **only a heap snapshot names what holds them.**

## What I could not do, and the boundary is deliberate

- **I did not name the retainer. That is the item this run exists for and it is not done.** Stopping here rather than producing a fifth layer-shaped answer is the decision; "React-level retention during streaming re-render" is a hypothesis three passes have now restated, and a fourth restatement is worth nothing.
- **A fresh headless instance is not a substitute for his window, and I proved that rather than assuming it.** My own instance of the real app, driven for six minutes against the live hub: **1,155 → 2,251 nodes, then flat for three straight samples**, with `msgs 0` — the chat mounts but never attaches to a session, so there is no transcript and no stream. It is a different page, and its flat line says nothing about the product.
- **`Documents: 2` is unexplained.** It reproduces in a fresh instance the moment the app mounts (1 → 2), and in that instance the second document holds ~93 nodes rather than 12,000. So it is real and it is not the 12,482.
- **Every number here is from his window on the DOCS tab.** None of it describes a streaming window, which is the state that leaks. The 2026-12-07 growth figures are the only streaming measurement that exists and I did not reproduce them.
- **No suite was run for the product**, because nothing in `src/` changed. `smoke:lost-blocks` green at 802 documents covers this document's own blocks and says nothing about the leak.

## ADDED THE SAME EVENING — a heap snapshot of the real app, and the baseline is clean

**Appended rather than folded in, because it is new evidence rather than a correction of what was believed above.**

The watcher ran its full six minutes against the live hub and then took a snapshot. Decoded: **375,662 heap nodes, 1,716,557 edges — and ZERO objects named `Detached …`.** The real application, mounted and settled, holds no reachable detached DOM at all.

That is worth having and it is narrower than it sounds. It says the baseline app is clean, so the 12,482 nodes in his window are produced by SESSION ACTIVITY and not by the app's own mount. It does not say anything about a streaming window, because this instance never had a session: `msgs 0` for all nine samples.

**AND THE WATCHER OVER-CLAIMED, which I caught by reading its table instead of its verdict.** It printed `GREW by 1096 nodes — taking a snapshot, because now it is a snapshot of something` and took a 35MB snapshot of a page whose last five samples were **identical to the node**. All 1,096 landed in the first 45 seconds: that is the app mounting, which happens once, and my threshold compared first-to-last so it could not tell a one-off step from accumulation. Fixed to judge the TAIL and to report the post-mount figure separately.

That makes **three** instruments of my own in one day that answered cleanly about the wrong thing — the detached subtraction, the backtick that silently terminates a template literal, and now a growth verdict that could not see a step. Each was caught by looking at the numbers underneath the answer rather than at the answer.

<commit sha="ea22ac1f"/>

## The one thing that is his, and it is cheap now

A heap snapshot of his live window GC-pauses it, which is why it was ruled out — **but that ruling was made when the heap was 523MB. It is 119MB now.** The pause is roughly a second or two, and it is the one instrument that ends this: the snapshot reader is already written and decodes 416,240 nodes in seconds. One press, at a moment that costs him nothing, and the retainer gets named instead of characterized a fifth time.

<ontology label="The window leak is not in the markdown path 2026-12-25" scope="project:systemview-test" at="1798243800000">

This document coins nothing — the concepts it leans on are defined on the ladder already, so the
references below sit inside no `<concept>` and are a reading aid rather than edges: a `<uses>` at
ontology level is resolved by line range and stored nowhere. What ties this report into the graph is
its registry row.

<uses ref="concept:system:report" relationship="the account this reopened run owed, and the record of a hunt that stopped at a named boundary instead of producing a fourth characterization"/>
<uses ref="concept:agent:systemview-test:the-window" relationship="the surface being measured, and the reason the decisive instrument is withheld — a heap snapshot pauses the window he is working in, so reading it is mine and pausing it is his"/>

</ontology>
