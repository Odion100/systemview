# Claims — a statement somebody can check

## What a claim is

**A claim is a sentence that makes something checkable by somebody who WASN'T THERE.**

That is the whole definition, and every property below falls out of it rather than being a rule to
remember. The person who checks your claim did not hear the conversation, cannot ask you what you
meant, and arrives after the thing was built — so:

- **They cannot ask what you meant**, so a claim is an ACTION WITH AN OUTCOME, never a property the
  system has. *"Attachments are general"* tells them nothing; *"attach a report to a lane's run and
  to a card — both take it"* tells them what to do.
- **They may be HEARING it**, not reading it. So it survives being said out loud: no attribute
  syntax, no block names inside the sentence. One written as *"the same `state=` `by=` `at=` land on
  its opening line"* came back out loud as *"the same state equals by Atlanta"*, and the listener
  could not recover it.
- **They have to GO somewhere to check**, so a claim implies a place to stand — the window, a
  document, the chat, the files, the host with no window. That is also why a list of claims is
  grouped by place and not by section of the design.
- **They arrive LATER than you**, so a claim carries a state — and `unchecked` is honest without
  being finished: nobody has looked. Silence is not a pass and it is not a failure; it is
  outstanding. A claim somebody marked met but never proved is a different state again, and the
  document says so by name rather than counting it as met.
- **Their trust in a mark is worth exactly what the mark rests on**, so a mark carries a statement
  of what was seen, and the evidence rides in the claim's own body. A claim with no evidence can
  never read `met`.
- **One thing each.** If checking it means doing two separate things, it is two claims.

**Nothing in this definition says WHEN a claim is written.** The procedures answer that —
`rfc-authoring` and `rfc-execution` for a plan's claims, the report-writing skill for a report's —
and a rule phrased as a moment would be both misplaced and wrong, because nothing freezes:
documentation, test and functionality adapt to each other on the owner's decision.

## Why the word is the ordinary English one

A test assertion is a claim about the code; this is a claim about the design or the work. Same shape
of statement, different checker — and when a claim later gets discharged by a test, **that test IS
the claim moved into code**, which is why a claim naming no test is not a weaker thing than a test.
It is the same statement standing one level up, where a person can read it.

## Where claims live — an RFC, a report, or a gap

**Claims are not an RFC's furniture.** An RFC carries them, a REPORT carries them (usually
`as=spec`, the receipt for unscheduled work), and a GAP carries them too — one or more, the
statements its fix is checked against: one gap is one NEED, but a need with several checkable
outcomes gets a claim per outcome, like anything else. **Only two things differ anywhere and both are the RFC's: nothing is a claim before
the verdict, and the completeness press settles the SET as the contract — as agreed now, not as a
lock, because the spec goes on living and a later design change edits the set in the open.**
Everything else on this page applies in all three.

A report is where work off a board card ends up, so unscheduled work has claims like anything else.

So if you have just done unscheduled work and there is no design document, you have claims. They go
in a spec report, and the procedure for writing them is a report's rather than a plan's:
`context("how do I write the claims for a spec report")`.

**AN RFC CARRIES TWO APPROVALS AND THEY ARE DIFFERENT DECISIONS: the FIRST approves the DESIGN, the
SECOND approves the CLAIMS.** It reads `approved` only when both carry a verdict — an RFC is not
approved until its claims are.

| where | what is peculiar to it | its procedure |
|---|---|---|
| an **RFC** | nothing may be claimed before the verdict (until then it is a proposal), and the SET is frozen by a completeness press — the list becomes the contract | `context("how does an RFC write and press its claims")` |
| a **report**, usually `as=spec` | the work exists before the claim does, and nobody may ever press it — so the claim has to be useful UNMARKED | `context("how do I write the claims for a spec report")` |
| a **gap** | closing it owes evidence, so its claims are the statements the fix is checked against | `context("what does a gap owe to close")` |

Everything else on this page is the same wherever the claim sits.

## A claim is not an objective, a slice, or a test

Four nouns that each do different work, and conflating them is how a design ends up tracked twice:

| | what it is | who closes it | the evidence |
|---|---|---|---|
| **slice** | a landing unit — what ships together | whoever built it | a commit |
| **objective** | work somebody owns, in an arc | the owner, by pressing | their say-so |
| **claim** | an assertion the finished thing must satisfy | a person checking | what they found |
| **test** | one way a claim gets discharged | the suite | a passing run |

The claim outlives all three. Slices are gone once they land, the objective closes, the test moves
into the code — the claim is the only one still readable as *what we agreed this would do.*


## Writing a claim

**Write the action, not the property.** The failure mode is a claim that reads true and cannot be
checked:

| no | yes |
|---|---|
| Attachments are general | Attach a report to a lane's run and to a card — both take it |
| The arc document is the single state | Edit an objective's state in the file; the band row changes with no other write |
| Progress is derived, not stored | Delete every run record for an arc; `<objectives/>` still counts correctly |
| The parser is shared | Never two objective parsers — a grep for a second finds nothing |

The shape that works: **do this → this should happen.** If you cannot write the "do this" half, the
thing being claimed is not concrete yet — which is a finding about the design or the work, not a
reason to write a vaguer claim.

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
| *While a user… / A user never…* | a standing state rather than a trigger |

*When*, *If* and *Upon* are interchangeable, as the rows show — the column is about WHO comes after
one, never which of the three you reached for.

**And it finishes with that same actor on the receiving end** — *they get*, *they see*, *it gets
back*, *they are told*. A right-hand side with no verb is the same dropped subject at the other end
of the arrow: *"→ a playlist and a reason with words in it"* leaves the reader working out who ends
up holding either one.

**AND IT HAS TO SURVIVE BEING SPOKEN.** No attribute syntax in a statement, no block names — those
belong in the note, where they are being described rather than said. Read it out loud before you
keep it. One written as *"the same `state=` `by=` `at=` land on its opening line"* came back as
**"the same state equals by Atlanta"**, and the reader who hit it could not recover the sentence at
all: *"mark a container clean. Hmm. I don't know."* A claim nobody can read aloud cannot be walked,
cannot be voiced, and cannot be quoted in a mark's announcement — which is three surfaces, not a
style preference.

**And a claim that reads as common sense has not said what it protects against.** *"`<claims/>`
counts marks, not proofs"* invites the obvious answer — of course it does, why would it not — and
the thing worth writing down was the risk it rules out: a proof exiting zero must never advance the
document toward *built*, because only a person's press may do that. Same fact, and now a reader can
tell why anyone claimed it. If the statement sounds unarguable, you have written the arithmetic and
not the guarantee.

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

**Granularity comes from whatever the claim answers to.** On an RFC that is the verdict block: each
thing approving committed to becomes one or more claims — rarely one, because a design commitment is
usually three checkable behaviours, and four commitments producing twelve claims is normal. On a
report it is the WORK: read what changed and state what it should now do, one checkable behaviour at
a time.


## Read the main clause for vagueness and every SUBORDINATE clause for commitment

**A vague claim and an over-committing claim fail differently, and a reviewer hunting one will miss
the other.** The cleanest statement of it is a reviewer's own, after being shown the miss: *"I was
reading the claim for vagueness when the thing wrong with it was a commitment. Those fail
differently and I handed you the lesser one."*

| | what it is | how it fails | how it is caught |
|---|---|---|---|
| **VAGUE** | a word with no threshold — *visibly*, *properly*, *reasonably* | unmeasurable | try to write the assertion and find there is nothing to assert |
| **OVER-COMMITTING** | a subordinate clause promising a CONSEQUENCE the mechanism does not deliver — *so a client can…*, *so a reader never…* | **measurable and false**, or not measurable at all | nothing — it survives review because the measurable half passes |

**Its tell is grammatical: a `so …` or `which means …` clause hanging off a true statement.**

**Measured 2026-12-31, two repos, two shapes of the same fault.** A filed claim read *"A bracket
round that holds no matches answers how many teams will ARRIVE in it, so a client can draw the
round's shape without walking back through earlier rounds."* The review flagged **arrive** as soft
and offered the filer two options, both about the word. The word was survivable; **the clause after
the comma was a promise and it was false** on the population the gap was about — the field reads `0`
while entries are open, so a client cannot draw that round and reaches for the forecast beside it,
which is the exact derivation the gap existed to end. Every checkable part would have gone green.
The same day, a blind pass cut two clauses of the other kind — *"so a partial answer can never be
read as a complete one"*, *"so the two failures are not read as one"* — not false but
**unfalsifiable**, statements about how a reader reads, doing rhetorical work inside a contract. A
prover must either ignore such a clause or invent a reading test for it.

## Delete the promise rather than soften it — the main clause is what the design pays for

**This is the remedy for the section above, and it is a `##` of its own because that section split at
2,052 characters the first time it was written and its remedy landed in an unaddressed `2/2`** — the
half a reader in trouble actually wants, reachable only through the diagnosis. The chapter's own rule
about chunk structure applied to the chapter.

**Delete it, do not soften it.** The main clause is
usually what the design actually pays for, and the promise is usually the reason the claim exists —
which belongs in the prose around it, where a reader can be convinced, not inside the sentence a
prover has to discharge.

**The nearby failure is NOT this one.** *A measurement is not its consequence* is about a sound
proof whose MARK asserts something nobody observed; this is about the claim's own sentence, before
any proof exists. Same shape — an overreach attached to something true — one layer apart.

## Checking the claims once the work has landed

Walk the list in order and **mark each block**. A press in the window, or for an agent the four
attributes written onto the line. **And gather the evidence for the whole walk in the console
first** — `mcp__systemview__console` (RFC-105) presses every door the claims name as ONE composed
script (sign in, build the state, call, read back — the echo returning what actually ran beside
each answer), where walking one probe at a time carries the state in the walker's head, which is
where wrong facts come from. The marks themselves stay one per claim through the mark verb, whose
refusal layer (no met without a note) deliberately has no service door to route around.

- **met** — `state=met by=<you|projectCode> at=<ms> note="what was done, and what was seen"`.
- **not met** — `state=unmet … note="what happens instead"`. This is the valuable outcome and it is
  why the list exists.
