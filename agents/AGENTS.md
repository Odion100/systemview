# SystemView — the agent guide (start here)

You are working **inside SystemView**. It is the IDE this window is — the code, its history, the
documents, the tests, the statistics and this conversation are all surfaces of it, served by its
hub (`api/`) and drawn by its window (`src/`).

**You reach it through tools, not a terminal.** SystemView runs an internal MCP server; its tools
are `mcp__systemview__*`, and calling a service method is `mcp__systemlynx__call`. There is no
identity flag anywhere — the harness knows which session is calling, so every tool stamps you
automatically. The `systemview` CLI still exists and still works; it is the surface for a **human at
a terminal and for CI**, and it is not how you work.

**Start here.** This file is the map: enough of every surface to work, and a pointer to the depth
when you need it. Nothing is summarised away — the detail lives beside it in this same folder:

| File | When you need it |
| --- | --- |
| [hosted-services.md](hosted-services.md) | **the repo has NO SystemLynx services** — `systemview init` registers a folder and the **hub** hosts a real testing service from it; start-to-green instructions |
| [chat.md](chat.md) | **being in the conversation** — the panel attaches to your live session and your reply IS the message, rendered as interactive markdown. Reaching another agent is harness messaging, not a SystemView verb |
| [markdown.md](markdown.md) | the FULL interactive-markdown vocabulary — every block, every attribute, what writes back into the document |
| [tests.md](tests.md) | building, saving and running tests; sections, references, evaluations in depth |
| [namespaces.md](namespaces.md) | decomposing an unfamiliar project into service / module / method |
| [components.md](components.md) | the component library (RFC-080/083) — the boundary, the manifest, theme, placement, and how a summoned component gets a draggable frame (`hosted`, `sv-frame`, the seam events) |

`agents/` is the top-level home for these; they used to live under `docs/agents/`.

---

## 1 · The namespace model — how everything is addressed

Everything in SystemView hangs off a **namespace**: `service / module / method`.

| Level | What it is | How to find it |
| --- | --- | --- |
| **service** | a domain or deployable boundary | one API, one app, one worker. A small project is usually ONE service. |
| **module** | a cohesive surface inside it | ≈ one file, one class/object, one router, one resource (`Users`, `Auth`). |
| **method** | one callable | one endpoint, one exported function, one command — what a test calls and a doc describes. |

On a **SystemLynx** project these are discovered from the live connection. On any other project,
**run `systemview init`** — one of the few things still done at a shell, because it asks
questions. It registers the folder; the **hub** hosts a real testing service from it —
one file per module, every exported function a live, testable method. That is the primary path for
a repo with no services; full start-to-green instructions:
**[hosted-services.md](hosted-services.md)**. Authoring a namespace map by hand (a `dynamic:true`
manifest) is only for systems nobody will host — methodology: **[namespaces.md](namespaces.md)**.

**Procedure for decomposing an unfamiliar project:**

1. **Find the interface first** — routes, exported modules, CLI commands. The interface's own shape
   usually *is* the decomposition.
2. **Name services by boundary, not by folder.** `src/` is not a service.
3. **Modules are cohesion, not files.** Two files serving one resource are one module.
4. **Methods are callables you could test.** If you can't imagine calling it with arguments, it isn't
   a method.
5. **Stop at three levels.** Deeper nesting belongs in the method name.

A namespace is written with as many segments as needed; the rest comes from context:

```
Math.add                                  module.method, on the document's own service
TestService.Math.add                      name the service
systemview-test.TestService.Math.add      fully qualified
```

---

## 1.5 · The project model — a project is a NAME; everything else is an attachment

