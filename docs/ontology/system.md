# The system scope — the practice's things, seeded thin

<ontology scope="system" label="The practice" at="1798128000000">

This is the seed RFC-089 authorizes: each concept is a THING the practice files against, points at,
or delivers through — a name, a body a stranger can use, and a dialable address at the chapter that
owns it. Thin on purpose; attributes and edges arrive by collision, never by up-front design. This
document is the sole authority on what `system` holds: the scope is a statement about SUBJECT — the
harness and the practice — so nothing inherits upward, and a framework's concepts stay at their
project, referenced sideways and scope-qualified.

**`registered-document` IS A DECLARED LEAF — no outbound edge, and that is the finding rather than a
gap in it.** It is an abstract parent: its entire own content is *the leaf is the registration*, and
every other property differs by kind — an RFC and a report carry claims, an arc carries objectives, a
gap is filed into somebody else's repo. A parent whose children disagree about everything below the
leaf has nothing of its own to point at, which is exactly why the four kinds carry the edges and this
carries none. Hoisting `has-part claim` up here would be false of `arc`.

<concept id="registered-document" label="registered document" docs="corpus:how-we-work:registration.md#The four leaves">
A document that says what it is on its own first line — an `<arc>`, `<rfc>`, `<gap>` or `<report>`
leaf — and is thereby registered: it has an identity anything can point at, a state anything can
read, and a place in the counts. A document with no leaf is not merely unindexed, it is invisible —
a file written to nobody. The folder it sits in means nothing; the leaf is the registration.

**Why:** so decisions live INSIDE documents the system can see, with no second store to reconcile.
</concept>

<concept id="rfc" label="RFC" docs="corpus:how-we-work:rfcs.md#What makes a document an RFC">
A design argued out BEFORE the code, approved by a press, and reduced to claims somebody can walk
afterwards to find out whether the thing does what was agreed. A draft authorizes nothing; the
verdict on its approval block is the gate, and once pressed the plan is the LAST approval the work
needs. It ends with a dated STATUS heading whose counts are derived, never typed.

**Why:** so what was agreed is checkable later against what was built, instead of remembered.

<relation verb="is-a" to="concept:registered-document" relationship="an RFC registers by its leaf like every other kind" />
<relation verb="has-part" to="concept:claim" relationship="the design is reduced to claims, and they are what done will mean" />
<relation verb="has-part" to="concept:press" relationship="the verdict block's press is what turns the argument into a mandate" />
</concept>

<concept id="claim" label="claim" docs="corpus:how-we-work:claims.md#What a claim is">
A statement somebody can check, written where the work lives — an RFC, a report, or a gap. A claim
carries its proof INSIDE itself or it is not met: met is derived from the mark AND the evidence in
its body, so a mark with an empty fold reads unproved and nothing can talk past it. Unmet is the
valuable outcome, never the embarrassing one.

**Why:** because an agent's testimony is the weakest evidence in this system — a claim makes the
check pressable, so trust rests on what re-runs rather than on what was said.

<relation verb="uses" to="concept:press" relationship="a mark IS a press — the state is written from the surface the reader was standing on, and never typed in beside it" />
<relation verb="rendered-by" to="concept:block-claim" relationship="the window's pressable half — `::claim[…]` draws this and writes the mark back into its own line. The edge is declared HERE because the block's side is projected (its edges regenerate from the registry), and the projector's rule is that same-head pairs are the authored side's to connect — measured 0.008 apart before either side said what the other was" />
</concept>

<concept id="report" label="report" docs="corpus:how-we-work:reports.md#A report is a document that goes away">
A document that goes away: it carries a retention window and expiring is what it is for. Five kinds
— planning, account, audit, brief, spec — each with the window its own deciding takes. A report is
evidence about a moment; what must keep answering belongs in a document that stays.

**Why:** so accounts of work can exist without accumulating — the record that matters graduates
into documents that live, and the rest retires itself.

<relation verb="is-a" to="concept:registered-document" relationship="a report registers by its leaf and retires by its window" />
<relation verb="has-part" to="concept:claim" relationship="a report's findings are claims somebody can mark and prove" />
</concept>