- **unchecked** — **no attributes at all.** Nobody has looked. Honest, and never the same as met.
  There is no state to write for it: the window's writer has exactly two (`STATES = ["met",
  "unmet"]`), and `normalizeState` returns empty for anything else, so a hand-written
  `state=unchecked` is neither refused nor honoured — it normalizes to empty and lands in the
  derived `unchecked` bucket exactly as writing nothing would. It reads on the line as though the
  claim were marked, while saying nobody looked.

### `by=` belongs to the MARK, never to authorship — and the obvious repair makes it worse

**The `mark` verb stamps `by=` as the caller and says so ("by= is stamped as YOU; it cannot be
set"), so `by=` on a claim answers one question: who has CHECKED it.** It is a signature list —
a countersigner agreeing with the standing state APPENDS on `|`, and a flip stashes the outgoing
signers into `metBy=`/`unmetBy=` — but appending needs a standing `state=` to agree with. **A
name parked in `by=` BEFORE any mark is not a signature; it is data the first mark consumes.**
That is the trap: a claim written with `by="<filer>"` to carry the filer's credit loses it on
the first real mark — measured 2026-12-31 on systemlynx G-197, where BUApp's outcome sentence
was lifted verbatim into the gap carrying `by="BUApp"` and no `state=`, and the owner's first
`mark` rewrote it to `by="systemlynx"` — and the loss reads as a deliberate re-attribution
rather than as the tool's doing.

**Do not hand-patch it back.** Setting `by=` to the filer makes the NEXT mark misattribute, and
from then on `by=` lies about who checked — a worse defect than a gap in who wrote, because the
mark is the half a reader acts on. Authorship goes in PROSE, where no verb rewrites it; on a gap,
the LEAF's `by=` is the attribute that durably holds the filer's name. The bite lands on gaps
specifically because filer and marker are structurally different parties there — an outsider
writes the claims and the owner marks them — where an RFC's author and walker are usually the
same seat.

**An agent's mark carries a statement, or it is not a mark.** An agent's word is only as good as
what it rests on, so `by=<projectCode>` without `note=` counts as unchecked. The human's press is
its own evidence — he looked — and his note is optional. An agent marks the claims it can check
itself — the greps, the host with no window — before the human gets there; the human marks the ones
that need eyes. Both read off the same document, so opening it shows which claims were verified, by
whom, and on what. An unmarked claim reads **unchecked**, visibly — **silence is not a pass.**


## A claim nobody CAN check from here — the blocker is NAMED, or the claim says nothing

**`unchecked` holds two different facts and only one of them is about nobody looking.** The count
cannot tell them apart — it is derived by subtraction (`unchecked = total − met − unproved − unmet`),
so a claim nobody has opened and a claim somebody opened, worked out, and could not check land in the
same bucket. The difference lives in the note or it lives nowhere.

So when a claim cannot be checked from where you are, **the note names the BLOCKER and WHO CAN CLEAR
IT.** Not *"unchecked"* — that is the bucket, and it is already visible. The three things a reader
needs are what is missing, whose it is, and what changes the day it arrives:

> `state` left unwritten · `note="BLOCKED on the provider account (his). The server half is built and
> proven — the sender fans out to each recipient's devices and retires rejected tokens. What is
> missing is the transport itself and a physical handset with the app closed to SEE the banner.
> Neither is in-repo. The day the provider lands: `setPushTransport(realProvider)` at boot, and this
> experiential claim is his eye on two devices."`

That is buAPI RFC-051's `c-push-reaches-closed-app`, and it is the shape to copy: a reader arriving a
month later knows it is not forgotten, knows it is not failing, and knows what event closes it.

**`owner=` is the answer when the blocker is another REPO; it is not the answer here.** An owned claim
has somewhere to go — the owner builds it, proves it, marks it. A provider account, a credential, a
physical handset, an ops step on a droplet: none of those is a repo, so there is no owner to route to
and no gap to file either, because nothing is broken. The work is done and the world has not caught
up.

**Do not soften it to `met` and do not harden it to `unmet`.** `met` with a note explaining why it
isn't is the lie this whole page exists to prevent; `unmet` says the thing was tried and the thing
failed, which is a different and false claim about built work. Leaving it unmarked with a named
blocker is the honest reading, and it stays that way for as long as the blocker stands.

### OPEN — whether a claim should carry `blocked`, the way an objective and a card already do

Both of those have the word, and on a card `blocked` is explicitly *the only state that is a request*.
A claim has no such word, which is why four documents reached for four different spellings of the
same fact: `state=unchecked` on a claim line (RFC-051), `UNCHECKED` at the head of a note with no
state (RFC-050 `c-first-records-transfer-behaviour`), prose outside the claim entirely (RFC-044's
droplet ops step, *"left unchecked, by design"*), and the real-inbox claim on RFC-045. The naming
convention above costs nothing and works today. Whether the vocabulary should grow a fifth state is a
design question for whoever owns the writer, and it is not settled by this page.


## A claim CARRIES its proof — the claim is a contract, and the proof is what pays it

**A proof is not a feature a claim may use — but the obligation is precise, and the two halves of it
get conflated.** What the code enforces: `met` counts only claims that are marked met AND carry
their proof (`metClaims` = `isMarkedMet && claimProved`), so a claim marked met with nothing embedded
is not counted as met — it lands in `unproved`, and the row reports that gap by name. Measured the
day it shipped: 24 of 41 claims on RFC-076 marked met, 21 of them with nothing embedded, while a
green suite that proved most of them ran on every change.

**So you are not required to prove every claim. You are required to be unable to hide that you
didn't.** Where to spend the effort is a judgment (see below — a proof is EARNED, and proofs on every
claim grow ceremonial ones); what is not a judgment is whether the document tells the truth about it.
A claim you chose not to prove reads `unproved` for as long as it stands, which is the debt stated
rather than the debt denied — and `kind=` changes WHICH evidence counts, down an ordered
descent of three (contractual, behavioural, experiential), never whether evidence is what closes
the gap.

**A MARK MADE BEFORE THE SET IS PRESSED IS PROVISIONAL, AND THE CLAIM SAYS SO.** Every rule about
timing here is about WRITING claims; nothing stops one being marked, proved and built against while
the list it belongs to can still change. Measured: a claim marked met with a saved spec committed
for it, and three more registered elsewhere, on a document whose completeness press was still open —
two of those claims were then dropped and one was split, and no rule was broken by any of it.

So a marked claim in a document carrying an unpressed approval wears `provisional`. It is not a
refusal and not a fault: the press works, the proof counts, the work was real. What a reader could
not otherwise tell is that the sentence above the mark can still move — and nothing re-opens a mark
when its claim is reworded. A document with no approvals at all is not provisional and never was: a
spec report's claims are never pressed by anybody, so its marks are as final as they will ever be.

**AND A CLAIM THAT GAINS A FOLD IS REWRITTEN ON SAVE — THE STATEMENT MOVES INTO `label=`, AHEAD OF
`id=`.** Write a multi-line claim the natural way — the sentence as the opening body text, the proof
under it — and it does not stay that way on disk. The statement is lifted out into a `label="…"`
attribute placed FIRST, so the body is purely the fold. That is the right shape and it is also
invisible: it happens between your write and your next read.

Two things follow, and the first bites tooling. **Any check that greps `<claim id=` misses exactly
the claims that carry proofs**, which is the inverse of what such a check is for — the unproved
one-liners all match and the proved ones do not. Match `<claim\s[^>]*>` and pull `id=` out of the
tag. Measured 2026-12-28 on BUApp's RFC-103: a nesting check reported 13 of 16 claims and
*"3 walkthroughs outside a claim fold"*, which reads as a corrupt document; re-run
attribute-order-agnostically it was 16 of 16 closing correctly with zero orphans. The git record is
unambiguous — the pre-edit blob held 15 claims, every one `<claim id=`, no `label=` anywhere, and
the commit written minutes later carried `label=` first on exactly the three that had gained folds.

The second bites authors. **The statement now lives in the attribute**, so a later reword edits
`label=`. Re-typing the sentence into the body makes two copies of it, and the rendered claim shows
the one you did not edit.

## Leaving the proof — the check made pressable

**A proof is a claim's check made pressable** (RFC-075). A mark's `note=` is a sentence about work
that evaporated the moment it was done — to believe it next month somebody re-derives the check. The
proof is that check written down where the mark will be doubted: the claim grows a container —

```markdown
<claim label="Save a registered document → its row's state is re-derived" id="c36" state="met" by="you" at="…">
<cmd>
node -e "…read the registry row…"
</cmd>
</claim>
```

— rendered as the same one-line claim with a `proof ▸` fold. The children are **ordinary result
blocks** run in place (`<cmd>` holds its exit and log, `<run>` its steps, `<test>` its verdict);
the claim adds no execution machinery, only an address. Right-click a leaf claim → *add a proof*
rewrites it as the container with an empty body — nobody retypes a statement.

**The sequence is verify → mark → proof, and the proof is written for the human.** Proof-first is
the unit-test trap reborn: the agent runs the thing it just authored and calls the exit code a
check. Verification stays primary and may be ugly — three greps and a file read; the proof is the
distilled one-press version of a check that already happened. And it audits the mark for free: an
agent that marks `met` and cannot say what you would press to see it made a softer check than its
`note=` claimed.

**The mark is mandatory; the proof is earned.** Write proofs where re-checking will matter —
load-bearing mechanisms, claims that can rot, anything somebody will want to press in three months.
Requiring proofs on every claim grows ceremonial proofs, which is the code-validating-code smell
this design exists to kill. A proof **passing is evidence, never a mark** — somebody still says met,
silence is still never a pass, and no runner or scheduler re-runs proofs: they run when pressed.

## The proof doctrine — two obligations, never a menu

**A claim carries two different obligations and a fold owes BOTH — the CONFIRMING HALF and the
LIVING SPEC.** The confirming half lets a reviewer conclude right now without re-deriving anything:
a screenshot, a link, a `<cmd>`, a document to open. The living spec is the check that keeps
answering later: `<test>` or `<run>`, and nothing else counts as one. Proof kinds are not a menu to
pick the best item from — they answer different questions and neither answers the other's:

| | answers | for whom | when |
|---|---|---|---|
| **the confirming half** | *is this true — can I see it?* | the human deciding whether to believe the mark | now, at the moment of reading |
| **the living spec** | *will it still be true with nobody watching?* | the change loop | every month after |

- **The living spec** — a SystemLynx test. It captures the CONTRACT (each step a verb with real
  inputs, its outputs typed and validated) and the IMPLEMENTATION WALK (the steps a user actually
  takes: sign up, then add this, then the thing under test — buAPI's `Basketball/specs/tests/` is
  the model, 53 of them, each threading saved values step to step). It re-runs forever and goes
  red on its own — and the machinery already exists: these are SystemView's own saved service
  tests (the `savedEvaluations` format that `TestSummary` renders and the document's `<run>`
  block speaks); SystemLynx keeps its own `specs/tests` the same way. Nothing new to build. This
  is what makes the document a spec rather than a story, and it is the durable half: red is
  information, because it only rots when the system itself changed.
