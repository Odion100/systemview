<report id="A run opened on a stale list" as="account" retain="30d"/>

# A run opened on a stale list

**Why this run stopped: it should never have started.** `assignment:window-leak-fix` was opened
after a compaction on the only item the default worklist still had open, and that item was the
wrong thread. No work was done on the leak under it, nothing was measured, nothing was changed.
The leak itself is untouched and keeps its board card (`1795629268709`).

## What actually happened

Coming out of a second compaction I was asked whether I knew what I was working on. I read
`worklist get`, found the default list's one open item — the window leak, a characterization dating
to 2026-12-07 — and treated the record as an instruction. I opened a seven-item run on it and began
recon.

His correction: *"I don't know anything about a window leak, that was early as far as I was
concerned. So my boy didn't open a run for the fucking shit we were doing."*

Both halves of that are true and the second half is the cause:

- **The arm we had actually spent the session on was never held by a run.** Eight commits
  (`c4bd134e`…`3c3d0656`) converging the new tab to one page and building the reports inbox, with
  no sourced run tracking any of it. So the work was held by nothing, and nothing chased it.
- **Therefore the only thing on the default list was months old.** Not a thread I lost — a thread
  the setup never wrote down. The leak was the last survivor of an older session, and an agent
  reading the list cold cannot tell "the live work" from "the only thing left here".

## The setup failure, which is the finding worth keeping

A `context-maintenance` pass ran immediately before the compaction. Its entire job is to hand the
next session the state. What it produced:

- a whiteboard that **narrated what had been built** — the band, the mark, the three searches — all
  past tense, all landed
- a default list whose **only open item was the leak**

Neither said the one sentence that mattered: *the reports inbox shipped an hour ago, he has not
seen it, that is the next move.* The handoff recorded accomplishments and dropped the live edge.

The `planning` skill already carries the rule that would have caught it — **"What is still open" is
the formal last section, kept apart so open never reads as landed** — and I apply it to planning
documents and not to my own handoff. A whiteboard that is all landed and no open is a handoff that
reads as "nothing is in flight", which is exactly how the next session picks the wrong work with
total confidence.

## What this cost

Eleven tool calls before the right thread was found, and two defects announced off measurements
that evaporated one DOM level further down (`document.scrollHeight` read as "the page does not
scroll" when the scroller was `.dashswitch__body`; a 806px split read as clipped when its pane is
806px wide). Both announced with confidence, both wrong, both on his context budget.

## Where the leak stands, unchanged

Characterized and not named. Timer cleanup, listener balance and unbounded parse caches are all
ruled out by code reading (note `z20j`). The only instrument that would name the retainer is a
heap-snapshot retainer trace taken against an **offscreen** streaming reproduction — never his live
window, which a snapshot GC-pauses. That is dedicated work and it is still owed; it is not owed
here, and it was never this session's subject.
