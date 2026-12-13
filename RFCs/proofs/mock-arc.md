# MOCK — an arc you can push around

<arc id="MOCK-ARC" owner="systemview-test" title="MOCK — an arc you can push around"/>

An arc to mess with — and the one kind whose forward states **you cannot press**, because they
derive UPWARD from the plans attached to its objectives. The walk below moves the arc by moving the
PLANS (`mock-rfc.md` serves O-last-act, `mock-plan.md` serves O-quiet-fold), which is the whole lesson: the arc's own
file never claims a state; the plans' settling is what settles it.

<objectives/>

## Walk it — the table's order, and the file that changes is never this one

**`draft`** — no verdict. An arc nobody approved is a proposal; it stops nothing being built, only
the record from claiming the direction was agreed.

<cmd>
node RFCs/proofs/mock.js arc draft
</cmd>

**`approved`** — the verdict lands and O-last-act gains a plan, O-quiet-fold has none. An objective with no plan is
incomplete, so the arc holds here however done O-last-act gets — this is the state an arc sits in for most
of its life.

<cmd>
node RFCs/proofs/mock.js arc approved
</cmd>

**`inProgress`** — every objective now has a plan, and one plan is still moving. The station wears
the fold's own numbers: complete over total.

<cmd>
node RFCs/proofs/mock.js arc inProgress
</cmd>

**`settled`** — the last plan settles *in its own document* and the arc completes with no edit to
this file. Derived upward, never pressed: the one state on this kind nothing can fake.

<cmd>
node RFCs/proofs/mock.js arc settled
</cmd>

**`retired`** — a hand with a reason, reachable from anywhere. `cancelled` here, which is an ending:
the arc leaves the active lists.

<cmd>
node RFCs/proofs/mock.js arc retired
</cmd>

## The approval the walk drives

An arc runs the approval flow like an RFC — and `approval+` / `approval-` below make the NUMBER of
blocks part of the walk, because the verdict is every block's answer and the weakest one wins.

<approval ask="MOCK — approve this arc's direction?" verdict="approved">
Nothing happens when you press this. That is the point.
</approval>

<cmd>
node RFCs/proofs/mock.js arc approval+
</cmd>

<cmd>
node RFCs/proofs/mock.js arc approval-
</cmd>

## The objectives

Stated plainly — the objective, then a line of why — so the cards can be judged on real reading.
(The body is open prose; a real arc's blocks usually carry the fuller **what / requirements / for**
shape from the planning doctrine.) The fixture roles underneath: `mock-rfc` serves O-last-act and
`mock-plan` serves O-quiet-fold (unplanned until the walk's inProgress step), `mock-rfc-2` and `mock-rfc-3`
both serve O-one-source, `mock-rfc-4` is mid-flight on O-row-opens, `mock-rfc-5` sits untouched on O-restart-proof — where
`mock-gap` ALSO serves (a gap attached as a plan: resolved is its settled, and its own walk moves it) — O-pinned-row is blocked
by hand, and O-self-trim is served by a CHILD ARC — `mock-arc-child.md`, an arc attached as a plan,
with its own walk (`node RFCs/proofs/mock.js arc-child <state>`).

<objective id="O-last-act" owner="systemview-test" state="open" reviewed="2026-11-17" title="The feed shows every session's last act">
One row per live session, carrying its most recent act and an age that moves without a refresh —
"where are you?" answered for every agent in one glance.

**requirements**
- three sessions running → three rows, each naming its session and its last act
- the age moves without a refresh
- a dead session's row says so, where it died
</objective>

<objective id="O-quiet-fold" owner="systemview-test" state="done" reviewed="2026-11-17" title="A quiet hour collapses to one row">
Consecutive quiet entries from one session fold into a single "quiet since" row that opens on a
press. Sixty heartbeat lines bury the one loud line the feed exists for.
</objective>

<objective id="O-one-source" owner="systemview-test" state="done" title="The feed and the band read one source">
Both surfaces derive from the same event stream, so they can never disagree about what a session
just did. A band that says running over a feed that says dead is worse than either alone.
</objective>

<objective id="O-row-opens" owner="systemview-test" state="doing" title="A row opens the session it describes">
Pressing a feed row lands in that session's transcript at the act the row names — a table of
contents nobody can press is a list of things you now have to go find.
</objective>

<objective id="O-restart-proof" owner="systemview-test" state="open" title="The feed survives a hub restart">
History rides the disk, not the hub's memory: restart mid-scroll and the rows stand, the next act
appending where it should. A surface that blanks on every restart teaches people not to trust it.
</objective>

<objective id="O-pinned-row" owner="systemview-test" state="blocked" blocked="MOCK — waiting on a decision only the walk can fake" title="A feed row can be pinned">
A row he marks stays at the top until he unpins it, whatever scrolls underneath. The feed's job is
surfacing what matters, and sometimes he already knows what matters.
</objective>

<objective id="O-self-trim" owner="systemview-test" state="open" title="The feed trims itself">
History older than the window folds into a daily summary and the raw rows retire. An append-only
surface grows until it is the slowest thing in the window.
</objective>

## Run the specs — from the diagram, not the bar

**Click a node on the map above.** The menu offers *run specs*, and what it runs is the scope of the
node you pressed:

- the **arc** chip — this document plus every plan attached to any of its objectives
- an **objective** — only the plans pointed at that objective's address (press O-one-source for the two that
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

<run title="MOCK — the arc's own spec">
- Math.add { "a": 4, "b": 4 }
  - results.sum = 8
</run>

## When you are done

<cmd>
node RFCs/proofs/mock.js arc off
</cmd>

<cmd>
node RFCs/proofs/mock.js arc on
</cmd>
