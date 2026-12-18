# Interactive markdown — the block reference

Every block, one section each: the source, then the real thing under it — click it, run it,
toggle it. The teaching lives in `agents/markdown.md`; this page only has to render.

---

## `:ns[…]` — namespace links

```markdown
The chain test lives in :ns[Math.chainUse], the error fixtures in :ns[Auth.throwError],
and the session ride in :ns[GatedSibling.Auth.getSession].
```

The chain test lives in :ns[Math.chainUse], the error fixtures in :ns[Auth.throwError], and the
session ride in :ns[GatedSibling.Auth.getSession].



| Written | Means | Live |
|---|---|---|
| `:ns[Math.add]` | this document's service, from scope | :ns[Math.add] |
| `:ns[GatedService.Auth.getSession]` | a named service | :ns[GatedService.Auth.getSession] |
| `:ns[systemview-test.TestService.Math.add]` | fully qualified | :ns[systemview-test.TestService.Math.add] |
| `:ns[Math]` | a whole module | :ns[Math] |

:::run{title="Steps"}
- Module.method({ "a": 1 })
  - results.ok = true
:::


They resolve against the **live connection tree** — the services connected right now, with their
modules and methods, the same tree the left nav draws. A name that isn't in it renders dashed and
says why: :ns[Ghost.vanished]

:::run{title="Steps"}
- Module.method({ "a": 1 })
  - results.ok = true
:::

---

## `:file[…]` — file links and embeds

```markdown
The dispatch lives in :file[src/atoms/Markdown/Markdown.js#L20-46].
```

