# Work in flight — runs, the chase, and what blocked and abandoned really mean

Work here is held by RUNS. A worklist written with a source opens one, the system chases it until
it closes, and that chase is the only mechanism keeping a task alive past the sentence that started
it — a task with no run is a sentence that scrolled past. This chapter is what a run's endings
mean, what each state owes, and how a manager reads them.

## A run carries its WHY, not only its steps

A list of steps answers *what*; it never answers *why*, and the why is exactly what a compaction
takes. `worklist get` is the one call built to survive one — it returns the steps, the status and
the whiteboard, and from 2026-12-14 the run's **`brief`** beside them.

A manager has always written one when it ASSIGNS work, for a reason that is worth saying plainly
because it generalises: **the agent that owes the work cannot infer the reason from a list of
steps.** After a compaction you are that agent, reading a list whose reasoning a summary
paraphrased away — so an agent writes its own brief through `set`, for the same reason, one layer in.

**Write it when the work will outlive the conversation that started it** — an assignment, a job, a
lane, a long build. Not a short mechanical list that finishes in one turn; a brief on three steps
nobody will re-read is ceremony, and the loaded layer is paid in attention.

**It is not a status.** A status is the row's dated, clearable headline — what is happening now. A
brief is what the work was FOR, written once and preserved by every later list write, so the
repeated `set` calls a procedure makes as it advances cannot wipe it. And it is not the whiteboard:
that is the session's surface and gets replaced wholesale, while a brief is attached to the run and
travels with it.

## A run ends exactly two ways

**Every item done — or declared abandoned with its account attached.** There is no third. A status
of "blocked" does not end a run, and neither does stopping quietly.

**The CHASE has a top; the RUN does not.** Since 2026-12-28 the nudging stops after `giveUpAfter`
unanswered nudges — the last one says it is the last — and the row then reads *chased ×N · chase
stopped*. That is not a third ending: the run stays open, stays unfinished, and still owes one of
the two above. It stops being woken, and starts wearing the fact that nobody answered. Movement on
the list — a real change, not a rewrite — resets the count and the chase returns.

The abandoned path is two things together, never either alone: the word — a status **starting**
with "abandoned", a declaration rather than a mention — and a **report** attached. Only a report
counts as the account: a branch or a document says work HAPPENED, while what a dropped procedure
owes is the statement of what it was, why it stopped, and what it was waiting on — only prose
carries that.

**And movement spends the excuse.** Any further write to an abandoned run clears the declaration,
so one old excuse cannot cover every future stall. A run that keeps being re-abandoned is a run
whose hook keeps re-giving it — the honest fixes are to stand the hook down or do the job, never
to re-apply the word.

## One run is CURRENT at a time — "open" is a different word, and a new source closes NOTHING

The two endings above are the ones you choose, **and they are the only two: a sourced `set` under
a new source does not close anything.** What it moves is the session's single CURRENT slot — the
one run a write lands on. The run it moved off stays exactly where it was: open on disk at
whatever step it had reached, chased by the nudge, standing on its holds, and resumable by the
SAME id the moment a `set` names its source again. Measured 2026-12-31 mid-walk: a `set` under a
second source displaced a `skill:context-retrieval` run at 1/6, and a `set` under the original
source brought back the SAME run id, `rmybu7una1v` as `rmybu7una1v` — because it was never closed.

**The reply used to say otherwise** — *"a different run closed to make way"* — and that sentence
was the defect, measured the same day: the agent it told believed the closure, while
`concepts({hold})` truthfully answered *"You have 3 sourced runs open"*, and concluded one surface
was lying. One was. The reply now says the slot moved, that the displaced run stands open and
chased, and how to resume it (autobot `dd36914`).

So the two words name different populations, and every surface answers exactly one of them:
**open** is every run whose items are not all-done — `hold`'s three, what `worklist get` renders,
what the chaser nudges — while **current** is the single run this session's next sourced write
and most verbs land on. Three open and one current is the ordinary state of a session
mid-procedure, not a contradiction and not churn.

Two consequences worth holding:

- **Resuming is a re-`set` under the same source, and `set` REPLACES the items** — so read the
  run's list back (`get`) before you resend, or the resume overwrites where the run had stopped.
- **The list you leave behind is the list the next reader finds** — a slot move is invisible to
  you and visible to everyone reading the row, so square a run before taking up the next one.

### `attach` does not refuse on a closed run — it files by recency, silently

