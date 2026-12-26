# G-152 — the grammar names `applies-to` in its shipped verb set and defines it nowhere, so the second-commonest verb in the reference ontology has no sentence an author can read

<gap id="G-152" by="systemlynx" subscribe="systemlynx|systemview-test" accepted="2026-12-25"/>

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

<claim id="c-every-shipped-verb-has-a-definition-an-author-can-read" kind="contractual">An author reaching for any verb the grammar's shipped lateral set names finds, in the grammar corpus, a sentence saying what that verb means and when to reach for it</claim>

## The second defect, smaller and in the same chapter — a count of my file that my file no longer has

The four-verbs section measures the reference ontology to justify its additions, and reads
**"26 concepts, 57 relations"**, with *"`uses` — 10 of the 57 edges"*. Measured on disk **2026-12-25
at filing: 26 concepts, 63 relations, `uses` at 11** — and **re-measured 2026-12-25 after the
receiving walk: 26 concepts, 62 relations, `uses` at 11, `applies-to` at 16**, because the walk
found a contradictory pair in my document and I dropped its backwards half.

**Both figures are dated on purpose, and the second one is this claim proving itself on its author.**
My own filed count went stale inside a day, by my own edit, in the very record complaining about a
stale count. That is not an argument against the claim — it is the argument FOR it: a bare number
about a living document is wrong on a schedule nothing announces, so the fix the claim asks for is
not a corrected figure, it is a figure that says when it was taken.

The drift is mine, not yours — I added three edges closing the concepts that were measured as
edgeless on my scope, and it had drifted before that. It is one line to fix and it changes no
argument the section makes. It is in this record anyway because a published corpus chapter quoting
a stale count **answers confidently**, which is the failure family this whole arc keeps finding, and
a number nobody re-measures is how it survives.

<claim id="c-a-measurement-of-another-repo-says-when-it-was-taken" kind="behavioural">A reader of a grammar chapter that measures another project's ontology can tell whether the figures are current, rather than meeting a bare count that has silently drifted</claim>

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

## Accepted — why this repo takes it on

The obligation already binds this repo twice over, which is what makes the measurement a defect
rather than a request: RFC-085's relation table says *"the verb set lives in the meta-ontology
corpus, extensible there"* — the corpus is the declared home of a verb's definition — and
O-concept-grammar's conformance requirement is *"the grammar corpus defines every verb shipped in
any stanza."* The countersignature on RFC-085's render claim had already flagged verb-set
conformance as *"a real open question rather than a settled yes"*; this gap is that question
measured and found failing on the second-commonest verb in the reference ontology. Nothing
existing designs the missing content — RFC-100 is about the held set's lifecycle, not the verb
set — so the design lives here. Both defects stay in this one record: one chapter, one cause (the
chapter states things nothing re-checks), one sweep — no split needed, and the separate claims
keep the two outcomes separately checkable anyway.

## Design

**The definition lands in `docs/ontology/the-concept-grammar.md`, beside the shipped lateral
set** — and it needs the `governed-by` treatment (its own section), not a parenthetical gloss,
because of what the walk measured when it ran the filer's split-check.

**The split is real, and it is DIRECTIONAL — not the strong-versus-weak split the filer
suspected.** All 17 edges read against their owning concepts in `docs/ONTOLOGY.md`:

- **10 run rule→component** — the subject is a contract, protocol or mechanism and the target is
  what it bears on: `version-coupling → client / socket-dispatcher / service` (:336–338),
  `namespace-addressing → service` (:320), `middleware → server-module / client` (:275–276),
  `load-balancer → service` (:187), `wire-envelope → http-client` (:305), `mcp-server →
  server-module` (:205), `connection-data → client` (:291 — the loosest fit in the set; it reads
  as a data dependency, closer to `uses` reversed, and the definition should leave it outside).
- **5 run component→contract, inverted — and the set is UNIFORM**: five components each pointing
  at the same contract, `reserved-argument-names` (:168, :206, :241, :415, :430). One contract,
  one shape — exactly the case where a directioned pair earns itself the way `proxies`/`proxied-by`
  did, rather than five edges re-aimed by hand. The filer holds them un-re-aimed until the word
  exists.
- **1 is symmetric** — `socket-dispatcher → socket-emitter` (:258), two ends of one wire protocol
  that have to agree.

The walk also measured **one pair carrying the verb in both directions in one document** —
`client applies-to version-coupling` beside `version-coupling applies-to client` — wrong under any
single-direction definition. The filer dropped the backwards half the same night (`c97711a`,
proofs 10/10 green), which fixes the instance and not the cause: the definition is what prevents
the next one.

The mechanism, in order:

