# Code — the rules that outlive one codebase

Every other chapter here is about documents. This one is about the code those documents describe,
and it holds only what is **method** — true in every repo, and the reason a claim can be checked at
all. Framework API detail is not here: ask `context("systemlynx <the thing>")` for that, because a
second copy of an API drifts and the copy in the document nobody runs is the one that goes wrong
quietly.

It has two halves and they are one rule. The first is about services and what crosses a wire; the
second is about components. Both say the same thing: a piece of code is written where it is first
needed and graduates outward as consumers appear, so depth records demand rather than a design
drawn up front.

## Does it cross a wire? — the one question that decides whether something is a service

**If it already does client↔server communication — browser to hub, shell to hub, process to
process — it belongs at a module on a service.** His rule, and the reasoning is what makes it
method rather than preference: *that communication IS the problem the framework exists to solve
once.* An Express route, a hand-rolled fetch, or a reimplemented wire envelope is that problem
solved again, locally — so a fix in the framework reaches nobody, and the local copy has to be
maintained by whoever finds it next.

**If it is called directly, in-process, with no wire, it is not a candidate.** Wrapping it for
testing is the right answer instead, and which rung that wrapper sits on is `spec-authoring`'s call.

**The inverse error reads as diligence and is the common one.** Hunting a namespace for a plain
in-process function and inventing a service to hold it. His warning, given with the rule: *"just be
careful that you're not making up a reason to turn it into a SystemLynx service."* **A low rung on
direct code is not a finding. A low rung on something that already crosses a wire is.**

## Why this chapter is method and not the framework's own business

Because it is what makes the rest of this corpus possible. `claims.md` asks a CONTRACTUAL claim for
a living spec — something addressable that re-runs and goes red on its own, which is what separates
that kind from the two below it. **A method reached by a hand-rolled request has no namespace, so
there is nothing to address, so there is no spec anybody else can run.** The claim then has to
declare down to behavioural and rest on a `cmd`, or to experiential and rest on a screenshot — both
honest, and both a tier short of a defence that re-runs with nobody remembering to.

So a wire crossed without the framework does not cost you tidiness. It costs the claim its proof,
one rung at a time, and the bill arrives in a document weeks later.

## Call it through the client — never rebuild the envelope

**To call a service, use the real client.** `Client.createService(connectionData)` or
`Client.loadService(url)` in code; the systemlynx MCP (`services` → `loadService` → `call`) for an
attached service ad hoc. **A service becoming an MCP surface is the framework's own feature, not
something you build** — the full account is in the `systemlynx` corpus
(`RFCs/012-mcp-server-and-loadmcp.md` and `docs/API.md`), which every agent carries.

**Do not hand-roll HTTP against the wire.** The envelope is `{"__arguments": [ … ]}` — an **ARRAY**,
so a method taking one object takes an array of one. Rebuilding that by hand is where the
`__arguments` trap bites, and it bites in the direction nobody checks: a wrong-shaped body does not
error, it arrives as `undefined` and the method's own guard then blames the caller for the one
argument they got right.

**And it has been paid for here, which is why the rule is written down.** Measured in the harness:
two separate files reached a hosted service with a raw `fetch` and a hand-built envelope **while the
framework that solves it sat installed in that same repo's `node_modules`** — one of them carrying a
comment that an afternoon had already gone to getting the wrapping wrong, the other admitting in
prose that it "assumes the route shape, so nothing else can be attached." Nobody chose that; it was
easier to write one `fetch` than to load a client, twice, a year apart.

## The shape of a service — modules are plain objects, specs beside them

The shape rather than one project's taste. buAPI is where this is practised most fully and is
worth reading if you have it; what follows is the pattern, which is what travels.

**A module is a plain object whose methods are assigned to `this`.** The methods live beside it in
their own file; the module file only wires them up.

```javascript
// Users/index.js — the surface
module.exports = function () {
  this.db = dbContext("Users");
  this.signUp = signUp;          // from ./methods.js
  this.signIn = signIn;
  this.before("signUp", resolveLocationHierarchy);
  this.before("edit", setUserId, replaceId(), rejectEdits(RESTRICTED));
  this.after("signUp", emitSignedUp);
};
```

Nothing is a handler and nothing takes a request — they are functions. That is what lets the same
object be hosted, called in-process, or wrapped for a test without changing a line.

**`common/` exists at every level**, and which level a thing sits at is not a filing preference —
it is a declaration — which is what *Depth declares coupling* below is about.

