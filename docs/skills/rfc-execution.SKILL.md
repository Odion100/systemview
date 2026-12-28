---
name: rfc-execution
description: Execute an APPROVED RFC end to end — one sourced run that reads the RFC, lands its slices in order, walks its claims with marks, leaves proofs on the load-bearing ones, and closes with a dated STATUS. Use it the moment an approved RFC is handed to you to build ("execute RFC-075", "build what we approved", "go do the RFC"), and for the check pass on an RFC whose build just landed. Do NOT use it to WRITE or converge an RFC — that is rfc-authoring; this one starts where the verdict already exists. A claim's proof is this skill's; BUStudio's rendered-pixel proof documents are proof-authoring's.
---

# Executing an RFC

An RFC's execution had no procedure and no run, and that is exactly why work died at slice
boundaries: slices rode general work, the claims walk happened when somebody remembered, and "I did
slice one" looked like an ending. This skill is the missing half rfc-authoring names at its own §7:
one sourced run per RFC, from verdict to STATUS. The run is also what the idle nudge keeps alive —
an agent that stops mid-list with the run open gets pointed back at it.

## Executing this skill

**The worklist is how this skill starts, advances and finishes.** Not a log written afterwards: the
system reads the list to know whether the procedure was followed, and this skill is complete when
every item on it is done — nothing else marks it complete.

1. **Before step 1**, put your plan for this run on the worklist with `source: "skill:rfc-execution"` —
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

## 1 · The verdict is the gate

Open the RFC and read the whole thing — the design, the slices AND THEIR ORDERING REASONS, the
what-this-does-NOT-add, the approval block. Then check the gate:

- **`verdict=approved` on its approval block, or the human's explicit go in this conversation.** No
  verdict means draft, and building from a draft is building from your own opinion with a
  document-shaped alibi. Stop and say so.
