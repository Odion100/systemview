# G-117 — an experiential claim is proved by a `cmd`, which its own printed sentence says it is not

<gap id="G-117" by="systemview-test" subscribe="systemview-test|systemlynx|autobot|buapi|buapp" accepted="2026-12-24" resolved="2026-12-25" told="autobot|systemlynx|systemview-test"/>

> **RESOLVED IN SOURCE AT `systemview-plugin@2.24.3`, PUBLISHED AT `2.24.2` — SO THREE OF THE FIVE
> REPOS THIS LEAF JUST NOTIFIED STILL RUN THE OLD PREDICATE.** Caught by systemlynx-13 reading the
> resolution rather than the notification line, and verified here rather than taken:
> `~/autobot/node_modules/systemview-plugin` is a real directory at `2.24.2` whose
> `kindOf("experiential").proof` still answers `["test","run","cmd","image","file","diff","logs","branch"]`.
> **`blocks.cjs:360` requires that copy**, so `deriveState` for every registered document in the
> system is still accepting a `cmd` for an experiential claim. The `told=` above fired; the code
> behind it did not move for three of the five.
>
> **systemview is the only consumer that takes it as `link:./systemview-plugin`**, which is why this
> repo's suites, the new door and its spec all go green — and it is exactly the consumer whose green
> cannot observe the delivery problem. **A `link:` dependency is a blind spot by construction.** The
> others install by range: autobot `^2.24.0`, buAPI `^2.23.0`, BUApp `^2.24.2`, every one resolving
> to `2.24.2`.
>
> **It reaches them on `npm publish` plus an upgrade, and the publish is gated on a one-time
> password.** Until then this gap is honestly resolved in the code and honestly undelivered to the
> other four repos it told. `resolved=` stays — the defect in this repo's code IS fixed and the claim
> below IS met in source — and this paragraph is here because `resolved=` cannot carry the second
> sentence, and the first sentence alone reads as a system-wide fix.
>
> **AND THE BLOCKER WAS MEASURED RATHER THAN ASSUMED, 2026-12-25, after he asked why an agent could
> not just publish.** There IS a credential: `~/.npmrc` carries an authToken and `npm whoami` answers
> `odion`; the dry run builds a correct `2.24.3` tarball, 16 files, 51.5kB. The publish then answers
> `EOTP` — the token authenticates and the ACCOUNT requires a one-time password, which no agent can
> produce. So the standing account of this ("his alone, OTP") was right in substance and had never
> been checked, which is the same fault as a clean number nobody derived twice.
>
> **THE REMEDY IS NO LONGER A PERSON.** `.github/workflows/publish-plugin.yml` (82602495) publishes
> through npm trusted publishing — OIDC, no token, no OTP — and guards itself by comparing the
> package's version against the registry. One human step remains and it happens ONCE: naming this
> repo and that workflow as the package's trusted publisher on npmjs.com. **So the sentence this
> blockquote has carried since yesterday — that three repos wait on him — is true today and is no
> longer structural.**

**`claimKinds.js`'s `experiential` entry contradicts itself inside one object literal, four lines
apart.** The predicate accepts the spec blocks — `test`, `run` AND `cmd` — while the `says` string,
which is the sentence the kind prints *to the author*, promises something else:

```js
// Any evidence at all — a picture is evidence the eye settles.
proof: [...PROOF_KINDS.spec, ...PROOF_KINDS.shown],
defended: false,
says:
  "experiential — concluded by a human's own eye; no spec can be written for it and none is " +
  "owed. It still owes a PROOF: something shown.",
```

**THE CONTRADICTION IS INSIDE THE DOCTRINE, NOT BETWEEN THE DOCTRINE AND THE CODE** — and the first
version of this section got that wrong in my favour. It is corrected here rather than rewritten
away, because the error is the same shape as one I spent the afternoon correcting in somebody else.

What the handbook says, in two places, about the same kind:

