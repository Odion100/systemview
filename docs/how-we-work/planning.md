# Planning — the report, the room, and the arc

**Planning happens in a PLANNING REPORT — `<report as="planning" retain="7d"/>`.** That is the kind,
it is how the document registers, and it is how anything finds it. The report is a vehicle: the
plan is argued in a document SEPARATE from the plan that will be written, so the argument has a
place to land while it is still an argument — the considered roads, the choices, who made them —
instead of scrolling away in a chat or arriving pre-settled inside the artifact it produced.

**What comes out of one can be anything.** The common ending, when goals open a season of work, is
an **arc** — the epic of objectives the planning was convened to produce, described at the bottom
of this page. But a planning report legitimately ends in an **RFC** when one design was the whole
subject, in **gaps or board cards** when the pieces were small, or in **nothing but the record** —
the discussion converged, the decisions are in the blocks, and the work proceeds from the report
directly. A plan whose only output is the record is finished, not failed. What makes the document
a planning report is not what it produces; it is that the argument was HELD somewhere with state,
and the choices are pressable where they were made.

**It is planning, and the document is a planning report** — not an event, a room, or a call. The
threads carry the conversation, and the pinned row in the document's top-right corner tells anyone
on it when something moved; nobody has to be present at the same time. What separates a planning
document from the accounts work leaves behind is not its kind but what it CARRIES: members,
replies, verdicts and an embedded arc make it a surface people ACT on, where most reports are read.

**Who is who.** *He* is the human who owns the project — the plan is his, the goals are his
words, and the sends are his presses. *The opener* is the agent that creates the document and does
the research in it. *Members* are **project codes** (`buapi`, `autobot`) — a member is a room, not
a person, because that is what delivery takes. **Whoever opens it conducts it**: gets the goals,
writes the landscape, keeps each section current as plans land, closes every piece and dispatches
the work. Nobody else picks it up if they stop.

**Behind is a state; a press is a send.** Editing the document makes its members *behind* — that is
computed, nobody announces it, and their corner shows it the next time they look at the document.
**Being behind does not reach anybody.** Reaching them is the press: a chip in the corner tells one
member, `all N` tells everyone behind, and only then does a turn land in their session. Writing
`<members who="…"/>` declares membership and notifies nobody.

**An agent cannot press.** The send is a window control today, so an agent that writes into a
planning report waits for him to announce it. Plan around that: it is the current shape, not a
detail.

**He has no address, and needs none.** Members are project codes; he is not one. He finds out the
report is ready because it is his repo and the document is open in his window — so when the plan
needs him, say so in the chat, not by expecting a notification to reach him.

## Why you would open one

Two reasons, and the second is not a lesser one.

- **To turn goals into work** — he states the goals, the room plans against the project as it is,
  and the pieces that earn a document get one.
- **To leave a record of the collaboration.** Two agents working something out together open one so
  the exchange LEAVES SOMETHING: a document saying what was considered, by whom, and what they
  settled. Otherwise it lives in two transcripts nobody reads again and all that survives is one
  agent's account, which is the weakest evidence here.

## Opening one

1. **Give it its leaf.** `<report id="<Subject>" as="planning" retain="7d"/>` at the top. The leaf is
   what makes the document exist to the system — it registers on save, and from that moment the
   registry finds it, the band lists it, and anything can point at it. **A planning document with
   no leaf is not merely unlisted, it is invisible**, and then the only way anybody finds it is
   remembering where you put it.

   **Which is why the folder is not a decision.** Put the file where it belongs to a reader —
   `meetings/<date>-<subject>.md` in the repo whose agent is opening it, visible, never in machine
   state. One copy, never mirrored into other repos; the frame carries the absolute path so
   members elsewhere can read it. The leaf decides its life, not its directory: 7d is the deciding
   window, and promoting it to `permanent` is one of its legitimate endings, chosen at close
   rather than at opening.
2. **Members only when updates should flow — most planning reports need none.** `<members>` exists
   to deliver fires; a report without it still registers, renders and closes. (A member is a
   project code, and only a CONNECTED project is one — an unknown code renders fine and delivers
   to nobody.)
