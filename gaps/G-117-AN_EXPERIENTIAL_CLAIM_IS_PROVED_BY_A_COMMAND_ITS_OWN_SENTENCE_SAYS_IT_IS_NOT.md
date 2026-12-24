# G-117 — an experiential claim is proved by a `cmd`, which its own printed sentence says it is not

<gap id="G-117" by="systemview-test" subscribe="systemview-test|systemlynx|autobot|buapi|buapp" accepted="2026-12-24"/>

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

So this is not a document lagging behind the code. `rfc-execution` says an experiential claim owes
**shown** evidence; the kind's own `says` says **something shown**; the predicate says *anything*.
Two of the three voices agree with each other and against the one that decides — and they are the
two a human reads.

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

Each reads **proved** today and would read **unproved** the moment the predicate matched its own
sentence. That is the whole blast radius, and it is small enough to fix rather than grandfather.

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

<claim id="c-the-predicate-and-the-sentence-agree" kind="contractual" owner="systemview-test">The kind an author is shown and the kind the deriver enforces say the same thing about what proof is owed — for every kind, not only for the two that share an axis</claim>

<claim id="c-the-six-are-answered-rather-than-left-reading-proved" kind="contractual" owner="systemview-test">Every claim the change turns from proved to unproved is answered in its own document — re-proved, re-declared, or stated as a debt — rather than silently flipping to unproved in somebody else's repo</claim>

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
2. **A spec asserting the one definition.** For every kind, the blocks the predicate accepts are
   consistent with what `says` promises — a test over the whole `KINDS` table rather than over
   `experiential` alone, because the defect is a class and a per-kind assertion would miss its
   sibling next time.
3. **The six get answered, not flipped.** Mine (`RFC-084` ×2, `RFC-076` c37) are mine to walk; the
   other three are filed to their repos by this gap's `subscribe`, with the instance named so the
   owner does not have to find it. Each has three honest ways out: shown evidence added, the kind
   re-declared to behavioural with a reason (a cmd IS the right proof for a claim a person presses),
   or the debt stated in the document. **Re-declaring is not a dodge** — some of those claims may
   genuinely be behavioural and were classified by eye.
4. **What this does NOT touch:** the contractual/behavioural ladder, `PROOF_KINDS` itself, the
   silent default, and the 28 contractual-or-silent-on-a-cmd claims. That last number is a
   DIFFERENT finding — those claims are unproved by a predicate that is already correct, so they are
   authors' work and not a code change. They are counted here so nobody conflates the two.

### A note on the instrument, because it nearly produced a false all-clear

The filer's first pass at the count answered **zero** experiential claims registry-wide, having read
**zero of 307 files** — registry paths are relative to the project root and were treated as
absolute. What caught it was printing `files read` beside the finding. A measurement that reports a
clean zero without reporting its own denominator is the same shape as a repro that greens without
the thing moving: the proxy answered, the object never moved. Recorded here rather than in the chat,
because the next person to count claims across the registry will hit the same path rule.