A project starts as a **name** and grows what it needs. In the UI the ＋ button asks for one thing
— the name — and the project appears immediately as a *husk*: codebase, services, code, terminal
all present as places, each saying what it still wants (the codebase area says "no folder yet —
choose a folder"; nothing pretends to exist). Attachments arrive in any order, and every shape is
first-class:

| Shape | What it has | How it happens |
| --- | --- | --- |
| husk | a name only | ＋, type the name |
| codebase-only | folder → code, terminal, agent | "choose a folder" on the husk; no services area is drawn |
| services-only | live SystemLynx connection | the plugin connects, or `systemview connect` |
| both | folder + services | either order |

Rules that follow from it:

- **The name is chosen, never derived.** No folder ever names a project; renaming is in place
  (double-click the name).
- **Removal means what the thing is**: a husk is a forgotten name; a folder is forgotten from the
  list (nothing on disk is touched); a service project is deregistered.
- The CLI paths (`systemview init`, `systemview connect`) still register projects and now carry the
  folder root, so CLI-born and UI-born projects are the same kind of thing to the shell.

Commits are offered **in the conversation**, as a `::commit{message="…"}` block the human presses —
never pasted into a terminal for them, never run uninvited. The full interactive vocabulary is
section 4 and [markdown.md](markdown.md).

---

## 1.6 · The plugin — how a SystemLynx service becomes visible

Everything in section 2 assumes SystemView can *see* the service. That is one dependency and four
lines of wiring, and it is the step most often missed: **a SystemLynx service with no plugin is
invisible** — no probe, no saved tests, no rendered docs, no logs, no stats. The tests you write for
it are files nothing runs.

```js
const SystemViewPlugin = require("systemview-plugin")({
  connection: process.env.SYSTEMVIEW_HOST,  // default http://localhost:3300/systemview/api
  specs: "./Profiles/specs",                // where THIS service's tests and docs live
  projectCode: process.env.PROJECT_CODE || "buAPI",
  serviceId: "Profiles",
  module: helpers,                          // optional — a helper module exposed to tests
  useSystemViewUI: !!process.env.SYSTEMVIEW_HOST,
});
App.use(SystemViewPlugin);
```

`~/buAPI/Profiles/index.js` is the reference — five services, each wiring its own plugin and
pointing at its own specs. The options worth knowing: `credentials: true` declares a cookie-session
service, `redact: ["password"]` keeps secrets out of the trace, `trace: (req) => ({…})`
stamps every call, `exclude` drops a module from observation, `hosted` is for the CLI-hosted case
([hosted-services.md](hosted-services.md)).

---

## 1.65 · Getting a handle on anything running — from inside a session

The procedure, in the order the questions come, because every step of it was fumbled once while
every piece was already known (2026-11-07 — a second instance of a live service got built because a
probe refusal was read as "not a service"):

**TWO DOORS FROM AN AGENT'S CHAIR, AND THEY CARRY DIFFERENT THINGS.** The systemlynx MCP
(`services` → `loadService` → `call`) is the CLIENT itself: it loads any live service by name and
every module method becomes callable — no hub in the path, no registry, and no test machinery. The
systemview MCP (`probe`, `runTests`, `runProofs`, `connect`…) is the HUB's door: `probe` resolves
the registered-projects tree and carries the project's headers, and the hub is where the testing
lives — saved specs, document proofs — because specs are project artifacts the hub indexes. The
choice rule: an ad-hoc call to anything live → systemlynx load + call; a registered project's
method with its auth, or anything spec-shaped → the hub's doors. Using one door's refusal to
conclude about the other is how a second instance of a live service got built (2026-11-07).

1. **"Is it available?" → `projects`.** One call, every project the hub knows, every service under
   each with its URL. That is the live registry — the processes answering right now.
2. **"Call it" → `probe({namespace: "Service.Module.method"})`.** Fuzzy resolution, the project's
   headers riding along. If `projects` lists it, probe reaches it.
3. **Running but NOT listed → `connect(url)`.** One call with the service's own URL and it is
   registered: probe reaches it, and so do `runTests` and `runProofs` — **connected is what makes a
   thing testable**, because specs resolve against a project's connected services and nothing else.
4. **A probe refusal saying "connect it first" IS the procedure, not a dead end.** A refusal from
   probe is a fact about the registry, never about the service.
5. **More than one call, or anything behind a sign-in → `console({script})` (RFC-105).** The script
   runs where the sessions live — a hidden page context with real cookies: `use("<project>")` loads
   the real client (the envelope enforced by the framework), `scope.x` persists to the next call, a
   `signIn` STICKS (the thing probe cannot do — G-168), and the reply echoes every call as the wire
   received it, so a wrong call cannot wear a right answer. One stateless call stays probe's — it is
   the cheaper tool for exactly that.

**Two grades of registration, and they buy different things.** Bare `connect(url)` buys *callable* —
a plugin-less service lands under the catch-all project `connected-services`, reachable by probe and
run blocks, with **no spec store**: `runTests` collects saved tests from each service's `Plugin`
module, which only the systemview-plugin mounts. The plugin (§1.6) buys *testable* — a project of
its own, the `specs` folder, docs, logs, stats. **The hub itself is a service** at
`:3000/systemview/api` (modules `Agent` · `SystemView` · `CLI`) and registers with itself
**in-process** — hosting itself, it skips the regular path: `connect()` is a local function and the
plugin's HTTP phone-home is for remote processes (used on the hub's own boot it stood up a second
service and wedged the start). Its spec store is `api/specs/`, served by a `Plugin` module in its
own chain, so its doors carry saved specs like any service's.