- **The confirming half** — the `<cmd>` he can press, the `<file>` link, the fixture to try the
  gesture on, the document to open. **This is OWED by default, not a courtesy:** *"by default you
  got to try to give me something I can easily see and confirm, right, running confirm or
  something. That's separate from the spec."* The half that gets used is not the lesser half. A
  claim that is fully `spec'd` and hands the reader nothing to do has met one obligation of two.

  **It has to be available; WHERE is not a rule.** Embedding a fixture in the fold is one good
  shape and pointing at a document to open is another — *"it can be both, it can be embedded, but
  at the same time that's not a rule. You can send me to another document."* What is owed is that
  the gesture can actually be performed, not that it happens inside these particular lines.

  **With one condition on the pointer: the document it points at must be a SPEC**
  (`<report as="spec"/>`). A proof that lives elsewhere is only as good as the elsewhere — an
  ordinary document mutates under the pointer and the proof rots silently, while a spec is
  *current or drifted* by definition, carries its own runnable evidence, and sits in the drawer
  where drift is visible. So: embed, or point at a spec; pointing at anything else is a proof
  standing on a document that owes it nothing.

  What that does rule out is narrow: **a confirming half describing a gesture nothing can perform
  is not one.** A claim reading *"right-click a leaf claim and grow a proof"* in a document where
  every claim already has a proof gives the reader nothing to right-click. It needs a fixture
  already in the state the gesture needs — in the fold, or in a document the fold points at.

  **The MOCK DOCUMENTS are that fixture** (`RFCs/proofs/mock-{rfc,arc,gap,report}.md`): one per
  kind, permanent, deliberately a handful of blocks so the states can be moved by hand, with
  `node RFCs/proofs/mock.js <kind> <state>` to jump one straight to a state — *"a simple document
  that you use, just one per type, with all the blocks that's needed… and you can run something to
  update the blocks to the right state for me to test moving it to that state. Or I can just put it
  in that state myself if the blocks are simple."* A permanent fixture beats a disposable one for
  anything that will be re-checked, and it costs one file per kind rather than one per claim.

  One asymmetry decides which shape a given claim can take: **an embedded document renders but is
  not pressable** — the embed mounts `<Markdown>` with no write provider, so its trail draws as
  plain text. A claim about PRESSING something sends the reader to the real file; a claim about
  what something READS can embed it.

Where the claim's altitude has no live door (a fold rendering, a badge's look), the confirming half
plus a pinned render case IS the honest proof — say so rather than faking a Lynx shape; ceremonial
spec-proofs are the unit-test trap wearing the right brand.

**That paragraph is about a proof's SHAPE, never a second exemption.** A fold rendering is still a
contractual claim; it just gets a thinner defence. The temptation is to read "no live door" as
licence to skip the obligation, and there is exactly ONE exemption — the next section's — so a
claim whose altitude is awkward owes a pinned case, not silence.

## Every proof says what it asks — in English, above the chip

**A chip is not a proof; a chip plus its two lines is.** A method name carries all the meaning and
delivers none of it: `leavesInTheOtherRfcsStillParse` stacked under a claim reads as thoroughness
and tells a reader nothing. So above every `<test>` and `<run>`, two lines in plain English:

- **what it asks** — the question, as a question. *"Parses the other two RFCs and checks their 61
  leaf claims kept their statement, number and leafness."*
- **what breaks if it stops holding** — why anyone wrote it. A proof with no stated consequence is
  a proof nobody can judge the loss of.

**And there is no third line listing what the proof does not cover.** That was tried and withdrawn
the same night by the person it was written for: *"I don't want to hear what it doesn't cover. That's
just an excuse. That's the short-circuit trap."* He is right — a sanctioned place to write down your
gaps is a sanctioned place to leave them, and an agent that may disclaim will disclaim instead of
finishing. Caveats are not evidence.

**The obligation that replaces it: THE SPEC COVERS THE WHOLE CLAIM, OR THE CLAIM IS WRONG.** When
the two disagree, the claim is what moves. A claim saying *"grep the shell and the hub"* defended by
a spec that scans only the document machinery is not a claim with a documented gap — it is a claim
that overstates, and the fix is to narrow the sentence until the spec answers all of it. Narrowing is
cheap, honest, and leaves a reader nothing to interpret; a disclaimer leaves them a claim they must
mentally subtract from.

A **negative** proof follows the same rule rather than an exception: it states what it hunted as part
of *what it asks*, because "zero hits" is not a finding until the reader knows the list. That is the
question it asked, not a limitation of it.

**A claim with several sentences gets its chips said apart.** Three stacked chips under a
three-sentence claim hide which evidence holds which sentence — and hide the sentence held by
nothing. Name the pairing, and where a clause is defended by neither, say so ON the claim rather
than at the end of a note.

**Say which door a spec is.** A spec that loads the real module and calls it, a spec that runs the
project's own suite and asserts named cases, and a spec that mocks its dependency are three
different strengths wearing one shape. From outside, all three are a method name — so the reader
concludes "invented for the test", reasonably, from the only information given.

## The narrow case: when the document IS the fixture

**Only when a project's subject is the document surface itself** — SystemView claiming things about
how claims render, which is a reflexive situation almost nothing else is in. A claim about an API
endpoint, a pipeline, a build is never in it, and a claim about a render in another document is not
in it either.

In that one case the confirming half is a sentence pointing at the page: *"this claim has a proof; it
is drawing as one line; the ▸ is right there — open it and you have done the check."* The document is
the fixture, and it is a better fixture than a harness because every reader reproduces it by opening
the file.

**And the instruction that did not have this answer made an agent invent evidence.** RFC-075's c1
claims a claim with a proof still draws as one line. The reader was looking at one. The rule said
every claim stricter than his eye owed a living spec, there was no third answer, so a jsdom harness got built
with its own fake document to model the thing already on screen. A rule with no honest answer for
a case produces a dishonest one.

**The guard, because this is the most abusable paragraph here.** It is available ONLY for what the
reader can confirm by looking at this document. The moment a claim reaches past the page — another
file, a service, a count, a behaviour over time — it is back under the two obligations, and *"just
look at it"* is the short circuit wearing this paragraph as cover. The test: could a reader with no
tools and no shell finish the check from the page alone? If not, this does not apply.

**For the window half, prefer `<run>` over `<test>`.** A run lives only in its fold and only runs
where the document is, which is the exact shape of a claim that is only true in a window. Reaching
for `<test>` because addressable sounds more durable is backwards here: there is nothing to address
from outside the room the claim is about.

## A claim declares which obligation it is under

**THREE KINDS, AND A READER SAYS THEM OUT LOUD: a contractual claim, a behavioural claim, an
experiential claim.** They differ by who answers and by how the answer rots, which is the thing a
reader needs and the thing one word could never carry:

| `kind=` | owes | who answers | how it rots |
|---|---|---|---|
| **contractual** (default, silence included) | a **spec** — `<test>` or `<run>` | the system, from inside the document | it does not; breaking it goes red in front of whoever broke it |
| **behavioural** | a **command line or above** — `<cmd>`, or a spec, which is stronger | a person runs it, out of band | true only while somebody runs it |
| **experiential** | **shown** evidence — `<image>`, `<file>`, `<diff>`, `<logs>`, `<branch>` | a human's eye | it is a snapshot of one moment |


A `<cmd>` and a `<run>` are not the same instrument and the difference decides whether a
behavioural claim's proof is what it looks like — `context("what is a run block and how is it
different from a cmd block")`.

**THE DECLARATION IS WHAT KEEPS A CLAIM FROM READING MET AND OWED AT ONCE.** A `<cmd>` is enough
for a behavioural claim to read **met**, and it is not the defended spec a contractual claim owes —
so an undeclared claim resting on one reads met and is flagged `no spec` at the same time, with
nothing able to resolve it. Declaring
settles which of those is true: behavioural, where a command satisfies it honestly, or contractual,
where `no spec` means it genuinely is not met yet.
**And contractual SUPERSEDES behavioural**, so a stronger proof always resolves a weaker claim:
declaring DOWN is allowed, and the strict default is what stops a claim claiming UP by saying
nothing.

### Contractual means TWO SEPARATE PROCESSES — his ruling

*"How could it be contractual? ... Contract is between two separate processes."* — reviewing RFC-74,
2026-12-26. A contract is an INTERFACE:
what a client gets back when it asks a server — browser to hub, runner to service, process to
process. A claim about one process's own in-memory behavior — a package's resolver, an engine's
trigger math, a CLI's refusal — is BEHAVIOURAL however SDK-shaped it looks, and its natural spec is
an ordinary unit test in the repo's gate. Measured the day of the ruling, in both directions: three
RFC-74 claims about pure resolver math moved contractual→behavioural, and three RFC-086 claims about
a script's own refusals were declared down the same way — while a claim whose proof is a door on a
service reached over the wire stayed contractual, because what it asserts IS an interface's answer.
The subject decides, not the proof: a behavioural claim backed by a spec through a wrapped door is
still behavioural, just better defended.

**THE KINDS ARE ORDERED, AND THE ORDER IS HOW ONE IS CHOSEN: start at the top and descend only when
the tier above is IMPOSSIBLE.** Could a test or run answer it — is there a door, or one you could
wrap? Then contractual, and it stays contractual while the spec is merely UNWRITTEN, because
unwritten is not unreachable. Could any program answer it by a command somebody runs? Then
behavioural. Otherwise a person's eye settles it and it is experiential.