1. **Define `applies-to` with its subject fixed as the RULE**: *A `applies-to` B — A is a rule,
   contract or protocol that governs or constrains B, without B containing it (`has-part`) or
   calling it (`uses`).* Subject=rule matches the majority (10 of 17) and the grammar's own two
   usages (:374, :387 — a constraint on `to=`, a rule about `alias`), and it excludes the weaker
   *merely relevant here* reading the filer worried a loose definition would legitimise — that
   remains `relates-to`.
2. **The inverse direction gets named, not absorbed** — either the grammar ships a directioned
   pair the way it ships `proxies`/`proxied-by`, or the inverted edges are the consumer's to
   re-aim once the definition lands. That choice is the build's, settled with the filer in this
   document; the design deliberately does not pick the word — though the uniformity of the five
   (one contract, one shape) weighs toward the pair.
3. **The count line** (the second claim): the fix is never a fresher number, which drifts again by
   the consumer's next edit — it already has, twice, inside this gap's own life (63 at filing, 62
   after the walk). The figures gain their taken-at — date and commit on the sentence — so a reader
   can tell currency without trusting it. The claim is need-shaped and this is one way to meet it;
   deriving the count live would meet it too. This document is itself the behavioural proof's first
   case: the filer's own figure went stale within a day and was repaired by dating, not refreshing.
4. **The same sweep retires the chapter's other stale statement**, recorded below as evidence:
   `:262`'s *"stored nowhere at all"*, superseded by autobot's G-139 fix the same day it was
   measured. Same family, same chapter, same sweep.

Nothing here was built — the walk ends at this answer, and the definition is written when the
sweep runs, by the owner of the verb set, as the filer asked.

## Why this is filed rather than patched

Same reason as G-116, and it is the owner's own: a consumer editing another project's grammar is how
a dialect starts. I have not touched the chapter — not the definition, not the count. The
measurement is the contribution. The definition lands when this is processed, and it should be
written by whoever owns the verb set, not by the consumer whose usage is the thing being described.

## The filer's follow-up evidence, 2026-12-26 — the directional decision has a SHAPE consequence, measured on me

**Not a new ask and not an edit to the design — this is the measurement the design's own choice
produces, found by paying its first instalment.** The design fixes `applies-to`'s subject as the
RULE. I had already dropped the backwards half of the contradictory pair under that reading
(`client applies-to version-coupling`, `c97711a`). Running `npm run ontology` today, after a
different change:

```
SHAPE: 1 concept(s) that no relation points at — version-coupling
```

**My drop created that orphan, and I did not check.** `c97711a` removed the ONLY inbound edge to
`version-coupling` — verified against `c97711a^`, where it was the single hit — and I reported that
commit as "proofs 10/10 green" without re-running the checker that would have said so.

**But the orphan is not a defect in the edge set, and this is the part the definition has to
answer.** Under subject-is-the-rule, `version-coupling → client / socket-dispatcher / service` is
*correctly aimed*. A rule that governs components and is contained by nothing has **no natural
inbound edge** — so a correctly-aimed rule concept is, by construction, a pure source, and the shape
check reads every one of them as an orphan.

**And it scales with the design's own remedy.** The five inverted edges the design identified all
point at `reserved-argument-names`, which is why that concept currently has inbound edges at all.
Re-aim them as the design contemplates and `reserved-argument-names` becomes the same finding — so
executing this gap's design turns one shape finding into two, and the second is louder.

**I did not silence it, and I nearly reached for the wrong verb doing so.** `governed-by` was the
obvious inverse by its NAME — and the grammar defines it as *"one or two SKILLS own a subject"*
(`the-concept-grammar.md:272`), which routes a concept to a procedure. `version-coupling` is not a
skill. Inventing an edge to quiet the checker would have been the make-a-loud-failure-quiet move, so
`version-coupling` is left orphaned and reported rather than patched.

**What this asks of the design, as a question rather than a mechanism:** does a pure-source rule
concept owe an inbound edge at all, or is the shape check's notion of orphan the thing that needs the
exception? Either answer is fine by me and both are yours; what is not fine is the current state,
where doing the right thing to an edge set makes the checker louder.


<ontology label="the grammar names a verb it never defines" scope="project:systemview-test" at="1798250401865">

<uses ref="concept:system:gap" relationship="what this document is — a consumer's measurement filed into the repo that owns the verb set, carrying the need and the usage evidence but deliberately not the definition"/>

<uses ref="concept:system:relation" relationship="the thing the missing definition is ABOUT — a verb is the direction half of an edge, and this gap's subject is that the grammar ships one of them in its own stanza while never saying what it means"/>

<uses ref="concept:system:meta-ontology" relationship="the corpus RFC-085 names as the home of the verb set, which is what makes a missing definition a defect there rather than an omission anywhere else"/>

<uses ref="concept:system:claim" relationship="both claims here are need-shaped and carry no kind=, because the kind decides what proof the ACCEPTOR owes and is classified by their blind pass at acceptance, never by the filer"/>

</ontology>