**And the specs sit beside the service, one file per method** — `<service>/specs/tests/<Module>.<method>.json`.
**That is the whole payoff of this chapter in one path shape.** Because the method has a namespace,
the spec has an address; because the spec has an address, a claim in a document can point at it and
re-run forever. A method behind a hand-rolled request cannot be named, so it cannot be pointed at,
so the claim above it falls back to prose.

## The middleware chain — `before` and `after`, declared per method

**The chain is DECLARED next to the wiring, per method.** One file then answers *what can this
module do, and what runs around each thing* — so authorisation is readable without tracing a
router.

**And the chain has BOTH HALVES — `before` and `after` are symmetric.** One middleware capability
registers both, under the same namespace rules, and both the client and the server compose it. The
difference is what each half holds: a `before` runs ahead of the call and is where a thing is
guarded, resolved or rejected; an `after` runs with the **return value** in hand, which makes it
the place for what follows from a result — an emit, a projection, a cache write — without the
method itself knowing who cares. Writing that work into the method instead is how a method acquires
consumers it cannot see.

A chain registers against `$all`, a module, or one `module.method`, so the same reading answers
*what runs around everything here* and *what runs around just this*. The registration detail is the
framework's: `context("systemlynx before and after middleware")`.

## The surface has TWO halves — methods answer, events announce

A service is not only its methods. The same module that answers `Service.Module.method` also
**emits events over the socket**, and a consumer listens with `module.on(eventName, callback)`.
Both halves are the published surface, so a module that only answers is half a surface — and the
half that is missing is the one that would have told anybody that something happened.

**Which half a thing belongs in is decided by who starts the conversation.** A caller that wants
an answer calls a method; a caller that wants to know when something CHANGED subscribes. Polling a
method on a timer to find out whether something happened is the tell that an event was owed and
never published, and it is the event-shaped version of hand-rolling a request.

**The natural home for an emit is the `after` chain**, because that is where the return value is
in hand — the result is announced from the same place it becomes true, and the method stays
ignorant of who cares. An emit written into the method body couples the method to its audience.

**`emit` and `$emit` are NOT the same verb, and the difference is silent when you get it wrong.**
`emit` goes out over the socket to every subscribed client *and* locally; `$emit` stays in-process,
never broadcast. So a local observer written with `emit` leaks to every client, and a client-facing
announcement written with `$emit` reaches nobody and raises nothing — the failure mode of each is
to look like it worked.

**And an event is a CONTRACT, which is why this is method rather than API detail.** Delivery is
testable: a spec subscribes with `on` and asserts the payload it receives, exactly as it asserts a
method's response. So the same rule reaches it as reaches a method — an announcement that never
joins the published surface cannot be subscribed to, cannot be spec'd, and leaves the claim above
it resting on prose. The registration detail — options, unsubscribe, the built-in local `"error"`
event — is the framework's: `context("systemlynx events emit and on")`.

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

## A custom HTTP client is the framework's seam, not a workaround

**This is the boundary that keeps the rule above from over-firing**, and without it a reader
condemns code that is correct.

A transport with special needs — cookies, credentials, multipart uploads — does **not** mean
bypassing the client. The framework takes your transport: `createClient(myHttpClient)`. SystemView
does exactly this for its browser and CLI clients, and both touch `__arguments`
legitimately, because form-encoding the envelope is the custom client's own job.

**So the violation is bypassing the client entirely, never customizing its transport.** Reading
`__arguments` in a diff is not a finding by itself; reading it beside a bare `fetch` is.

## Ask it on both sides — the tell is in the caller

**Publishing at a namespace while every caller still hand-rolls HTTP has moved the problem, not
solved it.** And this is the half that gets missed, because the service looks finished: the module
is there, the methods are there, the namespace resolves. **The tell is never in the service — it is
in the caller**, which is a different file, often a different repo, and nobody opens it while
reading the thing they just built.

So the question is asked twice: does this cross a wire, and does everything that calls it go
through the client.

## One gate per project, and the agent landing the work runs it

**A convention with nothing running it regrows the moment nobody is watching.** That is not a
prediction; it is why any codebase has a backlog of warnings nobody reads, and why a documented rule
and an enforced rule are different kinds of thing.

**So a project that ships code owes ONE composite gate** — a single script that runs its suites, its
lint and its build together, so there is one thing to run rather than four to remember. SystemView's
is `yarn verify` (`test` · `test:api` · `test:cli` · `lint:ratchet` · `build:check`). The shape that
makes a lint half affordable is a **ratchet**: a per-rule baseline where a rule already failing keeps
its allowance, a rule that gets worse fails, and a rule nobody has seen before fails loudest — so a
new rule lands at its current count and the number can only travel down. Nothing has to be cleaned
first, which is what usually kills adding one.