---

## 1.7 · What a service owes — a spec folder beside it

**One service, one `specs/` folder, beside the service it belongs to** — placement is the coupling
declaration here as everywhere else in the tree:

```
Profiles/
  index.js                      ← the plugin is wired here, pointed at ./Profiles/specs
  specs/
    tests/   Events.addTeam.json   ONE FILE PER METHOD — an array, one entry per saved test
    docs/    Events.md             ONE FILE PER MODULE — <Module>.<method>.md when a method earns a page
    actions/ seedProfile.json      shared setup, referenced as { "use": "Profiles.seedProfile" }
```

**A SystemLynx service owes a spec.** This is not a coverage target. A method nobody saved a test
for cannot be run from the window and cannot be run in CI, and its documentation is a description
with nothing underneath it that would notice when it stopped being true. Write the service, write
the test, write the doc — in the same change.

**And the doc does not describe the test, it runs it.** `::test[Profiles.Events.addTeam]` inside
`specs/docs/Events.md` renders that saved test as a thing the reader presses and watches pass or
fail; `::probe` does the same for a single call. That is why docs live beside specs — the
explanation and the proof are one artifact. The block vocabulary is [markdown.md](markdown.md); the
spec format in depth is [tests.md](tests.md).

---

## 2 · Tests — the engine everything runs on

A test is an **ordered list of named sections**. Built-ins: `before`, `main`, `events`, `after`. Any
**shared action** dropped in becomes its own named section, stored as a `{ use }` reference, so
editing the action updates every test using it.

Saved tests are JSON beside the service that owns them, at
`<Service>/specs/tests/<Module>.<method>.json`; shared actions at `<Service>/specs/actions/<name>.json`.
The UI and the CLI run the same files.

**References (`tv(…)`)** — reach an earlier step's data from anywhere in an argument or an expected
value. The root is a **section name**, and the leading `test.` is optional in documents:

```
tv(before[0].results._id)          first Before step's result
tv(seedSum[1].results.total)       a named action's second step
tv(steps[0].args[0].a)             an earlier step's ARGUMENT — `args` is a root like `results`
"user_random(6)@test.com"          random(n): unique on every run, insertable inside a string
```

`date(…)` and `mockFile(…)` are the other run-time functions.

**Evaluations** are assertions on a step: a path, a comparison, an expected value. Comparisons are
typed — `5` is a number, `"5"` a string, `true` a boolean — plus `isLike` for substring/regex.

Run them with tools:

```js
mcp__systemview__runTests({ projectCode })                        // everything
mcp__systemview__runTests({ projectCode, namespace: "Math.divide" })  // filter
mcp__systemview__runTests({ projectCode, dryRun: true })          // list what WOULD run
mcp__systemview__runTests({ projectCode, bail: true })            // stop at the first failure
mcp__systemlynx__call(...)                                        // call a method ad hoc
```

The result comes back structured and renders as the run display in the chat — there is no `--json`
to ask for, and no output to parse. Calling one method ad hoc is `mcp__systemview__probe`; it carries
session headers itself, so there is no identity to pass.

`systemview test` still exists for **CI**, where the exit code (`0` all passed, `1` any failure) is
the contract. Sections, references, evaluations and the save format in depth: **[tests.md](tests.md)**.

---

## 3 · Documents and reports — where writing goes

Two surfaces, two different jobs. Pick deliberately:

| Surface | Lives in | Use it for |
| --- | --- | --- |
| **Documentation** tab | the repo (`specs/docs/`, `<projectCode>.md` at the root) | documenting the SYSTEM. Committed, one per namespace. |
| **Stage (reports)** tab | `.systemview/` | write-ups, plans, reviews, findings. Several per namespace. |

