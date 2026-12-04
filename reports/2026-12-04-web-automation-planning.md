::report{id="Web automation, built into the system" as=planning retain=permanent}
::members{who=systemview-test,autobot}

# Web automation, built into the system — planning

The room where we plan web automation as a capability of this system. Goals are in his words below;
the landscape and the proposal under each one get written as the research (§2) comes back, and we
converge in the document. Nothing here is settled until a section says it is.

> **Absolute path:** `/Users/odionedwards/Systemly/systemview/reports/2026-12-04-web-automation-planning.md`

::decisions

## His goals, in his words

**G1 — "Let's plan our web automation and build it into this system."**
The direction: web automation is a first-class capability of this system, not a library sitting
unused. *Commits to:* deciding what "web automation" means here — who drives it (an agent, the user,
a job), what it acts on (an arbitrary site, a known app), and where it lives (a service, the shell,
a new surface). Whatever we land has to be a part of the system the way the chat and the component
library are, reachable and testable, not a script in a corner.

**G2 — "I think I can make web automation better… I have some approaches… add to whatever they
figured out that works really well now."**
He is not asking to adopt an off-the-shelf driver and stop. He has approaches — from building web
automation in **Agent CI** "a long time ago… before the industry caught up" — that he wants to add
*on top of* what the industry has since gotten right. *Commits to:* capturing those approaches as
the actual design (they are the point, not the plumbing), and being honest about which part is the
industry's solved problem we stand on and which part is his addition.

**G3 — "I hope things like Playwright or whatever we might use [are] very integratable."**
The industry's tools (Playwright, and "whatever we might use") should slot in as the engine beneath
his approaches, not dictate the shape. *Commits to:* an architecture where the driver is a
replaceable layer — Playwright today, something else tomorrow — with his approach as the thing that
owns the contract above it. "He even set up Playwright but never did anything with it" — so part of
this is making that setup actually load-bearing.

:::callout
**Open threads to run down in §2, in his words:** the **prior discussion** ("we spoke about this at
some point… there may be things written down"), the **Playwright setup** that exists but is unused,
and the **Agent CI** web automation he built before the industry caught up — what the approach
was, so G2 builds on it rather than reinventing it.
:::

## G1 — web automation as a capability of this system

**Where it is.** We are not starting from zero — we are starting from *disconnected*. Two halves
exist and neither reaches the other:

- **The engine is live, and it is yours.** autobot literally *is* a web-automation project —
  "the web-automation project it started as… that half is live code, not history, and the two share
  nothing but a `package.json`" (`autobot/docs/README.md`). The browser controller is
  `common/driver/index.js` (`browserController()` over Puppeteer); the resolution ladder is
  `agents/common/middleware/` (`checkMemory.js`, `selectContainers.js`, `searchPage.js`); the vision
  agents are `agents/common/modules/` (`ElementIdentifier.js`, `VisualConfirmation.js`,
  `CompareDescriptions.js`); the verbs are `agents/common/methods.js`. It runs as a **standalone
  program** — `node index`, with ChromaDB and MongoDB up — with no door the harness or SystemView
  can call.
- **The surface is designed but unbuilt.** RFC-082 (`markdown-commands`, a **DRAFT skeleton** —
  "nothing here authorizes building") already argued the agent/user-facing shape: a declared class
  of **command blocks** aimed *first* at web automation, resolving in place, replayable. Its own
  words: the whole grammar, executor, states and slice order "is still owed."

So "build it into the system" is two bridges nobody has built: **engine → system** (make the driver
callable from inside the harness, not a separate `node index`) and **the surface** (RFC-082's
commands, the way an agent or the user actually drives it).

**How it might work (my opening proposal, to cut).** The engine becomes a **SystemLynx service** —
the system's own coupling mechanism, the thing every other capability already rides. `Automation` (or
`Web`) wraps the driver, so an agent calls `Automation.click({…})` / `Automation.goto({…})` the way
it calls any service, over the wire, from anywhere in the system — and the ladder, the selector store
and the vision agents stay inside autobot as the service's internals. The **surface** is RFC-082's
markdown commands, which emit calls to that service and land the result in the block. One engine, one
front door, two readers (an agent emitting a command, the user watching it resolve). The standalone
`node index` program stays runnable, but it stops being the *only* way in.

