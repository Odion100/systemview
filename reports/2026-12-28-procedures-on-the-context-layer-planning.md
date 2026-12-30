<report id="Procedures on the context layer — teaching every skill, job and hook to use concepts and context control" as="planning" retain="permanent"/>

# Procedures on the context layer

<glance>
- agent: systemview-test
- run: `skill:planning` — opened on his ask, 2026-12-28, and held open for the life of the walk
- agenda: inventory every procedure's context surface into one table he can walk a row at a time, updating each as we talk about it
- new features: none
- fixes: none
- corrections: none
- decisions: none yet — the outcome fork is declared below, which is a statement of shape rather than a settled fork
- live: the table — 32 skills, 4 jobs, 27 hooks and 4 subscriptions, grouped by what each declares
- checked: every count read off the files and off `hooksList`/`jobsList`/`subscriptions`, not recalled; all 45 file chips asserted to exist on disk at write time rather than constructed from a naming convention; one pointer (`skill:take-the-watch`) does not resolve and is named rather than quietly dropped
</glance>

**The context layer got good enough to build on, and the procedures have not caught up.** Thirty-two
skills, four jobs, twenty-seven hooks and four standing subscriptions decide what every agent in
this system is holding at the moment it acts — and most of them declare nothing about it. This
document is the table that makes that walkable: one row per procedure, what context it carries, what
fires into it, and where it lives. He walks it one row at a time; the work happens as we go.

**WHY THIS ONE DOES NOT EXPIRE, since a report expiring is what a report is FOR.** It was written
`retain="30d"` and that was wrong, caught 2026-12-29 when the report concept fired against it. The
distinction is the OUTCOME, not the kind: a planning report aimed at an arc or an RFC retires when
that document is written — the plan GRADUATES, and the window is how long it has to. A planning
report whose outcome is **execute-directly** has nothing to graduate into. The plan is the artifact,
its `<tasks>` block is live work, and the table below is the surface being walked — so the window
would have taken the guide out from under the work it governs, around 2027-01-27, with nine tiers
still queued. Its sibling (`2026-12-27-loaded-context-controls-planning.md`, the same outcome) was
already `permanent`, which is the precedent rather than an exception.

<decisions/>

## The outcome — declared, not asked

**Plan and execute directly.** Not an arc, not a single RFC. His own framing settles it: *"not like
playing the whole thing out… let's talk about this one. Let's update it. Let's talk about that one."*
The unit of work is one procedure, and a procedure's repair is an edit to its own file — too small
for an RFC each and too many to be one. So this plan IS the guide: the table below is the surface,
the tasks block is the tracker, and the document stays open until the table is walked.

Any single row that turns out to need a mechanism change rather than a file edit graduates to its
own RFC at that moment, and this document points at it.

<tasks label="The work">
<group label="Walked rows">
<task at="1798501403024" from="d-two-engines">Rewrite the system context's `## Context — the store` section to the three kinds, holding, and minting — draft in tier 0, his to cut before it is written</task>
<task at="1798501403024" from="d-two-engines">Add the TWO ENGINES bullet to `How we work` — the run holds what is being done, the ontology holds what it is about; that section already names the worklist engine and is the only place the pair can be stated</task>
<task at="1798501403024" from="d-two-engines">Correct the `How we work` surfaces bullet: a run carries milestones, armed hooks, loop context, the concepts it HOLDS, and its chase clock — it names the first and last only</task>
</group>
</tasks>

The tracker fills as rows land. It is empty because nothing has been walked yet, not because
nothing is planned — pre-staging thirty-six rows as tasks would make the list the plan, and the
table already is.

## What a procedure's context surface is made of

**FIVE declarations, and the doctrine already enumerates them** —
`corpus:how-we-work:work-in-flight.md#A run is a MODE — its skill declares what it carries`:
milestones, armed hooks and subscriptions, loop context, the concepts it HOLDS, and its own chase
clock. *"A skill author answers all of it, even when the answer is nothing."*

**Two of the five are declared by almost nobody, which is why they are stated here instead of
becoming columns.** A column of thirty-two dashes teaches less than a sentence.

- **Its own chase clock** (`nudgeIdleMin` / `nudgeCooldownMin` / `nudgeCtxCeilingPct` / `nudgeOff`) —
  declared by **five**: `arc-authoring`, `context-maintenance`, `planning`, `skill-authoring`,
  `web-automation`. Every other procedure is chased on the harness default, including the four jobs
  that run unattended and the hook-fired skills that arrive uninvited.
- **Armed hooks and subscriptions** — hooks that live only while the run is open, and subscriptions
  that deliver for the run's life and then retire themselves. **No procedure declares either.**
  Four files mention the mechanism in prose (`planning`, `skill-authoring`, `skill-maintenance`,
  `web-automation`) and none arms anything. Every hook in the system is carried on an AGENT, which
  means a hook relevant to one procedure fires during every other procedure that agent runs.
  The four subscriptions standing right now are all at `post-compaction`, all four mine, and all
  four are AGENT-scoped rather than run-scoped. No other agent in the system carries one.
- **Loop context** — a standing feed every turn the run is open. `web-automation` is the only
  procedure with an actual `## Loop context` section; two others name the mechanism.

The three the table does carry are the ones with real variation across the set:

**The FOOT** — an `<ontology>` stanza at the file's end. This is the one that COLLECTS: invoking the
skill stands the agent on the concepts its foot names, each `<uses ref= relationship=>` carrying its
sentence into the held set. A procedure with no foot runs its agent on whatever that agent happened
to already be holding.

