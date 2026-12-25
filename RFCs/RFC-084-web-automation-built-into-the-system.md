<rfc id="RFC-084"/>

<claims/>

# RFC-084 — Web automation, built into the system

**Terms**

- **the engine** — autobot's live web-automation code: the browser controller, the resolution ladder, the vision agents, the verbs. Reachable today only as a standalone `node index`; this RFC folds it into the `Automation` service and removes the standalone entry.
- **the ladder** — resolving an element from natural-language intent cheapest-first: learned memory → structure → vision, vision as the fallback not the method.
- **selector memory** — the learned store mapping a domain's intents to the selectors that worked, fed back as pointers on the next visit.
- **DOM delta** — the isolated change a command caused (a badge 0→1, a toast), computed by a `MutationObserver`, returned as the result instead of a screenshot or the whole page.
- **the driver interface** — the narrow set of browser operations the ladder and verbs need (`goto`, `click`, `type`, `readDom`, `observeMutations`, `axTree`, `screenshot`), with Puppeteer and Playwright as interchangeable adapters behind it.
- **a11y tree / axCore** — the accessibility snapshot with stable `[ref=…]` handles; autobot's `axCore.js` resolves structure (role/text/label) over it with no vision call.
- **the split screen** — the two-pane view in the window; this RFC makes the automated browser one pane.
- **the injection path** — the harness mechanism that already delivers context unasked (presence at session start, subscribed notes post-compaction, hooks at a moment).
- **loop context** — context that is loop-resident: present on every turn like presence, not a pushed "injected" message. The umbrella for any standing context in the loop.
- **domain context** — a TYPE of loop context: where you are on the web (URL, domain) and that domain's affordances, reachable from the context module (remembered) or the automation module (a live search of meaning against the page). The fixed form is the default domain hook.
- **natural-language selection** — naming the element you want in words and getting it back: the scoped container's live content is temporarily embedded into the vector store, the description is searched against just that, a handful of ranked candidates come back, and the chosen one is what gets acted on. Distinct from permanent selector memory (saved selectors); this working embedding is temporary.
- **a run** — a worklist opened under a `source` (`skill:`, `job:`, …); the thing the idle nudge chases.

## Objective

An agent or the user can drive web automation from inside the system — on an arbitrary site or a known app — and the automation learns what it clicked, reports what changed, and re-proves itself on replay. It is reachable and testable the way the chat and the component library are, not a script in a corner; and when it runs interactively it is watchable and co-driven, so the user and the agent share one live page.

## The problem, as what it costs now

The capability exists and cannot be reached. autobot *is* a web-automation project — `common/driver/index.js` (`browserController()` over Puppeteer), the ladder in `agents/common/middleware/` (`checkMemory.js`, `selectContainers.js`, `searchPage.js`), the vision agents in `agents/common/modules/`, the verbs in `agents/common/methods.js` — and it runs only as a standalone `node index` with its own vector database up. `npm start` boots the Electron shell (`electron/launch.js`), which never loads the driver. So there is no door the harness, an agent, or the window can call: the whole engine is one process away from everything that would use it.

Two more costs ride on that gap:

- **The memory is locked to a private database.** Selector memory lives in ChromaDB (one collection per domain) touched only by `common/driver/utils/selectorStore.js` and `htmlVectorSearch.js`. The harness already runs a JavaScript vector store for agent context, so the engine pays for a second, redundant one that nothing else in the system can read.
- **When an agent runs long interactive work, the worklist nags it on a clock meant for chat.** The idle nudge fires per-project off a single `idleMin`, and a skill cannot say "I am a long automation run, leave me alone for ten minutes" or carry its own context. Skills load whole and the run cannot remind the agent of the objective it is on, so agents forget mid-procedure.

## The design

### The engine becomes a SystemLynx service

A module `Automation` on a SystemLynx service in autobot wraps the driver, so any part of the system calls `Automation.goto({url})`, `Automation.click({intent})`, `Automation.type({intent, text})`, `Automation.read({intent})` over the wire — the same mechanism every other capability rides. The ladder, selector memory and vision agents stay inside autobot as the service's internals. The `Automation` service is the only way in: the old `node index` standalone entry point is removed. It only ran against the old API path and could not speak to the agents anyway, so keeping it alive buys nothing; if a standalone is ever wanted it is a from-scratch build (Agent CI is the place for that). This is the engine→system bridge the problem names, and it is what makes every piece testable (a SystemLynx method has a front door a spec can press).

