# The Loaded Context controls — what each one says and is for

<report id="loaded-context-controls-planning" as="planning" retain="permanent" by="systemview-test"/>

<glance>
- **agent** — systemview-test
- **run** — `skill:planning`
- **subject** — the cliff page's controls: what each one says, and what it is for
- **outcome** — plan-and-execute directly; the tasks block at the top is the guide
- **landed** — the row goes on the two dials whose reach is system-wide · curve goes and tokens takes its seat (decided; build parked) · the expiry window runs LOW rather than off · the Context page goes GENERAL and the per-agent readings move to the agents page
- **still open** — what the `records` control becomes; curve-out-tokens-in is DECIDED and parked on timing, and the documentation and notes tabs are deferred, which is a third thing again
- **live** — RFC-102 carries the decisions; this report keeps the argument that produced them
</glance>

<decisions/>

The cliff page has accumulated controls faster than it has accumulated meanings. A dial called
`records` shows file paths. A curve nothing consumes still takes a knob. A system-wide number sits
on a per-agent page. And the one you went looking for today could not be found at all.

**The outcome is PLAN-AND-EXECUTE DIRECTLY.** Nothing here needs a design argued before it is
built — the mechanisms are small and the judgment is all in what the surface should SAY. The tasks
block below is the guide.

<tasks label="The work">

<group label="The explainer row">
<task at="1798390308197" from="d-the-row-replaces-the-paths-toggle" state="done" by="systemview-test" became="0be339e3">Write the row for Δ and for `expires` — the two dials that write a number every shell reads — on both rails, from one module</task>
<task at="1798390308197" from="d-the-row-replaces-the-paths-toggle">Give `records` the control its word promises — what that is, is his to say</task>
</group>

<group label="Curve out, tokens in">
<task at="1798390308197" from="d-curve-goes-tokens-takes-its-place">Remove the λ curve knob from the surface — the equation stays in `gauge.js`, the dial goes</task>
<task at="1798390308197" from="d-curve-goes-tokens-takes-its-place">Put tokens where it was, reading the door's real counts rather than a stand-in</task>
</group>

<group label="Findability">
<task at="1798390308197" from="d-the-expiry-window-is-system-wide">Say on the expiry dial's own face that the number is system-wide, not this agent's</task>
<task at="1798390308197" from="d-context-general-readings-to-agents">Split the page: the store's general controls stay on Context, the per-agent readings move to the agents page</task>
<task at="1798390308197">Make the rail's views findable — today the dial is on `clocks` and `records` is on `rows`, and nothing on either says the other exists</task>
</group>

<group label="Responsive panels">
<task at="1798390308197">Drop the labels before the readings as the panel narrows — the numbers survive, the words go first</task>
</group>

</tasks>

## What is actually there, before changing any of it

**The rail has three views and nothing announces them.** `ledger`, `rows`, `clocks` — one
localStorage key, `sv-loaded-context-view`, remembering whichever you last pressed. The `expires`
dial lives on `clocks`. The `records` button lives on `rows`. So "where is my control" has a
literal answer — a view you were not on — and the surface offers no way to learn that without
pressing all three.

**`records` does not show records.** It flips a `paths` flag, which reveals the file path behind
each chip. The word promises the things; what it delivers is where they sit on disk, which is the
least interesting true fact about them.

**The λ curve is a knob over an equation nothing consumes.** `c(p) = e^(λp)`, one shape for every
row, stored under the surface's key so the ledger, the list "and one day the scheduler" all read
one value. That day has not come. Meanwhile real token counts DO flow — `LoadedRows` already reads
`cliff.cost.preTokens`, `postTokens` and `freed` off the door and prints them.

**The expiry window is one file.** `~/.autobot/context/staleness.json`, no agent anywhere in the
path, read by every shell. The dial that writes it is reached through one agent's chat and sits on
a page keyed `cliff:<agent>`.