**The build-the-context STEP** — the `build-the-context` milestone on the procedure's own worklist,
which the write door refuses a run without. It is what makes the agent DECLARE what it believes
before it looks, walk the addresses, and prune. A foot without the step collects and never gets
read; the step without a foot sends the agent searching for a reading list that does not exist.

**HOOKS pointing in** — the moments that put this procedure in front of an agent who did not go
looking for it. Twenty-seven exist; eleven name a skill, five name a job, and **ten inject a note
directly** — which is the fourth kind of procedure and the one that has no document at all.

## The table — ordered by what it UNLOCKS

**His ordering principle, 2026-12-28, and it replaces the worst-first one this document opened
with:** group what is related, and put first the rows that decide the rest — *"we know a skill
authoring, if we get skill authoring and those high-level things done first we could actually use it
as we go."* So the walk starts with the procedures that WRITE procedures. Fix those and every row
below is repaired by running a tool rather than by hand-editing a file, and the repair is correct by
construction instead of correct by remembering.

<decision label="The walk is ordered by LEVERAGE, not by how broken a row is" id="d-ordered-by-leverage" state="decided" chose="group by family and order by what each tier unlocks — the procedure-writing tools first" over="worst-first by how little a row declares / alphabetical / hook-fired first" by="odion">

**The document opened ordered worst-first** — eighteen bare procedures at the top, the best-equipped
twelve at the bottom. That ordering answers *where is the damage* and it is the wrong question for a
walk, because it repairs thirty-six files one at a time and finishes with the tools that were
supposed to do the repairing.

**His correction names the better question: what does fixing this row make cheaper?** *"We know a
skill authoring — if we get skill authoring and those high-level things done first we could actually
use it as we go."* That is the whole argument. `skill-authoring`'s template already propagates to
every skill written after it, measured rather than supposed: one wrong sentence in that template sat
in 29 skills on 2026-12-28 *because every new skill inherited it*. The same mechanism that spread the
error spreads the correction.

**What it costs, said plainly:** the worst rows wait. `gap-processing` keeps arriving at an agent
declaring nothing, and the four unattended jobs stay bare until tier 4. That is accepted on the
grounds that a bad row repaired by hand in tier 1 would be repaired AGAIN in tier 4 once the tool is
right — the hand-repair is work thrown away, and the delay is the price of not throwing it away.

**The tie-break inside a tier is family, not severity** — related rows share a shape, and a shape
settled once applies to every member. Eight document-authoring skills are one conversation, not
eight.

**What would have changed this:** a row that is actively costing something measurable right now
rather than potentially. None of the bare rows has a measured failure against it — they are
arguments from mechanism, not from incidents. If one produces a real incident mid-walk it jumps the
queue, and that is a reason to reorder rather than a flaw in the order.

</decision>

Columns: `foot` is an `<ontology>` stanza, `step` is the `build-the-context` milestone, `refs` is how
many addresses the foot points at. Tiers run in walk order; rows inside a tier are a family.

**Every row's first cell is its file** — press it to open the procedure. A skill lives at
`~/.claude/skills/<name>/SKILL.md`, a job at `~/.autobot/jobs/<name>/job.md`, a hook at
`~/.autobot/hooks/<name>.md`; all three are outside every project root, so a chip resolves them as
MACHINE ADDRESSES — openable and linkable, just not enriched with git history or tests.

## Tier 0 · The system context — what every agent loads every turn

<file>~/.autobot/system-context.md</file>

**It is 158 lines, it is loaded on every turn of every session, and it has no retrieval step between
it and attention.** That makes it the only artifact in this inventory more reaching than an agent
doc, and the reason it sits ABOVE tier 1: whatever it says is what every agent believes before it
opens a single skill.

**What it says about the second engine today: nothing — and the section that should BE the second
engine describes a filing cabinet.** `## Context — the store` is fifteen lines of exactly one model:

- *"Two shelves, one pipeline… NOTES are fresh and cheap… the CORPORA are crystallized knowledge."*
  Two kinds, where the search door now answers THREE.
- `remember(text, scope, subscribe)` and *"one concept per note"* — the obsolete word, and the one
  he named on 2026-12-28: notes are obsolete, the kinds are chunks, concepts and memories.
- **Concepts appear nowhere.** Not as a layer, not as a thing to dial, not as a set with edges.
- **Holding appears nowhere.** No held set, no collection, no dropping, nothing about what survives a
  compaction and what a paraphrase replaces.
- **Minting appears nowhere.** A document's foot, `<uses>`, coining — none of it.

So an agent reading this file learns that context is a store it SEARCHES and WRITES TO. Passive, on
both verbs. Every active thing — standing on a set, pruning it, minting into a document, being
surveyed on what it holds — is invisible at the one layer that reaches every agent unconditionally.

### Suggested replacement for `## Context — the store` — mine, for him to cut

Same length as what it replaces, because this layer's cost is attention. Offered rather than written:
the system context is the one file where a wrong sentence reaches every agent before anybody can
catch it.

