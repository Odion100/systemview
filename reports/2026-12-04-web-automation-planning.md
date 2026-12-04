::report{id="Web automation, built into the system" as=planning retain=permanent}
::members{who=systemview-test,autobot}

# Web automation, built into the system — planning

The room where we plan web automation as a capability of this system. Goals are in his words below;
the landscape and the proposal under each one get written as the research (§2) comes back, and we
converge in the document. Nothing here is settled until a section says it is.

> **Absolute path:** `/Users/odionedwards/Systemly/systemview/reports/2026-12-04-web-automation-planning.md`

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

**How it might work (my opening proposal, to cut).** Draw the line clean: **the industry owns the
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

These are the open questions this plan turns on. Each becomes a captured decision as we land it; for
now they are the things I need your read on.

::::decision[Is web automation a SystemLynx service, or something else?]{id=d-front-door state=open}
My proposal (G1) is a `SystemLynx` service wrapping the driver — the system's own coupling
mechanism — so every part of the system reaches it one way. The alternative is a harness capability
(a `window.systemview.*` bridge like `voice`/`vectors`) or leaving it a standalone program the
system shells out to. The service buys agent-callable + testable + reachable-from-anywhere for free;
the capability buys tighter shell integration. The question is which front door.

:::question[Service, harness capability, or standalone-shelled-to?]{id=q-front-door options="SystemLynx service|harness capability|keep standalone"}
:::
::::

::::decision[Which driver does Playwright mean — the library, or @playwright/mcp?]{id=d-pw-target state=open}
You already pulled in `@playwright/mcp`. Adapter #2 (G3) can target the **library** (full control,
our interface, our code drives it) or the **MCP server** (Playwright's own agent-facing surface,
less code but its shape, not ours). The library fits "the driver is a layer we own"; the MCP server
fits "stand on what the industry shipped." Likely the library for the engine and the MCP as a
reference — but it is your call.

:::question[Playwright library or @playwright/mcp as adapter #2?]{id=q-pw-target options="library|@playwright/mcp|both"}
:::
::::

::::decision[Build the surface (RFC-082) and the engine-bridge together, or engine first?]{id=d-order state=open}
RFC-082's command surface and the engine-as-service are separable. We could land the service +
driver interface first (an agent can automate, no pretty surface yet), then RFC-082's markdown
commands + replay + delta-in-place on top — or treat the surface as the point and drive the engine
work from it. The ladder/selector-store already works, so my lean is engine-bridge first, surface
second — but replay/delta (your favourite parts) live in the surface.

:::question[Engine-as-service first, or surface-first?]{id=q-order options="engine first|surface first|interleave"}
:::
::::

**Not yet in this report, and I should say so:** I have not re-read the full ladder implementation
line-by-line (I cited its structure and autobot's own doc, not every file), I have not run the
standalone `node index` to see it drive a page today, and I have not looked at how much of the
selector store assumes ChromaDB+MongoDB vs. something the harness already has (the hub, the context
vector store). Those three are the first things to nail down once we agree the shape.
