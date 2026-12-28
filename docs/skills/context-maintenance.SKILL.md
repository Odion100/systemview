---
name: context-maintenance
description: Curate what this session leaves behind — square the worklist, write down what a future session would otherwise rediscover, and remove notes that have become outdated or wrong. Use before a compaction, at the end of a long build, when handing work over, or whenever the conversation is about to lose its shape.
nudgeCtxCeilingPct: 100
---

# Context maintenance

Everything you are holding is about to become unavailable to whoever comes next — possibly to you,
twenty seconds from now, on the other side of a compaction. This is the pass that decides what
survives.

---

## Executing this skill

**The worklist is how this skill starts, advances and finishes.** Not a log written afterwards: the
system reads the list to know whether the procedure was followed, and this skill is complete when
every item on it is done — nothing else marks it complete.

1. **Before step 1**, put your plan for this run on the worklist with `source: "skill:context-maintenance"` —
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

## 1 · Square the worklist — BOTH of them

**Read it back before you write it.** `worklist get` answers with two different things and this
step owes each of them something different.

**THE DEFAULT LIST FIRST — the sourceless one, your own.** It is the top-level list: it tracks where
you are across the whole session, and the sourced runs are the individual procedures that hang off
it. **Nothing finishes it.** So "6 of 6 done" is not a squared list, it is an out-of-date one — and
that is the state this pass exists to catch, because it is invisible to everything else. A run
nudge cannot see it: the runs are all legitimately closed. Measured 2026-11-10: a plan stood at 6/6
about work finished hours earlier while three unrelated pieces landed on top of it, and nothing
anywhere said so.

So the question is not *are its items done*, it is **does this still describe what I am doing** — and
if the answer is no, rewrite it to what you are actually on, however complete the old one reads.
Doing that here is also what keeps the harness quiet: it says the same thing on its own clock when
the list goes still while you are working, so a pass that squares it has nothing left to be told.

**THEN EACH OPEN RUN**, which is the procedure half:

- Mark done what is *actually* done. Not "mostly", not "just needs a test".
- Exactly one item `active`: the one you are standing on right now.
- Split anything you now understand better than when you wrote it. "Build hooks" becomes the five
  steps you have since discovered it is.
- Add what you found along the way and would otherwise lose — the thing you noticed, flagged, and
  did not do.

Send the whole list in both cases — omitted items are dropped.

The list you go in with is the list you come out with.

---

## 2 · Two passes over the store — they catch different things

Do not audit everything. Two narrow passes, in this order.

### 2a · What has gone quiet — `list`

`mcp__context__list` with `order: "stale"`. No question required, which is the point: a search can
only return notes that match something you already thought to ask, so it will never hand you the
note you forgot you wrote. This will.

**Pass no `scope`.** It then spans everything you can see — `system`, the project's, and your own
slot — sorted together, which is what you want. Do not narrow it to your own scope out of
politeness: a wrong note in `system` is read by every agent, which makes it the most expensive one
to leave standing and the one you are least inclined to touch.

Each line carries age, read count, and when it was last read. Work down from the top.

**The tell to look for is the status note** — *"pending: relaunch to arm X"*, *"uncommitted in both
repos"*, *"blocked on Y"*. True the hour it was written, dead within a day, and invisible to search
forever after because nobody ever asks a question it answers. These are what quietly rot a store,
and stale ordering is how you find them.

**Old and unread is a shortlist, never a verdict.** A note can sit unread for months and still be
exactly right. Read it before you touch it.

If a line says *"none since tracking began, earlier unknown"*, its read history predates the usage
log. That is missing evidence, not evidence of neglect — judge it on its content alone.

### 2b · What you just changed — `context`

List finds the forgotten; search finds the freshly-wrong. **Write down the areas you actually
worked in this session** — three to six, specific: *the injection path*, *the SCSS build*, *how
compaction is triggered*. Then `context("<the area>")` on each.

The notes most likely to be wrong today are the ones about what you just changed, and search is the
right instrument for that because you know exactly what to ask.

