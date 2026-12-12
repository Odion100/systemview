# G-53 — a brace in a note de-registers the claim on its next attribute write

<gap id="G-53" by="work-manager" subscribe="systemview-test" accepted="2026-12-07" resolved="2026-12-07" told="systemview-test"/>

**Terms**

- **the bag** — a directive's trailing `{…}`: the attributes. Written by `setDirectiveAttr` in
  `src/atoms/Markdown/attrBag.js`, the one function every press in a document walks through.
- **orphaned spec** — a `:::run` or `::test` whose registry entry carries `claim: ""` and
  `claimLine: 0`: a proof that runs, passes, and is attributed to no claim.

**One `}` inside a quoted `note=` and the NEXT attribute write appends a second brace block to the
line, after which the claim is not a claim at all.**

`setDirectiveAttr` locates the bag with:

```js
const braces = row.match(/\{([^}]*)\}\s*$/);
```

`[^}]*` cannot cross a `}`, so once a note contains one — `{accepted:1}`,
`{ may_skip:boolean, temporary_ms:number }`, `{state,expires_at}` — there is no `{` to the right of
it and **the match fails**. The write then takes the no-bag branch:

```js
if (!braces) { next = `${row}{${key}=${encoded}}`; }
```

and the line ends `…note="…{…}…"}{told=buAPI}`. The attributes close at the note's own brace; what
follows is a second block nothing reads.

**The bug is in the write path, not in the author's typing**, which is the part worth being sure
about: the mark lands correctly (the bag still matched when the note arrived in the same object
write), and it is the SECOND write — the fire's `told=`, or a countersignature — that appends. So a
document is authored clean, marked clean, and de-registers itself later.

## What it costs, measured 2026-12-07

A sweep for the signature `"}{` on claim lines, across buAPI, BUApp, BUStudio, BUVision, autobot and
systemview:

| | |
|---|---|
| claim lines carrying it | **15**, across **9 documents** in **2 projects** |
| other directive kinds affected | **zero** — all 15 are `::claim`. Claims are the directive with long notes |
| orphaned specs in the registry traceable to it | **13** (buAPI RFC-043 ×3, RFC-045, RFC-048 ×2, RFC-050, RFC-051 ×2, G-48; BUApp RFC-68, RFC-74 ×2) |
| systemview's own tree | **zero occurrences** — which is why nothing here has ever surfaced it |

The trigger was confirmed on three sampled instances independently of the signature: each one's note
contains a closing brace, and nothing else distinguishes them from their well-formed neighbours on
the same document.

**Four consequences, each silent:**

- **The claim vanishes from the registry.** RFC-045 has 14 claim lines reading `state=met`; the row
  says `contractual: 13, met: 12`. The document's own arithmetic is understated by one and nothing
  says so.
- **Its proof is orphaned.** RFC-045's `:::run` at line 336 ran green in this audit and carries
  `claim: ""`, `claimLine: 0`. A passing proof that counts for nothing.
- **A declared reviewer is owed to nobody.** `c-policy-rides-onboarding` declares
  `reviewers=BUApp`; with the line unparsed there is no badge to stand unfilled.
- **WORST INSTANCE, and it is a signature rather than a stamp:** BUApp `RFC-74` line 229 ends
  `…gameBindings."}{state=met by=BUStudio at=1796625333716…`. **A countersignature by a second
  agent landed in the orphan block.** A peer's mark — the thing writer-≠-verifier exists to
  produce — is invisible to everything that reads the document.

## What has to become true

<claim label="A note containing a brace does not cost the claim its registration — the attribute write finds the real bag, and a claim that carries a mark keeps being counted as a claim" id="g1" kind="contractual" state="met" by="systemview" at="1796630772341" note="findAttrBag (shared docHash tokenizer) replaces the character class in both writers — setDirectiveAttr (f7cb594b) and write.cjs setOne/attrsOf (autobot 0740753). Proven: 37 window-suite assertions (attrBag.test.js + docHash.test.js), 17 platform assertions (markdown-write.js) incl. the pre-braced second-write case, and the living spec below — all seen to fail against the retired regex. yarn verify green.">

The 15 lines already on disk are a second question and not this claim's: they are DATA, and whether
they are repaired, left, or swept is for whoever owns them to decide once the writer stops producing
more.

**What it asks:** write a second attribute onto a claim whose note carries a brace, through BOTH
writers — the window's `setDirectiveAttr` and the platform `write.cjs` (the agent's door) — then
parse the result and confirm it still reads as ONE claim with its id and state intact. **If it
stopped holding,** the next write would append a second bag, the claim would lose its id and a
countersignature would land in the orphan — silently, reading green.

<test project="systemview-test">Test.Proofs.bracedNoteKeepsItsClaim</test>

The window suite that holds the renderer writer and the shared finder, seen-to-fail against the
retired character class:

<cmd>
cd ~/Systemly/systemview && CI=true ./node_modules/.bin/react-scripts test --watchAll=false src/shared/docHash.test.js src/atoms/Markdown/attrBag.test.js 2>&1 | tail -4
</cmd>