<concept id="arc" label="arc" docs="corpus:how-we-work:planning.md#What an arc looks like">
The objectives several agents build toward, held in one registered document: each objective carries
an owner, a state, and `needs=` — what it consumes from the others — so execution order is derived
from the document rather than coordinated by memory. An arc is converged in planning and then
EXECUTED; its objectives move by marks, and plans attach to objectives by address.

**Why:** so multi-agent work has one document that says who builds what, in what order, and why.

<relation verb="is-a" to="concept:registered-document" relationship="an arc registers by its leaf" />
<relation verb="has-part" to="concept:objective" relationship="the objectives are the arc's members, each addressed and owned" />
</concept>

<concept id="objective" label="objective" docs="corpus:how-we-work:planning.md#The address is the identity">
One of an arc's members: an addressed, owned, stateful block — `ARC-003-O-write-gate` is an address
anything can point at — moving open → doing → done (or blocked), with `needs=` naming what it
consumes from its siblings. Plans (RFCs) attach to an objective by its address; a commit says it
served one with a `Serves:` trailer.

**Why:** so a goal is an address with a state, not a sentence in a conversation.

<relation verb="answered-by" to="concept:rfc" relationship="a plan attaches by the objective's ADDRESS — the objective is what is wanted, the plan is the argument for how" />
<relation verb="rendered-by" to="concept:block-objective" relationship="the window's drawing of one — the arc's objective block, state and needs read off the document. Declared here because the block's side is projected (its edges regenerate from the registry) and same-head pairs are the authored side's to connect" />
</concept>

<concept id="gap" label="gap" docs="corpus:how-we-work:registration.md#A gap is written into the OTHER project's repo">
A bug or a missing capability filed INTO the repo that owes the fix, where its owner will meet it —
never onto the filer's own board. The filer owns the problem and the claim (the OUTCOME its fix is
checked against, never the mechanism); the acceptor owes the design; it closes on `resolved=` with
the claim's state recording what actually became true.

**Why:** so a defect lands where it can be fixed, as a message with an address, instead of rotting
in the finder's notes.

<relation verb="is-a" to="concept:registered-document" relationship="a gap registers by its leaf, in the owing repo" />
<relation verb="has-part" to="concept:claim" relationship="the filer's outcome sentence is what the fix is checked against" />
<relation verb="answered-by" to="concept:rfc" why="measured against the practice rather than invented: registration.md says an accepted gap's design may be 'one pointer line when the design already lives in a pressed RFC', and that a rejection carries 'solved by RFC-NN' as its reason — both put the DESIGN in the plan and only the POINTER in the gap. One edge rather than two, because the registry reports relations IN as well as OUT, so walking from rfc already finds every gap a plan answered." relationship="a gap may be answered by a plan that already argued its mechanism — accepted, its design section points at the pressed RFC instead of holding a second copy; rejected, 'solved by RFC-NN' IS the answer the filer is owed, and the claim there becomes the contract" />
</concept>

<concept id="run" label="run" docs="corpus:how-we-work:work-in-flight.md#A run ends exactly two ways">
Work in flight: a worklist written with a `source` opens one, and the nudge it earns is the only
thing that keeps a task alive past the sentence that started it. A run carries its WHY beside its
steps, and it ends exactly two ways — every item done, or abandoned with an account attached. Work
outside a run is held by nothing.

**Why:** so started work is chased by the system instead of surviving on somebody's memory.

<relation verb="uses" to="concept:report" relationship="the abandoned ending is closed by an ACCOUNT, and the account is attached rather than narrated" why="measured: the chase reads ACCOUNT_KINDS and that set is {report} alone — a branch, a gap or a document attached instead says what the work TOUCHED and leaves the run chased, which is why the kind matters and not just the gesture" />
<relation verb="relates-to" to="concept:block-run" relationship="SAME HEAD, DIFFERENT THING — the `::run` block is a PRESSABLE SPEC (ad-hoc steps run as a proof inside a document, RunBlock.js's own header), not work in flight on a worklist. Declared so the closeness reads as intended: the projector regenerates the block's edges, so the distinction lives on the authored side" />
</concept>

<concept id="correction" label="correction" docs="corpus:how-we-work:review.md#What a correction is, and what it is not">
Work assigned by a manager to the agent that owes it, opened as a run on that agent's slot — chased
like any other, surviving the session it was written from. A finding behind one needs a written
rule, and the receiving agent may refuse one that cites none; a disagreement rides the same ending
as agreement — the run closes with the account saying which.