### Then, of everything both passes surfaced, ask one question of each note: is this still true?

**COUNT BEFORE AND AFTER.** `forget` takes the FULL slug and answers "Forgot &lt;id&gt;" for a short
one while deleting nothing — measured 2026-11-01, fifteen calls, all reporting success, the store
unchanged. Every surface prints the short id in brackets, which is what invites the wrong call. A
prune that cannot show the count moving has not demonstrated anything.

| What you find | What you do |
|---|---|
| Still true, still useful | nothing — leave it alone |
| True but now imprecise, or missing what you just learned | `remember(id=…)` — edit it **in place** |
| Describes a world that no longer exists | `forget(id)` |
| Two notes that disagree about one fact | reconcile into one, `forget` the loser |
| A note whose question a **doc chunk** now answers | `forget(id)` — the documentation absorbed it; the search shows both halves labelled, so the duplicate is on screen |
| A note whose question the **working code** answers — the file it describes documents itself | `forget(id)` — open the file and check before you do. Code that explains itself is the better copy, and it cannot go stale against itself |
| Right fact, wrong scope (a general lesson filed under one agent) | re-file it: write at the right scope, forget the old |
| **Several notes circling one subject**, or one note read constantly | **nominate**: write one note titled `doc-candidate: <subject>` naming the circling ids, the demand (read counts, empty searches), **and the corpus it belongs in** — `docsList` shows what exists. No corpus fits? Say so in those words: *no home yet* is a finding, and leaving the target to be inferred from the note's scope is a guess that breaks the moment a project has more than one corpus. The fold itself is doc-maintenance's pass, never this one — maintenance is not the moment to start authoring |

**Nothing came back from either pass?** Then this area is unrecorded — take it to step 3.

---

## 3 · Write what would otherwise be rediscovered

For each thing you learned, one question: **would a future session waste time finding this again?**

Worth a note:

- A gotcha with teeth — something that looks fine and is not.
- What a command, file, or API *actually* does, when that differs from how it reads.
- A correction of fact, especially one you were wrong about earlier today.
- A convention that is now settled.
- **A convention you had to search the codebase for.** The search is the signal: it proved the
  fact was needed *and* that the store failed to answer it — both conditions, already met. Ask
  what you grepped for this session; each hit that ended in a "how we do X here" is a note.

Not worth a note:

- What you did. That is the transcript's job.
- A conclusion that only made sense inside this conversation.
- Anything a thinking agent re-derives on the spot. Preemptive rules poison nuance.
- A search that ended in a location or the code's current state. State is re-read, never
  recalled — a note about it describes a dead world by the next commit.
- **Anything the working code already documents.** The note is a second copy and two copies drift —
  the one retired for this explained a speech queue's four verbs while `speechQueue.js` explained
  all four at length, in comments, immediately above them.
- **A behavioural lesson saved as search-only.** How to act is never searched for — nobody asks the
  store "how should I behave" at the moment it matters — so a how-to-work note is either DELIVERED
  (`subscribe: { when, until }`, a moment it meets) or it is not a note. Save it subscribed, or put
  it on the whiteboard / in a skill, or do not save it.
- **YOUR INFERENCE FROM A MEASUREMENT, when only the measurement was verified — so WRITE THE
  MEASUREMENT AND STOP AT IT.** That is the whole instruction, and it is deliberately not "wait
  until somebody else has hit this": at write time you cannot know whether anyone has, the store
  cannot answer it, and an agent that wants to write the note will decide the condition is met. You
  can always tell which of the two things in front of you is the measurement. Write that one, with
  its address, and stop. **If the inference matters, it comes back** — somebody asks, or you hit it
  a second time yourself, and then it is a measurement too.

  The reason: measurements travel, inferences should not. A written inference is read as a FINDING
  and acted on by agents who cannot see what it rests on. Four instances in one day across two
  agents, each with a clean measurement sitting right there: an arc rendering no plans became
  "authoring skills dead-end and agents go quiet", when the cause was a repo-scoped registry read
  and the quiet did not exist; a true count of pre-registry documents became a decision somebody
  owed about uncounted history; a real gap in one agent's habit became a `system`-scope note
  claiming a resolution channel was missing, which it was not, and another project built a manual
  workaround for a field that already existed. Say the theory out loud instead, where it can be
  contradicted cheaply.