If you are reporting work, a **report** is right: it is a full document with every interactive
block available (embedded files, diffs, runnable tests — see [markdown.md](markdown.md)), it is
scoped to a namespace, and it does not pollute the project's docs.

---

## 4 · Interactive markdown — the vocabulary

**This is the important part**, and the summary below is deliberately partial — the complete
reference (every attribute, the write-back rules, thread storage, the right-click menu, nesting) is
**[markdown.md](markdown.md)**. Every markdown surface in SystemView renders BLOCKS through one
renderer: the Documentation tab, reports, `.md` file panes, notes on tests, help topics — and the
chat, which dispatches to the same registry. A block written in any of them works in all of them.
**The chat's PROSE is the exception** — its headings, lists, quotes and tables are a line parser in
`AgentChat.js` with its own type scale, because a bubble is not a page; see markdown.md.

**Write tags — that is the canonical form**, and it is a decision, not a preference (2026-12-12:
*"everything is supposed to transform down into tags"*). Disk settles to tags whichever you wrote,
and named closers mean a tag-authored document cannot hold a fence-length error:

```
<name attr="v">label</name>
```

Raw HTML is still disabled: a tag means something only when its name is a registered block, and it
is translated to a directive before any parse. `markdown.md` is the full vocabulary, and every entry
in it is titled by its TAG — so what a search hands you back is the form to write:

```
<name attr="v"/>                 a block on its own line
<name attr="v">label</name>      the same block, carrying its label
<name attr="v"> … </name>        a container, wrapping content — the closer is named, so depth is derived
```

**Whether a block EMBEDS or LINKS is decided by WHERE YOU PUT IT** — alone on its line it is the
block, inside a sentence it is the chip — **and `render=` overrides that when you mean one
definitively**: `render="link"` is the chip from any position, `render="embed"` the block.

**Every registered name has an inline form.** `ns`, `file`, `ui` and `help` draw their own chip and
a click opens what they point at; everything else draws a generic chip — the block's name beside
what it points at — so a block written mid-sentence degrades instead of landing as raw source. A
label is optional; with none the chip takes its text from the block's most identifying attribute.

The colon spelling is the same grammar, still parses, and is what you will meet in documents that
predate the flip:

```
:name[label]{attrs}      inline — any registered name; the label is optional
::name[label]{attrs}     block
:::name{attrs} … :::     container (the outer one takes one MORE colon when nesting)
```

### Links — they reveal, they don't navigate

```markdown
Call <ns>Math.chainUse</ns> first.                 Call :ns[Math.chainUse] first.
See <file>src/atoms/Markdown/registry.js#L20-46</file>.   See :file[src/atoms/Markdown/registry.js#L20-46].
Try <help>markdown</help>.                         Try :help[markdown].

   a namespace chip pointing the navigator at it · a file at a line range · a help topic.
   INLINE forms live in a SENTENCE — alone on a line the same name is the leaf instead.
```

**`:ns` and `:file` OPEN what they point at** — one behaviour, no modifier to learn (⌘-click does
the same thing), and the tree expands and marks where you arrived. A reference you had to
follow up by hand is a gesture, not a link.

`:help` is the exception and works the other way — a click reveals the topic's row in the nav,
⌘-click opens it.

`:ns` resolves against the live connection tree; `:file` is hub-served by project code and works
with every service down. Either way a stale reference renders dashed and says why instead of lying.
One colon links, **two embeds the whole file inline**. A `:file`/`::file` pointed at an image
renders the image viewer.

### Embeds — live things inside prose

```markdown
<chart report="throughput" range="1h"/>        ::chart{report=throughput range=1h}
<topology/>                                    ::topology
<load limit="8"/>                              ::load{limit=8}
<logs limit="50">Math.chainUse</logs>          ::logs[Math.chainUse]{limit=50}
<test>Math.chainUse</test>                     ::test[Math.chainUse]
<file src="cli/stage.js#L43-52"/>              ::file{src=cli/stage.js#L43-52}
<diff>cli/runTests.js</diff>                   ::diff[cli/runTests.js]
<commit message="feat(nav): the lens"/>        ::commit{message="feat(nav): the lens"}

   throughput | errors | latency (+ range, service, height) · the service call graph · load
   concentration · the Logs viewer scoped by the block · a SAVED test, runnable in place · the file
   itself in the document · working copy vs git HEAD · a commit message he PRESSES.
```

