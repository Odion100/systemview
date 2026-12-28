---
name: spec-authoring
description: Write the SPEC — the runnable thing a piece of work is checked by: a `::test` chip pointing at a saved test file, or a `:::run` block living in the document. Use it whenever work owes something somebody else can RUN rather than read: a board card declared `report=spec`, a claim needs evidence that still answers next month, a spec report is being written, proactive or self-directed work is landing, or a method has no door and needs one wrapped. Also use it when you are unsure HOW to check something — whether to extend a spec that already runs, write a new saved one, or put a run block beside the claim; and when a service has no front door, because wrapping it as `Test.<Module>.<method>` is the move, not a workaround. Do NOT use it to write the DOCUMENT that carries the spec (report-authoring), to design what gets built (rfc-authoring), to walk an approved RFC's claims (rfc-execution), or for BUStudio's rendered-pixel proof documents (proof-authoring).
---

# Writing a spec

**A SYSTEMLYNX SPEC IS A READABLE REENACTMENT OF REALLY USING THE SOFTWARE.** It usually requires
multiple steps because, unlike a unit test, it acts on the live system through its real API — so
any state worth probing has to be *reached*, the same way a client reaches it: somebody signs up,
signs in, creates the thing, acts on it. A unit test can conjure any state instantly, from nothing;
a spec can't — it earns its state through the same doors a user walks, and that is where the steps
come from: every one of them one real call to one real door. That buys the two properties a spec
exists for: **green means the product works** (the API the client calls is the API the test calls —
there is no unit-test layer and no mocking framework), and **the test is readable** — the step
titles, read in sequence, teach a stranger exactly how the system is used. If you remember one
sentence, this is it; everything below is consequences.

**A spec asserts the CONTRACT, not the implementation.** You call the thing the way a caller does,
and you declare what the answer is supposed to look like:

```
results                   → object
results.Tournaments       → array
results.Tournaments[0]    → object
```

A path into the real response and the type it must be. No assertion code, no setup file. **The
confidence comes from calling the live method and saying what shape it owes.**

**So do not hesitate, and do not stall on vocabulary.** The common failure is not a bad spec, it is
NO spec — an agent deciding the thing was hard to check and writing a paragraph instead. If you are
unsure whether something counts, write the runnable check anyway and say what it covers. A `:::cmd`
beside it is welcome; it is simply not the part that still answers next month.

## How it ties together — SystemLynx, SystemView

SystemLynx hosts plain objects as services — every method is an address, `Service.Module.method`,
and that surface IS the product's API. SystemView runs saved specs against those same doors.
**Which is why calling through the door tests the authorization too — a call that skips the chain
tests nothing about who may act.** The comprehensive reference is SystemView's agent guide
(`AGENTS.md` → `tests.md`): `context("how do the tests work — sections, steps, the runner")`.

## Executing this skill

**The worklist is how this skill starts, advances and finishes.** Not a log written afterwards: the
system reads the list to know whether the procedure was followed, and this skill is complete when
every item on it is done — nothing else marks it complete.

1. **Before step 1**, put your plan for this run on the worklist with `source: "skill:spec-authoring"` —
   the real steps you are about to take, named for the work in front of you, covering the steps
   below without transcribing them. A copied-out procedure records nothing; a list of what you are
   actually doing shows how you read it, which is where a misread becomes visible before the output
   is wrong. `job:`, `skill:`, `lane:` and `assignment:` are the prefixes YOU write. There is
   a fifth the system reads — `correction:`, written by the assign verb when work is handed to
   ANOTHER agent, never chosen for a list of your own. Any other prefix is written to disk, draws
   no row, and is never nudged, so it runs unheld and invisible. And a **`brief`** when the work
   will outlive this conversation — a sentence or two of WHY: a compaction leaves the steps and
   takes the reason, and `get` hands the brief back beside them.
2. **Mark one active** as you reach it and **done** as you finish it. `set` REPLACES the whole
   list, so send every item every time — one omitted item is one deleted item. A list written once
   and never moved is indistinguishable from a procedure abandoned at step 1.