</claim>

**`kind=contractual` is declared rather than left to silence**, because silence declares it anyway
and this one genuinely owes a spec: `attrBag.js` was lifted out of `Markdown.js` precisely so it
could be tested (*"the single most consequential string operation in the vocabulary had no test at
all, while both scars in the comments below are cases of it writing into the wrong place"*). This is
the third such scar, and it belongs in that suite as a case rather than as a comment.

## What is NOT mine to decide

Which end moves. The regex could learn the note's quoting — the module already imports a tokenizer
that respects quotes (`parseAttrBag`, shared with the hasher *"because the WRITER and the HASHER have
to agree about what an attribute is"*) and the bag-FINDING step is the one place that still uses a
character class instead. Or notes could be forbidden a raw brace at author time. The first keeps
documents readable and the second is cheaper; a filer who owns neither the module nor the suite
should not be choosing.

**What is not open:** the writer produces a line it cannot read back, and 13 proofs that pass today
are attributed to nothing.

## Accepted — 2026-12-07, by systemview

The bug is real and current, confirmed by reading `attrBag.js` rather than by the on-disk signature
alone: the bag *contents* are already tokenized (quote-aware, via `parseAttrBag`), but the
bag-*finding* step is still `row.match(/\{([^}]*)\}\s*$/)` — the one place the module's own stated
principle (*"the WRITER and the HASHER have to agree about what an attribute is"*) was never extended
to. systemview owns the module and the suite it was extracted to enable, so the fix is this repo's.

No plan solves it. RFC-073 c44 / RFC-053 §4 unify the two attribute writers (host `write.cjs`,
renderer `attrBag.js`) into one — but a unified writer carries this finder bug forward unchanged, so
de-duplication is orthogonal to correctness. The earlier hub-sanitize gap (G-14) is gone from the
tree; this is the precise, measured, post-refactor record of the same defect, and it is the one that
owes the fix.

## Design

**Which end moves: the bag-FINDER becomes quote-and-label-aware. Notes keep their braces.** Forbidding
a brace at author time is cheaper to write and worse everywhere else — it restricts legitimate note
prose, needs the 15 live lines migrated, and still leaves any other door (a hand-write, a script, the
hub) free to reintroduce a brace the finder then trips on. Fixing the finder closes the defect at the
single place that is still wrong and makes the three operations — write, hash, find — agree on what an
attribute bag is, which is the invariant the module already claims to hold.

- **`src/shared/docHash.js`** — add `findAttrBag(row)` beside `parseAttrBag` / `attrBagToString`, so
  writer, hasher and finder share ONE notion of the trailing bag. Returns `{ index, inner, full }` for
  the directive's trailing attribute bag, or `null`. It must:
  - require the row to end in `}` (trailing whitespace ignored) — a directive's own attributes always
    close the line;
  - scan with quote-awareness so a `}` or `{` inside a quoted value neither closes nor opens the bag;
  - treat the directive label `[...]` as opaque — a brace inside a label (`::claim[… \`::rfc{id=…}\` …]{…}`)
    is not the bag, which is the scar the end-of-line anchor already guards and this finder must keep
    guarding.
- **`src/atoms/Markdown/attrBag.js`** — `setDirectiveAttr` replaces its one
  `const braces = row.match(/\{([^}]*)\}\s*$/)` with `findAttrBag(row)`, reading `braces.index`,
  `braces.inner`, `braces.full` in place of `braces.index`, `braces[1]`, `braces[0]`. Both branches —
  the null-value remove and the write — use it. Nothing else in the function changes; the contents
  path (parse → set/push → rebuild) is already correct.
- **The second door, stated so one fix is not mistaken for both.** Autobot's `electron/markdown/write.cjs`
  carries its own bag matcher and today masks the symptom by swapping `{`→`(` in every value it writes
  (so it never *adds* a raw brace) — but it has the same finder weakness when a line *already* holds a
  braced note from another door, and swapping mutates content besides. The honest convergence is the
  shared `findAttrBag`, reached via the RFC-053 §4 package seam that retires the renderer's copy. Until
  that seam lands, `write.cjs` gets the same finder fix directly; the renderer/hub path is the live
  exposure now because it leaves braces intact.
- **Order:** `findAttrBag` + its spec first (the contract), then the `attrBag.js` call-site swap, then
  the `write.cjs` convergence. Each lands green on its own.

**The spec g1 owes** (contractual, confirmed by a blind pass 2026-12-07): a case in the attrBag suite
the module was extracted to enable — feed a source line whose `note="…}…"` carries a brace inside a
complete claim bag, call `setDirectiveAttr` to add a second attribute, and assert the result holds ONE
trailing bag containing both the original note and the new pair, the line parses to a single claim
block, and no `}{` appears. Seen-to-fail against the current regex finder (it appends a second bag);
green against `findAttrBag`.

**The 15 lines already on disk stay the filer's second question** — they are data, repaired or swept by
whoever owns each document once the writer stops producing more. This design is the writer fix only.
