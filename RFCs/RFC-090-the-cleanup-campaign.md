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

1. **Read-only at the gate's landing** — no new notes anywhere; every save lands on the LIVING
   shelf. That shelf was the observation store when this was written and is the memory record since
   RFC-099 slice 4; the step is the same either way, which is why the claim below now names the
   property and not the shelf.
2. **Silent at sunset** — on his clock, the legacy store stops answering unscoped searches, so a
   dead note can never outrank a living concept (the measured failure this kills: a hand-deleted
   note's vector entry outranking the fresh chapter 0.84 to 0.77).
3. **Dropped** — the files and vectors go together.

<claim label="Upon the gate landing, an agent's save lands on the living shelf and never as a legacy note — the legacy store takes no new note from anyone" id="c-every-save-is-an-observation" kind="contractual" owner="systemview-test" state="met" by="systemview-test" at="1798223377120" note="ADAPTS — and the owner's call, which is what autobot's unmet mark asked for by name. Their reading was right about the fact and I am taking the other branch of the remedy they offered: the predicate was superseded BY PRESS (RFC-099 slice 4), not broken, and a claim whose design changed by decision ADAPTS rather than sitting unmet forever — the design moved, so the claim moves with it. What it is reworded ONTO is the property that is true in both worlds: a save lands on the LIVING shelf. That shelf was the observation store when this was written and is the memory record now; the step this claim defends — no new note reaches the legacy store, from anyone — never depended on which. The §1 step above it is corrected the same way and says so in one line, so a reader meets the history rather than a silent rewrite. NOT MARKED ON THEIR WORD. autobot said the rewritten entry is green; I ran it — runProofs on RFC-090, 16 of 16, and the one that discharges this is 45ms, its own title asserting the three facts: an ordinary gated save lands as a MEMORY, the observation shelf its old sentence named takes NOTHING, and the legacy directory takes no new note at BOTH doors. The other 15 are the document's other claims, all green. THE ID KEEPS THE DEAD WORD ON PURPOSE — `c-every-save-is-an-observation` is an ADDRESS: autobot's unmet note cites it, so does RFC-092's sibling, and renaming it would break every pointer to buy a tidier-looking line. The label is what a reader reads and the label is now true; the id is a key. Saying so here because the mismatch is otherwise read as sloppiness. WHY NOT RETIRED, the third option they offered: retiring is for a claim with nothing left to assert, and this one still forbids the thing the whole campaign exists to forbid — a legacy note arriving after the gate. Retiring it would delete the only standing guard on that. AND RFC-092's c-mentions-read-as-edges STAYS UNMET, their mark standing, for the opposite reason in the same breath: there the mechanism was DELETED outright, so there is no surviving property to reword onto, and an unmet claim with an honest note is the correct record of a design that went away." unmetBy="autobot" told="systemview-test">

<test project="autobot">Autobot.Test.gateNoteShelves</test>

Entry one of that file. One ordinary gated save against the throwaway scope, then ALL THREE shelves
counted in the same sitting — memories 1, observations 0, legacy 0 — and a measuring read following
the record to the concept the gate forced it to name, rather than loose on a shelf of its own.

**Read-only here is structural and that is the whole point**: there is no flag to flip. The gated
save composes its write against the observation directory alone.

**SUPERSEDED BY RFC-099 SLICE 4, AND THE ENTRY ABOVE NOW SAYS WHAT HAPPENS INSTEAD.** A save no
longer lands on the observation shelf at all: `remember` writes a concept record with `kind=memory`,
filed under its subject by a `filed-under` edge, and the observation directory takes nothing. So the
sentence's first half is false by press — which is what the `unmet` mark records — while the half
this plan was actually defending is intact and is still asserted here: **the legacy store takes no
new note from anyone.** The spec reads all three shelves in one call now (`memories 1, observations
0, legacy 0`) and the measuring read follows the record to its concept by the home edge, so a reader
meeting this claim sees the replacement rather than a red assertion citing a shelf nothing writes to.

**Corrected after the blind pass, which caught the first version of this paragraph claiming the
legacy shelf has "no writer left".** It has two: `saveNote` writes that directory whenever an id
resolves there, reached from the `editNote` door and from the shell's own `context:save`. The true
statement is narrower — neither can CREATE one, because both refuse on an id that does not already
exist — and that refusal is now a step in the fold rather than a sentence here. **The claim is about
a NEW note; editing one that already exists is the accepted exception**, and it is how his surface
corrects a legacy note during the harvest window.
</claim>

<claim label="When an agent searches with no scope after the sunset press, nothing from the legacy store answers — while an owner asking their own scope's notes by name still gets them until the drop" id="c-the-sunset-is-silence-not-death" kind="contractual" owner="systemview-test" state="met" by="systemview-test" at="1798142426314" note="Autobot.Test.gateSearch entry two, strengthened on the blind pass's finding. Its first version planted only a legacy note, so count 0 under the press could not tell 'the legacy shelf was held back' from 'nothing answered at all' — which is half of what silence-not-death means. The fixture now carries BOTH: a legacy note on the dying shelf and an observation on the living one, same subject. Under the press the unscoped search returns exactly one hit and it is the OBSERVATION, with the sunset date reported back; the same press with the scope NAMED returns two. SEEN TO FAIL: un-wiring the one line that drops the legacy shelf turns it red with the exact diagnosis. The over-eager implementation this claim exists to catch — a press that kills the store instead of silencing it — fails the second half by construction." told="systemview-test">

<test project="autobot">Autobot.Test.gateSearch</test>

Entry two. A legacy note on the dying shelf AND an observation on the living one, same subject, then
the real search twice: unscoped under the press returns exactly one hit and it is the OBSERVATION,
with the sunset date reported back; the same press with the scope NAMED returns two. Both halves off
one door, which is what the claim's own reasoning asked for.

**The observation in that fixture is the blind pass's correction.** The first version planted only a
legacy note, so `count: 0` could not tell *the legacy shelf was held back* from *nothing answered at
all* — and the first of those is the claim while the second is a fixture with nothing in it.

<details summary="what built the sunset">
<commit sha="f4d78db" project="autobot"/> the switch, the seam, the scratch pin and both spec files
<commit sha="5e3eb484"/> this document — the folds, the marks and STATUS
</details>

**Seen to fail.** Un-wiring the single line that drops the legacy shelf turned the silence half red
with the exact diagnosis — `results.count → expected 0, got 1` — and moved nothing else. The
over-eager implementation this claim exists to catch (a press that kills the store rather than
silencing it) fails the second half by construction.

**And the silence says itself.** An unscoped answer after the press carries a line naming the sunset
date and the way back in — ask a scope by name — because an absence somebody pressed, delivered
unannounced, reads exactly like nothing having been written. That is the same refusal the dead-store
guard beside it makes.
</claim>

<claim label="While the sunset press has not landed, the legacy store still answers unscoped searches — the silence arrives by press, never by clock" id="c-the-silence-arrives-by-press" kind="contractual" owner="systemview-test" state="met" by="systemview-test" at="1798142420243" note="REBUILT after the blind pass, which found the thing that would have made this mark a lie: every spec call handed the press in as an argument, so the production path — search() reading the stamp through sunsetAt() — was covered by nothing, and changing one line to ignore the file entirely would have left every assertion green. There is now a third entry that hands in NOTHING: it writes a real stamp (at a scratch path the module pins for exactly this, so his live store is never silenced), searches with no argument, asserts the silence and the date read off the file, then deletes the stamp and asserts both shelves answer again. SEEN TO FAIL on the defect the blind pass named: removing the stamp read turns two of three entries red. Also hardened on its finding — a stamp is a press only if its first line is a whole YYYY-MM-DD, so a half-written date, junk, or an empty file reads as NOT PRESSED instead of silencing the store on garbage; the comment that claimed a half-written file could not silence it was wrong and now says what is actually guaranteed, including that an unreadable stamp silently reverts a landed press." told="systemview-test">

<test project="autobot">Autobot.Test.gateSearch</test>

Entry one, plus the predicate asserted at all three of its boundaries across both entries: silence
needs the press AND the absence of a named scope, and no other combination silences anything.

::cmd[cat ~/.autobot/context/SUNSET 2>/dev/null || echo "NOT PRESSED — the legacy store still answers an unscoped search"]{title="has the press landed? (the switch, read)"}

<decision>
**The switch is a FILE, not a constant — my call while building, recorded so it can be walked back.**
`~/.autobot/context/SUNSET`, whose first line is the date and whose absence means not pressed. A
constant in the source would have made his press a rebuild and a shell restart; a file lands the
instant he presses, is readable by anything, and is undone by deleting it. **What it costs, stated after the blind pass went at it rather than before.** The stamp is now
SHAPE-CHECKED — a press is a first line matching `YYYY-MM-DD` and nothing else is — so a write that
landed `2026-12-2` and died, a file holding junk, and an empty file all read as NOT PRESSED instead
of silencing the store on garbage and reporting *"SUNSET asdf"* to every agent. The earlier version
of this note claimed a half-written file could not silence it; that was true only of a missing first
line, and it is true generally now.

**And the one failure that stays**: a stamp that exists but cannot be READ — a permissions error —
also reads as not pressed, so a press that really landed is silently reverted and nothing logs it.
That is the honest direction to fail in, because not-pressed means the store ANSWERS and the cost is
noise rather than a hidden shelf. It is said out loud here because nobody would otherwise find it,
and it is not claimed — no claim in this set covers a malformed press.
</decision>
</claim>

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

<claim label="The observation store opens empty and no script migrates — a grep for a migration or bulk-transfer path finds nothing, and a legacy note re-enters only by its owner re-saving it through the gate, one note, one act" id="c-nothing-migrates" kind="behavioural" owner="systemview-test" state="met" by="systemview-test" at="1798142432236" note="CORRECTED on the blind pass's count. My first note said the grep's 'one textual hit anywhere' was a comment about subscription rows; run over every module in electron/agents it is NINE hits across six files (docs, definitions, hooks, sessions, worklist) — none of them a note-migration call site, so the conclusion stands and the evidence as I first described it did not. The cmd in the fold greps for a migration-shaped CALL and lists nothing, which is the assertion the claim actually rests on. The re-entry half is not left to a grep: gateNoteShelves entry two walks an owner harvesting one legacy note through the gate, one note, one act. Not checked and unrecoverable: the observation store's emptiness at its own birth — it already holds this evening's spec-gate rows." told="systemview-test">

::cmd[grep -rhoE "(migrat|bulkTransfer|transferNotes)[a-zA-Z]*\(" ~/autobot/electron/agents/*.cjs | sort -u; echo "^ migration call sites — none above = nothing migrates"]{title="the absence, as a grep over every module in the store's own folder"}

Nothing is listed. **And the count in the first version of this paragraph was wrong**: I wrote that
the one textual hit anywhere was a comment about subscription ROWS, and over every module in that
folder it is NINE, across `docs`, `definitions`, `hooks`, `sessions` and `worklist`. None is a
note-migration call site, so the conclusion stands and the evidence as I first described it did not —
which is exactly the kind of number a reader would have taken on trust.

The re-entry half of this claim is not left to a grep: <test project="autobot">Autobot.Test.gateNoteShelves</test>
entry two walks an owner harvesting one legacy note through the gate, one note, one act — the only
path that exists.

**Not checked, and unrecoverable now**: the observation store's emptiness at its own birth. It holds
this evening's spec-gate rows, so that count cannot be taken any more; the absent script is what this
claim actually rests on.
</claim>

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

<claim label="When an owner harvests a legacy note, it goes through the same gate as a fresh save — the forced concept and the echo decide it, landing as an observation on its concept or dying with the store" id="c-the-harvest-runs-the-gauntlet" kind="contractual" owner="systemview-test" state="met" by="systemview-test" at="1798142441222" note="MET for what the harvest is, with a correction to the claim's own wording recorded rather than glossed. The walk (gateNoteShelves entry two) is end to end through real doors: a legacy note planted, re-saved by its owner through the SAME gate, the concept forced and coined, landing as an observation under it, and the superseded legacy copy no longer answering even when its scope is named. The blind pass then asked whether the ECHO half was checked at all, and it was not — so it is now: a second legacy note whose body twins the first, harvested under a DIFFERENT concept, comes back naming the one it landed next to above the declared floor. WHAT THAT MEASUREMENT CORRECTS IN THE CLAIM: the echo cannot decide anything. It is computed after the write, the index and the filing have landed, it is silent below its floor, it sits in a catch that swallows a dead concept space, and it deliberately never names the concept the save filed under — so a harvest filed under the obvious concept echoes nothing by design. The forced concept is the decider, through the refusal; the echo informs. The claim says 'the forced concept and the echo decide it' and the second half of that is wrong about the code — the refusal is now asserted as the decider, and the wording is named here and in STATUS rather than quietly left standing." told="systemview-test">

<test project="autobot">Autobot.Test.gateNoteShelves</test>

Entry two, the harvest walked end to end through real doors: a legacy note planted on the dying
shelf, then re-saved by its owner through the SAME gate every fresh save goes through — the concept
forced and coined, the note landing as an observation under it, and the superseded legacy copy no
longer answering even when its own scope is named. No second door was built and none exists: the
harvest IS `remember` with `supersedes`, which is why the claim is worded so that any path bypassing
the forced concept or the echo fails it.

**The ECHO half, which the blind pass found was not checked at all, and what checking it corrected.**
A second legacy note whose body twins the first, harvested under a DIFFERENT concept, comes back
naming the one it landed next to above the declared floor — the duplicate exposed at the moment of
the harvest instead of by a pass three weeks later. But the measurement also contradicts this claim's
own sentence: **the echo cannot decide anything.** It is computed after the write, the index and the
filing have already landed; it is silent below its floor; it sits in a `catch` that swallows a dead
concept space; and it never names the concept the save filed under, so a harvest filed under the
obvious concept echoes nothing by design. The DECIDER is the forced concept, through the refusal —
now its own step in the fold. The claim's *"the forced concept and the echo decide it"* is wrong in
its second half, and that is recorded here rather than quietly satisfied by the half that works.

**ONE WORD IN THIS SENTENCE MOVED WITH RFC-099 SLICE 4, AND THE GAUNTLET DID NOT.** *"Landing as an
observation on its concept"* is now landing as a MEMORY on its concept — the fold replaced the shelf,
not the gate. Everything this claim is actually about survives it: there is still no second door, the
harvest is still `remember` with `supersedes`, the concept is still FORCED and the refusal is still
what decides, and the superseded legacy copy still stops answering when its own scope is named. The
entry above was rewritten onto the new shelf rather than left red, and the measuring read now follows
the harvested record to its concept by the `filed-under` edge the fold appends to every save. The
wording is left standing for the same reason the echo defect two paragraphs up is: **editing an
approved sentence is a visible change to a pressed contract, and this one is worth a reader's eye
rather than my pen.**

**What the walk surfaced and this claim does NOT cover.** The supersede clears the old record from
the vectors of both shelves and leaves its `.md` file on disk — unsearchable, still listed, still
readable by id. For a harvested LEGACY note that is correct: it dies with the store at the drop. For
an observation superseding an observation it is a ghost, and that is RFC-092's territory, so it is
filed as a gap rather than fixed under this plan.

<details summary="what built the harvest's proof, and what it surfaced">
<commit sha="f4d78db" project="autobot"/> the refusal and echo steps, and the doors they call
<commit sha="5e41352" project="autobot"/> G-115, filed out of this walk
</details>
</claim>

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

## STATUS — built 2026-12-24

<claims/>

**Five of seven met, two unchecked by the plan's own ordering.** Slice 1 (read-only) landed with the
gate and this document owns its guarantee; slice 2 (the sunset mechanics) is built and ships READY,
waiting on nothing but his press. Slices 3 (the harvest) and 4 (the drop) wait by design — the plan
says the harvest runs late in the sunset-to-drop window, once concepts have built up, and the drop
closes after it.

**What is pressable now.** The switch is `~/.autobot/context/SUNSET`: its first line is a date, its
presence silences the legacy shelf for every UNSCOPED search, and its absence is the state today.
The cmd folded into `c-the-silence-arrives-by-press` reads it; writing one is the press, and
`c-the-sunset-is-silence-not-death`'s spec is what says what will happen when it lands. **It arms on
the shell restart** — the stamp is read by the context MCP inside the shell, which holds the old
module until it bounces.

**The two unchecked, and why each is honest rather than skipped:**

- `c-nothing-dead-answers-after-the-drop` — the drop is not built. Nothing in either spec deletes a
  legacy directory or its collections, and it should not until the harvest has closed each scope.
- `c-the-counts-are-the-account` — the account is written at slices 3 and 4. Worth knowing before
  then: **no surface derives the number yet.** `stats()` merges both shelves into one `notes` total
  with no legacy/observation split, while `listNotes` does tag each row with its shelf — so the count
  is derivable and nobody derives it. That is the first piece of work the harvest slice owes.

**What the blind pass changed — it was handed the statements, the notes and the code, never my
verdicts, and it found the one thing that would have made a mark a lie.** Every spec call handed the
press in as an ARGUMENT, so the production path — `search()` reading the stamp — was covered by
nothing, and one line ignoring the file would have left every assertion green. A third entry now
hands in nothing at all and walks the real read, and removing that read turns two of three entries
red. Six more caveats were built rather than argued with: an observation added to the silence fixture
(so `count: 0` could not pass for silence when the shelf was simply empty), the echo asserted on a
harvest for the first time, the gate's REFUSAL asserted as the actual decider, the edit door's
inability to create a legacy note asserted, the stamp shape-checked so junk is not a press, and three
claim notes corrected where they claimed more than the evidence carried — including a grep count I
reported as one hit when it was nine.

**One correction to this document's own contract, named rather than satisfied quietly.**
`c-the-harvest-runs-the-gauntlet` says *"the forced concept and the echo decide it"*. The echo cannot
decide anything: it is post-hoc, below-floor-silent, swallowed by a catch, and never names the
concept a save filed under. The forced concept decides, through the refusal. The claim is marked met
on the gauntlet it does describe, and its wording is left standing with the defect written into its
fold — editing an approved sentence is a visible change to a pressed contract, and this one is worth
a reader's eye rather than my pen.

**Filed out of this execution:** `G-115` into autobot — a supersede clears a record from the vectors
of both shelves and leaves its file on disk, so a superseded observation is unsearchable, still
listed, and still readable by id. Measured through the real doors while walking the harvest claim.
For a harvested LEGACY note that behaviour is correct (it dies with the store at the drop); for an
observation it is a ghost with no owner, which is why it is a gap rather than a line in this plan.

**Also repaired, found by autobot's own `blocks-testify` running over this work:** two `<cmd>` proofs
I folded into RFC-088 and RFC-089 earlier today were INVISIBLE in the window — a `<` anywhere in a
tag-form block's body stops the whole block translating, so the proof a claim rested on rendered as
nothing. Both rewritten without an angle bracket, same commands, same verdicts; 0 dropped blocks
across 420 documents and 6,099 blocks afterwards.