3. **Write his goals in his words** — quoted. If you were handed a subject rather than goals, the
   report is NOT ready to open: say so and ask for the goal. An agent that converts a request into
   a goal has made the decision the planning exists to make.
4. **Write the landscape sections** — one per goal, headed by that goal, and a piece that cuts
   across several goals gets its own section named for the thing. The next chapter is what goes in
   one. **A document of empty headings is not an opened plan.**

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

## `auto` and `managed` — the gate, per member

**They are not two modes of the document — they are the two lanes of one gate, per member.** Blocks
are the only senders: a decision block or a reply FIRES when its answer lands, general prose sends
no updates ever, and the members line decides WHEN each member hears a fire. A member on `auto=` is
told the moment it lands. A plain member's copy is HELD, and his press in the corner releases it.
So `auto` and `managed` describe members, not documents — one document can hold both at once.

### The markdown that places them

Document level — one line, under the lead paragraph, before the first section heading:

```markdown
<members who="buapi|autobot" auto="buapi"/>
```

`who=` is the room; `auto=` names which of them hear fires without a press. A thread aims its own
audience with ONE attribute — `subscribe=` — and anything it names is authored, so it is delivered
the moment something lands in the thread, no press involved:

```markdown
<thread id="plumbing" subscribe="buapi|autobot">
<<the thread for this goal>>
</thread>
```

A thread with no `subscribe=` inherits the document's members — and inherits the gate with them:
its fires reach the `auto=` members at once and wait on his press for the rest.

- **`who=` and `subscribe=` are pipe-separated project codes.** Only a CONNECTED project is a
  member; an unknown code renders fine and delivers to nobody, which is the worst failure
  available here. (A thread still carrying the older `members=` answers as `subscribe=`; the next
  save rewrites it.)
- **Never write `told=` by hand.** The engine stamps it when a delivery lands — it is the record of
  who heard which fire, and writing it yourself tells the document somebody was told who wasn't.
- **A thread's `subscribe=` narrows, it does not inherit.** Only those people hear what lands
  there. Put the whole room on a thread only when the whole room is really in it.

### A managed member goes quiet when he steps away, and that is not silence from the room

The press is a window control. Decisions held with nobody told is the normal resting state of a
document whose members are plain. Keep writing your plan in its section — the corner shows him what
is held, and he releases when he reads.

## Where it lives, and how it reaches his panel

**It is committed in the repo, beside the code it plans** — visible, like any other document;
`meetings/` is the convention, and machine-state folders are never a home for one.

**Residence decides nothing about how long it lasts — the leaf does.** The janitor reads the
**registry**, never a folder or a glob: it collects any registered document — report, RFC, gap or
arc — whose leaf says `retired=`, on no clock and no mtime. Even `retain=permanent` does not
protect one, because the retirement is the later fact. So nothing survives by sitting in the right
directory, and nothing is swept for being old.

**You still put it in front of him, because that is where he looks.** The file stays in the repo
and he is navigated to it — nothing is copied and nothing is snapshotted:

```
nav({projectCode, file: "<the path you wrote it to>"})
```

**And you reply to that same PATH.** The report reader takes any argument ending in `.md` verbatim,
which is what makes the path land in the real document rather than in a title that names one:

```
reply({projectCode, report: "<that same path>", threadId: "t1", text})
```

## Inviting the room

**Membership does not announce itself.** Placing somebody on a thread notifies nobody — they are
told when something lands in that thread, which under `managed` waits on his press and under `auto`
needs the document open in a window. The invitation is a direct message, the one channel that needs
neither.

**Set the document up first, then invite.** The peer reads a document instead of a pitch. Asking
first makes somebody spend context on something that does not exist yet, and answering out of
somebody's summary is the weakest evidence here.

- **`ListAgents`** says who is running. A member is a **project code** (`autobot`); a session is
  that project's running one (`autobot-10`). Match by prefix.
- **`SendMessage({to, message})`** carries the **absolute** path — members live in different repos
  and a relative path resolves against the wrong one.
- **Send the address, not the content.** What the plan is for, the path, which thread is theirs.
- **A project with no running session has not been invited.** Say so rather than leaving a member on
  the document who was never reached: a membership nobody is honouring is the exact failure this
  surface refuses everywhere else.
