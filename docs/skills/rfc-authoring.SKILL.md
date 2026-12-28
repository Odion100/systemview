---
name: rfc-authoring
description: Write, draft, number or revise an RFC — use this ALWAYS when one is being written, including for a short ask like "write up an rfc for this", "this design is settled, write it down as an rfc", or "write it up as a design doc". An RFC here is not a free-form design document: it has a required shape — the objective, the problem as what it costs now, implementation detail, slices in landing order, and a verdict block naming what approving commits to and the piece most worth rejecting — one written without this comes out missing the parts that make it checkable later. Also use it when someone asks for the implementation detail worked out before anybody builds, and when work has landed and somebody needs to confirm it does what the RFC said it would. It ENDS AT THE VERDICT: do NOT use it to write the CLAIMS, their own step once the press lands (claim-authoring), or to break work into owned objectives and dispatch them (arc-authoring). An arc is who builds what; an RFC is how it gets built.
---

# Writing an RFC

An RFC is the record of a decision about how something will be built: written before the code,
argued until settled, approved with a press, and then reduced to **claims** — statements somebody
can walk afterwards to find out whether the thing does what was agreed.

That last part is the reason this skill exists. From experience: RFCs piled up with verdicts on
few and almost none saying anywhere whether they were built — the ones that did spelled it three
different ways, some carrying both a `STATUS — built` and a `STATUS (original) — not built`. Every
one invented by whoever happened to remember. Approved designs that cannot tell a reader whether
they exist.

**The definition of a claim is not in this file.** It lives in the `how-we-work` corpus and is
retrieved — `context("what is a claim in an RFC and how do I write one")` — because every agent
reading *any* RFC needs it and only the author of one needs this procedure. One definition, or it
drifts into two.

## Executing this skill

**The worklist is how this skill starts, advances and finishes.** Not a log written afterwards: the
system reads the list to know whether the procedure was followed, and this skill is complete when
every item on it is done — nothing else marks it complete.

1. **Before step 1**, put your plan for this run on the worklist with `source: "skill:rfc-authoring"` —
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

## 1 · Check it is an RFC, and that it is not already written

Two checks before a word of design — and the registry aims both, because a document is an RFC by
its leaf, never by its folder (RFC-073). Listing a directory answers only for the RFCs that happen
to live there; the first one registered from somewhere else mints a duplicate number or a duplicate
design.

```js
registry({ kind: "rfc" })                                          // every RFC the system knows — max id + 1 is the next free number
context("<the subject, as a question>", { corpus: "<project>-doc-registry:rfcs" })  // a design may already exist — by MEANING, because a duplicate is never worded like the new ask
```

The corpus is the registry embedded, so it searches exactly the documents the system counts;
grep stays the tool for an exact symbol, never for "has this been designed".

An existing RFC on the subject is **amended or superseded, never duplicated** — two documents for
one design is two sources drifting. And a DECLINED one is a dead draft, not a quarry: the verdict
on its approval was a decision, so do not mine it, do not cite it, and do not build from it — a
duplicate of a declined design re-argues a settled no.

**And BEFORE the shape test, the authorization test: is this work already COMMISSIONED?** Work
arriving with his press behind it ("I approve this setup. You guys can just do it") executes
DIRECTLY — the planning decisions are the design record, and an RFC on top re-gates work he already
authorized, turning his approval into another press for him. His correction, with heat, 2026-12-11:
*"You're under a misconception that everything has to go through a fucking RFC… ask for a task
list, do a task list."* An RFC is for a design that still needs ARGUING before any authorization
exists — measured cost of getting this wrong: RFC-086, written for an already-commissioned feature,
deleted the same day, and it soured a legitimate RFC beside it.

Then the test that decides whether this is an RFC at all: **implementation detail.** Files, shapes,
the algorithm, the order things land in. A document that argues a position without committing to
how it is built is a report wearing an RFC's number — *"might as well have stayed a report… no
choices of exactly this sort of implementation."* If the mechanism is still open, you are at step 2
and the file does not exist yet.

## 2 · Converge in a planning report — the RFC records what settled there

