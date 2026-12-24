# Interactive markdown — the full vocabulary (for agents)

Every markdown surface in SystemView renders BLOCKS through ONE renderer: the Documentation tab,
the Report tab, story markdown panes, `.md` file panes, notes on tests, help topics, the codebase
preview — and the chat, which dispatches to the same registry rather than growing its own copy of a
commit block. A block written in any of them works in all of them, and
`src/atoms/Markdown/registry.js` is the complete list of what exists.

**EVERY BLOCK ANSWERS TO TWO SPELLINGS, AND EVERY EXAMPLE BELOW SHOWS BOTH, SIDE BY SIDE** — the tag
form in the left column, the colon form in the right. Tags are canonical and what you should write;
colons parse, will keep parsing, and are what you will meet in documents that predate the flip. Raw
HTML is still disabled: a tag means something only when its name is a registered block, and it is
translated to a directive before any parse. Neither column is the "real" one — they are one grammar.

**THE CHAT'S PROSE IS ITS OWN, AND THAT IS THE ONE EXCEPTION WORTH KNOWING.** Headings, lists,
quotes, rules, tables and code spans in a chat reply go through a line parser inside
`src/organisms/AgentChat/AgentChat.js` (with its classifier in `chatBlocks.js` and its type scale in
`src/atoms/Markdown/chat-md.scss`), because a bubble wants its own typography — not the document's
28px h1. So fixing how a chat heading or a nested list renders means editing THERE; editing
`src/atoms/Markdown` changes every document and leaves the chat exactly as it was. The split cuts
the other way too: a feature added to the atom's pipeline does not reach the bubble until the chat's
parser is wired to it — the colour lens shipped, lit every document, and the chat stayed dark until
`AgentChat.js` imported the same swatch and splitter. Shared pieces are IMPORTED across the split
(`ColorSwatch`, `colorParts`), never copied: one definition, two parsers.

Live worked examples you can open in the UI: `docs/interactive-markdown.md` (the playground, every
block rendered) and `systemview-test.md` (the dogfood project doc). Siblings: [AGENTS.md](AGENTS.md),
[tests.md](tests.md), [namespaces.md](namespaces.md).

---

## Colours wear swatches — the colour lens

Every colour literal in any markdown surface renders with a clickable chip beside it, and the chip
opens the code editor's own picker. His ask, verbatim: *"you know how in the code blocks, you can
show the colors and make them selectable — I need a similar ability in the markdown files."*

**Where colours light up:**

- `#hex`, `rgb()`/`rgba()`, `hsl()`/`hsla()` — **anywhere**: prose, inline code, fenced code.
- **Named colours (`plum`, `tomato`) only inside code spans and fences.** In a sentence, "red" is a
  word; decorating it teaches readers to ignore swatches.

**What clicking does depends on where the document can save:**

- **A saveable document** (the doc tab, a file pane): the picker writes the pick back into the
  markdown source, in the notation the author wrote — `#fff` stays three digits, `rgba()` stays
  `rgba()`. The write targets the literal's own line and the occurrence closest to its recorded
  column; if the literal is no longer there, the write REFUSES and the document is untouched —
  never a guess at somebody's writing.
- **The chat, or any surface with no save path**: the picker still opens — it is a way to point at
  a colour while talking — but the chip only repaints locally, and a refresh takes it back.

**One definition, no second parser.** What counts as a colour is `src/atoms/CodeView/colorTokens.js`
(`COLOR_RE`, and the literal-only `COLOR_LITERAL_RE` built from the same parts); the markdown half
is `src/atoms/Markdown/colorLens.js` (pure, tested) with the thin React wiring in `Markdown.js`,
and the chat imports the same `ColorSwatch` and `colorParts`. A stated limit: in fenced code,
an `rgb(…)` that Prism splits across highlight tokens stays plain text — hex literals, the common
case, swatch cleanly.

## The syntax

**Two spellings, one grammar — and TAGS ARE THE CANONICAL ONE.** His decision, 2026-12-12:
*"Everything is supposed to transform down into tags, not the other way."* Write tags. Disk settles
to tags whichever you wrote, so an author who reaches for colons is writing a spelling the file will
not keep.

```
<name attr="v">label</name>      the tag form — canonical, and what every example below should be read as
```

Colons parse, will keep parsing, and you WILL meet them — most documents on disk predate the flip,
and the headings in this file are still named for them because that is how a block is looked up:

```
:name[label]{attrs}      inline
::name[label]{attrs}     block
:::name{attrs} … :::     container (wraps content; the outer one takes one MORE colon when nesting)
```

So a `:::decision` in a live document is not broken, and the rules below are about the GRAMMAR, not
about the spelling — every one of them holds in both. Raw HTML stays disabled: a tag only means
something when its name is a registered block.

## Every block answers to a tag — write either form

Every registered block can be written as an HTML-style tag instead of colons. The engine translates
tags into the directive form before any parse — document, chat message, host — so both spellings
are ONE grammar, and the reader sees the same block whichever you reached for.

**Reach for tags.** Not taste — named closers make depth derivable, so the translator computes every
colon count itself and a tag-authored document *cannot* hold a fence-length error. An anonymous
`::::` that never closes swallows everything after it with a green parse and no error: that is
G-72's 400 lost lines, and it happened again to another agent's live document. Tags delete the
class.

| directive form | tag form |
|---|---|
| `:::decision[The pick]{id=d-1}` … `:::` | `<decision label="The pick" id="d-1">` … `</decision>` |
| `::file{src=notes.md}` (leaf — embed) | `<file src="notes.md"/>` alone on its line |
| `::task[Wire it]{id=t1}` (leaf with label) | `<task id="t1">Wire it</task>` on one line |
| `:file[spec]{src=notes.md}` (inline — link) | `<file src="notes.md">spec</file>` inside a sentence |

What the tag form buys you:

- **No colon arithmetic.** Named closers make depth derivable, so the translator computes every
  fence length itself — a tag-authored document cannot hold a fence-length error, and `</decision>`
  cannot silently close the wrong block the way an anonymous `::::` can.
- **Position decides kind, same as colons.** The same tag alone on its line is the LEAF (a file
  embedded); woven into a sentence it is the INLINE form (a file linked). A multi-line pair is the
  container. `label="…"` carries the bracket label; a one-line body is the label.
- **EVERY registered name has an inline form, and a block written mid-sentence DEGRADES rather
  than breaking.** `ns`, `file`, `ui` and `help` draw their own chip — those four navigate, and a
  click opens what they point at. Everything else draws the *generic* chip: the block's name beside
  the thing it points at, inert, with a title saying the block has a fuller form on a line of its
  own. So `The record is <commit sha="93b970e0"/> and it landed.` reads as prose with a chip in it.
  A label is optional — with none, the chip takes its text from the most identifying attribute the
  block carries (`src`, then `path`, `sha`, `id`, and so on). A tag carrying NEITHER a label nor an
  attribute still stays text, because a chip with no subject draws a blank.
- **`render="link"` and `render="embed"` force the reading, from any position.** Position is the
  default and it is usually right — a deliverable on its own line, a pointer in a sentence — but
  when you mean one definitively, say so: `<file src="x" render="link">the spec</file>` is the chip
  even alone on its line, and `<chart report="throughput" render="embed"/>` draws the chart even
  written mid-sentence. `render=` is read by the RENDERER, so it works in both spellings and
  survives the settle.
- **Quoted attributes.** HTML-style double quotes — `note="two words"` — no bag quoting rules to
  remember.

The hard edges, each deliberate:

- **Only registered block names translate.** An unknown tag is inert text — this is never a general
  HTML door.
- **An unclosed or mismatched tag stays visible text.** It cannot jam and swallow what follows; you
  see the broken opener on the page.
- **The CLOSER wants its own line — and trailing it is tolerated only when a blank line follows.**
  The opener has always taken trailing text (`<claim id="x">the statement` folds it into the label),
  so writing `…and that is the point.</callout>` feels symmetric and is not. The directive form's
  closer must own a line, and the translator cannot invent one — a press writes back by LINE NUMBER,
  so an inserted line aims every later press one row wrong. What it can do is spend the BLANK LINE
  below the closer, and that is what it does. No blank line under it, or a second closer on the same
  line, and the whole block reaches the page as literal source. Put the closer on its own line and
  none of this applies.
- **Backtick spans and code fences never translate** — an example stays an example.
- **A literal double quote in an attribute value refuses the line** (it stays text) rather than
  being written into the directive quote trap.
- **Disk settles to TAGS — that is the canonical form, and it was decided.** His words:
  *"Everything is supposed to transform down into tags, not the other way."* Save a registered
  document in either spelling and the watcher settles the file to tags
  (`fencesToTags(tagsToFences(src))`, autobot `electron/agents/sessions.cjs`) — greps, presses and
  marks keep meeting one spelling, and that spelling has named closers. Chat messages are ephemeral
  and just render.
- **A chip ALONE on its line is pinned, not promoted.** A one-colon directive by itself on a line
  renders as a chip, and the tag it settles to would read back as the block — so the settle writes
  `render="link"` onto exactly that case and the rendering survives the save. Mid-sentence nothing
  is pinned: position already answers. Under a list item nothing is pinned either, because a leaf
  directive does not parse at an indent, so the inline reading is the only one there is.

## `render="link"` / `render="embed"` — forcing the weight

```markdown
<file src="docs/cli.md" render="link">the CLI reference</file>   a chip, even alone on its line
Mid-sentence, <chart report="throughput" render="embed"/> draws the chart anyway
```

Position is the default reading — a block alone on its line, a chip inside a sentence — and it is
usually what you meant. `render=` is for when it is not. It is read by the RENDERER, so it works in
both spellings, from either position, and survives the save.

