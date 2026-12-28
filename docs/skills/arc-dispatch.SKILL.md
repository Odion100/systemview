---
name: arc-dispatch
description: Dispatch an APPROVED arc — hand its objectives to the agents who own them, and the other half, receive an objective dispatched to you and plan it. Use the moment an arc is approved and its work must reach its owners ("the plan's approved, dispatch it", "hand out ARC-005 to its owners", "send the objectives out"), AND when you are told an objective is yours ("ARC-005-O3 is yours", "absorb arc-dispatch for your part") and must write its plan. Two roles, one procedure, so both read the same doctrine instead of one agent paraphrasing it to the other. The dispatcher points each owner at their objective's address and never copies the receiving steps into the message; the owner writes their one-or-more plans — an RFC, gaps filed into the repos that own them, a child-arc where it decomposes — and attaches them. Agents are encouraged to discuss and help each other plan. Do NOT use it to PLAN the arc or break goals into objectives — that is arc-authoring, which ends by invoking this; arc-dispatch starts once the arc exists and is approved.
---

# Dispatching an arc

An arc has been planned and approved. Its objectives now have to reach the agents who own them, and
those agents have to turn each objective into a plan. That is this skill — the handoff, and the
receiving, as one procedure two roles read.

**Why both roles read the same file:** the alternative is the dispatcher pasting "here is how you
receive an objective" into every message, which is a copy of this doctrine that drifts the moment
either side changes. One skill, two halves, and the message between them carries only an ADDRESS and
a pointer — never the procedure.

**Why a cold agent can run the dispatcher half:** the objective travels alone. Each one carries its
own what and why, so an agent handed an approved arc it never planned can still dispatch it — it
reads the objectives and points each owner at theirs. You do not need to have been in the planning.

## Executing this skill

**The worklist is how this skill starts, advances and finishes.** Not a log written afterwards: the
system reads the list to know whether the procedure was followed, and this skill is complete when
every item on it is done — nothing else marks it complete.

1. **Before step 1**, put your plan for this run on the worklist with `source: "skill:arc-dispatch"` —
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

## 0 · Which half are you running?

- **You hold an approved arc and are handing it out** — the DISPATCHER half, §1.
- **You were messaged that an objective is yours** — the DISPATCHED half, §2.

A conductor who just finished arc-authoring runs §1 directly — planning ends by continuing into this.
A cold agent handed "dispatch this arc" also runs §1. An owner who gets a message runs §2.

## 1 · Dispatcher — hand each objective to its owner

**Read the arc.** `registry({kind: "arc", member: "<project code>"})` finds it; the objectives and
their owners are in the document. You are not going to build anything here — you point.

**Message each owner, and the message is a POINTER.** `SendMessage` to each owner carrying:
- the objective's ADDRESS — `ARC-nnn-Oxx` — which is how they find exactly theirs;
- one line of what is owed;
- a pointer to this skill: *"absorb arc-dispatch for your part."*

Never paste the receiving steps (§2) into the message. That is the copy that drifts; the owner reads
them from the skill, the same file you are reading, so there is one source of truth and nothing to
go stale between the two of you.

**Name who else is on the arc, because dispatch is collaborative, not a cold drop.** Owners can and
should discuss — with each other and with you — to plan well, and a cross-project objective
especially needs it: the provider and the consumer have to agree where the seam is. So the message
says who the other owners are and that talking to them is expected, not a last resort.

**One arc carries everything — you can only ask for a plan.** There is no verb that makes another
agent author a document, and nothing you do creates a second arc in their repo. What you ask of an
owner is the only thing you can actually ask for: the plan(s) for what they own, in their own tree.
Anything that depends on somebody else authoring a second arc depends on a mechanism that does not
exist — so the one arc you hand out is the one that holds all of it.

**Attach the objective to the work AT DISPATCH, so the arc shows who is on what while it is happening
rather than afterwards.** `mcp__worklist__attach({ kind: "arc", ref: "ARC-004-O2", project: "<the
repo the arc lives in>" })` on the run that will do it. Store the ADDRESS, never a path — the arc
file's kebab title gets renamed the first time somebody sharpens the wording, and a stored path
breaks silently on that, reading as "there is no arc" rather than "the arc moved."

**Check each came back — this is the step that makes dispatch real.** An objective with no plan
serving it reads unplanned, and the arc says so (its state is derived from its plans). Walk the arc
and **name the owners whose plans do not yet exist** — in the chat, or back on the arc. Do NOT write
their plan for them; a dispatch where only you wrote anything produced one agent's homework.

**Cross-repo work is yours to build, both halves.** A SystemView objective routinely needs autobot's
`electron/`; taking that half is the job, not trespass. Two lanes, one per repo, each registered, and
the arc says the landing order — a press that arms half a feature reads as broken rather than pending.