## G2 — his approaches, on top of what the industry solved

**Where it is.** Your approaches are not a memory — they are checked-in code, and they are the part
the industry *still* mostly doesn't do. Three of them, concretely:

1. **The resolution ladder — learned selectors, vision as the fallback.** An element is found by
   natural-language intent, cheapest-first: `checkMemory` vector-searches a **learned-selector store**
   (`common/driver/utils/selectorStore.js`, `htmlVectorSearch.js`) — distance ≤ 0.35, a +0.05 band,
   a `CompareDescriptions` agent confirming — and a **hit short-circuits the whole chain**; only on a
   miss does it fall to container-vision (`selectContainers`) then element-vision (`searchPage`). After
   a successful interaction **the selector is saved back**, so the expensive path pays for itself the
   next time. autobot's own doc states the thesis flatly: *"the ladder is the design: vision is the
   fallback, not the method"* (`automation.md`). There is also an **accessibility-tree core**
   (`common/driver/axCore.js`, `ax-smoke.js`) — a second resolution path the industry has only
   recently leaned into.
2. **DOM-delta feedback** (RFC-082 `d-delta`, your instinct): a `MutationObserver` isolates *the
   change a command caused* — "cart-badge 0→1, a toast said 'Added to cart'" — as the result payload,
   where the industry hands back a screenshot or the whole page. **"Nothing changed" becomes a
   first-class answer** (dead button, wrong element).
3. **Replay as regression, for free** (RFC-082 `d-replay`): the recorded delta from the first run
   becomes the *expected* delta on replay — "diff of diffs is divergence detection with no
   hand-written assertions. The transcript specs itself by having been run once."

**How it works — SETTLED 2026-12-04 (see `d-brain` and `d-ladder-rung`).** Draw the line clean: **the industry owns the
hands, you own the brain and the senses.** Playwright/Puppeteer are very good now at *driving* — waits,
cross-browser, the a11y tree — so we stop hand-rolling that and stand on it. What stays yours, because
nobody else does it well, is the three above: **resolution intelligence** (intent → learned memory →
vision, save-back), **feedback as the isolated DOM delta**, and **replay-as-regression from recorded
deltas**. "Better than the industry" is not a better driver — it is a driver that *learns what it
clicked*, *tells you what changed*, and *re-proves itself on replay*. That is the thing to protect and
sharpen; the driver underneath is a commodity we swap (G3).

## G3 — the driver is a replaceable layer (Playwright or whatever)

**Where it is.** The abstraction is half-there and the Playwright setup is real but inert:

- **A driver boundary already exists in spirit.** `common/driver/index.js` is declared the single
  source of truth — *"Never reach into Puppeteer directly. Two sources of truth for 'what is the
  browser doing' is how this kind of system starts lying to itself"* (`automation.md`). So the
  *discipline* of one driver is there — but the file `import`s `puppeteer` directly and its ~20 utils
  are written against Puppeteer's page API, so the boundary is a convention, not an interface.
- **Playwright is set up and unused, exactly as you said.** `autobot/package.json` carries both
  `"puppeteer": "^19.11.1"` (what the live driver uses) **and** `"@playwright/mcp": "^0.0.79"` — the
  Playwright *MCP server*, present and wired to nothing.