> **## Context — the ontology you stand on**
>
> - **THREE kinds, one door.** `context()` answers from all of them and labels each: CONCEPTS (what
>   the system formally says a thing IS, with its edges and its pointers), MEMORIES (dated things
>   somebody learned) and CHUNKS (the embedded handbooks). Hand it a full address instead of a
>   question and it DIALS — the content verbatim, and for a concept the whole node around it.
> - **About to derive how something works** — from the code, a library, the harness, or by
>   experiment — ask first. The store holds *how* and *why*; *where* things are and *what they say
>   right now* is state, so grep it rather than recall it.
> - **The moment you learn something a future session would rediscover**, `remember` writes a
>   MEMORY: one dated observation, filed under the concept it is about, and REQUIRED to say what it
>   touches. A record about nothing cannot be found and cannot be collected when its subject goes.
> - **You STAND ON a set of concepts for the run you are in.** The work COLLECTS them — a skill's
>   foot, a document's stanza — and your judgment arrives as a DROP, not a pick. They are delivered
>   at moments and searchable between them, and they are the half that SURVIVES a compaction;
>   everything you merely read is deleted and a paraphrase remains.
> - **When you write a document, you MINT what the work needs and LINK what it leans on** — the foot
>   is what collects, so a document that names its concepts stands the next reader on them. Minting
>   is cheap because a coined concept expires with its document unless maintenance graduates it.
>   Reference what exists; never redefine it.
> - **Some context ARRIVES rather than being asked for, and it was chosen deliberately.** Read an
>   injected block as the most considered thing you hold — and still verify anything it claims about
>   code or trees, because it is a record and not the world.

### And `How we work` is where TWO ENGINES belongs — not in the context section

The two engines are the **worklist** and the **ontology**. The context section is one of them, so a
heading there claiming both is incoherent; `How we work` is the section that already names the
worklist engine and therefore the only place the pair can be stated. One bullet, added there:

> - **TWO ENGINES carry the work, and a procedure declares both.** A RUN holds what is being DONE —
>   a worklist with a `source`, nudged until it closes. An ONTOLOGY holds what the work is ABOUT —
>   the concepts the run stands on, collected from the procedure's own foot and from every document
>   it opens. A run with no ontology is chased and aimed at nothing; an ontology with no run is held
>   by nothing. Everything below is written for both.

**And the surfaces bullet in that same section owes a smaller correction** — it names the BOARD, a
SKILL, a JOB, a RUN and LANES, and stops. A run carries what its skill declared: its milestones, its
armed hooks, its loop context, **the concepts it holds**, and its own chase clock. The bullet has the
first and the last of those and omits the middle three.

### 1 · The tools that write the other procedures — 3 rows

Nothing else is worth touching first. Every repair below is an edit these three skills are supposed
to make, and **all three of the things they produce are always-loaded or unattended** — a skill file,
a job document, an agent doc. Two of the three declare nothing themselves.

| procedure | kind | foot | step | refs | hooks that fire into it |
|---|---|---|---|---|---|
| <file>~/.claude/skills/skill-authoring/SKILL.md</file> | skill | ✓ | ✓ | 5 | none |
| <file>~/.claude/skills/job-authoring/SKILL.md</file> | skill | — | — | 0 | none |
| <file>~/.claude/skills/agent-authoring/SKILL.md</file> | skill | — | — | 0 | none |

**`skill-authoring` is the single highest-leverage file in the system and it is first for a reason
that is already measured.** Its TEMPLATE propagates — the 2026-12-28 sweep found one wrong sentence
sitting in 29 skills plus this skill's own template, *"which is why every new skill inherited it."*
Whatever the template says about the five declarations is what thirty-two files will say next month.

**`job-authoring` unlocks tier 4 entirely.** All four jobs declare nothing, and they are the only
procedures that run with no human reading over them. Repairing the four by hand teaches the system
nothing; repairing the skill that writes them fixes the fifth job too.

**`agent-authoring` is the one that reaches furthest per word.** An agent doc is loaded on EVERY turn
of every session — the only layer in this inventory with no retrieval step between it and attention.

### 2 · The procedures that decide what an agent stands on — 3 rows

These are what tier 1's step *invokes* and what every session *meets*. Repairing them before the
families means every later row's step actually does something.

| procedure | kind | foot | step | refs | hooks that fire into it |
|---|---|---|---|---|---|
| <file>~/.claude/skills/concept-building/SKILL.md</file> | skill | ✓ | ✓ | 0 refs, 3 declared | none |
| <file>~/.claude/skills/context-retrieval/SKILL.md</file> | skill | — | ✓ | 0 | `context-retrieval` (compaction.after), `context-retrieval-cold` (session.started, cold) |
| <file>~/.claude/skills/assignment/SKILL.md</file> | skill | ✓ | ✓ | 3 | none |

`concept-building` is invoked by the `build-the-context` step in **twelve** other skills — so it is
twelve rows wide before anybody edits it. `context-retrieval` is the most-fired skill in the set and
declares no reading list of its own.

**`assignment` was moved here out of tier 6 — my call, on his fact rather than his instruction**
(*"the assignment is an important skill because it runs on anything"*). It is the skill for work that
arrives with NO document, which makes it the only procedure where `d-the-document-starts-the-run` is
the whole instruction instead of a fallback — and the one whose runs most often stand on nothing,
measured on this plan's own sibling run. Recorded rather than done quietly, so the tier order stays
reviewable: if it belongs back in execution-and-dispatch, say so.

### 3 · The passes that keep the context layer true — 4 rows

One family: they fire on their own clocks, they curate or produce the layer everything else reads,
and three of the four are the only procedures with a declared chase clock.

| procedure | kind | foot | step | refs | hooks that fire into it |
|---|---|---|---|---|---|
| <file>~/.claude/skills/context-maintenance/SKILL.md</file> | skill | ✓ | — | 4 | `context-maintenance` (usage, 2pts from the line) |
| <file>~/.claude/skills/doc-maintenance/SKILL.md</file> | skill | — | — | 0 | `doc-maintenance-cadence` (idle, weekly) |
| <file>~/.claude/skills/skill-maintenance/SKILL.md</file> | skill | ✓ | ✓ | 3 | `closed-run-is-a-skill-candidate` (run.finished) |
| <file>~/.claude/skills/study/SKILL.md</file> | skill | ✓ | ✓ | 3 | `study` (session.started, cold) |