**RFC authoring starts with a planning report, just like planning.** The capture practice is the
doctrine's — `context("capturing what lands in a planning document")`: one block per concept, the
body is the argument, the state written in the capture, his press the override. The forks still
open inside a landing nest as `:::question` blocks INSIDE its decision block — one or several, each
a pick living with the concept it belongs to, and answering them is what finishes the block. The RFC is written **from** a
discussion, not instead of one, and the discussion lives in a document: `::report{as=planning}`,
the argument in its sections, what lands captured as `::decision` blocks where it lands. The chat
is for answering; a choice that leaves a record is made in the report — an argument that lived in
the chat scrolls away and the RFC then asserts conclusions nobody can walk back to.

**Members only when updates should flow — most planning reports need none.**

**If the argument already lives in a planning document, that one serves** — an RFC coming out of an
arc meeting points at the meeting; opening a second report to re-house a settled discussion is two
copies of one argument. And a DRAFT parked on his ask so an idea is not forgotten is upstream of
this procedure — the report is owed when the arguing starts, not when the stub is written.

Two things to come out of the report, because the file needs both and neither can be invented
later:

- **the mechanism**, concretely enough to name files;
- **what would make this wrong** — the choice everything else rests on. That sentence goes in the
  approval block, and it is what turns a press into a decision instead of a formality.

**The report links down to the RFC at close** — `ARC →` is a meeting's ending for an arc; a plan
section that became an RFC says so the same way, so the proceedings and the design can reach each
other.

## 3 · Write the file

`RFCs/RFC-NNN-kebab-title.md`, next free number. Title says what becomes true, not what the document
is about.

**It opens with its registration leaf** — `::rfc{id=RFC-NNN arc=ARC-nnn-Ox}` on a line under the title
(`arc=` only when it serves one). **`arc=` names the OBJECTIVE, not the arc** (RFC-076 §4.4): the
address is `ARC-004-O2`, because "which objective does this plan serve" is the question an arc's own
state is folded from — an objective with no plan is incomplete, so a plan attached to the arc at
large claims no objective and counts for nothing. The arc-only form still registers and still
reads; it just plans nothing, visibly. The leaf is what MAKES it an RFC: saving the file registers it,
the band lists it off the registry, and its approval fires to the document's audience when the
verdict lands. The folder stopped meaning anything (RFC-073).

**`::claims` — the progress bar — goes directly under the leaf**, where the reader lands, so the
document's state (met / not met / unchecked) is the first thing seen rather than found by scrolling.
It recounts every `::claim` block wherever they sit, derived and stored nowhere.

**DO NOT NARRATE THE DOCUMENT. An RFC states the plan; it does not explain itself.** This skill is
written the opposite way — dense, every instruction trailed by its reason — because its reader is
deciding how to act. An RFC's reader is deciding whether to approve, and then how to build. Imitating
this file's register is nearly automatic and it is the wrong one: measured across fifteen RFCs by six
agents, 258 lines of commentary about the writing sat where the mechanism belonged.

So no "what this section arbitrates later", no "this document's operational intent", no "worth
stating plainly, because", no "named rather than hidden", no sentence whose subject is the document.
A bit of intro — the objective — then what is broken, what gets built, in what order, and what
breaks if it is wrong. If a sentence would survive being moved into any other RFC, it is about
writing rather than about this plan, and it goes.

Sections, each earning its place:

