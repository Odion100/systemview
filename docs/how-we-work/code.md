# Code — how we organize our code

Every other chapter here is about documents. This one is about the code those documents describe,
and it holds the one rule that decides where a piece of code lives: **a piece of code is written
where it is first needed, and graduates outward as consumers appear** — so depth records demand
rather than a design drawn up front.

It has two halves and they are one rule. The server half states it as **depth**: a file sits at the
narrowest level that works and moves up when a second consumer shows up. The client half states it
as **composition**: a component is written inside the screen that needs it and is pulled out when a
second screen wants it. Atom, molecule and organism name where a component has got to; a `common/`
names where a module's function has got to. Same ladder, two vocabularies.

**What crosses a wire is a different subject and has its own chapter** — read
`how-we-work/systemlynx.md`. A service is not a tier on this ladder; it is the answer to a different
question, and asking the two at once is how a plain in-process function ends up wrapped in a
namespace it never needed.

## Depth declares coupling, and a file GRADUATES up to it

**The goal of a folder structure is to make coupling checkable** — not merely visible. Where a file
sits says how many things are permitted to depend on it, and the levels are a hierarchy:

| the file sits | it declares |
|---|---|
| repo-root `common/` | every service may couple to this |
| `<Service>/common/` | that service's modules, and nobody outside the service |
| beside one module — its own `methods.js`, `middleware.js`, `utils.js` | that module alone |

**A file is written at the narrowest level that works, and GRADUATES when a second consumer
appears.** That is why some modules carry their own methods and middleware while others are an
`index.js` alone: at the time of writing, those methods were genuinely unique to that module. When
something elsewhere needs one, it moves up a level.

**The file it lands in says what it is.** A method graduates into that level's `methods.js` — and
when one of those grows past comfort it becomes a `methods/` folder with a file per method and an
index. A shared utility lands in `utils/`, a shared value in `constants/`. So a method that moved up
is never mistaken for a utility: they live in differently-named files, and the name is the answer.

**So depth is a record of demand, not a design.** This cannot be laid out top-down, because at write
time nobody knows what will be needed twice. The tree accumulates the answer, one promotion at a
time.

**And coupling has a legal direction — up, never sideways.** A module does not require a sibling
module. Measured across four services in the codebase where this is practised most fully: **zero
sideways requires**, 40 reaches up into a service's own `common/`, 62 into the repo root's. When a
sibling's function is wanted, the answer is never an import across; it is to graduate the shared
part up, or to recognise it belonged to one module and inline it there.

**The ladder carries VALUES, not only logic.** Shared *logic* graduates as `utils`; shared *values* —
colours, sizes, the config a design reads off — graduate as `constants`, by the same rule: written at
the narrowest level that works, moved up when a second consumer appears. The app's `src/constants`
(`COLORS`, `SIZES`) and the web's `tokens.css` are the same move — one source for a value two places
must agree on, never typed twice, so a change reaches both. And the same defect applies: a constant
born in a top-level `constants` with exactly one reader is the born-shared defect wearing a value
instead of a function.

## The two coupling defects, and what the tree cannot tell you

**The second is the one nobody looks for:**

- **A sideways require.** It is in the path, so it is mechanical to find and the fix is one of the
  two moves above — never "add an import".
- **A file that was BORN shared.** Placed in a `common/` because it felt general, so it skipped
  graduation and its depth is a claim no second consumer ever paid for. **The tell is a shared file
  with exactly one consumer.** Nothing breaks, which is why it survives for years — and every reader
  after it takes the depth as settled fact and couples to it accordingly.

**What the tree cannot tell you.** It declares what MAY couple, never what does: a clean tree and a
tree with a sideways reach are indistinguishable until something greps the requires. So a folder
structure is a claim in exactly the sense that word carries here — it reads as proven, and it is
proven only when something presses it.

## Atoms, molecules, organisms — the names for what a component is made of

| | |
|---|---|
| **atom** | one thing, composed of nothing — a label, a face, a chip, a button |
| **molecule** | atoms composed into a unit that means something |
| **organism** | a working section, composed of atoms and molecules in any mix |

An organism can be built from atoms directly, and is often the most reused thing in a product.