`doc-maintenance` owns the corpora every `docs=` pointer resolves into, fires weekly at idle into an
agent that may be cold, and declares nothing.

### 4 · The four jobs — 4 rows, gated on tier 1

Walk these only after `job-authoring`. They are the whole unattended surface: given rather than
chosen, run with nobody reading over them, and **not one declares a concept, a step or a chase
clock.**

| procedure | kind | foot | step | refs | hooks that fire into it |
|---|---|---|---|---|---|
| <file>~/.autobot/jobs/work-audit/job.md</file> | job | — | — | 0 | `work-audit` (idle), `claim-mark-landed`, `run-abandoned-reading` |
| <file>~/.autobot/jobs/arc-development/job.md</file> | job | — | — | 0 | `arc-development` (idle) |
| <file>~/.autobot/jobs/proactive-development/job.md</file> | job | — | — | 0 | `proactive-development` (idle) |
| <file>~/.autobot/jobs/jobs-path-check/job.md</file> | job | — | — | 0 | `run-the-path-check` (user.prompt) |

### 5 · Document authoring — 8 rows

One family with one shape: each takes a conversation or a verdict and writes a registered document,
and each ends by instructing a foot. Six of the eight are already the best-equipped rows in the set,
which makes this the tier where the question is whether a foot is CURATED rather than whether it
exists.

| procedure | kind | foot | step | refs | hooks that fire into it |
|---|---|---|---|---|---|
| <file>~/.claude/skills/planning/SKILL.md</file> | skill | ✓ | ✓ | 7 | none |
| <file>~/.claude/skills/rfc-authoring/SKILL.md</file> | skill | ✓ | ✓ | 6 | none |
| <file>~/.claude/skills/arc-authoring/SKILL.md</file> | skill | ✓ | ✓ | 6 | none |
| <file>~/.claude/skills/report-authoring/SKILL.md</file> | skill | ✓ | ✓ | 6 | none |
| <file>~/.claude/skills/gap-authoring/SKILL.md</file> | skill | ✓ | ✓ | 6 | `gap-write-needs-its-procedure` (carried by buapp) |
| <file>~/.claude/skills/claim-authoring/SKILL.md</file> | skill | ✓ | — | 7 | none |
| <file>~/.claude/skills/spec-authoring/SKILL.md</file> | skill | ✓ | — | 6 | none |
| <file>~/.claude/skills/walkthrough-authoring/SKILL.md</file> | skill | ✓ | — | 8 | none |

### 6 · Execution and dispatch — 4 rows

What happens after a document exists: the work gets built, handed out, or answered.

| procedure | kind | foot | step | refs | hooks that fire into it |
|---|---|---|---|---|---|
| <file>~/.claude/skills/rfc-execution/SKILL.md</file> | skill | ✓ | — | 12 | none |
| <file>~/.claude/skills/arc-dispatch/SKILL.md</file> | skill | ✓ | ✓ | 3 | none |
| <file>~/.claude/skills/delegation/SKILL.md</file> | skill | ✓ | ✓ | 3 | none |
| <file>~/.claude/skills/gap-processing/SKILL.md</file> | skill | — | — | 0 | `gap-arrived-needs-processing`, `gap-accepted-needs-its-design` |

`rfc-execution` points at twelve addresses and never asks anybody to walk one — and it is the
longest-running procedure here, spanning hours and at least one compaction, which is where the step
would pay most. `delegation` decides what a SUBAGENT holds, which makes it the only row in this tier
that reaches agents other than its own.

### 7 · Audit and review — 6 rows

A family by method: each reads something somebody else made and reports findings. Five of six declare
nothing, and the one exception is a hook rather than a foot.

| procedure | kind | foot | step | refs | hooks that fire into it |
|---|---|---|---|---|---|
| <file>~/.claude/skills/spec-maintenance/SKILL.md</file> | skill | — | — | 0 | `approved-rfc-lost-its-verdict` (document.changed) |
| <file>~/.claude/skills/spec-auditing/SKILL.md</file> | skill | — | — | 0 | none |
| <file>~/.claude/skills/code-audit/SKILL.md</file> | skill | — | — | 0 | none |
| <file>~/.claude/skills/system-audit/SKILL.md</file> | skill | — | — | 0 | none |
| <file>~/.claude/skills/codebase-refinement/SKILL.md</file> | skill | — | — | 0 | none |
| <file>~/.claude/skills/perf-triage/SKILL.md</file> | skill | — | — | 0 | `perf-hot-triage` (perf.hot) |

### 8 · Project-specific — 4 rows

Last on purpose: these answer to one project's surfaces rather than to the system's shape, so what
tiers 1–3 settle is what they should be repaired with.

| procedure | kind | foot | step | refs | hooks that fire into it |
|---|---|---|---|---|---|
| <file>~/.claude/skills/component-authoring/SKILL.md</file> | skill | — | — | 0 | none |
| <file>~/.claude/skills/component-migration/SKILL.md</file> | skill | — | — | 0 | none |
| <file>~/.claude/skills/web-automation/SKILL.md</file> | skill | — | — | 0 | none — the only `## Loop context` section in the set |
| <file>~/.claude/skills/how-we-work-tour/SKILL.md</file> | skill | — | — | 0 | none |

### 9 · The procedures that are not documents — 6, plus the subscriptions

