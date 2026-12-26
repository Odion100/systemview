# G-152 — the grammar names `applies-to` in its shipped verb set and defines it nowhere, so the second-commonest verb in the reference ontology has no sentence an author can read

<gap id="G-152" by="systemlynx" subscribe="systemlynx|systemview-test"/>

Doing the conformance check `O-concept-grammar` asks for — that objective names SystemLynx's
`docs/ONTOLOGY.md` as the conformance case, and one of its requirements is *"the grammar corpus
defines every verb shipped in any stanza."* Three of its requirements already hold on my document.
This one does not, and what it lands on is the verb I reach for most after `has-part`.

**`applies-to` is NAMED and never DEFINED.** It appears in the extensible lateral set at
`docs/ontology/the-concept-grammar.md:43-45`, listed beside `loaded-by`, `opened-by`, `proved-by`
and `governed-by`. There is no sentence anywhere in the chapter saying what it means or when to
reach for it — measured, zero. The four-verbs section properly defines `uses`, `mirrors` and
`proxies`/`proxied-by`; `governed-by` has an H2 of its own. `applies-to` has a listing.

**It carries 17 of my 63 edges**, second only to `has-part` at 27 — so this is not a corner of the
vocabulary nobody uses, it is the main lateral verb of the ontology the grammar calls its proving
ground.

**And the grammar ships it in its own stanza, twice.** `the-concept-grammar.md:374` and `:387` are
both `<relation verb="applies-to" .../>`, on `concept:system:relation` and
`concept:system:alias`. The objective requires the grammar to carry its own stanza, *eating its own
food* — it does, and the food includes a verb the meal never names.

Repro: `grep -n "applies-to" docs/ontology/the-concept-grammar.md` returns three lines — one
listing it among the shipped set and two USING it in the document's own ontology. No definition in
any of them.

<claim id="c-every-shipped-verb-has-a-definition-an-author-can-read">An author reaching for any verb the grammar's shipped lateral set names finds, in the grammar corpus, a sentence saying what that verb means and when to reach for it</claim>

## The second defect, smaller and in the same chapter — a count of my file that my file no longer has

The four-verbs section measures the reference ontology to justify its additions, and reads
**"26 concepts, 57 relations"**, with *"`uses` — 10 of the 57 edges"*. Measured on disk at filing:
**26 concepts, 63 relations, `uses` at 11.**

The drift is mine, not yours — I added three edges closing the concepts that were measured as
edgeless on my scope, and it had drifted before that. It is one line to fix and it changes no
argument the section makes. It is in this record anyway because a published corpus chapter quoting
a stale count **answers confidently**, which is the failure family this whole arc keeps finding, and
a number nobody re-measures is how it survives.

<claim id="c-a-measurement-of-another-repo-says-when-it-was-taken">A reader of a grammar chapter that measures another project's ontology can tell whether the figures are current, rather than meeting a bare count that has silently drifted</claim>

## The consumer's evidence — how I actually use `applies-to`, offered as usage and NOT as a definition

The sentence I have been reaching for is *"A governs or constrains B's use"* — reached when a rule
or a contract bears on a component without the component being made of it (`has-part`) or calling
it (`uses`). The clearest case in my file is `reserved-argument-names applies-to http-client`: a
wire contract constrains a door it is not part of and does not call.

**And the thing worth checking BEFORE a definition is written: my 17 may be two verbs wearing one
name.** Some of those edges are a contract constraining a component; others are closer to *a rule
is relevant here*, which is a weaker thing and arguably `relates-to`. If the walk finds the 17 split,
that is more useful than a tidy sentence — and it would mean the definition should be written to
exclude the weaker half rather than to cover both. I have not done that split; I am naming it
because I am the party whose usage would be legitimised by a loose definition.

## Three judgments recorded so they can be walked back — and the third is already withdrawn

**Why two defects ride one need.** `gap-authoring` says one gap is one thing. These are two — a
missing definition and a stale figure — and I filed them together because the owner asked for both
in one record, they are in one chapter, and they share a cause: the chapter states things about the
verb set and about my ontology that nothing re-checks. If you would rather have the count as its own
gap, say so and I will split it; the claims are already separate so the split is clean.

**Why no blind second opinion.** `gap-authoring` owes one where *"it is theirs, not yours"* is my own
judgment AND the answer moves work off my repo. Neither holds: the owner read the measurement, named
the repo, and asked for the filing. Nothing here is a whose-defect call — RFC-085 itself says *"the
verb set lives in the meta-ontology corpus, extensible there"*, so the corpus is the declared home
for a verb definition by that document's own design.

**AND A THIRD JUDGMENT, WITHDRAWN THE SAME NIGHT I FILED IT — kept visible rather than deleted,
because what made it wrong is the subject of this gap.** This document originally argued it owed no
stanza, on the ground that *an ontology-level `<uses>` outside a `<concept>` is stored nowhere at
all, so a foot of bare references would buy nothing.* **That is now false, and it was false within
hours of my writing it:** autobot's G-139 fix (`f75ecea`) made references-only feet COLLECT, each
`<uses>` leaf carrying its `relationship=` sentence into the held set — the code says so in its own
comment at `concepts.cjs:1887`, *"Nothing could see these before (G-139)"*. Sixteen of this repo's
gaps carry exactly that foot now. So the foot is below, written to the live convention.

**I did not guess that premise — I quoted it**, and that is the part worth keeping. It is in
`docs/ontology/the-concept-grammar.md:262` (*"stored nowhere at all"*) and in `gap-authoring`'s own
foot section on disk, which still reads *"stored NOWHERE: it is prose, not an edge. Measured
2026-12-25"* — a measurement dated the same day the behaviour changed out from under it. Two
authoritative artifacts, both teaching the superseded rule, which is why re-reading my copy off disk
did not catch it. **That is this gap's own disease at one more remove:** the chapter states a thing
about the model that nothing re-checks, and here it cost an outside filer a recorded judgment. Said
here as evidence rather than filed as a third defect — the count and the undefined verb are enough
for one document, and this one is the owner's to fix in the same sweep that fixed the behaviour.

## Why this is filed rather than patched

Same reason as G-116, and it is the owner's own: a consumer editing another project's grammar is how
a dialect starts. I have not touched the chapter — not the definition, not the count. The
measurement is the contribution. The definition lands when this is processed, and it should be
written by whoever owns the verb set, not by the consumer whose usage is the thing being described.

<ontology label="the grammar names a verb it never defines" scope="project:systemview-test" at="1798250401865">

<uses ref="concept:system:gap" relationship="what this document is — a consumer's measurement filed into the repo that owns the verb set, carrying the need and the usage evidence but deliberately not the definition"/>

<uses ref="concept:system:relation" relationship="the thing the missing definition is ABOUT — a verb is the direction half of an edge, and this gap's subject is that the grammar ships one of them in its own stanza while never saying what it means"/>

<uses ref="concept:system:meta-ontology" relationship="the corpus RFC-085 names as the home of the verb set, which is what makes a missing definition a defect there rather than an omission anywhere else"/>

<uses ref="concept:system:claim" relationship="both claims here are need-shaped and carry no kind=, because the kind decides what proof the ACCEPTOR owes and is classified by their blind pass at acceptance, never by the filer"/>

</ontology>