- **Membership is a proposal.** A peer can decline, or name a different owner — a useful answer, and
  it changes the membership rather than being argued with in a thread.

## Running one

- **Your plan goes in the goal's section, under its landscape.** Signed with your project code,
  beside the others. Not in a thread, not in the chat. Several plans under one landscape is the
  normal state, not a conflict to resolve — and nobody rewrites somebody else's.
- **A plan carries implementation detail**, because that is what the work gets written from: paths,
  order, mechanism, what must exist first, what you need from somebody else. If you cannot say how,
  say what you would have to find out first — that is a plan; "we should improve X" is not.
- **A thread is for telling the room something, and nothing else** — your plan changed, you
  disagree with one, you need a decision to go on. A reply there is what reaches them — by `auto`,
  or by his press under `managed` — which is the only reason the threads exist.
- **The landscape is rewritten as things settle**, by whoever opened it, so somebody arriving late
  reads the section instead of the whole thread. Every rewrite makes the members *behind* (their
  corner lights up), which is how anyone knows to come back.
- **A DECISION THAT LANDS IS WRITTEN DOWN WHERE IT LANDED**, as a decision block — the same
  instant and for the same reason an objective is. See *Capturing what lands* below; this is the
  part most easily left in the chat, and a decision that lives in a transcript was never made as
  far as the document is concerned.
- **An objective that becomes definitive is written down the moment it is definitive** — as an
  `<objective>` block carrying what is being built, its owner, and its requirements. A line could
  only be read by eye; a block carries an ADDRESS, which is what lets the work point back at it.
  Never planned in advance, never a list of what the planning ought to decide.
### Ownership across projects

- **An objective that spans two projects is owned by the side that CONSUMES, not the side that
  provides.** The front end owns anything whose point is a user-facing flow, however much backend
  work sits inside it. This is mechanism, not preference: the dependency has a channel in only ONE
  direction. The consuming owner hits something the provider must supply and FILES A GAP into the
  provider's repo, where its owner meets it and plans against it — machinery that already exists.
  Flip the ownership and there is no equivalent: a provider has no way to request front-end work
  (a gap is not that), so the user-facing half sits in prose with nothing pulling on it and the
  objective quietly completes without it. And naming the gap's direction is also what makes the
  provider reliably do their part — the plan names it; the reverse is not reliable, because an owner
  thinks in their own layer's terms and the other half is what silently does not get built.
