# RFC-081 — compaction becomes a handoff to a successor

<rfc id="RFC-081"/>

**DRAFT. Nothing here is approved, nothing is built, and the author is not sold.** His words:
*"I don't know if I'm sold at all. Just put [it] down in a draft RFC… and then later on we'll see
if we want to actually do it properly with a planning report."* Parked 2026-11-14 from a
brainstorm, so the shape is not re-derived from scratch. It is a seed, not an argument.

## The idea

Compaction today **mutates a living session**: at the threshold, the conversation is replaced
in place by a summary, and the same session carries on wearing it. That summary pretends to be the
agent's memory at exactly the moment the agent has lost it — "most confident and most wrong" — and
the whole post-compaction apparatus (the retrieval hook, the injected notes) exists to fight the
disorientation it causes.

The proposal is to make compaction a real **handoff** instead. Under the hood: clone the session,
have the clone compact itself into a lightweight **successor (B)**, and hand the window to B. The
predecessor **(A)** retires. His framing of what that buys, in order:

> *"The point would be for A to talk to B and then go away."*

> *"Compaction [becomes] hidden… it's not this waiting for compaction for a [minute] or two, it's
> just a seamless transition."*

> *"You don't come back like you did now where you do context injection and you're trying to figure
> out exactly where we are."*

## The move that makes it worth the extra steps

A handoff **document** — A writing down in advance what it guesses B will need — is write-time,
lossy, and **we already do it**; it needs no clone and no compaction. The point is the opposite:
the handoff is **read-time**. The predecessor's conversation is **kept and queryable**, so B pulls
exactly what it needs when the need shows up — from the real thing, not a guess — instead of
inheriting a frozen summary and hoping it covered the right ground. The summary stops having to be
good, because it is only a **seed**; the fidelity lives in the retained conversation B can go read.

**Keep exactly one previous conversation, rolling.** Not a chain, not forever — the thing being
retired is the single biggest artifact in the system, and keeping every predecessor is the
accumulation this is supposed to avoid. One retained previous, replaced at the next handoff.

- **Full verbatim detail one hop back; fading summary all the way back.** Each successor's seed is
  itself a compaction of its predecessor, which was a compaction of *its* predecessor — so the
  summary thread stretches back lossily inside whoever is current, while the one retained
  conversation gives full detail for the most recent hop, the one most likely to still matter. One
  may be enough for exactly that reason. (Open — d5.)

## The async gap is the feature, not the bug

If the main agent **keeps working** while the subagent compacts, the snapshot is taken at T, the
compaction grinds, and by the time it is done the conversation has moved on to T+k. The successor
inherits the summary (up to T) **and reads the raw tail it missed** (T+1…T+k). That is
summary-of-the-old plus verbatim-recent — which is the shape a good compaction is *trying* to
hand-build anyway. Everything old enough to compress got compressed; everything too recent to
compress is still there verbatim to be read. B is never behind; it is catching up on exactly the
part that should stay verbatim.

## Considered and set aside — the live predecessor

The first shape was **A stays alive and B talks to it** — a live agent-to-agent channel, A
answering from full context until B is satisfied, then A goes away. It is recorded here because it
was the origin of the idea, but it was set aside: if the previous conversation is retained and
readable, B does not need A *alive* to pull from. Dropping the live channel removes the hard part —
two live sessions coordinating, the window swapping between them mid-dialogue, A loitering until
released — and replaces it with "read a stored conversation", which is far more tractable. The
pull becomes a read, not a dialogue.

## Open — none of this is settled

<decision id="d1" owner="systemview-test">Is the pull a LIVE predecessor B talks to, or a RETAINED transcript B reads after A retires?</decision>

<decision id="d2" owner="systemview-test">Does querying the previous conversation go light (read the tail / grep it) or rich (embed it as a queryable corpus B asks in plain language, dropped at the next handoff)?</decision>

<decision id="d3" owner="systemview-test">Does the compaction run async while the agent keeps working — the successor reading the delta — or does work pause for it?</decision>

<decision id="d4" owner="systemview-test">Is the handover visible in the chat — a quiet indicator of the moment — or fully invisible?</decision>

<decision id="d5" owner="systemview-test">Is one retained previous enough depth, given each seed already carries a fading summary of everything before it?</decision>

<decisions/>

## What this does NOT propose

- No change to what a compaction *summarizes*; the seed is today's summary, produced under the hood.
- No keeping of conversations beyond the single rolling previous.
- No live-forever predecessor — A retires; only its one conversation lingers, and only until the
  next handoff.
- Nothing is decided about the window's session-binding mechanism (how B becomes the window's
  session), which is the load-bearing primitive a planning report would have to confirm first.