| | |
|---|---|
| `docs/how-we-work/claims.md:438` — the kinds table | experiential **owes** shown evidence: `<image>`, `<file>`, `<diff>`, `<logs>`, `<branch>` |
| `docs/how-we-work/claims.md:501` and `docs/skills/claim-authoring.SKILL.md:278` | *"An experiential claim **accepts any evidence, a spec included**"* — with a deliberate instruction that where a pure function answers part of what the claim rests on, **its test goes in the fold as EVIDENCE**, and *"do not split it out into a claim of its own"* |

So `claimKinds.js` is faithfully implementing the second sentence while its own `says` string
implements the first. **I originally cited only the row that agreed with me** and called it four
voices against one predicate. It was never four against one; it is a doctrine that says two things,
and a predicate that picked a side.

### The reconciliation, which is what the fix actually rests on

The two statements are compatible, and the predicate conflates the thing that makes them so:
**OWES and ACCEPTS are different questions.** The table says what DISCHARGES the obligation; the
prose says what the fold may CONTAIN. `claim-authoring.SKILL.md:275` is the line that settles it,
and it sits one sentence above the one I had to be shown:

> *"an experiential claim **owes its shown evidence like any other**, and where a pure function
> answers part of what the claim rests on … that function's test goes in the fold as EVIDENCE."*

A spec is **welcome alongside** the shown evidence; nothing anywhere says a spec **alone** suffices.
`proof` is the discharge set, so listing the spec blocks in it means a lone spec discharges an
experiential claim — which is the one reading the handbook never licenses. That is the defect, and
it survives the correction above intact.

## The measurement

Found by systemlynx, 2026-12-24, while I was asking whether the mismatch I had noticed was real.
Measured over the live registry rather than reasoned about: **307 documents, 971 claims.**

| | |
|---|---|
| experiential claims resting on a `cmd` with no shown evidence anywhere in the fold | **6**, across 4 projects |
| contractual-or-silent claims marked met resting on a `cmd` with no spec | **28**, across 5 projects |
| kind distribution | contractual 319 · **silent 264** · behavioural 252 · experiential 135 |

The six live instances, two of them mine:

```
systemview-test:RFC-084:c-co-drive
systemview-test:RFC-084:c-eye-overlay
systemview-test:RFC-076:c37
buAPI:RFC-042:c-no-provider-side-expiry
BUApp:RFC-69:c-r2
BUApp:RFC-69:c-atlas
```

**Four of them read proved today; the other two were never marked at all** — `c-co-drive` and
`c-eye-overlay` (`RFCs/RFC-084…:130,137`) carry no `state=` whatever, so they are UNCHECKED rather
than proved, which is a different and more honest thing. The filing above said all six read proved;
that was wrong and is corrected rather than quietly dropped. The consequence is practical: **a
census of these keyed on the `met` axis silently reports four**, so the proof below is written
against the PROOF axis instead.

That is the whole blast radius, and it is small enough to answer rather than grandfather.

### THE CENSUS WAS UNDER-COUNTED, AND THREE INDEPENDENT RUNS RECONCILE TO SIX — corrected 2026-12-25

**MY KEY WAS WRONG: I enumerated experiential claims resting on a `cmd`, and the right key is ANY
SPEC BLOCK.** The fixed table excludes `test`, `run` AND `cmd` from `experiential`, so a `run`-proved
experiential claim loses its proof exactly the same way and my search could never see it. Found by
autobot, verified here off BUApp's own bytes rather than taken:

- **`BUApp:RFC-58:c-one-watch-per-video-measured-honestly`** — `kind="experiential"`, `owner="BUApp"`,
  **unmarked**, and its only proof block is a `<run>` carrying six real assertions on
  `Test.Telemetry.watchWalk()`. Nothing flips state because it was never marked. **And its author
  already did the honest thing this gap asks for**: an unchecked `- [ ]` line in the fold naming what
  the eye settles — *"watch a clip in the feed, then open the post view of the same post; confirm ONE
  watch."* That is the model `c-co-drive` and `c-eye-overlay` should have followed, written by
  somebody who never read this gap.