3. **The list is yours — every item is work you do.** Human confirmation is not on it: a step only
   somebody else can check off never reaches done, so the procedure could never complete.
4. **Attach what the run produced BEFORE the write that finishes it** — `attach({kind, ref})`, by
   address, never a path. The write that marks the last item done CLOSES the run, and `attach` is
   NOT refused on a closed one — it silently lands on your most-recently-touched OTHER open run,
   filing the account against the wrong procedure. A refusal would at least stop you; this does
   not, which is why the order is not style.
5. **A run ends exactly two ways.** Every item done — or `attach` the account and then
   `status("abandoned — <why>")`. There is no third. A status of "blocked" does not stop the
   nudging, and neither does stopping quietly: an open run is nudged until it closes or is
   declared. If the work is genuinely waiting on him, that IS the abandoned path — say what it
   waits on and from whom, and reopen it later by writing the list again under the same source.
6. **If you stop early, leave the list where it stopped.** Do not tidy it, and never mark an item
   done to quiet a nudge. Where a procedure dies is the single most useful thing it can tell
   anyone — declare it (5) rather than dressing it.

## 0 · WHETHER a spec is owed is not your question

It was decided **before the work started**, on the board card (`report=spec`), by somebody who was
not going to do the work. You read it; you do not make it. An agent asked at the END whether its own
work needed proving is the party with an interest, and it will say no.

**A DECLARATION IS AN OBLIGATION; SILENCE IS NOT A PROHIBITION.** A card reading `report=spec` means
you owe one. A card that says nothing means nobody has decided — and you may not use that absence to
EXCUSE a missing spec. Most of the good specs in this system were written by an agent that built
something and knew it needed proving, with no card anywhere; refusing to write one because none was
asked for is the NO-SPEC failure arriving by a side door. Write it. If the card is undeclared, note
that for `context-maintenance`'s board pass as well — but after the spec, not instead of it.

**And one spec per piece of WORK, not per line of it.** One check that would fail if the thing
regressed beats four that restate the implementation.

## 1 · DOORS — every step calls one, and a system that has none gets its surface wrapped

A **door** is a callable method namespace — `Service.Module.method`, an address the runner can
dial. A spec is a sequence of calls to doors, so the first question about any subject is: **does
it have one?**

**MOST OF THE TIME, YES — if the project is SystemLynx, the subject already has a door.** The
method the client calls is the method you call. Full stop.

**A SUBJECT WITH A DOOR IS RUNG 1 EVEN WHEN REACHING THE DOOR IS HARD.** An auth obstacle, a
fixture you don't know how to build, a runner behavior you don't understand — these are blockers to
resolve, never grounds to wrap the subject or mount a facilitator. And before you declare the
blocker real: **find an existing spec that already does the thing you believe impossible** — the
reference suites hold hundreds between them, and the last "the runner can't do that" turned out to
be done ten times in one file.

### Dev-only facilitators — what one is, why it exists, and the two rules

**What it IS:** a plain function mounted on the service's `Plugin` module. You hand it to the
systemview-plugin's `module` option and it becomes callable like any method:

```js
App.use(SystemViewPlugin({
  connection, projectCode, serviceId, specs,
  module: { createMockUsers, clearMockUsers },  // → callable as Profiles.Plugin.createMockUsers, …
}));
```

(EXTENDED through that option, never declared: a second module literally named `Plugin` publishes
BOTH while the built client resolves only the plugin's — declared, registered, and uncallable,
surfacing as a registry-mismatch refusal that reads like a stale record and is not one.)

It exists only behind the repo's dev gate — these methods are not in production.

**Why it exists:** this is not a unit test — every call is client-server against a live system, so
building and clearing a world is genuinely expensive, and help is legitimate. Seeding users in
bulk, minting a game in a ready state, clearing the mock scope afterward — that is what the Plugin
module actually does all over the reference suites, and it is doing real writes inside the real
system, not faking anything. **"Facilitator" is the honest name: it facilitates.**