**AND THE REASON THE LOWER TIERS EXIST IS THAT FORCING A PROOF A CLAIM CANNOT CARRY PRODUCES A
WORTHLESS TRANSLATION** — *"the dashed badge reads as an invitation"* can be made to pass
`expect(badge).toHaveClass("--invite")`, which is true and claims nothing the claim claimed; and a
cmd wrapped in a test chip to look contractual asserts that a command exited zero, not that the
published surface behaves. Descending is accuracy, not concession. **Which is why the only
legitimate reason to descend is that the tier above cannot be reached, never that it would be work** — and if
part of what the claim rests on is answerable by a pure function, that function's test is EVIDENCE
in the claim's fold. It does not become a second claim: a unit test is not a claim, and splitting
one out to harvest a tier is the reaching-down this whole section exists to stop. (The authoring procedure is `claim-authoring`'s; this is the
reading a judge of somebody else's claim needs.)

**SILENCE IS THE STRICTEST SIDE** — which falls out of that order rather than being a separate rule.
You begin at the top, so nothing declared reads contractual, exactly as an unmarked claim reads
unchecked: nothing lands in a weaker tier by writing nothing, and every step down is a visible edit
somebody can question.

**AND THE DECLARATION EXEMPTS THE SPEC, NEVER THE PROOF** — *"whether it was behavioral or
experiential, they both need to have some type of proof inside of it, one requiring a spec."* All
three owe evidence in their own body; `kind=` only picks which evidence counts.

**A CLIENT IS WHERE THE LOWER TIERS ARE HONEST RATHER THAN LAZY.** *"Anything that's UI is for me to
experience. I don't know how the fuck you think you're gonna write a spec to answer these
questions."* Where no test surface exists even in principle, a high proportion of experiential
claims is a reading of what the project can prove — not an author avoiding work. What still holds:
where a pure function answers part of what such a claim rests on, its test belongs in the claim's
fold as evidence. An experiential claim accepts any evidence, a spec included — so the checkable
part is checked and the claim still says the thing a person actually experiences.

**ACCEPTS IS NOT OWES, AND THE SENTENCE ABOVE HAS BEEN READ AS THOUGH IT WERE.** What a fold may
CONTAIN and what DISCHARGES the obligation are two questions: the spec is welcome *alongside* the
shown evidence, and it does not stand in for it. **A spec alone never discharges an experiential
claim** — a command exiting zero is not evidence that a dial is legible or that a badge reads as an
invitation, which is the whole reason this kind exists. Measured (G-117): read without this clause,
the licence put the spec blocks into `claimKinds.js`'s discharge set for `experiential`, against that
entry's own printed sentence, and six live claims across four projects came to rest on a `<cmd>`
with nothing shown anywhere in the fold.

**And this is now a CONDITION, not a convention.** A claim counts as met only when it is marked met
*and* its own body holds the evidence its kind owes — `metClaims` in autobot's `blocks.cjs`, reading
one vocabulary — `systemview-plugin/claimKinds`, which the window's bar reads too, so the row and the bar can no longer disagree about the same document — and which a gap's `resolved` reads as well. The row carries
`claims: {total, met, unproved}`, where **`unproved` is how many marks are resting on nothing.** A
`<claim>` written on one line — the statement and nothing else — can therefore never read met:
there is nowhere in it for evidence to live.

It is a condition rather than a convention because a convention here fails quietly and at scale: an
execution run produced **24 of 41 claims marked met, 21 carrying nothing**, while 164 assertions
across five files ran green the whole time. The marks were honest and the evidence existed — it
just never got embedded, so every reader had to take one agent's word for what a machine already
checked. **A rule about honesty that an agent has to remember is a rule written in the wrong
place.**

**THE AUTHOR DOES NOT CHOOSE THE KIND — A BLIND PASS DOES, and the author writes its answer in.**
Every step down from contractual exempts the author from writing a spec, so the classification is
exactly the judgment they have an interest in. An author who picks first and is reviewed second has
not been checked: the opinion arrives at an anchor already set, and the reconciliation hands the
last word back to the interested party. So the statements go out bare, the pass decides, and its
answers are what gets written in. The document says nothing about any of it — this is the procedure,
and a line repeating it on every document carries no information.

It is classified while the list is being written, not later, because an agent facing a spec it
would rather not write will discover the claim was experiential all along — at authoring nobody yet
knows which proof is inconvenient, so the classification costs nothing to make truthfully, and the
completeness press settles it as agreed. A `kind=` changed afterwards is not forbidden — it is a
visible edit to an approved contract, which is what the press is for: it makes the change show, it
does not prevent it.

**What a surface may say about it.** `claims.js` derives *carries a spec* from the fold holding a
`<test>` or `<run>` — never from a `<cmd>`, because a cmd running the suite and a cmd running
`grep` are indistinguishable at parse level and a heuristic behind a lifecycle gate is worse than
an honest absence. So the bar reads *"6/12 spec'd"* and never *"proved"*: **presence is
enforceable, substance is a reviewer's call.** A claim that asserts behaviour, reads met, and has
nothing addressable behind it is a commitment defended by nobody — which is what `settled` has to
mean something against.

### "No door exists" is a claim to CHECK, not a fact to assert

**The party answering is the party with an interest in the answer being no.** Measured twice in one hour (2026-12-26): one
repo's door was already standing (its test module `createRequire`s the harness modules and dials
them over the live namespace), and a second repo answered "none" off the REGISTRY — a fact about
registration, not about the code — then overturned its own answer on a grep. Step 1's question is
about the TREE and one grep answers it; read the registry only to learn whether a door that exists
is also connected. These two rules are one step read twice: contractual needs an interface, so go
and look at whether one exists or could be wrapped before declaring down. **And a wrapped door must
be STANDING** — one that lives in a hand-started process reads unresolvable from every seat but its
author's; mount it on the project's long-lived service or put the same check in the repo's gate,
ideally both from one implementation.

**AND REACHABLE MEANS ADDRESSABLE — the step turns on this and it is the one an author gets wrong.**
A `<test>` names a NAMESPACE on a running service, never a file path, and a `<run>` is a sequence
of live calls. So the question is not *could a test be written for this*, it is **is there a door to
call, or one I could wrap**. A repo whose claims are about what a screen shows, with no service
behind them, has no contractual door until somebody builds one — and building a testing layer
nobody asked for is not reachability. Measured on one client RFC: reading step 1 as *could a test be
written* produced sixteen contractual of twenty-one; asked what each would ADDRESS, eleven moved
back down.

**A door is not only a method.** A spec's Events section subscribes to what a service emits — a step
whose method is `on`, asserting the payload — so a claim about something being ANNOUNCED is
addressable. And a facilitator you could write is a door: a function that drives a surface the
system cannot dial directly is still a real client of it. Unwrapped is not unreachable, the same way
unwritten is not.

## Who writes the living spec

**The executor writes the spec.** Whoever takes on the work writes its living spec — they know the
doors, and leaving the contract behind is part of taking the work on. The spec is NOT the whole
proof: the reviewer confirms through whatever the fold serves them — screenshot, link, cmd — and
may run the spec or never touch it; their signature does not depend on it. A reviewer can arrive
from outside any procedure to do exactly this, which is why the doctrine is a chapter rather than a
step inside one skill.

## `<test>` or `<run>` — a test is addressable, a run lives only in its fold

Two blocks, and their natural definitions already point at the durable one:

- **`<test>` — the library spec.** The contract lives as a FILE in the project's `specs/tests/`,
  where the whole suite runs it and it keeps answering long after the document settles; the claim's
  fold carries `<test>` pointing at it, pass/fail shown where the commitment was made. A flow
  another claim, a service, or next month will lean on is always this. The block EMBEDS the saved
  test and never copies it, so editing the test updates every document pointing at it — one
  definition, by construction.
- **`<run>` — the in-fold walk, the narrow case.** A sequence of live calls that only means
  anything as THIS claim's verification; it lives in the fold, and the document's durability
  carries it. If you find yourself writing a run another claim could use, it was a test wanting a
  file.

**The distinction that decides it: WHERE THE CONTRACT BELONGS.** A saved test lives at a namespace
— asked for from anywhere (`runTests({projectCode, namespace})` answers in any chat), pointed at by
five claims in three documents, one definition every pointer shares. A `<run>` is document-local —
a sequence whose subject is the sequence itself, with no namespace to file it under, carried by the
document it verifies. Both are machine-runnable: the suite runs the tests, and
`runProofs({projectCode, document})` collects a document's `<run>` blocks and `<test>` chips and
runs them headless, scoped by document, objective, arc, or project. So the choice is never about
protection — it is about locality: does this check have a namespace to live at, or is the sequence
the subject? One definition, or it drifts: never a library spec copy-pasted into a fold, never a
contract with a rightful namespace buried in one document's fold.

## Getting a live door — the routes, by where you stand

**How to WRITE a saved test is already documented — do not re-derive it:** `context("how do I
write a saved test")` for its sections, steps, and the rule that the top-level namespace IS the
file it saves to; `context("the test block")` for the label grammar that points at one.