Ten hooks carry CONTENT rather than a pointer: a memory is handed to the agent at a moment, with no
file to open and no run to hold it. They are procedures by effect and nothing lists them as
procedures. Ten hooks, **six distinct memories** — three of them fire one commit-chip rule from three
different triggers, which is one rule caught at three moments rather than duplication to clean up.

| what fires | at what moment | the memory it injects |
|---|---|---|
| <file>~/.autobot/hooks/commit-chip-must-resolve.md</file> | `assistant.text` matching a commit chip | the commit-chip note |
| <file>~/.autobot/hooks/commit-chip-invented-repo-attribute.md</file> | `assistant.text` matching `repo=` | same note, second trigger |
| <file>~/.autobot/hooks/foreign-repo-commit-owes-project.md</file> | `tool.call` on an autobot commit | same note, third trigger |
| <file>~/.autobot/hooks/commit-message-through-the-shell.md</file> | `tool.call` with a backtick in `-m` | the backtick-in-commit note |
| <file>~/.autobot/hooks/document-id-before-the-leaf.md</file> | `tool.call` writing a document id | the check-the-registry note |
| <file>~/.autobot/hooks/project-code-systemview-does-not-exist.md</file> | `tool.call` with `projectCode: systemview` | the project-code note |
| <file>~/.autobot/hooks/gap-resolved-needs-its-proof.md</file> | `document.changed`, resolved without proof | the gap-proof note |
| <file>~/.autobot/hooks/automation-describing.md</file> | `tool.call` on `Automation.save` | the automation-holds note |
| <file>~/.autobot/hooks/probe-run-abandoned-reaches-a-third-party.md</file> | `run.abandoned` | work-manager's bare-commit note |
| four standing subscriptions | `post-compaction` | four behavioural memories, mine alone |

## The doctrine — two engines

**This is the frame the whole walk is measured against, and it arrived after the table was built.**
His statement, 2026-12-28: the system context tells every agent that we work by the WORKLIST. That
is now half true. *"The truth is we work by the worklist and ontologies. Those are two engines."*

Everything below follows from reading those two as co-equal. The table above measures each procedure
against the worklist engine — does it have a run, a milestone, a chase clock. The second engine has
no equivalent column anywhere, in any procedure, which is why eighteen rows read blank: they are not
failing a standard, there is no standard yet for them to fail.

<decision label="The worklist and the ontology are TWO ENGINES, and the system context names only one" id="d-two-engines" state="decided" chose="ontologies are a co-equal engine; the system context is rewritten to say so" over="ontologies as a feature of the worklist engine / a convention skills adopt individually" by="odion">

**What the system context says today** is that work is held by a run: a worklist with a `source`,
nudged until it closes, ending two ways. True, complete, and silent about the other half — that an
agent also works from a SET OF CONCEPTS it holds, mints and drops, which survives a compaction the
conversation does not.

**Read as one engine, the ontology is a nice-to-have** — a foot some skills happen to carry, a
`docs=` pointer somebody might dial. Read as two, the absences in the table above stop being
untidiness and become a missing half: a procedure with a run and no ontology is an engine firing on
one cylinder, and sixteen of thirty-six are in exactly that state.

**The practical consequence, and it is the reason this is a decision rather than an observation:**
the worklist engine propagated because every skill carries the SAME copy-pasted execution block.
That is the mechanism that made it universal — not persuasion, not a convention, a block of text
every author pastes. The ontology engine has no such block. Until it has one it will stay a thing
that twelve careful skills do and twenty-four do not.

**What this commits to:** the system context is rewritten, and every skill gains a second
copy-pasteable block. It is not a claim that the two engines are equally BUILT — the ontology half
is younger and its instruments are thinner — only that they are equally LOAD-BEARING, and that a
document describing how we work must name both.

</decision>

<decision label="Every skill carries a copy-pasteable ONTOLOGY STEP, the way it carries the worklist block" id="d-the-ontology-step" state="decided" chose="one standard block, pasted into every skill — mint the concepts this work needs, link the ones it leans on" over="per-skill bespoke instructions / a pointer to concept-building alone / leaving it to the foot" by="odion">

**His words:** *"There needs to be a step, just like we have the worklist step, that can just be
copied and pasted into every skill. Build ontology of important concepts. Build and link to them"* —
mint new ones AND link to existing ones.

**Why a pasted block rather than a pointer, which is the live tension with this system's own
pointer-first instinct.** `concept-building` already exists and already owns the walk, and the
standing rule is that a procedure points at it rather than restating it. That rule is right for the
WALK and wrong for the ASK: a pointer tells an agent where the procedure lives, and this block has to
tell it that the procedure applies AT ALL. The worklist block is the proof — it is restated in full in
every skill, deliberately, and that restatement is why no agent has to be told runs exist.

**It differs by area and that is expected, not a problem.** An RFC's ontology step is not a gap's —
one is minting the vocabulary a design will be executed against, the other is naming what one bug
touches. The BLOCK is standard; what each skill asks for on top of it is the skill's own.

**What minting freely costs, and why it is safe:** a coined concept is a definition in transit. It
dies with its document unless maintenance graduates it — his own point, *"coins go away as well,
that's good."* That is precisely what makes "mint your own" cheap enough to instruct: the author is
not making a permanent claim on the shared vocabulary, and timidity about coining has no upside.
Lookup-first still holds as the refusal it already is — reference what exists, never redefine it.

</decision>

## The survey — the first instrument that measures whether context LANDED

**Everything in this system measures DELIVERY.** The ledger counts what was composed into a prompt,
the gauge counts what is standing, `hold.fired` counts a row whose drift crossed Δ, and a memory row
prints which of five doors reached it. Not one of them can tell whether the agent UNDERSTOOD what it
was handed. The survey is the first thing that can.