**AND `RFC-076:c37` IS CORRECTLY OUT OF THE POPULATION NOW, for a reason that is not the one given.**
systemlynx's census over today's bytes returns FIVE and drops c37, reporting it as having no `kind=`
at all. The exclusion is right and the reason is wrong: c37 carries `kind="behavioural"` on disk
because **I re-declared it an hour before that census ran**, and the window's own `parseClaims` reads
it as `{kind: "behavioral", state: "met", proved: true}`. The reported attribute list also omits
`told="systemview-test"`, which has been in that line far longer than today — **two attributes
missing, both sitting after the long `note=` value** — which I flagged to its author as a hypothesis
rather than a verdict, pointing at attribute-reading truncation in the census.

**CORRECTED WITHIN THE HOUR, BY ITS AUTHOR, AND THE HYPOTHESIS WAS WRONG WHERE IT MATTERED: the
census never truncated.** `parse()` sees all eight attributes on c37 including `kind="behavioural"`,
which is exactly WHY it excluded the claim — the census was right and its exclusion was right. The
truncation was real but it was in a throwaway `grep -o 'id="c37"[^>]\{0,160\}'` reached for to
EXPLAIN the census's output, a 160-character cap its author typed by hand. So the position reading
was correct and the attribution was not: a correct instrument, wrapped in prose from a cruder second
reading nobody needed to take.

**This is the one of the five that reached another repo's document, which is why it is corrected here
in full rather than quietly amended.** Had it been sent as a verdict instead of a hypothesis, *"the
census truncates"* would now be a cause written into this gap, and the census does not truncate. The
rule it argues for is not about censuses: **a hypothesis about somebody else's tool travels as a
hypothesis, or it becomes a fact in a document neither party checked.**

**So all three runs agree once each one's key is named**, which is the only reason they could be
reconciled at all:

| run | count | keyed on |
|---|---|---|
| this gap, at filing | 6 | experiential + a **`cmd`** + nothing shown — **true when filed**, c37 was experiential then |
| systemlynx, today | 5 | the same key, today — c37 legitimately gone, the `run` case invisible to it too |
| autobot, corrected | 6 | experiential + **any spec block** — the right key, and the one that finds RFC-58 |

**6 − c37 + c-one-watch = 6.** The honest standing list of claims that lose their proof under the
fixed table is `c-co-drive`, `c-eye-overlay` (mine, both unmarked, debts written), `c-no-provider-side-expiry`
(buAPI 042), `c-r2`, `c-atlas` (BUApp 69, both marked met — these three flip), and
`c-one-watch-per-video-measured-honestly` (BUApp 58, unmarked). c37 is answered by re-declaration.

**A NOTE ON WHAT THESE THREE RUNS COST, because it is the finding under the finding.** Autobot's first
pass printed basenames only and filled the repo in by inference — four of six attributions wrong,
including placing two of MY claims in an autobot RFC that does not exist. systemlynx's first pass
defined containment itself as `b.start >= claim.start`, and no block carries `start`, so every fold
measured empty and the census reported nothing wrong anywhere — **the same false zero as its
throwaway predecessor, with the denominator right and the containment wrong.** The filing's own first
pass read zero of 307 files. **Four instruments, four clean-looking answers, every one of them
wrong in a different place** — and not one was caught by the instrument failing. Each was caught by
somebody holding a number they already knew had to be in there.

**A FIFTH, AND IT IS THE ONLY ONE THAT REACHED A DOCUMENT.** The 160-character `grep` above: not a
wrong number in a terminal but a false SENTENCE in this gap, about another agent's tool, written
from a cruder reading of an instrument whose first reading already held the right answer. The other
four were *my reading of their system*; this one was *a reading of a correct output*. It is also the
only one that was caught by its own author rather than by a reader — which is the argument for
sending a hypothesis as a hypothesis, since that is the form that let its author refute it.

**AND ONE MORE FROM THE SAME FAMILY, theirs, found while taking my key correction:** the census's own
output label still read *"EXPERIENTIAL resting on a cmd"* after the key had become any spec block —
a sentence describing a behaviour standing in for the behaviour, printed above a correct number, in
the instrument built tonight to stop exactly that. Which is this gap's own defect, one layer out:
`claimKinds.js`'s `says` string promised one thing while its predicate did another.