<claim label="When an agent calls Automation.goto, click, type or read over the wire, the browser carries out the action headless and returns the result, with no standalone process to start" id="c-service-front-door" owner="autobot" state="met" by="systemview-test" at="1796507256092" note="Automation.goto drives a real headless browser over the wire and returns (url); the Automation.goto + Automation.click specs run green via runTests(autobot) 11/11. The node-index standalone is removed (package main points at the shell)." told="autobot">
<test project="autobot">Autobot.Automation.goto</test>
</claim>

**Do these claims add up to the intent?** The section's intent is the engine→system bridge: the capability stops being one process away and gains a front door a spec can press. `c-service-front-door` checks exactly that — a verb driven over the wire acts and returns, with nothing to boot separately. Removing the old node-index standalone is a build step, not a behaviour to prove by hunting for a second door; which verbs exist beyond the four named, and the internals behind them, are checked by the ladder and memory claims below.

### A narrow driver interface, two adapters

`common/driver/index.js` is promoted from a convention ("never reach into Puppeteer directly") to an actual interface: `goto`, `click`, `type`, `readDom`, `observeMutations`, `axTree`, `screenshot`. Puppeteer becomes **adapter #1** — today's behaviour, unchanged, now behind the interface. The Playwright **library** (not `@playwright/mcp`) becomes **adapter #2**: our code drives its locator engine and a11y snapshot. The resolution brain and the delta/replay layer sit above the interface and never name a driver, so swapping the hands is swapping one adapter.

Two things this adopts rather than freezes: the driver UTILITIES, and the identify/search ALGORITHMS that find and resolve things on a page — both are improved as they are promoted, since pushing them further toward a larger-scale process was always the intent. And code and data organization follow our how-we-work conventions, not the legacy layout; the current structure is a starting point, not the spec.

<claim label="When the Playwright adapter is mounted in place of Puppeteer, a verb still resolves and acts on the page through the one driver interface" id="c-adapter-agnostic" owner="autobot" state="met" by="systemview-test" at="1796507265249" note="Automation.adapter mounts the Playwright library in place of Puppeteer; a verb then resolves and acts through the one driver interface. The Automation.adapter spec runs green (runTests autobot) and tests/automation-adapter-playwright.js drives the same ladder through both adapters." told="autobot">
<test project="autobot">Autobot.Automation.adapter</test>
</claim>

**Do these claims add up to the intent?** The intent is that the driver is swappable — the resolution layer does not depend on which browser library is underneath. `c-adapter-agnostic` checks that by running a verb on the second adapter and seeing it work. It deliberately does NOT claim the automation is byte-for-byte the same across adapters: the engine is being rebuilt larger-scale, not frozen, so the thing worth checking is independence from the driver, not sameness of behaviour.

### The ladder gains a structural rung; vision drops to last resort

Today: memory → container-vision → element-vision. New order: **memory (domain pointer) → container-isolate → structural identify → vision (last resort)**.

- **Memory is domain-scoped pointers back to selectors**, fed back without re-searching, moved onto the harness JS vector store (below). A hit short-circuits the chain.
- **A remembered container handle auto-isolates its interactive elements.** `getInteractiveElements.js` already scopes to `container.querySelectorAll` and emits a container-relative `subSelector` (`:68-93`); container memory today is implicit, re-derived per element from each selector's stored `container` (`selectContainers.js:9-16`). The work: remember the container→interactive-element map as one object per domain, so resolving an element inside a known container is deterministic enumeration, not vision.
- **Structural identify is Playwright's locator engine + the a11y tree.** `axCore.js` already drives a browser over the a11y tree with stable `[ref=…]` snapshots and effect-based `verify()`, explicitly with no vision call (`:64-66`) — but it is wired only into smoke tests. The work: promote it into the ladder as the rung above vision, memory-aware.
- **Save-back records the container→interactive relationship per domain**, so the second visit to a site is almost entirely structural.