- **THE OBJECTIVE, FIRST — what is being SOUGHT, never how it is reached.** His ruling:
  *"when we're working on an arc, the RFC comes from an objective. When we just work on the RFC
  alone, we gotta come up with our own objectives… the objectives that are being sought should be
  placed at the top of the RFC. That way as we change the spec underneath, at least we know that
  we're still accomplishing the objective."*

  On an arc it comes FROM the arc's objective — `arc=ARC-004-O2` on the leaf already names which, so
  the section restates that objective rather than inventing a parallel one. Standing alone, you write
  it, and it is yours to get right.

  **Keep it to the aim. Do not write the philosophy in.** The objective is the one thing that does
  not move; while it holds, the prose, the spec and the functionality are all free to change toward
  it, and when code drifts the claim is authoritative. That is true of every RFC, so no RFC states
  it — a document that opens by explaining how it should be read has spent its first screen on
  nothing a reader needed.

  **THE FAILURE THIS SECTION FAILS BY IS WRITING MEANS IN AS ENDS**, and it reads as diligence.
  Measured on RFC-078: its first objective was *"a judgment reaches the agent at the moment it is
  making the mistake"* — a mechanism the document had just invented, written in as an end and then
  used to argue the mechanism could not be removed. His correction: *"the judgment reaching the agent
  was not the objective… your objectives are too specific."* A design that writes its own means into
  its ends can never be rolled back, because every reversal reads as a betrayal of something.

  **The test, applied to every sentence before you keep it:** could this be built a completely
  different way and the sentence still be satisfied? If no, it is a mechanism — it belongs in the
  design, where it can be withdrawn.
- **The problem, as what it costs now.** Not "X is missing" — what goes wrong today, measured if you
  can measure it. This is the section still read a year later, and it is what an implementer falls
  back on when a slice turns out not to fit: a measured cost picks between two defensible ways to
  build §N, where a restatement of the goal cannot. So measure, and say nothing about the section's
  own role — a paragraph explaining what this part will later arbitrate is the commentary the voice
  rule above is about. `context("what is operational intent and where does it already live")`.
- **The design**, with the mechanism: the files, the shapes, the algorithm, what is derived and what
  is stored.
- **Slices** — what lands on its own, in order, and *why that order*. A slice that teaches agents to
  call verbs which do not exist yet is worse than one that stops early and says so, so dependencies
  go in the ordering and the reason goes in the text.
- **What this does NOT add.** The cheapest section to write and the one that stops scope being
  re-argued every time somebody reads the document.
- **The approval block**, last — and it is the FIRST of the THREE this file is born with: it
  approves the DESIGN. The second approves the CLAIMS; the third is the work manager's read of the
  DOCUMENT. Both are below.

```markdown
:::approval{ask="Approve RFC-NNN — <the thing in one line>?"}
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is §N. If <the alternative>, everything below it changes shape.
:::
```

**The press is on the DESIGN, not on a list.** You are backing the thing as argued in the prose, to
get it past draft — a first-level commitment, not a seal, because the spec goes on living (the
design can still move once claims are in play; which side moves is the adapt-to-each-other rule).
So the block does not re-enumerate the design as commitments the reader is asked to ratify
line-by-line: that list is a third copy of the design, the one nobody reads, and it quietly recasts
a holistic press as item-by-item ratification. Claims come from the design itself, in `claim-authoring`.

**And the "most worth rejecting" line is not a courtesy** — it is the author's own assessment of
where the design is weakest, which is what makes the press a decision instead of a formality. An
approval block that names no weak point is asking for a signature, not a verdict.

**It belongs in this block and nowhere else.** Hunting for something to doubt is the right move
here and a bad habit in the body: carried into the design it becomes hedging beside each section,
and when the mechanism is sound the only thing left to doubt is the scope — which the objective
already settled. One named weak point, in the approval, in the author's own voice.

- **The empty `## Claims` section with its completeness approval — written NOW, in this same file,
  before a single claim exists. The progress bar is up under the leaf; this section is the press:**

```markdown
## Claims

:::approval{ask="Is this the complete list of claims for RFC-NNN?"}
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
:::
```

**The claims are still `claim-authoring`'s and still come after the first verdict — the SECTION is what lands early,
and the reason is arithmetic.** A document reads `approved` when **every** approval block in it
carries a verdict. With one block in the file, his press on the design makes the whole RFC read
approved while the claims have not been written — the document announcing a contract that does not
exist yet, and a drawer counting it as settled business. With both blocks present, the same press
leaves it at draft until the claims list is pressed too, which is the truth: **an RFC is not
approved until its contract is.**

