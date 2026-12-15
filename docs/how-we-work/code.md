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

**What crosses a wire is a different subject and has its own chapter** — `context("what do we use
for client server")`. A service is not a tier on this ladder; it is the answer to a different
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
something elsewhere needs one, it moves up a level — and **what moves is the function and the
comment that says why it exists, together.** A method that arrives in a `common/` without its reason
reads as a utility and gets used for a shape it was never built for.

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
instead of a function. (`tools/` is a different thing again — dev scripts, not app code; it is named
for what it is, not folded into `utils`.)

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

**What moves with a component is the comment saying why it exists.** One arriving in the shared layer
without it gets used for a shape it was never built for.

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

## Verify what you landed, before you call it done

**Run the tests the slice touches, and run the thing itself. A slice is not landed until it passes.**
Run by the agent that landed it — not on a schedule and not by somebody else, because nobody else
knows what the slice touched.

**Scoped to what you touched, and that is the whole instruction.** The suites for the namespaces your
change reached, the proofs for the document whose claims moved. Reaching for *all* of them to
establish a starting state is the over-thoroughness this page's readers are meant to catch — though a
project where running everything is genuinely cheap, or where a change genuinely reaches everything,
is a project that should run everything. It is a judgement about the change, not a standing rule.

**And HOW a project packages that is the project's own business.** One composite script, four
separate ones, or nothing but the commands themselves — all fine, and nothing here asks a project to
grow a gate it does not want. SystemView happens to have one (`yarn verify`); buAPI deliberately has
none and runs by namespace instead. Neither is the correct answer to a question this chapter is
asking, because it is not asking one.

## The ratchet — how a lint rule lands without a cleanup first

**A per-rule baseline: a rule already failing keeps its allowance, a rule that gets worse fails, and
a rule nobody has seen before fails loudest.** So a new rule lands at its current count and the
number can only travel down.

Nothing has to be cleaned up first, which is what usually kills adding a rule at all — and it is why
a convention worth enforcing becomes one lint entry rather than a sweep of corrections. The sections
below lean on this shape twice: it is what makes graduating a comment into a rule affordable, and
what makes a mechanisable finding one entry instead of a thousand.