**These three are the same in every codebase here** — BUWeb, BUApp and SystemView each keep
`atoms/`, `molecules/` and `organisms/`, and that is the basis. **What they compose INTO is
platform-shaped and is not a fourth tier.** The web has **pages**; the mobile app has **screens and
modals**. A page, a screen and a modal are all destinations — compositions of organisms, named for
where you arrive rather than for what they are made of, which is why none of them carries an atomic
name.

**These are the same rule the backend half states as depth, with names for the result.** A file
graduates out of a module into a service's `common/` and up to the repo root as consumers appear, so
depth records demand. A component moves the same way — written inside the screen that needs it,
pulled out when a second screen wants it, pulled out again when it turns out to be a piece rather
than a section. **Atom, molecule and organism name where a component has got to.** The ladder is the
record, not the design.

**Build at the tier you know the thing to be.** A large composed section nothing else will consume is
an organism on the day it is written, and belongs there. What the tier states is composition, so it
costs nothing and claims nothing.

**What claims something is REACH.** A component in the shared layer says a second consumer exists;
with one consumer it is the front end's form of *a file that was born shared*, and it survives for
the same reason — nothing breaks, and every reader after it takes the placement as settled.

**Movement runs both ways.** A component built high and unwieldy is refactored into atoms on the
inside and stays an organism — the same thing from outside, neater within. Decomposition downward is
the common direction; graduation upward is what reach costs.

## A component's TIER says nothing about its CSS NAMESPACE — two correct atoms can collide

**The ladder above is about REACH. A class name is a GLOBAL**, and nothing in deciding that an atom
is an atom asks whether its selector is already taken — so two correctly placed components can
collide, and the cascade decides which one wins.

Measured in BUWeb, 2027-01-01. `atoms/StateTag` had owned `.st` for months — a whole
`st--live`/`st--final` family with `display: inline-flex` and `white-space: nowrap`. `atoms/SeriesTitle`
shipped the same morning and took the same two letters for a bare link, declaring only `color:
inherit`. Every series and season title on the site was then wearing StateTag's nowrap pill, could not
shrink as a flex item, and pushed the document 72px sideways at a 390px viewport. **Nothing errored,
the build was green, and reading either stylesheet would not have found it** — each is correct alone
and the collision exists only in the cascade.

**It is the fourth instance of one family and the checker gap was already written down.** BUWeb's
RFC-103 records three of the neighbouring shape — a shared component with no geometry of its own that
looks right only because another page's sheet is in the bundle (`Conversation`, `organisms/Record`,
`SiteFooter`) — and says in its own words that *no arm of `check:composition` looks for it: six arms,
none about where a class is declared.* The three recorded cases are one component BORROWING another's
rules; this one is two components DECLARING the same selector. Same root.

**Two greps, and they are inverses of each other:**

- Before HOISTING a rule onto a shared class, grep for who **emits** it. A hoist only reaches markup
  that renders through the component, and page-local markup wearing the same class is silently
  unstyled.
- Before MINTING a selector, grep for who **declares** it — `grep -rn "^\.<name> {" src --include="*.css"`.
  A short prefix in a repo that already has eight of them is a collision waiting for its second author.

