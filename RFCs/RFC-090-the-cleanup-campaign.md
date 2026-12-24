# RFC-090 — the cleanup campaign: the legacy store sunsets, and the harvest runs its notes through the gate

<rfc id="RFC-090" arc="ARC-003-O-cleanup-campaign"/>

<claims/>

**Terms**

- **`sunset`** — the legacy note store's three-step death: read-only → silent → dropped
- **`harvest`** — the deliberate pass inside the sunset window: legacy notes run through the gate (RFC-092), one at a time, by their scope's owner
- **`gauntlet`** — what the gate is to a harvested note: the forced concept and the echo decide whether it lands as an observation or drops with the store

## The objective

From `ARC-003-O-cleanup-campaign`: the fresh start — the observation store opens empty, nothing
migrates wholesale, the legacy note store dies in three stated steps, and nothing dead still
answers afterwards. Conducted and checked from this repo; each scope's re-entry is its owner's.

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

**And the window has a named step — the HARVEST.** His ruling: *"there will be a step when we
harvest notes and run them through a gauntlet to see if we end up building up observations, [or]
dropping them."* Between the sunset press and the drop, each scope's owner harvests their own
notes: read one, and either re-save it through the gate — where the forced concept and the echo
ARE the gauntlet, landing it as an observation or exposing the duplicate to undo — or let it die
with the store. Still one note, one act, never a script: the harvest is the re-entry clause
performed as a pass rather than waited on, so the drop closes on a remainder somebody LOOKED AT
instead of one that merely timed out. And it runs LATE in the window by design — his note: the
harvest cannot start until concepts have built up. The gauntlet needs a concept set worth running
against, so the harvest waits on the coverage the seed and the gate's daily writes accrete:
harvesting into a thin set does not file notes, it coins drawers to save them, which is the
duplication this campaign exists to end.

**Counts are the account.** The campaign's record carries the legacy count at each step and the
observation count beside it — the rebuild visible as a number.

## Slices, in order

1. **Read-only** — lands with the gate (RFC-092's slice), stated here because the campaign owns the
   guarantee.
2. **The sunset press** — silencing the legacy store from unscoped search is HIS press, on this
   document; the mechanics ship ready before it.
3. **The harvest** — late in the sunset-to-drop window, once the seed and daily writes have built
   a concept set worth running notes against; each scope's owner runs theirs through the gauntlet,
   and the campaign's account carries the counts — harvested, landed as observations, dropped.
4. **The drop** — files and vectors together, after the harvest has closed each scope.

## What this does NOT add

No new verbs — the campaign rides the gate and the store's own sunset switches
(`needs=O-write-gate`). No per-note disposition walk, no migration script, no bulk transfer. No
corpus stanza sweep (doc-maintenance's rhythm). No seed authoring (`O-seed-system`, `needs=`).

<approval ask="Approve RFC-090 — every note dispositioned, scope by scope, counts on the record?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is THE SUNSET'S FINALITY: the legacy store dies on the bet that
what matters re-enters through use or is caught by the harvest — and the harvest is manual, one
owner reading one note at a time, so a scope whose notes are denser than its owner's patience
still loses quietly. Reject here if the window should instead be a graveyard that stays searchable
by name.
</approval>

## Claims

<approval ask="Is this the complete list of claims for RFC-090?" verdict="approved">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>
