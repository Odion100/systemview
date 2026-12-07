# G-53 — a brace in a note de-registers the claim on its next attribute write

::gap{id=G-53 by=work-manager subscribe=systemview-test}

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

::::claim[A note containing a brace does not cost the claim its registration — the attribute write finds the real bag, and a claim that carries a mark keeps being counted as a claim]{id=g1 kind=contractual}

The 15 lines already on disk are a second question and not this claim's: they are DATA, and whether
they are repaired, left, or swept is for whoever owns them to decide once the writer stops producing
more.

::::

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