**`attach` DOES NOT REFUSE ON A CLOSED RUN.** The write that marks the last item done closes
the run; an `attach` after that silently files against your most-recently-touched OTHER open run.
Measured 2026-12-31: a worklist written to 11/11 closed its run, the very next `attach` landed on
an unrelated procedure, and the reply named the run it had chosen — which is the only reason it was
caught. A refusal would have stopped it. Nothing did.

So the ordering is not style: **attach the account BEFORE the write that finishes the list.** And
read what `attach` answers rather than assuming it went where you meant, because the verb tells you
which run it chose every time — and because it targets by RECENCY, work a second run needs is
finished *while it is current*, its attach above all, before you take your own back up.

**The shape worth naming on its own:** neither the slot move nor the recency-routed attach is an
error path — both are the system doing what it was built to do — and both produce a wrong READ
rather than a failed call. That is why they survive: an agent checking for failures finds none,
and the damage is only visible to somebody later reading a run that carries an account it never
earned, or believing a mid-procedure list closed when it is standing in the chaser's queue.

## A closed run is a MEASURED SAMPLE of what run-worthy work looks like

**When a run closes, what it cost is recorded with it** — the files it changed, the commits it
made, the turns it took, the time it ran. Both endings are sampled, the all-done close and the
declared abandonment, and the abandoned one matters most: it is where work that was never worth a
run shows its true size. The stamps go down at the two moments nothing else can recover — a BASE at
the run's birth (the repo, its HEAD, the session's turn spend) because by the close there is nothing
left to subtract from, and the COST once, on the write that ends it.

**This population is free and unimpeachable.** Nobody was asked anything, so there was nothing to
shade — which is the whole reason a number derived off it beats a number somebody set.

Three things it is easy to get wrong, each paid for once:

- **Files are the UNION of committed and still-in-the-tree.** Committed-only reads zero for a run
  that changed ten files and has not committed — the shape of most runs at the moment they are
  abandoned, which is exactly the sample being thrown away.
- **Absence is a state, per field.** A directory that is not a git repo has no measurable file
  cost, and writing `0` there puts a fabricated sample into the population. *Never measured* and
  *measured as zero* are different facts, and `Number(null)` is **finite zero** — so the guard has
  to be a type check, not arithmetic.
- **Nothing backfills.** Every run closed before the stamps existed reads `cost: null`. That is the
  honest answer, and it is why a population starts accumulating from the day it is built rather
  than claiming a history nobody measured.

## A line derived off that population is never STORED, and it is per agent

It carries what amounts to a reputation, and one system-wide number cannot do that because the premise is that
agents differ. A read of it returns the number **with the population it came off and the percentile
taken**: a derived number nobody can ask for is indistinguishable from a stored one, so the read is
what makes the rule observable instead of asserted. It is a low percentile of the tail and not the
minimum — the low tail is contaminated by a careful agent opening a run for a one-file change,
which is evidence about the agent rather than about the file, so a raw minimum collapses to one and
takes the line with it. **An agent with no measured closed runs has no line at all**, and a caller
reading that asks nothing.

## When something is ASKED off that line, the answer is the product

An agent asked about its own skipped run
is the weakest available witness — *that was just an errand* costs it nothing — so its claim is
recorded as a claim and the **follow-through** is what scores: answered and then a run opened is a
catch nobody had to adjudicate; answered with nothing following is a clean no, and evidence the line
sits too low. A silence is its own row — not a clean no, because nothing was claimed, and not
missing, because the asking happened. And a silence followed by a run is still a catch, or saying
nothing would pay better than answering.

## A run is a MODE — its skill declares what it carries

A run sourced `skill:` or `job:` is more than a checklist: the harness reads the skill's own
document at the run's birth and the run CARRIES what it declared, for its whole life and no
longer. The surface, whole — a skill author answers all of it, even when the answer is nothing
(`skill-authoring` walks it unprompted):

- **milestones** — the skill's fixed posts; the agent's own items carry their ids, and the write
  door refuses a run missing one, naming it. `run.step` carries the id when the item goes
  active, so a hook can meet a MOMENT inside the procedure (`when: {step: "<id>"}`) however the
  agent worded its list.
