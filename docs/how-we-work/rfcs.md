# RFCs — a design you can check later

An RFC is the record of a decision about how something will be built. It is written before the
code, argued until it is settled, approved with a press, and then — this is the part that was
missing — **reduced to a list of claims somebody can walk afterwards to find out whether the thing
actually does what was agreed.**

**The vision, in one word: these documents are LIVING specs** (his, settled 2026-10-26). An RFC is
not a record that rots the day it is built — its claims keep answering: marks say who checked what,
proofs re-run and go red on their own when the system moves, the lifecycle trail says where it
stands, and a thread on it is a conversation the members actually receive. An arc lives the same
way: its objectives move IN the document as the work moves. A document that can only describe is a
story; these can still be ASKED.

The missing half is measurable. At the moment this chapter was written, the SystemView repo held
**67 RFCs**: five carried a verdict, eight said anywhere whether they had been built, and those
eight spelled it three different ways. Every one of those sections was invented by whoever happened
to remember. Fifty-nine approved designs could not tell a reader whether they existed.

## What makes a document an RFC

**Implementation detail.** That is the whole test, and it is the line between an RFC and a report:
*"there's no real details and implementation, might as well have stayed a report… it's really just
discussion level shit, no choices of exactly this sort of implementation, this sort of algorithm."*

So an RFC names the files, the shapes, the algorithm, the order things land in. A document that
argues a position without committing to how it is built is a **report** — valuable, and not this.

## A pressed RFC is a LIVING SPEC — amended freely, blocked by nothing

The press is spent at approval, and it authorizes the design's whole life — not each edit after
it. His words, twice in one morning: *"once I approve an RFC, there's nothing to block it. You're
gonna amend it freely"* and *"RFCs don't need a second approval. The point is a living spec that
leaves evidence of what we did, not gating shit."*

So the document and the work adapt to each other in the open. The **objective** is the one fixed
point; while it holds, the prose, the spec and the code all move toward it, and when they move the
RFC is **rewritten true** — no change logs, no second approval block, no stopping for a press.
What keeps this honest is not a gate but the **evidence trail**: claims record what became true
(editable in the open when the design moves, unmet the valuable outcome), decisions left open by
the plan are made while building and recorded where they can be walked back, and a wrong call is
found and fixed later — which is the system working, not a reason to have waited.

The two failures this chapter exists to kill: **re-gating** (a second approval manufactured for an
amendment, a slice stopped "for review") and its mirror, **freezing** — treating the pressed text
as untouchable while the code drifts away from it, until the spec is archaeology. A living spec is
neither: it is the current truth of an authorized design, and the press behind it never runs out.

## Where an RFC lives, and what it is not

`RFCs/` in the project it concerns, one file, `RFC-NNN-kebab-title.md`, **committed**. It is a
project artifact with the same lifetime as the code it planned, reviewed alongside it.

A **report** is the opposite by design: a disposable view that carries
its own window and expires. Never put a plan in a report — a plan that matters is an RFC or it is lost.

Cross-repo work gets **one** RFC in the repo where the design decision lives, and the other repo's
slice names it. Two RFCs for one design is two documents drifting.

## The lifecycle, end to end

| | what happens | what exists afterwards |
|---|---|---|
| 1 | **Discussion** — threads on a document, convergence turn by turn | agreement, nowhere durable yet |
| 2 | **The file** — written into `RFCs/`, with implementation detail | a draft: no verdict |
| 3 | **The verdict** — a press on its approval block | `verdict=approved`, and it is now binding work |
| 4 | **The claims** — drawn from the approved design, beside the parts they check, with their own completeness press | the contract the build will be checked against |
| 5 | **The build** — slice by slice, each landing on its own | commits |
| 6 | **The check** — walk the claims against what was built | claims marked met, or named as not |
| 7 | **The status** — what is built, what is not, dated | an RFC that answers for itself |

Steps 3 and 4 are **two separate presses on two separate days' worth of thinking**, and collapsing
them is the commonest way this goes wrong: claims written before the design is settled are
proposals, and proposals cannot be checked.

**Built is landed AND still moving** — reviewed, amended, proofs pressed: a LIVING spec (RFC-075
§1.5), kept true against a system that keeps changing under it. **Then it SETTLES** (his, round
two): the modification stops because nothing is left to modify, declared with `settled=<date>` on
the registration leaf — never derived from quiet, because a document nobody touched out of neglect
would read as settled. The rfc trail is draft → approved → built → settled → retired, where
**retired** means leaving active service, not being wrong. A failing proof on a met claim is the
moment a spec stops describing the system — on a SETTLED spec it is the sharpest alarm the design
produces — and the answer is one of three: update the spec (it lives again), supersede it
(`superseded=RFC-nnn` on its leaf, so the pointer survives), or retire it (`retired=<date>`).
Without proofs that moment is invisible; with them it costs a press.

**All claims met is a moment, never a silent jump.** The `<claims/>` bar says "all met — awaiting
STATUS" and offers one press that writes the dated `## STATUS` heading; the registry re-derives and
the trail advances to built through a dated line, never behind anyone's back.

## The verdict block

An RFC ends with an approval block carrying what approving commits to, and the press writes the
verdict into the attribute:

```markdown
<approval ask="Approve RFC-072 — arcs as trackable documents?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is §3. If progress should live in a run record instead, everything
below it changes shape.
</approval>
```

Two things earn their place in that body. **What approving commits to** — the DESIGN as argued, not
a restated list the reader is asked to ratify line by line; the press is holistic, and it is a
first-level commitment that gets the draft past draft, not a seal (the design goes on living). And
**the piece most worth rejecting**, which is how an approval stops being a rubber stamp: name the
load-bearing choice and what collapses if it is wrong.