**It is also what the settle writes for you.** A one-colon directive alone on its line renders as a
chip, and the tag it would otherwise settle to reads back as the block — so the save writes
`render="link"` onto exactly that case. Mid-sentence nothing is pinned, because position already
answers; under a list item nothing is pinned either, because a leaf directive does not parse at an
indent and the chip is the only reading there is.

**`as=` is NOT this attribute.** `as=` is the report's kind (`<report as="planning"/>`); one word
meaning two things is how a reader ends up guessing.

## Every block has an inline form — the generic chip

A block written inside a sentence **degrades**; it does not break. `<ns>`, `<file>`, `<ui>` and
`<help>` draw their own chip and a click opens what they point at. Every other registered name draws
the GENERIC chip: the block's name beside what it points at, inert, its title saying the block has a
fuller form on a line of its own.

```markdown
The record is <commit sha="93b970e0"/> and it landed.
A <test>TestService.CLI.probe</test> proves it, and the <diff src="api/index.js">change</diff> is small.
```

**A label is optional.** With none, the chip takes its text from the block's most identifying
attribute — `src`, then `path`, `file`, `sha`, `branch`, `id`, and so on — which is why the commit
above reads as its sha. A tag carrying NEITHER a label nor an attribute stays text, because a chip
with no subject draws a blank.

Prefer the labelled form in prose anyway: `<file src="x">the spec</file>` reads as English where
`<file src="x"/>` reads as a path.

Before 2026-12-18, fifty-four of fifty-eight registered names had no inline reading at all, so
writing one mid-sentence put raw source on the page — no error chip, nothing reported.

## `<ns>` — a namespace chip

**An inline chip is shown IN A SENTENCE on purpose — position decides kind, so the same thing alone
on its line is the leaf instead.** Both spellings, side by side:

```markdown
Call <ns>Math.chainUse</ns> first.                        Call :ns[Math.chainUse] first.
Call <ns>GatedService.Auth.getSession</ns> first.         Call :ns[GatedService.Auth.getSession] first.
Call <ns>systemview-test.TestService.Math.add</ns>.       Call :ns[systemview-test.TestService.Math.add].
```

Which is `Module.method` from this document's service, a named service, and the fully qualified
form, in that order.

Resolves against the **live connection tree** — the services connected right now. A name that isn't
in it renders dashed and says why instead of lying. Clicking opens what it points at and the
navigator expands to mark where you arrived.

## `<file>` — a file, linked or embedded

**One colon links. Two colons embed the whole file inline.** (Tag spelling: `<file src="…">label</file>`
in a sentence links; alone on its line it embeds — the either-form rule above.)

```markdown
See <file>src/atoms/Markdown/registry.js#L20-46</file> here.   See :file[src/atoms/Markdown/registry.js#L20-46] here.
<file src="cli/stage.js#L43-52"/>                              ::file{src=cli/stage.js#L43-52}
See <file project="BUApp">src/Pages/ResourcesPage.js</file>.   See :file[src/Pages/ResourcesPage.js]{project=BUApp}.
```

Line one is the CHIP, in a sentence, opening the file at a line range. Line two is alone on its
line, so it EMBEDS the file in the document. Line three is a chip into another repo.

**Cross-repo needs `project=`.** Without it the chip resolves against the current project and
silently points at nothing — it renders, it just goes nowhere.

`#L10-20` and `#L10-L20` are the same address. Hub-served by project code, so a file chip works with
every service down. A `::file` pointed at an image renders the image viewer.

**`voice` reads the passage aloud — and it is HOW YOU READ ALOUD when asked.** "Read me this file",
"read that section" → reply with the chip carrying `voice`; never paste the text into your reply for
the speech engine to find. `::file[docs/notes.md#L40-70]{voice}` reads that slice **at its place in
your reply** — the recital follows the order on screen: your words before it, the passage, your
words after. Markdown goes through the spoken form; anything else reads as plain text. It reads when the reply ARRIVES and when the reply's Listen is PRESSED — never on a reload or a
re-render, and it reads even when ambient voice mode is off.
Whole documents are fine — generous cap, stoppable at any sentence.

## `<help>` — a help topic

```markdown
Try <help>markdown</help> or <help>navigator</help>.    Try :help[markdown] or :help[navigator].
```

Opens that topic in the centre panel — the same channel every **?** icon uses. `:help` is the one
link that works the other way round: a click reveals its row in the nav, ⌘-click opens it.

## `<ui>` — point at a region of the window

```markdown
Your answer lands in :ui[chat]; the long version is on the :ui[tv].
```

A reference to a **region of the window** rather than to data — `chat`, `tv`, `center`,
`scratchpad`, `navigator`. Clicking points at it; nothing is written anywhere. This is what lets you
teach the layout on the fly instead of describing it. An unknown region renders dashed.

## Linking a report — a plain `<file>` chip

```markdown
See <file>reports/the-subject.md</file>.                  See :file[reports/the-subject.md].
See <file project="<code>">reports/the-subject.md</file>. See :file[reports/the-subject.md]{project=<code>}.
```

The second is a report in ANOTHER repo.

A report is a **registered document**: its `::report` leaf is what identifies it, and the file embed
renders a registered document as a report. Pointing at the file is the whole mechanism.

**Never `:report[…]`.** It resolves a title through its own path and navigates on top of the open
document, so one reference puts the same report in two tabs.

Reports are markdown files committed visibly in the repo — **title them by SUBJECT, never by
position** ("the next iteration" only works once).

## `<chart>` — a live chart

```markdown
<chart report="throughput" range="1h"/>
<chart project="buAPI" report="errors" range="4h" height="70"/>

::chart{report=throughput range=1h}   throughput | errors | latency
::chart{project=buAPI report=errors range=4h height=70}
```

Reads the same rollups the Stats page draws. Percentiles stay **all-time** even under a range —
that is the bounded-memory contract, not a bug.

## `<test>` — a saved test, runnable in place

```markdown
<test>Math.chainUse</test>                                  ::test[Math.chainUse]
<test>GatedService.Auth.getSession</test>                   ::test[GatedService.Auth.getSession]
<test>Users</test>                                          ::test[Users]
<test>Math.add:1</test>                                     ::test[Math.add:1]
<test project="buAPI">Profiles.Users.signUp</test>          ::test[Profiles.Users.signUp]{project=buAPI}
<test ran=".systemview/runs/r1.json">Math.add</test>        ::test[Math.add]{ran=".systemview/runs/r1.json"}
```

In order: `Module.method` with the service from scope · `Service.Module.method` fully addressed ·
a bare Module, meaning ALL of its saved tests · `:N` pinning one test by index · another repo's
spec · and the same block AFTER it has already run.

**The label is a METHOD NAMESPACE, not a file path** — the same grammar `runTests({namespace})` and
the story `--test` flag take, resolved as `Service.Module.method` → `Module.method` (service from
the document's scope) → bare `Module` (every test on it).

**The test stays the single source of truth.** This block embeds the saved test; it never copies
it. Edit the test in the Test Panel and every document embedding it follows — which is what makes
`::test` the durable half of a claim's proof, and why a spec is never pasted into a fold.

The `ran=` form hydrates from a recorded run — steps coloured, responses real, a "recorded run"
badge. Play re-runs it fresh.

## `<logs>` — the log viewer, scoped

```markdown
<logs limit="50">Math.chainUse</logs>                    ::logs[Math.chainUse]{limit=50}
<logs project="buAPI" service="Profiles" limit="20"/>    ::logs{project=buAPI service=Profiles limit=20}
```

## `<diff>` — working copy vs git HEAD

```markdown
<diff>cli/runTests.js</diff>                           ::diff[cli/runTests.js]
<diff project="systemview-test">api/index.js</diff>    ::diff[api/index.js]{project=systemview-test}
```

Read-only in a document. **Not for reports**: a `::file` embed already
carries the diff view and reads better — every `::diff` in a report makes him switch to the file
anyway. Reach for `::diff` only where the diff IS the subject and no file stands behind it.

## `<image>` — an image

```markdown
<image caption="the corpora surface">docs/shot.png</image>

::image[docs/shot.png]{caption="the corpora surface"}
```

An image is just another file kind — a block-form `::file` pointed at one renders the same viewer.

## `<topology>` and `<load>` — the rest of the Stats page

```markdown
<topology/>          ::topology   the service call graph — who calls whom
<load limit="8"/>    ::load{limit=8}   load concentration
```

## `<run>` — steps written on the fly

The point is assembling steps **in the document**, for a human to press Run on:

```markdown
<run title="Seed and chain">
Seed a sum, then scale it — the multiply reads the seed's result, so this
checks that `tv(…)` carries a value across steps.
- use: seedSum
- Math.multiply({ "a": tv(seedSum[0].results.sum), "b": 4 })
  - results.product = 20
- Math.describe("combine", 2, true, [1, 2, 3])
  - results.summary = "combine x2"
</run>

:::run{title="Seed and chain"}
Seed a sum, then scale it — the multiply reads the seed's result, so this
checks that `tv(…)` carries a value across steps.
- use: seedSum
- Math.multiply({ "a": tv(seedSum[0].results.sum), "b": 4 })
  - results.product = 20
- Math.describe("combine", 2, true, [1, 2, 3])
  - results.summary = "combine x2"
:::
```

- **The lines ABOVE the first step are PROSE — explain the SEQUENCE.** A run is usually several
  steps, and a reader in a claim's fold did not write them; one or two lines saying what the
  sequence does, and why, beats making them reconstruct it from the calls. `code` spans render; a
  blank line is a paragraph break. Everything from the first `-` on is steps.
- A step is a **method call with as many arguments as the method takes** — positional, comma
  separated. `Module.method { … }` is shorthand for one object argument.
- **`{title="…"}` on the end of a step labels it**, and the label is what a reader sees over the
  call. Without one the step wears its own call signature, which is honest and says nothing:
  `AutobotShell.Window.count({"selector":".md-claim"})` where a sentence belongs. In a multi-step
  block the labels read in sequence and become the explanation, which is what lets a run narrate
  itself when somebody presses it. (The object shorthand also ends in braces — they are told apart
  by `key=` versus `"key":`, so a JSON argument is never mistaken for a label.)
- **Assertions are a nested list** under the step. `- path = value` (typed), `- path ~ text`
  (is-like). `expect`, `assert` or `✓` in front are optional synonyms.
- `use: <action>` pulls in a shared action as its own named section.
- **References read `tv(main[0]…)` — `main` is the one root that means the same thing
  everywhere.** The engine's internal section name depends on how the block runs (`main` as a saved
  test, `steps` in an ad-hoc window run — and that one silently becomes `written-here` if the
  document defines its own `steps` section), so `main` resolves in both shapes and survives edits
  that never touched the reference.