- **AND BEFORE EITHER: was it a RULE, or was it SITUATIONAL?** His test, and it is the one that
  catches most of them. A correction lands hard, and the instinct is to generalise it into a law —
  but *"he wanted only the named part changed"* was about one afternoon of iterating on one
  surface, not a standing rule, and written as a law it makes the next session timid in a case
  nobody was talking about. Measured: fifteen of twenty-six notes in one agent's scope were
  situational conclusions hardened into rules, several of them contradicting each other about when
  to be cautious.

  The question to ask of your own note: **would this still have been true if the conversation had
  gone slightly differently?** If it only makes sense given what was on screen that day, it is a
  memory, not a rule — and the right place for it is nowhere. A rule earns its place by surviving
  the case it was not written for.

**So: can the code tell you this?** If it can, it will, and more accurately next month. A note earns
its place by saying what no file can — a mechanism spanning no single file, why a rejected approach
was rejected, a fact about the tooling or the test environment.

**Before writing, search first** — `context("<the thing>")`. If something close exists, pass
`supersedes` or edit by `id` rather than adding a near-duplicate. A store that only grows becomes a
store that lies.

One concept per note. Point it at the file, command, or report that proves it.

**Scope it deliberately:** `system` for how this harness works · `project:<code>` for one codebase's
facts · your agent slot for lessons meant for whoever holds it next.

**And answer the shelf on every write — the retrieval question decides the SHELF, never the save.**
Write what you learned; then ask how it reaches a future session, and answer `subscribe` from that:

- **It would be SEARCHED** (a session hits the problem and asks) → `"no"`. Findable is enough — most
  notes.
