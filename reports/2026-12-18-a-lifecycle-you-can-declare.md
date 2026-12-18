<report id="A lifecycle you can declare" as="planning" retain="90d"/>

# A lifecycle you can declare

**Where this is going:** a generic `::lifecycle` block. You declare the life — its states, how they
connect, where it is — and a `display=` picks how it is drawn. What exists today (`Trail`, RFC-076)
is not that: it was built for the four kinds this system registers, and it draws one shape.

His distinction, 2026-12-17: *"What exists was created for a specific purpose. What I want is
something generic, agnostic, where you can define the lifecycle as other details about it… But what
if it's something that actually goes in a cycle? And I think that's maybe a matter of display."*

<image caption="Round one — five displays of one lifecycle. Round two — the three kinds of branch, lanes for one lifecycle firing another, and the same thing as a free graph.">~/.autobot/shots/lifecycle-displays-light.png | ~/.autobot/shots/lifecycle-branches-light.png</image>

## What the pictures settled

<decision label="The declaration is a graph; a display is a layout that may refuse it" id="d1" owner="systemview-test" state="decided" chose="graph declaration + refusing displays" over="one drawing that stretches to fit everything">
Drawing the five displays showed that each one demands something different of the data: a line needs
order and a current; a wheel needs to know which states are **on** the ring and which are **exits**,
plus a lap count; the laps view needs **history**; the ladder needs prose and a gate condition per
move. The union of those is a directed graph with annotations — so that is what gets declared.

**But a display is a LAYOUT, and layouts have limits.** Today's line, handed a cycle, draws lap 3
identically to lap 1 — the loop is simply absent. That bug is in the codebase now, and a generic
block where any display renders any graph reproduces it at scale.

So each display declares which shapes it can draw and **refuses the rest, naming what it cannot
say**. *"This is a cycle; the line cannot show that"* is the same instinct as the rest of the
system: a refusal is surfaced, never forced past.
</decision>

<decision label="A split that stays live makes `at` a SET, and most displays cannot survive it" id="d2" owner="systemview-test" state="decided" chose="at is a set" over="at is a single state">
"Branch" turned out to be three different things, and only the first exists today:

| | status |
|---|---|
| a fork that **ends** — a gap's `resolved ⑂ rejected` | exists, drawn, with a rule: the stroke dives off the *previous* node and nothing leaves the fork |
| a branch that **rejoins** — review → changes → review | does not exist. It is a cycle wearing a branch's clothes |
| a branch that **stays split** — an arc, every objective live at once | does not exist, and it breaks the others |

The third is load-bearing: once a thing is in two places at once, *where am I* stops being one
answer. The line, the wheel and the strip each light a single node, so each of them lies about it.
Only the laps view survives, because it can light several cells honestly. That is a constraint on
displays, discovered by drawing rather than by arguing.
</decision>

<decision label="A declared trigger and a derived trigger must not look alike" id="d3" owner="systemview-test" state="decided" chose="two visual weights, derived vs declared" over="one arrow for every connection">
One lifecycle firing another is something this system **already does and has never drawn**: an RFC
reaching `approved` is what starts claim-authoring; an arc's `approved` dispatches objectives, each
starting its own plan's life; a gap's `accepted` owes a design; a run closing is what releases the
compaction gate.

A **derived** trigger reads the other thing's real state — an instrument. A **declared** trigger is
somebody's intent — documentation, and it drifts. Both are legitimate. Drawing them identically is
how a diagram starts lying, which is the same spine as RFC-076: nothing but a hand moves it.
</decision>

<decision label="Composition is drawn as LANES, not as a node graph" id="d4" owner="systemview-test" state="decided" chose="lanes" over="free-layout node graph">
The third picture is everything above as one free graph, included so the judgment is his and not
mine. It can express anything and answers no question at a glance — where you are, how many times
round, and what fired what all require tracing lines with a finger. It also needs a layout algorithm
and reshuffles itself every render.

Lanes keep each lifecycle in its own row, wearing its own display, with triggers as arrows crossing
rows. *What fires what* is a different question from *where is this one thing*, and one drawing
answering both answers neither.
</decision>

## What is still open

- **Which displays ship first.** The wheel and the laps are the only two the existing line genuinely
  cannot do, so they are the argued pair — not yet his call.
- **Whether laps are stored or derived.** The laps view needs history, and nothing records a lap
  today. Derived from what, is unanswered.
- **Whether a trigger can be derived across documents at render time**, or whether the honest first
  version declares everything and says so.
- **The agents' round.** His plan: set up the declaration and the display seam, then let subagents
  write displays with little instruction — *"the creativity without being told much."* The seam is
  what makes a bad one cost one line to stop showing.
