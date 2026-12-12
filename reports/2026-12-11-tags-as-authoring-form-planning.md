<report id="Tags as an equal authoring form for every block" as="planning" retain="permanent"/>

# Tags as an equal authoring form for every block — planning

The room where the 2026-12-11 chat discussion landed. The argument ran in the chat (markdown
directives vs custom tags, for agents and for him); this houses what settled, and the design is
RFC-085's.

> **Absolute path:** `/Users/odionedwards/Systemly/systemview/reports/2026-12-11-tags-as-authoring-form-planning.md`

<decisions/>

## The question, in his words

**"We use markdown blocks everywhere… we could easily accomplish the same thing by just using our
own custom tags. Would it make it easier for agents?"** And the refinement that settled it:
**"imagine it exists… if you got an error, you said, oh, I can do it this way because I'm doing a
lot of nesting. And if the system parsed it, fine — you don't have to do only tags and only
markdown. According to the nesting, if you nest them properly, you could do either way."**

The evidence that made the question live: the `::::decision` nesting in a 1900-line planning report
jammed silently (G-72 — 35 openers, 32 closers, 400 lines swallowed), and the colon-count
arithmetic is the hardest part of the grammar for every writer, agent or human.

## What landed

<decision label="The engine accepts a TAG form for every registered block — both forms parse, neither is mandatory" id="d-dual-parse" state="decided" chose="dual parse: directives and tags are one grammar with two spellings" over="directives only / tags only / a second documented dialect" by="odion">
His framing beat the either/or: *"if the system parsed it, fine — you don't have to do only tags and
only markdown."* The tag form is not a second grammar taught beside the first; it is a second
SPELLING the engine translates into the same blocks, same attributes, same AST. If it existed today
and nobody knew, it would hurt nobody; the first agent deep in nesting who reaches for a named
closer is helped. The named closer is the prize: `</decision>` cannot jam silently the way an
anonymous `::::` can, and nesting depth becomes derivable — the translator computes the colon
counts, so nobody does fence arithmetic.
</decision>

<decision label="Functionality FIRST — build the parse, teach nothing; review is HIS, outside the plan; the proof is experiential" id="d-build-first" state="decided" chose="build silently; no trial slice, no measurement instrument; a claim proves it with a tag-authored file dropped in" over="a scheduled trial with measurement / migrate documents first" by="odion">
*"The whole point is if we make the functionality first, it won't be any confusion. It doesn't mean
we have to change everything."* Amended same day, cutting the trial from the plan: *"You don't need
the trial… I'll just tell the agent — go look at this document… That's how I'll just review agents
on my own. Doesn't even need to be mentioned in the plan. The plan isn't review."* His review runs
on an unindexed parallel document he points an agent at — his instrument, never a slice. What the
plan owes instead is the experience: *"what you're going to do in one of your claims is prove it —
file and drop them in so I can have an experience of seeing that it works. That's all that
matters."* And documentation may not even be owed: *"the translation is so straightforward… you
know you could use tags."* His hypothesis stands recorded: *"I feel like the tags will be better
and less errors"* — answered by his own review, not by an instrument.
</decision>

<decision label="Engine-level, one sweep — the feature lands once at the parse seams and covers every block that exists, chat and documents alike" id="d-engine-level" state="decided" chose="one transformation at the engine level, generic over the block registry" over="per-block adoption" by="odion">
*"If our system is really neat… this is a feature we can add at the engine level and kind of be
applied to every decision that exists in one full sweep. Every block that exists, every markdown
block that exists."* The neatness test passes: both engines parse off a block-name registry, so
accepting the tag form is one string transformation applied before each parse — not per-block work.
And because the chat renders through the same block grammar, the feature reaches chat messages and
documents in the same move, which is what keeps it composable with RFC-082 (a command block emitted
mid-paragraph as a tag is still the one grammar the replay machinery reads).
</decision>

<decision label="Disk settles to ONE canonical form at the watcher — colons during the trial — and the canonical is a switch, not a rewrite" id="d-canonical-settle" state="decided" chose="translate at every parse seam + settle files to the canonical form; canonical=colons for the trial" over="files keep whichever form was written, forever" by="systemview-test">
**SUPERSEDED by d-canonical-tags-final (2026-12-12): canonical is TAGS — disk settles INTO tags and colons are the writing shorthand.** The original reasoning below argued the trial state and stays as the road taken first.
Execution call, made building (flag if wrong). The write path is the deep seam: presses and marks
(`write.cjs` `setDirectiveAttr`, claims parsing, every `^::` grep, G-72's `fenceHealth`) match
colon-form lines on disk. Teaching every writer and grep both forms forever is the two-grammars
cost the discussion rejected; settling the FILE to canonical at the watcher's re-parse (the save
moment — there is no save verb) means authoring accepts both while disk holds one. The settle
direction IS the migration switch: if the trial crowns tags, the canonical flips and the same
translator sweeps every registered document in one pass — his "one full sweep", literally. Until
then, a tag-form save settles to colons and nothing downstream changes.
</decision>