The interface is a **natural-language query that names BOTH the container and the item** — "the puree-dog-food listing → its add-to-cart" returns the element. The container description scopes and disambiguates (repeated items like "Add to cart" are unique only once the container picks which listing); the item description finds within it. That two-level description is load-bearing — it is what makes the search accurate and cheap. Both levels are described by INTENT (what the thing is for), not brittle literals, so they survive a redesign. It also lets a page be learned incrementally — containers broadly, items on demand within them — and resolution is text-first (the content is already text); a screenshot is the backup, not the path. Dynamic pages are the hard case, and the resolution keeps the legacy economy rebuilt good: a stored selector is a container + subSelector + anchors triple (not a brittle absolute path) — the container scopes to the group, the subSelector reaches the CONTENT inside it, the anchors keep that path resilient — it SELF-HEALS by re-resolving through whichever anchors still match a live element, and each container is classified **static vs dynamic** — a static target (nav, fixed button) is trusted and never re-searched, only dynamic content (listings, feeds) is re-resolved. What makes it good now, over the legacy's vision-heavy first cut: the structural rung sits above vision, and a semantic text-heal is tried before vision. (Mechanics and file-level grounding are `d-dynamic` in the plan.)

The ladder is the PRIMITIVE — given an intent, resolve it to an element. On the CHEAP paths (a memory hit, a structural match) that is direct engine code: fast, deterministic, no sub-agent. On a MISS — an unknown page that needs real identifying — the caller makes a straightforward call (an `Automation.identify({domain, …})` method), and BEHIND that call a sub-agent runs the identification skill: it holds the `Automation` tool, follows the procedure (check the domain, identify the items) and returns STRUCTURED identifications, which become that domain's context (loop context, below) and its remembered selectors. The caller never orchestrates an agent lifecycle — it calls and gets results, which is what keeps this light enough for the miss path. This resolution runs under every selection — a `click`/`type` resolves its target through it, as the legacy ran identification before every action — and `identify` is the same path exposed directly, to learn or preload a page. One resolve path, two entry points. Paid once per domain; the next visit is a cheap hit with no sub-agent. This is the modern form of the old vision fallback, which was itself agent-driven — the agent doing the work never runs the sweep, it receives the domain context. (The exact trigger and boundary are `d-identify-skill` in the plan.) The identify/search algorithms are improved as they are promoted here, not reused frozen.

<claim label="When an element is resolved on a domain already in memory, it comes back from the remembered pointer with no vision call" id="c-memory-hit" owner="autobot" state="met" by="systemview-test" at="1796507268511" note="A learned domain resolves from the remembered pointer with rung=memory and no vision call — asserted in the Automation.resolve spec and tests/automation-ladder.js (vision spy, 0 calls on a memory hit)." told="autobot">
<test project="autobot">Autobot.Automation.resolve</test>
</claim>
<claim label="When memory misses but structure can identify the element over the a11y tree, vision is not called — vision fires only once memory and structure have both missed" id="c-structural-rung" owner="autobot" state="met" by="systemview-test" at="1796507272313" note="On a cold domain, resolution comes back rung=structural/container over the a11y tree + live containers with the vision spy uncalled; vision fires only after memory AND structure miss (the honest-miss case in tests/automation-ladder.js shows visionCalls=1 only then)." told="autobot">
<test project="autobot">Autobot.Automation.resolve</test>
</claim>
<claim label="When a caller names both the container and the item in words, the intended element comes back even where the same item text repeats across other containers" id="c-two-level-query" owner="autobot" state="met" by="systemview-test" at="1796507275999" note="Naming container + item in words returns the intended element where 'Add to cart' repeats across listings — the puree listing's button and the cat listing's resolve to different selectors (Automation.resolve spec; ladder test two-level case)." told="autobot">
<test project="autobot">Autobot.Automation.resolve</test>
</claim>
<claim label="When a page is revisited, a dynamic target re-resolves through whichever anchor still matches a live element, while a target in a container marked static is trusted and acted on without re-searching" id="c-anchored-resolution" owner="autobot" state="met" by="systemview-test" at="1796507280228" note="On a reordered page every nth-of-type path points at the other product; the dog listing re-resolves THROUGH its data-sku anchor to its new position (Automation.resolve spec reorders the fixture and asserts the healed selector names nth-of-type(2)). Static targets are trusted without re-search (ladder test)." told="autobot">
<test project="autobot">Autobot.Automation.resolve</test>
</claim>
<claim label="When resolution misses on an unknown page, an Automation.identify call returns structured identifications without the caller running an agent, and those become that domain's remembered selectors" id="c-identify-on-miss" owner="autobot" state="met" by="systemview-test" at="1796507283465" note="Automation.identify on an unknown page returns structured identifications (containers + elements, each with its subSelector and derived anchors) via a plain call, and they become the domain's remembered selectors and container map — asserted in the Automation.identify spec." told="autobot">
<test project="autobot">Autobot.Automation.identify</test>
</claim>