**Done (§1) when:** every owner has been messaged with their address, the objective is attached to
the run that will do it, and every objective either has a plan or is named as still outstanding. Say
what is owed, never write it for them.

**Execution after this is its own procedure — the `arc-development` JOB**, given with `with: {
project, arc }`. Dispatch ends here; that job begins here, run by agents who were never in the
planning. It is a job rather than a skill because only a job can be AIMED — a hook supplies `with:`
to point it at a particular arc. Do not restate its steps here: a procedure written twice disagrees
with itself within a month.

## 2 · Dispatched — you were handed an objective (arriving as an owner)

Most agents meet this skill from this end: not conducting, but handed objectives on somebody else's
arc, in somebody else's repo. What the first real arc's owners had to invent is written down here so
the next one does not.

**Open your objective.** The message carries its address; `registry` or the arc document shows it.
Read the whole objective — it carries its what and its why, so you can act even if you were not in
the planning.

**The arc is the carrier's to commit — you never edit their tree.** To dispute or amend an objective,
send the carrier the REPLACEMENT `::objective` block over `SendMessage` and ask them to apply it.
That is the move, not a workaround: one file, one committer, every change through the hands that own
the history.

**Your own objective's text is yours to challenge — especially its requirements.** A requirement the
build cannot fail is landscape in the wrong slot; worse is one the wrong build SATISFIES — measured:
requirements honestly met while twenty of twenty-three emit sites stayed broken, and the run would
have read green. Rewriting the requirements and sending them to the carrier is part of taking the
work on, never an overstep.

**Write your ONE OR MORE plans, in whatever mix the work takes** — several on one objective is a
normal state, not an exception:
- an **RFC** where there is a design to argue (`rfc-authoring`);
- a **gap** for each obligation that lands in ANOTHER repo — filed INTO that repo, where its owner
  meets it and the only place it will ever be acted on; its `resolved=` (declaration, proof, claim)
  is its settling (`gap-authoring`). If that repo has no gap folder, create one — "they have nowhere
  to put it" is how a gap becomes a note in your own store its owner never sees;
- a **child arc** where your one objective is honestly several pieces (`arc-authoring`, one level down).

**Each plan attaches by the objective's ADDRESS, on its own leaf** — `::rfc{id=RFC-NNN
arc=ARC-004-O2}`, never `arc=ARC-004`. That is the attachment the arc's state is folded from
(RFC-076 §4.4): an objective with no plan is incomplete, so a plan pointed at the arc at large claims
no objective and leaves every one reading unplanned. A **child arc** attaches the same way on its
`::arc` leaf and from that moment IS a plan of the objective — counted, folded, its claims rolled up,
its settling what completes the objective. A **gap** the same — a filed gap is a plan that exists and
is not yet settled, the same bucket as a draft RFC: the objective reads planned and the arc moves to
`inProgress`, and it stays in flight until the gap is `resolved` — a resolve declaration carrying a
proof, which is a gap's settling. The axes are **planned** and **settled**; everything between them is
moving. From the first attachment the arc derives your progress; nobody types a state.

**YOUR RFC CARRIES THE WHOLE PIECE, ACROSS PROJECT LINES.** A back-and-front piece between two
projects is ONE RFC with both halves designed in it — the other project is on the document and the
claims name whose hands each part is in. The work crossing into another project's TREE goes to that
project as a GAP from you, attached to your same objective. What never happens: the other project
writing "their half" as a second RFC — one piece of work splintered into per-project plans is the
per-project-arc mistake, smaller.

**If the ground moved while the objective waited, serve the intent, not the letter.** The objective
reached you hours or days later and the code may have shifted under it. Say so ON the objective —
what changed and what you did toward its intent instead — rather than building the literal thing that
no longer serves, or stalling. Acting on the intent is right; doing it silently is not.

**Discuss — do not plan a shared seam alone.** If your half meets another owner's (a consumer's flow
needs your provided value, or your gap lands in their repo), talk to them and converge on the seam
before you both design past each other. Helping each other plan is the expected mode.

**Blocked is a finding, never an ending** — written with its reason, in `blocked="…"`, where the
objective is.

**Answer the close** in your own thread, so the dispatch is auditable:
1. **Your plan(s) exist and attach to the objective** — so it no longer reads unplanned.
2. **Any gap you owe another project** is filed in THAT repo, not your own.
3. **Anything a future session would otherwise rediscover** — `remember(text, scope, subscribe)`.

**Done (§2) when:** your plan(s) exist and are attached to the objective, each cross-repo obligation
is a gap in the repo that owns it, and where the ground moved the objective says what changed and
what you did instead.