- **armed hooks and subscriptions** — hooks live only while the run is open (armed at open, dead
  at close, nobody's carry list touched); subscriptions deliver their pointers at session-start
  and post-compaction for the run's life, then retire themselves.
- **loop context** — a standing feed (`loopContext: domain`) and/or the procedure's own standing
  text (a `## Loop context` section), every turn the run is open.
- **the concepts it HOLDS** — collected from the skill's own foot (its `<ontology>` stanza) and from
  the stanza of any document the run opens, so a run stands on its material without the agent
  selecting it. They are DELIVERED at moments — the compaction boundary, decision points — and
  searchable between them; the cap is on what each moment delivers, not on how much is held, and the
  agent's judgment arrives as a DROP rather than a pick. The set clears itself when the run closes.
- **its own chase clock** — `nudgeIdleMin` / `nudgeCooldownMin` / `nudgeCtxCeilingPct` override
  the chaser's defaults for this skill's runs, and `nudgeOff: true` is the declared never-chase:
  the run still shows and still closes the ordinary ways; it is simply never nudged.

The declarations live in the document, nowhere else — edited in the Worklist tab or by any agent,
read at the next run's birth, never mutating a live one.

## Nothing waits on him

A run held open "waiting on him" is, almost always, a decision its owner could have made and
recorded — a `<decision>` in the document, a claim, a note that can be walked back later. That is
the system's posture: make the call, record it, keep building. Wrong calls are found and fixed
through the record; frozen work is found by the chase and costs more.

Where something is GENUINELY his — an account only he can open, a verdict only he can give — that
is the abandoned path, with the account naming what it waits on and from whom. The run reopens by
writing the list again under the same source when the wait ends. "Waiting on him" as a standing
status is the one shape this chapter forbids.

## A blocked declaration is a claim

An agent declaring work blocked is an interested party making an evidence-free claim. A met mark
says *this is done*; a blocked declaration says *this cannot proceed* — and both are read, never
believed.

A blocked CLAIM has its own written rule in the claims chapter: the note under it names the
blocker, says whose it is, and says what event closes it. A blocked declaration with no named
blocker is not blocked — it is stalled, wearing a better word.

## Verify what you landed, before you call it done

**Run the tests the slice touches, and run the thing itself. A slice is not landed until it passes.**
Run by the agent that landed it — not on a schedule and not by somebody else, because nobody else
knows what the slice touched.

**Scoped to what you touched, and that is the whole instruction.** The suites for the namespaces your
change reached, the proofs for the document whose claims moved. Reaching for *all* of them to
establish a starting state is the over-thoroughness this page's readers are meant to catch — though a
project where running everything is genuinely cheap, or where a change genuinely reaches everything,
is a project that should run everything. It is a judgement about the change, not a standing rule.

**And HOW a project packages that is the project's own business.** One composite script, four
separate ones, or nothing but the commands themselves — all fine, and nothing here asks a project to
grow a gate it does not want. SystemView happens to have one (`yarn verify`); buAPI deliberately has
none and runs by namespace instead. Neither is the correct answer to a question this chapter is
asking, because it is not asking one.

## The ratchet — how a lint rule lands without a cleanup first

**A per-rule baseline: a rule already failing keeps its allowance, a rule that gets worse fails, and
a rule nobody has seen before fails loudest.** So a new rule lands at its current count and the
number can only travel down.

Nothing has to be cleaned up first, which is what usually kills adding a rule at all — and it is why
a convention worth enforcing becomes one lint entry rather than a sweep of corrections. The sections
below lean on this shape twice: it is what makes graduating a comment into a rule affordable, and
what makes a mechanisable finding one entry instead of a thousand.

## The reading — what a work-in-flight pass does, in order

1. **Collect what is in flight.** The open runs in scope, each with its age, its nudge count, and
   its declared state. Order by neglect: abandoned-without-account first, then the oldest and
   most-chased.
2. **Read each declaration as a claim.** For an abandoned run: is the account attached, and is it
   a report? The word with no account is the pass's most common finding, and the cheapest.
3. **For a blocked declaration, dispatch subagents — blind.** Two reasons, both real: SCALE (a
   blocked arc's evidence is more than one context holds) and CONTEXT ECONOMY (the reader can go
   deep without spending the judging context). The brief is the objective, the claim, and the
   project's door inventory, and the question is **"can this proceed?"** — never *"verify that
   this is blocked"*, which confirms the blockage by construction. The subagent reports what it
   found; whether that supports the declaration is decided by the reader. Reading is delegated;
   **the judgment never is.**
4. **For a "waiting on him", apply the posture above.** What call could the owner have made and
   recorded? If one exists, the wait is the finding.
5. **Produce one statement per run read** — what the declaration is worth, in terms of what the
   evidence buys. Findings become corrections to the run's owner, which open a run in their place
   and are chased like any other.

## Bounds

- **The reading closes nothing.** Another agent's run is theirs to finish or declare; the pass
  produces statements and corrections, never state changes on the subject.
- **Not a sweep.** The pass reads the runs its scope put in front of it — a work session's
  subjects, a chase's findings — never every run on the machine because they were listable.
