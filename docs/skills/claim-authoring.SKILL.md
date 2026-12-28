---
name: claim-authoring
description: Write the CLAIMS a document owes — the checkable statements somebody walks later to find out whether it does what was agreed. CLAIMS ARE NOT ONLY AN RFC'S: an approved plan carries them (walk the design, after the verdict) and a spec report carries them (read off the diff, for work already landed). Use it when a verdict lands and a plan owes its contract ("RFC-075 is approved, write its claims", "extract the claims"), when an approved document still has none, when a spec report owes claims for work nobody scheduled, and to migrate claims that are numbered lines. One claim per thing somebody would check in a single look; experiential ones are declared here and nowhere later. Do NOT use it to write or converge the plan itself (rfc-authoring ends at the verdict and hands here), to MARK a claim met while building (rfc-execution), to write the spec proving one (spec-authoring), to walk pressed claims for drift (spec-maintenance), or for a gap's claims, written when the gap is filed (gap-authoring).
---

# Writing claims

A claim is a statement somebody can walk afterwards to find out whether the thing does what was
agreed. Writing them is its own step, with its own run.

**CLAIMS ARE NOT ONLY AN RFC'S.** Three kinds of document carry them, the three `claims.md` names —
an RFC carries claims, a report carries claims, and a gap carries them too — and they are written at
different moments, from different sources, in different numbers. Work out which you are in before
step 1, because the source of a claim is the thing that decides what it may say:

| you are writing | from | when | how many |
|---|---|---|---|
| **an approved plan's** — an RFC, or a child arc's own design | the DESIGN, because the design is what was approved | after the verdict | §1 below |
| **a spec report's** — the receipt for work nobody scheduled | WHAT WAS BUILT, read off the diff | after the work, there is no first phase | §1's granularity, the chapter's method |
| **a gap's** | the outcomes its fix will be checked against | when the gap is filed | one per checkable outcome of the need |

- **A plan's claims are §1 of this file** — walk the design, because a claim with no design behind it
  is one nobody agreed to.
- **A spec report's are the receipt's way and the method is the chapter's** —
  `context("how do I write the claims for a spec report")`. One difference is load-bearing enough to
  state here: the same agent wrote the work and now writes its claims looking at what it built, so
  the blind pass is handed the **DIFF** and asked *what should this be claiming* — otherwise the list
  is quietly fitted to whatever already passes. Everything in §1 about grammar, granularity,
  placement and the experiential declaration still applies.
- **A gap's claims are `gap-authoring`'s** — one per checkable outcome of the need, naming the OUTCOME and never the
  mechanism, because the fix belongs to whoever owns that repo and they may know something you do
  not. Do not restate its rules here.

**This is its own step because it happens at its own time.** For a plan, authoring ends at the
verdict — the document sits with an approval block waiting, and that run closes, because the next
move is a press and nobody should be chasing a human. When the verdict lands, the claims are
written, in their own run, so the work never sits in a procedure that cannot finish.

**The definition of a claim is not in this file.** It lives in the `how-we-work` corpus and is
retrieved — `context("what is a claim in an RFC and how do I write one")` — because every agent
reading *any* document with claims needs it and only the author of one needs this procedure. One
definition, or it drifts into two.

## Executing this skill

**The worklist is how this skill starts, advances and finishes.** Not a log written afterwards: the
system reads the list to know whether the procedure was followed, and this skill is complete when
every item on it is done — nothing else marks it complete.

1. **Before step 1**, put your plan for this run on the worklist with `source: "skill:claim-authoring"` —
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

## 1 · Walk the source — each piece becomes one or more claims