**Do these claims add up to the intent?** The intent is cheapest-first resolution with vision as the last resort, accurate and self-healing on dynamic pages. `c-memory-hit` and `c-structural-rung` check the order — the two cheap rungs short-circuit vision; `c-two-level-query` checks the load-bearing accuracy mechanism (container + item by intent) that makes repeated items resolvable; `c-anchored-resolution` checks resilience and the static/dynamic economy together; `c-identify-on-miss` checks the miss path is a plain call rather than an orchestrated agent lifecycle. Not covered here: the graph (a non-goal) and the fact of the algorithms being improved, which is asserted by the behaviour these claims check, not as a fact of its own.

**Blind marks pass, reconciled.** A blind reviewer walked these marks' notes against the code and specs. Two findings, both acted on: (1) `c-structural-rung`'s chip (`Automation.resolve`) pre-learned the page in its Before, so it only ever showed `rung=memory` — a cold-domain entry was added to that spec (resolution on a never-learned page comes back `rung ∈ structural|container`), so the chip now exercises the rung the claim is about. (2) `c-identify-on-miss` is proven at its checkable kernel — a plain `identify` call returns structured identifications that become memory — but the sub-agent-behind-the-call design and the resolve-miss trigger are NOT exercised by a spec (the vision/sub-agent rung is mounted but its fallback path has no fixture yet); the claim stands on what the spec checks, and that gap is named here rather than dressed.

### Memory rides the harness JavaScript vector store

ChromaDB is ripped out. Selector/domain memory moves to the same JS vector store the harness already runs for agent context — one store, two readers (notes for agents, learned selectors for the driver). The swap points are the two files that touch Chroma today (`selectorStore.js`, `htmlVectorSearch.js`); whether to re-embed on the way across is a build detail.

<claim label="When the engine remembers a selector or recalls one, it writes to and reads from the harness JavaScript vector store" id="c-memory-store" owner="autobot" state="met" by="systemview-test" at="1796507287587" note="Selector/domain memory reads and writes the harness JS vector store (electron/apps/vectors.cjs) — after identify, domainContext answers source=remembered with the learned selectors and container map; tests/automation-memory.js exercises save/search/recall against the real local embeddings. Chroma's two swap-point files are deleted." told="autobot">
<test project="autobot">Autobot.Automation.identify</test>
</claim>

**Do these claims add up to the intent?** The intent is one store with two readers. `c-memory-store` checks the positive thing that matters — the engine's memory now lives in the harness store that agent context already uses. The old database being gone is what moving to this store means, not a separate absence to hunt for; and whether rows were re-embedded crossing over is a build detail the section declines to fix.

### Feedback and replay are engine-side

A `MutationObserver` isolates the change a command caused and returns it as the result payload — "nothing changed" becomes a first-class answer (a dead button, a wrong element). The recorded delta from the first run becomes the expected delta on replay: a diff of diffs is divergence detection with no hand-written assertions. Both live in the driver, so an agent calling the service gets them for free.

<claim label="When a command acts, the result it returns is the isolated DOM delta it caused, and a command that changes nothing comes back saying nothing changed rather than a screenshot" id="c-delta-result" owner="autobot" state="met" by="systemview-test" at="1796507291192" note="A click returns delta.changed=true with the changed text, and a dead button returns delta.changed=false / mutationCount=0 — 'nothing changed' is the payload, not a screenshot or an error (Automation.click spec; tests/automation-delta.js)." told="autobot">
<test project="autobot">Autobot.Automation.click</test>
</claim>
<claim label="When a recorded run is replayed and the live delta diverges from the recorded one, the divergence is reported with no hand-written assertions" id="c-replay-divergence" owner="autobot" state="met" by="systemview-test" at="1796507295577" note="A recorded run replayed against a page whose button handler was removed reports diverged=true via a diff of the recorded delta against the live one — no hand-written assertions (Automation.replay spec swaps the fixture to the broken page between record and replay; tests/automation-delta.js)." told="autobot">
<test project="autobot">Autobot.Automation.replay</test>
</claim>

**Do these claims add up to the intent?** The intent is that feedback and regression are engine-side and free to any caller. `c-delta-result` checks the change-as-result payload and the first-class "nothing changed"; `c-replay-divergence` checks replay-as-regression without hand-written assertions. Both sit in the driver, so a caller inherits them by calling the service — nothing claims "for free" separately, because that is what owning them in the driver means.

### The surface: the split screen, co-driven, watchable

