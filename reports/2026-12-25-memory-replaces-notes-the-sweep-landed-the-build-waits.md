# The documentation sweep landed; the build waits on one press

<report id="Memory replaces notes 2026-12-25" as="account" retain="7d"/>

The account `assignment:memory-replaces-notes` owes, declared abandoned at 12 of 14.

**Why `account` and not the abandoned-run window.** `reports.md` gives an abandoned run `6–12h`
because *"an abandoned run landed nothing, so there is no commit anybody will ever investigate"* —
and says in the same breath that *"the moment it DID land something, it is a sitting's account and
takes that window instead."* This one landed five commits, a registered RFC and a gap in another
repo, so it is a sitting's account. `7d` rather than the `30d` two sibling accounts carry today: the
evidence here expires when RFC-099 is pressed or declined, which is days away, not weeks — and
DIVERT is the honest answer if that turns out wrong.

## What the run was

His instruction, 2026-12-25, after five rounds converging on the cadence redesign: *"update all the
places that contradict what we're saying from the plans to the objective to the RFCs. And in my
preference, I would leave very little change logs… I would remove the old stuff or rewrite the old
stuff, anything that contradicts the new way, because it's not about a change log. It's about can
agents come after we left and follow up behind us and just continue our work."*

Four decisions to carry: `memory` is a concept required to hold edges; `remember` writes memories;
the CONCEPTS tenant leaves per-turn delivery for moment-delivery; holds are COLLECTED by the work
and the agent DROPS rather than selects.

## What landed

| | |
|---|---|
| `d9d98a8` | RFC-095 rewritten, not change-logged — my own amendment was the clearest case of what he was rejecting (5,791 chars preserving a refuted argument), cut to 3,561 and turned into instruction |
| `6336d79d` | ARC-003 gained `O-memory-and-collected-holds`, stating its UNDO of three earlier objectives explicitly |
| `e78607f7` | `O-loop-context-concepts`' body rewritten to the mechanism that now stands |
| `a3dbec2f` | the stanza menu in **six** places, plus `work-in-flight.md` |
| `1c7adeee` | **RFC-099**, registered against the objective — four open forks settled as decisions |
| `45c6e4d2` | the grammar's two silent failures, found checking my own foot |
| autobot `b53ce9b` | **G-123**, the half of that finding which is theirs |

**Three of the "five skills" were a different tenant.** `planning`, `skill-maintenance` and
`web-automation` name the manual and `domain` loop context, whose content genuinely does change every
turn. Untouched, deliberately. The two that contradicted — `concept-building` §4 and
`skill-authoring` §7.6, which said in as many words *"the judgment of what to HOLD stays the
agent's"* — are rewritten.

## Why it cannot go further

Two items are unstarted and neither is mine to start.

**Slice 6 of RFC-099 — the concepts tenant leaving the per-turn channel.** The design is a DRAFT. It
deletes the cadence of a claim that is already met and countersigned under
`O-loop-context-concepts`, so building it from an unpressed design is building from my own opinion
with a document-shaped alibi. The mechanism is fully specified and waiting:
`loopContext.cjs:383` is the entire seam, and `sessions.cjs:3255` — where `worklist.compactionBlock`
is pushed at the boundary, with its reason written beside it — is the precedent to copy.

**The drawer** is `assignment:context-drawer`'s, which is open and moving (6/12 at the time of
writing). Not blocked, just held elsewhere.

## What it waits on, and from whom

**The design verdict on RFC-099, from Odion and nobody else.** The piece most worth rejecting is §2:
the required edge gets no fallback, so it will refuse real saves in its first week. The bet is that a
refused save is cheaper than a guessed edge. If that is wrong, §2, the write gate and the fold of the
notes shelf all change shape together.

Reopen under the same source on the press; the list comes back verbatim.

## What I would tell whoever picks this up

The finding worth carrying out of this run was not in the sweep — it was in checking my own work
afterwards. RFC-099's foot registered nothing, and `<ontology scope="document">` turned out to
register nothing anywhere: a token RFC-085 minted with no parameter, no address form and no place on
the ladder, made the DEFINITION of a stanza by RFC-087, and transcribed faithfully by five authoring
skills. The tell nobody had read: **not one document that teaches the token uses it** — the grammar
defines the stanza as `scope="document"` and signs its own foot `system`.

**No claim block here, deliberately.** The two checkable outcomes that finding produced are already
filed where they can be marked and resolved — `c-a-refused-scope-is-told-apart-from-no-stanza` and
`c-a-refusal-does-not-retire-what-was-registered`, on autobot G-123. A second copy in an expiring
report would be two sentences for one need, answering both badly.

**And this section nearly shipped a lie of its own.** It first carried a `<cmd>` with the parser
one-liner in it. Parsing the file before committing showed the block present and its body EMPTY — the
command was 290 characters and systemview G-111 is open on exactly that: a `cmd` body past 200 is
silently never run. A press that runs nothing, in a report about silent failures. The shortest honest
form measured 200 characters exactly, which is the boundary itself, so the block came out rather than
being shipped at the edge of a known defect.

So: **check a foot by RUNNING THE PARSER, never by reading the markup** — and check the document you
just wrote the same way. The one-liner is in note `x97e`, where it has room to be long.