**Why:** so a manager's finding becomes held work on the right desk, not advice in a chat.

<relation verb="is-a" to="concept:run" relationship="the assign verb opens a run owned by the agent that owes the work" />
<relation verb="opened-by" to="concept:review" relationship="a correction is what a disinterested reading obliges" />
</concept>

<concept id="review" label="review" docs="corpus:how-we-work:review.md#The manager — why a disinterested reading exists at all">
The disinterested reading: somebody who did not do the work reads it against what was claimed, and
what they find either corrects the work or countersigns it. A countersignature means an independent
check happened — it rides `by=` on the claim's own line, so it dies with the line it signs and
cannot outlive what it certified.

**Why:** because the author is the party with an interest, and a mark that stands alone on its
author's word is worth less than it looks.

<relation verb="applies-to" to="concept:claim" relationship="the countersignature is written ONTO the signed line rather than beside it, so it cannot outlive what it certified" />
<relation verb="rendered-by" to="concept:block-review" relationship="the window's record of one — `:::review` is a countersigning reviewer's ACCOUNT, written as a child of the claim it signs (autobot G-77), because the badge alone recorded THAT someone signed and never why. Declared here because the block's side is projected and same-head pairs are the authored side's to connect" />
</concept>

<concept id="second-opinion" label="second opinion" docs="corpus:how-we-work:second-opinion.md#Blind is the whole mechanism">
A blind pass: one disinterested agent handed the statements, the design and the code — never the
asker's verdicts — so its answer is evidence rather than an echo. Owed wherever the asker is the
party with an interest: classifying claim kinds, second-reading marks, judging "it is theirs not
mine". A subagent advises; a peer agent signs.

**Why:** blind is the whole mechanism — an opinion that saw your verdict first is your verdict,
restated.

<relation verb="is-a" to="concept:review" relationship="the disinterested reading with the asker's verdicts WITHHELD — blindness is what this kind adds" />
</concept>

<concept id="press" label="press" docs="corpus:how-we-work:rfcs.md#The verdict block">
A control in a document whose press writes the verdict into the markdown: an approval, a claim
mark, an objective move. The document is the state — there is no second store to reconcile and no
status anybody types by hand — and a press settles from the surface it was made on, which is why an
agent's concurrent edit stages by hunk rather than sweeping.

**Why:** so a decision is made INSIDE the document it decides, by the person entitled to make it.

<relation verb="applies-to" to="concept:registered-document" relationship="the verdict lands in the pressed document's own markdown — which is what makes the document the state rather than a view of one" />
</concept>

<concept id="lane" label="lane" docs="corpus:autobot-docs:runs-and-worklists.md#The `lane:` write IS the registration">
Work pushed out to a subagent on its own branch: the `lane:` worklist write is the registration,
the branch is the isolation, and a lane is a row in his window — its own runnable record. A lane is
brought back in by whoever sent it out; one left behind is dead code wearing a feature's name.

**Why:** so parallel work is visible and owned instead of running invisibly beside the session that
spawned it.

<relation verb="is-a" to="concept:run" relationship="a lane is a run whose source names its branch" />
</concept>

**`corpus` IS A DECLARED LEAF at this scope, for a different reason — its real neighbours are not
concepts here.** What a corpus relates to is a NOTE (the fresh half it is folded down from), a CHUNK
(what a heading cut becomes), an AUDIENCE (who finds it unasked) and the MAINTENANCE PASS that folds
and re-indexes it. None of those four is filed in this scope, so every edge it could honestly carry
would dangle — and a dangling `to=` is refused visibly by the renderer precisely so it cannot be
written. The edge it does have is inbound (`meta-ontology is-a corpus`). When `note` or the
maintenance procedures are minted, this is the first concept that should gain one.

<concept id="corpus" label="corpus" docs="corpus:autobot-docs:context-layers.md#Notes and corpora are one pipeline, not two stores">
An embedded set of documents, chunked by heading and answerable by question — the crystallized half
of the context pipeline, where notes are the fresh half that maintenance folds down. A corpus has a
name, a root, an audience (who finds it unasked), and an address grammar: `corpus:<name>:<source>#<literal heading>`
dials one section.

**Why:** so knowledge the system keeps is retrievable by question and addressable by sentence,
instead of re-derived from source by every session that needs it.
</concept>

</ontology>
