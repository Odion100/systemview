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