**What it is NOT — the two rules:**

1. **The facilitator is never the PROBE.** The sequence being proven, the identities doing it, the
   doors being pressed — that is all real calls. A facilitator that performs the thing under test,
   or injects an identity to skip the chain, is the failed test — both measured rewrites of one
   RFC's proofs were exactly this.
2. **A facilitator's return value is never the EVIDENCE.** The assertions that prove the claim
   live on real doors' real responses. You do not read your proof off a helper's answer — the
   helper's output is at most "the world is ready." (One narrow carve-out stands: if a facilitator
   DECIDES anything — measures a payload against a cap — you must be able to say in one sentence
   what a red there is ambiguous between, or the judgment does not belong there either.)

**AND DOORLESSNESS IS A PROPERTY OF A SINGLE ACTION, NEVER OF A CLAIM.** A claim is never
doorless — only a step can be. A subject with doorless pieces (an ffmpeg push, a filesystem the
spec must read) still decomposes into §2's titled action list, and each LINE gets the question
individually: real door, world help, or measuring read. A facilitator may hold ONE line of that
list. The smell that one is holding more: **its return value carries several judgments — N
booleans is N compressed steps**, and somewhere in its own source are the real doors it swallowed
(a signUp, a start, a readback that had a namespace). Measured on a real document: four claims
rode one facilitator returning eleven booleans, and the whole misread was applying "is the system
doorless?" at the granularity of the claim — the system had doorless pieces, so the claim was
ruled facilitator territory whole. The worked case, before and after, is
`examples/doorless-actions.md` in this skill's folder — read it the moment a subject has any
doorless piece, because the one-call form always arrives with a justification attached, and that
example pre-refutes the two commonest ones. **A kept proof is held to this same test:** when you
meet an EXISTING facilitator proof — triaging, converting, walking old claims — write its action
list; a facilitator whose list contains real-door lines is the failed shape however long it has
been green, and only one whose list has zero real-door lines stands.

**Under the spec, link the test facilitators it used** — `name <file>path#Lx-Ly</file>` — so a
reader can see what help the spec leaned on and judge it for themselves.

**It is also helpful to link the implementation you want readers to know** — the method, middleware
or engine the spec exercises. Take the range off the symbol's own declaration.

### When it is RIGHT to wrap — the system under spec is not a SystemLynx service

**A spec is always written on a SYSTEM — you are probing a running thing, never unit-testing that
a function returns a value.** When the system under spec is not a SystemLynx service — a CLI, a
process in another language, a binary, whatever else runs but does not speak SystemLynx — no door
exists, so you make one: `Service.module("Name", theThing)` hosts the object and every method on
it becomes a namespace — three lines, not a project, and still a spec confirming a contract rather
than a workaround. **If you are wrapping, read the wrapping reference first — `wrapping.md` in
this skill's folder, the whole document, not a search hit.** The rungs, by PURITY — how much of
your own code sits between the spec and the subject, which bounds what a RED can mean:

| | the route | what a RED can mean |
|---|---|---|
| **1** | **it is already a service** — no door to build; the client's method is your method | the subject is wrong — nothing of yours is in the path |
| **2** | **pass the OBJECT in** — `.module("Name", theThing)`, every method becomes a namespace | the subject is wrong — your one line was a mount |
| **3** | **pass in SELECTED methods** — one line per method you mean to spec | the subject is wrong, or your transcription is — one line each keeps that doubt small |
| **4** | **wrap something that is not an object** — a child process, another language, a CLI | the subject is wrong, or your harness is — rule out the harness FIRST, every time |

**The wrapper mirrors the subject's own PUBLISHED surface** — one wrapper method per operation the
thing already exposes, same names, same arguments. The way purity actually breaks at rung 4 is an
invented convenience method: bundle three calls into one `runTheWholeThing()` because that is what
your spec needed, and the contract under test is now YOURS — green proves your wrapper. The tell:
could somebody who uses the thing read your wrapper's method list and recognise it?

