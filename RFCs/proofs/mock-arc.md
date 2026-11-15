# MOCK — an arc you can push around

::arc{id=MOCK-ARC owner=systemview-test title="MOCK — an arc you can push around"}

An arc to mess with — and the one kind whose forward states **you cannot press**, because they
derive UPWARD from the plans attached to its objectives. The walk below moves the arc by moving the
PLANS (`mock-rfc.md` serves O1, `mock-plan.md` serves O2), which is the whole lesson: the arc's own
file never claims a state; the plans' settling is what settles it.

::progress

## Walk it — the table's order, and the file that changes is never this one

**`draft`** — no verdict. An arc nobody approved is a proposal; it stops nothing being built, only
the record from claiming the direction was agreed.

:::cmd
node RFCs/proofs/mock.js arc draft
:::

**`approved`** — the verdict lands and O1 gains a plan, O2 has none. An objective with no plan is
incomplete, so the arc holds here however done O1 gets — this is the state an arc sits in for most
of its life.

:::cmd
node RFCs/proofs/mock.js arc approved
:::

**`inProgress`** — every objective now has a plan, and one plan is still moving. The station wears
the fold's own numbers: complete over total.

:::cmd
node RFCs/proofs/mock.js arc inProgress
:::

**`settled`** — the last plan settles *in its own document* and the arc completes with no edit to
this file. Derived upward, never pressed: the one state on this kind nothing can fake.

:::cmd
node RFCs/proofs/mock.js arc settled
:::

**`retired`** — a hand with a reason, reachable from anywhere. `cancelled` here, which is an ending:
the arc leaves the active lists.

:::cmd
node RFCs/proofs/mock.js arc retired
:::

## The approval the walk drives

An arc runs the approval flow like an RFC — and `approval+` / `approval-` below make the NUMBER of
blocks part of the walk, because the verdict is every block's answer and the weakest one wins.

:::approval{ask="MOCK — approve this arc's direction?" verdict=approved}
Nothing happens when you press this. That is the point.
:::

:::cmd
node RFCs/proofs/mock.js arc approval+
:::

:::cmd
node RFCs/proofs/mock.js arc approval-
:::

## The objectives

Written the way a real arc writes them — **what / requirements / for** — so the cards can be judged
on real reading, not placeholder text. The fixture roles stay the same underneath: `mock-rfc`
serves O1 and `mock-plan` serves O2 (unplanned until the walk's inProgress step), `mock-rfc-2` and
`mock-rfc-3` both serve O3, `mock-rfc-4` is mid-flight on O4, `mock-rfc-5` sits untouched on O5,
O6 is blocked by hand, and O7 stays unplanned.

:::objective{id=O1 owner=systemview-test state=open title="The feed shows every session's last act"}
**what** — one row per live session in the activity feed, carrying the session's most recent act
and when it happened.

**requirements** — open the feed with three sessions running: three rows, each naming its session,
its last act, and an age that moves without a refresh.

**for** — he runs several agents at once and asks each one "where are you?" by hand; the feed is
that question answered for all of them in one glance.
:::

:::objective{id=O2 owner=systemview-test state=done title="A quiet hour collapses to one row"}
**what** — consecutive feed entries from the same session with nothing between them fold into a
single row that says how long the quiet held.

**requirements** — a session idle for an hour shows one row reading "quiet since", not sixty
heartbeat lines; the fold opens on a press.

**for** — a feed that scrolls sixty quiet lines buries the one loud one — the whole surface exists
for the loud one.
:::

:::objective{id=O3 owner=systemview-test state=done title="The feed and the band read one source"}
**what** — the activity feed and the window's band derive from the same event stream, so the two
surfaces can never disagree about what a session just did.

**requirements** — kill a session and watch both surfaces say so in the same second; grep finds one
reader, not two.

**for** — two derivations of "what just happened" drift, and a band that says running over a feed
that says dead is worse than either alone.
:::

:::objective{id=O4 owner=systemview-test state=doing title="A row opens the session it describes"}
**what** — pressing a feed row lands in that session's transcript at the act the row names.

**requirements** — press a row, arrive at the line; press a row for a dead session, arrive at where
it died.

**for** — the feed is a table of contents, and a table of contents nobody can press is a list of
things you now have to go find.
:::

:::objective{id=O5 owner=systemview-test state=open title="The feed survives a hub restart"}
**what** — feed history rides the disk, not the hub's memory, so a restart changes nothing a reader
can see.

**requirements** — restart the hub mid-scroll: the rows stand, and the first new act appends where
it should.

**for** — the hub restarts often and on purpose; a surface that blanks on every restart teaches
people not to trust it.
:::

:::objective{id=O6 owner=systemview-test state=blocked blocked="MOCK — waiting on a decision only the walk can fake" title="A feed row can be pinned"}
**what** — a row he marks stays at the top of the feed until he unpins it, whatever scrolls
underneath.

**requirements** — pin a row, pour an hour of activity in, the pin has not moved.

**for** — the feed's job is surfacing what matters, and sometimes he already knows what matters —
the pin is him telling it.
:::

:::objective{id=O7 owner=systemview-test state=open title="The feed trims itself"}
**what** — feed history older than its window is folded into a daily summary line and the raw rows
retired.

**requirements** — a feed left running for a month holds days, not fifty thousand rows, and the
summaries say what each day held.

**for** — an append-only surface grows until it is the slowest thing in the window; retiring is a
feature, not a cleanup.
:::

## Run the specs — from the diagram, not the bar

**Click a node on the map above.** The menu offers *run specs*, and what it runs is the scope of the
node you pressed:

- the **arc** chip — this document plus every plan attached to any of its objectives
- an **objective** — only the plans pointed at that objective's address (press O3 for the two that
  share one)
- a **plan** chip — that document alone

The results land in the side panel's **Proofs** tab, and they land there whether or not the panel is
open when you press — so you can run from here, finish reading, and go look afterwards. The node
wears a dashed border while its run is in flight.

**And the same thing runs with no window at all** — the collector and the engine are the hub's, so
an agent asks `runProofs({ projectCode: "systemview-test", arc: "MOCK-ARC" })` and gets the same
rows this panel draws. That is the point of it living hub-side: the party who runs these most often
is the one who has no window.

### The arc's own spec

An arc document is collected like any other — it is not merely a container for its plans.

:::run{title="MOCK — the arc's own spec"}
- Math.add { "a": 4, "b": 4 }
  - results.sum = 8
:::

## When you are done

:::cmd
node RFCs/proofs/mock.js arc off
:::

:::cmd
node RFCs/proofs/mock.js arc on
:::
