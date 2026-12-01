# RFC-080 — every surface is a component that runs anywhere, and an agent can place one on the spot

::rfc{id=RFC-080}

**Status:** design, for Odion's review — 2026-12-01.

::claims

## Terms

- **custom element** — a browser-native tag (`customElements.define("sv-x", …)`) usable as `<sv-x prop="…">` in any HTML, with no framework required of the host
- **shadow DOM** — a style boundary the platform enforces: the host page's CSS cannot reach in, the component's cannot leak out
- **transport** — the object a component sits on to reach its data (`AgentChat` takes `{transport, history}` and renders; it does not know where the session lives)
- **lib mode** — a vite/esbuild build that emits a consumable library bundle rather than an app
- **Preact-alias** — building React source against Preact's ~4KB-compatible runtime, same API, for payloads that ride into foreign pages
- **mount target** — where a placed component lands: a chat block, a panel floating over an element, an injected container in a browsed page, a pinned OS panel

## The objective

Any part of the system's interface can appear wherever it is needed — a second window, another app, a page being browsed — without being rebuilt for that place; and an agent can put interface in front of the user on the spot, not only the fixed set of things the chat already knows how to render. One definition of each surface, not a copy per app.

## The problem, as what it costs now

- **Two interfaces already drift.** SystemView's `src/` (CRA) and autobot's `electron/ui` (vite) are two React apps, and anything both need is written twice. The chat exists in both; the side panel's chat and SystemView's chat are separate code that must be kept in agreement by hand.
- **Most surfaces only work in the window that raised them.** The qualifying property exists in exactly one organism today: `AgentChat` is fed by a transport — `openAgent()` returns `{transport, history}`, the component subscribes and renders, and it does not reach into the hub. That is why the same chat works docked, in the workbench, and in the strip. Every other organism reaches into the host's globals directly and therefore cannot leave its window.
- **An agent can only show the user what the chat's vocabulary already contains.** The 43 blocks are a fixed set. A thing an agent wants to put on screen that is not one of them — a small custom readout, a live control built for one moment, a panel hovering over the element being discussed — has nowhere to go. The chat is the only placement surface, and its contents are closed.
- **When an app breaks, the only agent reachable is the one trapped inside it.** The chat is built into each app, so when the app that raised it wedges, there is no agent to reach from a window that still works — and new apps arrive constantly, each a fresh way to break. A chat that is a stand-alone component does not die with its app: it can be raised from another window, or an OS panel, exactly when the app it normally lives in cannot answer.

## The design

### Two faces of one library

A **catalogue** — the surfaces that exist, each a self-standing component — and a **placement layer** — the hand that puts a component somewhere live. The catalogue is what can be rendered; the placement layer is an agent (or the system) rendering it, on the fly, wherever. They share one build and one boundary.

### The boundary is the only fixed part

Every component is a **custom element with a shadow root**. `customElements.define("sv-agent-chat", …)`; used as `<sv-agent-chat session="…">`; props arrive as attributes (and properties for non-string data). Shadow DOM carries the styles, so the component drops into a page that ships no framework and nothing bleeds either way. This is the contract, and it is the same contract RFC-004 §3 already set for travelling components — framework-free at the tag, a framework allowed inside if fully bundled.

### Inside each component is its own choice

The existing organisms — the chat, documents, the markdown vocabulary — are React, thousands of lines of it, so they stay React: the library hosts them, it does not rewrite them. A new component, or one an agent compiles in the moment, may be plain DOM, or `lit`, or any library it bundles. React is the reuse path, not a requirement the boundary imposes — the custom element does not know or care what renders inside it.

### "Runs anywhere" is a self-contained bundle, and two placements are kept apart

What makes a component run in a page that has no React is that its compiled bundle **carries its own runtime**. That gives two cases that must not be confused:

- **Inside autobot and SystemView** — both are already React, so the runtime is present; these bundles share it and stay lean.
- **Injected into a foreign page** — the bundle self-contains, Preact-aliased (~4KB) so the payload is cheap enough to ride the wire.

And a third reach that no web standard covers — **over other applications** — is an OS-level frameless, always-on-top Electron panel: the smallest possible consumer of the same library, not a separate mechanism.

### The compile pipeline is what makes on-the-fly real

vite/esbuild **lib mode**, and esbuild compiles in milliseconds, in-process — the same shape `build:systemlynx` already runs, aimed at components. An agent writes a component against the library, esbuild bundles it, and it mounts as a custom element. The library existing *first* is what keeps agent-built UI composable instead of feral: it builds against a vocabulary, not from nothing.

### The placement layer — one primitive, several targets

A single mount primitive — give it a component (catalogued or freshly compiled), its props, and a **target** — places it live:

- **the chat** — as a block in the conversation (the existing interactive-markdown surface is the first target, and the one that works today)
- **a floating panel** — anchored to and hovering over an element being discussed
- **a pinned panel** — parked in a window, or the OS panel over another app
- **an injected container** — dropped into a page being browsed