**Name every wrapper `Test`** — `Test.<Module>.<method>` reads as *no door existed, so I made one*,
and the pile stays countable. **A door is TRANSCRIPTION** — it calls, reads, counts and hands back
what it saw; it never decides whether the answer is good, because the moment it does, the judgment
has moved inside the thing being judged. **And in a repo that is already all services you will
never write a wrapper at all** — reaching for a `Test` service inside a SystemLynx repo is the
error; one reference codebase's hundreds of cases carry not a single `Test.*` serviceId.

**PROVE RUNG 1 BEFORE YOU LEAVE IT, and prove it by CONNECTING — never by a probe refusal.** A
subject is already a service if its process calls `.module()` on it anywhere: grep for that before
building a thing. `probe` resolves the REGISTRY, so its refusal is a fact about registration, not
about the service — and it even tells you the move ("connect it first"):
`mcp__systemview__connect(url)` registers anything live, after which probe, `runTests` and
`runProofs` all reach it. Measured 2026-11-07: a probe refusal got read as "not a service" and a
SECOND instance of an existing service was stood up to test the first. **That is forbidden by what
a spec is: standing up a copy proves your stand-up, not the system.**

**AND REGISTRATION IS THE PRECONDITION FOR EVERYTHING HERE:** a SystemLynx service has to be
CONNECTED to SystemView, via the systemview-plugin, under a project, before `runTests` can reach
it — saved tests are collected from each service's `Plugin` module, which only the plugin mounts.
A bare `connect(url)` buys *callable* (probe, run blocks); the plugin buys *testable* — the `specs`
folder in that config IS the spec store a saved spec needs.

**AND A FOURTH THING A RED CAN MEAN, off the hierarchy entirely: the harness you did NOT write.**
The tell is a **DIVERGENCE between two callers of the same code** — and when you see one, check
their VERSIONS before their logic, then report the divergence as a fact — *this caller passes,
that one fails, same commit, these two versions* — rather than theorising from your side of it,
and let whoever owns the runner look. One measured cause is worth knowing before you start:
`context("a cached service client freezes its method map")`.

**AND WHEN THE SUBJECT UNDER TEST IS THE PLATFORM, THE PAYLOAD MUST BE BORING.** A spec whose job
is *the engine works* — references resolve, multi-arg renders, a throw comes back as a status —
wants the dullest method obtainable under it, because every interesting thing that method does is
one more explanation for a red result. `add({a, b}) → {sum}` is not a weak example, it is the
correct one: arithmetic cannot be the reason it failed.

## 2 · List the actions, then probe — the sequence before the spec

**First, list the actions — before you touch any JSON.** Write the sequence that reaches the state
and probes the claim as a titled list, one line per real call: *sign up the admin → the admin
creates the game → sign up the stranger → the stranger calls cancel and is refused.* Each line is a
future step title; the list is the spec in its readable form, and the JSON is only its encoding. A
line that cannot be a real client call is a finding, not a step — a facilitator temptation or a
missing door, resolved before authoring, never worked around inside it.

**Then probe — call it and look at the answer before asserting anything about it.** A probe
through the SystemView MCP is the same act as a test step — one real call to one door — so a saved
spec is nothing more than the sequence you are about to run by hand, saved so it re-runs forever:

```
mcp__systemview__probe({ namespace: "<Service>.<Module>.<method>", projectCode: "<projectCode>" })
```

The list names the doors you are about to lean on; probe at least the method under test, and any
door on the list whose answer you have never seen. A spec written from what you *believe* a method
returns passes against your belief and says nothing about the code. The file shapes, the save rules
and the operator tables are the agent guide's:
`context("how do I write a spec and an evaluation for a service method")`. **The judgment layer —
what to assert, and the runner behaviors learned the hard way (array indices are random unless
locked `indexed`) — is `evaluations.md` in this skill's folder. Read it before writing assertions,
and ADD what you learn to `learnings.md` beside it: that file is the living layer agents update;
this skill is not.**