<decision label="The translator is a pure string pre-pass, duplicated where the seams are structural, parity-tested" id="d-pre-pass" state="decided" chose="tagsToFences/fencesToTags as a pure source→source transform at the top of each parse path" over="teaching each parser tags natively" by="systemview-test">
Execution call. Three parsers exist and cannot share a module (CRA boundary — the runSpec/fence
precedent): the host's `electron/markdown/parse.cjs`, the window's remark pipeline
(`src/atoms/Markdown`), and the chat's line renderer (`chatMessage.js`). A pure string transform is
the only shape implementable identically in all three, and the house already keeps such twins
honest with a parity test. Only REGISTERED block names translate — an unknown tag is inert text,
never interpreted, so the feature cannot become a general HTML door.
</decision>

## What the proof owes

The two error classes with bodies already attached stay the cost argument: **fence jams** (G-72 —
silent 400-line swallow; in tag form the jam is diagnosable by name) and **attribute-quote
deletions** (a `"` inside a directive attr value deletes the whole block, note 1idp, unfixed). The
proof the claims will carry is experiential, per his amendment: a real document authored in tag
form, dropped in, rendering and settling end-to-end — seen working, not measured.

<decision label="Not an RFC — this report records the plan, and the work executes directly" id="d-not-an-rfc" state="decided" chose="planning report + build directly" over="RFC with claims apparatus, completeness press, and proof tiers" by="odion">
His words, 2026-12-12: *"You don't need an RFC to do 'every block answers to a tag'. You can turn it
into a planning report if you want to record that there's a plan. I don't want the restrictions of
an RFC on this. It's not that deep. RFCs can be great for [deep] implementation, but it can also be
restrictive and require more tokens and work to complete. This is not one of those moves. So you can
do the work."* His design press on RFC-085 stands as the approval of the mechanism; the RFC file and
its claims apparatus are withdrawn. The proof stays the one he asked for by name: a tag-authored
document dropped in and seen working.
</decision>

<decision label="Either form is taught and the inline gap is closed — links as well as embeds speak tags" id="d-inline-and-docs" state="decided" chose="document both spellings; add the inline tag form (file links, ns chips — every registered name)" over="tag form stays block-level only (the v1 cut)" by="odion">
His words, 2026-12-12, after seeing tags live in the chat: *"I say we update the documentation so
that they show the either option — agents to know all about this. But I also would like to close
those gaps with things like files… let them reach for either one. I don't think it's going to
confuse them, I think it's actually going to help them."* So the v1 inline cut is closed: a tag
inside a sentence becomes the inline directive (one colon) — position decides kind, exactly as the
colon grammar does. The safety rules hold inline: registered names only, backtick spans never
translate, the quote trap refuses. The markdown handbook teaches the mapping with the either-form
rule.
</decision>

<decision label="CANONICAL FLIPS TO TAGS — documents land and live as tags; colons stay the accepted writing shorthand" id="d-canonical-tags" state="decided" chose="disk holds the tag form; colon directives remain legal at writing and settle INTO tags" over="colons stay canonical (the trial state) / each file keeps whatever form it was written in" by="odion">
His words, 2026-12-12: *"I think I'm settled on that it should land as tags — that's even easier for
the human to read if he was reading the raw document… what's there to wrestle with if they can
still write [colons], it's backwards compatible?"* And the logic that sealed it: *"markdown blocks
becoming tags makes sense logically… markdown blocks render as nice things in the UI, markdown
blocks render into tags — it follows the flow, because tags represent rich UI."* The stored form
gains the safety that matters at rest: named closers (the G-72 jam class stops being expressible),
no fence arithmetic in stored files, quoted attributes instead of the bag's quote trap.

