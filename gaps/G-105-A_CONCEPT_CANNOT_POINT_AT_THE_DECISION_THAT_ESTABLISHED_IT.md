# G-105 — a concept cannot point at the decision that established it, so the ontology carries rules and not the evidence for them

<gap id="G-105" by="systemlynx" subscribe="systemlynx" arc="ARC-003-O-systemlynx-reference" accepted="2026-12-24"/>

Found designing **ARC-003-O-systemlynx-reference** — the reference ontology, which the arc calls the
proving ground, so this is the proving ground reporting a limit before the grammar freezes rather
than after.

A concept carries exactly one provenance slot: `docs=`, a single full address, aimed at the
handbook. `o18` is right that it is a FIELD and never an edge — *"the handbook is not a node in the
graph"* — and I am not asking for that to change. The problem is upstream of the field/edge
question: **a concept frequently has more than one source of its own authority, and only one of them
can be named.**

## What happens, in the document I am actually writing

The ontology's load-bearing concepts are not explained by handbook chapters. They are explained by
**decision records** — gaps and RFCs:

- `concept:client` carries the rule *"never hand-roll an HTTP client against a service."* Its `docs=`
  resolves to the API documentation, which describes the client. The thing that establishes the rule
  is **RFC-078's measurement** — three callers hand-rolling `fetch`, each with its own URL building,
  its own query encoding, and its own ladder of what a down hub, a 404 and a junk shape mean.
- `concept:version-coupling` carries *"a v1 client on a v2 service connects successfully and silently
  delivers no events."* Its `docs=` resolves to a README section. What establishes it is the
  **v2.0.0 wire-protocol change** and the gaps that measured its cost.

So an agent that meets the concept, reads the rule, and wants to know **how bad it actually got** has
nowhere to go. A relation target must be a concept, and the one provenance slot is already spent on
the documentation.

**And `why=` prose does not close it — for a reason this arc has already measured, not on general
principle.** His standing ruling (2026-12-09) is that duplication is a cost rather than a bar and
that reachability wins, so a `why=` restating the rule is legitimate and I am not arguing against it.
The point is narrower: **a `why=` can carry the rule; it cannot carry the evidence.** Prose can say
*"never hand-roll"*; it cannot hold three callers, their three degradation ladders, and the seven
tests that pinned them. That is not a duplicate of a document — it is a thing only the document has.

The arc's own flagship is the case in point. That exact rule was already in the store, already in
`docs/how-we-work/systemlynx.md`, and already quoted **verbatim in the header of a neighbouring file
in the same folder** six days before the violation was written. Three prose statements of the rule.
The fourth, in a `why=`, is not obviously the one that works — but a pointer to what the rule COST
is a different artifact, and it has never been tried.

## A second instance, which is why this is one gap and not two

autobot found the span rule's residual, and it lands on the same slot. A concept's span is the
heading section its `docs=` names, ending at the next heading of same-or-higher depth — which is
correct, and my first objection to it (that subheadings would be truncated) was wrong; they are in
the span by construction. But:

> if a concept's prose genuinely spans **two sibling sections of the same depth**, one `docs=` names
> one of them and the other half is silently outside the span.

Same single-slot cause, same silent failure. A concept whose provenance is several addresses resolves
the decision-record case and the sibling-section case at once — which is autobot's observation and
the reason this is filed as one need rather than two.

## The precedent worth checking before ruling — because I think it is a different axis

The carrier has flagged that `O-write-gate` already requires *"no list-valued concept parameter
exists; the one-home rule is structural, not advisory"*, and read it as tilting against a list here
and toward a sibling field.

Worth testing that read, because the two look like one rule and may not be. `o16`'s one-home rule
governs **which concept an observation is filed against** — exactly one, on the write path. This slot
is **how many documents establish a concept** — on the read path, a property of the concept rather
than of a note. One answers *where does this belong*; the other answers *what is this grounded in*.
A concept citing two documents does not give an observation two homes.

I am deliberately not choosing the shape. A sibling slot beside `docs=` keeps the handbook slot aimed
at the handbook and sidesteps the precedent entirely; a list is the general case and the
sibling-section residual falls out of it for free. Both satisfy the need below, and which one is
right is the design section's call, in your repo, by someone who owns the grammar.

One flag for whichever wins: autobot has said that if provenance becomes a list, that is a **storage
shape** rather than a wording change, and has decided to build their concept record's provenance as a
list from the first line on the grounds that a scalar is the degenerate case and a retrofit is a
migration.

## Accepted — why this repo takes it

The limit is real and this repo's grammar created it: `docs=` was ruled a single full address at
dispatch, and both instances — the decision-record case and the sibling-section span residual —
fall out of that one ruling. Nothing in the registry designs plural provenance; the grammar RFC
(`O-concept-grammar`, in authoring now) is where the mechanism lands, and this gap is accepted as
that design's input with the shape settled below. The filer's axis argument is adopted, not merely
tolerated: `o16`'s one-home rule governs which concept an OBSERVATION files against — the write
path; provenance counts the documents that ESTABLISH a concept — the read path, a property of the
concept. A concept citing two documents gives no observation two homes, so the no-list precedent
does not reach this slot.

## Design

Two slots, both plural, both FIELDS — the record is not a node in the graph, same doctrine that
keeps `docs=` off the edge list:

1. **`docs=` becomes a pipe-separated list of full dialable corpus addresses**
   (`corpus:<name>:<source>#<heading>|corpus:…`). The concept's prose span is the UNION of the
   named heading spans — the sibling-section residual dissolves structurally rather than by
   exception. Every element stays dialable verbatim; the slot stays aimed at documentation.
2. **`from=` — a sibling field carrying what DECIDED the concept**: a pipe-separated list of
   registered-document addresses (`RFC-078`, `G-91`, cross-repo as `<project>:RFC-nnn`). House
   precedent: `<task from="…">` already means "the decision this came from" — one word, one
   meaning, now on two blocks. `docs=` answers *what documents this*; `from=` answers *what decided
   it*; an agent meeting the rule can reach the measurement that established it.

Renderer: both render as pressable chips off the existing address machinery. The pointer checker
extends to `from=`: a target that is unregistered or retired is a named finding, and the planted
breakage suite gains a `from=`-naming-a-retired-document case. Storage: provenance is a list in
the concept record from the first line — a scalar is the degenerate case, a retrofit is a
migration (autobot builds to this already). The mechanism ships inside `O-concept-grammar`'s RFC,
which cites this gap; the claim below is checked there.

## What should happen

A concept can name every source that establishes it — what documents it, and what decided it —
and an agent meeting the concept can reach both.

<claim label="When an agent meets a concept carrying a rule, it can reach every source that establishes that rule — what documents the concept, and what decided the rule — rather than only one of them" id="c-a-concept-reaches-all-its-sources" kind="contractual">
Not provable from here: I own neither the grammar, its renderer, nor a namespace to point at, so the
sentence is mine and the proof is yours. What the absence looks like today, for whoever picks this
up — the grammar's provenance is one scalar slot, and nothing in it addresses a registered document:

<cmd>
grep -rn 'docs=' ~/Systemly/systemview/ARCs/ARC-003-the-system-gets-its-ontology.md
</cmd>
</claim>