## 2.5 · What the runner can do — know the instrument before inventing its limits

A saved test is an **ordered list of named sections** — `Before / Main / Events / After`, plus any
shared action dropped in as its own section. Each section is an array of **steps**: one real call
each. What the runner gives you:

- **`signIn` is a step, and it SWITCHES THE ACTOR** — for every step after it, across all of the
  project's services. This is how authorization is tested the way it is lived: become the admin and
  the door opens; become a stranger and you assert the refusal. Sequential signIns re-bind the
  actor as many times as the story needs. (Mechanism: the dev shared session — which also means
  saved suites authenticate on a dev box only; they are dev instruments, not deploy verification.)
- **A refusal is an ordinary step** — `error.status = 403`, `error.message = "Unauthorized access"`
  are assertions like any other. Negative authz cases are steps, not special machinery.
- **References** reach any earlier step's data: `targetValues` in the stored JSON
  (`beforeTest.Action1.results[0]._id`), `tv(before[0].results._id)` in documents. `random(n)`
  makes a value unique per run (insertable inside a string — unique emails); `date(…)` and
  `mockFile(…)` are the other run-time functions.
- **An `Events` step subscribes** — method `on`, asserting the emitted payload. Event delivery is
  part of the API surface and is testable here.
- **Evaluations are typed** paths into the step's real response; a step's failure line prints the
  step's title.
- **A long-running world process is TWO facilitator steps — begin and settle — and the runner's
  own sequential steps become the mid-stream samples.** `beginPush` fires the process and returns
  the moment it is flowing; the next steps are real-door reads taken genuinely mid-stream; a later
  `awaitEnd` step settles it. "The step model can't observe a process in flight" is false, and
  believing it is what makes the one-opaque-call form look necessary — the worked case is
  `examples/doorless-actions.md`.

The gotchas that cost an hour each cold: args must be ARGUMENT-shaped
(`{name, input, input_type, data_type, targetValues}`) or the method runs with garbage while probe
works; a missing top-level `title`/`namespace` drops the entry silently; a wall of `undefined`
means the method never ran — probe it; the namespace filter is a substring (`Games.add` also runs
`Games.addPlay`).

**Two examples live in this skill's folder, and they illustrate the point, not just the format:**

- `examples/two-actor-authz.json` — the stored JSON of a two-actor spec: sign up the admin, build
  the world as them, sign up the stranger, assert the stranger's 403, become the admin again,
  finish the job. The shape of testing WHO MAY, done entirely through real doors.
- `examples/what-the-reader-sees.md` — the same spec as it reads in the window: the step list AS
  the narration. This is what "the test is the usage documentation" means, and it is the standard
  your step titles are held to.
- `examples/doorless-actions.md` — a claim with genuinely doorless pieces (an ffmpeg push, a
  filesystem) decomposed anyway: the one-call-eleven-booleans form it replaced, the action list
  with each line classified door/world/read, and the two false justifications the compressed form
  arrived with. Read it the moment a subject has any doorless piece.

## 3 · REENACT USAGE — build the world with real calls