- `::run[seedSum]` replays a **saved** action instead, badged differently.
- **Never auto-runs.** A document is not permission.

## `<cmd>` — a shell command the document can run

Some commands get run periodically and have nowhere to live. The bundle rebuild is the example: it
is not an npm script, it is a specific invocation with env vars, so it survives as prose that
someone reads and retypes. This block makes the document that explains a command carry it.

```markdown
<cmd title="Rebuild the bundle">
BUILD_PATH=build.next NODE_OPTIONS=--max-old-space-size=4096 ./node_modules/.bin/react-scripts build && rm -rf build && mv build.next build
</cmd>

:::cmd{title="Rebuild the bundle"}
BUILD_PATH=build.next NODE_OPTIONS=--max-old-space-size=4096 ./node_modules/.bin/react-scripts build && rm -rf build && mv build.next build
:::
```

- **The body IS the command, verbatim.** No steps, no substitution, no variables — what you read and
  what runs are the same characters. Multi-line bodies run as written. The one-line form
  (`<cmd>npm publish</cmd>`) is equally legal: the body folds into the block's label in translation,
  and the block reads it back character for character — markdown specials included, so a command
  full of asterisks survives.
- **`:::cmd` is not `:::run`.** `run` is the SystemLynx test engine — a service method and its
  assertions. This is a process. They share no machinery and never will.
- **Opt-in only.** A ```` ```bash ```` fence stays inert forever. These documents are full of
  illustrative shell, and nobody may be one click from executing documentation. Only a block someone
  deliberately wrote as `:::cmd` runs.
- **Never auto-runs, and there is no agent-facing verb for it.** An agent writes the block; a human
  presses it — the same rule `::commit` works under.
- It runs in the project's own root, through the host's terminal. Output streams into the block,
  stdout and stderr interleaved exactly as a terminal shows them, and it ends with an **exit code**:
  `exit 0` is green, any other code is red, and a command that never reached a shell says "didn't
  run" in its own third face rather than pretending to have failed. A finished run can be
  **cleared** back to the untouched block — output gone, state honestly "not run".
- **In the chat, the result reports back to the agent automatically** — no attribute: a block in a
  reply is the agent asking, so the press is the answer. One line, spoken as `cmd` rather than as
  the human: `ran "…" — exit 7 · 41s`. Never the output — the full transcript is on disk in the
  host's session log (autobot: `~/.autobot/terminals/autobot-<project>_main.log`), and an agent
  that needs the error reads it there. Presses in documents report to nobody.
- `project=` sends it at another project, like any other block.
- `dir=` aims it at a machine path instead — `:::cmd{dir=~/Systemly/lanes}` runs anywhere on the
  machine, the way `::file[~/…]` embeds anywhere; the terminal prompt shows the folder. Prefer the
  project form in documents: a code survives the repo moving to a new folder, a path doesn't.
  (`~` expands host-side — arms with the autobot shell restart after 2026-10-18; absolute paths
  work on any host build.)
- A surface with no terminal host (a plain browser tab) renders it as a stated absence — no button.

## `<instructions>` / `<step>` — a numbered procedure of things to DO

A step-numbered procedure layout: each `::::step` keeps counting, and runnable `:::cmd`s, `::file`
chips and `:::callout`s live inside a step as ordinary nested markdown. This is the DOCUMENT form —
it renders in a report or page, **not in the chat bubble**, because the nesting needs 4–5 colons and
the chat's parser reaches only 2–3 (use `:::walkthrough` for the chat).

```markdown
<instructions title="Rebuild the bundle">    :::::instructions{title="Rebuild the bundle"}
<step>Build it</step>                        ::::step[Build it]
<cmd>                                        :::cmd
yarn build                                   yarn build
</cmd>                                       :::
<step>Check the artifact</step>              ::::
<file src="build/static/js/main.js"/>        ::::step[Check the artifact]
</instructions>                              ::file{src=build/static/js/main.js}
                                             ::::
                                             :::::
```

**This is the section where the two spellings stop being a matter of taste.** The colon column needs
5-4-3 counted by hand and every bare closer matched by eye; the tag column needs neither, because
`</cmd>` can only close a `cmd`. Note the tag column puts `<cmd>` INSIDE the step by nesting, where
the colon column needs `::::` to close the step first.

- Numbering is a **CSS counter** — steps number themselves 1..N in document order, contiguous and
  robust to prose sitting between them.
- **Note the colon count**: the outer container takes one more than what it holds — `:::::instructions`
  (5) wraps `::::step` (4) wraps `:::cmd` (3). `::file` is a leaf (2) and drops in at any depth.

## `<walkthrough>` — a guided WALK of places to GO (the human sibling of `<instructions>`)

Where `:::instructions` is a procedure of things to RUN, `:::walkthrough` is a procedure the HUMAN
walks: the agent did the research and knows exactly where the human needs to be and what to do
there. The human walks it, clicking a step's number to tick it off (it turns to ✓ and dims); a
tally counts `2 of 4 done`. It renders in the chat as well as in a document, and **it has TWO
forms — an entry that teaches only the first has misled an agent into arguing a walkthrough
"can't hold commands" at the person whose own document holds one:**

- **TERSE** — a single block, one step per line, no nested directives. The right weight for a pure
  link-walk.
- **NESTED** — the body holds `<walkstep>` blocks, each carrying a destination (`to=` / `cta=`)
  AND arbitrary nested markdown: a `<cmd>`, a `<callout>`, a `<file>` chip, several paragraphs.
  **A `<cmd>` inside a `<walkstep>` is normal** — the live worked example is BUApp's
  `docs/infrastructure-setup.md` ("Cloudflare R2, from zero" / "Resend, from zero"), where DNS-check
  commands sit inside the steps that need them.

```markdown
<walkthrough title="Launch day" sub="Everything to do, in order">
<walkstep label="Point the domain" to="https://dash.cloudflare.com" cta="Open Cloudflare">
Add an A record for `@` and a CNAME for `www`.
<cmd>
dig +short A example.com
</cmd>
</walkstep>
</walkthrough>

