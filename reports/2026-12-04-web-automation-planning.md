<report id="Web automation, built into the system" as="planning" retain="permanent"/>
<members who="systemview-test,autobot"/>

# Web automation, built into the system — planning

The room where we plan web automation as a capability of this system. Goals are in his words below;
the landscape and the proposal under each one get written as the research (§2) comes back, and we
converge in the document. Nothing here is settled until a section says it is.

> **Absolute path:** `/Users/odionedwards/Systemly/systemview/reports/2026-12-04-web-automation-planning.md`

<decisions/>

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

<callout>
**Open threads to run down in §2, in his words:** the **prior discussion** ("we spoke about this at
some point… there may be things written down"), the **Playwright setup** that exists but is unused,
and the **Agent CI** web automation he built before the industry caught up — what the approach
was, so G2 builds on it rather than reinventing it.
</callout>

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
  program** — `node index`, with its own vector database up — with no door the harness or SystemView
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

<decision label="Memory rides our OWN JavaScript vector store — no Chroma" id="d-infra" state="decided" chose="our own JS vector store" over="ChromaDB" by="odion">
**His call:** *"we're not using chroma anymore… we have our vector store already… because we keep it
all JavaScript."* So the selector/domain memory (G2's learned-pointer store) rides **the context
vector store the harness already runs** — the same JS vector store that answers agent context — and
the engine stops carrying a private vector database. One vector store, two readers: notes for agents,
learned selectors for the driver. This is also what makes the engine in-system by construction (see
`d-front-door`) rather than a standalone program with its own database.

**The rip-out is precise.** Selector memory lives in ChromaDB today, one collection per domain, and
only two files touch it: `common/driver/utils/selectorStore.js` and `htmlVectorSearch.js` (both
`new ChromaClient()`). Those two are the swap points to our JS vector store; whether to re-embed on
the way across is a build detail.
</decision>

<decision label="The split is settled: industry owns the HANDS, you own the BRAIN and SENSES" id="d-brain" state="decided" chose="industry hands, our brain" by="odion">
**His call, 2026-12-04:** the approaches from Agent CI that the industry still lacks — *"those things
are fire."* No longer a proposal. **Hands (Playwright):** driving, waits, cross-browser, the locator
engine, the a11y snapshot, DOM querying. **Brain + senses (yours):** domain-scoped memory of
pointers→selectors, the resolution ladder, DOM-delta feedback, replay-as-regression. "Better than the
industry" is a driver that *learns what it clicked, tells you what changed, and re-proves itself on
replay* — the driver underneath is a commodity we swap.
</decision>

<decision label="The ladder gains a deterministic STRUCTURAL rung — vision drops to true last resort" id="d-ladder-rung" state="decided" chose="structural rung, vision last-resort" over="vision as the finder" by="odion">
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
</decision>

<decision label="Front door — a SystemLynx service" id="d-front-door" state="decided" chose="SystemLynx service" over="harness capability" by="systemview-test">
**My call, 2026-12-04 (cut it if you see it otherwise).** Narrowed by `d-infra` — "standalone with its
own DB stack" is dead, the engine lives in-system. Between the two that remained I'm landing the
**SystemLynx service**: `Automation.click({…})` / `Automation.goto({…})` over the wire, agent-callable +
testable + reachable from anywhere for free, and the ladder/memory are plain JS a service hosts
cleanly. A harness capability would buy tighter shell integration we don't need yet; if we later want
a `window.systemview.automation.*` convenience it can wrap the service, not replace it.
</decision>

<decision label="Playwright target — the library drives the engine" id="d-pw-target" state="decided" chose="Playwright library" over="@playwright/mcp" by="systemview-test">
**My call, 2026-12-04 (cut it if you see it otherwise).** Adapter #2 targets the Playwright
**library** — full control, our driver interface, our code drives its locator engine and a11y snapshot
(the structural rung in `d-ladder-rung`). `@playwright/mcp` stays a reference and a possible fallback
agent-surface, not the engine's spine: an MCP server gives us Playwright's shape, and the whole point
of `d-brain` is that our brain owns the contract above the hands.
</decision>

<decision label="Build order — engine-as-service first, surface second" id="d-order" state="decided" chose="engine-as-service first" over="surface-first" by="systemview-test">
**My call, 2026-12-04 (cut it if you see it otherwise).** Land the service + driver interface + the
ladder refinement first, so an agent can automate headless and every piece is testable; then RFC-082's
markdown command surface rides on top. Correction to the open version: **delta and replay are
engine-side, not surface-side** — the `MutationObserver` that isolates "what changed" lives in the
driver, so engine-first captures your favourite parts rather than deferring them. The surface is how
the user and an agent *drive* it; it is not where the intelligence lives.
</decision>

**Grounding landed 2026-12-04.** A full read of the autobot engine is folded into `d-infra` and
`d-ladder-rung` above. The headline that reshapes the start of this plan: **there are two worlds.**
The resolution ladder (memory→containers→vision) is the LEGACY Puppeteer stack, reached only by
`node index` — it is NOT what `npm start` boots (that is the Electron shell, `electron/launch.js`,
which never loads the driver). So "build it into the system" is literally wiring an engine that today
only runs standalone into the harness as a service — the engine→system bridge, now confirmed by the
code rather than assumed. The one thing still unproven by hand: running the standalone engine against
a live page to watch the ladder resolve, which is the first proof once we start building.

## The automation surface — split screen, co-driven, watchable (settled 2026-12-05)

The engine above is the brain and the hands; this is where the user and the agent actually MEET the
automation. It settled on 2026-12-05, and it REPLACES "inject the chat into the page" as the
automation surface (see `d-chat-surfaces-parked`). The split screen he just reworked is the vehicle.

<decision label="The automation surface is the SPLIT SCREEN — staged, not a chatbot in the target page" id="d-split-surface" state="decided" chose="split-screen automation pane" by="odion">
**His call, 2026-12-05.** The delivery surface is the split screen he just reworked — *"I just fixed
the split screen, and now that it's better and user-friendly, I use it more."* The staging flow: if
the screen isn't split, SPLIT it; if it's already split because automation is running, the automation
takes the other side. The automated browser lives in one pane, he works in the other. Automation is
seen and driven in the split view — not by popping a chatbot into the target page (`d-chat-surfaces-parked`).
</decision>

<decision label="Co-driven — he and the agent share the pane, talk, and hand control off either way" id="d-co-drive" state="decided" chose="shared control, hand-off in both directions" by="odion">
**His words, 2026-12-05:** *"you guys can work together and talk, you can navigate the page, you can
keep up with [me], and you could be on a page, click it yourself, or you could be on a page and say,
'hey … can you do it?'"* The pane is not autonomous-only. He can drive it by hand; the agent can drive
it; control hands off in both directions mid-task while they talk. The autonomous headless run stays
(engine-first, `d-order`) — this is the INTERACTIVE mode on top, a human and an agent sharing one live
page. It ties to the lease (who holds voice/control) the same way the chat surfaces did.
</decision>

:::decision[Action visibility — a toggleable "eye" overlay highlighting selections and clicks]{id=d-action-viz state=decided chose="eye toggle: highlight the resolved box, selection, click" by=odion}
**His words, 2026-12-05:** *"ideally you'd be able to see the actions taking place — by [an] eye option
or setting. Not [just] that you can see it in the window — I mean highlighting the boxes, selections
and clicks."* Beyond watching the live browser pane, an optional overlay draws WHAT the engine is
acting on as each action fires: the resolved element's box, the selection, the click point. Behind a
setting (the "eye") — off by default, on when he wants to watch. It doubles as a live window into the
resolution ladder (`d-ladder-rung`): you see which rung — memory, structure, or vision — landed on the
element, which is also the cheapest debugging surface the ladder could have. It also draws the
CONTAINER bounding boxes the resolver grabbed, which is the by-eye calibration surface `d-dynamic`
needs — watch containers get grabbed or missed as thresholds move.
:::

<decision label="Chat-into-page injection is SET ASIDE for the automation plan — kept, not killed" id="d-chat-surfaces-parked" state="decided" chose="defer co-presence + chat-surfaces; focus automation" by="odion">
**His call, 2026-12-05:** *"injecting the chat in the page — we don't need that. I'm not getting rid of
it; I'm just saying now we could just focus on automation."* The split screen (`d-split-surface`) is the
automation surface and the existing chat is used as-is. So the co-presence thread — popping the
agent-chat into an arbitrary page (G4 / `d-inject` / `d-floating-bot`) — and the chat-surfaces goals
(G6 switching, G7 full panel) are DEFERRED relative to the automation build, not removed. The floating
bot, the summon paths and the reversal captured in `d-floating-bot` all still stand; they just are not
this plan's work. Those goals return as their own thread when their turn comes.
</decision>

---

# Opened 2026-12-04 — the co-presence turn (and threads beyond automation)

The plan started as *send an agent to do web work*. He widened it: **be ON a page, with the agent, in
context.** New goals and threads below, in his words; the forks they open are `open` on purpose.

<callout>
**Deferred 2026-12-05 — see `d-chat-surfaces-parked`.** Everything in this section (co-presence,
injecting the chat into a page, chat switching, the full panel) is SET ASIDE from the automation
plan — kept, not killed. The automation surface is the split screen (`d-split-surface`); the existing
chat is used as-is. These goals return as their own thread. Left here in full so nothing is lost.
</callout>

## G4 — "be on a page and say: I'm here, let's talk" — co-presence, and injecting the component

**His words, 2026-12-04:** *"in a day, I want to be able to not just send agents to do automated web
work, but to be on a page and say, okay, look, I'm here on this page."* And the origin of it: *"one
of the reasons I wanted the component library [was] trying to inject it in other pages… I was using
Puppeteer and popping things up, injecting a chatbot into the page in the legacy version."*

*Commits to:* the agent-chat (and any component) appearing **in an arbitrary page**, popped up, with
a live pipe to its services — the interactive twin of autonomous automation. The user on the page,
the agent in the page, the same conversation. This is where the component library (RFC-080/083) and
the automation engine meet: the frame that travels is the vehicle, the page is a new host.

<decision label="How does a component inject into an arbitrary page — direct, iframe, or per-use?" id="d-inject" state="open">
**His challenge, verbatim:** *"Why couldn't you just throw something in the page, registered, have it
pop up, and have access to whatever services it needs — internal pipes through autobot. Did it really
need an iframe? Because the page gets access to it… depends on how you're using it and the risk. Or
even if it did an iframe, could it keep its connection — it doesn't necessarily have to run without
the other application, so it can keep its connection to that if it needs that to be secure."* And the
frustration that frames it: *"you guys made it so complicated and worried about all the security shit"*
versus the legacy Puppeteer chat that just got thrown into the page.

**His argument, sharpened (and it's good):** the threat a sandbox defends against is the HOST PAGE
reaching in and touching the component or its service pipe. An iframe isolates the component from the
*host page* — it does NOT have to isolate it from *autobot*, so the component can sit in its own frame
and still keep its connection to the hub for services. So the real question isn't "iframe or not" as a
blanket rule — it's: **do you need isolation at all, and that depends on the page and the risk.** A
trusted internal page: direct injection, simplest, the component shares the page's world. A hostile
third-party page: an iframe that isolates from the page but keeps its pipe home.

**Answered 2026-12-04 — read RFC-080/083 + the summon code (`autobot/electron/summon.cjs`,
`summonServer.cjs`). It's already built, and your instinct was right.** Two paths, chosen by the
page's ORIGIN, never by the gesture (`summon.cjs:208-216` `canSummon`, `:182-193` `declares`):

- **A DECLARED system app** (its origin's manifest declares the `agents` capability) gets the `<sv-*>`
  element injected **directly into the page's own DOM** — one call, `loadAndPlace` (`summon.cjs:314-336`).
  That is literally your *"just throw it in the page, registered, pop it up"* — and it exists.
- **Any other page** (an arbitrary third-party site, the common case) gets a **cross-origin iframe**
  served from a shell-owned localhost server on an ephemeral port, wrapped in `sv-frame`
  (`summon.cjs:337-380`). And — exactly your insight — it is isolated from the host page but **keeps its
  pipe home**: the bridge is synthesised inside the frame over HTTP/SSE to the shell (*"HOME IS THE
  SERVER, NEVER 'parent'"*, `summonServer.cjs:52-61`), never a `postMessage` the host page could read.

**The reversal that answers the frustration:** the iframe/token/origin machinery is NOT protecting the
component from the host page's prying. It protects **the user's live agent session** from a hostile
page. The RFC's own words (`summon.cjs:12-15`): *"a summon never grants an origin a capability it did
not declare. Without it, one right-click on a hostile page would hand that page the user's live agent
session — read the whole conversation, send as him… a full escalation reachable from any page he
happens to be reading."* The host page can still see and remove the iframe element — a nuisance, not
an escalation; what it must never reach is *inside*. So *"just inject the element"* IS the declared-app
path; the extra machinery exists only because the target is an UNTRUSTED page and the payload is a
LIVE PRIVILEGED SESSION — not just a chat UI. That is the real difference from the legacy Puppeteer
chat, which injected a UI with no live authenticated session behind it.

**For this plan:** when OUR engine drives the page (Playwright), injection is the trusted/declared
case → direct, free. The co-presence case (chat popped into your own browser tab on a third-party
site) is the iframe case — and it is already handled. Nothing new to build for injection; the
automation work REUSES this.

<question label="Direct injection, iframe-isolated-from-page-but-piped-home, or a per-use choice driven by trust?" id="q-inject" options="direct|iframe-piped-home|per-use choice" answer="per-use, origin-driven — already built" told="systemview-test">
</question>
</decision>

<decision label="The summoned chat is its NATIVE floating bot — not forced into sv-frame's embedded panel" id="d-floating-bot" state="decided" chose="inject the chat's own floating bot directly; sv-frame is only for non-floating components" by="odion">
**His correction, 2026-12-04, and the RFC contradicts ITSELF on it — he's right.** What he wanted
(RFC-083:130-131): *"the agent that you can move around, open up"* — the floating, movable bot you
inject and click to open. The approved design says it in those words (RFC-083:139-140): inject the
component into the page as *"the floating chat (the default hovering bot — **never `embedded`, which
is the stuck fill**)."*

**What the implementation did instead** (RFC-083:457-461): the chat's `hosted` mode *"reuses the
embedded layout (static, no floating bot, the panel is the surface)"* sized to a `400×560` box —
because the `position:fixed` hovering bot *"escaped the frame's measurement."* So it regressed to the
exact `embedded` stuck-panel the intent said **never**, purely to make the FRAME able to measure and
drag it. That is the back-and-forth he named: the embedded fix, then transferring movement to the
frame, then the resizing — all of it serving the frame.

**Root cause:** the chat is ALREADY a floating, movable, openable bot. Wrapping it in `sv-frame`
(which needs a definite box to own size/position/chrome) forced it into the static panel and
re-implemented movement at the frame level. The frame fought the component's own nature.

**The call:** for the agent-chat, inject its **native floating bot directly** into the page — it is
already movable and opens up, which is the whole ask. `sv-frame` stays the general transport for
components that are NOT already floating (a static surface you want to make draggable). The
**terminal** that came bundled is optional — leave it out of the default summon if it is part of what
pushed toward the heavy path; add it back deliberately.

**Security is orthogonal to this.** The cross-origin iframe (untrusted pages, `d-inject`) is just the
container; the native floating bot renders *inside* it. On a declared/trusted page there is no iframe
and the bot reads `window.systemview.agent` straight off the page — *"autobot hosts it, so it reads
what it needs off the window,"* exactly as he said.

*Owed as a fix:* this reverses RFC-083's `hosted`/embedded path for the chat (autobot's summon +
systemview's `sv-agent-chat`/`AgentChat`). Small and clear; it lands as an RFC-083 revision or a gap
when we execute.

**Grounded 2026-12-04 — read the summon code, and it splits into one easy half and one real knot:**
- **The DECLARED/trusted path already floats.** `summon.cjs:314-336` injects the component with
  `loadAndPlace(tag, { floating: true })` and NO `hosted` — so on a page that declares the capability,
  the summoned chat is *already* the native floating bot. Nothing to fix there.
- **The FRAME path (the common, undeclared case) is the regression**, and it traces to HIS OWN earlier
  redirect. `summon.cjs:345-349` records it verbatim: *"Odion's redirect, after summoning the chat and
  getting a frame sized to its collapsed icon that dragged the bot around inside itself: 'The chat
  shouldn't have to hand it a drag. There needs to be a draggable frame for injection, in general.'"*
  That call created the `wrapForFrame` + `hosted` path — which then flattened the chat to the stuck
  panel. **The reconciliation honours both his calls:** the draggable frame stays "for injection in
  general" (non-floating components); the chat uses its native bot. Not a contradiction — a split by
  whether the component already floats.
- **The knot is the iframe.** On an untrusted page the cross-origin iframe is required (session
  security), but a `position:fixed` bot inside a small iframe escapes it (the original clip bug). The
  answer is a new **"floating-in-frame"** mode: the bot keeps its icon↔panel + open/close, REPORTS its
  footprint (icon-sized when collapsed, panel-sized when open) and DELEGATES position, so the iframe
  shadows it — sized to the bot's current state, moved on drag — with none of `sv-frame`'s handle/close/
  border. It reuses the footprint/drag seam that already exists; it drops the chrome and the embedded
  flatten. This is the real design work, and the industry pattern (Intercom-style widgets size their
  iframe to the widget's current state) confirms the shape.
</decision>

## G5 — the agent loop auto-injects context — "you know where you are"

**His words, 2026-12-04:** *"one thing I did in the previous version that I'm not sure [we] do was I
was auto-injecting context — an agent loop. If I pull the agent up into a webpage, or it's on its own
navigating and manipulating pages, it's getting injected with the domain context. But also just in
general — you know where you are."*

*Commits to:* the agent on a page (summoned or autonomous) receiving **domain/page context injected
into its loop automatically**, and more broadly a standing **location awareness** — the agent always
knows where it is. This is the automation sibling of presence: presence tells a session what harness
it's in; this tells it what PAGE/DOMAIN it's on, unasked.

<decision label="Loop context — standing context in the loop; domain context is one type" id="d-autoctx" state="decided" chose="LOOP CONTEXT — loop-resident standing context, present every turn like presence, NOT a pushed message; DOMAIN CONTEXT (URL+domain+affordances, search-a-meaning-against-the-page) is one type of it; config lives in the worklist/skill" by="odion">
**Loop context** lives in the loop — present on every turn, the way presence and the system context
are, not a message pushed in and waited for. That loop-resident delivery is the point and is what
separates it from a hook: a hook fires a block at a moment; this is standing. The declaration (domain +
conditions + selectors) is shared with domain hooks; the delivery is not.

**Domain context is one type of loop context** — where you are on the web (URL, domain) and that
domain's affordances. It is reachable two ways, both already in the design: the **context module** holds
the domain's remembered affordances (the vector store, `d-infra`), and the **automation module** can
search a meaning against the page live (`htmlVectorSearch` / the ladder resolving intent against the
DOM). Either way it is a capability of the `Automation` module, which composes the content; the harness
only makes it loop-resident. Automation owns the content, the loop owns the standing presence.

The controlling config lives on the job or skill (`d-worklist-skill`), not globally — loop context is a
property of what you are running.

<question label="Ride the harness injection path, or a loop-level inject owned by the engine? And what's in the payload?" id="q-autoctx" options="harness injection path|engine loop-level inject|both" answer="LOOP CONTEXT — loop-resident, present every turn like presence, NOT a hook-fired message; DOMAIN CONTEXT is one type, composed by the Automation module (remembered affordances from the context module, or a live search-meaning-against-the-page); config lives in the worklist/skill" told="odion|systemview-test">
</question>
</decision>

<decision label="Domain hooks — a hook that fires on a web domain (+ conditions) and injects from selectors" id="d-domain-hooks" state="decided" chose="the configurable form of loop context — same declaration (domain+conditions+selectors) as the default, fixed form; the one new piece is a web-event source the hook fires on" by="odion">
A **domain hook** is the configurable form of loop context: it fires when the agent is on a given
domain, carries conditions beyond the domain (e.g. a skill must be running), and carries selectors that
search the page and surface the result as that domain's context. Loop context with a fixed payload is
the default domain hook; this adds declarable selectors and conditions on the same mechanism.

The two share a DECLARATION — domain + conditions + selectors — but not a DELIVERY: loop context is
loop-resident (present every turn), while a hook fires a discrete block at a moment. The context path
stays loop-native and does not become a hook-style message. Slice 9 is therefore built general (a
declarable domain hook), so the configurable form is a later setting rather than a rebuild.

The gesture it comes from: you are on a page, you select or search something, and you promote that into
a standing hook that surfaces it every time you are back on the domain — the same instinct as
replay-as-regression, done once and repeating itself.

The one genuinely new piece is a web-event source for the hook system to fire on; the `Automation`
engine resolves the selectors and the vector store holds the memory, both of which RFC-084 lands. So
this is a follow-on to RFC-084, not part of it, and it does not hold the design press.

<question label="Is a domain hook its own hook kind, or just d-autoctx generalized — a declarable selector payload plus a web-event source added to the hook system?" id="q-domain-hooks" options="its own hook kind|d-autoctx generalized|defer until engine lands" answer="the configurable form of loop context — same declaration, different delivery; build slice 9 general so the configurable form is a setting, not a rebuild" told="odion|systemview-test">
</question>
</decision>

<decision label="Identification as a skill-driven procedure over the ladder primitive" id="d-identify-skill" state="open" owner="odion">
**His idea, reviewing RFC-084, refined:** in the old implementation page identification was cast onto
SUB-AGENTS that ran the vision modules — driven through the Agent CI API, which is going away (Agent
CI may return from scratch for something else; this does not depend on it). He wants to model that
shape directly: *"pass the skill onto the sub-agent. The sub-agent has the tool to follow the
procedure for checking the domain and identifying the items on the page and submitting those
identifications"* — so the agent actually doing the work is not the one running the sweep.

**My opinion (he asked, not dictating):** yes — and it reconciles with "keep the mechanism in the
engine" once the COST is split (my earlier phrasing was unclear; this is what I meant). The CHEAP paths
— a memory hit, a structural match — stay direct engine code: fast, deterministic, no sub-agent. The
EXPENSIVE path — an unknown page that needs real identifying — is cast to a SUB-AGENT that runs the
identification skill: it has the `Automation` tool, follows the procedure (check the domain, identify
the items), and SUBMITS the identifications, which become that domain's context and its remembered
selectors. So the sub-agent is the modern form of the old vision fallback — paid once per domain, then
the next visit is a cheap remembered/structural hit with no sub-agent at all. The agent doing the work
never runs the sweep; it receives the domain context (loop-resident) and proceeds — which is also the
context-hygiene win. Two rules I would hold: the sub-agent fires on the MISS / first-visit path, not
every interaction (or the latency kills the co-driven feel); and it submits STRUCTURED identifications
(→ memory/domain context), never prose.

And it is invoked as a CALL, not a heavyweight agent dispatch: the caller makes a straightforward call
— an `Automation.identify({domain, …})` method is the natural shape — and the identification procedure
runs BEHIND it, returning the structured identifications. The caller never orchestrates an agent
lifecycle; it calls and gets results. That is what keeps it light enough for the miss path and keeps
the doing-agent's loop to a single call.

**identify is the resolution CORE, not a parallel path.** It is reached two ways, one mechanism:
IMPLICITLY under every selection — a `click`/`type` resolves its target through it, exactly as the
legacy ran `before(click, checkMemory → selectContainers → searchPage)` — and DIRECTLY, called to
learn/preload a page or to let the sub-agent submit identifications. One resolve path, two entry
points; the cheap-hit vs miss→sub-agent economy is identical whichever way in. So exposing `identify`
directly adds nothing under the hood — it surfaces the resolution every click already does.

**The lifecycle (provisional — read the caution).** The domain's known affordances are LOOP CONTEXT:
standing, present each turn, so the first resolution of "the listing that says X" is often against what
the agent already holds — no call, no search. On a miss from that standing context, the cheap identify
resolves optimistically: memory / the scoped container search brings back the best CANDIDATE (a
previously-learned element close enough). The agent acts on it. Right → done (a search bar is already
grabbed, no round-trip). WRONG → that is itself the signal that a full identify never ran — a candidate
was returned, not a confirmed match — and the DOM delta makes "wrong" self-evident ("nothing changed" =
wrong element), so it escalates to the real identify (the sub-agent / structural / vision miss path).
The result saves back into memory AND into loop context, so next turn it is standing-known. A full
identify runs only when the cheap candidate failed, and the delta detects the failure without the agent
having to judge it.

**CAREFUL — the loop-context interplay is not fully pinned (his flag).** Where exactly the line sits
between "the element is already in standing loop context, just read it" and "make an active resolve
call," and when a returned candidate becomes loop context versus a transient result, is NOT settled
here — he said he is not sure the lifecycle is described perfectly against loop context. Treat the above
as the SHAPE, not the final mechanism; pinning it is part of `q-identify-skill`.

<question label="Fire a sub-agent that runs the identification skill on the miss/first-visit path (its submitted identifications becoming domain context + memory), with cheap memory/structural hits staying direct in the engine?" id="q-identify-skill" options="sub-agent on the miss path + direct cheap hits|all in-engine|all sub-agent">
</question>
</decision>

<decision label="Dynamic pages — a natural-language query returns the item, made good now" id="d-dynamic" state="decided" chose="the keeper is the NL query (describe the listing → get the item back), rebuilt GOOD with modern models + the structural rung + our vector store; the legacy mechanics were a primitive first cut; static trusted, dynamic re-resolved by container+subSelector+anchors + self-heal, vision last" by="odion">
The BEAUTY, in his words, is the **natural-language query**: *"I want to select the listing — you
describe the listing and get back the item."* That is the interface worth keeping — you speak what you
want, the engine returns the element. His caveat is the other half: *"whatever I did before was not
good enough — now that we've advanced, add the ingredients that make it good."* So the legacy engine is
the primitive first cut of that query; the job is to make the query actually good, not to enshrine the
old mechanics. The mechanics below are kept only where they are the cheap resolution layer UNDER the
query — the thing that lets a natural-language ask land on a dynamic page without a full search every
time.

**The cheap layers under the query (grounded in autobot — the economy, kept):**
- **A selector is a TRIPLE, not one absolute path:** `container` + `subSelector` (the item's path
  *inside* its container) + `anchors` (`getInteractiveElements.js:81-82`, `getAnchors.js`). `class`
  and `style` are excluded as volatile; ids and `:nth-of-type` preferred over `:nth-child`. "The same
  component back" = resolve `anchor > subSelector`, where anchors are attribute-based container
  locators (including attribute pairs/triples) kept only if they still hit the target.
- **Self-heal via anchors:** at selection, `evaluateAnchoredSelector` re-resolves the stored selector
  through whichever anchors still match a distinct live element (`evaluateSelection.js:3-41`,
  `filterAnchors.js`); if several survive it disambiguates by vision. Then a **usage graduation**
  (`index.js:544-562`): usage>1 prunes dead anchors, usage>3 throws the healing scaffolding away and
  marks the selector `static`. The selector earns trust and sheds its crutches.
- **Explicit static/dynamic classification** (`positionRefresh`, a vision-prompt decision,
  `ElementIdentifier.js:32-36`) that GATES re-search: `checkMemory` filters memory lookups to
  `dynamic` only (`checkMemory.js:19`) — a **static** element (nav, fixed button, product panel) is
  trusted directly and never re-searched; only **dynamic** content (listings, feeds) is re-resolved.
  That is the core "don't learn the page every time."
- **Listings:** containers are segmented by viewport size so a long feed becomes per-item containers
  (`getContentContainers.js`), and only in-view containers are enumerated/searched (viewport filter).

**The ingredients that make the query GOOD now (what we have that the first cut didn't):**
1. **Structure before vision.** The legacy identify is vision-heavy (GPT-4o on screenshots). The ladder
   refinement (`d-ladder-rung`) puts the Playwright locator + a11y STRUCTURAL rung above vision, so a
   dynamic item resolves structurally/by-anchor first and vision is the true last resort.
2. **A semantic heal before full vision.** Today if every anchor fails, the hit is dropped and a full
   fresh search runs. Better: re-find the component by its remembered innerText/description *within its
   container* (cheap) before falling to vision — the self-heal he reached for.
3. **Corroborate the label with the delta.** The `MutationObserver` we add for feedback also observes
   which elements actually mutate — real evidence of dynamic vs static, beside the model's guess
   (`positionRefreshConfidence`, captured but unused today, can gate heal aggressiveness).
4. **Containers read from STRUCTURE, not eyeballed size.** The legacy found containers by DOM-size
   heuristics — adaptive text-length ratios and a viewport check (`getContentContainers.js`, the
   `0.27`/`0.05` magic numbers tuned by hand). The instinct is right (a container is visible, holds
   interactive elements, fits the viewport); the knobs are not. Make the PRIMARY the a11y/role
   structure the page already declares — `list`/`listitem`, `grid`/`row`, `region`, `navigation`,
   `main` — plus repeated-sibling detection (N children of the same role/shape is a listing), both
   read through Playwright's locator engine + ARIA snapshot (the structural rung of `d-ladder-rung`
   applied to CONTAINER discovery). The size/viewport heuristic demotes to a FALLBACK for pages with
   no usable structure; vision is the last resort. More principled, and it generalizes across sites
   instead of being tuned to the ones that were tested. And where that fallback runs, its thresholds
   are DYNAMICALLY CALIBRATED from the page's own measured signal — element density, the actual
   sibling-group sizes it sees — rather than fixed coefficients, and calibrated PER-CONTAINER, not one
   global number (a dense listing and a sparse nav want different thresholds). (The legacy
   `* pageLength` was already page-relative, which was the right instinct; the hand-picked constant is
   the only part to drop.) And it is VISIBLE: the action-visibility overlay (`d-action-viz`) draws the
   container bounding boxes, so you watch containers get grabbed or missed — the by-eye tuning he used
   when he built it, now a built-in calibration/debug surface rather than a one-off scaffold.

**The static container scopes the search — and this is the answer to "NL search against the page is
hard because the page is noisy."** A listings page changes, but the CONTAINER of the listings is
itself static — it is always "the search results grid." So classify the CONTAINER, not only the item:
remember the static container once (trusted, never re-searched) and resolve a specific listing only
WITHIN it. The resolution is three levels, and the **subSelector is the one that reaches the CONTENT**:
the static CONTAINER says which group of listings; the **subSelector** is the path to the actual
content inside it (the listing itself, the text/value you are after); the **anchors** keep that path
resilient as the items shuffle. Container scopes, subSelector reaches the content, anchors heal it. To
find "the listing that says X" you do not search the page — you scope to the static container, grab
just its items' content through those subSelectors, and run the meaning-search against that reduced,
relevant set. Reduce the
haystack STRUCTURALLY, then search SEMANTICALLY. The legacy did a cruder version (container discovery
+ a vector search over containers + viewport filtering); the refinement is making the static-container
scope first-class and searching only inside it.

This is where a graph earns its place (`d-graph`): static-container nodes, item-slot nodes, anchors as
the resilient edges — "which container holds the listings" is a traversal, and the semantic search runs
INSIDE the chosen node. Vectors answer "which item means X"; the graph answers "which container to look
in." Scope, then search.

**Natural-language SELECTION, concretely — this is the key term.** You name the item in words — "puree
dog food, $5.99," however you would describe it — and the point is to put the words in the CALL so they
MATCH, not to narrate intent (the sub-agents that follow skills pick up intent; selection matches text
against the page's content). The facilitation: on selection, the scoped container's live content is
TEMPORARILY embedded into the vector store and the description is searched against just that — never
blind, never page-wide. It returns a HANDFUL of ranked candidates, not one ("puree dog food, 599"
scoring best among five), and the best match is chosen — and the one chosen is the one acted on. The
graph (`d-graph`) isolates which candidates can be returned before the search runs. This temporary,
working embedding is distinct from permanent selector memory (saved selectors, `d-infra`): the legacy
did a cruder version by caching descriptions to a per-domain cache collection. That — scope, embed the
live content, search the description, rank, choose — IS what natural-language selection is.

**The call carries TWO descriptions — the CONTAINER and the ITEM — and that is load-bearing, not
optional.** The legacy always passed both (`containerName`/`containerFunctionality`/`containerText` and
`elementName`/`elementFunctionality`/`innerText`), and it is why selection was accurate and cheap:
the container description is what lets you resolve the container FIRST and scope to it (the static-
container economy above), and it DISAMBIGUATES — "Add to cart" and "$5.99" repeat on every listing, so
the item description alone is ambiguous; "the puree dog food listing → its add-to-cart" is unique. The
container picks WHICH of the repeated items; the search runs over just that container's content; any
vision shoots only that container's crop. So the identify/select call takes a TWO-LEVEL natural-language
description — container and item — and that is the input shape the whole scope-then-search design
depends on.

**Incremental learning, text-first.** The two-level description also lets the page be learned
INCREMENTALLY instead of all at once: learn the CONTAINERS broadly and cheaply (the page's map), and
identify an ITEM only when you need it, scoped to its known container. You never brute-force the whole
page, and a half-learned page is already useful — you know the containers, you resolve items on
demand. Resolution is TEXT-FIRST: a listing's options are already injected as text (DOM/a11y), which is
what natural-language selection searches against, so a screenshot is a BACKUP (icon-only buttons,
canvas, layout that matters) and a human-facing "show me my options" view — not the resolution path.
Vision stays the last rung.

**Describe by INTENT, both levels.** The container and the item are described by PURPOSE — what the
container is FOR ("the product listing," "the search results"), not a brittle literal — which is why
the legacy carried `containerFunctionality`/`elementFunctionality` beside the names. Intent survives a
redesign where markup does not, so an intent-based description is part of the resilience, right next to
the anchors.

Net economy: you ask in natural language ("the listing that says X"); a static target resolves for
free (trusted selector), a dynamic one resolves by scoping to its static container and a cheap
anchor/structural re-resolution within it, and the expensive vision identify happens once per element
(first learn) and rarely after (only when the structural heal fully breaks). The query is the
interface; the layers are what make it land without searching the whole page every time. All of it
behind `Automation.identify` (`d-identify-skill`).
</decision>

## The worklist facilitation spine (part of this plan), and one speculative aside

<decision label="The worklist is the facilitation spine — per-job/skill settings, a worklist tab, skill-execution aids" id="d-worklist-skill" state="open" owner="systemview-test">
**Part of THIS plan — his 2026-12-05 rant made that explicit:** the worklist work is *necessary to
make the new feature actually good*, not a side thread. Automation's injection config (`d-autoctx`) is
set here, and the worklist is how a skill's automated parts are facilitated. His words, 2026-12-04:
*"everything happens through the worklist. The moment you're going to do something, you do a skill —
and skills can come with certain things, like auto-injection in the loop and whatever else comes with
the skill. The automated parts of a skill are facilitated through the worklist."*

**What he added 2026-12-05 — four moves:**
1. **Per-job/skill settings — nudging first.** *"nudging, which I should be able to set per skill. And
   a lot of things are going to be set per skill, like the injections we just talked about — [on] an
   explicit web automation job or skill, or another. So there's a category of worklist settings."*
   The unit is the **job or the skill** — his call 2026-12-05, because both open a run, so both carry
   their own settings: nudge cadence and auto-injection set per job/skill, not globally, so a long
   automation run isn't nagged on the chat's default idle clock and injections attach to the job or
   skill that needs them.
2. **A worklist tab in the agent context window.** *"we're probably missing a worklist tab in the
   agent context window. Even though we have the settings under here, that's extra."* Grounding: the
   chat work BAND already has per-kind tabs (all/jobs/lanes/skills/assignment/corrections,
   `bandTabs.js`) and nudging already reads per-project settings from the hub — so the ask is a
   first-class worklist surface in the agent context window where these settings and the richer
   functionality below live.
3. **Grow the worklist to IMPROVE skill execution, so agents don't forget.** *"when you're running
   this skill, you're hitting these objectives — auto-reminders; or certain parts of the skill could
   only be revealed after hitting certain points in a checklist."* Auto-reminders fired as a run hits
   its objectives, and progressive revelation — later skill steps unlocked only once earlier
   checklist points are done.
4. **My additions (he invited them):** per-STEP injection (context delivered when you reach step N —
   the natural marriage of progressive-reveal + auto-inject, instead of loading a skill whole up
   front); completion GATES (a step can't go done until its proof/condition is met — ties to runs and
   claims); and deriving a run's nudge cadence from the skill's own expected duration rather than a
   flat idle clock.

<question label="Where do per-job/skill worklist settings live — the job's/skill's own definition, the config layer, or per-scope context?" id="q-ws-home" options="definition|config layer|per-scope context" answer="resolved at BUILD time, not here — spin up subagents to build the variations and Odion picks; that is the method for UI/placement choices (his call 2026-12-05)" told="odion|systemview-test">
</question>
**Progressive revelation is a parked whim, not a fork.** His note 2026-12-05: *"a random, on-the-whim
idea"* — no details owed, nobody answers it. Kept only so it isn't lost (the shape, if it ever earns
its way in: reveal step titles up front, gate per-step detail/injections on checklist progress). Not a
requirement; revisit only if the build makes the case for it.
</decision>

<decision label="Would a GRAPH help — for the domain memory or the site map?" id="d-graph" state="decided" chose="graph BESIDE the vector store — structure (pages→containers→elements) in a graph, semantic recall stays in vectors" by="odion">
**His words, 2026-12-04:** *"I wonder if — what is it called — a graph? I wonder if using a graph can
help here."* And 2026-12-05, accepting the direction: *"you said implement the graph this way and not
use it that way… there's nothing for me to answer"* — he did not disagree, so it stands.

The direction (systemview-test proposed, Odion accepted): a graph sits BESIDE the vector store, not
instead of it. Domain memory as nodes/edges — pages → containers → interactive elements → selectors —
so "what's reachable from here" and "how containers nest" are first-class and navigation is a
traversal; the vector store still answers *"which selector means this intent."* Exact shape is build
work, not a planning fork.

Its concrete job is the one `d-dynamic` names: **scope the search.** The graph holds "this static
container holds these item-slots," so resolving a dynamic listing is a traversal to the container node
and then a semantic search INSIDE it — graph for "which container to look in," vectors for "which item
means X." That is what turns a noisy page-wide search into a scoped one.

<question label="Is a graph the right shape for the domain memory / site structure, alongside the vector store?" id="q-graph" options="graph + vectors|vectors only|defer" answer="graph + vectors — structure in a graph beside semantic recall in the vector store (systemview-test proposed, Odion did not disagree)" told="odion|systemview-test">
</question>
</decision>

## Shape and ownership (settled 2026-12-05)

<decision label="This plan becomes an RFC, not an arc — and systemview-test owns it across both repos" id="d-shape" state="decided" chose="one RFC, owned by systemview-test across systemview + autobot" over="an arc of objectives" by="odion">
**His call, 2026-12-05:** *"I see it as an RFC… it ain't no big arc."* An arc is launch-sized — many
objectives across the whole system (his own launch is the real arc); this is one design argued out,
which is an RFC. **And it is owned across BOTH repos by systemview-test**, not split-and-coordinated:
*"you work across the system… I deal with you mostly, and autobot a little bit here and there for
things that's completely autobot only."* SystemView-the-app stays sparse; the SystemView agent is the
development team of the whole system and holds all the context. So this RFC spans autobot's engine
(the driver service, the per-job/skill run machinery, nudging) and systemview's surfaces (the split
screen, the worklist tab), and one owner carries it end to end.
</decision>

---

# The chat's SURFACES — one agent, many places (opened 2026-12-04)

**The framing he gave:** the agent is not one chat in one place. It has **surfaces**, and the
component library is what makes that true. *"If I go navigating and I have the agent floating with me
and I can speak to them, at the same time I can open up and see the terminal, see my files, my
projects — bring the chat in and out."* Two surfaces for one agent: the **floating bot** that travels
with you on a page (`d-floating-bot`), and a **full panel** — chat + terminal + files + projects — you
bring in and out of a side panel.

## G6 — multiple apps, each with their own chat; switch which agent you're talking to

**His words, 2026-12-04:** *"one of the reasons for the component library is [that] multiple of the
apps will have their own chat, and you can switch what chat — which agent — so you'll be able to reach
[us from different places]. I never liked the chat that's inside Autobot — that's the other place I
could reach you and the agents."*

*Commits to:* the agent-chat is a component any app hosts (its own chat, its own agent), and a way to
**switch** which chat/agent is in front of you — so the agent is reachable from many surfaces, not
only autobot's one built-in side panel. This is the component library's reason-for-being he's been
naming all along: not "components in windows," but "the agent, everywhere, switchable."

<decision label="How does chat/agent switching work across apps?" id="d-chat-switching" state="decided" chose="deferred — out of automation scope; its own thread (d-chat-surfaces-parked)" by="odion">
Each app hosting its own `sv-agent-chat` is the easy half (the component already takes `agent=` and
mounts for one agent, or `agent="*"` for the strip). The open question is the **switch**: is it the
existing `agent="*"` multi-agent strip promoted to a first-class switcher, a picker in the full panel,
or something that follows you across apps so "which agent am I talking to" is one choice the whole
system shares? Ties to the lease (RFC-083 §3): switching agents is also switching who holds voice.

:::question[Switcher mechanism: promote the agent="*" strip, a full-panel picker, or a system-wide "current agent"?]{id=q-chat-switching options="agent=* strip|full-panel picker|system-wide current agent" answer="deferred — not now; revisit when the chat-surfaces thread resumes" told=odion|systemview-test}
:::
</decision>

## G7 — replace autobot's side-panel chat with the componentized FULL panel

**His words, 2026-12-04:** *"for now we can replace [autobot's side-panel chat] with the full panel —
just like when it's floating, the full panel of the embedded codebase side. The full panel wasn't
componentized, so that's actually a bigger ask when I realized. That's what I'd want to see in the
side panel."*

*Commits to:* componentizing the **full agent panel** — not the floating bot, the workspace: chat +
terminal + files + projects — and putting it in the side panel in place of autobot's built-in chat.
He flags it himself as the bigger lift, and he's right: the floating bot is componentized; the full
IDE-side panel is not. This is the sibling of `d-floating-bot` — same agent, the *other* surface.

<decision label="Componentize the full agent panel (chat + terminal + files + projects) and seat it in the side panel" id="d-fullpanel" state="decided" chose="deferred — out of automation scope; its own thread (d-chat-surfaces-parked)" by="odion">
The floating bot and the `embedded` fill are done; the FULL panel (terminal, files, projects around
the chat) is a separate, larger componentization — likely its own RFC, likely component-migration
work (an existing SystemView organism → a library component that runs in any host, proven in the
gallery). "Replace autobot's side-panel chat" is then just seating that component where the built-in
chat is today. Scope, ownership (systemview builds the component; autobot seats it) and whether it is
one component or a composition are the open questions.

<question label="One full-panel component, or a composition (chat + terminal + files as separate components arranged in the panel)?" id="q-fullpanel" options="one full-panel component|a composition of components|decide in its own RFC" answer="deferred — not now; revisit when the chat-surfaces thread resumes" told="odion|systemview-test">
</question>
</decision>