**THE PROBE IS ALL REAL CALLS; FACILITATOR HELP BUILDS THE WORLD AROUND IT.** The sequence being
proven, the identities doing it, the doors being pressed — real calls, every one. An identity that
matters to the claim — the admin, the signer, the stranger being refused — signs up and signs in
through the real doors, because who-they-are is part of what is being probed. The world AROUND the
probe may be built and cleared with facilitator help (§1's two rules): ten roster bodies seeded in
one call, a game minted already at a ready state — reaching a state is expensive, and help is
legitimate. What never happens: the thing the claim is about performed by a facilitator, or proof
read off a facilitator's answer.

**"Mock" in a name means disposable fixture DATA, never a fake** — spec users carry throwaway
emails on a disposable scope; no response is faked, no method is replaced.

**THE SPEC CALLS THE REAL DOOR; ISOLATION LIVES IN THE DATA, NEVER IN A COPY OF THE SERVICE.** His
rule, 2026-11-07: writes are fine when they ride a DISPOSABLE SCOPE — a fake project, a spec-only
name — and `After` clears exactly what `Before` made. What is never the answer is pointing the spec
at a copy of the subject so the writes feel safe: then green proves the copy.

**`After` IS REQUIRED** — a spec without one passes exactly once, then fails forever on its own
residue (and teardown helpers are typically window-bounded, so aged residue becomes unreachable and
the red becomes permanent). Teardown janitors — the repo's `clearMock*` — clean the disposable
scope after the probing is over; teardown is not the test.

### ONE STEP, ONE REAL CALL — and the step list reads as the procedure

**A step is one real call to one real method through its front door, doing one thing.** A step has
gone impure when it builds its own fixtures inline, asserts two unrelated things, makes a call
whose result nothing checks, or cannot be titled in one clause — if the honest title needs an
"and", the step is doing two things.

**When the same `Before` appears in a third spec, lift it into `specs/actions/`** — a shared action
is made of the same real steps, included as its own named section wherever it's needed, edited in
one place. That is the legitimate answer to a long setup repeating itself. A facilitator that does
the setup in one opaque call is not — it deletes the readability and the realism in the same
stroke.

**AND HERE IS WHAT STEP PURITY BUYS, which is the whole reason to care.** When every step is one
real call, **the list of step titles reads as the procedure**:

> sign up a user → create a team → scope it to the tournament → now add the thing under test

Somebody who never opens the file learns *how you actually use this system*. That is why `Before`
is not scaffolding — it is the first half of the sentence.

**AND THE STEP SEQUENCE IS THE ONLY DOCUMENTATION THAT CANNOT DRIFT.** A page describing how to
create a tournament rots silently the first time the flow changes. A `Before` chain that signs up
a user, creates a team and scopes it is **executed on every run** — so it is either true or it is
red. That is the strongest reason these specs are the model: they are usage documentation that
fails when it lies.

### THE TITLE IS THE SPEC

Not a courtesy — the artifact. A title states **what is proven, with the consequence attached**, so a
reader who never opens the file knows what the system guarantees:

> *"A granular edit names ONE path: content[0].caption changes and nothing else is asserted, so poll
> votes and the poll clock survive without being put back"*
> *"REJECTION: a file: url nested THREE levels inside a composition is caught"*

`"create a mock user"` is a label and it is the floor, not the standard. Step titles carry the same
load, because **a failure line prints the step title** — so the title decides whether a red tells
anybody anything.

**And label the HELP in the title itself** — a step that builds the world or takes a measuring read
says so where it is read: *(world)*, *(measuring read)*. The convention is what keeps the spec
judgeable without the code when facilitator help is legitimately present: the probe and the
scaffolding separate at reading distance, and nobody opens the Plugin's source to learn which lines
are the proof.

### THE FINISHING TEST — read it as a stranger

**A contractual spec is finished when a stranger can run it, read the titles and the evaluations,
and know the work works — without ever opening the implementation.** That is what the system is
for: a manager, a reviewer, you in three months, judging the mark from the spec alone. If judging
it requires the code, the spec is hiding the implementation behind itself and it is not finished.
The tell is the validation act: catching yourself opening the source to know what a step proves
means a title failed, an opaque call swallowed a sequence, or an assertion carries no stated
consequence. Fix the spec, not the reader.

**AND A TITLE THAT LIES DOES NOT MERELY FAIL TO HELP — IT MISDIRECTS A READER WHO HAS EVERY OTHER
FACT.** A real spec proved its subject in the steps after `Main`; two of those steps were titled
*"should clear all mock users"* and *"clear mock tournaments"*. Its own author read the titles,
believed them, wrote the whole trailing section off as cleanup, and diagnosed the wrong cause of a
failure in a spec they had written. **Teardown-sounding titles on load-bearing steps are the worst
case**, because the convention that `After` is cleanup is exactly what makes the lie credible.

One file per method, an array, one entry per saved test — and the `specs/` folder sits **beside the
service it belongs to**, never at the repo root.

## 3.5 · Prove the spec can FAIL — delete the guard, ninety seconds

**"It would fail if the work regressed" is not a judgment, it is a procedure, and without the
procedure it gets skipped.** Do not reach for the old behaviour — **create it:**

1. Delete the guard, the branch or the line the spec exists to protect.
2. Run the spec. Watch **the specific step** go red — not the suite, that step.
3. Restore it. Run again, green.

**And the payoff is not theoretical.** Done five times in one session on real work, one guard
came out and the spec produced **no error at all** — the assertion had been passing without proving
anything was enforced. Nothing short of this finds that class of hole.

**So: GREEN ON THE FIRST RUN IS A SMELL.** A spec that passes before you have ever seen it fail has
told you nothing yet. It is not finished; it is unproven.

## 4 · Which of the three shapes this work wants

Cheapest to the system first, and **say in the account which one you chose and why**.

**Choose by OWNERSHIP — §4.5 — and nothing else.** Both artifacts are one engine: a block's text
compiles into the same evaluation shape a saved spec's JSON carries, and any validator the authoring
picker offers can be named in a block directly (`✓ results.tags includes "forum"`,
`✓ results.items lengthEquals 3`). Which assertions you need does not bear on the choice.

| the work | the shape | because |
|---|---|---|
| changed what an existing method does | **edit its spec** — change the entry that is now wrong, or add one entry to that method's file under `<Service>/specs/tests/` | the file covering that method is where its new case belongs; a second file for one more assertion is the drifting-copy failure in miniature |
| added something nothing watches | **a new saved spec** | it would otherwise go unwatched, which is what pays for the suite growing |
| asserted a SEQUENCE — this, then this, and now this is true | **a `:::run` block** in the document where the question was asked | a sequence has no namespace to live at, and §4.5 is the whole reason |

**THIS TABLE APPLIES AT CORRECTION TIME TOO — and not every claim needs a NEW test.** A spec can
be an existing test, a test you edited, or a new one (his words), so when you are REPLACING a
failed proof: first ask whether a saved spec already owns the door it walks — the fix is usually
an ENTRY in that file, riding the world its `Before` already builds, not a new artifact beside
it. And a claim is often already proven by a spec that exists for other reasons; then the whole
correction is pointing the chip at it. Minting a fresh file per corrected claim is the
drifting-copy failure arriving through the correction door.

## 4.5 · A method's contract is finite; a sequence's is not

That is the line between the two artifacts, and it is what decides which one you reach for.

**Both carry sequences — that is not what separates them.** The best saved specs here ARE sequences:
a spec signs up a real user in `Before` so that `Main` can assert on `Tournaments.add`. The difference
is what the sequence SERVES. In a saved spec the sequence is scaffolding in service of one namespace's
contract; in a run block the sequence IS the subject, and there is no single method it is about.

**You can enumerate a method's inputs and outputs.** The good specs here do: one `CLI.probe` file
carries thirteen cases — bad namespace format, unknown service, ambiguous namespace answered with the
choices rather than a silent guess — each with its own expected answer. That set is finite, it IS the
contract, and it belongs at the method's namespace so the change loop finds it whether or not anybody
remembered it today.

**You cannot enumerate the orders things can happen in.** So sequences are not saved exhaustively;
they are ASSEMBLED where the question gets asked. `use: <saved action>` is the tell — a run block
pulls in pieces that already carry their own contracts as steps, which makes it a composition of
tested things rather than a cheaper test of untested ones.

| what you are asserting | where it goes |
|---|---|
| this method, across its inputs and its failures | a **saved spec at its namespace** — bound to the thing it is about, so the change loop finds it by address |
| this, whatever it is — an order of calls, a mix of services, something with no single owner | a **`:::run` block where the claim is written**, because there is no namespace to file it under |
| this order broke, and here is the proof it is fixed | **both** — the run block in the gap reproduces the break; the saved spec carries the contract the fix established |

**AND LIFETIME DECIDES TOO, which the subject question alone misses: A RUN BLOCK LIVES AND DIES WITH
ITS DOCUMENT.** A `:::run` in a report retiring at `retain=30d` is a proof with an expiry date
nobody chose — the janitor takes the document and the contract goes with it. A saved spec is a file
in the repo at the method's namespace, found by the change loop forever. A contract that must
outlive the conversation is a saved spec, or its document is `retain=permanent`.

**The difference is the SUBJECT, and the question that settles it is: WHICH METHOD IS THE SUBJECT?**
Name one and the spec goes at that namespace however many steps it takes. **Length is not the test;
ownership is.** Find yourself naming three and it is a sequence, and it belongs in the document
making the claim. That is why gaps reach for run blocks: a gap is not about one method, it is about
whatever broke.

## 5 · Run it, and report what the number covers

**YOU RUN IT. A SPEC YOU LEFT FOR SOMEBODY ELSE TO PRESS IS NOT EVIDENCE YET.** Two doors, and both
are yours:

- a saved spec — `runTests`, or `systemview test <projectCode> <Module>.<method>` from a terminal.
- **a document's specs — `runProofs({projectCode, document})`**, which collects the `:::run` blocks
  AND the `::test` chips living in an RFC, arc, plan, gap or report and runs them, results in the
  same shape `runTests` gives. Scope it with `document`, `objective`, `arc`, or none for the whole
  project; `dryRun` lists what WOULD run, and it names any spec it could not build rather than
  dropping it. A `:::cmd` is never collected — it can run anything at any level, so it asserts no
  contract; and a headless pass would execute shell nobody pressed.

Then put the result in the account **with its scope**. A green suite is evidence only about what it
covers, and the sentence that makes a report believable is the one saying what it does not: *"the
suite passed and that number says nothing about this change, because no suite renders this
component."*

Three environment facts that each cost an hour if you meet them cold:

- **FIND THE FIRST FAILING STEP BEFORE YOU BELIEVE ANY RED.** The commonest bad half-hour is a wall
  of failures about the subject that are all downstream of a `Before` that quietly failed, so the
  subject was never called. A red that misdirects is worse than a red, and the only defence is
  reading upward first.
- **Every field coming back `undefined` means the method never ran** — a missing fixture, not twenty
  broken assertions. Return the precondition as a field (`{ fixturesRunning: false, why: "…" }`) and
  assert on it, so a red says which fixture and what to run.
- **Never write a step that can block forever, and know which runner you are under** — the hub
  engine (runTests/runProofs/MCP) deadlines every test at 60s (raise one spec with `timeoutMs`, the
  run with `SV_TEST_TIMEOUT_MS`); the CLI has no deadline, so a hang there eats the whole run with
  no failing line. A hub timeout is a clock, not a hang — a bounded-but-slow step needs its
  `timeoutMs` said, or one runner reports it broken forever (measured, buAPI 2026-12-26).

## Done when

- The card's `report=spec` is the requirement being satisfied — read, not invented
- **The probe is all real calls** — the identities that matter to the claim signed up and in
  through real doors; facilitator help only built or cleared the world, and no assertion reads a
  facilitator's answer; anything that looked impossible was checked against an existing spec before
  being declared a limit
- Anything that genuinely had no door (not a service) got one wrapped as `Test.<Module>.<method>`,
  the door doing only transcription
- The method was PROBED and the assertions are written against its real shape
- **The step titles read as the procedure** — somebody who never opens the file learns how the
  system is used from the list alone
- **A stranger could judge it without the code** — titles state what is proven, world-help steps
  are labeled *(world)* / *(measuring read)*, and nothing about the spec requires opening the
  implementation to know what it checks
- The shape is chosen from §4 and its reason is in the account
- **It has been SEEN to fail** — §3.5's delete-the-guard pass went red on the specific step
- **YOU ran it**, and the result is reported with what it does not cover
