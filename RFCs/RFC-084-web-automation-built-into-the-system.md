::rfc{id=RFC-084}

::claims

# RFC-084 — Web automation, built into the system

**Terms**

- **the engine** — autobot's live web-automation code: the browser controller, the resolution ladder, the vision agents, the verbs. Today a standalone `node index` program.
- **the ladder** — resolving an element from natural-language intent cheapest-first: learned memory → structure → vision, vision as the fallback not the method.
- **selector memory** — the learned store mapping a domain's intents to the selectors that worked, fed back as pointers on the next visit.
- **DOM delta** — the isolated change a command caused (a badge 0→1, a toast), computed by a `MutationObserver`, returned as the result instead of a screenshot or the whole page.
- **the driver interface** — the narrow set of browser operations the ladder and verbs need (`goto`, `click`, `type`, `readDom`, `observeMutations`, `axTree`, `screenshot`), with Puppeteer and Playwright as interchangeable adapters behind it.
- **a11y tree / axCore** — the accessibility snapshot with stable `[ref=…]` handles; autobot's `axCore.js` resolves structure (role/text/label) over it with no vision call.
- **the split screen** — the two-pane view in the window; this RFC makes the automated browser one pane.
- **the injection path** — the harness mechanism that already delivers context unasked (presence at session start, subscribed notes post-compaction, hooks at a moment).
- **loop context** — context that is loop-resident: present on every turn like presence, not a pushed "injected" message. The umbrella for any standing context in the loop.
- **domain context** — a TYPE of loop context: where you are on the web (URL, domain) and that domain's affordances, reachable from the context module (remembered) or the automation module (a live search of meaning against the page). The fixed form is the default domain hook.
- **a run** — a worklist opened under a `source` (`skill:`, `job:`, …); the thing the idle nudge chases.

## Objective

An agent or the user can drive web automation from inside the system — on an arbitrary site or a known app — and the automation learns what it clicked, reports what changed, and re-proves itself on replay. It is reachable and testable the way the chat and the component library are, not a script in a corner; and when it runs interactively it is watchable and co-driven, so the user and the agent share one live page.

## The problem, as what it costs now

The capability exists and cannot be reached. autobot *is* a web-automation project — `common/driver/index.js` (`browserController()` over Puppeteer), the ladder in `agents/common/middleware/` (`checkMemory.js`, `selectContainers.js`, `searchPage.js`), the vision agents in `agents/common/modules/`, the verbs in `agents/common/methods.js` — and it runs only as a standalone `node index` with ChromaDB and MongoDB up. `npm start` boots the Electron shell (`electron/launch.js`), which never loads the driver. So there is no door the harness, an agent, or the window can call: the whole engine is one process away from everything that would use it.

Two more costs ride on that gap:

- **The memory is locked to a private database stack.** Selector memory lives in ChromaDB (one collection per domain, OpenAI embeddings) touched only by `common/driver/utils/selectorStore.js` and `htmlVectorSearch.js`; the engine also carries MongoDB for `Job` records (`db/models/Job.js`). The harness already runs a JavaScript vector store for agent context, so the engine pays for a second, redundant stack that nothing else in the system can read.
- **When an agent runs long interactive work, the worklist nags it on a clock meant for chat.** The idle nudge fires per-project off a single `idleMin`, and a skill cannot say "I am a long automation run, leave me alone for ten minutes" or carry its own context. Skills load whole and the run cannot remind the agent of the objective it is on, so agents forget mid-procedure.

## The design

### The engine becomes a SystemLynx service

A module `Automation` on a SystemLynx service in autobot wraps the driver, so any part of the system calls `Automation.goto({url})`, `Automation.click({intent})`, `Automation.type({intent, text})`, `Automation.read({intent})` over the wire — the same mechanism every other capability rides. The ladder, selector memory and vision agents stay inside autobot as the service's internals. The standalone `node index` program stays runnable; it stops being the only way in. This is the engine→system bridge the problem names, and it is what makes every piece below testable (a SystemLynx method has a front door a spec can press).

### A narrow driver interface, two adapters

`common/driver/index.js` is promoted from a convention ("never reach into Puppeteer directly") to an actual interface: `goto`, `click`, `type`, `readDom`, `observeMutations`, `axTree`, `screenshot`. Puppeteer becomes **adapter #1** — today's behaviour, unchanged, now behind the interface. The Playwright **library** (not `@playwright/mcp`) becomes **adapter #2**: our code drives its locator engine and a11y snapshot. The resolution brain and the delta/replay layer sit above the interface and never name a driver, so swapping the hands is swapping one adapter.

