# The chase stops at the top — and why a cap alone would have changed nothing

<report id="chase-stops-at-the-top-2026-12-28" by="systemview-test" as="spec" retain="30d"/>

**His ruling, said three ways in one sitting:** *"they need to be a top amount of nudges. Maybe I
should just make it after the first cycle. 10 times, first cycle, boom"* — and then, reading along
as the diagnosis landed: *"Yeah, I know. I made it so that the count resets. Maybe now that I
should make it that if once it hits the top it stops."*

It reverses his own rule of 2026-10-26 (*"reaching the end of nudges is not stopping — that's not
the rule anymore"*). The reversal is recorded in `cycleOf`'s header with both dates, so nobody
litigates it twice.

## The measurement, before the fix

A new conversation was started because of this loop, so the only honest record was the previous
session's transcript on disk (3.2 GB; sampled, not loaded) and the run files.

| what | measured |
|---|---|
| `skill:rfc-execution` | **31** nudges, frozen at 17/23 |
| `skill:context-maintenance` | **28** nudges, frozen at 10/11 |
| nudge turns in the transcript tail | **~90** |
| cycle positions across four hours | **7 of 10 → 5 of 10 → 2 of 10 → 1 of 10** |

The descending positions are the whole finding. The count was **re-climbing from zero, repeatedly**,
on a run whose done-count never changed.

## The cause, and why the cap was the second half rather than the first

`write()` in `worklist.cjs` set `nudges: null` on **every** list write. The nudge's own first
instruction, added 2026-12-18, is *"FIRST, BRING THE LIST CURRENT … write it now."* So an agent
obeying the chase **cancelled the chase**. `giveUpAfter: 10` was unreachable — and a stop AT the
top would have been equally unreachable, which is why shipping the cap alone would have looked
like a fix and done nothing.

The comment in the code was not even wrong: it said the count *"can only accumulate across a stretch
where nobody touched the list"*. True — and that is a measurement of *untouched*, not of *unmoved*.

## What shipped

1. **`movedFrom(owner, items)`** — the count is cleared only when the steps actually change: a state
   ticked, a text edited, an item added, split or removed. An identical rewrite **keeps** it.
   Rewording and splitting count as movement on purpose, because the nudge asks for exactly that.
2. **`pickNudge` drops a run at `count >= giveUpAfter`.** `cycleOf` climbs to the top instead of
   wrapping; `chaseExhausted(run, cfg)` is exported.
3. **The stop is loud.** The last nudge opens *"THIS IS THE LAST NUDGE THIS RUN GETS"*, says the run
   is not excused by it, and — new — says that if the list has moved and was never written down,
   writing it for real brings the chase back. The row then wears **`chased ×N · chase stopped`**.

**This last part is the condition the whole ruling rests on.** `count >= giveUpAfter → return false`
existed once and was reverted, and `nudge.cjs` still carries the reason: *"a silent timeout that left
runs standing at 7/9 forever with nothing anyone could read about why."* A chase that ended and a
chase that is merely pointed elsewhere both show no countdown. So the row has to say which.

**The run is not ended by it** — still open, still unfinished, still owing one of its two endings.

## Proof

<cmd title="the nudge suite — the stop, the climbing position, the rewrite that keeps the count">cd ~/autobot && npm run smoke:nudge</cmd>

<cmd title="the surface's half — the chip's rule, six checks">cd ~/Systemly/systemview && CI=true npx react-scripts test --testPathPattern chaseStopped --watchAll=false</cmd>

- autobot gate: **96/97 suites green**. The one red, `smoke:hold-endings`, is **G-158 and proven
  pre-existing** — it reds identically with this diff stashed, on holds written by `buapi` and
  `buapp` runs while the gate was running.
- The old rule's test block was **rewritten, not change-logged**, per his standing instruction that
  this is not about a changelog but about whether agents coming after can follow.

## Two things found and deliberately NOT changed

- **`smoke:hold-endings` asserts on the machine's live holds file.** A peer agent at work can red
  this gate. That is a non-hermetic test, not a leak in the feature it guards — and it is a
  different subject from this run.
- **An identical rewrite still spends an abandoned declaration.** `markStatus`/the set path clear
  the status on any write, by the same "movement spends the excuse" logic that was just tightened
  for nudges. So reopening a run verbatim to attach its account — the only documented way to reach
  a run this session did not open — still wipes the declaration and forces a re-declare. Same family
  of bug. Left alone because narrowing or widening the exit from work is his, and because a second
  change hiding inside the first is how a commit stops saying one thing.

## Commits

<commit sha="54c5718" project="autobot"/>
<commit sha="581f469" project="autobot"/>
