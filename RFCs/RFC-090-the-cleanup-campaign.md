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

<claim id="c-every-save-is-an-observation" kind="contractual" owner="systemview-test">Upon the gate landing, an agent's save lands as an observation and never as a legacy note — the legacy store takes no new note from anyone</claim>

<claim id="c-the-sunset-is-silence-not-death" kind="contractual" owner="systemview-test">When an agent searches with no scope after the sunset press, nothing from the legacy store answers — while an owner asking their own scope's notes by name still gets them until the drop</claim>

<claim id="c-the-silence-arrives-by-press" kind="contractual" owner="systemview-test">While the sunset press has not landed, the legacy store still answers unscoped searches — the silence arrives by press, never by clock</claim>

<claim id="c-nothing-dead-answers-after-the-drop" kind="contractual" owner="systemview-test">When the drop closes, a search however phrased returns no legacy note — the files and their vectors died together</claim>

**Do these claims add up to the intent?** The objective's guarantee is that the store dies in three
stated steps and nothing dead still answers afterwards — and these are the four looks that is
observable as: where a save lands, what an unscoped search returns, what triggers the silence, and
what remains after the drop. The second claim deliberately carries BOTH halves of the sunset —
silent to unscoped search AND still readable by name until the drop — because the implementation
worth fearing is the over-eager one: killing the store entirely at the press would pass a
silence-only claim while making the harvest impossible, and both halves are read off the same door
in one sitting. The third exists because the press is the campaign's whole safety: a sunset that
arrives on a timer is the one thing the design says cannot happen.

**Re-entry is deliberate and singular.** An owner who judges a specific legacy note load-bearing
re-saves it through the gate — one note, one act, arriving as an observation on its concept. There
is no bulk transfer and no script that does this; "they'll build back up" is the design, not a risk.

<claim id="c-nothing-migrates" kind="behavioural" owner="systemview-test">The observation store opens empty and no script migrates — a grep for a migration or bulk-transfer path finds nothing, and a legacy note re-enters only by its owner re-saving it through the gate, one note, one act</claim>

**Do these claims add up to the intent?** One sentence because the section is one guarantee stated
twice: the empty open and the absent script are the same fact — wholesale transfer has no mechanism
to ride — and the re-entry clause names the only path that exists. Behavioural because the absence
is settled by a grep over the repos, not by a door: there is nothing running to address.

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

<claim id="c-the-harvest-runs-the-gauntlet" kind="contractual" owner="systemview-test">When an owner harvests a legacy note, it goes through the same gate as a fresh save — the forced concept and the echo decide it, landing as an observation on its concept or dying with the store</claim>

**Do these claims add up to the intent?** The harvest's whole definition is that it is NOT a second
door: the gauntlet IS the gate, and the claim is worded so that any harvest path bypassing the
forced concept or the echo fails it. The timing rule — late in the window, once concepts built up —
is deliberately not claimed: "built up enough" is the owner's judgment at harvest time, and a claim
on it would pin a number the design left to the person standing there.

**Counts are the account.** The campaign's record carries the legacy count at each step and the
observation count beside it — the rebuild visible as a number.

<claim id="c-the-counts-are-the-account" kind="behavioural" owner="systemview-test">When anyone reads the campaign's account, the legacy count at each step stands beside the observation count — harvested, landed as observations, dropped, as numbers somebody can re-derive</claim>

**Do these claims add up to the intent?** The campaign is the one piece of this arc that
SUBTRACTS, and the account is what makes the subtraction honest: a reader who cannot re-derive the
numbers has been given a mood. Behavioural because the account is a filed document — no door fronts
it, but a command over the store and the document settles whether the numbers hold.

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

**Seven, placed beneath the sections they check:** four on the sunset (where a save lands, the
silence that stays readable by name, the press that is the only trigger, the drop that takes files
and vectors together), one on the absence of any migration path, one holding the harvest to the
gate's own gauntlet, one making the account's counts re-derivable. The granularity rule applied was
the unit of CHECKING: the sunset's second claim carries two halves because one door answers both in
one sitting, and the over-eager implementation — a press that kills the store instead of silencing
it — is exactly what the second half exists to catch.

**The classification came back four contractual, two behavioural, one contractual — a blind pass
chose every kind, none the author's.** The two behavioural are the two with no door to address: an
absence settled by grep, and a filed document's arithmetic.

**What is NOT claimed:** the harvest's timing ("once concepts have built up" is the owner's
judgment at harvest time, not a number to pin), and the value of nothing — no count targets, no
retention quotas; the account reports what happened rather than promising a yield.

**And the order of this contract is the reverse of the usual one, recorded so nobody misreads the
press:** he approved the design and PRE-approved the claims by voice on 2026-12-24 — *"you just
got to get the claims in there"* — so the completeness verdict below stood on the document before
the sentences above were written. The set was still extracted from the approved design alone, kinds
by blind pass, and it is as editable in the open as any other living contract.

<approval ask="Is this the complete list of claims for RFC-090?" verdict="approved">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>