<decision label="A stale hold ASKS rather than TELLS — the survey, and the weight becomes measured instead of authored" id="d-the-survey" state="superseded" chose="the fire delivers LABELS and asks; the agent answers, is shown the body, self-scores, submits; the submission moves the weight — +1 on a failure, −0.1 on a success" over="re-delivering the body unasked (today's behaviour) / telling the agent to go look it up / a human-graded check" by="odion">

**SUPERSEDED 2026-12-30 by `d-the-fire-is-a-reminder` below** — two days of watching injections land settled it the other way: even labels are a handing, and a handing reads as a task. The survey's measurement half (the weight becoming measured) goes with it; weight stays authored.

**What fires today.** A held row whose weighted drift crosses Δ re-delivers itself — the carrier
hands the body back whether or not anything hooks it. The agent is told, in effect, *this has gone
stale, here it is again.* His objection: *"I don't want to just tell you to go look up content."* A
re-delivery is a free pass; nothing is learned about whether the agent needed it.

**The survey instead.** The fire delivers the concept **labels**, and asks: do you remember what is
important about these? The agent answers from what it is holding, the stored body is then revealed,
and the agent sees where it was wrong. Then it SUBMITS. His framing: *"you just survey yourself… and
then you see where you're wrong, and then you submit the survey."*

**Why answer-then-reveal is the whole design and not a nicety.** An agent shown the body first cannot
help but reproduce it, and the check measures nothing. Answering blind is the only ordering where the
answer is evidence. This is the same discipline as a red proof: the value is in watching the specific
thing fail.

**The weight moves, and this is the structural change.** `weight` is AUTHORED today —
`concepts.cjs:1680` says so in the code, *"NO weight here, on purpose — weight is authored where the…"* —
and the effective value is the heaviest claim any author made, clamped to `[0.1, 10]`, multiplying
drift in `w × drift × 100 ≥ Δ`. The survey makes it MEASURED: **+1 for a failure, −0.1 for a
success.**

**That asymmetry is right and worth naming.** Fast rise, slow decay: one wrong answer pushes a
concept to the front of the queue, and it takes ten correct ones to walk that back. It is the correct
shape because the costs are not symmetric — being reminded of something you already knew costs a few
hundred characters, while acting on a rule you half-remember is the failure the whole held-set
mechanism exists to prevent. It also fits the existing clamp with no mechanism change: 0.1 is already
the floor and 10 the ceiling, so the scheme lands inside the range the code already enforces.

**A SURVEY CONTEXT as a reusable method, not a one-off.** His read: *"this should probably be a
survey context that can be a method that could be used for many things."* Ask-blind, reveal, self-score,
submit, and move a number on the result — nothing in that shape is specific to concepts.

**THE FORK THIS LEAVES OPEN, and it is a real one: who grades.** If the agent scores its own answer
against the revealed body, the weight becomes a number the agent writes about itself — the same fault
as a cost field that measures one repo and reads as authoritative. The honest minimum is that the
ANSWER is recorded beside the score, so a third party can audit whether the self-grading was candid;
the weight then rests on something re-readable rather than on an agent's verdict about itself. Not
settled here.

</decision>

<decision label="A stale hold gets a REMINDER TO LOOK — no bodies, no labels, nothing handed" id="d-the-fire-is-a-reminder" state="decided" chose="staleness and fire deliveries become one short reminder: take a look at your relevant concepts and decide — with the dial syntax, a memory pointer, and the link/coin/drop invitation. The collection at worklist initialization, and the first-acquaintance debt (bodies never yet seen), keep their bodies" over="re-delivering bodies entire (the 12-26 fire design) / delivering labels and asking (d-the-survey, superseded above)" by="odion">

**His words, 2026-12-30:** *"I've seen agents get distracted… objective had nothing to do with what
they were doing, but they were getting hit with that. When you get handed it, it feels like you
gotta do something about it. If you just take a look, then you just decide."* And the boundary:
*"for the first one, of course — when the worklist starts, that first injection. And done. I would
do that with everything else."*

**The design.** Injected CONTENT reads as a task, whatever its size — a body demands re-absorption,
a label demands an answer, and both displace the work the agent was holding. So every
staleness-triggered delivery (the moment re-deliveries for already-met rows, and the whole-Δ fire)
becomes one short REMINDER carrying four things and no content: check your relevant concepts
(`concepts({held:true})`, or the run's own set); how to dial (`concepts({ref})` /
`context("<address>")` — verbatim, edges fan out); watch for memories filed under what you hold;
and the curation invitation — link a memory you made, coin what the work surfaced, drop what has
gone dead. The agent looks, and the agent decides.

**What keeps its bodies, and why it is exactly two things:** the collection block when a run opens
or attaches (you cannot dial what you have never been shown), and the first-acquaintance debt
(his 2026-12-29 ruling — a held row never once delivered is a promise unkept; it drains whole
until met once). Both are FIRST meetings. Everything after a first meeting is the reminder.

**The trade, recorded so it can be walked back:** the gauge's replant now marks "reminded" rather
than "content was in front of the agent" — the bet is that a dial the agent CHOSE absorbs better
than a body that interrupted. If stale-rule violations rise, this is the decision to revisit.
</decision>

## The document is STARTED at the beginning, not written at the end

**His reframe, 2026-12-28, and it is the one that makes the ontology step possible at all:**
*"Instead of saying the report should be written at the end, the report should be started in the
beginning. When writing any document like a report, one of the things they're going to do is [name]
what the relevant concepts are that affect it."*