**No verdict means draft.** It is not weak approval and it does not authorize anything.

## A design choice is not a reason to be blocked

The press gets a draft past draft; it is not a seal, and the design goes on living. The same fact has
a consequence while the work is being built: **a decision reserved for him is reached by bringing him
something to choose between, never by stopping.**

An agent at the last item of a slice, holding a choice that is genuinely his — which of three
treatments, where a boundary sits, how a surface reads — has not hit a blocker. It has hit the point
where options are the deliverable. Build them and bring them; he opens all of them and keeps what he
keeps.

**Nothing on a worklist waits on him.** That has been the rule since the worklist existed: he was
never supposed to be on anybody's list, and a run that cannot be checked off because it is waiting on
him is the shape the rule was written against. What genuinely needs him is a PRESS on a document —
and even then the rest of the work continues around it.

**An amendment to a pressed RFC needs no approval.** It carries a recorded decision, never an
`<approval>` gate — and the gate is not a harmless extra, because an unpressed approval block drags
the whole document's derived state back to not-approved, so inventing one blocks the objective it was
meant to protect.

**The move, when the choice is a LOOK or a SHAPE: send subagents and build the variations.** Three
is the usual number — one brief each, each one building a real version of the surface rather than a
description of one, none of them picking a winner and none merging into another. They come back as
three things he can open, and he keeps what he keeps. `buweb-docs`'s *"Building a version somebody is
going to choose between"* is the brief a dispatched agent reads.

That is one way and not the only one. An agent can also build the version it thinks is right and say
plainly that it chose, or carry on and leave the choice visible where he will meet it. What the rule
fixes is that **the work keeps moving and the choice arrives as something openable** — not which
method got it there.

## A declined approval leaves a DRAFT — there is no rejected station

A plan he does not approve is a **draft**. There is no rejected station on an RFC or an arc: the
verdict is a fact about the APPROVAL — `verdict=rejected` stays on the block with its reason — and
the document's own state derives `draft`, the trail drawing the ordinary lifecycle. A station that
offers nothing pressable exists only to be looked at; he deletes a dead draft or leaves it where
it is.

What the declined verdict still governs, and this is the part that survives: **do not build from a
declined design, do not gate work on it, and do not re-argue it by quoting it as if it were
decided** — every state above draft needs an approval that was granted, and a declined one has not
granted it.

A **gap** still forks, deliberately: a gap is declined on purpose, that decision carries its
reason in the document, and reversing it is a real step of its own.


## Claims — what is peculiar to an RFC

**The definition, the craft and the whole proof doctrine are their own chapter** —
`context("what is a claim and what does its proof owe")`. A claim is not an RFC's furniture; reports
and gaps carry them too, and one copy of that doctrine is the point. **How you lay them out in an
RFC — where the bar sits, how you extract them, the markdown — is the author's procedure, not this
chapter's:** `rfc-authoring`. This page is only what is TRUE of an RFC's claims, not how to write
them, because a second copy of the procedure is a second thing to keep in sync, and it does not stay
in sync.

Three things are an RFC's alone:

- **Nothing is a claim before the verdict.** Until then it is a proposal, and a proposal cannot be
  checked against anything. Claims are drawn AFTER the design is approved — from the design itself,
  because the design is what was approved.
- **The claims are living specs, not a contract carved at approval.** When the design moves — and
  it goes on moving — the claims move with it, by the same which-side-moves rule that governs
  documentation, test and functionality everywhere: decided change → the claim adapts; drift → the
  claim is authoritative. A claim is the best current checkable statement of the design, re-walked,
  never a line sealed once.
- **Completeness is pressed, and the set is the contract — as agreed now, not as a lock.** One
  press decides one thing, and it is not quality: is this the complete set? A behaviour missing is
  one both parties agreed not to check, not one that silently ate a feature — and a later design
  change edits the set in the open rather than being forbidden by it. The press is worth its own
  moment because completeness is cheap to judge at exactly one point: when the design is both
  settled and still in someone's head. Everywhere else it costs a re-read of the whole argument.

## STATUS — what the heading has to be honest about

When the claims have been walked the RFC says what is true, dated, under a `## STATUS` heading, and
the count beside it is **derived off the marks, never typed** — the how is `rfc-authoring`'s. The
doctrine is the honesty: where a claim was not met, STATUS says which and what happens instead. An
RFC that quietly reads "built" over a failed claim is the same lie the missing status sections
told, with more confidence.

<ontology scope="system" label="RFCs — a design you can check later" at="1798288759000">

<concept id="living-spec" label="a living spec" docs="corpus:how-we-work:rfcs.md#A pressed RFC is a LIVING SPEC — amended freely, blocked by nothing" from="systemview-test:RFC-100">
A pressed design whose press never runs out: approved once, then amended freely as the work and the document adapt to each other in the open — no second approval, no re-gating, no freezing. The objective is the fixed point; claims are the evidence trail that replaces the gate; decisions the plan left open are made while building and recorded where they can be walked back.

**Why:** because the alternative is one of two failures — an amendment manufactured into a new approval (the babysitting he is not building), or a pressed text treated as untouchable while the code drifts until the spec is archaeology.

<relation verb="applies-to" to="concept:rfc" relationship="the rule is about pressed RFCs: the verdict authorizes the design's whole life, and the document stays the current truth of it" />
<relation verb="uses" to="concept:claim" relationship="claims are what make gatelessness safe — the contract is editable in the open and unmet is the valuable outcome, so evidence replaces approval" />
</concept>

</ontology>