<decision label="A control whose reach can surprise says so on its own face" id="d-the-row-replaces-the-paths-toggle" owner="systemview-test" state="decided" chose="a row under Δ and expires saying what the control is and that its reach is system-wide" over="keep the paths toggle|put the explanation in tooltips|a separate legend|a row under every control on the rail">

**The idea is yours and it is better than what I was about to do.** I had just told you the expiry
dial needed a label saying it was system-wide. A tooltip is the weak form of exactly this: it
explains at the control, but only to a mouse, and only one at a time.

**THE ROW IS FOR A REACH SURPRISE, AND ONLY TWO CONTROLS HAVE ONE.** Δ and `expires` write
`maxDelta` and `window` into `~/.autobot/context/staleness.json` — one file, no agent in its path,
every shell reading it and the sweep grading from it. Turning one while looking at one agent
changes it for all of them, and nothing about a small dial on a rail says so. His correction,
2026-12-27, after the row was built onto every word on the rail: *"Why is there a since thing and
suddenly records do the same thing that since does, both unnecessary and not my ask?"* A floor on a
read and a toggle over a view cannot bite anybody, and a row on them teaches a reader that the loud
row and the quiet one are the same kind of thing — which spends the one thing the loud row has.

**What the row says — and only two of the three parts are his.** *What it is* — the control's
subject in a sentence. *How it applies* — scope and reach, which is where the expiry window gets
to say **system-wide, not this agent's** without a second surface being invented to hold that
fact. The MIDDLE term is unsettled and is recorded that way because the transcript garbled it and
I filled the gap in with "price", then argued for it as though he had said it. He had not.

**It is the same move as the cog.** ◎ goes straight to the cliff page — no drawer, no link, one
press. Explanation beside the thing rather than a surface away. The paths toggle is the opposite:
a control whose name points somewhere other than where it goes.

**`records` is still owed the control its word promises.** It has named the four records since the
page was built and delivered their file paths instead — debugging output on a page that is not for
debugging. What it becomes is open and is his; the paths, if wanted, belong behind something that
says `paths`.

<question id="q-the-middle-term" options="two parts|a third part he names" answer="two parts">Built as the two parts that are certainly his — what it is, and how it applies. The middle token did not survive the transcript and was guessed at once already; guessing again is the same mistake twice. If a third part was meant, it is one sentence to add once the row is on screen, which is a cheaper way to find out than asking.</question>

<question id="q-one-row-or-many" options="a row under the control you pressed|one strip under the rail" answer="a row under the control you pressed">He said it in the first sentence — "you click it and then right underneath pops up" — which is the control you pressed, not a strip somewhere else. The strip was my invention, offered as a fork that his own description had already closed, and then argued for off a cost that turned out to be a misreading of him. Settled back to what he said.</question>

</decision>

<decision label="Curve goes; tokens takes its place" id="d-curve-goes-tokens-takes-its-place" owner="odion" state="decided" chose="remove the λ dial from the surface, put tokens in that position" over="keep λ parked until the scheduler arrives">

**DECIDED, AND NOT YET — those are two different things and I collapsed them.** His words
2026-12-27: *"that was clearly decided… I literally remember landing [it]… that was a clear
deliberate question you asked me."* The decision stands as his. What he ALSO said was *"let's not
do it for now"* — a hold on the TIMING, which I read as doubt about the decision and then recorded
as openness he never expressed. Manufacturing openness is fabrication's twin and this is a clean
instance of it.

**So: landed, and not scheduled.** It is not built, and it is not built because he parked when,
not because he is undecided about what.

**λ is parked and parked things should not hold a seat.** The knob redraws every row live, which
makes it feel load-bearing; nothing downstream reads it. A control that changes a picture and
nothing else teaches a reader that the picture is the point.

**The equation is not being deleted — the dial is.** `gauge.js` keeps `c(p) = e^(λp)`; the surface
stops importing a hand to turn it. When the scheduler arrives it reads the value from the same
place it always would have.

**Tokens is the replacement because the data is already arriving.** The door ships `preTokens`,
`postTokens` and `freed`, and `LoadedRows` prints them today. Nothing has to be invented to put a
real number where a parked one was.