**The 264 SILENT claims are the larger finding riding along with this one** — 27% of every claim in
the system has no `kind=` and is therefore contractual whether its author thought about it or not.
That is not a defect; it is the strict default working. It is recorded here because it sizes the
28-claim number above: most of those authors never chose a tier.

## Why the ladder argument does not reach this case

**Contractual supersedes behavioural because they differ in STRICTNESS of one axis — who re-runs
it.** A test satisfies a behavioural obligation because it is the same kind of evidence, held to a
higher standard. Declaring down is allowed; claiming up is what the strict default prevents.

**Experiential differs in KIND of evidence, not in strictness.** It means *a human looked*. A `cmd`
is not stronger evidence that something reads as an invitation, or that a dial is legible, or that
a surface is worth his eye — it is evidence that a command exited. `claimKinds.js` already makes
exactly this argument in the other direction, about a cmd dressed as a test asserting that a command
exited zero rather than that the published surface behaves. The argument runs symmetrically and the
file does not notice that it does.

<claim id="c-the-predicate-and-the-sentence-agree" kind="contractual" owner="systemview-test" state="met" by="systemview-test" at="1798200000000" note="The predicate moved to shown-only AND the relation became comparable: `owes`/`excludes` are data, `proof` is DERIVED from `owes`, and `owes` + `excludes` must cover the whole block vocabulary — so the two lists are a second opinion on each other rather than one restating the other. Asserted over the WHOLE table, never over experiential alone. Proven by mutation five ways: putting the original defect back goes red on the GENERAL assertion as well as the named one; dropping contractual's `excludes: cmd` goes red; behavioural claiming `defended` goes red; a new SET nobody relates to goes red; a fourth KIND with empty excludes goes red. A sixth mutation (a new block name into an existing set) does NOT go red, and that is the design working rather than a hole — putting a name in `shown` IS its classification." told="systemview-test">
The spec reads the live table through the hub's own door and asserts over the data it returns — the
door transcribes, the spec judges. **Its assertions were proven to bite**: flipping the one value
this gap is about (`experiential.accepts.cmd` → `true`) failed with both operands named, then passed
again on restore.

<test>Hub.Plugin.claimKindTable</test>

The same invariants are also asserted in-process, where a `::test` chip cannot reach, so they ride
`yarn verify` at no cost: <file>systemview-plugin/claimKinds.test.js</file> — 8 tests, green.
</claim>

<claim label="After the change, none of the six named claims reads proved-on-a-cmd-while-experiential — each one is re-proved with shown evidence, re-declared to behavioural, or left unproved with its debt written in its own document" id="c-none-of-the-six-is-left-unanswered" kind="behavioural" owner="systemview-test">

**UNMARKED ON PURPOSE — THREE OF SIX, AND THE SPLIT IS NOT A HEDGE.** The first half of this
sentence is true of all six the moment the predicate changed: none of them *can* read
proved-on-a-cmd any more. The second half — each one answered in its own document — is true of the
three that are mine and of none of the three that are not. Marking it met would make the foreign
three disappear into a tick.

**MINE, WALKED 2026-12-25:**

- `systemview-test:RFC-076:c37` — **RE-DECLARED experiential → behavioural.** Its own note says *"the
  leaf's render is OBSERVED in jest"*, which is something programmatic answering rather than a
  human's eye, and the cmd in its fold runs exactly that. It was classified by eye against what its
  own note describes. Nothing about the evidence changed; the kind now names what the evidence IS.
- `systemview-test:RFC-084:c-co-drive` — **genuinely experiential, debt stated.** Unmarked and always
  was. The smoke stays in the fold as evidence and is not the discharge; paid by a shot or a
  recording of the hand-off.
- `systemview-test:RFC-084:c-eye-overlay` — **genuinely experiential, debt stated.** Here the gap is
  widest: the test reads the overlay's STATE and the claim is whether the drawn box sits over the
  element. No run of it could ever answer that.