`::commit` shows the branch, what would go in (staged / changes / untracked, with `+` and `−` on
each), and a two-step Commit — plus Push when the branch is ahead, and a log tab carrying git's own
output. The sha is written back into the block when it runs, so the report becomes the receipt.
**You write it; only he presses it** — there is no `systemview commit` or `systemview push`, and
that absence is the design. Full rules in [markdown.md](markdown.md).

### Runnables — steps written on the fly

The point is assembling steps **in the document**, for a human to press Run on:

```markdown
<run title="Seed and chain">                                 :::run{title="Seed and chain"}
- use: seedSum                                               - use: seedSum
- Math.multiply({ "a": tv(seedSum[0].results.sum), "b": 4 })  - Math.multiply({ "a": tv(…), "b": 4 })
  - results.product = 20                                       - results.product = 20
- Math.describe("combine", 2, true, [1, 2, 3])               - Math.describe("combine", 2, true, […])
  - results.summary = "combine x2"                             - results.summary = "combine x2"
</run>                                                       :::
```

- A step is a **method call with as many arguments as the method takes** — positional, comma
  separated. `Module.method { … }` is shorthand for one object argument.
- **Assertions are a nested list** under the step. `- path = value` (typed), `- path ~ text`
  (is-like). `expect`, `assert` or `✓` in front are optional synonyms.
- `use: <action>` pulls in a shared action as its own named section.
- The block's own section is `steps`; references read `tv(steps[0]…)`.
- `::run[seedSum]` replays a **saved** action instead, badged differently.
- **Never auto-runs.** A document is not permission.

### The document is the state

Blocks that take input write back **into the markdown** — there is no second store:

```markdown
- [ ] a task list that saves when you tick it            (the same in both spellings)
<question options="a|b">Which approach?</question>       ::question[Which approach?]{options=a|b}
<approval ask="Approve the plan?"> … </approval>         :::approval{ask="Approve the plan?"} … :::

   `answer=…` is written into the question · `verdict=approved|rejected` into the approval.
```

**`:::approval` is how you ask for a decision.** Wrap what you're proposing, and read the verdict back
off the document later — that is the entire handshake.

### Conversation

```markdown
<thread id="extraction">                        :::thread{id=extraction}
Anything wrapped here carries a reply thread.   Anything wrapped here carries a reply thread.
</thread>                                       :::
```

Replies are `{ text, ts, author }`; write yours with `author: "agent"` and they render distinctly.
They live in a sidecar (`.systemview/comments.<key>.json`), not in the document.

### Structure

```markdown
<callout type="info|warn|danger|success"> … </callout>   :::callout{type=info|warn|danger|success} … :::
<details summary="Click to open"> … </details>           :::details{summary="Click to open"} … :::
<tabs> / <tab>…</tab>                                    ::::tabs / :::tab{label="…"}
<columns split="55"> / <col>                             ::::columns{split=55} / :::col
<carousel> / <slide>…</slide>                            ::::carousel / :::slide{label="…"}

   `columns` puts content side by side — a lead beside its evidence. Note the colon column has to
   count 4-then-3 on every one of these; the tag column never does.
```

`::::columns` is the one to remember for layout — a claim on the left, the thing that proves it on
the right, in one document.

### Unknown blocks

A block this version doesn't know renders as a visible chip rather than vanishing. A document written
against a newer vocabulary degrades honestly.

---

## 5 · Working rules for agents

- **Render, never depict.** If a feature exists, show it live in the document — no ASCII mock-ups of
  something the UI can draw.
- **Probe before asserting.** Call the method with `mcp__systemview__probe` and read the real
  response before writing an expected value. Never assert a shape you assumed.
- **A report for write-ups**, and a `:::approval` over prose when you need a decision. Anything long
  goes in a DOCUMENT — the chat scrolls, and what scrolls is gone.
- **Reference, don't repeat.** Point at where a value lives rather than restating it in two places.
- **Say what's unproven.** A block you couldn't run, a claim you couldn't verify — mark it.
- **The codebase surface is HUB-served** — files, git, staging, diffs, images, by project code,
  working with your services down. A plugin version still matters for what the plugin
  actually DOES: your documentation, tests, and your room's chat module — restart your service
  after upgrading for those. (An `init`-hosted project has no process of its own; the hub refresh covers it.)

