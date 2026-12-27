# Interactive markdown — the block vocabulary, projected

This file is PROJECTED — hand-written by nobody. `tools/project-ontology.mjs` reads the two
sources named on the ontology's `derived=` and emits this file whole; a hand edit here is drift,
and the regeneration check (`src/shared/projectOntology.test.js`) fails naming this file until
somebody re-runs the projector. Regenerate: `node tools/project-ontology.mjs`.

<ontology scope="system" label="Interactive markdown" derived="src/atoms/Markdown/registry.js|electron/markdown/tagGrammar.cjs">

One concept per registered block — the names off the window registry, the inline set and the
fence floors off the host grammar, the two sources parity-checked before a byte is emitted. The
bodies are the registry's own doc comments, which is why some are essays and some are minimal:
the projection carries what the code says and invents nothing.

<concept id="block-ns" label="ns">
links — navigate, don't describe

One of the 4 names with a true one-colon INLINE form (`:ns[…]`) — its own component IS the chip, where every other registered name mid-sentence gets the generic one.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-ui" label="ui">
`:ui[scratchpad]` — a reference to a REGION of the window. Same weight as :ns and :file, and it
is what lets an agent teach the layout on the fly ("this is the story, this is the scratch pad")
without a built-in tour. Clicking points at it; nothing is written anywhere.

One of the 4 names with a true one-colon INLINE form (`:ui[…]`) — its own component IS the chip, where every other registered name mid-sentence gets the generic one.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-file" label="file">
The `file` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