- **The document is registered** (`::rfc{id=…}` leaf, a row in `~/.autobot/documents.json`) — your
  claim marks fire to the document's audience only if the registry knows it. An unregistered RFC
  gets its leaf first, and you write it — a document registers by carrying its leaf and being
  saved, never by a verb. (The right-click menu is the human's way to the same thing.)
- **A claims list exists.** If the verdict is in and the claims are not, extract them now —
  rfc-authoring §5 is the procedure and the claims chapter (`context("what is a claim in an RFC")`)
  is the definition. Claims before building, because they are what "done" will mean.

**AND READ THE TWO CHAPTERS THAT DECIDE WHERE CODE GOES — `how-we-work/code.md` and
`how-we-work/systemlynx.md`, both of them, whole, before the first slice.** Not a retrieval, not a
chunk: the files, at
`~/Systemly/systemview/docs/how-we-work/` — named with their path because a pointer somebody has to
go hunting for is one they will answer from memory instead. They are short (9KB and 12KB) and they
are the only things in this procedure that can contradict the document you are about to build from.

**Because an APPROVED RFC can carry a wrong architectural instruction, and a verdict does not make it
right.** The gate above proves somebody agreed to the design; it proves nothing about whether the
design puts code in the right place. An executor who reads only the RFC has no second opinion on
that — the document is the only voice in the room, and it is the voice most likely to be wrong in
exactly the way that is expensive to undo.

**Measured, and it is why this step exists rather than being advice.** An approved RFC's §10 told its
executor to put a per-game live subscription into the browser's GLOBAL event listener, citing the
app's own recorder as the precedent — while that recorder subscribes inside its page and the app's
global listener does not mention plays at all. The section cited the right line and concluded the
opposite from it. `code.md` names that error directly (a file born shared: one consumer, a depth no
second consumer paid for) and `systemlynx.md` names the question it skipped (never whether to build
a channel — *which event, on which module*). Reading them caught it before a line was written; not
reading them would have shipped a socket leak on every navigation and a design nobody could explain
six months later.

**If a chapter and the RFC disagree, that is a FINDING and the chapter is the stronger voice.** Say
so, correct the RFC in the open, and build the corrected thing — the design was argued by people who
could not see this code. A document edited in daylight is how the next executor inherits the
correction instead of the error.

## 2 · Land the slices, in the RFC's order, to completion

The slices and their order are the approved design — the ordering reasons are in the text, and
re-deriving a "better" order is re-arguing a settled argument. Build each slice whole:

- **The entire work, not slice one.** A slice boundary is a checkpoint, never a stopping place: do
  not stop to report, do not offer a commit, do not declare partial victory. The run ends when the
  STATUS heading is written, and commits belong to the human after HE verifies.
- **Verify as you land** — run the tests the slice touches, run the thing itself. A slice handed
  forward unverified poisons every claim that depends on it. **By the agent that landed it**, because
  nobody else knows what the slice touched, and **scoped to what you touched** rather than everything.
  How a project packages that is the project's own business and not something to assume: SystemView
  has one composite script, buAPI deliberately has none and runs by namespace. The depth is
  `how-we-work/work-in-flight.md` — `context("verify what you landed before you call it done")` —
  and it is a pointer rather than a fourth required read, because the instruction above is the whole
  decision and the chapter is the reasoning behind it.
- **Change only what the RFC decided.** Adjacent cleanup nobody approved is a second change hiding
  inside the first; the what-this-does-NOT-add section is binding.
- **Blocked is a finding, not an ending.** A slice that cannot land records WHY on the worklist and
  the run moves to what can — and if nothing can, the run says what it is waiting on and from whom.

**IF THE SLICE CROSSES A WIRE, IT SHOULD BE A SERVICE MODULE — and if it does not, leave it alone.**
That is the whole test, and it is narrow on purpose. (`how-we-work/systemlynx.md` is the canonical
statement and wins on any disagreement with what follows; §1 already had you read it.) Does this code do client↔server communication:
browser to hub, shell to hub, process to process? Then it belongs at a module on a SystemLynx
service, because that communication IS the problem the framework exists to solve once. An Express
route, a hand-rolled `fetch`, a reimplemented wire protocol — each is that problem solved again,
locally, so a fix in the framework reaches nobody.

**Code called DIRECTLY — in-process, no wire — is not a candidate, and wrapping it for testing is the
right answer.** Which rung that wrapper sits on is `spec-authoring`'s call. The failure to guard
against here is the inverse of the one above and it reads as diligence: hunting a namespace for a
plain in-process function, and inventing a service to hold it. A low rung on direct code is not a
finding. A low rung on something that already crosses a wire is.

**Ask it on both sides of the wire.** Publishing at a namespace while every caller still hand-rolls
HTTP has moved the problem, not solved it — and the tell is in the CALLER, so it never shows up while
you are reading the service. Measured on RFC-078: a capability shipped as a route left three callers
hand-rolling `fetch`, each with its own URL building, its own query encoding, and its own ladder of
what a down hub, a 404 and a junk shape mean — a degradation ladder hand-written and pinned seven
ways in tests, when reconnect, failover and response-marker validation are what a SystemLynx client
already does.

The convention was already recorded before any of that was written — `context("call SystemLynx
services via the client, never hand-rolled HTTP")` — which is the second lesson: a thing the store
answers is not a thing to derive from source.

## 3 · Walk the claims — mark, then prove

After the slices, walk the claims list in order. Every claim gets ONE of three marks written onto
its block (the window press for him, `mcp__systemview__mark` for an agent):

- **met** — `state=met by=<projectCode> at=<ms> note="what was done and what was seen"`. Your mark
  carries a statement or it is not a mark: `by=` without `note=` counts as unchecked, and the verb
  refuses it.
- **not met** — `state=unmet … note="what happens instead"`. The valuable outcome. Never soften it.
- **unchecked** — untouched, with the reason said in the report. Honest, and never the same as met.

**Then the proofs, on the load-bearing marks — verify, mark, THEN prove.** Where your mark will be
doubted in three months, fold the distilled one-press check into the claim — grow `::claim` to
`:::claim` with result blocks as its body, which is an edit to the document and nothing else. (The
right-click *add a proof* menu is the human's way to the same thing.) The sequence, shapes and
approach are the claims chapter's — `context("how do I leave a proof on a claim")`.

**EVERY CLAIM CARRIES A PROOF INSIDE ITSELF, OR IT IS NOT MET.** This is not advice and it is not
earned — it is the CONDITION the state is derived from, and the host enforces it: `met` counts a
claim only when it is marked met *and* `::::claim` has evidence in its body. Mark all forty and
embed nothing and the row reads `met: 0, unproved: 40`. There is no version of this you can talk
past, which is deliberate — see below for why.

**`kind=` decides WHICH proof is owed, never WHETHER one is:**

| | owes | because |
|---|---|---|
| **contractual** (the default, silence included) | a **spec** — `::test` or `:::run` ONLY | these assert the contract at the level the claim is about |
| **behavioural** | a **`:::cmd`**, or a spec, which is stronger | something programmatic answers it, but a person has to run it |
| **experiential** | **shown** evidence — `::image`, `::file`, `::diff`, `::logs`, `::branch` | the human's eye settles it; nothing re-runs it, and a picture is still evidence |

**THE LINE BETWEEN THE FIRST TWO IS LEVEL OF CONTRACT**, and it is why they are separate kinds. A
`::test` asserts the published SURFACE — the highest level of contract, the thing the claim is
about, and what SystemLynx exists for. A command line can run anything — a unit test, a grep, a
script — and makes no statement about which level it exercised.

So a `:::cmd` proves a BEHAVIOURAL claim and leaves a CONTRACTUAL one unproved — which is what the
declaration settles, because an undeclared claim resting on a cmd otherwise reads met and `no spec`
at the same time and nothing can resolve it. **Contractual supersedes behavioural**, so a spec
always resolves a behavioural claim — declaring down is allowed, claiming up is what the strict
default prevents.

The declaration exempts the SPEC, never the proof. A contractual claim backed only by a screenshot
is `unproved`, and an experiential claim with an empty body is too.

**The spec can be an existing test, a test you edited, or a new one** — his words. Nothing requires
it to be written fresh; it requires it to be *in the claim*, pressable, where the next reader stands.
**How you write that spec is `spec-authoring`'s** — which door to press, when to wrap a method that
has none, which rung of purity the check sits on, and whether to extend a test that runs or write a
new one. This skill says a claim owes a spec; that skill says how the spec is built. **INVOKE it —
the Skill, off disk, not from memory — the MOMENT a mark needs evidence, BEFORE you write a line of
proof.** Hand-rolling a `:::cmd` that shells out to a jest file or a node script is the failure
spec-authoring exists to prevent: a `:::cmd` leaves a CONTRACTUAL claim `unproved`, and a
window-or-browser check that seems to have "no loop-addressable door" is the exact case the skill
answers — by WRAPPING one as `Test.<Module>.<method>` on the project's hosted test service (three
lines, not a limitation to accept), so the proof becomes a real `::test`/`:::run` the loop re-runs.
Measured 2026-12-01: three contractual claims (RFC-080) were marked met on hand-rolled `:::cmd`
proofs because this was read as prose and skipped — the window-jest-isn't-addressable "limit" was
never a limit, it was a door nobody wrapped.

**The proof is EMBEDDED in the claim, and met is DERIVED.** A mark with nothing in its own fold
reads unproved — the host counts it, there is nothing to remember and nothing to honour. **And a
proof answers two different obligations, not a menu**: the LIVING SPEC — a
SystemLynx test capturing the contract and the implementation walk, re-running and going red on its
own (buAPI's `specs/tests/` is the model; the runner already exists) — and REVIEW FACILITATION, the
screenshot/link/cmd that makes the human's check easy now. The strong fold carries both; where the
claim's altitude has no live door, the reviewer half plus a pinned case is the honest proof — never
fake the spec shape. The living spec is YOURS to write — the executor's, part of taking the work on
— and the reviewer owes it nothing: their signature rides whatever proof serves them. A contract
that outlives the RFC goes in the spec library as a FILE, the fold carrying `::test` pointed at it;
`:::run` is the narrow case — a walk that only means anything as this claim's verification.

**THE CLAIM ALREADY SAYS WHICH IT OWES** — and silence says contractual, the strictest, so a claim
that declared nothing owes a spec. You do not get to reclassify at proof time: changing a pressed
claim's `kind=` is a visible edit to an approved contract, which is exactly what makes it reviewable
rather than a quiet downgrade when the proof turns out inconvenient. The bar reports it
(`N/M spec'd`, counted over the contractual claims alone), and a contractual claim you mark met with
nothing addressable behind it wears `no spec` on its own row.

**Which block a check becomes — `::test` or `:::run` — is `spec-authoring`'s decision, not this
skill's.** What this skill owns is RUNNING them: `runProofs({projectCode, document})` collects a
document's `:::run` blocks and `::test` chips and runs them headless — scope it with `document`,
`objective`, `arc`, or none for the whole project; `dryRun` lists what would run. Walking a built
RFC's claims starts there: one call answers every spec the document carries, in the same shape
`runTests` gives. (`context("where does a living spec live")` for the routes — SystemLynx hosts the OBJECT you
already have, so there is usually no harness to write; `context("how do I write a saved test")` for
the spec's own format, which is written down and must not be re-derived from source.) **A claim
about what a WINDOW renders is not exempt** — the shell serves a read-only door onto the live page,
so "I cannot test a render" is an answer that stopped being true: `context("how do I check what the
window actually rendered")`. A proof-writing SUBAGENT is permitted, never required: brief it with the
claim, its mark, its note, the chapter's approach section and the project's doors — never tools alone,
or it writes harness-shaped proofs instead of doors — and have it REPORT the rung it had to settle
for, because a subject with no namespace is a fact about the build that the executor needs back.
**AND RUN THE PROOF AFTER THE LAST COMMIT THAT TOUCHES WHAT IT READS, not after the one that wrote
it.** A proof embedded in a claim is re-read far more often than it is re-run, and a later slice in
the same RFC is exactly what breaks it — the commit that fixes the thing the claim is about is also
the commit that renames what the check asserts against. Measured on RFC-65 §10: a slice moved a
subscription down one component, `state.game` became `game` and `prev.game` became `prev`, and two
source-level assertions went RED — including one of the three links a peer's countersignature
explicitly rested on. The claim read `met` and `proved` for a day, the reviewer read the file rather
than running it, and nothing in the document could have said otherwise. **Reading a check is not
running it**, on either side of a review.

A claim that RESISTS proving is a finding — it names
a missing observable, and that goes in the report as work, not as an excuse.

**Before the STATUS, get a SECOND OPINION on your own walk** — one blind subagent pass, briefed
with the claim statements and your marks' NOTES but not with your verdicts, asked which marks the
note does not actually support, what is ambiguous, what should be split, and what reads false on
its own. You are the party with an interest in every mark you just wrote. `context("a second
opinion")` for the procedure; it signs nothing, and you reconcile visibly in the document.

**HAND EVERY CLAIM YOU DO NOT OWN TO ITS OWNER, and tell them to run this same skill on it.** A
claim carrying `owner=<projectCode>` is theirs to build, to prove and to MARK — their mark, not
yours, and the document is not finished while you are standing on someone else's claim waiting for
it to resolve itself. You are the driver; dispatching is part of the walk. Send them the claim, the
document it lives in, and what the design commits them to, and say to run `rfc-execution` on it —
the owner's entry point is one claim, not a whole RFC.

**And if you were handed one claim rather than a document, you are that owner** — walk it, prove it,
mark it, and the parts of this skill about slices and the STATUS are not yours. The fire is the
other door: a claim naming you as owner reaches you whether or not anybody remembered to send it.

**Assign a reviewer where your own mark should not stand alone** — another AGENT, never a subagent:
`reviewers=<projectCode>` on the claim line. You built it, so on the load-bearing claims a peer's
unfilled badge should stand there until that agent independently signs — and naming one is telling
one (reviewers join the claim's fire audience). If the approved list came without reviewers, add
them where they are earned during the walk.

**Name a reviewer by STAKE, never at random.** A qualified-but-uninvolved agent is the wrong
reviewer: reading one claim forces them to swap in a whole world that is not theirs, their context
gets polluted with it, and a signature from someone who had to reconstruct the context to read the
claim is a weak signature. The right reviewer is someone the claim is ALREADY in the domain of —
and on a cross-project objective the dispatch hands you exactly that person: the provider named
under their project-code heading owns the half those claims cover, so reviewing them costs nothing
extra because it is already their work. Where no peer holds a stake, do NOT draft one in — a blind
subagent does the cheap omission-and-drift check (it signs nothing, §3), and the claim stands on its
proof. A reviewer badge is for a second MIND with a reason to be there, not a second opinion
conscripted to fill the slot.

## 4 · Close with STATUS, and report

**THE RFC CARRIES ITS OWN COMMIT RECORDS — that is the document saying back what built it.** Each
slice commits as it lands with a `Serves:` trailer naming what it served (commit → document), and
the RFC holds a `::commit{sha=}` record for it (document → commit). Both halves, because a commit
whose only back-link is a trailer is one you can only reach by grepping git log — and the RFC is
the durable artifact, so the walk-back belongs on it, not in a chat that scrolls away.

**The records sit WITH the claims they discharged, not in one pile at the bottom.** The design
already nests outward — a claim sits beside the design it checks — and the commit is the next ring:
it sits beside the claim it made checkable. A slice lands, its claims go met, and its commit folds
in right there, so the walk is local — design, the claim about it, the commit that built it, in one
place — instead of a stack of shas at STATUS you cross-reference back up.

**Each goes in a `:::details` fold**, because a slice can be several commits and a wall of shas
buries the claim the reader came for. The fold keeps the record on the document and out of the way:

```markdown
::claim[press the approval → every member hears it once]{id=c4 state=met by=you …}

:::details{summary="what built c4"}
::commit{sha=a1b2c3d}
::commit{sha=e4f5a6b}
:::
```

Then the dated heading at the end, the count derived, never typed:

```markdown
## STATUS — built 2026-10-26

::claims
```

Where a claim is not met, the STATUS text says which and what happens instead.

**THIS SKILL FILES NO REPORT DOCUMENT, and `report-authoring` is not invoked here.** A report exists
for work with no durable document behind it; an RFC execution has the RFC — its record is the STATUS
heading, the marked claims, and the folded commit records. A filed report would be a second copy,
drifting from the document that is actually read.

Then the account, in the CHAT: what landed per slice, the claims count as the document now derives
it, what you could not do or verify, and what (if anything) resists proving — conversation, not the
record, which is already on the RFC. What waits on him is the PUSH and the claims he marks with his
own eye, never the account of work that is already in the tree.

## Done when

- **`how-we-work/code.md` and `how-we-work/systemlynx.md` were both read, whole, before the first
  slice** — and where either disagreed with the RFC, the disagreement is a finding, said out loud,
  with the document corrected in the open rather than built around
- Every slice the RFC ordered is built and verified, or its blocker is named on the run
- Every claim carries met / not met, or its unchecked reason is in the report
- **Every spec this run wrote is POINTED AT by the claims it covers** — the mapping was made before
  the marks, and no claim rests on a note where a green assertion already existed
- The load-bearing marks carry proofs that run clean where they stand
- One dated `## STATUS` heading ends the file with `::claims` under it
- The report is delivered — and the worklist run is all-done, which is what closes it