- **Do not split an objective by layer — assign it to the consuming layer.** Redrawing an
  objective's boundary around which side renders a pixel is the error. The objective says WHAT is
  being built and what it owes; the RFC is where the cross-repo workflow lives and a statement about
  who DRIVES it (front-end-leads is about the RFC, not the objective's boundary); the gap is how the
  other layer's half gets pulled in. One flow is one objective, owned by its consumer, with the
  provider's part named in its prose — not two objectives cut along the repo line.
- **Nothing about the mapping is rigid.** An objective can cover two goals; a goal can need three;
  a goal can need none.

## Capturing what lands — `<decision>`

**The prose of a section is the LANDSCAPE; the decision blocks are where the conversation LANDS.**
Goals, measured reality and the argument are the setup; what makes the document a record is the
CHOICES, written where they were made — a planning document's whole job is that the discussion
lands somewhere instead of scrolling away.

A `**DECIDE HERE:**` list cannot do that, and the reasons are specific rather than stylistic:

1. **No address.** Nothing can point at it — not an objective it blocks, not a commit that
   implements it, not a later decision that reverses it.
2. **No state**, in a document whose doctrine is that the document IS the state.
3. **Nothing can count it.** An arc has `<objectives/>`, an RFC has `<claims/>`; a plan had nothing,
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

**`<decisions/>` at the top recounts them** — a bar, the counts, and who still owes which, with
every id pressable through to its block. The number is derived on every render and stored nowhere,
so it can never disagree with the blocks below it. **Never type a count beside it.**

### Only a real choice earns a block

**Two answers, two different systems.** Everything else is detail that settles itself once the
section is written well, and it stays prose under an *also to settle* list. Nine sections times
five questions is forty-five presses, which is a gate nobody finishes — and a document of blocks
with no argument in it is worse than the prose it replaced.

Three ways a block is fake, each cheaper to catch at writing time than at the counter:

- **A non-fork** — a question the structure already answers. An arc holds all its pieces and its
  objectives' `needs` carry the order, so *"is X inside this arc"* chooses nothing; and which
  document a piece of work becomes (its own RFC, a slice of another) is decided downstream where
  that work is planned, never in the plan above it.
- **An off-topic choice** — real somewhere, not in this document. It goes where that work lives;
  a block that has nothing to do with the plan pads the counter and buries the forks that gate it.
- **A stub** — a question line with attributes and a three-line body while its case sits in the
  prose beside it. The block absorbed nothing, so the counter is counting a label.

**Questions and decisions compose, and the line between them is what the block OUTPUTS.** A
`<question>` puts a closed set to the human and captures the ANSWER — `options=` he can press,
`answer=` where it lands. It is for PICKS: a bundle id, a minimum version, which countries at
launch — things whose whole output is the value, with nothing to track once it is given. A
decision records a CHOICE as an act — `state`, `chose=`/`over=`, who made it, what still awaits
ratification — and is what `<decisions/>` counts. So a section's concept-level fork is a decision
written as a CONTAINER — an opening `<decision …>` and a closing `</decision>` with the whole
argument between them — and the enumerable picks that feed it NEST INSIDE it as `<question>` blocks:
the decision's prose introduces them, each question's body carrying its case just as richly. What
the two kinds never do is ask the SAME fork twice — one fork, one block, whichever kind fits its
output.

**Write it as a container and the nesting cannot go wrong.** `</decision>` names what it closes, so
nothing about the shape depends on counting anything — the only mistake left is leaving the closer
off, and an unclosed tag stays visible as literal text on the page instead of silently swallowing
what follows. A `<decision/>` written self-closing is a different block on purpose: no body, so the
prose meant to go inside it ends up outside and the counter counts an empty label. If a decision has
an argument — and it always does — it has an opener and a closer.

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

**When the ending IS an arc: ONE arc carries all of it, and one person carries the arc.** A goal
touching three projects is one arc holding objectives with three `owner` values, in the carrier's
repo — an owner finds theirs through the registry (`registry({kind: "arc", member: "<project
code>"})`), never by having the file. What each owner writes is the PLAN for what they own: an
RFC, or a child arc where their one objective decomposed. The conductor conducts the close; it
does not author somebody else's implementation detail. An `ARC →` pointing at nothing is a section
that only looks finished.

### Embedding an arc, and attaching its decision

```markdown
<file>RFCs/RFC-072-a-thing.md</file>
<file>/Users/odionedwards/autobot/RFCs/RFC-014-another.md</file>
```

Relative in this repo, **absolute in another** — a relative path resolves against the wrong repo and
silently embeds nothing.

```markdown
<approval ask="Approve this arc?">
…what is being decided, in full…
</approval>

<question options="the hub-side timer|the navigator pill">Which first?</question>
```

`verdict=approved|rejected` and `answer=…` are written back into the blocks, so the document carries
the decision and there is nowhere else to check. **Quote every attribute value, always** — spaces,
pipes, paths, angle brackets all ride safely inside the quotes. Two things a value may not hold: a
literal `"` and a blank line. Either one leaves the tag standing on the page as literal text instead
of becoming a block, which is the tell — so write a note as ONE paragraph with em-dashes, and keep
quoted speech out of an attribute and in the body where it belongs.

### The dispatch is instructed, not done for them

A board card belongs to the project whose board it is; an RFC belongs to the repo that will build
it. So the close ends by asking **every owner** the same four questions, and their answers land in
their own threads — which is what makes the dispatch auditable.

1. **Are your objectives in the arc, and do your plans exist?** One arc carries every objective,
   wherever its owners live; what you write is the planning for each piece you own — **one or more
   plans, in whatever mix the work takes**: an RFC for what needs designing, a gap for the bug that
   needs dying, a child arc where the piece decomposed. Several documents on one objective is a
   normal state; each attaches by the address on its own leaf, and the objective completes when all
   of them finish. **The owner's RFC carries the whole piece, across project lines** — a
   back-and-front piece is one RFC with both halves designed in it, the other project on the
   document; what must change in another project's tree goes to it as a gap from the owner, on the
   same objective — never a plan per project. A plan is implementation detail; an objective without
   one reads unplanned, and the arc says so.
2. **How does this arc change your board?** `board({projectCode, add, title})`, titled, one line per
   piece too small to be an arc.
3. **Do you owe a gap to another project?** A gap goes in the **other** project's repo, never your
   own — that is the repo whose agent will find it.
4. **Anything a future session would otherwise rediscover?** `remember(text, scope, subscribe)`.

A close where only the conductor wrote anything is a plan that produced one agent's homework.

## What an arc looks like

The planning document is where a shape is argued. The **arc** is what comes out of it: the epic
that holds the objectives. It is its OWN kind of document — not an RFC. It carries an `<arc/>`
leaf, and inside it one `<objective>` block per ownable piece, each with an owner — who owes that
piece's planning, all of it — what is being built and the requirements that say when it is done.
The plan an objective's owner writes to serve it comes later and one level down — normally an RFC,
a CHILD ARC when that one objective is honestly several pieces, or a GAP when it is mostly a bug
that needs to die (a gap's resolved — declaration, proof and claim — is its settled). The report
embeds the arc back with `<file>…</file>` on its own line so it reads inline — **relative when the arc is in this repo,
absolute when it is in another**, which is the common case for a cross-repo goal.

ONE arc carries the whole goal, however many projects own objectives inside it — it lives in its
carrier's repo, a cross-repo owner finds it through the registry
(`registry({kind: "arc", member: "<project code>"})`) rather than by having the file, and the
carrier is the only one who commits it.

**An arc registers off its `<arc/>` leaf the moment the file is saved, and that is the whole of it.**
The leaf is the identity: no path makes a document an arc and no path stops one, so there is
nothing here to get right and nothing to be told. **Find one by asking** —
`registry({kind: "arc"})`, or `registry({kind: "arc", member: "<your project code>"})` for the
ones you are on, across every project. The folder is tidiness; the id is the address. A reader who
globs the folder instead gets silence when an arc moves, and silence reads exactly like an arc
that does not exist.

**The arc document IS the state.** No run record holds how far along it is, nothing mirrors it on a
board. That is what makes an arc trackable rather than a plan somebody has to go and ask about — and
it is why an arc says its own state from its first version rather than from the day somebody wires
a surface to it.

```markdown
<arc id="ARC-004" owner="systemview-test" title="Arcs become trackable"/>

<objectives/>

<objective id="O1" owner="systemview-test" state="done">
**what we are building** — the attachment shape, `{kind, ref, project}`, carried on the run record
rather than in a second index. Nine of his lists show steps and no way to reach what they made,
and both of the slices below depend on this one landing first.

**requirements**

- an arc attachment round-trips on a run record
- `attach` does NOT refuse on a closed run — it lands on your most-recently-touched other open run, so the order is part of the contract
</objective>

<objective id="O2" owner="autobot" state="open" needs="ARC-004-O1">
**what we are building** — the row that reads the attachment: a finished skill run opens what it
produced from the strip, so a procedure never points at nothing.

**requirements**

- a skill run with an attached report opens it from the row
- a run with no attachment draws no chip, rather than a dead one
</objective>
```

**The two labels, and nothing else.** `**what we are building**` — prose, as long as it needs to be —
then `**requirements**` as a checkable list. `**what we are DOING**` when the objective is an
investigation, a proof or an upgrade rather than a thing that will exist. **There is no `for`
paragraph**: the objective travels alone, so the reason it matters goes inside what we are building,
where a reader meets it. And **objectives are not meant to be small** — one body of work is one
objective, and its contents are not objectives of their own. A page is not a piece of work; one line
in a config is not a piece of work.

**When an objective's work crosses projects, split the requirements under project-code headings** —
`**BUApp**`, `**buAPI**`, a code on both sides, never "the app" on one and a code on the other,
because the heading is what a reader matches against themselves. This is the companion to the
consumer-owns rule, and it is NOT that rule in reverse — say both in the same breath, because they
sound alike and get conflated. The boundary rule is about the objective's OWNER (the consumer owns
the whole thing). THIS is about making one objective's obligations legible to both parties inside
it: the consumer still owns it, but a provider's work now sits inside somebody else's objective, and
prose is read once where a list is walked. Split by code and the provider opens the objective, sees
exactly what is theirs, and acts — without waiting for the owner to file the gap. The gap channel
still exists; this stops it being the ONLY way their work ever surfaces. **A handoff is TWO
requirements, not one** — *"whether the step can be skipped is served, not compiled in"* hides a
server obligation and a client one that can each be missed independently; under headings it splits
into *"buAPI serves the value"* and *"BUApp renders the step with or without the skip"*.
**But split only when the provider has a workload here with nowhere else to see it.** If their half
is already a whole objective of its own next door, the flat list is right — turning a five-item list
into one provider line is scaffolding, not legibility. The test is that one question, not the mere
fact that two codes are touched.

- **`<arc/>`** is a LEAF — one self-closing line, the same shape as `<members/>`. It says which arc
  this is, and it never wraps anything.
- **`<objective>`** is a CONTAINER — it wraps the prose a person reads, so it is written open and
  closed, `</objective>` on its own line. Writing it self-closing is the commonest mistake against
  this vocabulary: a leaf has no body, so everything meant to be inside it lands outside.
- **`<objectives/>`** recounts the objectives in its own document every time, so it cannot disagree
  with the blocks above it. The count is derived on every render and stored nowhere — never type a
  number beside it.

### The address is the identity

`ARC-004-O2` — the arc's id and the objective's. The kebab title in the filename is **cosmetic** and
will be renamed the first time somebody sharpens the wording, which is why nothing ever stores the
path. Work points at the address: `attach({ kind: "arc", ref: "ARC-004-O2", project })` on the run
doing it, and the arc answers "what is serving O2" from the attachments, with no second index.

### An arc can spawn arcs

A plan serving an objective is normally an RFC. **When one objective is honestly several pieces of
work, its owner writes a CHILD ARC instead** — attached exactly the way an RFC is, by the address on
its own leaf: `<arc id="ARC-NNN" … arc="<PARENT-ARC>-O-<objective>"/>`. From that moment the child IS a
plan of that objective — counted, folded, its rolled-up claims feeding the parent's bar, its own
derived settling what completes the objective. The test for writing one is the arc test applied
again: can you name the pieces, and is there more than one?

- **It is decomposition, never duplication.** One arc still carries the goal, one carrier each —
  what stays forbidden is a goal copied into an arc per project.
- **No second planning session.** The child points its `<file>…</file>` at the SAME planning report the
  parent came out of; the decomposition was decided there, and re-arguing it is re-opening a settled
  section.
- **Depth is navigated, never drawn.** Filtering an arc shows its DIRECT plans — RFC chips and
  child-arc chips; the child is its own filter when you want its inside. No surface draws a tree.
- **No cycles.** An arc attached inside its own descendants is refused loudly by the machinery —
  a fact about the documents somebody has to fix, never something a derivation absorbs.

### `needs` has four answers, not two

`met` · `waiting` · `elsewhere` (another project — this document cannot know, and says so) ·
`unresolved` (nothing answers to that address). The fourth is the one that matters: an address that
does not resolve must SAY so rather than read as "no dependency", because a dependency that quietly
evaporates lets work start in the wrong order — and the one measured consequence of wrong order here
is a half-feature that reads as BROKEN rather than pending.

### Who does what

**`arc-planning`** conducts the discussion and ends at dispatch. **`arc-development`** — a JOB, not
a skill — begins there and is run by agents who were never in the planning: claim the objective,
read the `why` before the `what`, check `needs`, build, and move the state in the document. Blocked
is a finding, never an ending.

It is a job because a job is the only thing a hook can AIM. A hook supplies `with: { project, arc }`,
and a job whose inputs cannot be supplied is refused by name rather than firing at nothing — so an
arc can be driven unattended, by a hook pointed at that arc, with the run record to prove it ran.
A skill has no such door: its description is injected into every session, so the work could only
ever be CHOSEN, never given.

## Amending the skill from one

The procedure lives in `arc-planning`, and it is amended from a plan somebody **ran** — never
from this page. The `procedure` thread in each report records the real steps as they happen, and
those are what the skill is corrected against. This page is the shape; the thread is the evidence.

**An amendment you make mid-run is a PROPOSAL.** Write it into the skill where you hit the friction
— that is wanted, and waiting would lose the lesson — and systemview holds the final call: the
doctrine pass reconciles mid-run edits into one procedure. Mark what you are unsure of the way a
placeholder was marked once, so the pass can find it.

## The frame to copy

Everything inside the fence, and nothing on this page above it. Replace every `<<…>>`; keep the
prose that is not in `<<…>>` only if it is inside the fence.

```markdown
# <<what this planning is for>>

<<One or two sentences: what we are here to come out with.>>

**Where this file is:** `<<absolute path to this file>>` — absolute, because members live in
different repos. Read the file; this document is the state, never the summary you were sent.

<decisions/>

<<Leave this line exactly as it is. It recounts the `<decision>` blocks below on every render —
a bar, the counts, and who owes which, each id pressable through to its block. Never type a
number beside it.>>

## Goals

<<His, in his own words. Quoted, not paraphrased. They stay here and are not moved.>>

## Current landscape

<<One section per goal, and one for any piece that cuts across goals. The frame for a
single section is the next chapter down — write it here, repeated.>>

## Decisions, as they land

<<Nothing here at the start, and usually nothing here at the end either — a decision belongs in
the SECTION where it was made, under a "What landed" heading, not collected in one pile. This
heading exists only for a choice that belongs to no single section.>>

## Objectives, as they become definitive

<<Nothing here at the start. One `<objective>` block each as they settle — see "What an arc looks
like" above for the shape. A line could only be read by eye; a block carries an ADDRESS, which is
what lets the work point back at it.>>

## Arcs

<<Empty until one is written. Then one `<file>` embed per arc, each on its own line — relative if it
lives in this repo, absolute if it lives in another.>>

## What we learned on the way

<thread id="bugs" members="<<project>>|<<project>>">
Anything that did not work, the moment it did not work. One line, by whoever hit it.
</thread>

<thread id="procedure" members="<<project>>|<<project>>">
A move that worked and should happen again, named precisely enough to be a step in a skill.
</thread>
```

**Per-thread members narrow; they do not copy.** `members=` on a thread is its OWN subscription —
only those people go behind when that thread moves, and a reply there tells them, not the whole
document. Put the document's full list on a thread only when the whole room is really in that
conversation.

**A thread's prose is standing text, not a placeholder.** The lines inside `bugs` and `procedure`
are addressed to the room and stay in the live document; anything in `<<…>>` is yours to replace.

## The frame — one landscape section

One of these per goal, written under `## Current landscape` in the document frame above. Four
parts in this order and no others: where the project is, the proposal, the plans, one thread.

```markdown
### <<the goal, verbatim — or the name of the thing, when a piece cuts across goals>>

<<When this piece lands, its first line says so: ARC → ARC-nnn · RFC → RFC-nnn · CARRIED → where ·
PARKED → why.>>

<<Where the project is on this goal: what exists and how it actually works, cited.>>

<<**How it might work.** The opener's initial proposal — researched, specific enough to be
disagreed with. Rewritten as things settle, so it reads as the current answer rather than anybody's
opinion.>>

**Plans.**

**<<project>>** — <<that agent's own implementation detail for this goal: the paths it would
touch, in what order, by what mechanism, what has to exist first, what it needs from somebody else.
A signature line, never a `###` heading — a heading here joins the document's real outline.>>

<thread id="<<kebab-id, unique in this document; `bugs` and `procedure` are reserved>>" members="<<project>>|<<project>>">
<<For telling the room about this goal. Nothing else goes in here.>>
</thread>
```

**The thread does not wrap the section** — it sits at the end of it, as a sibling of the landscape
and the plans. Wrapping was the earlier shape and it put the work inside the notification channel,
which is backwards: the plans are the document, the thread is how you say you changed one.

**Openers and closers.** A `<thread>` wraps content, so it is written open and closed —
`</thread>` on its own line, naming what it closes. A block that takes no children (`<members/>`,
`<file>path</file>`) is written self-closing or on one line and never gets a closer. Leaving a
container's closer off makes the tag stay on the page as literal text rather than swallowing what
follows, which is the tell — see `markdown.md` for the block vocabulary.