The automation surface is the split screen. Staging: if the screen is not split, split it; if it is already split because automation is running, the automation uses the other pane. The automated browser lives in one pane, the user in the other.

It is co-driven: the user can drive the pane by hand, the agent can drive it, and control hands off in both directions mid-task while they talk. The autonomous headless run (engine-first) stays underneath; this is the interactive mode on top.

An optional **action-visibility overlay** — a toggle (the "eye") — draws what the engine is acting on as each action fires: the resolved element's box, the selection, the click point. Off by default; when on, it doubles as a live window into which rung of the ladder resolved an element.

The markdown-command surface (an agent or the user emitting a command that resolves in place and lands its result) is **RFC-082's** grammar; it rides on the `Automation` service and is out of this RFC's scope except as the consumer that proves the service's front door.

<claim label="When automation runs interactively, the automated browser shows in one split-screen pane and the user keeps the other — and if the screen is not split, it splits" id="c-split-pane" kind="behavioural" owner="systemview-test" state="met" by="systemview-test" at="1796507320447" note="The shell stages the automated browser as a real tab in pane 1 (moveToPane — splits if not split, lands in the second area if it is) and the user keeps pane 0; the AUTOPANE smoke runs it in a real shell and reports staged/splitLive/inPaneOne/userKeepsPaneZero all true, PASS." told="systemview-test">
<cmd>
cd ~/autobot && npm run smoke:automation-pane
</cmd>
</claim>
<claim label="While a task runs, the user and the agent can each take the pane by hand, and control hands off in both directions mid-task" id="c-co-drive" kind="experiential" owner="systemview-test">
The AUTOPANE smoke proves the co-drive SUBSTRATE: the engine attaches to the staged tab over CDP and its click changes the tab's own webContents — the page the user is looking at is the page the engine drove, one page under two hands. The lived half (the user reaching in by hand mid-task, both directions) is his to feel.

**WHAT THIS CLAIM STILL OWES, and the cmd below is not it — G-117, 2026-12-25.** The smoke is
evidence in this fold and it is welcome here; what it is not is the claim's DISCHARGE. An
experiential claim owes something SHOWN, and a command exiting zero is not evidence that control
handed off under two hands — it is evidence that a command exited. This claim carries no `state=`
and never has, so nothing here was unmarked: the debt was always open and is now written down rather
than implied. **It is paid by a shot or a recording of the hand-off, or it is not paid.**

<cmd>
cd ~/autobot && npm run smoke:automation-pane
</cmd>
</claim>
<claim label="When the eye toggle is on, each action draws the resolved element's box and click point and shows which ladder rung resolved it; the overlay is off by default" id="c-eye-overlay" kind="experiential" owner="systemview-test">
The eye's state is DOM-readable (tests/automation-eye.js: off by default, the box and click point drawn on, the rung in the badge, and the overlay never reads as page change). Whether the drawn box looks right over the element is his eye.

**WHAT THIS CLAIM STILL OWES — G-117, 2026-12-25.** The same as `c-co-drive` above, and here the
gap between the evidence and the sentence is at its widest: the test below reads the overlay's
STATE, and the claim is about whether the drawn box sits over the element. No run of that test could
ever answer that. **Paid by a screenshot of the overlay on a real element, and by nothing else.**
Unmarked, as it has always been.

<cmd>
cd ~/autobot && node --test tests/automation-eye.js
</cmd>
</claim>

**Do these claims add up to the intent?** The intent is a watchable, co-driven surface on top of the headless run. `c-split-pane` checks the staging — the automated browser as one pane and the user keeping the other; `c-co-drive` checks hand-off in both directions mid-task; `c-eye-overlay` checks the optional visibility layer and its default-off. The markdown-command grammar is explicitly RFC-082's and out of scope, so nothing here claims it — it appears only as the consumer exercising the front door, already covered by c-service-front-door.

### Loop context — standing in the loop; domain context is one type

An agent on a page — summoned or autonomous — has domain context without asking: the current URL and domain, that domain's affordances, and prior transcript on the site. This is **loop context**: loop-resident, present on every turn the way presence and the system context are, not a message pushed in and waited for. That is what distinguishes it from a hook — a hook fires a block at a moment; this is standing. **Domain context is one TYPE of loop context** — the web instance; naming it this way leaves room for other types without a rename.

