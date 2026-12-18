<report id="Every block renders inline" as="account" retain="30d"/>

# Every block renders inline — a chip, not raw source

**What was asked**, twice, in his words: *"there should be an inline. for. All interactive
markdowns, like there's a way that they render in line… If they're placed in line. That's how a lot
of them just break too. So I kind of think every markdown should render in line somehow."* And the
other half of the same message: *"I don't know if you could force that with embeddings, you should
be able to, or with a link, something that makes it a link or embedding definitively."*

## What was actually wrong — measured before anything was written

Fifty-eight registered block names. **Four** had an inline form. Run against the real translator:

```
Try <help>markdown</help> for the topic.                      → UNCHANGED, lands as source
The record is <commit sha="93b970e0"/> and it landed.          → UNCHANGED
See <test>TestService.CLI.probe</test> for the proof.          → UNCHANGED
Read <file src="x.js"/> now.                                   → UNCHANGED (self-closing, no label)
```

No error chip, no refusal, nothing reported — the author sees their own tag sitting in the prose and
cannot tell whether the engine is broken or they are. And `help` and `diff` sat in the chat's
`REF_BLOCKS` map where `LINKISH` (`:(report|file|ns|ui)\[…\]`) could never reach either of them, so
two chips the chat believed it had were dead.

## The shape of the fix

<file src="src/atoms/Markdown/inlineBlock.js">the seam</file> is read by three callers that must not
disagree — the document renderer, the chat's own parser, and the speech path. `INLINE_OWN` is the
four whose component *is* the chip (`ns`, `file`, `ui`, `help` — those navigate); every other name
draws the generic `InlineChip`: the block's name beside what it points at, inert, its title saying
the block has a fuller form on a line of its own. `identOf` is where a chip with no label gets its
text, which is what makes a self-closing tag mid-sentence translatable at all.

`render="link"` / `render="embed"` is the forced reading, read by the RENDERER so it works in both
spellings from either position.

<decision label="The old refusal was sound, and its PREMISE is what changed" id="d1" owner="systemview-test" state="decided" chose="widen the renderer" over="keep narrowing the grammar">
Six days ago the same bug was fixed the other way: the grammar was NARROWED to four names, so
anything else stayed a visible tag. Its reasoning was A JAM STAYS VISIBLE — raw `<commit/>` tells
the author what went wrong where `:commit{…}` tells them nothing — and that is true of a directive
**nothing renders**. It was never an argument against building the thing that renders one.

Narrowing is the cheap move and it leaves the hole: it stopped raw directives reaching the page and
left fifty-four names with no inline reading at all, which is the state he was complaining about.
So the three assertions that pinned that refusal are REWRITTEN in both repos — reasons included,
not expectations flipped — because an assertion carrying its old reason beside a new expectation is
a test that lies about why it exists.
</decision>

<decision label="`render=`, not `as=`, and not a bare boolean" id="d2" owner="systemview-test" state="decided" chose="render=link|embed" over="as=link|embed">
`as=` is already the report's kind (`<report as="planning"/>`). One attribute meaning two things is
how a reader ends up guessing, and the collision would only bite on the document where both are
legal. A valueless boolean (`<file src="x" link/>`) was the other candidate and was dropped: the
directive bag's reading of bare keys is not something to lean a new grammar feature on.
</decision>

## The round trip, which is where this could have gone wrong quietly

With every name converting, a one-colon directive **alone on its line** settles to a tag the forward
pass reads as the LEAF — so a save would have promoted a chip into a full block, silently, on
documents nobody edited. The settle writes `render="link"` onto exactly that case and nothing else:
mid-sentence position already answers, and at an indent a leaf does not parse at all. Proven as a
fixed point, both repos.

## Three readers went with it — each found by measuring, not by reasoning

| | |
|---|---|
| the speech path | read the labelless chip aloud as raw source (*"The record is:commit{sha=93b970e0…"*), then, after the first fix, as **nothing** (*"Read now."*). The fourth copy of the G-53 family |
| `api/commitLinks.js` | matched a record at two colons only, so a `<commit/>` folded inside a one-line `<details>` stopped being read the moment it began translating. The rule that survived both fixes: position decides how a record RENDERS, never whether it COUNTS |
| the links panel | fell back to `ReportLink` for an unknown kind — with every name now arriving, a commit would have been drawn as a report |

## And I looked at it

<file src="tools/look-markdown.mjs">the instrument</file> bundles the Markdown atom on its own,
renders it in real headless Chrome, reads back every chip and photographs it. It never touches his
window. It earned its place on the first run: the generic chip had inherited `.md-chip`'s 8px right
margin — correct for a chip standing alone, and a visible hole before the following comma in prose.
Nothing in jsdom could have shown that.

Two things that made the instrument lie about the code before it told the truth: esbuild defaults to
the CLASSIC JSX runtime where CRA uses AUTOMATIC (so `UiLink`, which legitimately uses JSX without
importing React, threw and the ErrorBoundary drew *"could not be drawn"*), and the atom needs a
Router and a ServiceContext provider or `NsLink`/`FileLink` vanish the same way.

## What landed

| | |
|---|---|
| `3935503e` | systemview — the seam, the chip, both renderers, the grammar, three readers, the docs, the instrument, the bundle |
| `3ca033dd` | systemview — `render=` and the generic chip get their own headings, so retrieval answers by name |
| `20682df` | autobot — the byte-identical grammar mirror and its rewritten assertions |
| `5078cdb` | autobot — two handbook sentences the doctrine sweep reached but never committed |

3345 window tests, 539 api, 23 cli, the lint ratchet, the component bundle and a production build —
all green. 21/21 on autobot's parity gate.

## Not mine, and it should be said

`blocks-testify` and `lost-blocks` fail in autobot **before** this change as well as after. The
cause is a real loss in a BUStudio document: an `<objective id="O-studio" …>` whose `note="` is
never closed, so it swallows the `{state=open note="…"}` written after it and the block parses into
nothing. That document says something the system cannot see.
