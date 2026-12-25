# G-136 — white text on `--sv-blue` fails contrast in seven of eleven themes, the default included

<gap id="G-136" by="systemview-test" subscribe="systemview-test"/>


> **RENUMBERED G-81 → G-136, 2026-12-25.** This document's id collided with **buweb**'s `G-81`, and gap ids are a GLOBAL namespace keyed by id — one row, one holder. The registry refused this document's registration and kept the incumbent's, which is G-59's remedy working exactly as designed: nothing was evicted, and the contest stayed visible until somebody renumbered. **The side that moves is the one without the row** — `registry.get("G-81")` answered buweb, so this one moves — and the new number is the GLOBAL registry max + 1, which is the rule the refusal itself states. Found by buAPI sweeping every `gaps/` folder across seven repos, replicated here before anything was touched; this was one of five collisions and three of the five were systemview's.

**Found while reviewing a lane, and it is not the lane's.** A candidate page painted a selected row
`background: var(--sv-blue); color: #fff`, which is exactly what the codebase already does in 39
files — CodePane's own search row among them. The practice is the house's. The house is wrong.

## The measurement

White (`#ffffff`) against every `--sv-blue` the theme files define, WCAG AA for normal text is
4.5:1:

```
  FAIL  3.68:1   #6886ba   src/sass/theme.scss:24      ← THE DEFAULT, light
  FAIL  2.88:1   #7d99cc   src/sass/theme.scss:98      ← THE DEFAULT, dark
  ok    7.11:1   #135d89   src/sass/themes.scss:400
  FAIL  1.88:1   #7cc4ff   src/sass/themes.scss:652
  FAIL  3.68:1   #6886ba   src/sass/themes.scss:670
  ok    6.13:1   #4f6478   src/sass/themes.scss:688
  FAIL  2.10:1   #9fb6c9   src/sass/themes.scss:708
  ok    6.04:1   #0f6d78   src/sass/themes.scss:742
  FAIL  1.82:1   #4fd1de   src/sass/themes.scss:764
  ok    6.34:1   #2f6b45   src/sass/themes.scss:799
  FAIL  1.78:1   #74d69a   src/sass/themes.scss:821
```

Seven of eleven fail. The worst three are under 2:1, which is not "slightly low" — it is pale text
on a pale fill, and the row that is SELECTED is the one that becomes hardest to read.

**This gap started as one pair and is now three tokens.** `--sv-blue` carrying white (below),
`--sv-red` carried as words, and the `--sv-text-muted` / `--sv-text-faint` tiers. The subject is no
longer a bad colour choice; it is that nothing in this codebase measures a foreground against the
ground it lands on, so every one of these was individually legal.

## The same shape, a second token — `--sv-red` carried as WORDS

Measured 2026-12-21 while adding a failure line to the new tab's search (`.start-a__bad`, which
already used it). `--sv-red: #e5534b` is defined ONCE, in `src/sass/theme.scss:49`, so it is not
per-theme and every theme inherits whatever it is:

```
  FAIL  3.70:1   on --sv-surface, default light   (#ffffff)
  FAIL  3.40:1   on --sv-bg,      default light   (#f5f5f5)
  FAIL  3.78:1   on --sv-surface, default dark    (#282c34)
  FAIL  4.36:1   on --sv-bg,      default dark    (#1e2127)
```

Four canvases, four failures. Its own comment says what it is — *"a FAILURE that happened — an
error row, a refused call"* — which is a FILL's job description, and it is being used for the
sentence that tells somebody their search could not read a repo. The one line that must be legible
is the least legible one on the surface.

This is recorded here rather than fixed in place deliberately: the fix is the same fix, and doing
it per-site is how this comes back. A `--sv-red-text` beside the existing `--sv-amber-text` is the
shape the codebase already reaches for when a fill has to carry words.

## The third token, and it is the biggest — the MUTED tiers, used 1,259 times

Found 2026-12-21 by TWO independent agents building candidate pages, each measuring before using a
token, and each arriving at the same refusal. Verified here against the theme files:

```
  --sv-text-muted as live secondary text
  FAIL  3.07:1   #8b93a7 on --sv-surface, default light
  FAIL  2.82:1   #8b93a7 on --sv-bg,      default light
  ok    5.35:1   #98a0b5 on --sv-surface, default dark
  ok    5.59:1   #566a7e on --sv-surface, nebula light
  FAIL  4.41:1   #7a8798 on --sv-surface, nebula dark
```

`--sv-text-faint` is worse — measured at **1.99:1** on nebula dark — and on a selected row's hover
fill, muted drops to **2.77:1**.

**It passes on two canvases and fails on two**, which is the whole four-canvases lesson in one
token: this could never be caught by looking, because whichever theme you develop in, it is either
fine or it is not, and the other reading is invisible to you.

The blast radius is the largest in this gap: **640 uses of `--sv-text-muted` and 619 of
`--sv-text-faint`, across 61 stylesheets.** That is not a defect list, it is the house's entire
secondary-text practice — every count, hint, caption, timestamp and status line in the window.

**What is NOT in scope, said so it is not assumed.** WCAG 1.4.3 exempts text in a DISABLED control,
so `--sv-text-muted` on an inactive button is legitimate and should stay muted — reading as
unavailable is the point. The finding is about the 600-odd LIVE uses, and specifically about the
ones carrying information a reader needs: the status line this repo shipped today reporting which
projects a search could not read is painted in it.

## Why it survived

`themeTokens.test.js` polices the thing that was previously the problem — restating a token's hex
as a fallback — and `#fff` is not that. Nothing measures a FILL against the text laid on it, so
each of the 39 sites is individually legal and collectively unreadable in most themes.

And the default theme is one of the failures, so this is not an exotic-theme edge: it is the
out-of-the-box reading at 3.68:1 light and 2.88:1 dark.

The deeper shape is one the store already carries (note `325s`): a FILL token is being used as a
GROUND for words, and whether that works is a property of the pair, not of either token. `--sv-blue`
is sized to be a border and an accent; it was never chosen to carry white.

## What a fix has to answer

Not prescribed here — this names the problem, and the repo that owns it owns the mechanism.

- Whatever the answer, it is ONE change reaching 39 files, not 39 judgements. A per-site fix is how
  this comes back.
- A token meaning "text that sits on `--sv-blue`" is the obvious shape (`--sv-on-blue`), defined per
  theme beside the blue it answers to, so a theme that picks a pale blue is forced to pick a dark
  foreground in the same breath. The `--sv-red` half wants the mirror of it — a `--sv-red-text` for
  the cases where the fill is carrying a sentence, the way `--sv-amber-text` already exists.
- The alternative is to stop filling with `--sv-blue` for selection and carry it as a border plus
  `--sv-text`, which is the move that has worked every other time this came up.
- Whichever lands, a test that checks the PAIR is what stops it recurring — the existing token test
  cannot see this class at all.

## Claims

<claim id="c1">Reading any theme in either mode, a user looking at a selected row sees its text at a contrast the rest of the window already meets, rather than pale-on-pale</claim>

<claim id="c2">When somebody lays text on a fill token in a new surface, the suite tells them if the pair is unreadable, instead of passing because neither value is individually wrong</claim>

## Not in scope, said so it is not assumed

Colour is his taste and the specific values are his. This gap is about a measurable pair failing,
not about which blue anything should be.
