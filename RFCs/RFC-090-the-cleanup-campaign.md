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

**The unit is the scope pass.** One scope, one sourced run (`assignment:cleanup-<scope>`), one
brief, walked by the scope's owner — system first (mine, with the seed in hand), then each project
and agent scope by its own slot, conducted from here: I message each owner with their scope and this
RFC, track per-scope state on this document, and chase stragglers the way dispatch chases plans.

**Per note, one disposition, recorded by acting:**

- **FOLD** — the note is an observation of a concept: `remember()` it onto the concept (the gate's
  update path), `forget()` the note. The gate's echo is the collision detector doing the work.
- **EDGE** — the note only connected things: write the relation on the concept that owns it,
  `forget()` the note.
- **RETIRE** — nothing anchors it and nothing files against it: `forget()`, and the vector entry
  dies with the note (the measured failure this kills: retired content still answering). A
  post-pass search proves nothing retired still answers.
- Surviving behavioural material is anchored per `o10` — an observation on its concept in the
  owner's agent ontology, never free-floating law in a shared scope.

**Counts are the account.** Each scope pass opens with the note count and closes with
folded/edged/retired/remaining on the run's record and on this document — the campaign's claims are
checked against those numbers, and "the count fell" is a figure, not a feeling.

**Corpora gain stanzas progressively** — not in this campaign: doc-maintenance adds a stanza when
its pass touches a topic (RFC-088), so the corpus side converges on the maintenance rhythm rather
than in one sweep.

## Slices, in order

1. **The system-scope pass** — mine, first, against the seed: it proves the disposition verbs and
   calibrates the counts before anyone else runs one.
2. **The conduct round** — each project/agent scope dispatched to its owner with this RFC as the
   procedure; per-scope state tracked here.
3. **The close** — all scopes dispositioned, the before/after counts on this document, the
   nothing-retired-still-answers proof run against the final store.

## What this does NOT add

No new verbs — the campaign runs on the gate, `forget()`, and the echo (`needs=O-write-gate`). No
corpus stanza sweep (doc-maintenance's rhythm). No seed authoring (`O-seed-system`, `needs=`). No
disposition of another scope by this slot — owners clean their own, and conducting is not cleaning.

<approval ask="Approve RFC-090 — every note dispositioned, scope by scope, counts on the record?">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is RETIRE AT SCALE: a full walk will kill notes in bulk on each
owner's judgment, and a wrong retire is silent precisely because nothing anchors what is gone. If
retirement should pass through a graveyard (retired-but-searchable for a window) instead of dying
with the note, the third verb changes shape.
</approval>

## Claims

<approval ask="Is this the complete list of claims for RFC-090?">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>

<approval ask="Is RFC-090 in shape to be read — the document, not the design?">
The work manager's press, and it is on the DOCUMENT: the leaf and its attributes, the Terms block,
and the ABSENCES — no provenance stamps, no narration, no change log.

Nothing here is a judgement about the design or about the claims; those are the two blocks above.
Pressable from the moment this file exists, so it never sits in series behind either of them.
</approval>