THE ORDERING IS THE ONLY RISK, so it is the rule: writers learn tag lines FIRST (the press/mark
writer, the window's save, every raw-line grep), the settle direction flips second, the one-pass
migration runs last — and nothing on disk changes form until a press on a tag-form document is
proven to land.
</decision>

<decision label="ROLLED BACK same night — canonical stays COLONS; tags remain a full writing freedom" id="d-canonical-rollback" state="decided" chose="revert the settle to colons; keep every bilingual seam, writer and guard; the corpus un-migrates on the next boot sweep" over="pushing through the tag-canonical migration" by="odion" supersedes="d-canonical-tags">
**SUPERSEDED by d-canonical-tags-final (2026-12-12): the rollback was withdrawn hours later — canonical stayed TAGS.** Kept whole as the record of the detour.
His words, hours after d-canonical-tags: *"I don't think it needed to change all the existing
documents if it was backwards compatible, right?… If this change wasn't going to be that smooth,
then how much was it worth it? What else am I going to find that's not rendering properly? It
makes me feel like we should just go back."* He is right about the sequencing: migrating 92
documents the hour the seams landed meant three seam bugs (a render path fed raw children, attr
values holding angle brackets, the running shell's cached settle) all landed on his screen at
once. The flip's machinery stays built and tested — flipping later, if the ledger's adoption
evidence earns it, is one settle line plus a restart, against seams that have now soaked.
</decision>

<decision label="CANONICAL = TAGS, FINAL — held through the seam fixes; the rollback was withdrawn" id="d-canonical-tags-final" state="decided" chose="documents land and live as tags; colons stay the accepted shorthand forever; rare breakage is fixed when met" over="rolling back to colons out of caution" by="odion" supersedes="d-canonical-rollback">
His direction once the seams were fixed, 2026-12-12: *"Everything I've been telling you since it's
working has been pushing in one direction… If I find [a broken thing], it's not a problem — fix
that thing."* The chopstick rule, his framing: the rarely-used path that breaks when you finally
bump into it is an ordinary fix, not a reason to hold the whole direction hostage. The brief
rollback decision between the flip and this one was the agent's over-caution presented as his
choice twice — withdrawn. State at this press: corpus settled as tags, both window seams fixed,
emitter guards landed, three colon-residue repairs pending the next shell restart.
</decision>

## The plan (the settled design, moved here when RFC-085 stood down)

**One grammar, two spellings, translated at the seams.** Every registered block name gains a tag
form; a pure string transform turns it into the directive form before any parse, and the watcher
settles files to the canonical form (colons, until his word flips it) so everything downstream keeps
meeting one spelling on disk.

### The mapping

| directive form | tag form |
|---|---|
| `::::name[label]{id=x note="…"}` … `::::` | `<name label="label" id="x" note="…">` … `</name>` |
| `::name{attrs}` (bare leaf) | `<name attrs/>` |
| `::name[label]{attrs}` (leaf with label) | `<name attrs>label</name>` on one line |
| nesting depth by colon count | nesting by named closers — the translator computes every colon count |

- Only names in the block registry translate (`blocks.cjs` `TYPES` on the host, `registry.js` names
  in the window). An unknown tag is inert text — never a general HTML door.
- Tag attributes are double-quoted HTML-style; `label="…"` carries the bracket label.
- Translation is LINE-PRESERVING — one tag line becomes one directive line — so every line-addressed
  consumer (presses, marks, tasks) stays correct against the disk.
- An unclosed tag container does not translate: it stays visible text, so a tag jam can never
  swallow 400 lines the way an anonymous closer did (G-72).
- Inline directives (`:ns[…]` in a paragraph) keep the colon form; the tag form is block-level only.

### The translator — `tagGrammar`, two copies, parity-tested

`tagsToFences(source, names)` / `fencesToTags(source, names)` — pure source→source transforms.
Named closers make depth derivable, so the translator computes colon counts (a tag-authored
document can never hold a fence-length error). Two copies because three parse seams sit in two
trees (the CRA boundary): `src/shared/tagGrammar.cjs` serves the window pipeline and the chat
renderer; `electron/markdown/tagGrammar.cjs` serves the host. A parity test in autobot's `tests/`
keeps the twins honest (the `runSpec.parity` pattern).

### The settle — disk holds the canonical form

On the watcher's re-parse of a registered document, tag-form blocks rewrite to canonical. The write
path never learns tags: presses, marks, claims parsing, every `^::` grep keep meeting one spelling.
Chat messages are ephemeral — translate at render, never settle. The canonical is a switch: on his
word it flips and the same translator sweeps every registered document in one pass. The sweep is
gated on his word alone.

### Order of work

1. **Translator** — both copies, fixtures, parity test (pure functions, no behavior change).
2. **Parse seams** — pre-pass at `parse.cjs`, `Markdown.js`, `chatMessage.js`. After this the
   feature "exists and nobody knows" — the no-harm gate the discussion set.
3. **Settle** — the watcher rewrites registered documents to canonical; tag jams stay visible text
   (and are named through the derive channel where G-72's machinery lands).
4. **Sweep** — his word alone.
