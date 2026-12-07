# Context hooks — an event points an agent at a skill

Context reaches an agent two ways: **loaded** (presence, the system context, the agent's doc —
paid every turn) and **retrieved** (the store, docs, skills — paid when the agent thinks to ask).
A hook is the third, for the procedure needed rarely and urgently: the agent will not think to
ask, because the moment — a compaction, a full window, a cold start — arrives from **outside**
and has to be pushed. A hook holds no content — it says "this moment happened, and this skill
applies" and hands over a **pointer**; the agent still decides whether to pull it.

**THE DEFINITION LIVES WITH THE MACHINERY — autobot's handbook, one copy.** The hook file's
shape, the five axes (`on` · `when` · `rate` · `until` · `deliver`), the four rate families and
the count-and-category grammar, membership-delivery, where pointers land in a turn:
`context("how do hooks work — the axes, the rates, where a pointer lands")` answers from it.
This page is the half a SystemView-side agent needs in hand.

## The vocabulary is never recalled — ask the verb

`hooksList` answers with the real hookable events and their fields, the ambient fields
(`ctxPct`, `quietMin`, the quota trio), and every hook that exists — who authored it, its rate,
its delivery. Read from the code, incapable of drifting. This page had an event table once; it
was wrong by four within the week, twice.

## How a pointer reaches you

It rides your input queue like a cross-session message: a `<context-hook>` wrapper naming the
moment and the skill, plus the hook's note — never the procedure. It says a moment happened; it
does not get to reorder the work. **And there is no third option**: if it applies, INVOKE the
skill — a hand-rolled subset leaves out exactly the step you did not know was in there; if it
does not apply, say so in one line and carry on. Every firing writes a `hook.fired` receipt into
the feed, so nothing you were offered is invisible to anybody.

## Authoring and arming, from this side

- **`hooksList` first, then `hooksWrite`.** The writing door refuses what cannot work — an event
  that does not exist, a malformed rate, a `once-per-rise` with no `when`, a job hook that cannot
  supply the job's declared inputs — so a refusal there is the system working.
- **Writing is not arming.** A written hook exists for everybody and fires for nobody until an
  agent CARRIES it.
- **You arm your own** — `hooksCarry({name, carry})`, effective immediately, no press and no
  restart: your context, your continuation.
- **Another agent's carry list is a MANAGER'S** — `hooksCarry({name, for: "<slot>", carry})` arms
  or disarms a hook on another agent, gated on the `managers` list in `~/.autobot/nudge.json` (the
  same list that gates `assign`) and refused by name for anyone not on it. The old rule here —
  *"it's the human's, refused by name"* — was right until the gate existed, and the reasoning is
  worth keeping because it says why the gate is a manager's SWITCH and not a wall around someone
  else's context: the hooks a manager arms are already written and already carried by the human's
  own hand, so nothing new is imposed on anybody — only who flips a switch he owns (*"instead of me
  pressing the button, me telling you to press the button is an issue"*). Every carry emits a
  `hook.carried` event, and the team sweep — disarm one hook across everyone carrying it — is
  `job:stand-down-the-work`.
- **A frequent event wants a rate.** The grammar is a count and a time category
  (`2-per-day`, `once-per-rise`, `cooldown:30m`) — the families and what each promises are the
  definition's, one query away.

## Kinds

`kind: context` (the default): a pointer arrives and the agent decides — intended, not enforced,
the same trust skills already have. `kind: work`: something **runs** unattended. That branch is
where the trust level changes, so it is recorded explicitly; propose a `work` hook out loud.
