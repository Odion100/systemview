# Planning — the report where the argument lands

**Planning happens in a PLANNING REPORT — `::report{as=planning retain=7d}`.** That is the kind,
it is how the document registers, and it is how anything finds it. The report is a vehicle: the
plan is argued in a document SEPARATE from the plan that will be written, so the argument has a
place to land while it is still an argument — the considered roads, the choices, who made them —
instead of scrolling away in a chat or arriving pre-settled inside the artifact it produced.

**What comes out of one can be anything.** The common ending, when goals open a season of work, is
an **arc** — the epic of objectives the planning was convened to produce. But a planning report
legitimately ends in an **RFC** when one design was the whole subject, in **gaps or board cards**
when the pieces were small, or in **nothing but the record** — the discussion converged, the
decisions are in the blocks, and the work proceeds from the report directly. A plan whose only
output is the record is finished, not failed. What makes the document a planning report is not
what it produces; it is that the argument was HELD somewhere with state, and the choices are
pressable where they were made.

**Who is who.** *He* is the human who owns the project — the plan is his, the goals are his words.
*The opener* is the agent that creates the document and does the research in it. **Whoever opens
it conducts it**: gets the goals, writes the landscape, keeps each section current as things land,
closes every piece. Nobody else picks it up if they stop.

## Why you would open one

Two reasons, and the second is not a lesser one.

- **To turn goals into work** — he states the goals, the room plans against the project as it is,
  and the pieces that earn a document get one.
- **To leave a record of the collaboration.** Two agents working something out together open one so
  the exchange LEAVES SOMETHING: a document saying what was considered, by whom, and what they
  settled. Otherwise it lives in two transcripts nobody reads again and all that survives is one
  agent's account, which is the weakest evidence here.

## Opening one

1. **Give it its leaf.** `::report{id="<Subject>" as=planning retain=7d}` at the top. The leaf is
   what makes the document exist to the system — it registers on save, and from that moment the
   registry finds it, the band lists it, and anything can point at it. **A planning document with
   no leaf is not merely unlisted, it is invisible**, and then the only way anybody finds it is
   remembering where you put it.

   **Which is why the folder is not a decision.** Put the file where it belongs to a reader —
   `meetings/<date>-<subject>.md` in the repo whose agent is opening it, visible, never in machine
   state. One copy, never mirrored into other repos. The leaf decides its life, not its directory:
   7d is the deciding window, and promoting it to `permanent` is one of its legitimate endings,
   chosen at close rather than at opening.
2. **Write his goals in his words** — quoted. If you were handed a subject rather than goals, the
   report is NOT ready to open: say so and ask for the goal. An agent that converts a request into
   a goal has made the decision the planning exists to make.
3. **Write the landscape sections** — one per goal, headed by that goal, and a piece that cuts
   across several goals gets its own section named for the thing. **A document of empty headings
   is not an opened plan.**

How members are declared, how fires reach them, and how a room is invited is the window's
machinery, not method — it lives with the surface that implements it
(`context("how do members and the press gate work on a planning report")`).

## What goes in a landscape section

**Researched reality, then your proposal, then room for the plans.** In that order, and leaving any
of the three out breaks the section in a different way.

1. **Where the project is on this goal** — what exists and how it actually works, mostly the code,
   read the way you read before doing any other work. Not a survey of cards and RFCs: that
   describes what somebody intended rather than what is there.
2. **How it might work** — your own initial proposal as the opener, written out far enough to be
   disagreed with. A section with no proposal is a status report, and nobody can answer a status
   report. The proposal is what gives the room something to answer.
3. **The plans.** The landscape sets the plan up; the plans lay the **implementation detail** out —
   the paths, the order, the mechanism, what has to exist first, what is needed from somebody
   else. One per agent, each signed by whoever wrote it, nobody rewriting anybody else's.

**Detail is not optional, because the work is written FROM these.** A plan without implementation
detail is a report — a section full of intentions cannot become an arc or an RFC at close, and the
planning quietly produces nothing. If you cannot say how, say what you would have to find out
first: that is a plan, and "we should improve X" is not.

**Cite, do not summarise.** A file by path, a card by its title, an RFC by its number, a lane by
its branch. A claim with no address is an opinion.

## Capturing what lands — `::decision`

**The prose of a section is the LANDSCAPE; the decision blocks are where the conversation LANDS.**
Goals, measured reality and the argument are the setup; what makes the document a record is the
CHOICES, written where they were made — a planning document's whole job is that the discussion
lands somewhere instead of scrolling away.

A `**DECIDE HERE:**` list cannot do that, and the reasons are specific rather than stylistic:

1. **No address.** Nothing can point at it — not an objective it blocks, not a commit that
   implements it, not a later decision that reverses it.
2. **No state**, in a document whose doctrine is that the document IS the state.
3. **Nothing can count it.** An arc has `::objectives`, an RFC has `::claims`; a plan had nothing,
   so its first screen could not say how many choices were open or whose they were. Reading every
   section was the only way to find out, so nobody did.
4. **The answer erases the question.** Rewriting the section is right for describing a mechanism —
   but the road NOT taken was never in the file, so git cannot be the changelog for it, and it is
   the first thing anybody asks about a decision they did not sit in on.

