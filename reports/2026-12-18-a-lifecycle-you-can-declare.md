<report id="A lifecycle you can declare" as="planning" retain="90d"/>

# A lifecycle you can declare

**Where this is going:** a generic `::lifecycle` block. You declare the life — its states, how they
connect, where it is — and a `display=` picks how it is drawn. What exists today (`Trail`, RFC-076)
is not that: it was built for the four kinds this system registers, and it draws one shape.

His distinction, 2026-12-17: *"What exists was created for a specific purpose. What I want is
something generic, agnostic, where you can define the lifecycle as other details about it… But what
if it's something that actually goes in a cycle? And I think that's maybe a matter of display."*

<image caption="Round one — five displays of one lifecycle. Round two — the three kinds of branch, lanes for one lifecycle firing another, and the same thing as a free graph.">~/.autobot/shots/lifecycle-displays-light.png | ~/.autobot/shots/lifecycle-branches-light.png</image>

## What now exists — `::::lifecycle`

<image caption="What the block draws now, in real Chrome: three declarations with NO display= each drawn by the display their shape can carry, and a fourth naming one that cannot — the refusal rather than a flattened loop.">~/.autobot/shots/lifecycle-derived-display.png</image>

```markdown
::::lifecycle[How an RFC lives]{display=wheel at=review}
::state[draft]{note="argued until settled"}
::state[review]{gate="he presses approve"}
::state[approved]
::edge{from=review to=draft kind=return label="changes asked"}
::lap[first time round]{done="draft|review" at=approved}
::::
```

The parts are CHILDREN, each on its own line — which is how this vocabulary already says "a thing
with parts" (`::::tasks`/`::task`, `::::decision`), and it is also what makes one state addressable
by a write or a press without rewriting the whole declaration. The drawing is not the block's: the
parsed declaration is handed to `<sv-lifecycle>` through the same mount primitive `::component`
uses, so there is one set of displays, one stylesheet and one refusal rule rather than two.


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

<decision label="The declaration is a container with children, not a value in an attribute" id="d5" owner="systemview-test" state="decided" chose="::::lifecycle with ::state/::edge/::lap children" over="a JSON declaration riding in one attribute">
The first reachable version put the whole declaration in `lifecycle='{…}'`, and a markdown attribute
bag cannot hold bare JSON — braces end the bag early and the directive falls through as plain text
with no error chip. Single-quoting it parses, so the quoting had an answer.

**The quoting was never the defect.** A whole declaration riding in one attribute is not how this
vocabulary says "a thing with parts", and the cost is not aesthetic: a part inside an attribute has
no line of its own, so nothing can write to one state, press one state, or point at one. Every other
compound block here is a container with children for exactly that reason.

Both doors stay. `::component[sv-lifecycle]{lifecycle='{…}'}` still places it — the catalogue needs
a way to pass a declaration as a value — and it is the same renderer underneath.
</decision>

<decision label="No display declared is not a missing display — it is derived, like the shape" id="d6" owner="systemview-test" state="decided" chose="derive the default drawing from the derived shape" over="defaulting to the line, or requiring display=">
The shape is already derived rather than declared (d1), so the drawing that can honestly carry it is
derivable too: linear → line, cyclic → wheel, split → laps. Proven in real Chrome
(`tools/proof-lifecycle-derived-display.mjs`).

This also quietly answers *which displays ship first*, which was open above and was never really a
choice: all four ship, and the declaration picks. Naming `display=` is how you get a REFUSAL — it is
the author overruling the derivation, and the refusal is the display saying it cannot.
</decision>

<decision label="Laps are declared, and the honest version says so" id="d7" owner="systemview-test" state="decided" chose="::lap children" over="deriving history from somewhere">
The laps view needs history and nothing records a lap today — *derived from what* had no answer, and
inventing a store for it is a bigger commitment than the display is worth yet. So `::lap[label]{done=
at= skipped=}` is a child like any other, and the history is somebody's statement rather than an
instrument's reading. If a real source for laps turns up, it feeds the same field.
</decision>

<decision label="There is no `::trigger` child, because nothing draws one" id="d8" owner="systemview-test" state="decided" chose="leave triggers out of the grammar until a display draws them" over="accepting the child now and rendering nothing">
One lifecycle firing another is real and already happens (d3). Nothing DRAWS it. A grammar term with
no drawing behind it is a promise the picture cannot cash — an author writes `::trigger`, the parse
accepts it, and the block renders as though it were never written. The lanes drawing (d4) is what
earns the child; the child arrives with it.
</decision>

<decision label="A fourth standing — `aside`, the road not taken" id="d9" owner="systemview-test" state="decided" chose="read standing off the edges, with aside as a fourth word" over="three words and declaration-index arithmetic">
The agents' round found this, in code that predates all of it. `standingOf` was index arithmetic —
anything declared before the current state read `done` — and on a FORK that is **a tick on the road
not taken**: a gap sitting at `accepted`, with `rejected` declared before it, drew rejected as
walked. Every display colours from that function, so every drawing told it.

With forward edges present the standing is now read off the graph, and `aside` is the word that
failure needed: a state no longer reachable because the fork went the other way. Neither behind you
nor coming. A declaration with no edges at all still falls back to declaration order, because then
the order is the only ordering there is.

**And fixing it broke something else, which is the part worth keeping.** Five layouts tested
"walked" as `standing !== "ahead"` — exhaustive with three words, a lie with four, lighting the
untaken fork's edge as though the walk went that way. The agent whose display it broke reported it
rather than patching around it. `walked()` is one predicate now, beside the standing it reads.
</decision>

## The agents' round — what three of them did with a thin brief

<image caption="Every display against every shape. A cell either draws or refuses and names what it cannot say; the proof fails on a blank, because a blank is what the refusal replaces.">~/.autobot/shots/lifecycle-gallery.png</image>

Three agents, told to read the declaration and the four existing displays and nothing else, given no
instruction about what to draw:

| | draws | what it is for that the others are not |
|---|---|---|
| **braid** | linear, split | chips over a wire layer — a fork physically forks and the strands run side by side |
| **fan** | linear, split | columns from longest-path depth, each edge carrying its own condition |
| **trellis** | linear, cyclic, split | rank and lane read off the edges, a dashed FRONT threading every current state, returns into a gutter underneath |

Two of the three refused `cyclic` on their own reasoning — one place per state cannot say *again* —
and that refusal is worth more than a fifth drawing would have been. The seam held: adding a display
is one file and one entry, and nothing any of them wrote touched the parser or each other.

## What is still open

- **Whether a trigger can be derived across documents at render time**, or whether the honest first
  version declares everything and says so. d8 leaves the child out until a display draws one, which
  defers this rather than answering it.
- **Composition — the lanes drawing (d4).** Nothing renders one lifecycle firing another yet, and it
  is the piece that turns four displays of one life into a picture of a system.
- **The wheel's ring is honest and not yet beautiful** — with few states it is a large circle holding
  small dots, and "the way out" floats beside it unattached. Braid's linear form still overlaps an
  edge label against the next chip, and trellis's cyclic form crowds its return label into the
  states above it. All taste, and taste is his.
- **The wheel's ring is honest and not yet beautiful** — with few states it is a large circle holding
  small dots, and "the way out" floats beside it unattached. That is taste, and taste is his.