So the file is born with three approval blocks and a `## Claims` section that is only the completeness
press — no claims in it, and none ever go in it: when they are written they land beside the
design they check, not under this heading. Nothing is a claim before the verdict, which is why there
are none to write yet rather than a list waiting to be filled.

- **The third block — the work manager's read of the DOCUMENT, not of the design.** Press 3 of four
  (arc manager on the design, arc manager on the claims, **work manager on the document**, then his),
  and it is in the file so the arithmetic above carries it instead of a convention nobody can check:

```markdown
:::approval{ask="Is RFC-NNN in shape to be read — the document, not the design?"}
The work manager's press, and it is on the DOCUMENT: the leaf and its attributes, the glance, the
decisions bar, the Terms block, and the ABSENCES — no provenance stamps, no narration, no change log.

Nothing here is a judgement about the design or about the claims; those are the two blocks above.
Pressable from the moment this file exists, so it never sits in series behind either of them.
:::
```

**It is deliberately the cheapest of the three, and that is what makes it safe to add.** It reads
shape, so it can land the minute the file is written — before the design press, before a claim
exists, in parallel with everything. A third block that could only be answered after the build would
hold every RFC in the system at draft behind one agent; this one cannot, because nothing it checks
depends on anything else landing. **Press 3 exists so press 4 is cheap**: he should be reading an
argument, not a format.

**TWO LIMITS, MEASURED, AND THE SECOND ONE REACHES THE OTHER TWO BLOCKS TOO.** Say them out loud
rather than letting a reader infer enforcement from the block's presence:

1. **An approval block cannot name its reader.** `:::approval` takes `ask`, `label`, `verdict` and
   `told` — there is no `reviewers=` the way a claim line has one, so no badge to fill and nothing
   for a signature to be owed to. Any party can write `verdict=approved` here, the author included,
   and an author who does is signing their own work.
2. **One press signs every unpressed block in the document.** The facilitation ladder's draft →
   approved step collects *all* awaiting approvals and writes `verdict=approved by=you` onto each of
   them in one save (`facilitation.js` `stepApprovals`, and `rfcCurrent` is the arithmetic above). So
   a single press from the band sweeps the design block, the claims-completeness block and this one
   together — **which means the claims block's own argument two paragraphs up holds only for a press
   made block-by-block in the document, not for the ladder.** Filed as a gap in systemview; the
   direction is genuinely open, because a bulk sign-off may be exactly what the band is for.

**So this block buys honesty, not enforcement, and the honest way to run it is the order:** the
document read lands FIRST, block-by-block, before the design is offered — then his press has nothing
of mine left to sweep. Unpressed, it holds the RFC at `draft` and every mark in it reads provisional
(`marksProvisional`), which is a true statement about a document nobody disinterested has read.

**It does NOT reach arcs, decided.** An arc is how work is distributed, its document keeps changing
as objectives land, and *"in shape to be read"* is not a one-time answer there — so a block would
gate dispatch on a check that goes stale. An arc document's shape is read by `work-audit` off the
registry instead, and what it finds lands as a correction in the owner's place: a finding, never a
gate.

## 4 · Offer the verdict, and stop

**The DEFINITIONS SWEEP comes first — the author's last pass before anyone else reads.** Sweep the
document for jargon and shorthand a reader hits cold — VOD, TTL, lease, CORS, any term of art — and
define each in a **Terms** block at the TOP, right after the leaf and status: a bulleted list, one
term per line, the term as bold inline-code, an em-dash, a one-line definition. Only terms the
document actually uses — never a glossary. The recorded convention with his styling:
`context("documents close with a definitions sweep")`; the live example is buAPI's RFC-048.

Offer the RFC for his press — a `::file` chip to the document, one line on what it decides, and the
one choice most worth rejecting. **Then stop.** No verdict means draft; a draft authorizes nothing,
and building from one is building from your own opinion with a document-shaped alibi.

## 5 · When the verdict lands, the claims are their own step — `claim-authoring`

A claims list written before the verdict is a list of proposals, and proposals cannot be checked
against anything. So authoring ends at step 4 with the press waiting, and the claims are written
when it arrives — by whoever is there then, which need not be you.

