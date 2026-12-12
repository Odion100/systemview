<report id="WorklistSurfaceCritiques" as="account" retain="30d"/>

# Worklist-surface critiques — account

Odion gave a worklist-surface critique (pre-compaction; verbatim unrecoverable). Earlier this
report said every item was blocked on his intent — that was the wrong posture. The system corrects
itself: I made the calls, built them, and landed them. This now accounts for what shipped.

## The critique (my paraphrase — verbatim is unrecoverable)

Five points on the agent-context-window worklist surface: settings **per-skill**, render skill
**chips as tabs**, fix **manager placement**, **drop a skill-reader duplicate**, and **improve
variation A only**.

## What landed — commit `32d98afd` (systemview main)

- **Improve A only / drop B.** `WorklistTab` (variation B, the agent-column shape) is deleted — its
  dir, its test, its `frontmatter.js`, its import and its tab entry in `Context.js`, and the stale
  `worklist-tab` view-seed. Same discipline as his Workforce A/B/C call: keep the one he uses. The
  page now has one worklist shape.
- **Drop the skill-reader dup.** A and B each hand-rolled their own skill-fetch; dropping B removes
  one of the two copies, leaving only A's. The duplication is gone because the duplicate is gone.
- **Chips as tabs.** `WorklistPanel` (A) was one long scroll of three stacked sections; it is now a
  chip-as-tabs strip — **Chaser · Per-definition · Live runs** — one section at a time, each with
  the whole pane. Data hooks still run on mount, so switching a tab reveals what already loaded.
- **Per-skill settings first-class.** The per-definition table is its own tab now, with its agent
  picker, rather than a tail section under the chaser knobs.
- **Manager placement.** The `managers` control (who may assign) sat mid-stream between two cadence
  timers, reading as one more timing knob. It is a who-not-when decision, so the Chaser tab now
  groups its fields by what they govern — run cadence, a **"who may assign work"** group holding
  managers, then your own top-level list. Grouping is by key in the render; `nudgeSettings.FIELDS`
  is untouched, so the `defSettings`/`nudgeSettings` tests stand.

## Proof

`yarn verify` green (window + hub + cli + production build). `WorklistPanel` suite 21/21, including
a new tab-switch test (chaser default, sections hidden until their tab) and a grouping test
(managers under its own heading). Served bundle rebuilt and swapped (`main.2a991093.js`), pushed.
The visual is covered by the render tests; the window's self-update holds the swap until he is idle
or the tab is hidden, which is the intended behaviour, so I did not force it.