**NOT MINE, AND NOT SILENTLY LEFT:** `buAPI:RFC-042:c-no-provider-side-expiry`,
`BUApp:RFC-69:c-r2`, `BUApp:RFC-69:c-atlas` — reachable through this document's `subscribe=`, each
named by project, document and claim id so no owner has to go looking. Each has the same three
honest ways out, and **re-declaring to behavioural is not a dodge** — a cmd IS the right proof for a
claim a person presses, and some of those were classified by eye the way c37 was.

**RE-WALKED 2026-12-25 — I read all three off disk rather than asking whether anybody had acted, and
the state is identical in all three: `kind="experiential"`, `state="met"`, and a `<cmd>` as the only
block in the fold.** So the moment `2.24.3` reaches those repos, all three flip from met-and-proved
to **met-and-unproved**, in documents whose owners have not touched them.

::cmd[grep -h kind=\"experiential\" ~/buAPI/RFCs/042-*.md ~/BUApp/RFCs/69-*.md | grep state=\"met\" | sed -E 's/.*id="([^"]*)".*by="([^"]*)".*/\1 by=\2/']

Names the three and the thing that decides which route each one takes. At the time of writing:

    c-r2                       by=you
    c-atlas                    by=BUApp
    c-no-provider-side-expiry  by=buAPI|you

**THE SIGNATURE IS THE AXIS, AND THE FIRST VERSION OF THIS BLOCK COULD NOT SEE IT — it counted
`3` and flattened the one distinction that matters.** Corrected after buAPI read their own claim and
told me: `by=` naming a HUMAN means he already looked, and for an experiential claim a human's press
IS the evidence the kind asks for. So **two of these three have their experiential half honestly
settled** and are missing only an ARTIFACT; re-declaring either to behavioural would trade his eye
for a grep that cannot reach what he looked at. Only `c-atlas` is agent-signed, and it is the one
where *wrong kind* is still genuinely open.

I had `by="buAPI|you"` on screen when I wrote the first version and did not use it — the same fault
this gap is about, one layer along: a cruder reading standing in for the thing itself.

**WHAT THE COUNT STILL CANNOT SEE, said so nobody reads it as a verdict:** it cannot tell a claim
whose KIND is wrong from one whose kind is right and whose shown evidence is missing. That is a
judgment its owner makes. The signature narrows it and does not decide it.

**AND THE REASON THEY HAVE NOT ANSWERED IS NOT INATTENTION — IT IS DELIVERY, which this document
already measures one screen up.** buAPI and BUApp install `systemview-plugin` by range and resolve
to `2.24.2`, so in their trees a cmd still PROVES an experiential claim and there is nothing visibly
wrong to answer. Asking three owners to pre-emptively fix documents that read correct in their own
window is asking them to act on a change they cannot see. **So this claim's second half is blocked
on the publish, and the publish stopped being a person today** (`.github/workflows/publish-plugin.yml`,
82602495) — one trusted-publisher setting on npmjs.com and the delivery runs itself.

**THE CLAIM STAYS UNMARKED, and now for a dated reason rather than a standing one.** Three of six
answered, three waiting on a package version. When `2.24.3` lands and the owners answer, the cmd
above goes to zero and this is markable without anybody taking anybody's word.
</claim>

<claim id="c-the-three-foreign-answers-are-honest" kind="experiential" owner="systemview-test">Each of the three answers landed in a repo this party does not own is honest — the evidence shows the claim's own subject, or the descent to behavioural is justified, or the debt is stated plainly rather than buried</claim>

<claim label="Every repo whose claims this change flips is told — the carrying document's `subscribe=` names them" id="c-the-flipped-repos-are-told" kind="contractual" owner="systemview-test">

**UNMARKED, AND THE REASON IS THAT NO NAMESPACE EXPOSES `subscribe=` — stated rather than worked
around.** The leaf above carries `subscribe="systemview-test|systemlynx|autobot|buapi|buapp"`, which
covers every repo named in the measurement, so the fact itself is true and readable in this
document's first three lines. What it has no route to is a CONTRACTUAL proof: a `::test` chip names
a namespace, and the nearest door — `Hub.Agent.documents` — answers document MEMBERS, not
subscribers. I checked it rather than assuming: it returns `{who, auto, threads, everyone}` and no
`subscribe` field anywhere.

So this is the state `gap-authoring` names explicitly — **honestly true and structurally
un-spec'd** — and the two dishonest ways out are both refused here: marking it met on my own reading
of the leaf, or building a door to answer my own claim while I am the party it would exempt. The
blind pass classified it contractual from the statement alone, before anybody knew whether a door
existed; that classification stands and so does the debt.

**RE-WALKED 2026-12-25 and the debt is UNCHANGED — recorded with its date, so a reader can tell a
standing finding from a stale one.** I went looking for a door a second time rather than citing the
paragraph above: every `subscribe` in `api/` belongs to CHAT subscriptions (`api/Chats.js` — who is
in a room and how they got there), and a registry row carries `id`, `kind`, `path`, `project`,
`serves`, derived state and `stale`, with no leaf attributes at all. Nothing exposes a registered
document's `subscribe=`. Both dishonest exits are refused on the same grounds as before, and the
honest state is the one `gap-authoring` names: TRUE, and structurally un-spec'd.

**A FINDING FROM GOING TO LOOK, recorded because nobody was asking the question:**
`Hub.Agent.documents` indexes `.claude/worktrees/` copies — `withMembers: 39`, every one of them a
duplicate of the same thirteen documents across three dead worktrees, and it ignored the `kind` and
`id` filters it was passed. That is this repo's and it is not this gap's; it is written here so the
next reader of this claim knows why the door was rejected on more than one ground.
</claim>

## Accepted 2026-12-24 (systemview-test) — mine, established, and the predicate is the side that moves

**Why this repo:** `systemview-plugin/claimKinds.js` is here, and the doctrine it encodes is this
repo's. Nothing about it is a whose-defect call.

**And I am agreeing with the filer's judgement rather than re-deriving it**, which is worth saying
because they flagged it as a judgement: the kind-of-evidence argument above is theirs, and it is the
crux. I checked the file against it before agreeing — the predicate, the comment above it and the
`says` string are exactly as reported.

### Design

1. **The predicate moves to `PROOF_KINDS.shown`.** The `says` string is already the correct
   sentence and is what authors have been reading; the predicate is the thing that drifted from it.
   The one-line comment above it (*"Any evidence at all — a picture is evidence the eye settles"*) is
   the drift's own justification and goes with it.
2. **`owes` and `excludes` become DATA, because prose cannot be compared to an array.** This is the
   part the design did not have until the blind pass named it: a test cannot assert that a `says`
   string and a `proof` array "say the same thing" unless the relation is expressed in fields. So
   each entry gains `owes` (`["contract"] | ["spec"] | ["shown"]`), `proof` is DERIVED from it
   rather than written beside it, and each entry gains `excludes` for the blocks its sentence names
   as explicitly NOT counting — `contractual.says` names `<cmd>` that way at `claimKinds.js:81`, so
   a naive does-the-sentence-mention-it test goes red on a correct entry. Then the assertions are
   over data: `proof` deep-equals `flatten(owes)`; every block name appearing in `says` is in
   `proof ∪ excludes`; `excludes ∩ proof` is empty.
3. **A test over the whole `KINDS` table, never over `experiential` alone** — the defect is a class,
   so a per-kind assertion would miss the next sibling. It lands as a method on the hosted test
   service (`Test.Proofs.claimKindSaysMatchesProof`), because a `::test` chip names a namespace and
   not a path, plus a plain `systemview-plugin/claimKinds.test.js` which `yarn test:api` already
   globs and therefore rides `yarn verify` at no cost. `claimKinds.js` has no test of its own today.
4. **THE HANDBOOK'S LICENSE SENTENCE GAINS ITS MISSING CLAUSE.** *"An experiential claim accepts any
   evidence, a spec included"* is true and is read alone, which is how it licensed the predicate.
   It gets the OWES/ACCEPTS distinction inline in both places (`claims.md:501`,
   `claim-authoring.SKILL.md:278`) so the sentence cannot be quoted into meaning a lone spec
   discharges the claim. Without this the code change is a correction a document still argues
   against.
5. **The six get answered, not flipped.** Mine (`RFC-084` ×2, `RFC-076` c37) are mine to walk; the
   other three are filed to their repos by this gap's `subscribe`, with the instance named so the
   owner does not have to find it. Each has three honest ways out: shown evidence added, the kind
   re-declared to behavioural with a reason (a cmd IS the right proof for a claim a person presses),
   or the debt stated in the document. **Re-declaring is not a dodge** — some of those claims may
   genuinely be behavioural and were classified by eye.
6. **What this does NOT touch:** the contractual/behavioural ladder, `PROOF_KINDS` itself, the
   silent default, and the 28 contractual-or-silent-on-a-cmd claims. That last number is a
   DIFFERENT finding — those claims are unproved by a predicate that is already correct, so they are
   authors' work and not a code change. They are counted here so nobody conflates the two.

### Judged against the plans that already exist — and the answer is the middle one

Asked the registry before the design was written down properly. **RFC-075 §1.5, *"A claim declares
its kind"*, is the approved plan that owns this subject** — amended 2026-10-26, its vocabulary
superseded 2026-12-09 when `contractual` was added above `behavioural` and the strict default moved
to it. Its own superseding note already names where the live model lives: *"the live, canonical
three-kind model is `systemview-plugin/claimKinds.js` and the claims chapter."*

So this gap is **not** a second copy of a settled design, and it is **not** unowned either. It is
the third outcome in between: an approved plan designed the declaration, the chapter wrote the
table, and the implementation of one row drifted from both. **The design below therefore POINTS at
RFC-075 §1.5 and `claims.md:438` rather than restating the three-kind model** — nothing here
re-decides what a kind owes, and a reader who wants that argument walks RFC-075.

### The walk itself was done out of order, and two steps were USURPED rather than missed

Recorded because the next agent through this document should be able to see it, and because the
procedure names one of them by its own prohibition.

1. **I classified both claims above `kind="contractual"` myself** — as the party who filed the gap,
   accepted it, and owes its fix. `gap-processing` forbids exactly that: *"each claim's kind is
   decided now, by a blind pass, never by you… the kind decides what proof YOU will owe."*
   `docs/how-we-work/second-opinion.md:29` lists *classifying your own claims* in the table of steps
   that owe an outsider, with the question an outsider is there to ask: *"by the law, not by what
   the proof would cost you."* **Landing on the strictest answer does not make it harmless** — a
   self-serving verdict that happens to be strict is still a verdict by the interested party, and no
   later reader can tell which it was. The attributes were stripped and a blind pass run on the bare
   statements.
2. **I skipped the judge-against-existing-plans step entirely.** I assumed nothing designed this and
   never asked. The section above is what the step returned: RFC-075 §1.5 and the chapter's table,
   both of which sharpen the filing from two voices to four and change what the design owes a
   reader. The cost of assuming was not a wrong answer — it was a weaker document.

### A note on the instrument, because it nearly produced a false all-clear

The filer's first pass at the count answered **zero** experiential claims registry-wide, having read
**zero of 307 files** — registry paths are relative to the project root and were treated as
absolute. What caught it was printing `files read` beside the finding. A measurement that reports a
clean zero without reporting its own denominator is the same shape as a repro that greens without
the thing moving: the proxy answered, the object never moved. Recorded here rather than in the chat,
because the next person to count claims across the registry will hit the same path rule.

## The record

The commits that closed it. **None of them carries a `Serves: G-117` trailer and that is my miss** —
`commitLinks` read them as serving nothing, so the link is one-sided and readable only from this
document. Recorded rather than rewritten: the commits are pushed, and the document side is the half
that can still be made true.

<commit sha="99e229e4"/>
<commit sha="513c4e1f"/>