### The ladder gains a structural rung; vision drops to last resort

Today: memory → container-vision → element-vision. New order: **memory (domain pointer) → container-isolate → structural identify → vision (last resort)**.

- **Memory is domain-scoped pointers back to selectors**, fed back without re-searching, moved onto the harness JS vector store (below). A hit short-circuits the chain.
- **A remembered container handle auto-isolates its interactive elements.** `getInteractiveElements.js` already scopes to `container.querySelectorAll` and emits a container-relative `subSelector` (`:68-93`); container memory today is implicit, re-derived per element from each selector's stored `container` (`selectContainers.js:9-16`). The work: remember the container→interactive-element map as one object per domain, so resolving an element inside a known container is deterministic enumeration, not vision.
- **Structural identify is Playwright's locator engine + the a11y tree.** `axCore.js` already drives a browser over the a11y tree with stable `[ref=…]` snapshots and effect-based `verify()`, explicitly with no vision call (`:64-66`) — but it is wired only into smoke tests. The work: promote it into the ladder as the rung above vision, memory-aware.
- **Save-back records the container→interactive relationship per domain**, so the second visit to a site is almost entirely structural.

### Memory rides the harness JavaScript vector store

ChromaDB is ripped out. Selector/domain memory moves to the same JS vector store the harness already runs for agent context — one store, two readers (notes for agents, learned selectors for the driver). The swap points are the two files that touch Chroma today (`selectorStore.js`, `htmlVectorSearch.js`). MongoDB is not selector memory (it holds `Job` records only), so the memory path never needed it; whether the store re-embeds or keeps the existing OpenAI embeddings is a migration detail settled at build.

### Feedback and replay are engine-side

A `MutationObserver` isolates the change a command caused and returns it as the result payload — "nothing changed" becomes a first-class answer (a dead button, a wrong element). The recorded delta from the first run becomes the expected delta on replay: a diff of diffs is divergence detection with no hand-written assertions. Both live in the driver, so an agent calling the service gets them for free.

### The surface: the split screen, co-driven, watchable

The automation surface is the split screen. Staging: if the screen is not split, split it; if it is already split because automation is running, the automation uses the other pane. The automated browser lives in one pane, the user in the other.

It is co-driven: the user can drive the pane by hand, the agent can drive it, and control hands off in both directions mid-task while they talk. The autonomous headless run (engine-first) stays underneath; this is the interactive mode on top.

An optional **action-visibility overlay** — a toggle (the "eye") — draws what the engine is acting on as each action fires: the resolved element's box, the selection, the click point. Off by default; when on, it doubles as a live window into which rung of the ladder resolved an element.

The markdown-command surface (an agent or the user emitting a command that resolves in place and lands its result) is **RFC-082's** grammar; it rides on the `Automation` service and is out of this RFC's scope except as the consumer that proves the service's front door.

### Loop context — standing in the loop; domain context is one type

An agent on a page — summoned or autonomous — has domain context without asking: the current URL and domain, that domain's affordances, and prior transcript on the site. This is **loop context**, not a "context injection" — the word is deliberate: injection implies a pushed, extra message, and this is **loop-resident**, the way presence and the system context are — present on every turn when it is on and the conditions match, not a discrete message the agent waits to see. That is the one thing that distinguishes it from a hook: a hook fires a block at a moment; this is standing context in the loop. **Domain context is one TYPE of loop context** — the web instance; naming it this way leaves room for other types without a rename.

Domain context is reachable two ways, and the capability already exists: from the current design you can *search a meaning against the page* (`htmlVectorSearch` / the ladder resolving intent against the DOM). So it comes either from the **context module** — the domain's remembered affordances in the vector store — or from the **automation module** — a live semantic search against the page right now. It is a capability of the `Automation` module, which knows the URL, the domain and the affordances (remembered or searched live) and so composes the context; the harness's only part is making it loop-resident. Automation owns the content, the loop owns the standing presence. What *controls* it is the worklist/skill: the skill carries its own loop-context config, so it is a property of the skill being run, not a global. The declaration (domain + conditions + selectors) is shared with domain hooks; the loop-resident delivery is not.

### The worklist facilitation spine

The worklist is how a skill's automated parts are facilitated, and it gains three things:

