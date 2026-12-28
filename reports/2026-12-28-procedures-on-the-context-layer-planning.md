<report id="Procedures on the context layer — teaching every skill, job and hook to use concepts and context control" as="planning" retain="30d"/>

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

<decisions/>

## The outcome — declared, not asked

**Plan and execute directly.** Not an arc, not a single RFC. His own framing settles it: *"not like
playing the whole thing out… let's talk about this one. Let's update it. Let's talk about that one."*
The unit of work is one procedure, and a procedure's repair is an edit to its own file — too small
for an RFC each and too many to be one. So this plan IS the guide: the table below is the surface,
the tasks block is the tracker, and the document stays open until the table is walked.

Any single row that turns out to need a mechanism change rather than a file edit graduates to its
own RFC at that moment, and this document points at it.

**`retain="30d"`, against the doctrine's 7d for a planning report, and the reason is recorded here
rather than left to be found.** The seven-day window is written for *a design conversation, before
there is a plan* — a document whose job ends when the argument does. This one's job starts there:
it is the GUIDE for a walk of thirty-six rows taken at his pace, which is closer to the `spec` row's
30d. The retention clock was revived on 2026-12-28 and now genuinely expires things, so a 7d window
would have retired the guide mid-walk. Reversible: change the attribute if the walk finishes early.

<tasks label="The work">
<group label="Walked rows">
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

### 2 · The two procedures that put context in front of an agent — 2 rows

These are what tier 1's step *invokes* and what every session *meets*. Repairing them before the
families means every later row's step actually does something.

| procedure | kind | foot | step | refs | hooks that fire into it |
|---|---|---|---|---|---|
| <file>~/.claude/skills/concept-building/SKILL.md</file> | skill | ✓ | ✓ | 0 refs, 3 declared | none |
| <file>~/.claude/skills/context-retrieval/SKILL.md</file> | skill | — | ✓ | 0 | `context-retrieval` (compaction.after), `context-retrieval-cold` (session.started, cold) |

`concept-building` is invoked by the `build-the-context` step in **twelve** other skills — so it is
twelve rows wide before anybody edits it. `context-retrieval` is the most-fired skill in the set and
declares no reading list of its own.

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

### 6 · Execution and dispatch — 5 rows

What happens after a document exists: the work gets built, handed out, or answered.

| procedure | kind | foot | step | refs | hooks that fire into it |
|---|---|---|---|---|---|
| <file>~/.claude/skills/rfc-execution/SKILL.md</file> | skill | ✓ | — | 12 | none |
| <file>~/.claude/skills/arc-dispatch/SKILL.md</file> | skill | ✓ | ✓ | 3 | none |
| <file>~/.claude/skills/assignment/SKILL.md</file> | skill | ✓ | ✓ | 3 | none |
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

</ontology>