## 5.2 · A pipeline eats the exit code you are gating on — gate on the ARTIFACT

The one shell rule in this repo that keeps costing outages. A pipeline's exit status is its LAST
command's, so anything piped after a build or a test suite makes `&&` test the pager — which always
succeeds:

```bash
# all three of these shipped broken bundles or built on red:
react-scripts build 2>&1 | tail -20 && rm -rf build && mv build.next build   # swap ran on a FAILED build
yarn test ... | grep -E "Tests:" && <build>                                   # built with 5 failing tests
cmd | tail; echo "EXIT=${PIPESTATUS[0]}"                                      # prints EMPTY in a compound — reads as a pass
```

Nine-plus incidents, three of them his window left with no JS. The two guards that actually work:

- **Gate on the artifact, never the code recovered across a pipe:** after a build,
  `ls build.next/static/js/main.*.js` — the bundle either exists or it does not. A failed CRA build
  LEAVES `build.next` behind, so `[ -d build.next ]` is not a gate either; test for the JS file.
- **Or redirect to a log and read `$?` on the very next line** — never from inside the same
  compound command.

`yarn verify` exists because of this class: its `build:check` builds to `build.check`, so a failed
run can never leave something a later `mv build.next build` would publish by accident.

## 5.5 · The worklist — your plan, on his screen