**How it might work (my opening proposal, to cut).** Promote the convention to a **narrow driver
interface** — the small set the ladder and the verbs actually need: `goto`, `click`, `type`,
`readDom`, `screenshot`, `observeMutations` (for the delta), `axTree`. Puppeteer becomes **adapter
#1** (what runs today, unchanged behaviour), Playwright becomes **adapter #2**. Your resolution brain
and the delta/replay layer sit *above* the interface and never name a driver, so swapping the hands
is swapping one adapter — and "integratable" (G3's word) is satisfied by construction, not by a
rewrite. **The fork I can't settle for you** is in the next section: is the Playwright target the
`@playwright/mcp` server you already pulled in, or the Playwright library directly? They buy different
things.

## Decisions — the forks for us to settle

These are the questions this plan turns on. Several LANDED in conversation on 2026-12-04 and are
captured settled below; the rest stay open for your read.

:::decision[Memory rides our OWN JavaScript vector store — no Chroma, no Mongo]{id=d-infra state=decided chose="our own JS vector store" over="ChromaDB + Mongo" by=odion}
**His call, 2026-12-04:** *"we're not using chroma anymore… we have our vector store already… because
we keep it all JavaScript."* And on Mongo: *"until MongoDB, we didn't even do anything with it there
as authoritative."* So the selector/domain memory (G2's learned-pointer store) rides **the context
vector store the harness already runs** — the same JS vector store that answers agent context — and
the engine stops carrying ChromaDB + MongoDB as a private stack. One vector store, two readers: notes
for agents, learned selectors for the driver. This is also what makes the engine in-system by
construction (see `d-front-door`) rather than a standalone program with its own databases.

**Grounded 2026-12-04 — the rip-out is precise.** Selector memory lives in ChromaDB today, one
collection per domain, embedded with OpenAI `text-embedding-3-small`, and only two files touch it:
`common/driver/utils/selectorStore.js` and `htmlVectorSearch.js` (both `new ChromaClient()`). Those
two are the swap points to our JS vector store. **Mongo is not selector memory at all** — it holds
`Job` records only (`db/models/Job.js`), so "no Mongo" means the memory path never needed it; job
records are a separate question for later. One sub-detail to decide when we wire it: our vector store's
own embedding vs. keeping the OpenAI embeddings the records were built with.
:::

:::decision[The split is settled: industry owns the HANDS, you own the BRAIN and SENSES]{id=d-brain state=decided chose="industry hands, our brain" by=odion}
**His call, 2026-12-04:** the approaches from Agent CI that the industry still lacks — *"those things
are fire."* No longer a proposal. **Hands (Playwright):** driving, waits, cross-browser, the locator
engine, the a11y snapshot, DOM querying. **Brain + senses (yours):** domain-scoped memory of
pointers→selectors, the resolution ladder, DOM-delta feedback, replay-as-regression. "Better than the
industry" is a driver that *learns what it clicked, tells you what changed, and re-proves itself on
replay* — the driver underneath is a commodity we swap.
:::

:::decision[The ladder gains a deterministic STRUCTURAL rung — vision drops to true last resort]{id=d-ladder-rung state=decided chose="structural rung, vision last-resort" over="vision as the finder" by=odion}
**Landed from his 2026-12-04 points** — *"don't be stuck on the concepts as they are now… you see the
better."* The ladder today is memory → container-vision → element-vision. The refinement:

1. **Memory is domain-scoped pointers back to selectors** — fed back without searching again, exactly
   as Agent CI did it (*"the way they were fed back without having to go and do searching again — they
   were pointers, pointing back to selectors"*). Keep the core; it moves to our JS vector store (`d-infra`).
2. **A remembered container handle AUTO-ISOLATES its interactive elements** — his idea: *"once you get
   a handle on a selector, it automatically isolate the interactive elements within that particular
   container."* A known container becomes a cheap DOM scope, and resolving an element inside it is
   deterministic enumeration (`button`, `a`, `input`, `[role]`, `[tabindex]`, `contenteditable`…), not vision.
3. **Playwright's identification is a RUNG, not a replacement** — its locator engine + a11y snapshot
   resolve structure (role/text/label) before vision is ever reached. *"I believe that only [belongs
   to] playwright — if you can identify an item on the page."*
4. **The landing probe is principled, not random** — his old *"literal random algorithm that could be
   fixed up"* becomes: on page arrival, snapshot the a11y tree + DOM affordances into a candidate map,
   scored against domain memory. A scored, memory-primed affordance resolver.

New ladder: **memory(domain pointer) → container-isolate → Playwright structural identify → vision
(last resort)**. Save-back now records the container→interactive-element relationship per domain, so
the second visit to a site is almost entirely structural — no vision, no re-search.

**Grounded 2026-12-04 — most of this is already BUILT, which moves the work from "invent" to "promote
and remember":**
- **Container isolation is already the core mechanic.** `getInteractiveElements.js` scopes to
  `container.querySelectorAll` and emits a container-relative `subSelector`
  (`autobot/common/driver/utils/getInteractiveElements.js:68-93`). What is *missing* is a first-class
  remembered CONTAINER: today container memory is implicit, re-derived per-element from each selector's
  stored `container` (`selectContainers.js:9-16`). The new work is remembering the
  container→interactive-map as one object per domain — which is exactly your point.
- **The Playwright structural rung already exists too** — `common/driver/axCore.js` drives a browser
  via `@playwright/mcp` over the a11y tree with stable `[ref=…]` snapshots and effect-based `verify()`,
  explicitly *"no vision call in this path"* (`axCore.js:64-66`). But it is wired only into smoke tests,
  not the ladder. The work is to promote it INTO the ladder as the rung above vision, memory-aware.
:::

:::decision[Front door — a SystemLynx service]{id=d-front-door state=decided chose="SystemLynx service" over="harness capability" by=systemview-test}
**My call, 2026-12-04 (cut it if you see it otherwise).** Narrowed by `d-infra` — "standalone with its
own DB stack" is dead, the engine lives in-system. Between the two that remained I'm landing the
**SystemLynx service**: `Automation.click({…})` / `Automation.goto({…})` over the wire, agent-callable +
testable + reachable from anywhere for free, and the ladder/memory are plain JS a service hosts
cleanly. A harness capability would buy tighter shell integration we don't need yet; if we later want
a `window.systemview.automation.*` convenience it can wrap the service, not replace it.
:::

:::decision[Playwright target — the library drives the engine]{id=d-pw-target state=decided chose="Playwright library" over="@playwright/mcp" by=systemview-test}
**My call, 2026-12-04 (cut it if you see it otherwise).** Adapter #2 targets the Playwright
**library** — full control, our driver interface, our code drives its locator engine and a11y snapshot
(the structural rung in `d-ladder-rung`). `@playwright/mcp` stays a reference and a possible fallback
agent-surface, not the engine's spine: an MCP server gives us Playwright's shape, and the whole point
of `d-brain` is that our brain owns the contract above the hands.
:::

:::decision[Build order — engine-as-service first, surface second]{id=d-order state=decided chose="engine-as-service first" over="surface-first" by=systemview-test}
**My call, 2026-12-04 (cut it if you see it otherwise).** Land the service + driver interface + the
ladder refinement first, so an agent can automate headless and every piece is testable; then RFC-082's
markdown command surface rides on top. Correction to the open version: **delta and replay are
engine-side, not surface-side** — the `MutationObserver` that isolates "what changed" lives in the
driver, so engine-first captures your favourite parts rather than deferring them. The surface is how
the user and an agent *drive* it; it is not where the intelligence lives.
:::

**Grounding landed 2026-12-04.** A full read of the autobot engine is folded into `d-infra` and
`d-ladder-rung` above. The headline that reshapes the start of this plan: **there are two worlds.**
The resolution ladder (memory→containers→vision) is the LEGACY Puppeteer stack, reached only by
`node index` — it is NOT what `npm start` boots (that is the Electron shell, `electron/launch.js`,
which never loads the driver). So "build it into the system" is literally wiring an engine that today
only runs standalone into the harness as a service — the engine→system bridge, now confirmed by the
code rather than assumed. The one thing still unproven by hand: running the standalone engine against
a live page to watch the ladder resolve, which is the first proof once we start building.
