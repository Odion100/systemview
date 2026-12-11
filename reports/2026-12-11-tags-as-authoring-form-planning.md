::report{id="Tags as an equal authoring form for every block" as=planning retain=permanent}

# Tags as an equal authoring form for every block — planning

The room where the 2026-12-11 chat discussion landed. The argument ran in the chat (markdown
directives vs custom tags, for agents and for him); this houses what settled, and the design is
RFC-085's.

> **Absolute path:** `/Users/odionedwards/Systemly/systemview/reports/2026-12-11-tags-as-authoring-form-planning.md`

::decisions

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

::::decision[The engine accepts a TAG form for every registered block — both forms parse, neither is mandatory]{id=d-dual-parse state=decided chose="dual parse: directives and tags are one grammar with two spellings" over="directives only / tags only / a second documented dialect" by=odion}
His framing beat the either/or: *"if the system parsed it, fine — you don't have to do only tags and
only markdown."* The tag form is not a second grammar taught beside the first; it is a second
SPELLING the engine translates into the same blocks, same attributes, same AST. If it existed today
and nobody knew, it would hurt nobody; the first agent deep in nesting who reaches for a named
closer is helped. The named closer is the prize: `</decision>` cannot jam silently the way an
anonymous `::::` can, and nesting depth becomes derivable — the translator computes the colon
counts, so nobody does fence arithmetic.
::::

::::decision[Functionality FIRST — build the parse, teach nothing; review is HIS, outside the plan; the proof is experiential]{id=d-build-first state=decided chose="build silently; no trial slice, no measurement instrument; a claim proves it with a tag-authored file dropped in" over="a scheduled trial with measurement / migrate documents first" by=odion}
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
::::

::::decision[Engine-level, one sweep — the feature lands once at the parse seams and covers every block that exists, chat and documents alike]{id=d-engine-level state=decided chose="one transformation at the engine level, generic over the block registry" over="per-block adoption" by=odion}
*"If our system is really neat… this is a feature we can add at the engine level and kind of be
applied to every decision that exists in one full sweep. Every block that exists, every markdown
block that exists."* The neatness test passes: both engines parse off a block-name registry, so
accepting the tag form is one string transformation applied before each parse — not per-block work.
And because the chat renders through the same block grammar, the feature reaches chat messages and
documents in the same move, which is what keeps it composable with RFC-082 (a command block emitted
mid-paragraph as a tag is still the one grammar the replay machinery reads).
::::

::::decision[Disk settles to ONE canonical form at the watcher — colons during the trial — and the canonical is a switch, not a rewrite]{id=d-canonical-settle state=decided chose="translate at every parse seam + settle files to the canonical form; canonical=colons for the trial" over="files keep whichever form was written, forever" by=systemview-test}
Execution call, made building (flag if wrong). The write path is the deep seam: presses and marks
(`write.cjs` `setDirectiveAttr`, claims parsing, every `^::` grep, G-72's `fenceHealth`) match
colon-form lines on disk. Teaching every writer and grep both forms forever is the two-grammars
cost the discussion rejected; settling the FILE to canonical at the watcher's re-parse (the save
moment — there is no save verb) means authoring accepts both while disk holds one. The settle
direction IS the migration switch: if the trial crowns tags, the canonical flips and the same
translator sweeps every registered document in one pass — his "one full sweep", literally. Until
then, a tag-form save settles to colons and nothing downstream changes.
::::

::::decision[The translator is a pure string pre-pass, duplicated where the seams are structural, parity-tested]{id=d-pre-pass state=decided chose="tagsToFences/fencesToTags as a pure source→source transform at the top of each parse path" over="teaching each parser tags natively" by=systemview-test}
Execution call. Three parsers exist and cannot share a module (CRA boundary — the runSpec/fence
precedent): the host's `electron/markdown/parse.cjs`, the window's remark pipeline
(`src/atoms/Markdown`), and the chat's line renderer (`chatMessage.js`). A pure string transform is
the only shape implementable identically in all three, and the house already keeps such twins
honest with a parity test. Only REGISTERED block names translate — an unknown tag is inert text,
never interpreted, so the feature cannot become a general HTML door.
::::

## What the proof owes

The two error classes with bodies already attached stay the cost argument: **fence jams** (G-72 —
silent 400-line swallow; in tag form the jam is diagnosable by name) and **attribute-quote
deletions** (a `"` inside a directive attr value deletes the whole block, note 1idp, unfixed). The
proof the claims will carry is experiential, per his amendment: a real document authored in tag
form, dropped in, rendering and settling end-to-end — seen working, not measured.

## RFC →

The design, slices and presses: **RFC-085** (`RFCs/RFC-085-every-block-answers-to-a-tag.md`).