**AND THE REMEDY, WHICH IS THE HALF THE GREP LEAVES YOU HOLDING: an atom whose initials are already
taken writes its name out.** The convention that produced the collision is initials — `ProfileTitle`
is `.pt` — and it is a good convention right up to the point where two components in one library
share two letters, which nothing in the convention notices. So the tiebreak is not a cleverer
abbreviation: `SeriesTitle` became `.series-title`, and `atoms/LiveDot`'s `.livedot` is the
precedent rather than the exception. A written-out class also reads in dev tools and makes the
checker assertion self-documenting — `a.series-title` says what it is looking for where `a.st` did
not. Resolved in BUWeb 2027-01-01 (`397678d`): `/tournament` at 390px went from `document +72px, 1
element past the edge` to `+0px, 0` in the same probe, and the title went from `display: flex /
uppercase / nowrap / 700` back to the page's own `display: block / text-transform: none /
white-space: normal`, with StateTag's own badges measuring unchanged.

**The proof that a rename is LIVE and not merely spelled differently is a counting arm.** Five
assertions in `check-series-doors` named `a.st`; rewriting them to `a.series-title` could just as
easily have produced five selectors that match nothing, and a suite whose arms go BLOCKED for "no
population" would have read almost the same. What settles it is an arm that counts a ratio against a
population it found another way — *"all 10 series names on the group page are doors"* counts
`querySelector("a.series-title")` against 10 names located by the page's own markup, so a dead
selector reads `0 of 10` and goes red rather than quiet.

**What found the collision was an instrument, not a reader** — a resize sweep that reported the
document's own overflow separately from its elements' and named the selector in one line. That is the
general shape: a cascade defect is invisible to reading both halves, because both halves are right.

## Adding a STATE obliges you to render it everywhere the old states were handled

**"I added a fourth status and all the tests pass" is the shape to distrust** — a state word nobody
renders is worse than the bug it was added to fix, and the checks that would catch it are not the
ones you wrote for the state.

**Measured 2026-12-30 in BUWeb** (`src/api/session.jsx`, gap G-188). The session had three words:
`loading`, `in`, `out`. A fourth was needed for *the server accepted the cookie and could not
return the user row*. Both obvious ways to express it were tried and both were worse than the
defect:

| what you reach for | what it actually does |
|---|---|
| reuse an existing branch — here the catch's `{ ...prev, error }` | `status` stays `"loading"`, so every consumer waiting on it **waits forever**. A page that never settles is worse than a wrong answer: nothing on it tells the reader to stop waiting |
| give it a new word and stop there | every consumer falls through to its signed-out presentation, because they branch on **`me` being absent**, not on the status. The reader is offered *Sign in* for a session the server just accepted — the original bug with a new name |

**THE PROCEDURE: grep BOTH discriminators.** Every `status === "<old>"` *and* every consumer
branching on the DATA the status is about — `me`, `user`, `error`. **The second set is the one that
bites**, because those sites never mention the status at all, so a grep for the enum does not find
them. Then decide, per site, what the new state draws.

**And the claims will not save you.** All three contractual claims on that gap are about what the
session STATE says; none of them reads the chrome. Every one would have gone green with the
spinner shipped.

## A shared component's DEFAULT is a decision made at every call site that omits it

**When a component can already decide something correctly from what it is handed, an opt-in prop
moves that decision to N call sites — where it is made by OMISSION.** Every site that forgot looks
exactly like a site that chose, and nobody audits a default.

**Measured 2026-12-30 in BUWeb.** `atoms/ProfileTitle` took `navigable = false`, so a profile title
linked only where somebody had remembered to opt in: **17 of 60 titles on one page, across 133 call
sites** — including the signed-in user's own face at the top of the side panel. It was reported
twice as a page bug before anyone read the default. Flipping it to `true` took the page to 41.

**THE TEST FOR WHETHER FLIPPING IS SAFE, and it is usually this clean: does the component already
REFUSE the capability when it cannot do it properly?** `profileHref` returns null unless it
resolves both an id and a known type, and the atom renders a plain `<span>` when there is no
address — so the flip could not manufacture a dead link, only stop suppressing a live one. **A
default is safe to flip when the guard lives INSIDE the component rather than being the prop
itself.** Where the prop *is* the guard, flipping it is a different and riskier change.

**The shape to look for** is an opt-in boolean whose correct value the component could compute:
`navigable`, `clickable`, `showX`. Each is a question somebody already answered in the data. Make
the prop the ESCAPE HATCH — `navigable={false}`, said at the one site that means it, with a reason —
rather than the enrolment.

**And a stale comment keeps a wrong default alive.** The call site's own comment read *"it is not a
link, because the site has no profile page to open"* — true when written, false the day the route
landed. Nobody re-reads a comment that explains a thing which already looks deliberate.

## A look change is a composition change. It is never a rewrite.

Something needs to look different, so it gets rewritten; the rewrite is built for the new look and
does less than the thing it replaced. What is lost is the edge case the original had already solved,
which is why nobody notices.

**A variant is a prop. A second copy is a bug with a delay on it.** An abstraction is a solved
problem, sealed, and every copy of it quietly un-solves it — cheap editing makes a private copy more
dangerous, not more acceptable. Before touching any behaviour: *whose solved problem is this?*

**Measured in one client codebase in a week:**

- **Three private `initials()` helpers**, each drawing a profile by hand in a panel that already had
  a component for it. The tell is the helper itself: a local one exists because somebody is about to
  redraw something that already draws itself.
- **Forty colour variants of eighteen shapes** shipped as separate image files — one ball exported
  five times, forty-three marker files for about five drawings. Each of those is a prop.
- **Six style rules silently not applying**, each because a second copy of a selector sat further
  down the file and won on specificity.

## Replacing a private copy: look for what it did that the shared one does not

A card panel had a private face component that layered the initials BEHIND the photo, so a face URL
that failed to load degraded to letters rather than a grey hole. The shared component it was replaced
with picks image OR initials at render time, so a broken URL shows a broken image. Consolidating made
the whole product consistent at the weaker behaviour.

**A private copy exists for a reason often enough that the reason has to be looked for.** Carry the
behaviour into the shared component, or file what was lost.

<ontology scope="system" label="Code — how we organize our code" at="1798402000000">

<concept id="code-placement" label="where a piece of code lives" docs="corpus:how-we-work:code.md#Code — how we organize our code" from="systemview-test:RFC-102">
The one rule that decides where a piece of code lives: it is written where it is FIRST NEEDED and graduates outward as consumers appear, so depth records demand rather than a design drawn up front. It has two halves stating one rule in two vocabularies — the server half says it as DEPTH, the client half says it as COMPOSITION.

**Why:** because the alternative is a structure laid out top-down, which cannot be right — at write time nobody knows what will be needed twice, so a tree designed in advance is a guess that every later reader takes as settled fact.

<relation verb="has-part" to="concept:depth" relationship="the server half — where a FILE sits, and what that placement permits to depend on it" />
<relation verb="has-part" to="concept:composition" relationship="the client half — where a COMPONENT has got to, named atom, molecule or organism" />
<relation verb="relates-to" to="concept:living-spec" relationship="the same shape one level up: a tree accumulates its answer one promotion at a time the way a pressed design accumulates amendments, and neither is frozen at the moment it was first written" />
</concept>

<concept id="depth" label="depth declares coupling" docs="corpus:how-we-work:code.md#Depth declares coupling, and a file GRADUATES up to it" from="systemview-test:RFC-102">
The server-side half of code-placement. Where a file sits declares HOW MANY THINGS MAY DEPEND ON IT — a repo-root `common/` says every service may, a `<Service>/common/` says that service's modules and nobody outside it, a file beside one module says that module alone. A file is written at the narrowest level that works and GRADUATES when a second consumer appears, and the file it lands in says what it is: a method into `methods.js`, a utility into `utils/`, a value into `constants/`. Coupling has a legal direction — UP, never sideways.

**Why:** so coupling is CHECKABLE rather than merely visible. And the tree cannot tell you what actually couples, only what may — which is why a folder structure is a claim in the strict sense: it reads as proven and is proven only when something greps the requires.

<relation verb="part-of" to="concept:code-placement" relationship="one of the two vocabularies; the same graduation rule stated for files rather than components" />
<relation verb="relates-to" to="concept:claim" relationship="a folder structure IS a claim — it reads as proven and is proven only when something presses it, which is the same standard a document's claim is held to" />
</concept>

<concept id="composition" label="atom, molecule, organism" docs="corpus:how-we-work:code.md#Atoms, molecules, organisms — the names for what a component is made of" from="systemview-test:RFC-102">
The client-side half of code-placement. An atom is one thing composed of nothing; a molecule is atoms composed into a unit that means something; an organism is a working section. The three name WHERE A COMPONENT HAS GOT TO, not a design to aim at — a component is written inside the screen that needs it and pulled out when a second screen wants it. What they compose into is platform-shaped and is NOT a fourth tier: a page, a screen and a modal are destinations, named for where you arrive.

**Why:** because reach is what claims something. A component in the shared layer asserts a second consumer exists; with one consumer it is the front end's form of a file born shared, and it survives for the same reason — nothing breaks, and every reader after it takes the placement as settled.

<relation verb="part-of" to="concept:code-placement" relationship="the second vocabulary; a component moves by the same graduation rule a file does" />
<relation verb="relates-to" to="concept:block" relationship="the window's blocks are built on this ladder — a registered block name is a component that reached a tier, and the two-spellings grammar is what it renders" />
</concept>

<uses ref="corpus:how-we-work:systemlynx.md#Does it cross a wire? — the one question that decides whether something is a service" relationship="the THIRD part, and deliberately not a tier on this ladder — what crosses a wire is a different subject with its own chapter, and asking both questions at once is how a plain in-process function ends up wrapped in a namespace it never needed" />

</ontology>