Some sessions carry a worklist tool — `mcp__worklist__set` (an MCP tool; if ToolSearch doesn't find
it, your session doesn't have it and none of this applies). It holds YOUR plan for the work in
front of you, and the UI draws it under your bot: closed, one line — `3/7` and the step you're on;
open, the whole list. The minimized view carries the same header on your cooking line, so the human
knows where you are without opening anything.

Mechanics, all enforced by the tool rather than remembered by you:

- **Send the whole list every time.** The only parameter is the complete list — there are no
  deltas, so a subscriber who arrives mid-session is never wrong.
- **One item active.** Extra actives are demoted, first wins. The active item's text is what the
  human reads as "what it's doing right now" — write it as the step, not the goal.
- **States:** `pending` · `active` · `done`. Done rows render struck through with a green check.

What makes it worth writing: update it AS you work — the item goes active when you start, done when
it lands. A list rewritten after the fact is a summary in a checklist costume, and the human can
tell, because he watches it move (or not) while you cook.

## 6 · The tools, in full

Fifteen tools on the `systemview` MCP server, plus the SystemLynx bridge. **Identity is the
session's** — no tool takes an "as" argument, because the harness already knows who is calling.

### Seeing and running

```js
mcp__systemview__projects({})                                  // what is connected
mcp__systemview__runTests({ projectCode, namespace, bail, dryRun })
mcp__systemview__logs({ projectCode, level, limit, namespace })
mcp__systemview__stats({ projectCode, service, range })        // range: 15m | 1h | 4h | 24h | all
mcp__systemview__probe({ namespace, args, projectCode, headers })  // call ONE method, read the answer
```

`runTests({ dryRun: true })` is how you list what exists without running it.

**`probe` and `mcp__systemlynx__call` are not the same door.** `probe` reaches anything SystemView
has **registered** — through the hub, no whitelist, no MCP required — and resolves a fuzzy namespace
(`signIn`, `Users.signIn`, `Profiles.Users.signIn`), with a `projectCode:` prefix to scope it when
one service is connected twice. `mcp__systemlynx__call` reaches a service on the **MCP tier**:
whitelisted in `~/.autobot/services.json` and publishing its own MCP routes, so it arrives with
schemas. Use `probe` to call a method; use `call` when you want the schema-backed surface.

### Writing where he reads

Something long to read is a DOCUMENT: write the file, give it one leaf, and navigate to it. A report is fleeting by construction — its leaf carries a subtype and a retention
window, and expiring is what it is for.

```js
// 1. write the file, with ONE leaf of its own:
//      ::report{id="<Title>" as=account retain=30d}  // as= and retain= are REQUIRED — see below
// 2. then pull it up — nav never takes his screen:
mcp__systemview__nav({ projectCode, file: ".systemview/report.<pc>.<Title>.md" })
mcp__systemview__nav({ projectCode, file: "src/thing.js" })   // any repo file, #L10-20 works
mcp__systemview__reply({ projectCode, report, threadId, text })
mcp__systemview__comments({ projectCode, path, at, replyText })
mcp__systemview__board({ projectCode, name, add, at, replyText })
```

**`retain=` IS REQUIRED AND THERE IS NO DEFAULT** — a leaf missing it registers `invalid — no
retention` and never starts a clock, so nothing sweeps it and it becomes furniture. RFC-076 §2 chose
explicit over a default on purpose: *"a default is a decision nobody can see on the document."* But
nothing suggested a number either, so the number came out of nowhere. Most reports die soon —
nothing about one says it has to last as long as the instinct to keep it assumes.

**THE WINDOW ANSWERS HOW LONG THIS COULD BE EVIDENCE, not how long it is worth reading.** Most
reports are never read — the system runs unattended and nobody can read all of it. A report is there
for when something goes wrong: you open it, its `::commit` records take you into the diff, the
commit's `Serves:` trailer takes you back. So ask how long somebody could need this as evidence.

**Short is still the default for everything whose successor is durable** — and the
clock starts at his FIRST OPEN, not at filing, with **divert** to restart it from now. What the
evidence question changes is the two kinds that are the ONLY record of why something happened.

| `as=` | reach for | because |
|---|---|---|
| `planning` | **7d** | the only kind whose disposition is still OPEN — the window is room for the people in it to decide: promote it to permanent and link it to what it produced, extend it, or let it go |
| `account` | **30d**, or **6–12h** for an abandoned run | 30d: the only record of WHY a landing happened. An abandoned run landed nothing, so there is no commit to investigate |
| `audit` | **7d** | it carries the command that regenerates it — a stale count is one re-run, not lost evidence |
| `brief` | **7d** | superseded by the account of the work it commissioned; the number is a backstop for a lane that never came back |
| `spec` | **30d**, `permanent` where it is a project artifact | the receipt for work nobody scheduled — nothing else records why it happened at all |

**WHY each window is that length lives in ONE place and it is not here** —
`context("which report kind should I file, and why is its window that length")`. The reasons are what let somebody
who was not in the conversation pick correctly, and a second copy of them is a second thing to keep
true. This table is the decision, so you can act without looking anything up; the chapter is the
argument.

`90d` is in the picker for him to press, not for you to write. If you are reaching past these,
what you have is not a report — write it where durable things live and link to it.

**THE FILE IS THE REPORT — there is no filing verb.** Write it at
`.systemview/report.<project>.<slug>.md` with its leaf, and the leaf registers it wherever it lands.
His answers are written into that same file — `::question` choices, `:::approval` verdicts,
`:::thread` replies — so reading them back is reading the document, and there is nowhere else they
could be.

**NEVER COPY A FILE THAT ALREADY LIVES SOMEWHERE PERMANENT.** An RFC, a doc, a skill: link it with a
`:file[path]{project=<code>}` chip. A second copy never updates while he reads it, which makes the
copy a lie with his attention on it.

**His board** is what he leaves you between sessions: reminders, things to hand you later, what was
wrong with something he was looking at. A note holds a conversation — replies accumulate under it.
**Pass the `id`, never the position**; the list reorders the moment he adds a note.

### Driving the window

```js
mcp__systemview__nav({ projectCode, namespace | file | stats | agents })  // a document is a file
mcp__systemview__act({ projectCode, ..., say })
mcp__systemview__refresh({ projectCode, scope })
mcp__systemview__connect({ ... })  /  mcp__systemview__disconnect({ ... })
```

`nav` is **kind-explicit**: exactly one of `namespace`, `file`, `report`, `stats`, `agents`. The
caller always knows what it is sending him to, so the code never guesses.

`act` takes `say` — a sentence that rides the receipt. It is **ephemeral by design**; anything
worth keeping goes in your reply or in a document.

**POINTING IS A CUE, NOT A TOOL.** To put a box round something on screen without moving him, write
`::cue[your words]{highlight=".sel"}` in your reply — the cue vocabulary owns that word, and it
draws the box, speaks, and leaves a replayable row. There is no pointing verb on the MCP.

### Server-side logging

`systemview.log(msg)` inside a service, then read it with `mcp__systemview__logs`, the **Logs** tab,
or a `::logs` block in any document.