<decision label="The run's document is opened FIRST, and naming its concepts is one of its opening acts" id="d-the-document-starts-the-run" state="decided" chose="open the document at the run's start; identifying relevant concepts is an opening act, not a closing one" over="write the report at the end as an account / attach whatever document already exists and nothing more" by="odion">

**This is the same mechanism every skill's §4 already describes, arriving from the other direction.**
That section says to attach the work's own documents AT THE FRONT, *"because attaching is what puts
the run on that document's concepts, so a run that attaches its plan on arrival stands on its
vocabulary for its whole life while one that attaches at the end stood on nothing until it
finished."* His sentence completes it: when there IS no document to attach, you OPEN one — and the
report is the thing that collects.

**Measured, in this session, on this very plan's sibling run.** `assignment:context-surfaces-disagree-with-the-state`
ran for a full day and stood on NOTHING the entire time. The harness said so at every moment, and the
honest account written into its own brief was that there was no arc, RFC or gap the work was about —
it began as a question in chat and the documents it produced were commits. A report opened at the
start would have had a foot, the foot would have collected, and the run would have stood on its own
vocabulary from its first step instead of from its last.

**So `assignment` is the load-bearing case, not an edge one.** His words: *"the assignment is an
important skill because it runs on anything."* A run on an RFC already has a document; a run on a gap
already has one. `assignment` is the skill for work that arrives with no document at all, which makes
it the only place where "open one" is the whole of the instruction rather than a fallback.

**EXPIRY IS WHAT MAKES WRITING CHEAP, and the same principle is already doing this job elsewhere.**
Reports retire — opened or not, the clock runs, and past its window a report is removed because an old
account stops telling the truth. He wants MORE reports written, and those two only look contradictory:
a record that retires itself can be written freely, because writing it is not a claim on anybody's
future attention. That is the identical argument he made for coining — *"coins go away as well, that's
good"* — and it means **mint-in-a-report** is a complete pipeline with no new mechanism: mint while
working, the report expires, and maintenance decides per concept whether it graduates toward doctrine
or dies with its document. The `fork` verb already does exactly that.

**A free consequence of opening the document first, which nothing currently gets.** The glance's
`agenda` field — *what the sitting set out to do* — is written at the END today, where it describes
what happened and therefore cannot be wrong. Written at the OPEN it becomes a declaration, and the
distance between it and what actually landed is a measurement nobody has to invent an instrument for.

</decision>

<decision label="The concept procedure does NOT have to be flawless, because context arrives from two independent sources" id="d-two-sources" state="decided" chose="the agent's own search AND the skills' own injection, treated as redundant halves — so a rough agent-side procedure is acceptable" over="one authoritative procedure the agent must execute correctly / author-curated context only" by="odion">

**His point, and it is the thing that makes this buildable rather than perfect:** *"I don't think
that it needs to be flawless either… but it's not only them building concepts, it's also us injecting
context from the skills around them."* An RFC needs `how-we-work` code and the chapters about the
particular thing being built; the agent may also search existing context against it.

**What the redundancy actually buys, stated so the design can lean on it.** The agent's own search
covers what it knows to ask about. The skill's foot covers what it does NOT — the rule nobody
searches for because they do not know they are breaking it. Neither half is sufficient and the
failure modes do not overlap, which is precisely why a sloppy agent-side procedure is tolerable: the
holes it leaves are the ones the other half is shaped to fill.

**THE GAP THIS LEAVES, and it is not the one the lookup-first rule covers.** Lookup-first is a refusal
aimed at the STORE — it stops a second definition of a thing that already exists somewhere. The
duplication risk here is against what the agent is ALREADY HOLDING: a skill's foot collects a concept
at the run's open, and nothing tells the agent that before it mints its own name for the same idea in
the document's foot. The two sources do not currently talk to each other.

</decision>

## What the table already says before we walk it

**Half the set declares nothing.** Eighteen of thirty-six procedures carry no foot and no step.

**The four jobs are the whole of the unattended surface, and all four are bare.** A job is GIVEN,
runs with no human reading over it, and is the one place a wrong assumption cannot be caught in
conversation — and not one of them names a single concept.

**A hook pointing at a procedure is the strongest argument for that procedure having a foot**, and
the correlation currently runs backwards: `gap-processing`, `doc-maintenance`, `perf-triage` and
`spec-maintenance` are all hook-fired and all bare, while six of the twelve best-equipped skills
have no hook at all. The procedures that arrive uninvited are the ones holding nothing.

**One pointer does not resolve.** The hook `human-away-while-work-runs`, armed on me, fires on idle
when he has been gone 45 minutes and work is running — and points at `skill:take-the-watch`, which
is not in `~/.claude/skills`. Either the skill was never written or it lives somewhere this check
cannot see. Until that resolves, a hook is armed on a moment that genuinely happens and hands the
agent an address that answers nothing.

## What is still open

**WHAT DECIDES THAT A CONCEPT IS IMPORTANT — he named this as the open question and it is the
hinge of the whole doctrine.** *"The question is, what are those procedures of deciding what is
important context?"*

**A candidate worth arguing with, because it inverts the question rather than answering it:
importance is not decided at write time, it is MEASURED by the survey.** Every attempt to decide it
up front is a prediction — the author guessing which concepts a future agent will need — and this
system has a measured record of authors guessing badly at exactly that: `rfc-execution` points at
twelve addresses with no evidence any of them was load-bearing, and the foot-reviewed-at-close rule
exists because a foot written at open is *"the author's guess wearing the work's name."*