**For a plan, the source is the DESIGN** — walk it section by section, because the design is what was
approved and a claim with no design behind it is one nobody agreed to. For a spec report it is the
diff (the chapter's method, the table above). Everything from here down — the granularity rule, the
grammar, placement, the experiential declaration, the second opinion, the evaluation and the
completeness press — applies whichever source you walked.

**A UNIT TEST IS NOT A CLAIM.** A claim speaks at the level of a contract — **the published
surface**: API level, user experience level, an SDK you can wrap. What a client gets back when it asks, or what
a user gets. That is what the human reads to confirm things are how they are. So before asking how big a claim should be, ask whether the behaviour belongs in a
spec at all.

**And *below the level a spec speaks at* is a better reason to drop a claim than *hard to prove*.**
The second is about your convenience; the first is about what a spec is, and it is a judgment you
can defend. The trap it catches is reaching DOWN to the unit to find something provable — which
satisfies every rule about evidence and inverts the point of having a spec.

This is the same rule as writing from the user's side, arriving from the other direction: **a unit
has no user**, so a claim written from a user's point of view is hard to write at the wrong level in
the first place.

**THE UNIT OF A CLAIM IS A UNIT OF CHECKING, NOT A UNIT OF DESIGN — one claim per thing somebody
would check in a single look.** That is the test, and it is the whole of the granularity rule.
Indexing granularity to the design instead has no stopping condition: every sentence of a design is
something somebody could go and check, so a rule phrased that way never says stop, and it produced
49 claims from one RFC. Three separate statements about one screen's chrome are **one** claim,
because one glance at the live screen answers all three. A never-ending spinner and a false
"playing" state are **one** claim, because they are one lie seen at once.

**The arithmetic is why this is not a matter of taste.** Sixteen plans serving one arc at 24 claims
each is roughly 380 for one project's half, before the other repos. Nobody walks 380 claims — so
most are never marked, and an unmarked claim reads `unchecked` forever. A contract that degrades
into a wall of permanently outstanding statements leaves the document **less** legible than no
claims at all, which is the opposite of what the mechanism is for.

So fewer, each worth walking. One design section producing several claims is still normal where the
section genuinely holds several separate checks — the test is the look, never the paragraph count.

**And the claims are living specs, not a contract carved at approval.** Write each to be the best
current checkable statement of the design — because the design keeps moving, and when it does the
claim moves with it (design changed by decision → the claim and its spec adapt; code drifted → the
claim is authoritative). Extraction is the first walk, not the last.

The shape is **a sentence in the claim grammar — When / Upon / If for triggers, While / Never for
standing invariants, the comma carrying the arrow** (the definition and examples are the claims
chapter's: `context("what is a claim in an RFC and how do I write one")`) — and it has to
**survive being read out loud** —
no attribute syntax, no block names in the sentence; one written as *"the same `state=` `by=` `at=`
land on its opening line"* came back as *"the same state equals by Atlanta"* and the reader could
not recover it. Say each one aloud before you keep it.

**WRITE IT FROM THE USER'S POINT OF VIEW.** You are building software for users, so the claim says
what a user does and what they get: *When a user asks for something the system cannot give them,
they get a reason in words rather than a spinner.* The client's point of view counts the same way,
because a client asking a server for something is a user of it: *When the app asks the hub for a
record that is not there, it gets back an answer saying so.*

**And the subject is never the thing being acted on.** A record, a row, a document — those are
handled; they do nothing. *When a document is saved* has dropped its subject, and the sentence it
wants names who saved it, or who is looking at the result.

**So most of these sentences open one of a few ways.** Not a closed list — if yours starts somewhere
else and still names who is acting, keep it. But a claim that fits none of these is usually one that
has lost its subject:

| opening | for |
|---|---|
| *When a user…* | a person doing something |
| *If a signed-in user… / If a user who has…* | when which user it is changes the answer |
| *Upon a client asking… / When the app asks…* | the asking side of a call |
| *When the hub is asked… / Upon a service being asked…* | the answering side of the same call |
| *If nobody has… / When a user has never…* | the empty case, which is where most of them break |
| *While a user… / A user never…* | a standing invariant — the actor leads, *never* is the verb |

*When*, *If* and *Upon* are interchangeable, as the rows show — the column is about WHO comes after
one, never which of the three you reached for.

**Never *open* on a bare *"Never…"*.** It drops the subject before the sentence starts — the failure
this table is about, hidden in a word that sounds like a rule. It is reaching for one of two
subject-carrying sentences: a standing invariant (*"A signed-in user never sees another user's
data"*) or a negative trigger (*"When a user doesn't confirm in the window, → the draft is
discarded"*). The full spelling is the claims chapter's — `context("how do I open a claim so it
keeps its subject")`.

**And it finishes with that same actor on the receiving end** — *they get*, *they see*, *it gets
back*, *they are told*. A right-hand side with no verb is the same dropped subject at the other end
of the arrow: *"→ a playlist and a reason with words in it"* leaves the reader working out who ends
up holding either one.

The failure mode is a claim that reads true and cannot be checked:

| no | yes |
|---|---|
| Attachments are general | When you attach a report to a lane's run and to a card, both take it |
| The document is the single state | When you edit the state in the file, the row changes with no other write |
| The parser is shared | Never two parsers — a grep for a second finds nothing |
| `::claims` counts marks, not proofs | A passing proof never moves the met count — only a press does |

**That last row is the one authors get wrong by sounding right.** A claim that reads as common
sense has not said what it protects against; write the guarantee, not the arithmetic.

If you cannot write the "do this" half, the decision was never concrete — which is a finding about
the design, handed back to whoever wrote it — not a reason to write a vaguer claim.

**YOU DO NOT CHOOSE THE KIND. A BLIND SUBAGENT DOES, AND YOU WRITE ITS ANSWER IN.** Write the
statements; leave `kind=` off every one of them. The classification is the judgment you have an
interest in — every step down from contractual exempts you from writing a spec — so it is not yours
to make and then have checked. An opinion bought after you have already picked is not a check on
your pick; it is an opinion arriving at an anchor you set, and the reconciliation hands the last
word back to the party with the interest. Choosing first and reviewing second launders the bias
instead of removing it.

The rest of this section is what the subagent needs to be able to decide, and what you need in order
to read its answer. Three kinds, and a reader says them out loud — a contractual claim, a
behavioural claim, an experiential claim. They differ by who answers and by how the answer rots:

| `kind=` | owes | who answers | how it rots |
|---|---|---|---|
| **contractual** — the default, silence included | a `::test` or `:::run` | the system, from inside the document | it does not |
| **behavioural** | a `:::cmd`, or a spec, which is stronger | a person, out of band | true only while somebody runs it |
| **experiential** | anything shown — a shot, a file, the branch | a human's eye | a snapshot of one moment |


A `:::cmd` and a `:::run` are not the same instrument and the difference decides whether a
behavioural claim's proof is what it looks like — `context("what is a run block and how is it
different from a cmd block")`.

**HOW YOU CHOOSE: start at the top and descend only when the tier above is IMPOSSIBLE.** One
question per step, in this order, and the first yes is the kind:

1. **Could a `::test` or `:::run` answer this?** Is there a door the system can call — or one you
   could wrap? If yes it is **contractual**, and it stays contractual while the spec is merely
   UNWRITTEN. Unwritten is not unreachable, and that distinction is the whole of this step.
2. **Could any program answer it, by a command somebody runs?** The project's own suite, a script, a
   grep that settles it. If yes it is **behavioural**.
3. **Otherwise only a person's eye settles it** — it is **experiential**.

**AND REACHABLE MEANS ADDRESSABLE, WHICH IS WHERE THIS STEP IS ACTUALLY DECIDED.** A `::test` names
a NAMESPACE on a running service — not a file path — and a `:::run` is a sequence of live calls. So
step 1 is not *could a test be written for this*; it is **is there a door to call, or one I could
wrap**. A repo whose claims are all about what a screen shows, with no service behind them, has no
contractual door until somebody builds one — and building a testing layer nobody asked for is not
reachability, it is a different project. Measured on one client RFC: a first pass reading step 1 as
*could a test be written* classified sixteen of twenty-one contractual; asked what each one would
ADDRESS, eleven moved back down.

**A door is not only a method.** A spec's Events section subscribes to what a service emits — a step
whose method is `on`, asserting the payload — so a claim about something being ANNOUNCED is
addressable. And a facilitator you could write is a door: a function that drives a surface the
system cannot dial directly is still a real client of it. Unwrapped is not unreachable, the same way
unwritten is not.

**AND THE REASON THE LOWER TIERS EXIST IS THAT FORCING A PROOF A CLAIM CANNOT CARRY PRODUCES A
WORTHLESS TRANSLATION.** *"The dashed badge reads as an invitation"* can be made to pass
`expect(badge).toHaveClass("--invite")` — true, and claiming nothing the claim claimed. One tier up
it is the same move: a cmd wrapped in a test chip to look contractual asserts that a command exited
zero, not that the published surface behaves. So descending is accuracy, not concession, which is
exactly why it must be driven by what is reachable and never by what is convenient.

**THE ONLY LEGITIMATE REASON TO DESCEND IS THAT THE TIER ABOVE CANNOT BE REACHED, NEVER THAT IT
WOULD BE WORK.** Both failures are easy and they look nothing alike: descending because a test is
inconvenient is how a contract becomes a screenshot, and refusing to descend when there is genuinely
nothing to address is how a claim sits unproved forever while everybody agrees it is true.

**And when part of what a claim rests on IS answerable by a pure function — a computation, a
resolver, a rule about which state wins — that function's test is EVIDENCE for this claim, in its
fold.** It does not become a claim of its own. Splitting it out looks like recovering a tier and is
the reaching-down this section exists to stop: you buy a stronger-looking kind by claiming something
smaller than what you meant, and the thing a person actually experiences goes unclaimed. Every kind
accepts a spec as evidence, so the checkable part is still checked.

**AND THAT ORDER IS WHY SILENCE READS CONTRACTUAL — the strictest.** You begin at the top, so saying
nothing leaves you there; every step down is a visible edit somebody can question, and nothing lands
in a weaker tier by writing nothing. Contractual SUPERSEDES behavioural, so a stronger proof always
resolves a weaker claim — descending is allowed, claiming up by silence is what the default stops.

**THE DECLARATION EXEMPTS THE SPEC, NEVER THE PROOF.** Every claim embeds evidence in its own body
or it never reads `met`; `kind=` only picks which evidence counts. An experiential claim — *"the
dashed badge reads as an invitation"*, *"it could be bolder"* — still owes something shown.

**AND IT IS CLASSIFIED NOW, nowhere later.** An agent facing a spec it would rather not write will
discover the claim was experiential all along; at authoring nobody yet knows which proof is
inconvenient, so the classification costs nothing to make truthfully. The completeness press (§2)
freezes it, which makes a later change a visible edit to an approved contract.
`context("what does a claim's proof owe")` for the doctrine.

**ON A CLIENT, EXPERIENTIAL IS USUALLY THE HONEST ANSWER RATHER THAN A DODGE — do not write the
declaration as though the author were caught at something.** His ruling: *"anything that's UI is for
me to experience. I don't know how the fuck you think you're gonna write a spec to answer these
questions."* Whether a band is absent, whether a chip reads right, whether a screen looks live is
settled by his eye and by nothing else, and in a client the author frequently has no test surface to
write against even in principle — so a high proportion of experiential and behavioural claims there is a reading of
what the project can prove, not an author avoiding work. The suspicion below is aimed at the case
where a spec was POSSIBLE and skipped; it is not an accusation to answer when the claim is about
what something does to a person looking at it.

What still holds, and it is the part worth your attention on a client: an experiential claim owes
its shown evidence like any other, and **where a pure function answers part of what the claim rests
on — a computation, a resolver, a rule about which state wins — that function's test goes in the
fold as EVIDENCE.** An experiential claim accepts any evidence, a spec included. Do not split it
out into a claim of its own: a unit test is not a claim, and a separate claim at that level buys a
stronger-looking tier by saying something smaller than what you meant.

**BUT ACCEPTS IS NOT OWES — the spec rides ALONGSIDE the shown evidence and never replaces it.** The
sentence above says what the fold may CONTAIN; the kinds table says what DISCHARGES the claim, and
for experiential that is shown evidence, full stop. **A spec alone never discharges it.** Read
without this clause the licence is quotable into meaning the opposite — which is not hypothetical:
it is what put the spec blocks into `claimKinds.js`'s discharge set for this kind, four lines above
a `says` string promising the author the opposite, until G-117.

**SEND THE BARE STATEMENTS OUT TO BE CLASSIFIED.** One blind subagent pass, told to retrieve the
law itself rather than trust your account of it, asked for each claim's kind and the reason. It has
the statements, it has the plan, and it has the codebase — what is wrappable and which doors exist
are things it finds by looking, the same way you would. Hand it nothing else. The procedure is
`context("a second opinion")`; follow it rather than improvising, because the part that makes it
work is counter-intuitive and this skill now depends on it entirely: the brief must not contain a
verdict of yours, and you have none to leak because you did not make any. Nothing labelled
*context* or *relevant realities* either — that is where a verdict travels when you have agreed not
to send one.

**If it comes back asking what a claim means, that is a finding about the claim.** A statement a
reader with the plan and the codebase cannot place is one nobody can check later either — fix the
sentence rather than explaining it in the brief.

**Then write its answers in.** The pass decides the kinds; that is the whole of it. You do not
override it and the document says nothing about any of this — it is the procedure, and a line
repeating it on every document carries no information.

**If the pass cannot run — the subagent is declined, or there is nobody to ask — the claims stay
UNDECLARED and you say so.** Undeclared reads contractual, the strictest, so nothing gets a weaker
obligation for free while the question is open; what the document owes is a line saying the
classification has not been made and by whom it was not made.

Write it in the accounting beside the completeness press, and leave the item where it stopped rather
than marking it done — a missing classification the document admits to is recoverable, and one the
document is silent about is not. **And do not fill the gap yourself.** Classifying them "just to
have something" is the exact act this step exists to replace, and it is worse than leaving them
undeclared because a kind written by the interested party looks identical to one that was decided.

**NAME AN OWNER ON EVERY CLAIM.** `owner=<projectCode>` on the claim line, written out on all of
them — not only the ones that leave your repo.
Plans are cross-repo on purpose, so a document routinely describes behaviour whose provable half
lives somewhere else — and a claim's kind follows WHERE IT IS CHECKED, not where the document sits.
Unowned, the whole contract reads at the weakest tier your repo can reach and the defended half goes
unnamed. The owner builds it, writes its proof, and makes its mark. Do not route these to gaps instead — a
gap is a problem to FIX, and when the other repo's verb already works there is no gap to file and
still a behaviour worth claiming.

**AFTER THE CLAIMS APPROVAL, WALK THE CLAIMS THAT LEAVE THE REPO — each is a DESIGN or an ASK,
and the asks owe gaps.** The review sits at the end, once the completeness press lands, because
that is the moment the set stops moving — the walk reads the final contract, not a draft of it.
Of each one, a single question: does THIS document design the thing — the shape, the fields, the
order, concretely enough that the owner builds what is specified — or does it only name the need,
with the mechanism left theirs to choose? A designed claim is the contract and nothing more is
owed. An ask owes a GAP filed into the owner's repo (`gap-authoring`, whose gate also checks the
need is not already filed or already designed there — at most one gap per need, ever), because a
gap is where an undesigned need lives: the owner meets it in their own repo, and accepting it is
what obliges their design. A gap and a claim stating the SAME outcome is correct rather than duplication — one
is the need where the owner lives, the other is the contract in the plan — and if the two
sentences disagree, that is a finding. Measured: five gaps were once retired against cross-repo
claims; four held, because the RFCs specified the mechanism, and the fifth's own evaluation said
the verb's shape was "theirs to design" — that one had to be restored. Filing the gap at
authoring is what makes it an output of the contract instead of an accident somebody notices.

**Name a REVIEWER on the load-bearing claims — another AGENT, never a subagent of yourself.**
`reviewers=<projectCode>` on the claim line: the named agent renders as an unfilled badge until it
independently signs, and it HEARS the claim's marks (reviewers join the fire audience). A subagent
is your own context wearing a different hat — its signature is yours twice; a peer has its own
session and its name on the badge means a second mind looked. Earned, like proofs: the claims whose
marks will be doubted, not all of them.

**Owner and reviewer answer different questions and the tell is simple:** would they be writing code
or reading somebody else's? Writing is an owner; reading is a reviewer. They coincide in one case —
an owner in another repo is already the independent party, so a claim they own and mark needs no
separate reviewer. A claim you own in your OWN document still earns one.

**Each claim is a `::claim` block, never a numbered line.** A numbered list can be read and never
marked; a block can be pressed, and the press writes who checked it, when, and what they saw into
the line. The number you see is the block's place in the document, so never write one into the
statement; `id=` is the address and stays stable when claims move.

**AND THE CLAIMS GO AROUND THE WORDS — under the design they are claims ABOUT, not in a list at
the end.** A claim sits beneath the paragraph it checks:

```markdown
### 4.2 · The resolver answers `elsewhere`

<the design, as written>

::claim[Resolve a path owned by another project → the answer names that project, not this one]{id=c-resolver-elsewhere}
::claim[Resolve a path owned by nobody → it comes back as a machine address, openable]{id=c-resolver-unowned}
```

**The id is a NAME, not a position.** `c-<the thing claimed>` — it is what the claim is called out
loud, what the roll-up's link row shows, and what the card's header wears; plain numbers are for a
document that is genuinely a checklist. Ids are free text already — naming costs nothing and makes
every pointer legible.

Appended at the end they are an appendix: a reader finishes the design and starts the document
again from the top working out which claim belongs to which paragraph, and the author writes each
one having already left the section it is about. Beside the words, the design and its contract are
read once, together — and **a section with no claim under it is visibly a section nobody agreed to
check**, which is the thing a list at the end can never show.

**The `## Claims` section holds the completeness press** — the one progress bar is under the leaf,
so this section is the press and nothing else:

```markdown
## Claims

:::approval{ask="Is this the complete list of claims for RFC-NNN?"}
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
:::
```

**WHAT THIS COSTS, AND IT IS REAL: completeness stops being readable in one breath.** The press
above asks one question — *what is NOT here* — and that was cheap to answer while every claim sat
in one place. Spread through the document, nobody can scan the set. So the author owes the press
something it can be judged on: **walk the document section by section before offering it, and write
the accounting in the Claims section BESIDE the press — never inside the approval's body.** He
presses the document, not a stuffed block; the body stays its two sentences — an approval body
stuffed with forty claims of accounting is the one part of the document a presser refuses to
read, so anything inside it was never reviewed. A section with nothing to check is
a legitimate answer — prose, a non-goal, a restatement — but it has to be a stated one, because
the alternative is a contract that is complete only where somebody happened to be paying attention.

**Grouping does not disappear, it moves into the statement.** The old list grouped by WHERE
SOMEBODY STANDS — the window, a document, the chat, the host, the files — because the reader
walking claims after a slice lands walks one place at a time. Beside the design that grouping is
gone, so each claim's "do this" must name its own ground plainly enough to be walked from: *"in the
window, press…"*, *"on the host with no window, run…"*.

**A claims list written before the verdict is a list of proposals**, and proposals cannot be checked
against anything. That is why the claims are written HERE and the empty section with its approval block was born
with the document, so the arithmetic of `approved` was right from the first press. Fill in the
blocks where they belong and use the section that is already there; never append a second one.

**A PRE-BLOCK RFC — numbered claims, written before `::claim` existed — IS MIGRATED, NOT LEFT.**
RFC-072 carries 73 of them, which means that document cannot say whether it was built: a numbered
line has nowhere to put a mark, so `::claims` counts nothing and the STATUS heading would be a
sentence somebody typed. Converting is mechanical — each line becomes a block with an `id` and
moves under the section it checks — and it does not need a new press: the completeness approval
already on the document covered that list, and migrating is a change of FORM, not of contract. If
a line turns out not to be checkable as written, that is a claim to narrow and say so, not a
reason to leave 73 unmarkable.

**THEN EVALUATE — under each claim group: "Do these claims add up to the intent?"** The claims are
split through the document, so the evaluation splits with them: beneath each physical group of
`::claim` blocks, one short passage opening with that question in bold, answered in words — a
JUSTIFICATION, written by reading the claims against what their section promised. Never a
conditional restatement of the design ("if these hold, X happens" evaluates nothing — it is the
design wearing a different mood). Name what the group covers, claim by claim, and name what it
does not: a remainder can be legitimate — conduct bounded in another document, a wording decision
handed to the press — but it must be stated. **A gap the evaluation finds becomes a claim NOW,
before the press.** Measured on this step's first run (RFC-078): one author's forty claims, a
blind second opinion, and a per-section coverage walk all missed that nothing claimed a
switched-off nudge is actually OBEYED — control of the record was claimed, the machinery's
obedience to it was not; this evaluation caught it in its first group. The cross-group remainder —
what no single group buys — goes in the completeness approval's body, where the whole set is
judged.

## 2 · Offer the completeness press

One thing is being decided and it is not quality: **is the list complete?** Say so when you offer
it, because completeness is only cheap to judge at this one moment — while the design is settled and
still in his head. Later it costs a re-read of the whole document, which is the cost this entire
mechanism exists to remove.

## Done when

- Every piece of the design has one or more `::claim` blocks, each sitting **beneath the paragraph
  it checks** — never a list at the end, so a section nobody agreed to check is visibly bare
- **Each claim is one thing somebody would check in a single look**, and the set is short enough
  that somebody will actually walk it. Read the list back and merge every pair that one look
  answers: a count nobody walks leaves every claim reading `unchecked` forever
- Each claim is a sentence in the claim grammar that **survives being read out loud**, with its
  ground named plainly enough to be walked from, and an `id` that is a NAME rather than a number
- The experiential ones carry `kind=experiential`, declared here and nowhere later, and a blind
  second opinion has voted on that classification — the author is the party with an interest
- Reviewers are named on the load-bearing claims, by stake, and they are other AGENTS
- Each group carries its evaluation beneath it — "Do these claims add up to the intent?" answered in
  words, any gap it finds promoted to a claim **before** the press, remainders named
- The accounting sits BESIDE the completeness press, not inside the approval's body
- The completeness press has been **offered**, and the procedure does not wait on it: the next move
  is a human's, so this run closes rather than chasing one