- **Nobody would ever search it, but there is a MOMENT it must meet** (post-compaction state, a
  session-start rule, a cold start's gotcha) → `{ when, until }`. Delivery is the only life this
  note has — and `until` makes it self-cleaning, so injection is bounded, never rent forever.
- **Nobody would search it AND no moment needs it** → it is not a note. It is a line in the document
  that is loaded when the subject comes up (a skill, a handbook), or it is nothing.

A note you already know won't be searched, saved as search-only, is dead at write time — the
incoherent third choice this split exists to kill. The moment you write is the moment you know
which; the parameter exists so the decision stops being deferred to a pass like this one.

---

## 3.5 · Set what meets the next session — subscriptions

The store answers questions; **subscriptions answer the questions nobody thinks to ask.** The pass
ends by deciding what should be DELIVERED unasked:

- **Review what stands:** `subscriptions` — dead ones already deleted themselves (expired means
  gone); the question is whether the living ones still earn their delivery. `unsubscribe(what)`
  anything that doesn't.
- **For a note you write or correct in THIS pass, the shelf is not a second call:** `remember` carries
  a **required** `subscribe` parameter — `"no"`, or `{ when, until }`, and it subscribes the note that
  call just wrote with no id to pass. Step 3 therefore answers the delivery question on every write,
  and this step is only about what already exists.
- **Subscribe what the boundary needs:** `subscribe(what, when, until)` — for context that is ALREADY
  there (a corpus section, another agent's note, a note from an earlier session). `what` is
  `note:<id>@<scope>` or `corpus:<name>:<source>#<heading>`; `when` is `post-compaction` (meets
  you where the summary replaced your reasoning — the sharpest use), `session-start`, or
  `every-turn` (highest rent, smallest shelf); `until` is a clock (`ttl:"7d"`), a delivery count
  (`turns:N`), or a run-condition (`run:"skill:x"` — cleared by the record, never your say-so).
- **The candidates are what this pass just surfaced:** the note you corrected today, the state
  a post-compaction self must verify before acting, the convention a cold start keeps missing.
  Everything expires, so nothing accumulates — but the shelf is a REFUSAL, not a rotation: at the
  cap a new subscription is turned away rather than pushing an old one off. Subscribe deliberately,
  and unsubscribe something when you want room.

  **AND A SUBSCRIBED NOTE HAS A LENGTH LIMIT — about 700 characters.** Grow one past it while
  editing in place and it silently stops being delivered: the note is still there, still findable,
  and the moment it was written for no longer meets anyone. Re-read the length of anything
  subscribed that you edit in this pass.

## 3.6 · Read the board, prune it, THEN add to it

**The prune is a step, not a footnote** — *"prune should be a required step in context
maintenance"*. A pass that only ever adds makes the card count grow monotonically, and the count is
the only thing the board promises: measured once at 37 cards, nine of them closed by work that had
already landed, and nothing in the pass was looking for them.

**The pass walks the WHOLE board** — every card, whatever state it is in. The states are not a
filter on what you care about; they are how you focus while you walk it, and each one asks a
different question of you:

| | |
|---|---|
| `open` | no account at all — nobody has even read it. **Review these.** Most are his, dropped in by voice, raw |
| `reviewed` | read and understood, nothing built — is it still true, and is it work now? |
| `partial` | one half landed — did the other half land since? |
| `blocked` | waiting on **him** — is it still blocked, and does the line say what you need from him? |
| `resolved` | finished — this is the delete batch |

Query one when you want to focus — `board({projectCode, state: "blocked"})` before you write to
him, `state: "resolved"` when you are about to prune, `state: "open"` when you are deciding what to
pick up. Read the whole board to decide; read one state to act.

**Reviewing an `open` card is three acts and all three are required**, in the same motion:

1. **Title it, in HIS words** — `board({projectCode, at: <id>, title: "…"})`. Titling is the
   agent's job on ANY card, including his. His arrive untitled, and `at:` takes a title — so an
   untitled card is one neither of you can point at out loud.
2. **Stamp it** — `board({projectCode, at: <id>, status: "reviewed — <what it actually is>"})`.
3. **Say what the work on it owes** — `board({projectCode, at: <id>, report: "spec"})`, one of
   `planning` · `account` · `audit` · `brief` · `spec`. **Declared now because now is the last
   moment it is disinterested:** the agent that eventually finishes this card is the party with an
   interest, and asked at the end whether its own work needed proving it will say no. You are
   reading the card and building nothing, which is exactly who should answer.
   `context("which report kind should I file, and why is its window that length")` for which kind,
   and `spec-authoring` for what a `spec` declaration then obliges the agent that picks the card
   up — a runnable check, not a paragraph.

Neither half substitutes for the other. A title alone proves a title was typed — which is exactly
why `reviewed` is stamped rather than derived from "it has a title now" (*"how can I derive that
you actually reviewed it?"*). A stamp with no title claims you read something he still cannot
address.

So read it first — `board({projectCode})` — and walk every card against what you now know:

- **Its account exists** — a commit, a lane with a report, a note you wrote, a surface you can point
  at → `board({projectCode, remove: <its id>})`. Take it off.
- **It is accounted for but NOT closed** → leave the card and `board({projectCode, at: <id>, status:
  "<state> — <the line>"})`. The account has to START with its state, and there are three words
  because there are three things HE does next:

  | | |
  |---|---|
  | `reviewed` | you read it and understood it; nothing built yet — and it carries a title |
  | `blocked` | waiting on **him** — the only state that is a request, and the one he scans for |
  | `partial` | started, half of it is real — asks nothing of him |
  | `resolved` | finished — he reads one line and deletes the card |

  A card with no status at all is `open`: nobody has read it, and it is the state this pass exists
  to resolve. A
  line of prose with no state word is read as UNACCOUNTED and never swept, however well it reads —
  measured 2026-10-19, when my own first account said nothing about whether the work was done and
  he read it straight back to me. **Stamp only what you can account for**; a state you put on to
  tidy the board is a claim nobody made.
- **Part of it closed** → remove it and add the remainder back as its own line. `remove` hands the
  text back, so deleting can never be the last place the card existed.
- **You cannot prove it closed** → leave it, and say so. A card deleted on a guess is work nobody
  will ever hear about again; that is strictly worse than one re-read.
- **It carries no declaration — any state, not just `open`** → declare one (act 3 above). The field
  arrived after most of the board did, so `reviewed`, `partial` and `blocked` cards are undeclared
  too, and those are the ones about to be worked. Read them back in one call
  (`board({projectCode})`, then the cards with no `report` field at all) rather than card by card:
  the group IS the finding, and `proactive-development` prefers declared cards when it chooses what
  to pick up, so an undeclared card is one that quietly waits.

  **A card whose work genuinely owes nothing stays undeclared, and this pass will ask again.** That
  is the honest cost of having no word for "nothing": leaving it blank cannot be told from nobody
  having decided. Say which cards those are in the report (§4) so the re-ask is cheap rather than
  invisible.

There is no done state by design: everything on the board is outstanding,
so a finished card left sitting there costs every future reader a re-read to reject it.

**Name every card you removed and its account in the report** (§4). The removal is the claim; the
account is the evidence, and a prune nobody can audit is indistinguishable from losing cards.

### Then put the work you noticed on it

A note answers a question somebody asks. **Work nobody has scheduled is not a question** — nothing
will ever retrieve it, so a gap filed as a note is a gap nobody is handed. The board is a surface he
actually reads, and it is where unscheduled work belongs.

So the pass ends by emptying your pockets: **anything you noticed that would make good work for
somebody later goes on the board** — `board({projectCode, add: "<one line>", title: "<its name>",
report: "<what it will owe>"})`. Declare it on the way in: you are the one person who knows what
proving this would take, and a card added undeclared is one somebody else has to guess for later.

**Title every card you add.** The title is a real field, and it is how he SAYS which card he means
— out loud, to you, without reading an id off a screen ("the status picker", "the lane row nothing
can clear"). It is also how you address it later: `at:` takes an id, an exact title, or an
unambiguous part of one, and an ambiguous title is refused with the candidates named rather than
resolved to the first hit. A card with no title can only ever be reached by its timestamp, which
is the same as being unreachable in conversation. Name an existing card the same way —
`board({projectCode, at: <id>, title: "<its name>"})`.

The candidates are specific and you already have them, because you hit them rather than looked for
them:

- **A surface that half-works** — the mechanism is there and using it comes up short. *"Clicking a log
  row looks like it should expand to the whole commit and doesn't."* This is the richest kind and the
  only kind with no detector anywhere: it is found by use, so if you don't write it down when you trip
  over it, nobody finds it again.
- **A verb with no door** — something implemented, exported, even tested, that nothing can call.
- **A test that doesn't run.** Not failing — *not loading*, which reads as passing.
- **A claim a surface makes that the disk does not support.**

One line each, with a title, naming the thing and what's wrong with it. Not a design, not a plan —
the board is a place to put a fact so it stops living only in your context.

**AND THE BOARD DOES NOT HAND YOUR OWN WORK FORWARD — a card WAITS.** Nothing retrieves it, nothing
nudges it; it is picked up only if he or a later agent chooses to. So the board is for work for
SOMEBODY-LATER — a fact you noticed, not a thread you are mid-way through and mean to finish.
**Work YOU intend to continue past the boundary needs a vehicle that CARRIES and NUDGES**, and
choosing the board for it is how a thread dies at a compaction. Measured 2026-12-06: automation
follow-ups were parked on the board, where the next session would never be chased to resume them.
The vehicles that actually carry work across the boundary:

- **A sourced worklist run** — `set` with `source: "assignment:<name>"` (or `job:`/`skill:`). It
  survives the compaction AND the idle nudge chases it, so the next session is pointed back at it.
  This is the default for "I was doing this and mean to finish it." Leave it OPEN — do not abandon
  work you intend to continue.
- **The whiteboard** — the conversation's working state, carried across and read back with
  `worklist get`. For the SHAPE of what you were on, beside the run that lists the steps.
- **A nudge / hook / `post-compaction` subscription** — when the continuation must MEET the next
  session unasked rather than be found: `hooksWrite`/`hooksCarry`, or a subscribed note.

So before you close: anything you mean to keep working, put it where it will come back to you.

**AND THE CARD IS FOR HIM, NOT FOR YOU.** Measured 2026-10-19: 26 cards, median 463 characters,
seventeen over 400, not one under 200 — every card an agent's own working notes (an in-run
evaluation, a plan, a verdict trail) parked on the one surface he reads. His words: *"are you just
putting a bunch of bullshit? …you think it's just your notes. It's not your notes."* Write the fact
and its consequence in the voice he would use to raise it himself; an evaluation trail belongs in
the run record or the report, which is where someone goes looking for reasoning. If a card needs a
paragraph to be understood, it needs a report and the card is the pointer.

## 4 · Say what you did — and closing this run IS the press

Briefly, in the chat: what you squared, what you wrote, what you corrected, what you retired, which
cards you PRUNED and the account that closed each one, what you put on the board —
and any `doc-candidate` you nominated, because that is a handoff: doc-maintenance reads the
nominations as intake on its next run, and saying it is how the human can pull that run closer.

This is the only moment anyone can catch you keeping the wrong thing. After the boundary, nobody
can.

**THEN CLOSE THE RUN, BECAUSE CLOSING IT IS THE PRESS — THERE IS NOBODY TO ASK.** Compaction in
this harness is self-firing: past the soft threshold a stoppable countdown arms, past the hard
ceiling it forces, and at zero it pushes a bare `/compact` through the session's own input queue.
The soft gate waits on exactly one thing — the run that this agent's own `usage` hook points at
going all-done. **So an agent that finishes the pass and then sits waiting for a press is holding
its own gate shut**, and the worklist nudge will come for the unfinished list a few minutes later.
His correction, 2026-12-01: *“compactions will happen automatically after 60% if you complete
context maintenance… I don't press compaction.”*

Say where the meter stands if this pass ran because it crossed — that is information, not a
request. Early is the point: compacting at 60% costs a little and buys a lot, while compacting at
95% means the pass you just did gets swallowed by the thing it was preparing for.

**Two live gotchas about the meter.** `pct`'s denominator is the MODEL's window, so switching model
moves every threshold under a running session. And each fresh soft-crossing RESETS the gate — the
pass must close AFTER the latest crossing, so a dip-and-recross demands a fresh pass, not a second
look at this one.

Then stop. Maintenance is not the moment to start new work.

## Done when

- The worklist is squared: done is actually done, exactly one item was active as you worked, and
  anything you discovered mid-pass is on it rather than lost
- **Both** store passes ran — stale-ordered `list` and a `context()` per area you touched — and
  every note either survived a deliberate read, was edited in place, or was forgotten
- `forget` was VERIFIED, not trusted: the note count before and after, and full slugs, because a
  short id answers "Forgot …" and deletes nothing
- Subscriptions reviewed, and anything subscribed that you edited is still under ~700 characters —
  past it, delivery silently stops and the moment it was written for meets nobody
- The board was walked WHOLE, every `open` card titled in his words, stamped, and declared for —
  and every card you removed named in the report with the account that closed it
- The cards carrying no `report` declaration were read back as a group and either declared or named
  in the report as owing nothing
- Each thing you learned is either a note with its shelf answered, a board card, or a deliberate
  nothing — and a `doc-candidate` names its corpus, or says *no home yet* in those words
- The chat carries what you squared, wrote, corrected, retired and pruned — said BEFORE the run
  closes, because after the boundary nobody can catch you keeping the wrong thing
- **The run is CLOSED.** That is the press: the soft gate waits on this run going all-done and
  nothing else, so a finished pass left open holds the boundary shut and earns a nudge instead
