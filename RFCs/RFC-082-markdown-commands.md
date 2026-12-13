# Markdown commands — blocks that are function calls

<rfc id="markdown-commands" title="Markdown commands — blocks that are function calls"/>

**A DRAFT SKELETON, on purpose.** This captures a side conversation (2026-11-16) while it was
fresh. The ideas below are landed as far as the conversation took them; **the whole implementation
plan — the command grammar, the slices, the claims — is still owed**, and this document's job is to
stand here saying so until that plan is argued out. Nothing here authorizes building.

(Its id leads with the NAME, not the kind — his ask while creating this one: *"make the identifier
lead with something that helps you identify it."* The leaf says what kind it is.)

## The idea, in his words

> "We're going to create a whole class of commands that are markdown commands. It's an upgrade on
> function calling. You guys work with text really well — imagine if a markdown is a function call,
> and in our system it already is."

> "When an agent do things, like with the queue now, I can replay the queue. So if you did some
> work, I could literally just replay the entire chat and watch you do the same thing you did
> verbatim."

> "It can edit the same location, meaning that your chat history changes. You're able to move on,
> but you're able to see the results of the actions — which will probably come in as quick as you
> come back and forth."

> "If you click something and you don't get the right result, you might be able to correct your
> actions."

## Where the system already is

Markdown here is already a call surface — the class exists implicitly, unnamed:

- `::cue` executes a directed action and the queue REPLAYS — the embryo of the whole idea (and
  improperly named; the rename is part of this work).
- `:::cmd` runs and lands its output **in the block** — resolution-in-place already works inside
  documents; this design extends it to the chat and to agent-emitted calls.
- `:::run` / `::test` are commands with EXPECTATIONS — act plus assert — which is the shape a
  browser command likely borrows so replay can say *diverged here* instead of clicking blindly.
- A press writes state into a file: blocks already act.

What does not exist is the declared class: a family of blocks whose contract is *emitting me is
calling me*, with the result landing in the block that called.

## What landed

<decision label="Markdown blocks become a declared class of COMMANDS — an upgrade on function calling" id="d-commands" state="decided" chose="a block class whose contract is: emitting the block IS the call, and the result lands in the block" by="odion" at="1794960000000">
**The call and its record are one artifact.** A JSON tool call vanishes into a log nobody reads; a
command block sits in the transcript a human reads anyway — no second store, which is already the
house rule everywhere else. **And the transcript becomes a program**: a chat full of command blocks
is a script that can be re-run, edited before re-running, and diffed against its own prior results.

**For the agent it removes a translation layer, not just a format** — his: *"imagine how much
simpler it would be to respond and do things at the same time — interactive markdown blocks in the
middle of your paragraphs, function calling in the middle of your paragraphs."* Text generation is
the only act a model has; function calling was always a second grammar bolted beside the first.
Commands in prose make the action grammar the speech grammar: the reasoning sits beside the act in
one output stream, one emission carries the narrative and N calls with no round-trip per act, and a
replay reads like someone working aloud — the script narrates itself.

**And it is a FAMILY of named blocks, never one `::command` with a verb argument** (his): each
command is its own markdown — the block name IS the function name — exactly the way `::cue`,
`:::cmd` and `:::run` are already distinct blocks rather than modes of one.

The class boundary wants naming in the plan: blocks that RECORD (a decision), blocks that CONTROL
(a press writes state), blocks that COMMAND (execute, with a result slot) — all three exist today,
implicitly.
</decision>

<decision label="The first class is browser manipulation and automation" id="d-first-class" state="decided" chose="aim the command class at web automation first — clicking, filling forms, running jobs" by="odion" at="1794960000000">
**Automation is where every property pays at once.** Replay (watch the same work happen verbatim),
results-in-place (see what the click did without stopping), and self-correction (a wrong result
behind you is a visible thing to react to). His: *"as you click buttons — that's going to be the
first class of them. It's going to be aimed at that."* A command probably carries its EXPECTATION
beside the act, the `::test` shape one level up, so a replay against a changed page says
*diverged here* rather than clicking blindly — and so a live run can tell a wrong result from a
pending one.
</decision>

<decision label="Resolution edits IN PLACE — the chat history is a live document" id="d-inplace" state="decided" chose="the result lands back in the emitted block; the agent moves on and the answers fill in behind it" by="odion" at="1794960000000">
**Non-blocking by construction**: emit the command, keep working, the result arrives into the block
you already wrote — *"you're able to move on, but you're able to see the results of the actions."*
For the agent this is a different I/O model: its own history carries the answers next time it
looks, so firing five commands and reading five results needs no orchestration. **The fork he
opened — mutate in place vs adopt results as new history — resolves as both, in the two layers that
already exist**: the SURFACE mutates (working and correcting read current state, and call+result in
one place is what makes replay diff), while the LEDGER underneath appends — the session's event
stream is append-only by construction, so *what the agent saw when it acted* stays answerable
there. The document is the state; the log is the changelog. Two obligations for the plan: a block
must wear a visible PENDING state (unresolved and resolved-to-nothing must never look alike), and
the forensics story — which layer answers which question — is written down, not assumed.
</decision>

<decision label="The transcript replays — verbatim, and as a harness" id="d-replay" state="decided" chose="a chat of command blocks can be replayed whole: watch the same work happen, or re-run it against today's state and diff the results" by="odion" at="1794960000000">
**Replay turns testimony into evidence** — the same move claims made when proofs got embedded: work
that can be re-demonstrated is work nobody has to trust. With results living in the blocks, a
replay diffs its own prior outputs — regression testing for agent work, free: replay yesterday's
flow and the block that diverges shows exactly where the site changed. Verbatim and parameterized
replay fall out of one design, because the attrs are the args — edit a block, replay, and the
transcript is a program you fixed. One bound the plan must carry: **refusals ride into replay** — a
click stream is a macro with authority, and whatever refuses live must refuse identically on
replay, or replay is a privilege escalation.
</decision>

<decision label="Feedback is the DOM DELTA — the isolated change a command caused, not a screenshot and not the page" id="d-delta" state="decided" chose="arm a MutationObserver around each command, collect until the page settles, filter the churn, and land the isolated change in the block as the result" by="odion" at="1795046400000">
**His instinct, and it is the right one:** *"since we have the DOM, can't we easily see the change
between before the click and after — filter out, isolate whatever changed, as a way to easily get
feedback on if the click was successful?"* The browser half is nearly free: `MutationObserver`
streams the delta natively, no two-snapshot diff needed. The filtered delta is the perfect result
payload for the block's slot — *"cart-badge text 0→1, a toast appeared saying 'Added to cart'"* —
small, semantic, digestible, where a screenshot is pixels to re-read and the full DOM is noise.
**"Nothing changed" is a first-class answer**: click, empty delta → dead button or wrong element,
absence stated. Expectations assert against the DELTA, not the page, so unrelated movement cannot
fail them. **And the replay tie-in is the strongest consequence**: the recorded delta from the
first run becomes the EXPECTED delta on replay — diff of diffs is divergence detection with no
hand-written assertions. The transcript specs itself by having been run once.

The plan's work, named: a settle window (clicks cascade through network before the DOM finishes —
"still mutating" is a state); noise filtering (sample the idle churn as a baseline and subtract it;
rank what remains by proximity to the acted-on node and by semantic weight, text/aria over style);
compacting framework re-renders to the NET change (React swaps 400 nodes to change one word); and
the channels that are not DOM at all — URL moved, request fired, download started.
</decision>

## What the plan still owes — why this is a skeleton

The command grammar itself (what a block looks like, how args and expectations are written), the
executor (what runs a browser command, and where), the pending/result/diverged states and their
rendering, the replay mechanism and its scope controls, the `::cue` rename, and the whole slice
order. None of it is designed. **This document is the reminder that a full plan is owed before
anything builds.**

What approving commits to — deliberately unpressed while this is a skeleton: a declared class of
command blocks, aimed first at browser automation, resolving in place, replayable as a harness.