**The block holds the WHOLE CONCEPT, rich — the body IS the argument.** Not a stub beside the
prose, not a label pointing at a section: everything the discussion produced about this choice
lives inside the block, each move of the argument its own short bold-led paragraph — what drove
it, the case for each road, what it costs, what follows, what it deliberately does not cover —
with bullets, tables and the load-bearing quotes inline. A reader who opens the block alone gets
the whole case, and a reader skimming the bold leads gets its skeleton. No process labels — a body
that says *"why it is a decision"* or *"my position"* is narrating the meeting instead of
recording the choice.

**One block per concept.** A concept with five questions inside it is ONE block carrying all five.
Fifteen fragments of one thing is a counter nobody can read and a case nobody can follow.

**`::decisions` at the top recounts them** — a bar, the counts, and who still owes which, with
every id pressable through to its block. The number is derived on every render and stored nowhere,
so it can never disagree with the blocks below it. **Never type a count beside it.**

### Only a real choice earns a block

**Two answers, two different systems.** Everything else is detail that settles itself once the
section is written well, and it stays prose under an *also to settle* list. Nine sections times
five questions is forty-five presses, which is a gate nobody finishes — and a document of blocks
with no argument in it is worse than the prose it replaced.

Three ways a block is fake, each cheaper to catch at writing time than at the counter:

- **A non-fork** — a question the structure already answers. What document a piece of work becomes
  (its own RFC, a slice of another) is decided downstream where that work is planned, never in the
  plan above it.
- **An off-topic choice** — real somewhere, not in this document. It goes where that work lives;
  a block that has nothing to do with the plan pads the counter and buries the forks that gate it.
- **A stub** — a question line with attributes and a three-line body while its case sits in the
  prose beside it. The block absorbed nothing, so the counter is counting a label.

**Questions and decisions compose, and the line between them is what the block OUTPUTS.** A
`:::question` puts a closed set to the human and captures the ANSWER — `options=` he can press,
`answer=` where it lands. It is for PICKS: a bundle id, a minimum version, which countries at
launch — things whose whole output is the value, with nothing to track once it is given. A
decision records a CHOICE as an act — `state`, `chose=`/`over=`, who made it, what still awaits
ratification — and is what `::decisions` counts. So a section's concept-level fork is a decision
written as a CONTAINER — **`::::decision`, four colons, one fence deeper than what nests inside** —
and the enumerable picks that feed it NEST INSIDE it as `:::question` blocks: the decision's prose
introduces them, each question's body carrying its case just as richly. What the two kinds never
do is ask the SAME fork twice — one fork, one block, whichever kind fits its output.

**The fence depth fails SILENTLY, so check it.** A `::decision` at two colons is a LEAF — it has
no body at all, so the prose after it and the questions meant to nest inside render as loose
siblings and the counter counts an empty label. Nothing errors; the source reads fine. The outer
fence must be LONGER than anything nested inside it — `::::decision` wrapping `:::question` — and
the shape to copy is any decided block in a report that renders right, not memory.

**And questions inside make it QUESTION-DRIVEN** — the state derives from them in both directions,
and nobody presses it: any question open and the block reads open, whatever was pressed before;
every question answered and it reads decided by itself, because the answers ARE the deciding.
`chose=` and `by=` stand untouched throughout. A block with no questions keeps its written word.
Deciding is the act; the state is a reading of now.

### A section says its substance before it says what landed

A section that opens with its decision blocks has lost its own voice — the blocks absorb the prose
that explained why any of it matters, and a reader arriving cold meets a verdict with no case. The
order inside a section is always:

1. **What is there** — the landscape, measured, cited.
2. **What the conversation was** — the argument, the positions, the thing worth disagreeing with.
3. **What landed** — the decision blocks, under their own heading when there are several.
4. **What is still open** — kept apart from what landed, so neither reads as the other.

### Capture the landing as it lands

**The state is written by whoever captures the landing — the press is his override, never his
chore.** A discussion that decided something gets `state=decided` written with its `chose=` and
`by=`, by the agent, in the capture: his experience of the document is coming to the top, reading
*"this much decided out of this"*, opening the decided ones, and **un-pressing anything that was
not really decided**. Making him click every block the room already settled is handing him
clerical work the capture existed to do — the blocks are editable in both directions, and that is
the point.

A decision carrying `chose=` and `by=` while still open is the in-between state, real and useful:
*said in the discussion, not settled by it.* The moment a discussion converges, the landing goes
on the block — without waiting to be told and without waiting for it to be final. What is captured
is where the conversation LANDED — the settled concept, not a transcript of who said what.

**And an acknowledgement is not a landing.** A finding reported and waved through — *"yeah, you
know, whatever"* — converged on nothing: `chose=` with his name on it says he argued his way to
that answer, and writing it over a shrug fabricates a decision he never made. The tell is a quote
with no *because* — a real landing of his carries its reason, and a quote that cannot carry one is
not evidence of a choice. When in doubt the block stays open with the case inside it — the state
already says not-landed, and the body never narrates it.

## Closing one

A plan is closed when every piece has become one of its endings, and the document says which on
the section's first line — `ARC → ARC-nnn`, `RFC → RFC-nnn`, `CARRIED → <where>` (a gap, a card,
work done directly from the plan), or `PARKED → <why>` — so the document can be read for what
landed without reading every thread. Nothing is deleted.

**A plan that produced no arc and no RFC still closes.** Every section carries its ending and the
document stands as the record. An RFC nobody needs is worse than a record saying the room looked
and found nothing to build — and a plan the work proceeds from directly is closed by the work
pointing back at it, commit by commit.

What an arc is — its shape, its objectives, their ownership rules, and how its dispatch is
conducted — is its own reference: `context("what does an arc look like and how is one dispatched")`.