**AND THE GATE RUNS WHEN THE WORK IS DONE, run by the agent that landed it.** Not on a schedule and
not by somebody else: the existing instruction is already *verify as you land — run the tests the
slice touches, run the thing itself*, and the gate is what that sentence means once a project has
one. A slice is not landed until it passes.

**A gate nothing invokes is the same defect as a rule nobody enforces.** Measured across this
system's thirteen repositories: **one has a lint script, one has a composite gate, and none has an
automatic trigger of any kind** — no git hook, no CI, nothing naming the gate as a done-condition. So
the one real gate here runs when somebody remembers, which is the state this rule exists to end.

**What this does NOT decide:** whether a gate should also fire from a git hook or from CI. That is
per-project infrastructure, it costs something to run, and a documents repository with no JavaScript
in it owes no gate at all — a lint gate on a research folder is ceremony, and asking for one is the
invented work this page's readers are supposed to catch.

## A comment is a LEAD, never evidence

A comment is unindexed prose with nothing checking it. `context()` cannot see it, no test fails when
it goes false, and it rots against the code beside it while still reading as authoritative — which
makes it structurally the same thing as a claim marked met with no proof under it.

**So nothing is established by a comment.** Anything read in one comes out exactly one of three ways,
and never as *the comment says so*:

- **Verified against the code** — then the code is the citation and the comment was a pointer.
- **Deleted** — it described something no longer true, or something the code says better itself.
- **Graduated** — its content moves somewhere that can be checked, and the comment goes with it.

**A comment that states a RULE is the graduation case, and its destination is a lint rule rather than
a chapter.** A rule the codebase is expected to obey, enforced by nothing, is one `no-restricted-syntax`
entry away from being enforced on every run — with the comment's own sentence as the message. Added at
its current baseline it costs no cleanup, and the baseline can only travel one way.

Then the comment is deleted. A rule enforced by a linter AND restated in prose is two copies of one
rule, and the prose copy is the one that cannot fail.

## Atoms, molecules, organisms — the names for what a component is made of

| | |
|---|---|
| **atom** | one thing, composed of nothing — a label, a face, a chip, a button |
| **molecule** | atoms composed into a unit that means something |
| **organism** | a working section, composed of atoms and molecules in any mix |

An organism can be built from atoms directly, and is often the most reused thing in a product. A
screen is a composition of organisms; it has no atomic name because it is not a component.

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

## The reading — what a code pass does, in order

Everything above is the standard; this is the pass that applies it. The subject is code a plan
governs or code a pass met — never a repo sweep nobody commissioned.

1. **The wire question first, on both sides.** Anything crossing a wire without the framework — a
   hand-rolled fetch, a rebuilt envelope, an Express route beside a service — is a finding, and so
   is the inverse: a plain in-process function dressed as a service. Check the CALLER side too:
   publishing at a namespace while every caller still hand-rolls HTTP has moved the problem, not
   solved it.
2. **The shape of what crossed.** A service's modules are plain objects, middleware declared per
   method, specs beside the service at the method's namespace. A method without a namespace is a
   claim without an addressable proof — that is what the shape buys, and why it is checked.
3. **Both halves of the surface.** Methods answer; events announce. Look for the announcement that
   was owed and never published — a consumer polling a method on a timer to detect a change, or a
   result that nothing emits — and for the two verbs confused: `emit` where `$emit` was meant
   leaks in-process business to every subscribed client, and `$emit` where `emit` was meant reaches
   nobody and says nothing. Both read as working code.
4. **Depth and coupling.** A file sits at the narrowest level that works and GRADUATES when a
   second consumer appears; coupling runs up, never sideways. Both defects get looked for: the
   file too high (nothing demanded the generality) and the sibling reach (the one nobody looks
   for). The tree declares what MAY couple — read the requires to see what DOES.
5. **Comments as leads.** A comment met during the reading is a LEAD, never evidence — it comes out
   modified, deleted, or leveraged, per the comments chapter. A comment stating a RULE nominates a
   lint entry, not a paragraph.
6. **The gate.** The project owes ONE composite gate and the agent landing work runs it. A pass
   that finds conventions regrowing checks first whether the gate exists and was run — a rule
   nobody enforces is the defect behind most of the others.
7. **Produce findings that cite the rule they rest on** — a finding with no written rule behind it
   is refused by review doctrine, and that refusal is correct. Corrections go to the owner; a rule
   that can be mechanised is nominated as one lint entry at its current baseline, which moves a
   codebase without a thousand corrections.