- **Per-job/skill settings.** A category of worklist settings — nudge cadence first, auto-injection with it — attached to the job or skill (both open a run, so both carry their own). A long automation run sets its own cadence instead of being nagged on the chat's default idle clock, and its injections attach to it. The settings live in the job's/skill's own definition, with the config layer providing defaults underneath.
- **A worklist tab in the agent context window.** The work band in the chat stays the live view of runs in flight (`bandTabs.js` — all/jobs/lanes/skills/assignment/corrections). A first-class worklist surface in the agent context window is where the per-job/skill settings and the machinery below live — configuration and templates, not live rows, so the two surfaces do not duplicate one answer.
- **Skill-execution aids.** Auto-reminders fired as a run hits its objectives, so an agent mid-procedure is reminded of the objective it is on. (Progressive revelation — gating a skill's later step detail on checklist progress — is noted and parked; it is not built here.)

### A graph beside the vector store

Domain memory gains a graph sitting beside the vector store, not replacing it: pages → containers → interactive elements → selectors as nodes and edges, so "what is reachable from here" and "how containers nest" are first-class and navigation is a traversal. The vector store still answers "which selector means this intent"; the graph answers "what is structurally connected to what." Its exact shape is build work.

## Slices, in landing order

Engine first, so an agent can automate headless and every piece is testable before any surface rides on it.

1. **The driver interface + Puppeteer adapter.** Promote `index.js` to the interface; Puppeteer behind it; behaviour unchanged. Nothing above names a driver after this.
2. **The engine as the `Automation` SystemLynx service.** The front door. An agent automates headless over the wire. Depends on 1 (the service hosts the interface, not raw Puppeteer).
3. **Memory onto the harness JS vector store.** Rip out Chroma at the two swap points; drop Mongo from the memory path. Depends on 2 (the service is where the store is wired in-system).
4. **The ladder refinement.** Remembered container→interactive map; promote `axCore` into the ladder as the structural rung above vision. Depends on 3 (memory is the store the ladder reads).
5. **Playwright library as adapter #2.** Depends on 1 (it is a second implementation of the interface) and 4 (the structural rung drives its locator engine).
6. **DOM-delta + replay-as-regression as engine result payloads.** Depends on 1 (`observeMutations` is on the interface).
7. **The split-screen automation surface + co-drive.** The automated browser as a pane; hand-off both ways. Depends on 2 (it drives the service).
8. **The action-visibility overlay toggle.** Depends on 7 (it draws over the pane) and 6 (it reads what the engine resolved/changed).
9. **Loop context (domain type).** Domain context standing in the loop (loop-resident, like presence — not a pushed message), composed by the Automation module, configured per job/skill. Depends on 3 (the context is the domain memory) and 10 (the config lives on the skill).
10. **The worklist facilitation spine.** Per-job/skill settings, the worklist tab in the agent context window, auto-reminders at objectives. Depends on nothing above — it is harness machinery — but lands after the engine so the first real per-skill settings have an automation skill to attach to.

Slices 1–6 are autobot (the engine); 7–8 are systemview (the window); 9–10 span both (autobot's run machinery + systemview's surface). One owner carries the whole.

## What this does NOT add

- **Chat-into-page injection / co-presence.** Deferred (the split screen is the surface; the existing chat is used as-is). The summon paths and the floating bot stand unchanged.
- **The markdown-command grammar.** That is RFC-082; it rides on the `Automation` service and is built there, not here.
- **Progressive revelation of skill steps.** A parked idea, not a requirement.
- **The graph's implementation.** Direction only (a graph beside the vector store); its shape is build work, not committed here.
- **A new database.** The engine loses Chroma and the memory-path Mongo; it gains nothing in their place but the store the harness already runs.

:::approval{ask="Approve RFC-084 — web automation built into the system as an Automation service, a replaceable driver, the refined ladder, the split-screen co-driven surface, and the worklist facilitation spine?"}
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is **slice 10, the worklist facilitation spine**. It is harness-wide machinery folded into an automation RFC because per-job/skill settings are what make the automation run liveable — but if the worklist spine should be its own RFC rather than a slice here, everything about slices 9–10 changes shape and this RFC narrows to the engine and its surface.
:::

## Claims

:::approval{ask="Is this the complete list of claims for RFC-084?"}
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open when the design moves. A behaviour missing from it is one we agreed not to check, so read for what is NOT here.
:::
