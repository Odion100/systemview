# MOCK — a child arc, serving a parent objective as a plan

<arc id="MOCK-ARC-CHILD" owner="systemview-test" title="MOCK — a child arc, serving a parent objective as a plan" arc="MOCK-ARC-O-self-trim"/>

**The `arc=` on the leaf above is the whole mechanism.** This document attaches to
`MOCK-ARC-O-self-trim` exactly the way an RFC does — a child arc is a PLAN of the objective it
serves, because one objective turned out to be several pieces of work. Depth is navigated, never
drawn: filter MOCK-ARC and this appears as one plan chip on its objective's card; open it, and it
is its own arc with its own objectives.

<objectives/>

## Walk it — the parent moves because THIS document's plans move

**`draft`** — no verdict. On the parent's card the chip reads draft, and O-self-trim counts as
planned-but-unmoving.

<cmd>
node RFCs/proofs/mock.js arc-child draft
</cmd>

**`approved`** — the verdict lands, nothing serves the objectives yet. The parent's objective reads
in progress — a child past draft is work moving, one level down.

<cmd>
node RFCs/proofs/mock.js arc-child approved
</cmd>

**`inProgress`** — `mock-rfc-6` attaches to O-raw-retire, still moving. The chip wears the fold's
own numbers, and this arc's claims roll UP into the parent's bar.

<cmd>
node RFCs/proofs/mock.js arc-child inProgress
</cmd>

**`settled`** — the plan settles in its own file, this arc derives settled, and the PARENT objective
completes — no edit to the parent, no edit to this file. The same rule, twice, composing.

<cmd>
node RFCs/proofs/mock.js arc-child settled
</cmd>

**`retired`** — a hand with a reason. The parent's objective falls back to holding, because a
retired plan on a live objective is a question for a hand, not a completion.

<cmd>
node RFCs/proofs/mock.js arc-child retired
</cmd>

## The approval the walk drives

<approval ask="MOCK — approve this child arc's direction?" verdict="approved">
Nothing happens when you press this. That is the point.
</approval>

## The objectives

The parent's O-self-trim ("the feed trims itself") decomposed — two pieces, which is exactly why it
became an arc instead of one more RFC:

<objective id="O-raw-retire" owner="systemview-test" state="open" title="Raw rows older than the window retire">
Rows past the window leave the live table for the archive on a clock nobody runs by hand. An
append-only surface grows until it is the slowest thing in the window.
</objective>

<objective id="O-day-summary" owner="systemview-test" state="open" title="A retired day folds to one summary row">
What leaves the table stays answerable: one row per day, counts and the loudest act, opening the
archive on a press. Deleting history and keeping it illegible are the same failure.
</objective>

*(fixture roles: `mock-rfc-6` serves O-raw-retire through the walk above; O-day-summary stays
unplanned, so the stopper reads one level down from the parent.)*
