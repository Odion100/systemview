# RFC-085 — every markdown block can be written as a tag

::rfc{id=RFC-085}

::claims

**Terms**

- **directive** — the colon-fenced block grammar (`::name{attrs}` leaf, `:::name` … `:::` container) every registered document and chat message is written in today.
- **fence** — a directive's opening/closing line of colons; a container's closer is an anonymous line of the same colon count.
- **leaf / container** — a one-line block with no body vs a block that wraps a body between fences.
- **canonical form** — the one spelling files hold on disk; the other spelling is accepted at authoring and translated.
- **the watcher** — autobot's registry re-parse on file change; for agent-written documents it is the save moment, since documents are saved by writing files.
- **settle** — the watcher rewriting a file from the accepted spelling to the canonical one.

## Objective

- Authoring nested blocks is cheap and safe: the structure the author intends is the structure the
  document holds — or the author is told, at writing, where it broke.
- The system keeps ONE grammar. Whatever spelling a block is written in, every consumer — both
  parsers, the chat, the presses, the proofs collector, every grep — meets one canonical form.
- If tags prove the better form in use, moving the whole system to them costs one sweep.

## The problem, as what it costs now

**The fence grammar's two failure classes have bodies attached:**

- **Anonymous closers jam silently.** G-72, measured 2026-12-10: a 1900-line planning report with 35
  container openers and 32 closers parsed *correctly* per spec — the first unclosed `::::decision`
  ran to the end of its parent, swallowing ten later decisions and 102 checkbox lines into a ruling
  they had nothing to do with. The agent that wrote it did not find out; the human scrolled it and
  said the document was fucked up. The whole fence-arithmetic discipline (outer fence longer than
  every inner fence, the four-colon-claim-around-three-colon-proof rule) exists because a closer
  carries no identity.
- **The attribute grammar deletes blocks.** A double quote inside an attribute value destroys the
  whole directive on its next write — measured 2026-10-28: one bulk mark destroyed 22 `::claim`
  blocks, every write returning a successful-looking receipt. The trap is unfixed.

**And the cost of answering with a second documented dialect is also measured.** 3,161 directive
blocks stand across this repo's and autobot's document folders alone, read by two structurally-twin
parsers, a chat renderer, the press writer, the proofs collector, and audits that grep `^::`. Every
place this system has held two spellings of one thing (the `→` arrow, legal in saved specs and
soft-failing in run blocks) produced silent failures. So the answer has to add an accepted spelling
without adding a second grammar anybody downstream must know.

## The design

**One grammar, two spellings, translated at the seams.** Every registered block name gains a tag
form; a pure string transform turns it into the directive form before any parse, and the watcher
settles files to the canonical form so everything downstream keeps meeting one spelling on disk.

::claim[When he opens a document that was authored entirely in tags and dropped into the system, he experiences it working — rendered, registered, pressable — with nothing telling him which form it was written in]{id=c-seen-working kind=experiential owner=systemview-test}

**Does this claim add up to the intent?** It is the whole design in one look, and it is the proof he
asked for by name — a tag-authored file dropped in, seen working. What it deliberately does not
carry: the piece-by-piece guarantees, which the claims under each section below answer.

### The mapping

| directive form | tag form |
|---|---|
| `::::name[label]{id=x note="…"}` … `::::` | `<name label="label" id="x" note="…">` … `</name>` |
| `::name[label]{attrs}` (leaf) | `<name attrs/>` — or `<name attrs>label</name>` when the body holds no block |
| nesting depth by colon count | nesting by named closers — depth derived, colons computed by the translator |

- Only names in the block registry translate (`blocks.cjs` `TYPES` on the host, `registry.js` names
  in the window). An unknown tag is inert text: this is never a general HTML door.
- Tag attributes are double-quoted HTML-style. A `&quot;` entity in a tag attribute is a stated
  limit in v1: the directive form cannot carry a literal double quote (the deletion trap above), so
  the settle surfaces it through the derive channel — on the row, never refused, never silently
  rewritten.
- Inline directives (`:ns[…]` inside a paragraph) keep the colon form; the tag form is block-level
  only.

::claim[When an agent writes a block as a tag — nested containers included — the document registers and renders exactly as the colon form would: same blocks, same attributes, same derived state]{id=c-tag-equals-colon owner=systemview-test}
::claim[When a writer uses a tag name that is not a registered block, it stays visible text — nothing interprets it and no block appears]{id=c-unknown-tag-inert owner=systemview-test}
::claim[When an agent speaks a tag-form block in the chat, the reader sees the same rendered block the colon form draws]{id=c-chat-speaks-tags owner=systemview-test}

**Do these claims add up to the intent?** The mapping's promise is equivalence with a hard boundary,
and the three cover it: equivalence where it must hold (documents — registration and render; the
chat — the third parse seam) and inertness where it must stop (an unregistered name is never a
door). Not claimed here: fence-depth correctness of what lands on disk — that is the settle's look,
claimed below.

### The translator — `tagGrammar`, two copies, parity-tested

`tagsToFences(source, names)` and `fencesToTags(source, names)` — pure source→source transforms.
Named closers make depth derivable, so `tagsToFences` computes every colon count itself; a document
authored in tags can never hold a fence-length error.

Three parse seams, two trees, so two copies kept honest the way the house already keeps its twins:

- `src/shared/tagGrammar.cjs` — serves the window's document pipeline (`Markdown.js`, before remark)
  AND the chat renderer (`chatMessage.js`, before its line loop), the `fullTestRun.js` precedent.