Domain context is reachable two ways, and the capability already exists: from the current design you can *search a meaning against the page* (`htmlVectorSearch` / the ladder resolving intent against the DOM). So it comes either from the **context module** — the domain's remembered affordances in the vector store — or from the **automation module** — a live semantic search against the page right now. It is a capability of the `Automation` module, which knows the URL, the domain and the affordances (remembered or searched live) and so composes the context; the harness's only part is making it loop-resident. Automation owns the content, the loop owns the standing presence. What *controls* it is the worklist/skill: the skill carries its own loop-context config, so it is a property of the skill being run, not a global. The declaration (domain + conditions + selectors) is shared with domain hooks; the loop-resident delivery is not.

<claim label="When an agent is on a web page, it has the current URL, domain and that domain's affordances present on every turn without asking — standing in the loop like presence, not a message pushed in and awaited" id="c-loop-domain-context" owner="systemview-test" state="met" by="systemview-test" at="1796507300808" note="Domain context composes into a <loop-context type='domain'> block delivered on every turn while the run's skill declares it, standing like presence (not a pushed message) — Test.renderLoopContext proves the composition; it rides sendContent in sessions.cjs read from a cache so the send path never waits on a browser; tests/loop-context.js covers declared-vs-not and honest absence." told="systemview-test">
<test project="autobot">Autobot.Test.renderLoopContext</test>
</claim>
<claim label="When domain context is composed, its content comes either from the domain's remembered affordances or from a live search of meaning against the page" id="c-domain-context-sources" owner="autobot" state="met" by="systemview-test" at="1796507304193" note="domainContext answers source=remembered (the domain's learned affordances) with no query, and source=live (a search of meaning against the current page) with a query — both proven in the Automation.domainContext spec and tests/automation-domain-context.js." told="autobot">
<test project="autobot">Autobot.Automation.domainContext</test>
</claim>
<claim label="When a skill runs, its loop-context configuration comes from the skill being run, not from a global setting" id="c-skill-owns-context" owner="systemview-test" state="met" by="systemview-test" at="1796507307515" note="The loop-context config is read from the skill's/job's own front matter (runConfig.cjs), not a global — a skill declaring loopContext carries it, one declaring nothing carries nothing (Test.runConfigFor spec)." told="systemview-test">
<test project="autobot">Autobot.Test.runConfigFor</test>
</claim>

**Do these claims add up to the intent?** The intent is domain context as a standing property of the loop (one type of loop context), composed by Automation and controlled by the skill. `c-loop-domain-context` checks the every-turn presence that distinguishes it from a hook; `c-domain-context-sources` checks the two ways Automation composes the content (remembered, or searched live); `c-skill-owns-context` checks control is a property of the skill, not global. "Loop context" as the umbrella name leaves room for other types and is a wording choice, not a checkable behaviour, so nothing claims it.

### The worklist facilitation spine

The worklist is how a skill's automated parts are facilitated, and it gains three things:

- **Per-job/skill settings.** A category of worklist settings — nudge cadence first, auto-injection with it — attached to the job or skill (both open a run, so both carry their own). A long automation run sets its own cadence instead of being nagged on the chat's default idle clock, and its injections attach to it. The settings live in the job's/skill's own definition, with the config layer providing defaults underneath.
- **A worklist tab in the agent context window.** A first-class worklist surface in the agent context window — the more complete interface, where the per-job/skill settings and the machinery below are worked in full. The chat work band (`bandTabs.js` — all/jobs/lanes/skills/assignment/corrections) is the other interface, right under the chat and so the convenient one. **Both may carry the same configurations** — the band can set the ones it makes sense to reach for quickly, the tab carries all of them; nothing says a setting lives on only one surface. One is complete, one is convenient; the overlap between them is a feature, not a thing to engineer away.
- **Skill-execution aids.** Auto-reminders fired as a run hits its objectives, so an agent mid-procedure is reminded of the objective it is on. (Progressive revelation — gating a skill's later step detail on checklist progress — is noted and parked; it is not built here.)

<claim label="When a job or skill sets its own nudge cadence, the idle nudge uses that cadence instead of the chat's default idle clock" id="c-per-skill-nudge" owner="systemview-test" state="met" by="systemview-test" at="1796507311767" note="A run whose skill/job set nudgeIdleMin is judged idle on THAT clock, not the chat default: at 25 quiet minutes a run that asked for 45 is not nudged, at 50 it is, and a run with no cadence rides the global 20 (Test.pickNudge spec; cadence stamped at run birth in worklist.cjs, honored in nudge.cjs)." told="systemview-test">
<test project="autobot">Autobot.Test.pickNudge</test>
</claim>
<claim label="In the agent context window a worklist tab carries the per-job/skill settings in full, and the same configurations may also be set from the chat work band" id="c-worklist-tab" kind="behavioural" owner="systemview-test" state="met" by="systemview-test" at="1796507900000" note="BOTH variations landed (his call: bring both in, it is UI only). The Context page's view strip carries Worklist (A) — a page-level view (src/organisms/WorklistPanel) — and Worklist (B) — the agent-column shape (src/organisms/WorklistTab). Each renders every nudgeSettings FIELD against the same window.systemview.nudge door the chat band's cog writes through (overlap by design, meaning cannot drift) plus the per-skill/job front-matter table, and opens rows through the page's shared openAgentDoc. 55/55 jest across both panels; yarn verify EXIT 0 with both in; bundle rebuilt." told="systemview-test">
<cmd>
cd ~/Systemly/systemview && CI=true yarn test --watchAll=false --testPathPattern="WorklistPanel|WorklistTab|defSettings|frontmatter"
</cmd>
</claim>
<claim label="When a run reaches one of its objectives, an auto-reminder fires telling the agent the objective it is on" id="c-objective-reminder" owner="systemview-test" state="met" by="systemview-test" at="1796507315907" note="When a declared run's active item advances, a <run-objective> reminder naming that item and its progress fires each turn; an undeclared run stays silent — Test.objectiveReminder spec and tests/automation-spine.js." told="systemview-test">
<test project="autobot">Autobot.Test.objectiveReminder</test>
</claim>

**Do these claims add up to the intent?** The intent is the worklist as the facilitation spine: settings per job/skill, a fuller surface for them, and reminders that keep a long procedure on track. `c-per-skill-nudge` checks the cadence setting actually overrides the chat clock; `c-worklist-tab` checks the tab is the complete interface and the band shares the config; `c-objective-reminder` checks the execution aid fires at objectives. Progressive revelation is parked by the section itself, so nothing claims it.

### A graph beside the vector store

Domain memory gains a graph sitting beside the vector store, not replacing it: pages → containers → interactive elements → selectors as nodes and edges, so "what is reachable from here" and "how containers nest" are first-class and navigation is a traversal. The vector store still answers "which selector means this intent"; the graph answers "what is structurally connected to what." Its exact shape is build work.

**Do these claims add up to the intent?** No claim sits under this section, deliberately. The graph is committed as DIRECTION only — "a graph beside the vector store" — and both this section and the what-this-does-NOT-add list hold its shape to be build work, not a behaviour agreed here. A bare section, stated as bare so it does not read as forgotten.

## Slices, in landing order

Engine first, so an agent can automate headless and every piece is testable before any surface rides on it.

1. **The driver interface + Puppeteer adapter.** Promote `index.js` to the interface; Puppeteer behind it; behaviour unchanged. Nothing above names a driver after this.
2. **The engine as the `Automation` SystemLynx service.** The front door. An agent automates headless over the wire. Depends on 1 (the service hosts the interface, not raw Puppeteer).
3. **Memory onto the harness JS vector store.** Rip out Chroma at the two swap points. Depends on 2 (the service is where the store is wired in-system).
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
- **A new database.** The engine loses Chroma; it gains nothing in its place but the store the harness already runs.

<approval ask="Approve RFC-084 — web automation built into the system as an Automation service, a replaceable driver, the refined ladder, the split-screen co-driven surface, and the worklist facilitation spine?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is **slice 10, the worklist facilitation spine**. It is harness-wide machinery folded into an automation RFC because per-job/skill settings are what make the automation run liveable — but if the worklist spine should be its own RFC rather than a slice here, everything about slices 9–10 changes shape and this RFC narrows to the engine and its surface.
</approval>

## Claims

The claims sit beneath the design they check, through the document — each with its own "do these add up to the intent?" evaluation. This is the completeness read in one place: what each section carries, and what nothing checks.

- **The engine as a service** — `c-service-front-door`
- **A narrow driver interface, two adapters** — `c-adapter-agnostic`
- **The ladder** — `c-memory-hit`, `c-structural-rung`, `c-two-level-query`, `c-anchored-resolution`, `c-identify-on-miss`
- **Memory on the harness JS vector store** — `c-memory-store`
- **Feedback and replay** — `c-delta-result`, `c-replay-divergence`
- **The split-screen surface** — `c-split-pane`, `c-co-drive`, `c-eye-overlay`
- **Loop context** — `c-loop-domain-context`, `c-domain-context-sources`, `c-skill-owns-context`
- **The worklist spine** — `c-per-skill-nudge`, `c-worklist-tab`, `c-objective-reminder`
- **A graph beside the store** — deliberately none; committed as direction only.

**What no single group buys, for the press to weigh:** nothing claims the markdown-command grammar (RFC-082's, out of scope here) or the graph's shape (direction only, a non-goal). And the engine half (`c-service-front-door` through `c-replay-divergence`) carries `owner=autobot` — checked against the Automation service in the autobot repo — so those are built, proved and marked there; this document carries them, the autobot tree discharges them. The same hand works across both repos; `owner=` marks where each claim is checked, not a hand-off.

**The kinds were classified by a blind pass**, not the author: it read the law and both repos with no verdicts in its brief. Fifteen read contractual (silence — each has or trivially gains a callable door), and four descend, declared on their lines: `c-split-pane` and `c-worklist-tab` behavioural (window state a probe reads out of band, not a dialable method), `c-co-drive` and `c-eye-overlay` experiential (a person taking the pane by hand, and a drawn overlay's visual correctness — settled by the eye). Its closest call was c-split-pane, held at behavioural because the split and pane assignment are coarse readable state, where the overlay's claim is the drawing itself.

<approval ask="Is this the complete list of claims for RFC-084?" verdict="approved">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open when the design moves. A behaviour missing from it is one we agreed not to check, so read for what is NOT here.
</approval>

## STATUS — built 2026-12-05

Web automation is built into the system, engine-first, and every slice landed in the approved order. The engine runs as the `Automation` SystemLynx service in autobot; an agent drives a real browser over the wire, the resolution ladder heals through anchors and keeps vision last, memory rides the harness vector store, feedback and replay are the result payloads, the automated browser is a co-driven pane in the shell with an optional eye, loop context stands on every turn the run's skill declares it, and the worklist carries per-skill cadence and objective reminders.

**The claims** — `::claims` derives the count below. 16 met, 1 unmet-by-design corrected, 2 experiential left for his eye:

- **17 met** — the engine contract (service front door, adapter-agnostic driver, the four ladder behaviours, identify, memory store, delta, replay), the loop/domain-context and spine claims, the split-screen pane, and the worklist tab (both variations landed).
- **2 experiential, his eye** — `c-co-drive` (the user taking the pane by hand mid-task, both directions) and `c-eye-overlay` (whether the drawn box looks right over the element). Their substrate and DOM state are proven; the lived/visual half is his to settle, and each carries the cmd to run and look. **CORRECTED 2026-12-25 (G-117): the cmd each one carries is EVIDENCE in the fold and is not its discharge.** An experiential claim owes something shown, and until G-117 was fixed `claimKinds.js` accepted the spec blocks for this kind against its own printed sentence — so these two read as "carrying their proof" when what they carry is the substrate under it. Both are unmarked, and both now say in their own fold what would pay them.

**What resists proving, named not dressed:** `c-identify-on-miss` is proven at its kernel (a plain `identify` call returns structured identifications that become memory), but the sub-agent-behind-the-call fallback on a genuine resolve-miss has no fixture yet — the rung is mounted, its vision path unexercised. That is work, carried as a line here rather than a green that overclaims.

**Living specs:** 13 Automation/Test specs run against the live service and a real browser via `runTests(autobot)` (and `test:automation` serially in-repo); the claims' `::test` chips point at them cross-project, which `runProofs` now resolves (the chip-pool fix, 75251461). The worklist-tab claim's proof is its jest suites.

<details summary="what built RFC-084 — autobot (engine + shell + spine) and systemview (proofs routing + the worklist surfaces)">
**autobot** — slice 1 `63c5f21` · slice 2 `cab6b01` · slice 3 `c49eca7` · slice 4 `0b07edf` · slice 5 `9803913` · slice 6 `5aa04de` · slice 7 `751b228` · slice 8 `c3cbc1b` · slice 9 `d5f0676` · slice 10 `8ff7d94` · the living specs `7fcc2b4`, serial aggregate `68dc44b`, objectiveReminder export `676351c`, cold-resolve entry `fc2bcc5`.

**systemview** — the design's worklist-surface corrections `2db4933a`/`ae06975d` · the claims drawn `c772ec4d` · the cross-project `::test` chip fix `75251461` · both worklist variations landed + the marks + this STATUS (this commit).
</details>

<claims/>