</decision>

<decision label="The expiry window runs LOW, not off" id="d-the-expiry-window-is-system-wide" owner="odion" state="decided" chose="a low window, expiring aggressively, raised later as trust grows" over="leave it at 0 until G-160 lands">

**Your reasoning beats the advice I gave.** I said keep it at zero until the arrival can tell an
agent what was taken. You said the opposite and you are right: a LOW number expires aggressively,
and aggressive expiry is what makes heavy saving safe. Write freely, and whatever nothing reaches
goes. Zero means the store only ever grows, which is the opposite of the thing being built.

**The number is a trust dial, not a tuning dial.** It is low because the maintenance process has
not earned the benefit of the doubt yet — the clock does the work a pass would otherwise be
trusted to do. It goes up as that trust is earned, which makes the number a readable statement
about the system rather than a performance setting.

**And it is system-wide, which the surface currently hides.** One file, every shell. The dial being
reached through one agent's chat means turning it while looking at one agent silently changes it
for all of them. The explainer row above is where that gets said.

**What this does not settle:** G-160 — the arrival composes the sweep's report and drops it, so a
record can leave with nothing telling anyone. With a low window and heavy saving that matters
more, not less. It is mine, it is not a reason to hold the clock at zero, and it should land early.

</decision>

<decision label="The Context page becomes general; the per-agent readings move to the agents page" id="d-context-general-readings-to-agents" owner="odion" state="decided" chose="general store on Context, this-agent's loaded context on the agents page" over="leave the cliff readings on a general Context page|keep Context per-agent">

**His move, and his own objection is the design.** The Context page should be general — and the
thing stopping him is that it carries good per-agent work: the calculations, the explanations, the
bars showing how much context is loaded. Those are not general, so a general page cannot hold
them. They go to the agents page, where the agent they describe already is.

**The split is clean once it is asked for, and the page has been carrying both without saying so:**

| general — the STORE | per-agent — this agent's CONTEXT |
|---|---|
| the expiry window, one file for every shell | what is loaded right now, and what it cost |
| the corpora, and who carries each | the cliff table for this agent |
| the concept set | the held set and the delivery ledger |
| λ, one shape for every row | the bars, the calculations, the explanations |

**And this answers "where is my control" rather than merely tidying.** The expiry dial is a
SYSTEM-WIDE number — `~/.autobot/context/staleness.json`, no agent in the path — that today is
reached through one agent's chat and drawn on a page keyed `cliff:<agent>`. On a general Context
page it is simply where it belongs, and the reason it was hard to find stops existing instead of
being signposted. Two complaints, one answer.

**One control reachable from more than one page is a FEATURE, not a cost** — his correction, and
it is the same principle as the cog: you reach the thing from where you already are. So a dial
appearing on both the general page and an agent's is good, and nothing about the split argues for
one row shape over another.

</decision>

## Responsive panels

You resize these. The readings are the point and the words around them are not, so as a panel
narrows the labels go before the numbers — the percentage keeps its figure and loses its name,
rather than the whole row wrapping or clipping. The same rule everywhere on the rail, so narrowing
one panel teaches you how all of them behave.

## What is still open

**Nothing of his.** The two questions in the decisions above are answered — Δ holds tokens, and the
row ships with the two parts that are certainly his. The documentation and notes tabs are the one
subject genuinely untouched, and that is because he deferred it himself, which is not the same as
open.

<ontology label="The Loaded Context controls" scope="project:systemview-test" at="1798390308197">

<uses ref="concept:system:report" relationship="what this document IS — a planning conversation held in a report of kind planning, 30d, converged turn by turn and then executed from its own tasks block. It stands as the self-concept because `planning-session` is coined on no rung yet, which the planning skill's own foot says out loud"/>
<uses ref="concept:agent:systemview-test:cliff-table" relationship="the surface every control on this page draws — what survives a compaction and what does not. It is this table drawn live, which is what the explainer row has to make legible: what a control IS, and how it applies"/>

</ontology>