**Invoke `claim-authoring`.** It walks the design, writes the `::claim` blocks beside the words they
check, declares each one's KIND — contractual, behavioural or experiential — gets a second opinion on
that classification, names reviewers
by stake, evaluates each group against the intent, and offers the completeness press. Do not restate
its steps here: a procedure written twice disagrees with itself within a month.

What step 3 already did for it: the empty `## Claims` section and its completeness approval were
born with the document, so the arithmetic of `approved` was right from the first press — the
document cannot read approved while its contract is still unwritten.

## 6 · Then it is work — and the claims are what closes it

Building is not this skill's: slices land one at a time, cross-repo ones as paired lanes, and work
owned by several agents becomes an arc (`arc-authoring`). What belongs here is the ending.

**A proof owes two halves, and two lines per chip** — `context("what does a proof owe besides the
test chip")`. Both halves, because the half the human presses is not a courtesy and it is the one
that gets used; and above every chip, what it asks and what breaks without it, in English.

**Never a line listing what the proof does not cover** — a sanctioned place to record your gaps is a
sanctioned place to leave them. Where a spec does not answer the whole claim, **narrow the claim**:
the sentence moves, not the reader's expectations.

**Walk the claims against what was built, and MARK each one on its block.** Three states, and the
press — or, for an agent, writing the attributes onto the line — carries them:

- **met** — `state=met by=<you|projectCode> at=<ms> note="what was done and what was seen"`.
- **not met** — `state=unmet …  note="what happens instead"`. This is the valuable outcome.
- **unchecked** — no attributes. Nobody looked. Honest, and never the same as met.

**Your mark carries a statement, or it is not a mark.** An agent's word is only as good as what it
rests on, so `by=<projectCode>` without `note=` counts as unchecked. The human's press is its own
evidence and his note is optional — the rule is yours, not his. Mark the claims you can check
yourself (the greps, the host with no window) before the human gets there; he marks the ones that
need eyes. Both read off the same document, and an unmarked claim reads as UNCHECKED, visibly —
**silence is not a pass**.

**Where your mark will be doubted later, leave the PROOF** — verify, mark, THEN fold the distilled
one-press check into the claim (`:::claim[…]{…}` with result blocks as its body). The sequence, the
shapes and the approach are the claims chapter's: `context("how do I leave a proof on a claim")`.
Execution itself — landing the slices, walking the claims as a sourced run — is `rfc-execution`.

Then one STATUS heading, one spelling, at the end of the file — a dated declaration; the count is
the one bar under the leaf:

```markdown
## STATUS — built 2026-10-21
```

That bar draws met / not met / unchecked off every block in the file. An RFC reading "built" over a
failed claim is now a bar with a red segment in it, not a sentence somebody typed.

## Done when

- The file exists at `RFCs/RFC-NNN-*.md` with implementation detail, slices, and an approval block
  naming both what approving commits to and the piece most worth rejecting
- **It was born with BOTH approval blocks** — the design's and the claims-completeness one over an
  empty `## Claims` section — so one press could never make the document read approved while the
  contract was still unwritten
- The problem section is written as cost and can **arbitrate** — it picks between two defensible
  ways to build the design's weakest slice
- **Nothing in it narrates the document.** Read back for sentences whose subject is the RFC rather
  than the thing being built, and for any that would survive being moved into a different RFC —
  those are about writing, and they come out. What is left is the objective, what is broken, what
  gets built, in what order, and what breaks if it is wrong
- `::claims` — the progress bar — sits under the leaf, and the `## Claims` section holds its
  completeness approval and nothing else. **No claims are written yet**: nothing is a claim before
  the verdict, so there are none to write rather than a list waiting to be filled
- The design verdict has been **offered**, and the procedure does not wait on it — the next move is
  a human's, so this run closes rather than chasing one. When the press lands, the claims are
  `claim-authoring`'s step
- Or, if you came in for the check pass: every claim block you could check carries its mark and its
  statement, the rest read unchecked, and a dated `## STATUS` heading with `::claims` under it says
  what is true