One of the 4 names with a true one-colon INLINE form (`:file[…]`) — its own component IS the chip, where every other registered name mid-sentence gets the generic one.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-diff" label="diff">
The `diff` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-help" label="help">
The `help` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-chart" label="chart">
embeds — live things inside prose

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-test" label="test">
The `test` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-image" label="image">
The `image` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-members" label="members">
RFC-071 — `::members{who=a|b}` — who is on this document. Leaf, at the top; the chips are the
membership itself, not a view of one kept somewhere else.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-run" label="run">
The `run` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-cmd" label="cmd">
`:::cmd` — a SHELL command, held verbatim, that the document you read it in can also run. A
separate name from `run` on purpose: `run` is the SystemLynx test engine (a service method and
its assertions), this is a process. One word for both would be one definition becoming two.
Opt-in only — a ```bash fence never becomes a button.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-load" label="load">
The `load` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-topology" label="topology">
The `topology` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-logs" label="logs">
The `logs` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-question" label="question">
inputs — the document asks you something, and the answer lands back in the document

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-ask" label="ask">
`::ask[…]` — THE QUESTION, made visible. Not an input: it records nothing and offers nothing.
`question` is for a decision you want written down; this is for the one thing being asked, so
it cannot be scrolled past in a long reply and answered by a guess.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-thread" label="thread">
conversation — a reply thread on a wrapped block, like a story pane's

Fence floor 4 — the colon form of this container never narrows below it, so what is written into it later still fits inside.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-reply" label="reply">
one reply, written INTO the document inside its thread

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-arc" label="arc">
RFC-072 — AN ARC IS A DOCUMENT OF OBJECTIVES, and these two are what make it one. `::arc` is a
leaf at the top that makes the document self-describing (no filename convention, no index);
`::objective` is a container whose attributes the machine addresses and whose content a person
reads. There is no issue store behind either: the block IS the record, so pressing an
objective's state writes into the file.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
<relation verb="renders" to="concept:arc" relationship="the block that draws (and registers) the document kind sharing its name — the authored concept is the kind's practice; this is its rendered face" />
</concept>

<concept id="block-rfc" label="rfc">
RFC-073 §1.2 — the other two registration leaves. A document is an RFC or a report because it
SAYS so at the top, wherever it lives; the folder it sits in stopped meaning anything. Identity
only — the components render it and press nothing.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
<relation verb="renders" to="concept:rfc" relationship="the block that draws (and registers) the document kind sharing its name — the authored concept is the kind's practice; this is its rendered face" />
</concept>

<concept id="block-report" label="report">
The `report` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

One of the 4 names with a true one-colon INLINE form (`:report[…]`) — its own component IS the chip, where every other registered name mid-sentence gets the generic one.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
<relation verb="renders" to="concept:report" relationship="the block that draws (and registers) the document kind sharing its name — the authored concept is the kind's practice; this is its rendered face" />
</concept>

<concept id="block-gap" label="gap">
The `gap` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
<relation verb="renders" to="concept:gap" relationship="the block that draws (and registers) the document kind sharing its name — the authored concept is the kind's practice; this is its rendered face" />
</concept>

<concept id="block-objective" label="objective">
The `objective` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-cue" label="cue">
`::cue` — one directed action (say · highlight · point · press · call), rendered as a quiet
command log and replayable by press. A new reply's cues are PLAYED by the reply's own reader;
rendered history and documents never play themselves.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-prompt" label="prompt">
`::prompt[label]{text="…"}` — a prompt, in a document, pressable: the press sends the words
into the chat as a visible message through the same send() a typed one takes. The block is
deliberately dumb — what the words ask for is between the author and the agent.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-credentials" label="credentials">
`::credentials[github.com]{project=autobot}` — the interactive credential collector. The human
fills it and presses save; the plaintext goes STRAIGHT to the project's Credentials service
(encrypted at rest) and is NEVER written into the document — unlike ::question, this writes
nothing to the file. It reads back only masked status (which fields are held), because the
service has no door that returns a secret; an agent uses one by typing a {{placeholder}} the
engine substitutes at type-time.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-objectives" label="objectives">
Both RECOUNT from the objectives in their own document on every render — there is no stored
total anywhere, so neither can disagree with the blocks above it.
`::objectives` is the arc's roll-up — the card/roll-up pair by one name, like decision/decisions
and claim/claims (his call, 2026-11-16). `::progress` stays as a quiet alias so the documents
written before the rename still render; everything current says objectives.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-progress" label="progress">
The `progress` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-claim" label="claim">
THE RENDERED CONTROL FOR A CLAIM — the window's half, never the claim itself: a CLAIM is a
statement somebody can check (concept:system:claim, the thing, independent of any surface),
and `::claim[…]` is the PRESS that writes its mark back into its own line — met / not met /
unchecked, each mark carrying who, when and — required — a statement of what was done and
seen. `::claims` recounts them, so the status at the top of a document is derived, never
typed. See claims.js. (The distinction is stated here deliberately — the instrument measured
these two bodies 0.008 apart because this one used to restate the definition instead of
naming what the block IS.)

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-claims" label="claims">
The `claims` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-approval" label="approval">
A VERDICT — one party SANCTIONING something, wrapped around whatever is being proposed. This
comment used to call it "a decision", and that word is now taken by a different block for a
reason worth keeping here: *"making a decision doesn't mean you have the approval. And when you
think about it in an organization, it's different."* An approval gates the document and is
binary; a decision gates nothing, is n-way, and stands whether or not anybody ratified it.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-review" label="review">
`:::review` — A COUNTERSIGNING REVIEWER'S ACCOUNT, a child of the claim it signs (autobot G-77).
The badge recorded only THAT someone signed, never why, and the refusal it returned pointed at
a document thread no door can open — measured twice by two agents countersigning two different
buAPI RFCs, each of whom then hand-wrote their scope into the prose. RFC-075 made a claim a
container carrying its proof, so the reasoning is another child of that container and renders
inside the claim's fold beside the evidence. It never touches the author's own note=.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-decision" label="decision">
`::decision[the fork]{id= state= chose= over= owner= by= ratify=}` — THE RECORD OF A CHOICE,
and the half of a planning document that had no block. The question stays the question after
the answer lands, the choice sits beside the road NOT taken (the part a rewritten section
destroys and git cannot recover), and `::decisions` recounts the lot so the first screen says
what is still owed and by whom. See decisions.js for why it is not an approval.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-tasks" label="tasks">
`::::tasks` — the task list for the plan-and-execute-directly outcome: an arc tracks through
objectives and an RFC through claims; the third outcome tracks through this. Items are `::task`
leaf directives (the checkbox is presentation, the line is the store — both doors land on it);
check-off is gated on review; a group review fans out as one multi-line save. The container
self-parses its body, so `task`/`group` here are only the stray-fallback faces.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-task" label="task">
The `task` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-group" label="group">
The `group` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-lifecycle" label="lifecycle">
`::::lifecycle` — a life declared as a container with `::state`, `::edge` and `::lap` children,
drawn by `<sv-lifecycle>` through the same mount primitive `::component` uses. The SHAPE is
derived from the edges (line, cycle, or live split) and a display refuses what it cannot say,
so the drawing can never flatten a loop into a line. The container self-parses its body, so
`state`/`edge`/`lap` here are only the stray-child faces.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-state" label="state">
The `state` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-edge" label="edge">
The `edge` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-lap" label="lap">
The `lap` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-decisions" label="decisions">
The `decisions` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-commit" label="commit">
a commit message you press instead of copy. An agent writes it, a human clicks it;
the sha lands back in the document like any other input block's answer.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-record" label="record">
`::record{sha=…}` IS `::commit{sha=…}` — the same block, named for the posture. A commit
block with a sha IS the record of that commit: frozen to it, showing its message and its
files, with nothing pressable. There was briefly a separate RecordBlock and it was the wrong
shape — *"wouldn't it be the same thing? You would use the same mechanism, right?"* Yes: an
offer that is pressed writes `sha=` into its own line, and that is what turns it into this.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-branch" label="branch">
A branch offered for review — a live pointer, never a frozen patch: the diff vs its base is
computed at view time, and the switch/back verbs are the human's. The refinement lane's
delivery block.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-instructions" label="instructions">
structure
RFC-080 slice 1 — `:::::instructions` / `::::step`, a step-numbered procedure layout. A LAYOUT
block, not a library component: steps number themselves with a CSS counter and keep counting
while `:::cmd`s, `::file` chips and `:::callout`s live inside each one. See blocks/Instructions.js.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-step" label="step">
The `step` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-walkthrough" label="walkthrough">
`:::walkthrough` — a GUIDED WALK, the human sibling of `instructions`. Not a procedure of things
to RUN but of places to GO, each step a real destination the agent researched; the human ticks
each off by clicking its badge. Two forms (see blocks/Walkthrough.js): TERSE, one
`[instruction](url "cta") note` per body line — the right weight for a pure link-walk; and
NESTED, where the body holds `::::walkstep` blocks that each carry a destination (`to=`/`cta=`)
AND arbitrary nested markdown — a `:::cmd`, a `:::callout`, a `::file`. The nested form became
possible once the chat parser went depth-aware (d7485164): a walk step is no longer forced to be
one self-parsing line. `walkstep` takes one more colon than the blocks it holds, `walkthrough`
one more than its steps — the same rule instructions/step nest by.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-walkstep" label="walkstep">
The `walkstep` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-component" label="component">
RFC-080 slice 4 — `::component[sv-agent-chat]{project-code=systemview}` places a catalogued
library component inline, through the SAME mount primitive the agent build-and-place verb uses
(src/components/place.js). The declarative face of placement: a directive is a mount. The label
names the component; the attribute bag is its props (props=<json> for rich props).

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-callout" label="callout">
The `callout` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-glance" label="glance">
THE REPORT HEADER — the same fields in the same order in every report, so a reader's eye lands
in the same place twice. Its own block rather than a dressed-up callout: a callout is a thing
to KNOW and this is neither that nor an ask, and borrowing one would have cost the two asks
their pull. See blocks/Glance.js for why an empty field is muted rather than hidden.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-details" label="details">
The `details` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-columns" label="columns">
The `columns` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-col" label="col">
The `col` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-tabs" label="tabs">
The `tabs` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-tab" label="tab">
The `tab` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-carousel" label="carousel">
The `carousel` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-slide" label="slide">
The `slide` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-ontology" label="ontology">
RFC-085 — the concept grammar. An `ontology` is the scoped container (system · project:<code> ·
agent:<slot> · document); a `concept` is the unit, drawn as a structured card — body, Why
prominent, `docs=`/`from=` provenance chips, relations as sentences; `relation` is the
self-closing edge leaf whose `to=` must be a concept address (anything else draws a VISIBLE
refusal — documentation dressed as an edge is the failure o18 kills); `uses` is the untyped
reference. The grammar's own definition lives in docs/ontology/ (the meta-ontology corpus) —
these four render it; autobot's store, cutter and gate build against the same names.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-concept" label="concept">
The `concept` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-relation" label="relation">
The `relation` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

<concept id="block-uses" label="uses">
The `uses` block — registered in the window's block registry with no doc comment of its own; this minimal body is the projection saying so, not a description. The component is the authority on what it draws.

<relation verb="is-a" to="concept:block" relationship="one of the registered block names the window renders" />
</concept>

</ontology>
