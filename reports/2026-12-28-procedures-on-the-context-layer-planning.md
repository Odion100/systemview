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
- checked: every count read off the files and off `hooksList`/`jobsList`/`subscriptions`, not recalled; one pointer (`skill:take-the-watch`) does not resolve and is named rather than quietly dropped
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

## The table

Ordered worst-first, because that is the order worth walking. `foot` and `step` are present/absent;
`refs` is how many addresses the foot points at.

### Group 1 — nothing at all (14 skills, 4 jobs)

These run with no declared context. An agent invoking one holds exactly what it was already
holding, and the procedure never says what it needs.

| procedure | kind | foot | step | refs | hooks that fire into it |
|---|---|---|---|---|---|
| `agent-authoring` | skill | — | — | 0 | none |
| `code-audit` | skill | — | — | 0 | none |
| `codebase-refinement` | skill | — | — | 0 | none |
| `component-authoring` | skill | — | — | 0 | none |
| `component-migration` | skill | — | — | 0 | none |
| `doc-maintenance` | skill | — | — | 0 | `doc-maintenance-cadence` (idle, weekly) |
| `gap-processing` | skill | — | — | 0 | `gap-arrived-needs-processing`, `gap-accepted-needs-its-design` |
| `how-we-work-tour` | skill | — | — | 0 | none |
| `job-authoring` | skill | — | — | 0 | none |
| `perf-triage` | skill | — | — | 0 | `perf-hot-triage` (perf.hot) |
| `spec-auditing` | skill | — | — | 0 | none |
| `spec-maintenance` | skill | — | — | 0 | `approved-rfc-lost-its-verdict` |
| `system-audit` | skill | — | — | 0 | none |
| `web-automation` | skill | — | — | 0 | none — carries a `## Loop context` section instead |
| `work-audit` | job | — | — | 0 | `work-audit`, `claim-mark-landed`, `run-abandoned-reading` |
| `arc-development` | job | — | — | 0 | `arc-development` (idle) |
| `proactive-development` | job | — | — | 0 | `proactive-development` (idle) |
| `jobs-path-check` | job | — | — | 0 | `run-the-path-check` (user.prompt) |

**The sharpest rows here are the ones with hooks.** `gap-processing` is put in front of an agent
automatically the moment a gap arrives in its repo — and arrives declaring nothing, so the agent
meets somebody else's bug report holding whatever it was doing. `doc-maintenance` fires weekly at
idle into an agent that may be cold. All four jobs run UNATTENDED, which is the case where holding
nothing costs most, because there is no human in the loop to notice a wrong assumption.

### Group 2 — a foot, no step (5)

These collect concepts and never require the agent to read them. The collection happens; whether
anybody looks is luck.

| procedure | kind | foot | step | refs | hooks that fire into it |
|---|---|---|---|---|---|
| `rfc-execution` | skill | ✓ | — | 12 | none |
| `walkthrough-authoring` | skill | ✓ | — | 8 | none |
| `claim-authoring` | skill | ✓ | — | 7 | none |
| `spec-authoring` | skill | ✓ | — | 6 | none |
| `context-maintenance` | skill | ✓ | — | 4 | `context-maintenance` (usage, 2pts from the line) |

`rfc-execution` points at twelve addresses and never asks the agent to walk one. It is also the
longest-running procedure in the set — an RFC execution spans hours and a compaction — which makes
it the row where the step would pay the most.

### Group 3 — a foot and the step (12)

| procedure | kind | foot | step | refs | hooks that fire into it |
|---|---|---|---|---|---|
| `planning` | skill | ✓ | ✓ | 7 | none |
| `arc-authoring` | skill | ✓ | ✓ | 6 | none |
| `gap-authoring` | skill | ✓ | ✓ | 6 | `gap-write-needs-its-procedure` (buapp carries it) |
| `report-authoring` | skill | ✓ | ✓ | 6 | none |
| `rfc-authoring` | skill | ✓ | ✓ | 6 | none |
| `skill-authoring` | skill | ✓ | ✓ | 5 | none |
| `arc-dispatch` | skill | ✓ | ✓ | 3 | none |
| `assignment` | skill | ✓ | ✓ | 3 | none |
| `delegation` | skill | ✓ | ✓ | 3 | none |
| `skill-maintenance` | skill | ✓ | ✓ | 3 | `closed-run-is-a-skill-candidate` (run.finished) |
| `study` | skill | ✓ | ✓ | 3 | `study` (session.started, cold) |
| `concept-building` | skill | ✓ | ✓ | 0 refs, 3 declared | none |

### Group 4 — the step, no foot (1)

| procedure | kind | foot | step | refs | hooks that fire into it |
|---|---|---|---|---|---|
| `context-retrieval` | skill | — | ✓ | 0 | `context-retrieval` (compaction.after), `context-retrieval-cold` (session.started) |

**This is the one that should be hardest to explain.** The skill that teaches retrieval requires the
build-the-context step and declares no reading list of its own, and it is the most-fired skill in the
set — two hooks, one on every cold start and one on every compaction. Every agent in the system meets
this file more than any other procedure, and it points at nothing.

### Group 5 — the procedures that are not documents

Ten hooks carry CONTENT rather than a pointer: the agent is handed a memory at a moment, with no
file to open and no run to hold it. These are real procedures by effect — they change what an agent
does — and nothing in the system lists them as procedures.

| what fires | at what moment | the memory it injects |
|---|---|---|
| `commit-chip-must-resolve` | `assistant.text` matching a commit chip | the commit-chip note |
| `commit-chip-invented-repo-attribute` | `assistant.text` matching `repo=` | the same note, different trigger |
| `foreign-repo-commit-owes-project` | `tool.call` on an autobot commit | the same note, a third trigger |
| `commit-message-through-the-shell` | `tool.call` with a backtick in `-m` | the backtick-in-commit note |
| `document-id-before-the-leaf` | `tool.call` writing a document id | the check-the-registry note |
| `project-code-systemview-does-not-exist` | `tool.call` with `projectCode: systemview` | the project-code note |
| `gap-resolved-needs-its-proof` | `document.changed`, resolved without proof | the gap-proof note |
| `automation-describing` | `tool.call` on `Automation.save` | the automation-holds note |
| `probe-run-abandoned-reaches-a-third-party` | `run.abandoned` | work-manager's bare-commit note |
| four standing subscriptions | `post-compaction` | four behavioural memories, mine alone |

**Three hooks inject the same note from three different triggers.** That is not duplication to clean
up — it is one rule that needs catching at three distinct moments, which is the pattern working.
What it does mean is that the ten rows above are **six actual procedures**, and nothing says so.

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