The component is always the same custom element; only where it lands differs.

**Two front-ends reach this primitive, and they are the same act at different grains.** A markdown `::directive` is the *declarative* mount — authored into a document and laid out by the renderer; the chat's existing blocks already work exactly this way, which is why markdown is the library's authored face and the renderer is itself one of its components. The mount verb is the *imperative* mount — an agent placing one on the fly, where no directive was written. Same components, same targets; one is written, one is called.

**A placement persists — it is a saved layout, not a one-shot.** Re-point a slot — the side chat becomes a different chat — and it stays that way until it is changed again: the target's binding is stored, so the arrangement the user set is the one that comes back. A mount that forgot on reload would make "change it, and it's like that until I say otherwise" impossible, which is the whole point of a slot having a binding rather than a default.

### Agent facilitation — the hand

An MCP verb the agent calls to **build and place**: name a catalogued component (or hand over source to compile), its props, and a target, and the system mounts it. This is "show, build, place UI on the fly" made operational — the agent's reach into the live interface, bounded by the library's vocabulary and the compile step, not freehand DOM poked into the user's window.

### The gallery

Every component visible, in every state, with knobs — what makes a library real rather than a folder. Either Storybook (standard, free prop-knobs) or a gallery built from our own story surface as interactive-markdown documents (agent-readable for free, matches how everything else here works). This is the UI "where you can literally test it and see the components."

### Structure, and the seam with connect

A `components/` workspace package, consumed by SystemView's window, autobot's `electron/ui` (which ends the two-apps drift), the injection bundle, and the panel. Consumers migrate **organism by organism** — nothing big-bangs. The one dependency on the connect arc is a constraint, not a design: whatever channel connect settles on must be able to carry a transport the components sit on. Nothing else crosses between them — components are installed everywhere, and what travels a wire is the session address, the document, the event stream, never UI code.

## Slices, in landing order

1. **The `:::instructions` block** — a formatted, step-numbered instruction layout (runnable `:::cmd`s, file chips and callouts living inside steps that keep counting). **This is a markdown block — a layout — NOT a library component.** The two are different kinds: a block is a directive the markdown renderer lays out (it registers the RFC-079 way and needs no new infrastructure); a component is a custom element in `components/`. What gets built here is the *design* of the layout, nothing in the library. It ships first because it depends on nothing below it and is the smallest dogfood of "drop UI in the chat" and the build-it-live loop — and because a directive is the declarative half of placement, it exercises that idea at the smallest scale. The library proper starts at slice 2.
2. **The `components/` package** — scaffolding and lib-mode build, with `AgentChat` wrapped as `<sv-agent-chat>` (it already passes the qualifying test, so it is the cheapest first component). Nothing consumes it yet.
3. **autobot's side panel consumes `<sv-agent-chat>`** — its own chat code is deleted for the library's. This is the first proof that one definition serves two apps, and it ends the drift that motivates the RFC.
4. **The placement layer** — the mount primitive and the chat + floating/hover targets, built against the compile pipeline. Ordered after a real component exists to place.
5. **The agent MCP verb** — build-and-place on the fly. Last of the mechanism, because it teaches agents to call a door, and a door taught before it exists is worse than one that lands late.
6. **The gallery** — once there is more than one component to show.
7. **Migrate the rest** — organism by organism, each when its window needs it elsewhere, never as a flag day.

## What this does NOT add

- No rewrite of any surface off React. The library is extraction and wrapping, not reauthoring.
- No UI code crossing a connection. Contracts and addresses travel; components are installed.
- No decision about connect's channel — only the constraint that it can carry a transport.
- No change to how documents register or render. The markdown vocabulary changes house eventually; it does not change behaviour.
- No freehand DOM manipulation by agents. Placement is bounded by the library and the compile step — an agent mounts a component, it does not poke at the host page.

:::approval{ask="Approve RFC-080 — every surface a component that runs anywhere, with an agent's hand to place one?" verdict=approved}
Approving commits to the design above — enough to reduce it to claims and build from it, starting with the `:::instructions` block.

The piece most worth rejecting is the **second face — the placement layer and the agent's build-and-place verb (§ placement / agent facilitation)**. It is the newest and least-proven part, and the whole of it rests on one bet: that an agent should be able to mount arbitrary compiled components into the live interface. If the right model is instead that agents only ever emit *documents and blocks* — the interactive-markdown contract that already exists — and never mount freestanding components, then the catalogue and the compile pipeline survive unchanged but the placement layer collapses into "render a document at a target," and slices 4–5 change shape completely.
:::

## Claims

:::approval{ask="Is this the complete list of claims for RFC-080?"}
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open when the design moves. A behaviour missing from it is one we agreed not to check, so read for what is NOT here.
:::