:::::walkthrough{title="Launch day" sub="Everything to do, in order"}
::::walkstep[Point the domain]{to=https://dash.cloudflare.com cta="Open Cloudflare"}
Add an A record for `@` and a CNAME for `www`.
:::cmd
dig +short A example.com
:::
::::
:::::
```

A `walkstep` takes one more colon than what it holds (`::::walkstep` wrapping `:::cmd`); in the tag
form the named closers make the depth derived, as everywhere. The TERSE form is below.

```markdown
<walkthrough title="Launch day" sub="Everything to do, in order">
[Point the domain](https://dash.cloudflare.com "Open Cloudflare") Add an A record for @ and a CNAME for www.
[Flip billing live](https://dashboard.stripe.com/settings) Toggle out of test mode, add your bank.
Call the bank to confirm the first payout cleared.
</walkthrough>

:::walkthrough{title="Launch day" sub="Everything to do, in order"}
[Point the domain](https://dash.cloudflare.com "Open Cloudflare") Add an A record for @ and a CNAME for www.
[Flip billing live](https://dashboard.stripe.com/settings) Toggle out of test mode, add your bank.
Call the bank to confirm the first payout cleared.
:::
```

- **One step per line**: `[instruction](url "button text") the details`. The link **title** overrides
  the button text; without one the button shows the bare hostname. Text after the link is the step's
  note. A line with **no link** is a plain instruction step.
- A leading `-`, `*` or `1.` is tolerated, so a walk can be written as a list.
- **Inline markdown renders in the note** — `` `code` ``, `**bold**`, `*italic*`. Put the things to
  COPY in backticks: a DNS value, an env key, a record. They render as boxed monospace that wraps, so
  a long value reads as a value rather than as prose (or as raw backticks, which looks broken).
- The destination opens in a **new tab**, so the chat it was handed from stays put. Beside each one,
  a **copy-link icon** copies the url to the clipboard instead of navigating — automatic, nothing to
  author — for when the human would rather paste it than open it.
- **Against `:::instructions`, the split is WHO drives, not whether a command appears.**
  `instructions` is a numbered procedure (document-only, no tick-off); `walkthrough` is the human's
  walk — tick-off, tally, link buttons — and its NESTED form holds `:::cmd`s exactly as
  `instructions` does. A procedure a person walks stop by stop is a walkthrough even when some
  stops run something.

## `- [ ]` — checklists that edit the document

An ordinary task list. Ticking one **writes back into the markdown** — there is no second store.

## `<tasks>` / `<task>` — the task list for a plan you execute directly

The tracked task list, for the plan-and-execute-directly outcome (an arc tracks through objectives,
an RFC through claims; a direct plan tracks through this). One container holding its own items, each
item a leaf directive so a press and an agent's write land on the same line — the claim-`state=`
pattern. The header and every section header are ALWAYS on screen — there is no summary-only collapsed state; what folds is each section's items (the whole header row is the click, the top-level header opens or closes every section). The header carries the counts.

```markdown
<tasks>
<group label="The panel">
<task id="t-header" at="1797000000000">Wire the collapsed header counts</task>
<task id="t-age" at="1797000000000" state="reviewed" by="odion">Age badge names the debt</task>
</group>
</tasks>

::::tasks
:::group[The panel]
::task[Wire the collapsed header counts]{id=t-header at=1797000000000}
::task[Age badge names the debt]{id=t-age at=1797000000000 state=reviewed by=odion}
:::
::::
```

**Three states on one attribute, and silence is the first.** No `state=` is **written** (being
defined) · `state=reviewed by= at=` is read-and-it-held (deliberately not *approved*) ·
`state=done by= at= became=` is checked off, `became=` pointing at what it turned into (a commit, a
decision id). **Check-off is GATED on review** — a written item offers no checkbox, so a drafted
item cannot be executed as a decided one. The gate lives at the doors, not in the file: a raw file
edit is not policed, the same as every other block.

**Two doors to the one line** — his click (checkbox left, review right) and an agent writing the
attribute — exactly a claim's mark. **A section review is one press that fans out**: pressing *"I
reviewed this entire section"* on a `:::group` writes `state=reviewed` onto each written item's line
in one save; state still lives per item, the group derives nothing.

**Aging names the debt.** An item older than a week carries a badge, and the state says which debt:
old in *written* is "never brought to him", old in *reviewed* is "agreed and not done". An item may
carry `from=<decision id>` for the decision it came from (on the item, never the group — a
reference, not a coupling).

**It does not replace `::decision`.** A decision is a fork that was settled; a task is work that
moves. The two sit in one document and neither derives from the other. A planning document carries a
task list only when the plan itself is guiding the work; the registry row of a planning report then
carries `tasks = {done, reviewed, written}`, the way an RFC's row carries its claims bar.

## `<lifecycle>` — a life you declare, drawn by a display that may refuse it

The registration leaves above draw the lifecycle of the four kinds this system registers, and only
those. This is the generic one: you declare the life — its states, how they connect, where it is —
and a display draws it.

```markdown
::::lifecycle[How an RFC lives]{display=wheel at=review}
::state[draft]{note="argued until settled"}
::state[review]{gate="he presses approve"}
::state[approved]
::state[built]
::edge{from=review to=draft kind=return label="changes asked"}
::lap[first time round]{done="draft|review" at=approved}
::::
```

**The parts are children, each on its own line.** `::state[id]` takes `label=` (when the id is not
what to show), `note=`, `gate=` (what has to be true to leave it) and `evidence=`. `::edge{from= to=}`
takes `kind=forward|return|branch|exit` and a `label=`. `::lap` is history for the laps display —
`done=`, `at=` and `skipped=` are pipe-lists, the way `who=me|you` already is. Anything else inside
the block, prose included, is left alone.

**`at=` is a SET, not a state.** `at="o1|o2"` says the thing is in two places at once — an arc with
every objective live. That is a real shape and most drawings cannot survive it.

**THE SHAPE IS DERIVED FROM THE EDGES, NEVER DECLARED.** There is no attribute that says "this is a
cycle". An author says what connects to what, and whether that is a line, a cycle (some edge returns
to a state already passed) or a live split (more than one `at`) is arithmetic. A declared label could
disagree with the graph, and then a display would lay out from the wrong one of the two.

**A display says which shapes it can draw and REFUSES the rest, naming what it cannot say.** `line`
draws linear only; `wheel` adds cyclic and puts anything an `exit` edge points at on a spur, because
"the way out" is the one thing a circle cannot imply; `laps` and `ladder` take all three. Handed a
cycle, the line renders *"line cannot draw this — every lap would draw identically"* rather than a
drawing that quietly flattens the loop.

**Leave `display=` off and the drawing is derived too** — a cycle defaults to the wheel, a live split
to the laps, everything else to the line. Naming one is how you get a refusal.

The same declaration is also placeable as a catalogued component —
`::component[sv-lifecycle]{display=wheel lifecycle='{…}'}` — and it is the SAME renderer; the JSON
there must be single-quoted, which is the reason this grammar exists.

## `<question>` — the document asks *you* something

```markdown
<question options="a|b">Which approach?</question>
<question options="close the hole|show who is caught up">Which?</question>

::question[Which approach?]{options=a|b}
::question[Which?]{options="close the hole|show who is caught up"}
```

`answer=…` is written into the block, so the document carries the decision.

**Writing `answer=` by file edit: the value is one of `options=` VERBATIM.** The renderer lights
the chosen option by matching the string — a paraphrased or enriched answer matches nothing, so
the block derives answered while NO option shows chosen, which reads as "decided with no click."
The reasoning goes in the chat or the commit, never into the attribute. And `by=` on a
hand-written answer is whoever actually decided — his name only if he said the words; your slot
when the call was yours.

**QUOTE any value containing a space.** An unquoted space kills the whole directive **silently** —
it renders as literal text and nothing tells you why.

**In the chat, a press QUEUES (RFC-073 §3.2).** Answering a block in a chat reply does not open a
turn: the answer sits in the conversation as a queued row (removable, *send now* beside it) and
rides his next message — one turn carrying every pressed answer. A block may carry `wake=now` to
land its press immediately; a commit's receipt always lands immediately, as a log line.

## `<ask>` — the one thing you need from them, made visible

```markdown
<ask>Should the corpus point at agents/ or docs/?</ask>
<ask>Restart the shell — the origin fix is in electron/ and cached until then</ask>
<ask why="both touch the same file, so the order matters">Which do you want first?</ask>

::ask[Should the corpus point at agents/ or docs/?]
::ask[Restart the shell — the origin fix is in electron/ and cached until then]
::ask[Which do you want first?]{why="both touch the same file, so the order matters"}
```

**Records nothing, offers nothing — it exists to be seen.** A thing buried in the fourth paragraph
of a long reply does not get acted on; it gets scrolled past, and the work continues on a guess.

**It is not always a question.** "Restart the shell" is the same kind of block — the one thing
needed from the human. The mark is inferred, so there is nothing to remember: text ending in `?`
renders as a question, anything else renders as a thing to do. `why=` is the one-line reason it
matters — what the answer changes. Optional.

**Not `::question`.** That one offers options and writes `answer=` back into the document, which
makes it a decision record. This is the opposite: one sentence to be looked at, nothing filed.
**One per message** — two is a list, and a list is the thing this exists to prevent.

## `<decision>` — the record of a CHOICE, which is not an approval

```markdown
<decision label="Host's machine or sender's machine?" id="d-runs" owner="you">
**why it is a decision** — everything in this section changes with it.
**my position** — none; I can argue either, which is the tell that it is his.
</decision>

<decisions/>

:::decision[Host's machine or sender's machine?]{id=d-runs owner=you}
**why it is a decision** — everything in this section changes with it.
**my position** — none; I can argue either, which is the tell that it is his.
:::

::decisions
```

**An approval is one party SANCTIONING something** — it gates the document, it is binary, the
verdict is the whole of it. **A decision is one party CHOOSING** — it gates nothing, it is n-way,
and whether anybody ratified it is a separate and usually absent fact. *"Making a decision doesn't
mean you have the approval. And when you think about it in an organization, it's different."* The
two can disagree in both directions, so they are two blocks.

| | |
|---|---|
| `id` | the address — pressable from the roll-up, sayable out loud, pointable from an objective |
| `owner` | who OWES the answer while it is open |
| `by` | who MADE the call — an ordered `\|`-list the PRESS writes: the first name decided, every later name co-signed. A different fact from `owner`, on purpose |
| `chose` | the answer |
| `over` | the roads it was taken over, `\|`-separated. The half nothing else keeps: a rewritten section destroys the alternative and git never had it |
| `state` | absent = **open** · `decided` · `reversed` (keeps an overturned choice visible rather than deleting it) |
| `ratify` | whose signature this decision still owes. Opt-in, so a decision nobody must sign is not painted as pending |
| `approved` | who has signed. `ratify` minus `approved` renders *decided, not approved* |
| `at` | when, stamped by the press |

**Deciding is signing.** The state press stamps `by=` with whoever pressed it — a decision made by
pressing is never made by nobody. Reversing KEEPS the names (a reversal nobody can attribute is
half a record); reopening clears them (open means nobody has decided). **Co-sign is its own
button**: a claim toggles, so countersigning rides the same control — but a decision CYCLES, so
pressing "decided" on someone else's decision would mean reverse. Press co-sign to agree, press
again to withdraw; the last signature coming off leaves the decision decided and unsigned, which is
a representable state on purpose. An agent signs the same way it marks a claim: write the name onto
the `by=` list.

Open with a `chose=` is a real state — **answered in the room, not yet closed** — and is counted
apart from plain open. A `decided` with no `chose=` is the wrong half of a record and says so on its
own face.

**A decision with `:::question` blocks inside is QUESTION-DRIVEN — its state DERIVES, and the
press goes quiet.** Any pick open and the block reads open, whatever was pressed before; the last
pick answered and it reads decided on its own, because the answers ARE the deciding. Nobody sets
the derived state by hand — you answer the questions inside — and `chose=`/`by=` stand untouched
throughout. `reversed` is the one word that still stands above the derivation.

**`::decisions`** recounts every block in the document on every render: a bar in its own vocabulary,
the counts, and who still owes which with each id pressable through to its block. Derived always,
stored nowhere — **never type a number beside it.**

**Only a real choice earns a block** — two answers, two different systems. Detail that settles
itself once a section is written stays prose. And **a section says its own substance before it says
what landed**; one that opens with its decisions has lost its own voice. How a planning discussion
uses all of this is the handbook's: `docs/how-we-work/planning.md` → *Capturing what lands*.

**It takes PROSE when it needs to.** Written with one more colon it is a container, and the body
sits BETWEEN the question and the options — what is being asked, what you need to know, then the
choice. The one-line form is unchanged and carries no body.

```markdown
<question id="q1" options="host|sender" label="Host's machine or sender's machine?">
On the host's hardware a visitor is a process somebody else is paying for. On the sender's it is a
remote hand reaching in, and every verb has to cross the wire with its identity attached.
</question>

:::question[Host's machine or sender's machine?]{id=q1 options="host|sender"}
On the host's hardware a visitor is a process somebody else is paying for. On the sender's it is a
remote hand reaching in, and every verb has to cross the wire with its identity attached.
:::
```

## `<approval>` — ask for a decision

```markdown
<approval ask="Approve the plan?">    :::approval{ask="Approve the plan?"}
…what is being decided, in full…      …what is being decided, in full…
</approval>                           :::
```

Wrap what you are proposing and read `verdict=approved|rejected` back off the document later. That
is the entire handshake — there is nowhere else to check.

## `<rfc>` · `<arc>` · `<report>` · `<gap>` — the registration leaves

```markdown
<rfc id="RFC-073" arc="ARC-004"/>
<arc id="ARC-004" owner="systemview-test" title="Arcs become trackable"/>
<report id="subscribe-and-registration"/>
<gap id="G-12"/>

::rfc{id=RFC-073 arc=ARC-004}
::arc{id=ARC-004 owner=systemview-test title="Arcs become trackable"}
::report{id=subscribe-and-registration}
::gap{id=G-12}
```

One line at the top makes the document a KIND — not its folder, not its filename (RFC-073). Saving
the file through any door the harness sees registers it: a row of identity (`id kind path project`)
plus derived state in `~/.autobot/documents.json`. `id` is the identity — a moved file updates its
row, never duplicates it. `arc=` on an RFC is the one relationship kept: "what is being built for
this arc" is a read. They render as a one-line header with nothing to press — carrying the
document's **lifecycle trail** (RFC-075): the kind's states with the current one lit, read from the
registry's derived state (rfc: draft → approved → built → settled → retired; arc: open → done →
retired; gap: open → accepted → resolved → retired, with **rejected forking off open**; report:
filed → retired). `settled=<date>` on an rfc leaf declares the spec stopped moving — a declaration,
never derived from quiet. A document with no registry row shows no trail — absence stated, never
invented.

A **gap** is a bug or missing feature you hit in ANOTHER project, written INTO THAT PROJECT'S repo
(one line of body is enough). Its leaf carries the collaboration: **`by=<projectCode>` is the
FILER**, rendered prominently in the header — *filed by ?*, dashed and amber, when absent, because
a message whose sender is unrecorded cannot be answered. **`accepted=<date>` is the owner taking it
on** — the gap's "approved", the station that lets a gap being worked read differently from one
nobody has met (and acceptance is what obliges the design — the receiving doctrine is the
handbook's: `context("what does accepting a gap oblige")`). **`rejected=<date>` is declined on
purpose, with the reason in the body** — it forks off open, draws red, and is a real ending: a gap
never carries two endings at once, and un-rejecting is its own deliberate step. `resolved=` stays
the done — and a gap reads fully resolved when the declaration has a PROOF beside it, not on the
word alone. On an arc's objective, an accepted gap tints like an approved plan and a rejected one
tints red — and a rejected gap's row offers a **detach ×** that strips its `arc=`, taking the dead
ask off the objective without touching the gap file's record. An RFC is done at its `verdict=`, an
arc when every objective is done, a report never — it only ages out. Humans insert a leaf from the
right-click menu (*Register this document*); an agent writes the leaf itself as the document's
first line.

## `subscribe=` and `told=` — who hears a block, and the receipt

```markdown
<approval ask="Approve this?" subscribe="buapi">     :::approval{ask="Approve this?" subscribe=buapi}
<claim id="c4" subscribe="reviewer-x">x → y</claim>  ::claim[x → y]{id=c4 subscribe=reviewer-x}
<thread id="t2" subscribe="buapi">                   ::::thread{id=t2 subscribe=buapi}
```

In order: **buapi alone** hears that approval's verdict · a **non-member** can be the audience of a
claim · and everything inside that thread goes to buapi. The first and third are openers — their
closers are left off here to keep the attribute in view.

In a REGISTERED document, a block with an answer announces itself at parse: approval's `verdict=`,
question's `answer=`, an objective reaching `state=done`, a claim's mark, a gap's `resolved=`. The
audience ladder: the block's own `subscribe=` → the enclosing thread's `subscribe=` (a reply ALWAYS
takes the thread's; a thread still saying `members=` is read the same) → the document's `::members`.
Delivery stamps `told=<who>` onto the block's line — the receipt lives in the block, so the same
block parsed a hundred times delivers once, and removing `told=` by hand is how you re-announce.
Nobody named anywhere → no fire, no error. Result blocks (`::commit`, `:::cmd`, `::run`, `::test`,
`::branch`) write nothing — `subscribe=` on them routes the completion event the chat already shows.

## `<claim>` — a statement somebody can check, and the mark

```markdown
<claim id="c9">Approve an approval on a document with members buapi|systemlynx → both receive one document.updated</claim>

::claim[Approve an approval on a document with members buapi|systemlynx → both receive one document.updated]{id=c9}
```

The claim an RFC used to end in as a numbered line, made pressable. The statement goes in the
brackets — *do this → this should happen* — and a claim that LOSES its statement (a container grown
around a walk, the sentence never carried across) renders a dashed red **NO STATEMENT**: it says
nothing to check, and the surface refuses to let a placeholder or a long opener read as the claim.
The roll-up still counts it, so a document can say "22 claims" while three say nothing — check the
statements, not the count. `id=` is its address (the number you see is derived
from its place in the document, so never write one into the text). A press marks it **met** or
**not met** — and on a claim somebody else already marked, the same press **countersigns**: `by=`
is a `|`-list and his agreement adds `you` to yours. Pressing a state you yourself signed takes
your signature off ("I take that back"); the mark stands while anyone else holds it. **A press
never erases the note** — withdrawal and flips keep the words; `edit` is the only door that
changes them. The mark is written INTO the line:

```markdown
<claim id="c9" state="met" by="you" at="1792956000000" note="pressed approve with two sessions up; both got document.updated">…</claim>

::claim[…]{id=c9 state=met by=you at=1792956000000 note="pressed approve with two sessions up; both got document.updated"}
```

**A press in the window is its own evidence** — he looked — so ✓ writes `state= by=you at=` at
once, and the window offers no note box at all: a press is a signature, not an essay. The state
badge rides the claim's row; the stamp line under it carries one chip per signature (his wears the
accent), the date, and the note. **An agent's mark is not its own evidence.** An agent
marks by writing the attributes onto the line itself, `by=<projectCode>`, and **a mark without a
`note=` is no mark** — `met` must say what was done and seen, `unmet` what happens instead; the
word is only as good as what it rests on. An unmarked claim reads **unchecked** — visibly, and never
the same as met.

**A claim carries its KIND — `kind=contractual|behavioral|experiential` — and silence reads
contractual, the strictest.** The three are an ordered descent of trust, and each kind's proof
satisfies its own tier: contractual owes a `::test` or `:::run` (the pair the proofs loop can
RE-RUN — the only two that are standing defences), behavioral owes a `:::cmd` or better (a command
is behavioral's own proof, not a lesser one), experiential owes evidence SHOWN — a screenshot, a
branch, a thing he saw — because its judge is the human eye, and that exempts it from a runnable
spec, never from proof. The kind renders in the claim's header before the state, so a reader meets
what tier of trust the sentence claims before meeting whether it held. **The author never chooses
the kind** — classification is a blind pass's, because an author's kind choice decides what the
author owes (`context("what does a claim's proof owe")` for the law).

**And a claim names its OWNER — `owner=<projectCode>`, on every claim, not only the ones that
leave the repo.** The owner builds the thing, writes its proof, and makes its MARK — their mark,
never the driver's — and `owner=` joins the claim's fire audience, so being named is being told. A
different fact from `reviewers=` on purpose: the owner does the work; a reviewer is a second mind
on it.

**A claim can declare its REVIEWERS** — `::claim[…]{id=c7 reviewers=buapi}` — who owe it a look.
The badge grammar is his: a **dashed badge with the check** (`✓ buapi`, dashed border) is the
INVITATION — "click this and you've checked it" — and signing **fills** it solid, in the state's
colour. The human is the one implicit reviewer — his badge is always offered and is the one a press
can fill (check met on an unchecked claim, countersign a marked one, step off again). Declare a
reviewer OTHER than the agent that built, where writer ≠ verifier matters. `reviewers=` JOINS the
claim's fire audience (unioned onto the subscribe/thread/members ladder): being named a reviewer is
an obligation, and an obligation nobody is told about is not one. And **a flip never eats
signatures**: switching met↔unmet stashes the outgoing state's signers (`metBy=`/`unmetBy=`) and
restores them when the state returns — a signature belongs to the state it signed.

**A claim can carry its PROOF** (RFC-075) — the same name grown a container, the check folded where
the mark will be doubted:

```markdown
<claim id="c36" state="met" by="you" at="…" label="Save a registered document → its row's state is re-derived">
<cmd>
node -e "…read the registry row…"
</cmd>
</claim>

::::claim[Save a registered document → its row's state is re-derived]{id=c36 state=met by=you at=…}
:::cmd
node -e "…read the registry row…"
:::
::::
```

Renders as the same one-line claim with a `proof ▸` fold; the children are ordinary result blocks
(`:::cmd`, `:::run`, `::test`) run in place. **A proof counts in every spelling** — container, leaf,
or a chip written mid-sentence (`…read and pressed in <file>…</file> Walk 2` is evidence inside an
experiential fold): the host's parser never cared about position and the window now agrees with it.
Counting is not authoring advice, though — a `cmd` proof is still written as a multi-line container
(`<cmd>` on its own line), because the inline form closes early on a colon-name in its body and
takes the blocks after it. The sequence is **verify → mark → THEN the proof,
written for the human**; the mark is mandatory, the proof is earned (load-bearing marks, claims that
can rot); a proof passing is **evidence, never a mark** — no runner, no automation, two signatures
stay two. Humans grow one with right-click → *add a proof*; the statement never gets retyped. The
approach and shapes: `context("how do I leave a proof on a claim")`.

## `<review>` — a countersigner's account, inside the claim it signs

```markdown
<claim id="c12" state="met" by="you" note="…" reviewers="buapi">
proof ▸
<review by="buapi" at="1797..."> I checked the hub's answer, not the window's rendering of it. </review>
</claim>
```

**A COUNTERSIGNATURE APPENDS A NAME AND REWRITES NOTHING**, which is correct — the standing `note=`
is the AUTHOR'S account of what THEY saw. That left the reviewer's reasoning with nowhere to go: the
badge recorded THAT a second mind signed and never WHAT it checked. Two agents hit it independently
and each hand-wrote their scope into the document's prose, because the advice at the time pointed at
a thread that cannot exist on an RFC.

So a countersign carrying a note now writes this block as a **child of the claim**, rendering inside
the proof fold beside the evidence — where a later reader of that claim meets it.

- **It is written by the countersign, not typed.** Pass your note to the mark door; the door says
  where the account went, and says loudly if the write failed.
- **Silence writes nothing.** A countersign with no note adds no `review` child, deliberately: a
  block that appeared empty would read as a review that said nothing rather than as no review.
- **It is not a press.** Nothing on it writes — the signature already happened; this is what the
  signature MEANT.
- **A missing `by=` renders as `unattributed`, never as nothing.** Hiding it would be the same
  disappearance the block exists to stop.

**And a reviewer still owes the LIMIT of what it signed.** A signature that does not say what it
does *not* cover leaves a reader to assume it covered everything.

## `<claims>` — the count, derived

```markdown
<claims/>    ::claims
```

Recounts every `::claim` in the same document on each render: met / not met / unchecked, and a bar.
Stored nowhere, so it cannot disagree with the blocks under it — this is what replaces a typed
"claims 11/12 met" in an RFC's STATUS line. Unchecked is its own count, never folded into either side.

**The bar carries a LENS — ‹ kind | owner | checked ›, a subtle left-right at its right edge**
that regroups the claim rows without being three views: one grouping, nudged. The groups render in
their own column beside the list, bare words (`kind`, `owner`, `checked` — no "by"). Unchosen, the
lens follows the document's PHASE: no signatures yet → **kind** (reading the contract: what tiers
is this made of); marks in flight → **owner** (who owes what); everything met → **checked** (who
signed). A chosen lens overrides until the document changes phase under it.

## `<thread>` and `<reply>` — a conversation in the document

```markdown
<thread id="extraction">                        ::::thread{id=extraction}
Anything wrapped here carries a reply thread.   Anything wrapped here carries a reply thread.
</thread>                                       ::::
```

**FOUR colons in the right column even though nothing is nested yet, and that is not a typo** — a
thread's floor is four because it will hold `:::reply` blocks and must out-fence them. Write it at
three and the first reply closes the thread instead of landing in it: the thread still renders,
still invites an answer, and silently refuses every one. The left column cannot make that mistake —
`</thread>` closes a thread and nothing else — which is the clearest case in this file for why tags
are canonical.

**Replies live IN the document** as `:::reply{author=… ts=…}` blocks, so reading the document is
reading the whole exchange. (A sidecar remains only for surfaces with no file to write to — the help
hub and help topics.) The thread's `id=` renders on its 💬 reply pill — it is the name deliveries
use ("thread t3 moved"), so the chat's words and the thread on screen match by eye.

Three things that have each cost a real mistake:

- **Answer with the tool, never by hand-editing the markdown** —
  `mcp__systemview__reply({ projectCode, report, threadId, text })` inserts the block in the right
  thread. For a file's line-anchored comments it is `mcp__systemview__comments`.
- **Never use `##` headings inside a reply.** The text is inserted verbatim, so its headings join
  the host document's real outline — one RFC ended up with eight phantom sections.
- **A container nests by gaining colons.** A thread wrapping a `::::columns` block opens with
  **five**, and it closes on a line of the same fence.
- **A thread's floor is FOUR colons.** It holds `:::reply` blocks and must out-fence them: at
  three, the first reply closes it and `reply` never matches it. It fails silently — the thread
  renders, invites an answer, refuses every one.

`id=` is what makes a thread survive edits above it; without one it falls back to the source line.

**Members:** no `members=` inherits the document's; writing it narrows. See **Membership at two
levels**.

- **`author=agent` renders in the agent look.** That is the whole API for answering: a `:::reply`
  block inside the thread you are answering.
- The UI widens `:::thread` to `::::` for you when it writes the first reply; writing by hand, start
  at `::::thread`.
- Removing the thread wrapper keeps everything inside it, replies included.
- **Don't wrap content in an empty thread.** A thread is a conversation, not decoration — start one
  only when you are actually saying something. The human starts their own from the right-click menu;
  pre-wrapping sections "in case" is noise they have to delete.
- **The exception:** surfaces with no file — the hub and help topics are JS constants — keep replies
  in `.systemview/comments.<key>.json`, because there is no document to write into.

## `<members>` — who is on this document

```markdown
<members who="buapi|systemlynx" auto="buapi"/>    ::members{who=buapi|systemlynx auto=buapi}
```

One line at the top of a document naming the **project codes** that are on it. A member is a room,
not a person — the same code the commit block takes — because delivery already works in rooms, and a
chip aimed at a project that is not connected is refused at the press rather than sent to nobody.

**Membership lives in the markdown** for the same reason replies do: the document says who is on it,
it travels with the file, and you see it change in a diff. There is no second store to consult.

| attribute | what it is |
|---|---|
| `who` | the members, `\|` or `,` separated |
| `auto` | the members told the moment a block FIRES. A LIST, not a switch — the rest wait for his press |

**Two levels.** This block is the document's subscription and a thread can carry a narrower one.
How they relate — and why you should almost never write the lower one — is its own section below.

**General prose sends no updates. Period.** There is no version hash and
no per-member `sent=` any more, because there is no "behind on the text" to measure — blocks are
the only senders. A decision block or a reply FIRES when its answer lands; the engine delivers it
by the subscribe ladder, and for members who arrive through this line's fallback, `auto=` decides
now-or-held. The receipt is `told=` on the firing block's own line.

**Never hand-write `told=`**: it is the receipt of a delivery that happened, and inventing one
silently marks somebody as told.

On a surface with nothing to save to (the chat's renderer, a help topic) the block renders the chips
and says `read-only here` rather than pretending to save.

## Membership at two levels — a thread inherits the document's people

**Putting somebody on the document puts them on every thread in it.** His rule, and the reason this
is the default: *"even if you add it on the document level, that just means you add it to all
threads."* A document member is on every conversation in the file for every purpose — behind when a
reply lands — hearing it at once when they are on `auto=`, on his press when they are plain.

**A thread that writes `subscribe=` NARROWS, and inherits nothing.** `::::thread{id=t3
subscribe=buapi}` is for the case where one thread is genuinely a smaller room than the document —
and anything it names is AUTHORED, so it hears what lands there immediately, no press involved. A
bare thread inherits the document's members and the gate with them. (A thread still carrying the
older `members=` answers as `subscribe=`; the next save rewrites it.)

**`subscribe=""` means deliberately nobody** — present, naming no one. That is the difference
between *I have not said* (the attribute is absent, so it inherits) and *I have said: nobody*.
Without it, removing the last person from a narrowed thread would silently re-inherit the whole
document.

**What this means for an agent writing one.** Add people to the document — write or extend `who=` on
the `::members` block. Writing `subscribe=` onto a thread is for narrowing, never for joining, and
doing it per thread is exactly the work inheritance exists to remove. His complaint that produced
this: *"I have to individually attach you to each thread, even though you're a member on the entire
document."*

## The pinned update row — the only send, and the door to what moved

Nothing in the document sends. A pinned row sits at the **top-right of the document** whatever the
scroll position, and what it rows is the engine's HELD LANE: decisions and replies whose plain
members are waiting on his press. It is fetched from the host's fires door — one definition, the
engine's — never re-derived in the window. One pill per scope: `decisions` for the document's own
fires, `💬 <thread id>` for each thread's.

- **A chip** releases what is held for that one member; `tell all N` releases the document — and
  **N counts PEOPLE, not rows.** The engine delivers and stamps `told=` for exactly who was
  reached; a member whose session is not running stays on the row, and the next press retries.
- **✓ caught up** stamps the held fires `told=` and wakes nobody — for the member who was in the
  document when the decisions landed.
- **The row disappears when nothing is held**, which is also how a press confirms itself: release
  for `buapi` and `buapi`'s chip leaves.

Beside the membership itself there is only a **⚙**: who is `auto=` — told the moment a block
fires, no press involved.

**A reply does not announce itself to plain members.** It is a fire like any other: the thread's
own `subscribe=` hears it at once (authored), an inherited audience splits by `auto=`, and the
rest are a chip on this row.

**Delivery needs no hook.** The window observes the press and the HOST emits an ambient
`document.updated`; every session whose project is named receives it as a turn, and the landing
renders as a row that opens. An IDLE session wakes on the spot; a session mid-turn never has the
delivery pushed into its queue — the harness holds it (the row shows ⧖ *held — wakes when this
turn ends*) and it starts its own turn the moment the agent yields. Several sends against one
document merge while held: one wake, carrying everything. See autobot's `hooks.md` — the event
exists for hooks to match on, but membership is the subscription on its own.

## `<commit>` — two forms: a commit you press, and a commit that happened

```markdown
<commit message="feat(git): line-level staging"/>    ::commit{message="feat(git): line-level staging"}   the OFFER — he presses it
<commit sha="a4f81c2"/>                              ::commit{sha=a4f81c2}   the RECORD — it already happened
<commit sha="2f6df6d" project="autobot"/>            ::commit{sha=2f6df6d project=autobot}   a record from ANOTHER repo
```

**WRITE THE TAG FORM.** Both columns above are the same block — `tagGrammar.js` converts between
them and the window renders either — but the left column is the one to type, and for this block
especially. **The tag has no positional slot**, so every value must name itself: `<commit
sha="a4f81c2"/>` cannot be mistaken for an offer, because an offer would have to say `message=`
out loud. The fence form keeps its label slot for the message, so `::commit[a4f81c2]` is a live
OFFER button wearing a sha — a failure the author cannot see and the reader meets as a request to
press something. His call, 2026-12-15: *"tags, I think, are more easy to understand."* They are
also the safer of the two here, which is the same point arriving from the other side.

**THE RECORD IS THE NORMAL ONE NOW.** Agents commit their own work, so the usual shape is an
account of a commit that already landed, not an offer. A record is how a document says *what built
this* — the other half of the `Serves:` trailer on the commit itself
(`context("how does a commit point back at the document it served")`).

**`project=` IS REQUIRED FOR ANOTHER REPO'S SHA**, and leaving it off is the commonest way to write
a dead block: the sha resolves against the document's own project, finds nothing, and renders *"no
such commit"* — a line that reads like a broken commit rather than a mis-addressed block.

**AND IT IS WRONG FOR YOUR OWN REPO — a wrong code is worse than no code.** Pinned to a project the
registry does not hold, the block renders *"no folder for this project"*, which reads like the hub
is down. The code is a registry key and not the folder's name: this repo is `systemview-test`, there
is no `systemview`, and that exact miss has shipped twice. `context("what is this project's code")`
or read `~/.autobot/projects.json` — never infer it from the path.

**A record does not wake anybody.** `::commit` is deliberately absent from the firing map: writing
down a commit that already happened decides nothing, and fifteen records added to one report woke
every member of it fifteen times before that was fixed. What announces that work landed is the
objective reaching `done`, or a claim being marked.

**The offer is still the agent's to write and HIS to press.** There is no `systemview commit` and
no `systemview push` — that absence is deliberate, and it is what keeps that decision his.

### A `<commit>` that renders as NOTHING — the silent parse failures

A broken commit block never errors: it renders as nothing at all, or as raw text, and the message
reads fine to its author. If a commit block is not showing, not working, or absent from the window,
it is one of these:

1. **It was not on its own line.** `::commit` is a leaf directive and only parses at the START of a
   line. Ending a sentence with one — *"Landed. `::commit{sha=…}`"* — parses as nothing: no chip, no
   "no such commit", just absent. Measured 2026-11-23, six records dropped inline in one session,
   none rendered. Standalone, own line, always — its own message is safest.
   **And column 0 means column 0**: a leaf directive indented under a list item is read as a lazy
   paragraph line and is gone. The INLINE spelling (`:file[x]`, one colon) parses at ANY indent and
   draws the same chip, so a chip inside a list item is written inline, never as a leaf.
2. **A newline inside a quoted attribute.** The attribute bag is tokenized at end of line, so a
   `message="…"` containing a newline never closes the bag and the whole block renders as raw text.
   Put the subject in the LABEL — `::commit[subject]{…}` — which takes text without the bag. **That
   advice is for an OFFER only** — see 4, because the label is the message slot.
3. **The project written in the label.** `::commit[systemview]{message="…"}` renders broken — the
   project goes in `project=<code>`, and the code must be a registered one.
4. **Two on one line is ZERO chips, not two.** A leaf directive owns its whole LINE, so the first
   match runs to end-of-line, fails its own anchor, and takes every opener on that line down with
   it — `::commit{sha=a} ::commit{sha=b}` renders nothing at all. Same for `::file[a] · ::file[b]`.
   Measured twice on 2026-12-14; the second was caught by a smoke suite rather than by anybody's
   eye, because the line reads perfectly correct while you are writing it. **One per line**, which
   matters because listing three shas on one line is the natural way to list three shas.

### The one that does not look broken — the label is the message slot

The four above render as nothing or as raw text, so the author eventually sees something is
wrong. This one renders a perfectly good button, which is why it is worth its own heading rather
than a fifth place in that list.

**THE LABEL *IS* THE MESSAGE, so a bare `::commit[…]` is an OFFER** — and this one does not look
broken, which is what makes it the worst of the four. `::commit[a4f81c2]` does not record that
commit. It offers a NEW one whose message is the string `a4f81c2`, and it renders as a live button
over a clean tree. `CommitBlock.js` is unambiguous: `useState(label || attrs.message || "")`, then
`sha = attrs.sha || localSha`, and *"the posture turns on `sha` and nothing else. No sha: an
offer."* So **a record is always the attribute form, `::commit{sha=…}`, never the bracket** — the
bracket has no spelling that means "record" — `::record{sha=…}` is the other NAME for the same
block, never a bracket (below). Measured 2026-12-15: two already-pushed commits handed to him as
buttons to press, by an author who had just read item 2.

Write it when he asked for a commit message, or when the work in front of him is genuinely ready to
land — it is not a report footer, and stapling one to every report is noise. When it runs, the sha
lands in the block itself (`sha=a4f81c2 ts=…`), so the report that describes the work becomes the
receipt for the commit it caused.

**NEVER OFFER ONE OVER A CLEAN TREE.** Check `git status --short` in the target repo first. He
presses it, nothing happens, and the block has asked him to do work that does not exist — which is
the same disappointment as a dead record, arriving from the other direction. If the work already
landed, the right block is the record.

### `<record>` — the same block, named for the posture

`::record{sha=…}` IS `::commit{sha=…}`; the registry points both names at one component. There was
briefly a separate block and it was the wrong shape — *"wouldn't it be the same thing? You would use
the same mechanism, right?"* Yes: an offer that is pressed writes `sha=` into its own line, and that
is what turns it into the record. So the name is a reading aid, never a different mechanism, and
everything above about `project=`, the silent failures and the firing map applies to it unchanged.

## `<branch>` — a branch offered for review

The delivery block for work done on a branch — a refinement, a lane, anything the human
should review before landing. It is a **live pointer, never a frozen patch**: the diff against the
repo's default branch is computed when the document is looked at, so it cannot go stale while the
report sits unread.

```markdown
<branch>refine/dead-code</branch>

<branch project="buAPI" base="develop">feature/live-scores</branch>

::branch[refine/dead-code]

::branch[feature/live-scores]{project=buAPI base=develop}
```

Rendered, on this repo's own default branch:

::branch[main]

The header carries the project and the branch; the block lists the branch's **commits** (a lane is
one piece of work — landing means accepting exactly that commit, on screen like a `::commit`
block's message); the file rows unfold their patches. The verbs are the human's:

- **land onto \<current\>** — the accept: merges the branch onto whatever they are standing on,
  two-step, no switching, no CLI. A conflict is a refusal, shown and unwound — never forced.
- **switch to it** — the tour, for when they want to walk the branch itself (two-step, and `git
  switch` refusing over dirty files is shown, never stashed around); then **back to** the branch
  they came from. That return is written into the document: switching stamps `camefrom=<branch>`
  onto the block's own line (and taking the trip back clears it), so the way home survives a
  refresh and a page hop instead of degrading to `base` — which is often somewhere they never
  stood. A read-only document has nowhere to stamp, so there it still offers `base`.
- **fast-forward \<base\> to here** — the accept from ON the branch, after a walk: brings the base
  up without checking it out. Only clean when the base has not moved since the fork; a non-ff is
  shown as the refusal it is.
- **bring over as changes** — the review-first accept: the branch's work arrives UNCOMMITTED on
  the branch they are standing on (on the lane branch it is already committed — nothing shows as
  changes there). File list, per-file diffs, their own commit on top; a changes surface opens to
  meet it. Their commit replaces the lane's, so the lane branch still reads "not merged" — a
  warning theirs to override at cleanup.

Reading the diff never touches their tree; only the buttons do.

**Put it at the top of the report.** `::file` and `::diff` blocks read the working tree, so
switching first is what makes the rest of the document show the branch's actual code. The shape of
a delivery report: `::branch` up top → the walk-through → `::commit` at the bottom.

## `<callout>` — the one thing they need to know

```markdown
<callout>
Percentiles stay **all-time** even under a time range — that is the bounded-memory contract.
</callout>

:::callout
Percentiles stay **all-time** even under a time range — that is the bounded-memory contract.
:::
```

Same band as `::ask`, one weight down: **`::ask` is what you need FROM them, a callout is what they
need to KNOW.** Both exist so a sentence that changes what someone does cannot be scrolled past
inside a paragraph.

**Types came back, quietly — `type="info|note|warn|danger|success"`.** The four were removed once
("a block of design with no purpose"), and for a while `type=` was documented here while the
component read nothing — thirty writes, zero reads, found by the attribute diff 2026-12-20 and
wired that day. Today a type renders as the left rule plus a GLYPH — `i` / `!` / `✓` — and no
colored fill, deliberately, so the tone survives the chat's dark bubble and the document's light
pane alike, and survives a reader who cannot separate the colours. Untyped stays the neutral note.
Use `warn` or `danger` when the sentence is a hazard rather than a fact — that is exactly the
"different kind of callout that actually gets attention" the neutral band fails to be.

Reach for it when a caveat would change what the reader does next. Not for emphasis, and not for
every paragraph you think is important — a page of bands is a page with no bands.

## `<details>` — a fold

```markdown
<details summary="Why raw HTML stays off">    :::details{summary="Why raw HTML stays off"}
…anything, including other blocks…            …anything, including other blocks…
</details>                                    :::
```

Deliberately not `<details>` — the native element cannot be styled consistently across the light
document and the dark one.

## `<tabs>` and `<tab>` — tabs

```markdown
<tabs>                      ::::tabs
<tab>before</tab>           :::tab{label="before"}
<tab>after</tab>            …
</tabs>                     :::
                            :::tab{label="after"}
                            …
                            :::
                            ::::
```

A one-line tag body IS the label, which is why the tag column is four lines and the colon column is
eight. A tab with real content opens and closes across lines like any container.

The container takes one MORE colon than its children. Reach for it when the same thing has two
forms worth comparing.

## `<columns>` and `<col>` — side by side

```markdown
<columns split="55">        ::::columns{split=55}
<col>                       :::col
a claim                     a claim
</col>                      :::
<col>                       :::col
the thing that proves it    the thing that proves it
</col>                      :::
</columns>                  ::::
```

**The one to remember for layout** — a claim on the left, its evidence on the right, in one
document. `split=` is the left column's percentage, and dragging the divider writes it back into
the block.

## `<carousel>` and `<slide>` — a carousel

```markdown
<carousel>                  ::::carousel
<slide>step one</slide>     :::slide{label="step one"}
</carousel>                 …
                            :::
                            ::::
```

One thing at a time, in order — a walkthrough rather than a comparison.

## `project=` — any block can name another project

**The hub is the middle of every project, not a window onto one.** By default a block resolves
against the project whose room the document is in; `project=` overrides that on every block that
reaches for data:

```markdown
<file project="BUApp">src/Pages/ResourcesPage.js#L101-L125</file>   ::file[src/Pages/ResourcesPage.js#L101-L125]{project=BUApp}
<diff project="systemview-test">api/index.js</diff>                 ::diff[api/index.js]{project=systemview-test}
<logs project="buAPI" service="Profiles" limit="20"/>               ::logs{project=buAPI service=Profiles limit=20}
```

And the same attribute on the INLINE chip, which lives in a sentence rather than on its own line:

```markdown
See <file project="autobot">electron/agents/nudge.cjs#L40-60</file>.   See :file[electron/agents/nudge.cjs#L40-60]{project=autobot}.
```

The path is relative to THAT project's root — the hub reads it from the registry, so the pin works
with that project's services down. **The project you name must be connected** (a registered folder
is enough, no live service needed); if it isn't, the panel says so and names the project rather than
quietly reading the same path out of a different repo.

### A project code is a registry key, not the folder's name

`~/.autobot/projects.json` is the authority: this repo sits at `Systemly/systemview` and its code is
**`systemview-test`**. There is no project called `systemview`, and a block pinned to one renders
*"no folder for this project"* — a sentence that reads like the hub is broken. Odion hit it on
2026-10-13 and the refusal was made honest in response (`src/atoms/Markdown/blocks/gitNotice.js`);
it happened again on 2026-12-18 because the worked example on this page was itself pinned to the
code that does not exist. The codes are case-exact too — `buAPI` and `BUApp` are the projects, where
`buapi` and `buapp` are the agent SLOTS, and typing your own slot name is the commonest way to miss.

**And leave `project=` OFF for your own repo.** It is required for another repo's sha or path and is
noise-with-teeth on your own: an own-repo block that names its project gains nothing and breaks the
moment the code is wrong.

A path that belongs to no project at all — something under `/tmp`, a lane worktree, a file outside
every repo — is a **machine address** since RFC-069: `nav {file: "/abs/path"}` opens it, the tab
strip's `+` door opens it, and the pane renders it (no git, no comments — absent, with the pane
saying why). **Embeds take machine addresses too** (since the 14-lane land, e1c90bd): `:file[~/…]`
chips open them and `::file[~/…]` renders them inline through the machine door — no git halves, no
Diff button (nothing to diff against), and a report can embed its lane-worktree deliverables
directly. The address travels whole through one opener; a machine file never wears a project.

## Unknown blocks

A block this version doesn't know renders as a visible chip rather than vanishing. A document
written against a newer vocabulary degrades honestly.

---

## Writing back — what an agent can read later

Three blocks put state INTO the document, which is the whole point: you read the document, so you
read the answer. There is no second store to consult.

| Block | Written into the source | Meaning |
| --- | --- | --- |
| task list | `- [x]` | done |
| `::question[…]{options=a\|b}` | `answer=a` | which one was chosen (absent = unanswered) |
| `:::approval{ask=…}` | `verdict=approved` / `verdict=rejected` | the decision (absent = undecided) |

Clicking a chosen answer or verdict again CLEARS it — the attribute is removed, not blanked. So
"absent" always means "not answered", never "answered with nothing".

## `<glance>` — the fixed header every report opens with

```markdown
<glance>
- **agent** — systemview-test
- **run** — the proactive-development job
- **agenda** — the file-opening card off the board
- **new features** — none
- **fixes** — the URL decides whether a file is open, not a prop a render behind
- **corrections** — none
- **decisions** — none
- **live** — `src/` only, the bundle is rebuilt and swapped
- **checked** — 2675 window · 453 hub · 23 cli · verify green
</glance>

:::glance
- **agent** — systemview-test
- **run** — the proactive-development job
- **agenda** — the file-opening card off the board
- **new features** — none
- **fixes** — the URL decides whether a file is open, not a prop a render behind
- **corrections** — none
- **decisions** — none
- **live** — `src/` only, the bundle is rebuilt and swapped
- **checked** — 2675 window · 453 hub · 23 cli · verify green
:::
```

Renders as a ruled label/value table directly under the report's leaf. **Nine fields, in that
order, in every report, including the ones with nothing to say** — the fixed shape is the point: a
reader learns the positions once and stops reading labels.

- **`none` and `not stated` are different.** `none` says there was none; `not stated` says the
  report does not say. The renderer mutes both and they read differently, because collapsing them
  lets a gap in the writing pass as an answer about the work.
- **`corrections` is work of your OWN that was wrong and got put right** — separate from `fixes` on
  purpose. Its label lights amber when it has something, so it can be scanned for.
- **Colour rides the label and only when the field has content** — `fixes` blue, `new features`
  green, `corrections` and `decisions` amber. An always-coloured label is decoration; one that
  lights only when there is something is a signal.
- **Backtick any `word:word` value** — `` `job:proactive-development` ``. Bare, it parses as a
  directive and is eaten.
- It reads the list out of the document's own source, so the file still reads as a plain markdown
  list in an editor or a diff.

Writing one is `report-authoring`'s step 1; it is not optional there.

## The document right-click menu (what a human has, so you know what they'll do)

- **🎧 Listen to this** / **🎧 Listen to the whole document** — reads aloud in the voice of the chat
  you were LAST IN, which is the agent in the room whether or not its panel is open. The block being
  read wears a blue edge and a 🎧 while it is read, and the mark clears when the reading stops — the
  whole-document item marks nothing, because "all of it" says itself. The text is the document's own
  spoken form, so pills, badges and fold summaries a reader never said are not read out, and it does
  not scroll the page or walk a bot over. These are the only items here that write nothing.
- **Start a thread here** — wraps the block you aimed at.
- **Wrap this in** → approval · callout · fold.
- **Insert below** → question · checklist · runnable steps · saved test · logs · chart · file · diff ·
  **search the codebase**. The ones with a `›` open a drawer that picks a real target from the live
  tree, so an inserted block works on the first render.
- **Search the codebase** — the last insert, and the only drawer that asks the WHOLE MACHINE rather
  than the project you are in. It runs the same content search the new tab's page runs, folded one
  row per file, across every project the hub knows a folder for; each row names its project and how
  many lines matched, and a project whose folder could not be read is named under the list instead of
  being folded into "nothing contains that". Picking one writes `::file[path]{project=code}` — the
  project is written every time, because a path picked out of another repo and inserted bare would
  resolve against the document's own project and render as a file that is not there.
  - **It seeds from a selection and never needs one.** Whatever was highlighted when the menu opened
    arrives in the box and the first search has already run; a selection longer than 60 characters is
    not a query, so it seeds nothing and the box opens empty — which is the ordinary way to use it.
  - **"File" is still the drawer for a file you can NAME.** That one lists what the project's files
    are called; this one asks what they contain. Two drawers that both searched names would be one
    drawer with two doors.
- **Remove** — a container unwraps (content survives); a leaf block asks first, then deletes.

## Rendering rules worth knowing before you write a document

- **A reference POINTS, and the pointing is not saved.** Clicking `:ns[…]`, `:file[…]` or `:ui[…]`
  reveals the thing and draws a box on it for a moment. That highlight lives in the UI only — it
  never edits the document and it's gone on refresh. Answers, verdicts and replies are decisions and
  do get written in; pointing is a gesture and never does. Don't reach for a block to "highlight"
  something permanently — there isn't one, on purpose.
- **Give a block an `id` when you might point at it.** `::question{id=pick}` can be targeted; an
  anonymous block among three of the same kind cannot be told apart.
- **Colon count**: a container nests by giving the OUTER block one more colon (`::::tabs` around
  `:::tab`).
- **QUOTE any attribute value containing a space** — `{options="close the hole|show who is caught up"}`,
  not `{options=close the hole|…}`. This is the sharpest trap in the whole syntax: an unquoted space
  does not merely drop that attribute, it makes the **entire directive fail to parse**, so the block
  renders as raw text in the middle of your document and looks like the feature is broken. Caught
  live — a question with multi-word options came out as literal `::question[…]` on screen.
- A `\`\`\`markdown` fence renders verbatim, so showing source and the rendered result side by side
  is safe.
- Blocks nest freely — a chart inside a slide inside a tab inside a thread is fine.
- An unknown block renders a visible chip. Don't invent block names; check the registry.