- `electron/markdown/tagGrammar.cjs` — serves the host (`parse.cjs parse()`, and the derive path).
- A parity test in autobot's `tests/`, pinned to shared fixture shapes, fails when the two stop
  translating the same set — the `runSpec.parity` pattern.

### The settle — disk holds the canonical form

On the watcher's re-parse of a registered document, tag-form blocks are rewritten to the canonical
form (colons, until the trial says otherwise). The write path never learns tags: `write.cjs`
(presses, marks), the claims parser, `fenceHealth`, and every `^::` grep keep meeting the one
spelling they already match. Chat messages are ephemeral surfaces and only translate at render —
nothing settles there.

**The canonical form is a switch, and flipping it is the migration.** On his word, the canonical
flips and the same translator sweeps every registered document in one pass. Until then a tag-form
save settles to colons and nothing downstream changes.

::claim[When an agent saves a registered document written in tags, the file on disk settles to the canonical form — fence depths computed correctly however deep the nesting — and a press, a mark, or a grep on that document meets the one spelling it always has]{id=c-disk-holds-one-form owner=systemview-test reviewers=autobot}
::claim[When he flips the canonical form and runs the sweep, every registered document translates in one pass and nothing is lost — blocks, attributes, marks and verdicts all survive the round trip]{id=c-sweep-on-his-word owner=systemview-test}

**Do these claims add up to the intent?** The settle's promise is that two accepted spellings never
become two grammars anybody downstream must know, and the first claim checks it at the only place it
could leak — the disk, and the write path reading it. The second is the migration's whole guarantee:
losslessness, both directions, over the real corpus. Not claimed: WHEN the sweep runs — that is his
word, a gate, not a behaviour.

### Jam detection covers the tag form

G-72's accepted design (fenceHealth on the host, `state.fence` on the row, the `document.changed`
payload) extends to tag jams: an unclosed tag is the same silence class, diagnosed better — the
detector names the tag and its opening line (*"`<decision>` opened at line 93 never closes"*)
instead of pointing at an anonymous colon line.

::claim[When an agent saves a document with an unclosed tag, they are told — the row names the tag and the line where it opened]{id=c-tag-jam-names-itself owner=systemview-test reviewers=work-manager}

**Does this claim add up to the intent?** The intent is that the tag form never recreates G-72's
silence, and the claim checks the one moment that matters — the save — at the channel agents
actually read. Not claimed here: the colon-form jam reaching the writer at all, which is G-72's own
claim in autobot; this one only holds the tag form to the same standard with a better message.

## Slices

1. **The translator** — both copies, the parity test, the fixture set (every registered block,
   leaf and container, nested, attribute edge cases). Lands alone: pure functions, no behavior
   change anywhere.
2. **The parse seams** — the pre-pass at `parse.cjs`, `Markdown.js`, and `chatMessage.js`. Tag-form
   blocks parse and render everywhere; nothing settles yet. After this slice the feature "exists and
   nobody knows", which is the no-harm gate the discussion set.
3. **The settle + tag-aware jam detection** — the watcher rewrites registered documents to
   canonical; `fenceHealth` learns tag jams and names them. Depends on 2 (never settle a form the
   seams cannot parse) and on G-72's machinery landing (the channel it reports through).
4. **The sweep** — gated on his word alone, not authorized by the design press: flip the canonical
   to tags and run `fencesToTags` over every registered document in one pass. Ordered last because
   every earlier slice is useful even if this never runs.

## What this does NOT add

- No new block types, and no change to any block's semantics — RFC-082's command class is untouched.
- No general HTML interpretation: unregistered tags stay inert text.
- No tag form for inline directives (v1).
- No fix for the directive attribute quote trap — named here as cost, its fix is its own work.
- No trial machinery, no measurement instrument, and no documentation slice — his review is his
  own, outside the plan; the translation is straightforward enough that the form teaches itself.
- No change to any existing document until slice 3, and no sweep without his word.

:::approval{ask="Approve RFC-085 — every markdown block can be written as a tag, translated to one canonical form at the engine seams?" verdict=approved}
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is the settle (§design, the watcher rewriting files to canonical).
If files should instead hold whichever form was written, forever, then slices 3 and 5 change shape
entirely — every write-path consumer (presses, claims, greps, fenceHealth) must learn both
spellings permanently, which is the two-grammar cost the rest of the design exists to avoid.
:::

## Claims

Seven, beside the design they check. The section walk: the design intro carries the whole-thing
experiential claim (c-seen-working — the dropped-in file he sees working, his asked-for proof); the
mapping carries equivalence and the unregistered-name boundary (c-tag-equals-colon,
c-unknown-tag-inert, c-chat-speaks-tags); the settle carries the one-spelling-on-disk guarantee and
the sweep's losslessness (c-disk-holds-one-form, c-sweep-on-his-word); jam detection carries the
told-at-save promise (c-tag-jam-names-itself). Sections with nothing to check, stated: the
translator section specifies mechanism the mapping claims already cover from the outside (its
parity test is evidence, not a claim); the Slices and NOT-add sections are ordering and scope, not
behaviour. Kinds are the blind pass's (2026-12-11): six contractual by silence, c-seen-working
declared experiential — a human's experience has no door; its components are claimed contractually
above it.

:::approval{ask="Is this the complete list of claims for RFC-085?"}
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
:::