If the survey moves the weight, the system learns which concepts were actually load-bearing from
whether agents could answer about them. The author's job then shrinks to something cheap and
checkable — **name what this work actually leaned on** — instead of something expensive and
unverifiable: predict what matters. Minting stays generous because coins expire; linking stays
generous because the weight sorts it out afterwards.

**What that does not answer, and why it is still open:** the survey only measures concepts an agent
already HOLDS. Nothing in it reaches a concept that should have been linked and was not, which is the
more expensive failure — the rule you do not know you are breaking. So the survey is a good
instrument for pruning and a blind one for coverage, and the deciding procedure may still owe a
second half aimed at absence.

**WHETHER A MEMORY IS INJECTED OR LEFT FINDABLE — and the candidate is that CONFIDENCE decides it, not importance.** His framing, 2026-12-28: *"we got to work out whether we should inject it… sometimes they're confident."* Open rather than landed, because he named it as unworked and moved on.

The candidate, stated so it can be argued with: **a memory you would go looking for is fine left findable; a memory that contradicts something you are CERTAIN of has to arrive uninvited** — because certainty is the exact state that suppresses the search. Importance is the wrong axis for this question, and the previous entry is why: importance can be measured after the fact by the survey, while confidence is a property of the moment the memory is needed, and nothing measures it afterwards at all.

The evidence is mine and it is dated. On 2026-12-29 I edited a correct pointer out of a document while confident it was stale, and then filed the lesson from it as a findable-only memory — which is useless at the one moment it would matter, because the next agent in that state will not ask. **What this does not answer:** nothing in the system reads confidence, so the trigger would have to be a proxy (a contradiction detected between a held concept and a write, an edit to a pointer, a declaration the walk refutes), and which proxy is a design question this plan has not opened.

**WHO GRADES THE SURVEY.** Carried in `d-the-survey` rather than repeated: a self-scored answer makes
the weight a number the agent writes about itself. Recording the answer beside the score is the
honest minimum; whether that is enough is not settled.

**WEIGHT IS MAX-ACROSS-AUTHORS TODAY, and a measured weight breaks that rule.** `concepts.cjs:1749`
takes the heaviest claim any author made, which is coherent while weight is a CLAIM. A survey score is
an observation, not a claim, and observations do not combine by taking the loudest. Unresolved whether
a measured weight is per-agent, per-concept-globally, or a second number beside the authored one.

**The vocabulary the search surface uses.** `context()` returns `LAYER: NOTES` for a bucket that
holds both memories and legacy file notes. His position, 2026-12-28: notes are obsolete, the three
kinds are chunks, concepts and memories, and the legacy notes should be DELETED rather than
harvested — *"not even fucking try to harvest them"* — because memories accumulate fast enough to
replace them. Not yet landed as a decision because the conversation was explicitly exploratory.

**Why the concept layer does not reach his feed.** He sees documentation and memories; the
concept layer arrives in the tool result and not on his screen. The clip fixed on 2026-12-28 cut
from the END, and concepts are FIRST, so this is a different fault and nothing has measured it yet.

**Label-first search.** His recollection of the design: search the concept LABELS, show the body on
a high match, and on a low one show the labels alone and let the agent pick — with which label the
agent picked being TRACKED, so we can tell whether labels-first is actually better. What runs today
returns full bodies at 0.54–0.60 and never offers a label list. Unknown whether the path is unbuilt
or built with a threshold nothing falls below; those are different problems. The tracking does not
exist anywhere.

**Whether `concept-building` should be a step or a wrapper.** Twelve skills invoke it as their first
item. If the answer for the bare eighteen is "add the step", that is eighteen more invocations of
one procedure, and at some point the step belongs to the RUN rather than to each skill that
remembers to ask for it.

**Where a job's context comes from at all.** A job is given with `requires:` inputs and runs
unattended. A foot would collect on load — but a job is loaded by a hook at a moment nobody chose,
which is exactly when the collected set is least likely to match. Unresolved whether jobs want feet,
or something else.

<ontology label="Procedures on the context layer" scope="project:systemview-test" at="1798465800000">

<uses ref="concept:system:report" relationship="this document is a planning-kind report, held open as the guide its execute-directly outcome requires rather than retiring at a conclusion"/>
<uses ref="concept:system:stanza" relationship="the foot is the unit this whole plan is about — the table's `foot` column counts exactly this, and eighteen procedures reading absent is the finding the table exists to surface"/>
<uses ref="concept:system:run" relationship="what a procedure's run CARRIES is the subject: the build-the-context step lives on the run's list, and the collection rides the run rather than the file"/>
<uses ref="concept:agent:systemview-test:held-set" relationship="what a foot collects, and therefore what the table's context columns are actually measuring"/>
<uses ref="concept:agent:systemview-test:cliff-table" relationship="why a bare procedure is a defect rather than untidiness — context a procedure only LOADS is deleted at a compaction and a paraphrase remains, while what it HOLDS is recomposed from run state"/>
<uses ref="corpus:how-we-work:work-in-flight.md#A run is a MODE — its skill declares what it carries" relationship="THE passage this plan is measured against — it enumerates the five declarations a skill owes its run, and the table is that enumeration turned into columns. The first address written here was a POINTER FAULT, which is the fault this plan is about, found in its own foot"/>
<uses ref="concept:system:context-layer" relationship="the unit the table's context columns are sorted BY — this plan is about which layer each procedure's context arrives through and whether that layer re-reads itself, which is what makes an absent foot a defect rather than untidiness and a system-context sentence unamendable mid-session. Coined during this walk, at system scope, and uncredited here until the foot was read against what the work actually leaned on"/>

</ontology>