- **A SystemLynx project** — direct. Every module's methods are already callable; the spec is a
  sequence of the real calls, threading saved values step to step (buAPI's `specs/tests/`).
- **JavaScript, not yet SystemLynx** — still direct, and this is the step people over-think.
  **SystemLynx hosts OBJECTS and calls their methods** — `Service.module("Name", theObject)` and
  every method on it is callable remotely, synchronous or async. You are not writing a harness or
  an adapter; you are handing over the object you already have, and the live system becomes the
  fixture. (Write real glue only where the thing is not an object you can hold — the CLI needed a
  child process because its own state had to stay isolated, and the wrapper earns its place by
  keeping the loop honest: change the code, re-run the test.)
- **Another language, or anything that is not an object you can hold** — WRAP IT, and the wrapper
  is a legitimate artifact rather than a workaround. A JavaScript wrapper that calls out — to a
  CLI, to a library, to Python — is a route available today: the wrapper is the object SystemLynx
  hosts, and what it shells out to is its business. The longer-term vision is SystemLynx
  counterparts per language capturing callable methods directly; not having that yet is not the
  same as having no door.

### The DEPLOYED host is a route too — it is a PROJECT, and it may already be registered

**A claim about what a deployed instance does is not automatically out of a spec's reach, and
assuming it is will push a whole family of production claims down a tier on a false premise.** The
reflex is to read a namespace as `{serviceId, moduleName, methodName}`, notice there is nowhere to
put a hostname, and conclude the only addressable instance is the developer's own box. **The host is
not a field on the namespace — it is the PROJECT the service is registered under**, and a deployed
instance registers like any other.

Ask the hub rather than reasoning about it: `projects` lists every connected project with the URL
each service actually resolves to. One real reading, 2026-12-27 — `buAPI` resolving four services to
`127.0.0.1`, and `bu1` resolving the same four to `https://ballersunited.global`, both connected at
once. So `probe` with a `project:` prefix dials the deployed host by name, and it reports whether
the call went out **anonymous** — no Cookie, no Authorization — which is often the exact condition a
hardening claim is about.

**BUT SEPARATE WHAT CAN BE INVESTIGATED FROM WHAT A DOCUMENT CAN PROVE, BECAUSE THEY ARE NOT THE SAME
REACH, AND THE SECOND ONE IS NARROWER TODAY.** A `probe` is a hand-dial and honours the project. A
`<run>` BLOCK CURRENTLY DOES NOT, and it fails in the worst available way — **silently, as a green
against the wrong host.** `project=` is honoured for COLLECTION — the block is found, a dry run lists
it correctly, the steps execute for real with real timings — and dropped at the DIAL. The build pool
genuinely follows the declared project; it dies in the executor, which destructures `serviceId` off
the step's namespace and matches it against a pool that is a **UNION** of the invoking project's
services and the declared project's, while **`projectCode` sits on the same object and is never
read**. So the match returns whichever service carries that `serviceId` FIRST, by array position —
normally the local one. (The window's run button is a second door onto the same root, handing its
executor the same unfiltered list into the same match.)

**THE COROLLARY IS THE PART TO ACT ON, because it inverts what looks careful.** A **two-segment** step
— `Module.method` — goes through the namespace resolver, which DOES bound the match by project. A
**fully-qualified** `Service.Module.method` bypasses the one place project scoping is enforced. So
spelling a step out in full, which reads as the more rigorous choice, is exactly what makes it go
silently local.

Two discriminators, because *"it dialed the wrong host"* is a conclusion and not a reading. **Call a
method that exists in local source and does NOT exist on the deployed build** — if it answers at all,
you have your answer, and the error it answers WITH (a before-chain refusal rather than "no such
method") tells you which process you reached. Then **drop the project prefix and compare**: identical
output rules out the namespace parse and leaves the dial. For a document full of such blocks, the
cheapest first move is neither — it is to **grep the steps for how many segments they carry**, which
sorts them without running anything.

**And why a prior fix does not cover this, which is the generalizable half:** the test pinning that
project scoping down registers its fixtures with **distinct serviceIds** and asserts that the handed
pool CONTAINS the other project's service. With disjoint ids, pool membership and correct selection
are the same assertion. With COLLIDING ids they come apart — and the same service names under two
project codes is the entire reason project codes exist. **A fixture that cannot distinguish two
behaviours is a fixture that pins one of them.** When you pin a scoping rule, make the fixture collide.

> **So: a claim whose subject is the deployed instance cannot currently be paid by a `<run>` block,
> and writing one anyway buys a green that means nothing.** That is a runner defect rather than a
> property of claims, and it may be fixed by the time you read this — **check before relying on
> either answer**, and if it is fixed, this paragraph is the thing to delete.

Measured by getting it wrong in BOTH directions inside two hours, which is why the distinction is
stated this hard. First: a claim about a request arriving from outside at a deployed host was
classified down to behavioural *because the host was said to be unaddressable* — false, and the
filer refuted it by hand-dialing it. Then the filer wrote the contractual half as a `<run>` block
against the deployed project, **pressed it, and the press refuted their own argument** — every
assertion failed with `error.status: undefined`, because no sessionless call to that host fails to
refuse and the call had never gone there.

**The honest blocker, which both wrong readings were circling:** a run step inherits the headers of
the SERVICE REGISTRATION (one `loadServiceWithHeaders` call, no per-step header path), so a claim
about *any header the caller likes* cannot VARY that header inside a run — and, until the dial is
pinned, cannot reach the host either. **The refusal was addressable by hand; neither the variation
nor the fold was.**

**And the thing that made the refutation land within the hour instead of on a reader months later was
a sentence in the fold saying the block had NOT been pressed from that seat and that the first press
was owed.** An unpressed proof that admits it is unpressed is doing its job; one that stays quiet is
how a green against the wrong host becomes a countersigned claim.

> **Ask: before writing "no live door exists at the deployed instance", has anybody run `projects`?**
> Unreachable and unregistered are different facts, and only one of them is yours to fix. The
> sibling section below — *"No door exists" is a claim to CHECK, not a fact to assert* — is the same
> rule one level up; this is what it looks like when the missing door is a HOST.

### Name every wrapper `Test`, and keep the door dumb

Three conventions, one idea — **a wrapper should be COUNTABLE and should not THINK: name every
wrapper `Test`, keep the door to transcription, and put test-side logic in a `Plugin` module.**

- **`Test.<Module>.<method>` means NO DOOR EXISTED, SO I MADE ONE.** Every wrapper in every project
  takes the same service name, which is what makes the pile countable — the number of them measures
  how much of a system has no front door. `Test` and not `Spec`, because `spec` is already the
  artifact on the calling side and a `Specs.*` namespace makes the spec call the spec. It is not a
  SystemView convention: buAPI carries `BUApp.Test` already.
- **A DOOR IS TRANSCRIPTION.** It may call, read, count and hand back what it saw. It may not decide
  whether the answer is good — the moment it does, the evidence stops being readable from the
  document that asked, because the judgment has moved inside the thing being judged. A door that
  returns `{ ok: true }` has made the claim instead of serving it.
- **TEST-SIDE LOGIC GOES IN A `Plugin` MODULE, never in a door.** Mock builders, fixtures, teardown:
  `<Service>.Plugin.<fn>`. buAPI's pattern — `systemview-plugin` mounted with `module: helpers`,
  giving `Plugin.createMockUsers`, `Plugin.clearMockGames` — and the spec's `Before` steps call
  `Plugin.*` to build the world with real calls while `Main` calls the method under test. The name
  is the labelling: `Plugin` says test-side wherever it appears, so it can never be mistaken for
  product contract.

The procedure for actually writing one is `spec-authoring`'s; this is the argument behind it.

## Writing a proof — the approach

**Think outside the harness:**

- **The live system is the fixture.** Reach for a door before a harness: pass the object into a
  SystemLynx context and the method you could not test becomes a call. buAPI verifies itself this
  way systematically.
- **A claim that RESISTS a proof is a finding about the system.** It is pointing at a missing
  observable, and building that door through SystemLynx IS proof-writing — proof-pressure is how
  the system grows doors.
- **Readable-first.** The proof convinces the person outside the code, or it is a unit test wearing
  a fold. These documents are specs; the reader is not inside the code.

**What a proof can be** — every shape already renders and runs; the claim is only the place they
stand: a SystemLynx call (`<run>`), a command or a grep written down instead of retyped (`<cmd>`),
**a pointer at the lines** (an inline `<file>path#Lx-y</file>` link — a chip, never a wall of code in the
fold; `project=` reaches another repo), **a screenshot** (`<file>` at an image), a wrapped test with
its pass/fail shown (`<test>`), human instructions in the fold where the "run" is a press and eyes —
and most often a **composite** of several: *here's the thing* (link, screenshot) → *here's it doing
it* (cmd) → *here's the record it left* (a read).

**Lead with what the reader can see; a suite run is a supplement, never the proof** (his, round
one: *"this test doesn't do nothing for me"*). A test command convinces the person who can read the
test file — the exact unit-test trap this design exists to kill — so it rides LAST in the fold, for
the code-side reader, under an artifact the human can judge. When a cmd runs a test, anchor it with
a `<file>` link at the lines it tests, and let the cmd follow. The anchor is a LINK, not an embed
(his reversal, round one, same day it was proposed): embedding the mechanism puts a wall of code in
the fold — the unit-test trap wearing a viewer. The chip points; the reader presses if they care.

### A claim about an ABSENCE owes a control — and if a GATE produces the absence, a 2×2

**Proving that something does NOT happen is the easiest green to fake, because a refusal arrives for
many reasons and they all look alike.** The base guard is to run the case that should SUCCEED the
same way first: when it does, any difference is your environment rather than the code.

**One positive case is not enough when the absence is produced by a GATE with terms** — *"unless it
brings a session"*, *"whatever its environment says"*, *"only when"*. A condition has terms, and one
positive case exercises one of them. The control is a **2×2: the suspected cause ON and OFF, across
BOTH environments, in ONE harness, with nothing else moving.**

```
local + forged header → RECOGNIZED      local + none → refused
deployed + forged     → refused         deployed + none → refused
```

Four readings, three facts, none of them available from a single row: the inversion is real, the
deployed refusal is attributable to the gate's OTHER term rather than to an unreachable host or a
broken probe, and the header buys nothing where the gate holds. **A single positive case proves your
probe works; the 2×2 proves which term is doing the refusing** — which is what the claim was about.

Measured by three near-misses in one evening on one question, each a refusal read as a finding: a
command whose optional leg skipped quietly and exited 0 anyway; a probe that carried a session cookie
and so said nothing about the header it was testing; and the same instrument in the other direction,
returning the *expected-looking* answer for the wrong reason and nearly retiring a live defect. **Two
agents, opposite wrong conclusions, same instrument, same night.**

> **Ask: could this refusal have arrived for a reason that has nothing to do with my claim?** If yes,
> you owe the row that rules it out — and if the sentence names a condition, you owe all four.

### A control run a DIFFERENT WAY from the failing case can only come back clean

Above tells you to run one; this is what goes wrong when you do. The control is sincere, it passes,
and it was never on the same path — so it proves what nobody doubted, and the document reads as
settled.

> **Same call, same credential, same route as the thing that failed?** One differing term and it
> answers a question nobody asked. The tell is not the control's result, which looks correct — it is
> the **diff between the two invocations**. If you cannot state the failing call and the control as
> one sentence with one term changed, you have two experiments and no control.

### The diff can be ZERO — a control whose setup silently did nothing

The rule above asks for one differing term. The worse case is **none**, because the step that was
supposed to create the difference was a no-op and said so in words that read like success.

**Measured 2026-12-30.** A fix had just been built and committed. To show the new assertions could
fail, the fix was stashed — `git stash push <paths>` — and the suite re-run. All four assertions
passed, which was read as *these assertions do not discriminate; they would pass either way*. They
discriminate perfectly. **`git stash push` on paths with no uncommitted changes stashes nothing**, so
the "without the fix" run WAS the with-the-fix run, byte for byte. The control and the failing case
were the same invocation. The repair was `git checkout <sha> -- <paths>`, which removes a committed
change and did produce the red.

**The tell is not in either result — it is that nothing was asked about the setup.** A stash that
stashes nothing prints a refusal most readers skim; a checkout that reverts nothing is silent. So the
guard is one line and it is not "be careful": **after the step that is supposed to create the
difference, assert the difference exists** — `git stash list`, a `git diff --stat` that is non-empty,
a grep for the line you expected to be gone. Then run the control.

Two things make this harder to catch than a wrong-route control. The verdict it produces is
*"my assertions are weak"*, which is a self-critical conclusion and therefore feels like rigour rather
than error. And it points at the one artifact that is innocent, so the natural next move is to rewrite
good assertions.

### The five-month case — a gap that closed itself with the wrong control

**Measured.** A gap filed 2026-07-18 reported an internal call refused
on a scope its token plainly carried. It closed itself on a live check: the same method, called with
the same service token, returns an empty result rather than a refusal — so the token is fine, and the
gap was written off as a transient of that week's rollout. The failing case was that call **carrying
a forwarded user identity**; the control was that call **bare**. The real defect — the presenting
service's scope persisted onto the user's own stored session row, where it then overrode the token —
rides the forwarded-identity branch and only that branch, because that is where the stored row is
merged in. A bare call cannot touch it. The control proved the token was fine, which was never in
doubt; the document read as resolved for five months; and the same symptom was re-attributed to the
same wrong cause twice more in that time, costing an afternoon on the third.

### The 2×2 also works FORWARD — as an instrument, not only as a guard

The same four cells that
rule out a false absence will establish a fact nobody has measured, when the alternative is reading
it off a config file. To settle which environment a deployed host was running: an anonymous call to
a method that is exempt only in development answered 200, and an anonymous call to a non-exempt
method on the same host answered 401. The 401 is the control — it proves the chain is live and
refusing, so the 200 must be the exemption firing. The exemption has exactly two terms, and the
caller excluded one of them by construction. One reading of each cell turned a plausible inference
into a measurement a claim could rest on.

### A claim whose verb names a CHANGE owes a proof that visits BOTH moments

**A claim whose verb names a difference between two moments owes a proof that visits both.** One
read after the act is a snapshot, and a snapshot cannot tell a CHANGE from a STARTING CONDITION.
The shape is **read → act → read → check-the-displaced**: the world holds one of the thing, the
proof reads what a user gets now, performs the act the claim names, reads again, and confirms what
was displaced is still reachable.

**And the act belongs in the probe sequence, not in setup.** "When somebody posts…" is the claim's
TRIGGER. A trigger buried in `Before` is a claim whose subject never happens inside its own proof —
what belongs in `Before` is only the state the trigger acts upon.

**The verbs that should make you look:** takes over, replaces, supersedes, becomes, is promoted,
now shows, moves to, falls back to, expires.

**Prove each read separately, with mutations that fail DIFFERENTLY.** That pair is what shows the
added read is a baseline rather than a restatement of the one after it. Measured (buAPI
`c-a-game-plays-its-latest-official-post`, 2026-12-26 — green for weeks with both posts created in
setup and one read after, caught by Odion reading the steps: *"you didn't call it for the first
before you called it the second time"*): flipping the sort left READ 1 passing (sort direction
cannot matter with one document) and reddened only READ 2 — so READ 2 is the discriminator;
breaking the type filter reddened BOTH to null — so READ 1 is live and not vacuous. A read that
could only ever come back one way would have survived the second mutation.

## A screenshot is a moment; a command is a re-check

**A screenshot is a MOMENT; a command is a RE-CHECK.** The screenshot says "this is what it looked
like when it was marked" and rots silently; the cmd answers *now*. The best folds carry one of
each. And a proof screenshot never points at `~/.autobot/shots/` — that folder prunes itself, so
the pointer dies in days. Copy it into the repo beside the document that claims it.

## A claim and its evidence drift at different RATES — and the fault is in the join

**Your claim is marked met, its proof is good, and somebody has just shown you the sentence says
something the proof never checked — or the title promises something the sentence never said.**
Nothing is wrong with either half. The fault is in the join, and it is the one fault where **both
ends are sound** and no amount of checking either end finds it. **What to DO about it is the next
section — three doors, and the third is to move neither end.** This one is how to recognise it.

The axes below each name something a green proof does not cover. This is the frame they sit in, and
it is worth stating first for that reason.

A claim is a sentence; its proof is an instrument. Each is written once and then edited on its own
clock — the sentence widens when somebody sharpens what is promised, the fold deepens when somebody
strengthens what is measured — and nothing anywhere compares the two afterwards. So the ordinary
failure is not a wrong claim or a weak proof. It is a **fit that has rotted while both halves stayed
correct.**

Measured twice in one week, in opposite directions:

- **The sentence promised more than the proof checked.** A claim read *"a user whose post references
  a file never finds those bytes gone underneath it — the bucket carries no lifecycle or age rule."*
  The proof was excellent and is still true: no lifecycle API in the storage layer, no lifecycle
  command imported by the provider, the bucket's own checkbox confirmed absent by eye. The first
  clause was false regardless — the application's own save path replaced the bytes, having composed a
  storage key from the client's filename. **Proved against the provider, falsified by the
  application.**
- **The TITLE promised more than the sentence delivered.** A claim named *leaves no trace* carried a
  sentence covering only what the read door returns. Both were defensible; the title is what a walker
  reads first and what they will check against.

**Why no judge catches this:** every instrument in the system checks a claim against ITSELF — has it
a spec, has its met-mark a note, does its door answer. The join is between two artifacts that are
each individually fine, so it is visible only to a reader holding **both at once** — which in practice
means a blind pass over the claims **against the design**, not a pass over either alone.

## Repairing a drifted claim — three doors, and the third is NOT JUDGED

**THERE ARE THREE DOORS, and which one you take is decided by WHY the two halves do not meet — never
by which end is easier to edit.** The first two move an end; the third is the one most likely to be
skipped, because it looks like failing to fix the problem.

- **WIDEN THE SENTENCE** — when the thing it under-promises is yours to observe. A takedown's media
  half went IN to a server-side claim, because the files that server serves and the snapshots it
  writes plainly are its own.
- **NARROW THE TITLE (or the sentence)** — when the thing it over-promises is NOT yours to observe.
  *"nothing for a client to render"* came OUT of a server-side claim the same week, because no door
  that server publishes can observe a render tree. The boundary, not the difficulty, is the chooser.
- **MOVE NEITHER END — leave the claim UNMET and report NOT JUDGED** — when the sentence is exactly
  right, the mechanism is short of it, and **the remainder is unbuilt work.** Nothing is
  under-promised, so widening is empty; nothing is over-promised, so narrowing would be the acceptor
  moving the finish line. Measured in BUWeb: a claim that a surface unable to reach its backend says
  so was built, proved six ways and planted red in both directions — and marked unmet, because the
  banner is mounted on five routes and absent from seven, and the honest reading was already written
  into the gap as a thread.

**The third door needs an INSTRUMENT or it decays into a shrug, and the instrument is what makes it
reportable.** A checker's tally gains a `blocked(what, why)` alongside pass and fail — counted as
not-passed, non-zero exit — so a run reads **16/17 · 1 NOT JUDGED** rather than 16/16, with the
untested population printed BY NAME above it. "Not judged" with a named population is a measurement;
"not judged" alone is the same silence as a missing claim.

And the population is where that case hid its sharpest row: a table in the gap was right in substance
and **short by four routes**, and the phrase *"the five profiles"* concealed a split inside the thing
it named — one shared-link shape wears the banner and its sibling does not, in the same family. An
asserted set can go short while wearing a table instead of a count, and a table reads as
enumeration.


## What a GREEN proof does not cover — eight axes, and the question to ask on each

**A green proof pays a NARROWER sentence than the claim it is attached to, and the gap is invisible
from inside the fold.** The proof ran, the assertions held, the chip is green — and the claim can
still be false, because the proof answered a question adjacent to the one the sentence asked. This
is not sloppiness and it does not look like sloppiness; every case below was a careful proof written
by somebody who understood the claim. What separates them is that eight different things can narrow
silently, and each has a question that catches it before the mark goes down.

### WHEN — a green proof answers for the process that HOSTS it

**A green proof answers for the process that hosts it, at the age that process loaded the module.**
The ages belong to processes, not to verbs, and they differ wildly inside one evening: a node suite
is a fresh process reading the tree off disk, the only place "fresh per run" is literally true;
a saved spec through `runTests` is hosted by the long-lived hub, which holds whatever it loaded when
it last booted; the MCP doors are the shell, and every session is its child; and a published package
serves the registry's answer, never your tree's — *committed is not delivered*. One measured evening
had four processes at four ages, and the reading **expired in both directions inside forty-five
minutes**: "every door is behind" became false when the shell restarted, then went stale the other
way as five more commits landed after that boot.

And a boot time is not the whole answer either. Where a module is reached by a LAZY `require` inside
a handler, it is first loaded from disk at its first CALL in that process — which can be long after
boot — so a module nobody has called is not stale, it is *unloaded*, and it will arrive current. A
commit timestamp two minutes AFTER a boot still showed up in the next reply, with nothing restarting.
So the honest form is a commit time against the time that module was first required in that process,
nothing outside the process can observe a first-require, and **boot time is a lower bound on
staleness rather than a verdict.**

> **Ask: which process hosts this proof, and had it loaded this module before the fix landed?** A
> missing field, a missing edge, an unrestarted door and an unloaded module read IDENTICALLY from the
> caller's side. Only a different surface separates them — `git log -S` on the file, the process
> table against the commit, one grep for whether the reach is lazy at all, and the door's own answer,
> which remains the thing that settles it.

### WHAT — the door's subject may not be the sentence's subject

**A proof door can be pointed, by design and for good reasons, at something the claim does not
name.** The clearest case is a test surface deliberately pinned away from live state: a single
`process.env` assignment at module
load pinned an entire long-lived service process — every door on it, not only the test ones — to a
scratch store, so no door on that service can ever testify about the user's real store. That is a
guard working correctly, and it still means a claim of the form *the scheduler reads the value the
dial wrote into the one home file* cannot be paid by those doors at all. What they can pay is the
equation and the contract with values passed explicitly; the live half is a separate measurement and
belongs in the fold as one.

**AND THE TELL IS GRAMMATICAL, WHICH IS WHAT MAKES IT CHECKABLE WITHOUT RUNNING ANYTHING: the final
assertion names a MODULE'S RETURN VALUE where the claim names a person, a store, or a screen.**
Measured 2026-12-27, when a blind pass found five of six proofs on one RFC had reached the module and
stopped one layer short. *"After the sweep has run, the record is gone"* was proved by the decider,
which removes nothing. A claim about a page was proved by two service-side runs. *"He sets the rate"*
was proved by HANDING the sweep the number instead of letting it read the file — a clock hard-wired to
its default would have passed. Every run was green and every one was about something adjacent.

It recurred in the next document along, which is why the tell is worth more than the instances: claims
reading *"he sees"* were proved against a band-builder's return value, caught only because a concept
fired. Compare the SUBJECT of the claim's sentence against the subject of the last assertion in the
fold. If one is a person and the other is a function, the fold is one layer short however green it is.

> **Ask: is the thing this door reads the thing the sentence names?** When it is not, the claim
> needs a second piece of evidence rather than a stronger assertion on the first.

### WHO WROTE THE EVIDENCE — the fixture can BE the missing production caller

**When a spec writes the record whose existence is the claim, the proof is green and the feature is
unreachable** — and nothing in the suite can report it, because the fixture is standing exactly where
the absent caller should be. A mechanism once sat in the enum, in the threshold, in the tier
computation and in the origin scan — and in no writer anywhere across the whole codebase; the only
record of its kind in existence had been typed into the test. The claim was marked met and the proof was green. **The tell is a spec that
writes state it is about to assert on** — and setting up a world is legitimate, so the two are
indistinguishable in a `Before` block by shape alone.

> **Ask of each fixture write: could production ever produce this row, and is there a check that says
> so?** The repair is to compose through the real path, let the real door record it, and then assert
> the CONSEQUENCE as well as the record — a tier assertion alone still passes against a fix that sets
> the field and does nothing else.

### HOW MUCH OF THE INPUT — pinned points prove a formula, not a range

**A claim that two implementations agree, or that a function is correct, is paid by the inputs the
proof actually walks.** Two pinned points can agree exactly and say nothing about the travel between
or beyond them: one contractual claim that two surfaces could not disagree was marked met on two pins
that both sat at the same knob value, where the two sides agreed to five decimal places — while the
entire negative half of that knob's declared range drew one number and graded another, live, for
weeks. And a clamp makes this
worse than it looks, because **a bound hides the branch it excludes**: widening the range exposed a
guard that had been testing a sign where it meant to test zero, which would have parked every reading
in the excluded half at maximum. The clamp was the only thing keeping unreachable-and-wrong code from
becoming reachable-and-wrong.

**AND THE "RANGE" IS OFTEN A SHAPE OF THE WORLD RATHER THAN A NUMBER.** A setup that arranges the
precondition an assertion needs has quietly chosen which world the claim is checked in — and the
world it chose is usually the one where the mechanism under test has something to do. A conversation
suite sent twelve messages *"so the archived page has rows"*: twelve specifically to push rows past a
ten-message roll-down, so the door being asserted on would have something to answer with. Every
conversation with fewer than ten messages — which is every new conversation, and the common case for
a freshly shared link — has no archive at all, and no step ever asked what a stranger sees there. The
suite was green and the subject was never reached.

> **Ask: does the input the proof walks cover the range the thing DECLARES?** Assert the declared
> bounds by name on both sides, especially where a bound is retyped across a repo line with no shared
> package — it drifts the moment one side widens. And when you widen a bound, test the branch the old
> bound was excluding; asserting the new bound alone proves only that the number changed. Where the
> range is a world rather than a number, ask what the SETUP had to arrange for the assertion to mean
> anything, and whether the claim is still true in the world where that arrangement is absent.

### HOW MANY OUTCOMES — a sentence joined by "and" is two claims, and one proof greens both

**A claim whose sentence joins two outcomes is two claims wearing one id, and a proof that pays
either half renders the whole thing green.** The join is almost always an honest one — the two
outcomes really are one idea, and separating them would read as pedantry — which is exactly why this
narrows without anybody noticing: the fold is full, the chips pass, and the half nobody checked is
indistinguishable from the half somebody checked hard.

Measured 2026-12-27 on *"when a stranger opens a shared conversation, every message arrives with its
sender's name and face resolved — **and** sending a message still requires signing in, whatever door
they try."* Reads resolved; writes refused. Two outcomes, two mechanisms, one id, marked met and
countersigned. The writes half was true and well proven. The reads half was false for the newest
messages in every conversation, and stayed false through a signature on each side for three days.

**AND THE COUNTERSIGNATURE IS WHERE THIS BITES HARDEST, because a partial one looks MORE thorough
than a complete one.** The second signer's job is to bring a mind the author did not have, so a good
countersign arrives with its own fixture and often proves something the author's suite did not reach.
That is what happened here: the reviewer swept for write doors the suite never named, found that
`add`/`edit`/`join`/`leave` answer *no such method* rather than merely refusing — strictly stronger
than what was asked — and wrote it up. All of it was the SPEAKS half. For the READS half they checked
that the read doors **answer**, not that the answers **carry names**. A review that goes beyond the
author on one half reads as a review that went beyond the author, full stop.

**A SECOND INSTANCE, three days later and in another repo, where the join is not the word "and" but
a dash and a "so" — which is why counting VERBS beats looking for the conjunction.** Measured
2026-12-30 on *"A user whose post references a file never finds those bytes gone underneath it — the
bucket carries no lifecycle or age rule, so every deletion of stored bytes is a decision made against
our own records."* Met, countersigned, and the proof is **excellent for the clause it checked**: a grep
finding no lifecycle API in the storage layer, the provider importing no lifecycle command, and the
bucket's own checkbox confirmed absent by eye. The first clause is false anyway. A user's bytes do go
underneath them — *replaced*, by the application's own save path, which composed a storage key from
the client's filename with no uniquifier, so a second upload of the same name overwrote the first. The
claim was **proved against the provider and falsified by the application**, and nothing in the fold
was wrong.

> **Ask: how many outcomes does this sentence actually assert, and does the fold pay each one?**
> Count the verbs before designing the check — the join is often a dash or a "so" rather than an
> "and", so looking for the conjunction misses it. If two different things happen, the
> fold owes two pieces of evidence — and if you are the second signature, say in the review which
> halves you reached and which you did not, because the next reader cannot tell from a signature
> alone.
>
> **And ask it of the TITLE too**, not only the sentence: an id that promises more than its statement
> is the same drift one layer up, and it is the layer a walker reads first.

### HOW MANY CLAIMS SHARE THE PROOF — one command paying two claims pays the easier one

**The axis above asks how many outcomes one claim asserts. This is its mirror: how many CLAIMS lean
on one piece of evidence — and when two do, the shared proof almost always pays one of them
completely and the other partly, with nothing in the fold saying which.** Both folds render the same
chip, so both read equally defended, and the weaker half is invisible from either side.

It is worst for a `<cmd>`, because a command can degrade. A `<test>` chip either runs its namespace
or does not; a shell script can skip a leg, print a reassuring line, and exit 0.

Measured 2026-12-27 on buAPI G-63. Two claims — *a request carrying any Origin header it likes is
treated as signed out unless it brings a real session*, and *a deployed instance cannot issue the
shared dev session at all, whatever its environment says* — both embedded the same `<cmd>` pressing
one script. The script had two legs paying different sentences: four HTTP probes runnable from any
seat, and an `ssh` read of the deployed box's environment file. The second leg was written
`ssh … 2>/dev/null || echo "(box read skipped — the four probes above stand alone)"`, and the script
exited 0 either way.

So from a seat without `ssh`, the command printed four green refusals, exited 0, and read as a full
pass of BOTH claims — when nothing had witnessed the live box carrying the wrong variable *and
refusing anyway*, which is the entire content of the second claim. **The reassurance was the
dangerous part**: "the four probes above stand alone" is true of the first claim and false of the
second, and it told every future reader not to look.

> **Ask: does any other claim point at this same proof — and does the proof say which of them each
> part of it pays?** When one command serves two claims, each leg names its claim id, and the exit
> code distinguishes *every leg ran* from *the optional leg was skipped*. A proof that cannot report
> which half it paid defaults to claiming both.

Two notes from the repair, each general past the case. **The skip must be LOUD and must be in the
exit code**, not only in the prose — the repaired script exits 2 for a failed probe and 3 for
"claim A verified, claim B not verified from this seat", and both paths were exercised rather than
assumed, because an exit code nobody has run is itself an unchecked claim. And **filter remote output
where the verdict is computed**: the box's login shell sourced a version manager, so `Now using node
v22.22.2` landed in the variable the verdict's `case` matched against — it matched the right branch
anyway, which is luck wearing a pass.

**This axis is also what finds the kind error**, which is how it surfaced: a `<cmd>` fold is only
ever *behavioural* evidence, so two claims sharing one are two claims that must both be behavioural
or one of them is mis-declared. Both of these carried no `kind=` at all — silence reads contractual,
contractual is not paid by a `<cmd>`, and the gap read resolved for three days on two claims that
could not count.

### UNDER WHICH CONFIGURATION — and an assertion that TOLERATES a dimension is worse than none

**A green proof answers for the configuration its process was running under, and a proof that
tolerates that dimension cannot tell you what it was.** This axis is last because it is the nastiest:
the others narrow by OMISSION, and a reader scanning for gaps finds them. This one narrows by a green
assertion on the exact field.

> **An assertion written to tolerate a dimension cannot detect a regression in it.** Silence reads as
> a gap somebody might fill. A green assertion reads as covered, so a reader sees the field asserted
> and ticks it.

**The shape is not the defect — the SUBJECT is, and the same validator earns opposite verdicts.** Ask
whether the tolerated dimension is one the system DECIDES or one it RECEIVES. Measured across one
platform's 238 spec files and 3,125 assertions: 92% assert exact equality, and the tolerance shape
appeared three times, of which exactly one was wrong.

- `deliverable | unknown` from a mail provider's webhook — **correct.** Which one a real provider
  returns is not yours to decide; pinning it makes the suite red on their mood.
- `local | r2` for which storage provider a service wrote to — **a defect.** That is configured, so
  the suite passes identically whether the service is right or silently fell back. It did: 15/15
  green while proving a local disk the design had ruled out, because one process carried an invisible
  environment variable.

**And the fix is usually blocked on a DOOR, which is stronger than wanting the check.** The assertion
that should replace a tolerated configuration compares against what the process actually RESOLVED —
and with nowhere to ask that, there is no correct value to assert, while hardcoding one breaks the
case the tolerance was written for. So "add a read door" stops being tidiness and becomes the
prerequisite.

**Do not sweep for this expecting bare existence checks** — `toBeTruthy` on a rendered row, or a floor
on a count, is existence-IS-the-claim, a different shape: an absence that reads as nothing, cheaper to
fix and easier to forget. Both are live; only one wears a pass.

### IN WHICH ORDER — a fixture that hands the value over at mount proves WIRING, never ARRIVAL

**A control that proves the value is READ says nothing about it arriving LATE.** This is the axis a
careful control is most likely to miss, because the control looks exactly like the one that would
catch it: render it with the input withheld, show the fallback, render it with the input supplied,
show the real answer. Both halves are honest. Both answer *is the input read*. Neither asks whether
the input arrives in the order the product delivers it.

**Measured 2026-12-30, BUWeb G-184.** A calendar's opening month was passed as a prop, a checker
rendered the real component with the prop and without it, and the arm was green with a control
beside it. A blind pass reverted the fix in a scratch copy and the same checker read **13 of 16
still passing** — because the component took the prop in a `useState` initializer, which runs once,
and every page that feeds it reads from a service: render with nothing, render again with something.
The fixture handed the list over synchronously at mount, which is the one condition no real caller
meets. **The control written to escape vacuity had escaped the wrong vacuity**, and the two pages the
arm "excused" for having thin data were the two where the defect was still live.

**The remedy is that the fixture hands its own trigger OUT to the checker**, so the phases are
inspectable between:

```js
await act(async () => { root.render(h(Late, { hand: (fn) => { fire = fn; } })); });
const before = read();     // ← ASSERTED: the fallback. The mount really was empty.
await act(async () => { fire(RECORDS); });
const after  = read();     // ← ASSERTED: the real answer.
```

An arrival fired from inside the fixture flushes within the same commit as the mount, and the arm is
again unable to show that the first phase ever happened. **A fixture that cannot show its own
sequence proves nothing about order** — and the assertion on the FIRST phase is what makes the second
one mean anything, which is why it is an assertion rather than a comment.

This generalises past rendering. Anywhere a claim's subject ARRIVES — a config read before a watcher
fires, a token refreshed after a client is constructed, a schema loaded after a validator is built —
a synchronous fixture pays the wiring and leaves the ordering unbought.

> **Ask: in what ORDER does the real caller supply this, and does my fixture run that order?** If the
> fixture has every input in hand on the first line, it is testing a sequence the product does not
> run. Name the phases, assert on each, and make the first assertion the one that proves the phase
> happened at all.

### None of these is an argument for a weaker mark

**A narrow proof still beats no proof.** A claim whose proof is narrow is still better than a claim
with none, and `unmet` remains the valuable outcome rather than the embarrassing one. What they all
argue is that **the mark's `note=` should say which of them it did not close** — a proof's scope is
part of its evidence, and a reviewer reading a fold has no other way to learn where the green stops. That is the same obligation a countersignature carries, one section down: a signature that does
not say what it does *not* cover leaves a reader to assume it covered everything.

## A measurement is not its consequence — and being right about the measurement is what makes the consequence convincing

**The evidence is correct and independently verifiable; the sentence written from it asserts
something nobody observed.** This is the failure mode that survives every check above, because the
checks ask whether the proof is sound and this one's proof *is* sound. What narrows is the step
AFTER the evidence — the clause that says what the measurement MEANS for the world beyond it — and a
correct measurement is exactly what makes that clause persuasive to the next reader.

Measured four times in one session, 2026-12-27, each already in writing before somebody caught it.
Three of the four reached a document, a board card or another agent before being withdrawn:

| what was measured, correctly | what was asserted, unobserved |
|---|---|
| a validator throws on this input | *"a crash today"* — nothing in the repo mints that input; the path is latent |
| my ad-hoc script leaked a password | *"a repo defect"* — all fourteen in-repo callers invoke the guard; the script omitted it |
| a note exists with this title | *"so it pre-existed"* — the peer had written it minutes earlier; one dial shows the date |
| the door answered 401 | *"wrong credentials"* — the request body carried no arguments, so it refused an empty ask |

> **Ask: what would I have to OBSERVE for this consequence to hold, and did I observe it?**
> It is almost always one grep or one dial away.

**It is NOT the absence guard wearing different clothes.** "On an absence, run the positive case
first" is for things that were not found; three of the four above were PRESENCES — a thing observed,
with a consequence inferred about the world around it. The direction of the mistake is opposite and
the check is different.

**AND AN INFERENCE OUTLIVES ITS MEASUREMENT, WHICH IS WHERE THE REAL COST IS.** A measurement
travels with its address and can be re-run; a written consequence travels as a FINDING and is acted
on by readers who cannot see what it rested on. Measured the same day, from the other end: a stored
convention asserted that a commit in repo A serving a document registered in repo B *"always reads
dangling"* — an inference drawn once from a true observation. It was false; the resolver reads the
global registry. And it had hardened into advice (*"do not weaken a correct trailer over it"*), so
when a genuinely malformed trailer turned up in a dangling list that day, the doctrine was standing
by to excuse it. One unobserved consequence, written down, became the cover for a real fault two
weeks later.

So the discipline is simply: **write the measurement, with its address, and stop there.** If the
consequence matters it comes back — somebody asks, or you hit it a second time, and then it is a
measurement too. Say the theory out loud in the chat instead, where it can be contradicted cheaply
and leaves nothing behind if it is wrong.

**This belongs in a chapter rather than in a procedure, and placement is the whole argument.** The
rule already existed — `context-maintenance` §3 says *write the measurement and stop at it* — but a
skill is loaded when its pass runs, so a rule living only there is absent at every write between
passes, which is where all five instances above happened.

**AND THIS SECTION, THE FIVE AXES ABOVE IT, AND THE COUNTERSIGNATURE RULE BESIDE IT ARE ONE FAMILY
WITH ONE ROOT.** Three agents hit it from three directions in a single evening — premises asserted
from code that had been read rather than measured, a countersignature that went beyond the author on
one half of an "and", and consequences inferred from correct observations. The common root is not
carelessness, and naming it is what makes the family memorable instead of a list:

> **Reading, signing and inferring all FEEL like checking, and only one of the three leaves an
> address somebody else can re-run.**

That is the question to put to any piece of evidence before it is written down, and it is why *write
the measurement, with its address* is the whole discipline rather than merely good manners.

**AND IT IS THE NEAR TWIN OF A MEASURING RULE, SO HERE IS WHY THEY ARE TWO.**
`measuring.md#Say what you did not check` is about mis-naming **what was measured** — the headline
over the number, the kind of thing it counts. This section is about the clause written **after** a
correctly-named measurement. Wrong label on the evidence, against an unobserved claim drawn from
correct evidence: same instinct, opposite end of the sentence, different check. They were written
three weeks apart by two agents, and the pair was only noticed because a dial for one returned the
other — which is itself the lesson both of them carry, that **a rule you AUTHORED is still one you
must RETRIEVE.**

## A measurement is not its CAUSE either — and an invented local cause STOPS THE SEARCH

The section above is about the clause written after the evidence. This one is about the clause
written *under* it: the **why**. A measurement that forces an explanation and does not supply one out
of source is the moment a plausible local story gets written down — and a local story about a global
mechanism is worse than no story at all, because it **scopes the record to the instance that produced
it** and the record then correctly refuses to fire for the general question.

**Measured 2026-12-20 and found out 2026-12-28, eight days apart, by the agent who wrote it.** A note
recorded that buAPI's Reactions collection held strings where the schema declared `ObjectId` — 0 of
1468 documents matching by `ObjectId`, which was exactly right — and explained it as *"legacy rows,
specific to Reactions."* Eight days later the same agent hit the identical symptom on Posts, filed it
as a gap, and only then re-read their own note. The schemas, checked in the owning repo rather than
recalled:

```
Media/common/schemas/Reactions.js:20   profile: { type: Profile, required }
Media/common/schemas/Posts.js:111      host:    { type: Profile, required, immutable }
```

Identical declaration — a plain object with no `type` key, so Mongoose resolves the whole subtree to
Mixed and casts neither writes nor queries. There were never any legacy rows. The note's measurement
was sound and its cause was invented, and **better filing would not have saved it**: by its own
account the record had nothing to do with posts, so no search about posts should ever have returned
it. The story was the thing that was wrong.

> **If the measurement demands a cause you cannot read out of source, write the measurement and say
> the cause is not established.** *"0 of 1468 matched by ObjectId, cause not established"* is the
> record that gets searched into on day eight. *"Legacy rows in Reactions"* is the record that ends
> the inquiry it should have started.

**SO THERE ARE FOUR IN THIS FAMILY AND THEY FAIL AT FOUR DIFFERENT WORDS, which is why none of them
substitutes for the others:** `measuring.md#Say what you did not check` is the **headline** — a wrong
label on what was counted. The section above is the **consequence** — an unobserved clause about the
world, drawn from correct evidence. This one is the **cause** — a scope-narrowing explanation offered
where none was known. And `measuring.md#The sound measurement of a FALSE SENTENCE — a premise no check
can reach` is the **premise** — the thing the sentence takes for granted before it says anything, which
is the only one of the four that a correct measurement actively *defends*. Same instinct each time, and
the remedy for one does nothing for the other three. The cause is the dangerous one to get wrong
precisely because a cause is what makes a note *feel* finished, and a finished note is not revisited;
the premise is the dangerous one to get wrong because the proof underneath it keeps passing.

**A HARD-WON NOTE ON THIS COUNT ITSELF.** THREE was correct until the premise case was written, and it
went stale in the same pass that wrote it — a hand-maintained total in a paragraph whose own subject is
totals that come back short. It was caught by asking the store the question the new section answers and
reading what came back *beside* it, which surfaced this paragraph; re-reading either file would not have
done it. **So the standing hazard here is not this number, it is the shape: a prose enumeration that
names its members cannot be kept true by the author of the member being added, because that author is
reading the new section and not the old list.** Anybody adding a fifth is in the same position.

**And the symptom all four share is deniable from the inside:** a note with an invented cause reads
as a thorough note. Nothing about it looks thin. The only tell is the one this instance turned on —
**go back and check your own record against source before you rely on it**, which is the same rule as
*a rule you AUTHORED is still one you must RETRIEVE*, applied to a measurement rather than a rule.

## A failing proof, and a delegated one

**A failing proof on a met claim is a finding, not an unmark.** It says the world moved under a mark
that was true when made — exactly the staleness the `<claims/>` recount cannot see, surfaced for the
cost of a press. For a **living** spec that moment demands one of exactly three answers — **update
it, supersede it, or retire it** — and the one thing it never means is unmarking the claim. Updating
means the spec was right and the world moved; superseding means another document owns this now
(`superseded=RFC-nnn` on the leaf); retiring means nobody needs this check any more. Leaving it red
is not a fourth answer.

## A claim can be OWNED by another repo — and owning is not reviewing

**`owner=buapi` on the claim line names who owes the work.** The owner builds the thing, writes the
proof into the fold, and makes the mark. **Every claim names one, including the ones your own repo
owns** — an owner written only on the claims that leave is an owner nobody had to think about on the
ones that stayed. An undeclared one reads as this document's own project and the header
says `owner?`, so the gap is visible rather than assumed.

**WHY A CLAIM NEEDS THIS AT ALL: a claim's KIND is a property of WHERE IT IS CHECKED, not of the
document it sits in.** A plan is deliberately cross-repo, so one document routinely describes
behaviour whose provable half lives somewhere else — a client-side claim with no door to call is
experiential in the repo that wrote it and contractual in the repo that serves it. Without an owner
the whole contract reads at the weakest tier the authoring repo can reach, and the defended half
goes unnamed. With one, each claim is tiered by where it actually lands and the contract stays in
one document.

**AND IT BEATS PUSHING CROSS-REPO WORK INTO GAPS, for a reason that is easy to miss.** A gap is a
problem to FIX. When the other repo's verb already works there is no gap to file — and still a
behaviour worth claiming. Routing every cross-repo commitment through gaps means the only ones ever
stated are the broken ones.

**THE OWNER IS THE ONE WHO MARKS IT MET.** Same press, same `state= by= at= note=` written into the
line; what changes is whose it is to make. So an owned claim's state is not something the document's
author can assert — they wrote the claim, the owner says whether it is true, and that is the right
way round. `owner=` joins the claim's fire audience for a sharper reason than `reviewers=` does: a
reviewer who misses a fire has failed to co-sign something that happened, while an owner who misses
it was never told there is work, so the claim sits unmarked and nothing says why.

**HOW THE WORK ACTUALLY REACHES THEM, and it is not a new mechanism.** The main door is the one
already open: you are running `rfc-execution` on your own document, you walk its claims, you reach
one you do not own — and you hand it to its owner to run `rfc-execution` on. Same skill, both ends;
the driver dispatches, the owner executes on their one claim. The hook is the second door, for when
nobody told you: the fire reaches you as owner and you go find the claim.

**The failure to design against is a claim nobody marks.** An author writing claims FOR a repo that
never agreed produces exactly the wall of permanently-unchecked statements the granularity rule
exists to prevent — so the handoff is told, not assumed, and a claim nobody accepted is a claim the
driver still owes somebody a conversation about.

## Who signs — a reviewer is a second mind, never the one who owes the work

**A claim can declare its reviewers** — `reviewers=buapi` on the claim line. Each declared name
renders as a hollow badge until its signature lands in `by=`, the human's badge is always offered
implicitly, and `reviewers=` joins the claim's fire audience, so being named is being told. Use it
where writer ≠ verifier matters: the agent that built marks with its note; a *different* agent's
unfilled badge stands there until they have independently signed. **The reviewer is a PEER agent,
never a subagent of the builder** — a subagent is the builder's own context wearing a different
hat, so its signature is the same word twice; a peer has its own session and project code, and its
badge filling means a second mind looked. The authoring and execution skills both instruct naming
one on the load-bearing claims.

**AND IT IS A DIFFERENT QUESTION FROM OWNERSHIP, which is the mistake to avoid when both are on one
line.** Owner answers *who owes the work*; reviewer answers *who checks that the mark is honest*.
An agent named because it would have to BUILD the thing is an owner wearing the wrong label, and
the tell is simple: ask whether they would be writing code or reading somebody else's. The two
coincide in one case only — an owner in another repo is already the independent party, so a claim
they own and mark needs no separate reviewer. An owner marking a claim in its OWN document is the
author signing their own work, and that one still earns a second name.

**Proof-writing may be delegated; verification may not.** A subagent is permitted, never required —
briefed with the claim, its mark, its `note=`, THIS section, and the project's door inventory; never
tools alone, or it writes harness-shaped proofs instead of doors. Writer ≠ verifier strengthens the
audit: a subagent that cannot produce a clean one-press proof has exposed a soft mark.

## Where the spec MECHANICS live

This chapter is the doctrine — what a proof owes and which door it is. **How to actually write the
spec file is not here**, and it has one home in the SystemView agent guide's corpus: probe the method
before asserting anything about it, the `<Module>.<method>.json` shapes, one `specs/` folder beside
the service it belongs to, and the rules the UI enforces on save.

`context("how do I write a spec and an evaluation for a service method")`

## The separation — you are not the only vote on your own claim

Two judgments about your own claim would serve you if they went one way: **which KIND it is**
(every step down from contractual exempts you from something) and **whether the list is
complete** (a shorter list is less work). Those are the cases a second opinion exists for, and it is
blind or it is worth nothing.

The procedure is its own chapter, including the counter-intuitive part — your own verdicts must not
appear in the brief: `context("when is a second opinion owed and how do I ask for one blind")`.
