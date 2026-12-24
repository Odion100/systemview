# RFC-090 — the cleanup campaign: every note dispositioned against the concept set

<rfc id="RFC-090" arc="ARC-003-O-cleanup-campaign"/>

<claims/>

**Terms**

- **`disposition`** — one of three verdicts per note: FOLD (an observation onto its concept), EDGE (it only connected things), RETIRE (nothing anchors it)
- **`orphan`** — a note no concept anchors — the thing the graph makes visible
- **`scope pass`** — one scope's notes dispositioned end to end, by that scope's owner, as one sourced run

## The objective

From `ARC-003-O-cleanup-campaign`: the retroactive clean — every existing note read against the
concept set and dispositioned, the store's note count falling, what remains all anchored. Conducted
and checked from this repo; each scope cleaned by its owner.

## The problem, as what it costs now

The store only grows. Measured: fifteen of twenty-six notes in one agent's scope were situational
conclusions hardened into rules, several contradicting each other; one rule lived in two notes for
forty days; a hand-deleted note's vector entry outranked the fresh chapter 0.84 to 0.77. Nothing in
the write path converges the store (until the gate), and nothing retroactive has ever walked ALL of
it — maintenance passes walk the stale shortlist, which is a sample. The graph turns "is this note
anchored to anything" from a judgment into a query, which is what makes a full walk affordable now.

## Design

**The campaign is a SUNSET, not a walk — his ruling:** *"I'm just gonna create a new observation
store… notes are not important to me. They'll build back up."* No per-note disposition: the
observation store (RFC-092) opens empty, nothing migrates wholesale, and the legacy note store dies
in three stated steps —

1. **Read-only at the gate's landing** — no new notes anywhere; every save is an observation.
2. **Silent at sunset** — on his clock, the legacy store stops answering unscoped searches, so a
   dead note can never outrank a living concept (the measured failure this kills: a hand-deleted
   note's vector entry outranking the fresh chapter 0.84 to 0.77).
3. **Dropped** — the files and vectors go together.

**Re-entry is deliberate and singular.** An owner who judges a specific legacy note load-bearing
re-saves it through the gate — one note, one act, arriving as an observation on its concept. There
is no bulk transfer and no script that does this; "they'll build back up" is the design, not a risk.

**Counts are the account.** The campaign's record carries the legacy count at each step and the
observation count beside it — the rebuild visible as a number.

## Slices, in order

1. **Read-only** — lands with the gate (RFC-092's slice), stated here because the campaign owns the
   guarantee.
2. **The sunset press** — silencing the legacy store from unscoped search is HIS press, on this
   document; the mechanics ship ready before it.
3. **The drop** — files and vectors together, after the sunset has held long enough that nothing
   missed re-enters weekly.

## What this does NOT add

No new verbs — the campaign rides the gate and the store's own sunset switches
(`needs=O-write-gate`). No per-note disposition walk, no migration script, no bulk transfer. No
corpus stanza sweep (doc-maintenance's rhythm). No seed authoring (`O-seed-system`, `needs=`).

<approval ask="Approve RFC-090 — every note dispositioned, scope by scope, counts on the record?">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is THE SUNSET'S FINALITY: the legacy store dies mostly unread, on
the bet that anything that matters re-enters through use. If that bet is wrong for one scope — a
store whose notes are denser than its owner's habits — the fix is that owner re-saving deliberately
before the drop, and the window between sunset and drop is the only safety. Reject here if the
window should instead be a graveyard that stays searchable by name.
</approval>

## Claims

<approval ask="Is this the complete list of claims for RFC-090?">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>