The dispatch lives in :file[src/atoms/Markdown/Markdown.js#L20-46], the vocabulary in
:file[src/atoms/Markdown/registry.js], the block components in
:file[src/atoms/Markdown/blocks/NsLink.js], and the range grammar they reuse is
:file[cli/stage.js#L43-52].

**Click one** — the navigator switches to the Codebases lens, expands to the file and **highlights**
it. The document you're reading stays put. ⌘-click opens the file in the centre instead (that's a
real history entry, so **back** returns here).

A file chip with nothing that can read it says so: :file[nowhere/at/all.js]

:::callout{type=warn}
**One colon links, two colons embed.** `:file[path]` is a chip that points at the file;
`::file[path]` puts the file itself in the document. Same name, two weights — the same split `:run`
has. Reaching for two when you meant one drops a whole file into the middle of a sentence.

**Across repos, `project=` is required.** `:file[api/probe.js]{project=systemview-test}` — without
it the path resolves against the project you are reading in and the chip silently points at
nothing.
:::

---

## `:help[…]` — help topics

```markdown
:help[markdown] :help[scratchpad] 
```

:help[markdown] :help[scratchpad] :help[actions] :help[events] :help[navigator]

**Click one** — that help topic opens in the centre panel, the same channel every **?** icon uses.

---

## `:ui[…]` — point at a region of the window

```markdown
Your answer lands in :ui[chat]; the long version is on the :ui[tv].
```

Your answer lands in :ui[chat]; the long version is on the :ui[tv], and the file I changed is
showing in :ui[center].

The named regions: `nav` `center` `reports` `docs` `code` `logs` `scratchpad` `story` `stage`
`chat` `tv` `links` `bot` `tests` `header`.

**Clicking points — it does not navigate.** The region scrolls into view, the highlight fades on its
own, and nothing is written anywhere. That is the difference between this and `:ns` or `:file`:
pointing is a gesture, not a decision.

It exists so the layout can be taught in an ordinary sentence — *"this is the story, this is the
scratch pad"* — without a built-in tour. An unknown region renders dashed: :ui[nowhere]

---

## Every block, written in a sentence — the inline chip

```markdown
The record is <commit sha="93b970e0" project="systemview"/> and it landed.
A <test>TestService.CLI.probe</test> proves it, and the <diff src="api/index.js">change</diff> is small.
```

The record is <commit sha="93b970e0" project="systemview"/> and it landed.
A <test>TestService.CLI.probe</test> proves it, and the <diff src="api/index.js">change</diff> is small.

Four names draw **their own** chip and a click opens what they point at — `<ns>`, `<file>`, `<ui>`,
`<help>`. Every other registered name draws the **generic** chip above: the block's name beside what
it points at, inert, its title saying the block has a fuller form on a line of its own. A label is
optional — with none the chip takes its text from the block's most identifying attribute, which is
why the commit above reads as its sha.

Before this, fifty-four of fifty-eight registered names had no inline reading at all, so writing one
mid-sentence put raw source on the page with no error chip and nothing reported.

## `render=` — forcing link or embed

```markdown
<file src="docs/cli.md" render="link">the CLI reference</file>

Mid-sentence, <chart report="throughput" render="embed"/> draws the chart anyway.
```

<file src="docs/cli.md" render="link">the CLI reference</file>

Position is the default reading and it is usually right. `render="link"` draws the chip from any
position — the line above is a chip, not an embedded file — and `render="embed"` draws the block
even inside a sentence. It is read by the renderer, so it works in both spellings and survives the
save.

---

## Linking a report — `:file[…]`

```markdown
:file[reports/the-subject-of-the-report.md]
```

A report is a **registered document** — its `::report` leaf identifies it, and the file embed renders
a registered document as a report. Pointing at the file is the whole mechanism.

**Never `:report[…]`.** Unlike `:ns` and `:file` it navigates instead of revealing, on top of
resolving, so a single reference leaves the same report sitting in two tabs.

---

## `:::callout{type=…}` — callouts

```markdown
:::callout{type=warn}
Percentiles stay all-time even under a time range.
:::
```

:::callout{type=info}
`info` — the default. Context the reader needs but didn't ask for.
:::

:::callout{type=warn}
`warn` — percentiles stay **all-time** even under a time range. That's the bounded-memory contract.
:::

:::callout{type=danger}
`danger` — a runnable block can do anything a saved test can. A document is not permission.
:::

:::callout{type=success}
`success` — the suite is green apart from the intentional `Math.subtract` failure demo.
:::

---

## `:::details{summary=…}` — folds

```markdown
:::details{summary="Why raw HTML stays off"}
…any markdown, including other blocks…
:::
```

:::details{summary="Why raw HTML stays off — click me"}
No `rehype-raw`. Directives are the **only** extension point, so a document pulled off disk — or
written by an agent — can only reach blocks deliberately registered.

Blocks nest inside a fold, including live ones:

::chart{report=errors range=4h height=70}

An unknown block renders visibly rather than vanishing, so a document written against a newer
version degrades honestly. This one doesn't exist — that's the point: ::sparkline{of=everything}
:::

---

## `::::tabs` / `:::tab{label=…}` — tabs

```markdown
::::tabs
:::tab{label="CLI"}
`node cli/index.js test systemview-test`
:::
:::tab{label="UI"}
Hit **Run** on an embedded test.
:::
::::
```

:::::tabs
::::tab{label="CLI"}
Run the whole suite from the terminal:


```bash
node cli/index.js test systemview-test
```
::::
:::tab{label="UI"}
Or hit **Run** on the embedded test in section 8 — same specs, same engine, either way.
:::
::::tab{label="Nesting"}
The outer container takes one **more** colon than its children — `::::tabs` around `:::tab`. Any
markdown goes inside, including other blocks:

:::callout{type=info}
A callout inside a tab.
:::
::::
:::::

---

## `::::columns` / `:::col` — columns

```markdown
::::columns{split=55}
:::col
left
:::
:::col
right
:::
::::
```

::::columns{split=55}
:::col
**A lead, beside its evidence.** The same instinct as a lead pane sitting next to the pane it leads
into — except inside a single document. Columns collapse to one on a narrow pane.
:::
:::col
::chart{report=throughput range=1h height=70}
:::
::::

---

## `:::::instructions` / `::::step` — a step-numbered procedure

A formatted procedure whose steps number themselves (a CSS counter) and **keep counting** while
runnable `:::cmd`s, `::file` chips and `:::callout`s live inside each step. A layout, like the
others — note the colon count: `instructions` wraps `step` (4 colons), which wraps `:::cmd` (3).

```markdown
:::::instructions{title="Rebuild the bundle"}
::::step[Build it]
Run the build, then check the artifact exists — never gate on a pager's exit status.
:::cmd
ls build.next/static/js/main.*.js
:::
::::
::::step[Swap it in]
::file[src/App.js#L1-20]
:::callout
The window self-updates and holds the swap until it costs you nothing — never force a reload.
:::
::::
:::::
```

:::::instructions{title="Rebuild the bundle"}
::::step[Build it]
Run the build, then check the artifact exists — never gate on a pager's exit status.
:::cmd
ls build.next/static/js/main.*.js
:::
::::
::::step[Swap it in]
::file[src/App.js#L1-20]
:::callout
The window self-updates and holds the swap until it costs you nothing — never force a reload.
:::
::::
:::::

---

## `::chart{…}` and `::test[…]` — live embeds

```markdown
::chart{report=throughput range=1h}
::test[Math.chainUse]
```

::chart{report=throughput range=1h}

::chart{report=latency range=4h}

`report` = `throughput` · `errors` · `latency`; also takes `range`, `service`, `height`. It's the
same `LineChart` the Stats page draws, from the same `getStats()` snapshot, so the page and the
embed can't drift — :file[src/organisms/Charts/LineChart.js].

A **saved test, runnable right here**:

::test[Math.chainUse]

The test stays the single source of truth — edit it in the Test Panel and every document embedding
it follows. `::test[Math.add:1]` pins one test by index.

**Every data-reaching block takes `{project=<pc>}`** — `::file[README.md]{project=buAPI}` pins the
block to that repo, and the path resolves against the named project's root. The hub serves the
bytes, so the project's services don't need to be up. Without the attribute, a block resolves
against the document's own project — and in a **chat**, blocks resolve against the ROOM's project
root.

**So does the inline chip**: `:file[Profiles/common/schemas/Groups.js]{project=buAPI}` mid-sentence
points into that repo and opens it there. One rule at both weights — a reference into a sibling
project is how two rooms point at the same code without copying it.

---

## `- [ ]` — checklists that edit the document

```markdown
- [x] directive parsing + registry
- [ ] ::run over the saved-action engine
```

This file is on disk, so these are **live** — ticking one rewrites `docs/interactive-markdown.md`:

- [x] directive parsing + block registry
- [x] navigation links (`:ns`, `:file`, `:help`)
- [x] structure (callouts, folds, tabs, columns)
- [x] live embeds (`::chart`, `::test`)
- [x] checklists that write back
- [x] `::question` — answers that persist into the document
- [x] `:::run` — steps written on the fly, plus `::run[name]` for a saved action
- [x] `::topology` · `::load` — the rest of the Stats page
- [x] `::::carousel` / `:::slide`
- [x] `:::cmd` — a shell command the document carries and can run
- [x] media embeds — `::image`, hub-served
- [ ] `::mermaid` diagrams

Toggling a box writes down the same path the editor uses (`saveDoc` for the Documentation tab,
`writeFile` for file panes). Where a surface has nothing to save to, the boxes render disabled and
say so on hover — **the document is the state; there is no second store.**

---

## `::question{…}` — the document asks *you* something

```markdown
::question[Do embeds complement panes, or replace them?]{id=fork options=complement|replace}
```

::question[Do embeds complement panes, or replace them?]{id=fork options=complement|replace answer=replace}

Answer it. The choice is written **into this file** as an attribute on the block itself:

```diff
- ::question[…]{id=fork options=complement|replace}
+ ::question[…]{id=fork options=complement|replace answer=complement}
```

Same rule as the checklists — the document is the state, and that's how an agent reads your verdict
back. This is the primitive behind RFC-024's plan-first stories.

---

## `:::run{title=…}` — runnables, written on the fly

The point isn't replaying something saved. It's that I can put steps together **here, because you
asked for them**, and you press Run.

A step is a **method call with as many arguments as the method really takes** — the call form is the
primary one, positional and comma-separated. Assertions hang under a step so a run reports
**pass/fail** instead of leaving you to read a response body.

```markdown
:::run{title="Two-argument call, checked"}
- Math.combine({ "a": 2, "label": "first" }, { "b": 3, "label": "second" })
  ✓ results.sum = 5
  ✓ results.inputs.a.label = "first"
  ✓ results.inputs.b.value = 3
:::
```

:::run{title="Two-argument call, checked"}
- Math.combine({ "a": 2, "label": "first" }, { "b": 3, "label": "second" })
  ✓ results.sum = 5
  ✓ results.inputs.a.label = "first"
  ✓ results.inputs.b.value = 3
:::

**Namespaces** take as much as you need to write. A document filed on a service can say
`Math.add`; one that isn't can spell it out — `systemview-test.TestService.Math.add`. Arguments can be
objects, arrays, numbers, strings, or `tv(…)` references to an earlier step:

```markdown
:::run{title="Mixed arguments, references, and a shared action"}
- use: seedSum
- systemview-test.TestService.Math.getItems(3)
  ✓ results.total = 10
  ✓ results.meta.pageSize = 10
- TestService.Math.chainUse({ "base": 1, "seeded": tv(test.seedSum[0].results.sum) })
  ✓ results.chained = true
  ✓ results.seeded = tv(test.seedSum[0].results.sum)
:::
```

:::run{title="Mixed arguments, references, and a shared action"}
- use: seedSum
- systemview-test.TestService.Math.getItems(3)
  ✓ results.total = 10
  ✓ results.meta.pageSize = 10
- TestService.Math.chainUse({ "base": 1, "seeded": tv(test.seedSum[0].results.sum) })
  ✓ results.chained = true
  ✓ results.seeded = tv(test.seedSum[0].results.sum)
:::

Notice what `use: seedSum` does — it stays a **shared action**, its own titled section, exactly as it
appears in the Scratch Pad. It is not flattened into anonymous steps, because it isn't anonymous.

**Assertion forms.** Two shapes, and both run identically under your press and under an agent's
`runProofs` — that is pinned by a test, because the grammar lives in two files and has drifted once.

- **Symbols:** `✓ path = value` (numbers, booleans and strings compare by type), `✓ path ~ text`
  (is-like / regex), `✓ path >= n` and `✓ path <= n`.
- **Named:** `✓ path <validator> value`, where the validator is any name the engine implements for
  that type — `includes` for an array, `isOneOf` for a value from a comma list, and
  `lengthEquals` / `minLength` / `maxLength`, which become a numeric claim about `path.length`.
  This is what lets a fold say *the roster contains manager* against the array where it stands,
  instead of a door projecting a pipe-wrapped string for a `~` to match.

The value may itself be a `tv(…)` reference, and `expect` works as a synonym for `✓`. A word that
is not a validator name is NOT read as an assertion — it is reported as unreadable rather than
becoming a check that runs nothing.

And the **saved** form, for replaying an action by name — badged differently so you can always tell
which one you're looking at:

```markdown
::run[seedSum]
```

::run[seedSum]

:::callout{type=danger}
A run block does anything a saved test can. **Never auto-runs** — a click is always required, and a
document is not permission.
:::

---

## `::topology` and `::load` — the rest of the Stats page

```markdown
::topology
::load{limit=10}
```

::topology

::load{limit=10}

Both are the **same components** the Stats page draws, extracted to `organisms/Charts` and fed from
the same `getStats()` snapshots through the same derivations (:file[src/organisms/Charts/derive.js]),
so a document and the page cannot disagree. The topology graph is fully interactive here — drag the
nodes, click a card to expand the methods called on it, click a line to trace it.

---

## `::::carousel` / `:::slide` — carousel

```markdown
::::carousel
:::slide{label="Throughput"}
::chart{report=throughput range=1h}
:::
:::slide{label="Load"}
::load{limit=8}
:::
::::
```

::::carousel
:::slide{label="Throughput"}
::chart{report=throughput range=1h height=80}
:::
:::slide{label="Errors"}
::chart{report=errors range=4h height=80}
:::
:::slide{label="Load"}
::load{limit=8}
:::
:::slide{label="A saved test"}
::test[Math.add]
:::
::::

One item at a time, with arrows and dots. Only the **active** slide is mounted, so an off-screen
chart or test isn't quietly fetching in the background.

---

## `:::approval{…}` — a decision, wrapped around what is being decided

An agent proposes; you answer; the answer is written **into the document**, so reading the document
*is* reading the decision — the agent needs no second store to consult.

```markdown
:::approval{id=plan ask="Approve the migration plan?"}
Move the log store to per-service files.
:::
```

:::approval{id=playground ask="Approve this example?"}
Hit ✓ or ✗. The verdict lands in this file as `verdict=approved` / `verdict=rejected`, and the block
turns green or red so a shared document shows where things stand at a glance.

Click the same one again to **withdraw** it — "I take that back" has to be expressible.
:::

Anything nests inside: a diff, a checklist, a runnable, a thread. Right-click a block and use
**Wrap this in → Approval** to put one around something that's already written.

---

## `::logs`, `::file`, `::diff` — panes inside a document

```markdown
::logs[Math]{limit=25}
::file[src/atoms/Markdown/registry.js#L20-46]
::diff[cli/runTests.js]
```

The Logs tab's own viewer, scoped by the block instead of by the nav — run something above and watch
it land here:

::logs[Math]{limit=25}

A file, at a line range — and it's the real pane, not a picture of one. The header path reveals it
in the codebase tree (⌘-click opens it). **Press Diff** in the corner for what changed against HEAD,
and press it again for the file back. Lines that differ from HEAD wear the **change stripe** down
the edge: click one to see what was there and stage that run on its own, exactly as you would in the
panel. An amber dot in the header means the file differs from HEAD at all.

**Right-click the header bar** for the file's own menu — open, stage, unstage, discard, copy path.
Right-click the *code* and you get the document's menu as always, so a file embed is still a block
you can wrap, thread or remove. Chrome is the file; body is the document.

::file[src/atoms/Markdown/registry.js#L20-46]

`::diff` is the *same block*, opened on the other side. Whichever one is written only decides what
you land on; you can always get to the other. Read-only either way, because scrolling past a diff
shouldn't be a chance to edit a file by accident:

::diff[cli/runTests.js]

### `::image[path]{caption=…}` — images

```markdown
::image[public/logo192.png]{caption="the app icon" width=120}
::image[public/logo192.png | public/logo512.png]{caption="several paths = a gallery"}
```

::image[public/logo192.png]{caption="the app icon" width=120}

::image[public/logo192.png | public/logo512.png]{caption="several paths = a gallery"}

A repo image as a first-class block. The document carries only the path; the **hub serves the raw
bytes** (`/sv-file/<projectCode>?path=…`), so it renders with the project's services down. One path
is a figure; several — split on `|` or `,` — make a flex **gallery**, every image click-to-zoom.
Takes `width=` and, like every block, `{project=<pc>}` to show another repo's image.

---

**`voice` on a `::file` reads the passage aloud** — `::file[docs/notes.md#L40-70]{voice}` queues
that slice behind whatever is speaking, same line and transport as any reply. Markdown goes through
the spoken form; anything else reads as plain text. It reads when the reply arrives and when the
reply's Listen is pressed — never on a reload or a re-render — and it reads even when ambient voice
mode is off. Whole documents are fine — the cap is
generous and stopping is one press.

## `::::thread{id=…}` / `:::reply{…}` — reply on a block

Wrap anything you want to talk about and it gets the **same reply thread a story pane has** — the 💬
corner, your replies and agent replies in distinct looks, ⌘↵ to post.

```markdown
:::thread{id=extraction}
`TopologyGraph` came out of the Stats page whole — 435 lines, no behaviour change.
::topology
:::
```

::::thread{id=playground-demo}
Try it: hit the 💬 in the corner of this block and leave a reply. It is written **into this file** as
a `:::reply` block, so the document carries its own conversation — nothing else to fetch.
:::reply{author=agent ts=1786180000000}
An agent reply, written straight into the document. Anything with `author=agent` renders like this.
:::

Wrapping is deliberate — a thread belongs to the wrapper, the wrapper lives in the document, so it
moves with the content it's about. No hidden anchoring to guess at, no orphaned comments when a
paragraph gets reworded, and no gutter noise on paragraphs nobody wants to discuss.
::::

The `id` is what makes a thread survive edits above it. Without one it falls back to the source line,
which still works but re-anchors if the document shifts.

:::callout{type=danger}
**Never write `##` or `###` inside a reply.** A reply is inserted into the document verbatim, so its
headings join the host document's real outline. One RFC with nine answered threads grew eight
phantom sections in its table of contents. Use bold, or nothing.

**Answer a thread with the tool, not by hand.**
`mcp__systemview__reply({ projectCode, report, threadId, text })` finds the thread and inserts the
`:::reply` in the right place — including when the thread wraps a container, where the closing fence
is five colons and not four. Hand-editing is how a reply lands inside the block instead of after it.
:::

Replies live **in the document**, as the `:::reply{author=… ts=…}` blocks above show — the document
carries its own conversation, so reading it is reading the whole exchange. A **sidecar** (a plain
`id → replies` map, named by the thread's `id`) remains only as the fallback for surfaces with no
file to write to — the help hub and help topics — and as where replies written before this change
still read from.

---

## `::commit{message=…}` — a commit you press

The commit message at the end of a report used to be a line you copied into a terminal. Now it's a
button.

```markdown
::commit{message="feat(git): line-level staging"}
```

The block renders your branch, the message (click it to edit — it's your commit), and two tabs:

- **changes** — `staged` / `changes` / `untracked`, the same three groups the codebase panel shows,
  with `+` and `−` per file and per group. You stage from inside the block; nothing sends you away.
- **log** — git's own output from whatever just ran, then the last fifteen commits. Committing flips
  you to this tab so the result gets read rather than just produced.

**Commit** and **Push** are two-step: the first click arms the button (it reads `confirm`), the
second runs it. Push shows only when the branch is ahead of its upstream. Drag either edge of the
list to resize it; the height is written back into the block as `height=`, the same way `::::columns`
remembers `split=`.

**to the panel ⇢** hands the message to the codebase panel's commit box instead — the version-control
lens opens with the message already in it, and you finish there. Nothing is committed by the
hand-off; the two clicks are still yours, just on the other surface.

When it runs, the sha lands in the block itself:

```markdown
::commit{message="feat(git): line-level staging" sha=a4f81c2 ts=1786883000000}
```

So the report that describes the work becomes the receipt for the commit it caused, and a week later
the same line still tells you which commit this turned into.

:::callout{type=warn}
**Offer it standalone.** A `::commit` block buried mid-prose after a long paragraph has twice failed
to render; the same block re-sent on its own line rendered immediately. Give it its own message, or
put it at the top on its own line.
:::

**An agent can write this block. Only you can press it.** There is no `systemview commit` and no
`systemview push` on the CLI — that absence is deliberate, and it's what keeps the decision yours.

---


## `:::cmd{title=…}` — a command the document carries

Some commands get run periodically and have nowhere to live. The bundle rebuild is the one that
started this: it is not an npm script, it is a specific invocation with env vars, so it lived as
prose in `CLAUDE.md` that someone read and retyped. Written as a block, the document that explains
the command also carries it:

```markdown
:::cmd{title="Rebuild the bundle SystemView serves"}
BUILD_PATH=build.next NODE_OPTIONS=--max-old-space-size=4096 ./node_modules/.bin/react-scripts build && rm -rf build && mv build.next build
:::
```

That fence above is **source, and it is inert** — which is the whole rule. Here is a live one:

:::cmd{title="Where am I, and on what?"}
pwd && git branch --show-current && node -v
:::

The body **is** the command, character for character — no steps, no substitution, multi-line kept as
written. It runs in the project's root through the host's terminal, streams its output back into the
block, and ends on an exit code: `exit 0` is the only green, any other code is red, and a command
that never reached a shell says *didn't run* rather than borrowing the face of one that failed.

**Opt-in, and only opt-in.** A ```` ```bash ```` fence stays a ```` ```bash ```` fence. This page
alone shows a dozen commands nobody should be one click away from executing; the difference between
documentation and a button is something the author typed on purpose.

**It is not `:::run`.** `run` is the SystemLynx test engine — a method call and its assertions. This
is a process. One word covering both would be one definition quietly becoming two.

**An agent can write it. Only you can press it.** There is no verb anywhere that runs a `:::cmd`
block, the same deliberate absence that sits behind `::commit`.

---

## `:::walkthrough{title=…}` / `::walkstep[…]` — a guided WALK of places to GO

The source you would write:

```markdown
:::walkthrough{title=Meet this page}
::walkstep[Open the block reference]{file=agents/markdown.md}
::walkstep[Look at the registry — the map of every block]{file=src/atoms/Markdown/registry.js#L60-100}
::walkstep[Come back here and press the next block's button]
:::
```

And the real thing — walk it:

:::walkthrough{title=Meet this page}
::walkstep[Open the block reference]{file=agents/markdown.md}
::walkstep[Look at the registry — the map of every block]{file=src/atoms/Markdown/registry.js#L60-100}
::walkstep[Come back here and press the next block's button]
:::

## `:::decision[…]{…}` and `::decisions` — a settled fork, and the bar that counts them

The bar recounts every decision in the document on every render:

::decisions

```markdown
:::decision[The label states the CHOICE]{id=d-demo state=decided chose="what won" over="what lost" by=odion}
The body is the argument that settled it.
:::
```

:::decision[Tags became an equal authoring form for every block]{id=d-demo state=decided chose="dual parse — directives and tags are one grammar with two spellings" over="directives only" by=odion}
A real one, quoted from the tags planning report: *"if the system parsed it, fine — you don't
have to do only tags and only markdown."*
:::

## `::claim[…]{id=…}` and `::claims` — a checkable statement, and its count

::claims

```markdown
::claim[When a reader opens this page, every section draws a block rather than raw text]{id=c-demo}
```

::claim[When a reader opens this page, every section draws a block rather than raw text]{id=c-demo}

## `::::tasks` — the tracked task list

```markdown
::::tasks
:::group[The demo section]
::task[A written item — a dot until review turns it into a checkbox]{id=t-d1 at=1797100000000}
::task[A reviewed item — the checkbox is offered]{id=t-d2 state=reviewed by=odion at=1797100000000}
::task[A done item — folds to the group's tail]{id=t-d3 state=done by=odion at=1797100000000 became="this page"}
:::
::::
```

::::tasks
:::group[The demo section]
::task[A written item — a dot until review turns it into a checkbox]{id=t-d1 at=1797100000000}
::task[A reviewed item — the checkbox is offered]{id=t-d2 state=reviewed by=odion at=1797100000000}
::task[A done item — folds to the group's tail]{id=t-d3 state=done by=odion at=1797100000000 became="this page"}
:::
::::

## `::ask[…]` — the one thing you need from the reader

```markdown
::ask[Does this row read as the one thing being asked?]
```

::ask[Does this row read as the one thing being asked?]

## `::members{who=…}` — who is on this document

```markdown
::members{who=odion}
```

::members{who=odion}

## `:::glance` — the fixed header a report opens with

```markdown
:::glance
- **agent** — systemview-test
- **run** — the rendering conformance page
:::
```

:::glance
- **agent** — systemview-test
- **run** — the rendering conformance page
:::

## `::image[path]{caption=…}` — an image

```markdown
::image[public/logo192.png]{caption="the window's own logo"}
```

::image[public/logo192.png]{caption="the window's own logo"}

## `::record{sha=…}` and `::branch[…]` — what happened in git

```markdown
::record{sha=bdfc413c}
::branch[demo/every-block]
```

::record{sha=bdfc413c}

::branch[demo/every-block]

## `::cue[…]` — a sentence the window can speak

```markdown
::cue[This cue speaks this sentence when pressed.]
```

::cue[This cue speaks this sentence when pressed.]

## The rest of the vocabulary — one live row each

An objective and the two bars that count objectives (`::objectives` / `::progress`):

::objectives

::progress

:::objective{id=O-demo owner=systemview-test state=open}
The demo objective's body — what done looks like.
:::

A pressable commit OFFER (the record form is above):

::commit{message="demo: the conformance page's pressable commit offer"}

A prompt, credentials, and a library component:

::prompt[A prompt block — the text an agent would be handed]

::credentials{service=demo}

::component[sv-gallery]

The four REGISTRATION leaves stay fenced on purpose — live, each would register this page as a
ghost document the registry then counts:

```markdown
::rfc{id=RFC-NNN}   ::arc{id=ARC-NNN}   ::report{id="…" as=planning retain=7d}   ::gap{id=G-NN by=x}
```

## EVERY BLOCK ANSWERS TO A TAG — the second spelling, live

The two blocks below are AUTHORED AS TAGS in this file's source. If they render like their colon
twins, the seam holds; if you can read angle brackets, it broke and this page just caught it:

```markdown
<callout label="A callout authored as a tag">…</callout>
<decision label="…" id="d-tag-demo" state="decided" chose="…" by="odion">…</decision>
```

<callout label="A callout authored as a tag">
If this draws as a callout card, the tag seam works — this block has never been spelled in colons.
</callout>

<decision label="A decision authored as a tag" id="d-tag-demo" state="decided" chose="tags render identically to colons" by="odion">
Named closers, no fence arithmetic. Inline too: this sentence links <file src="agents/markdown.md">the block reference</file> with a tag.
</decision>

---

## Which surface — the chat, a thread, or the document

The blocks are the same everywhere. *Where you put them* is the part that is learned the hard way,
so it is written down here rather than in nine separate agents' memories.

| You are writing | Put it | Because |
|---|---|---|
| a short answer, an interrupt, one ask | **the chat**, one line | when he is in the chat your reply *is* the message — it renders directly, no tool needed |
| anything long, or anything with a choice | **a document**, with a `::question` in it, then `nav` to it | the chat line stays short and points; the document holds the content, and a choice pressed in a document writes the answer into the file |
| an answer to something he wrote in a thread | **that thread** (`reply`) | answering in the chat splits one conversation across two places |
| a document worth returning to | **a report** — a real file in `.systemview/` with its leaf | the file IS the report; a leaf registers it and a retention window decides how long it stands |

**Name a report by its subject, never by its position.** "The next iteration" works exactly once.
And a report *about* a file opens with a `:file` chip, so the artifact is one click away instead of
something he has to ask whether you actually made.

---

## Where this works

One renderer, so every surface got all of the above at once: the **Documentation** tab, **story**
markdown panes and `.md` file panes, **agent notes** on test panes, the **codebase** preview, and
**help** topics. Open this same file as a story file pane or in the codebase tab — it behaves
identically.
