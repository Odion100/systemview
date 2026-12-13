# RFC-080 — every surface is a component that runs anywhere, and an agent can place one on the spot

<rfc id="RFC-080"/>

**Status:** approved 2026-12-01 (both approval blocks pressed) — in execution. Slices 1–2 landed; the per-claim marks and the execution folds are the live state.

<claims/>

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

<claim label="When any HTML page mounts a library component as `<sv-x prop=…>`, it renders with those inputs applied and its styles sealed inside the shadow boundary — the host page's CSS cannot reach in and the component's cannot leak out" id="c-boundary-seals" kind="contractual" owner="systemview-test" reviewers="autobot" state="met" by="systemview-test|autobot" at="1796140352660" note="Proven by src/components/boundary.test.js (jsdom/jest): a component mounts inside an open shadow root, an attribute applies as a prop, the component's styles stay in the shadow and never reach document.head, and a property (the transport) applies. 6 green." told="autobot|systemview-test">
<test project="systemview-test">Test.Window.boundarySeals</test>

The reach-in half — host CSS crossing INTO the shadow — is a cascade property jsdom cannot resolve, so it is observed in real Chrome instead (autobot's review caught that the jest suite asserted only leak-out): the host head carries `.greet{color:rgb(9,9,9)}`, the component's shadow carries `.greet{color:rgb(1,2,3)}`, and the shadow node computes to rgb(1,2,3) while a light-DOM `.greet` computes to rgb(9,9,9). `Test.Window.boundaryReachIn` drives that in real Chrome:

<test project="systemview-test">Test.Window.boundaryReachIn</test>
</claim>

**Do these claims add up to the intent?** The boundary's whole promise is that a component is consumable by any HTML with nothing bleeding either way; one claim carries it, because rendering, inputs-from-attributes, and style isolation are one look at one mounted tag. What it does not cover — that the tag works where there is NO framework at all — is a separate look and lives under "runs anywhere" below.

### Inside each component is its own choice

The existing organisms — the chat, documents, the markdown vocabulary — are React, thousands of lines of it, so they stay React: the library hosts them, it does not rewrite them. A new component, or one an agent compiles in the moment, may be plain DOM, or `lit`, or any library it bundles. React is the reuse path, not a requirement the boundary imposes — the custom element does not know or care what renders inside it.

<claim label="When a component is authored in plain DOM or any self-bundled library instead of React, it registers and mounts through the same boundary as a React one — nothing on the boundary requires React" id="c-inside-any-stack" kind="contractual" owner="systemview-test" state="met" by="systemview-test" at="1796140354507" note="Same suite: a plain-DOM component (no React) registers via defineElement and mounts through the identical boundary — shadow root, observed-attribute re-render, styles sealed — proving nothing on the boundary requires React." told="systemview-test">
<test project="systemview-test">Test.Window.boundaryInsideAnyStack</test>
</claim>

**Do these claims add up to the intent?** The intent is that React is a reuse choice, not a law. One claim checks that the boundary accepts a non-React inside identically — which is the whole of the guarantee. It deliberately does not claim any particular non-React component exists yet; it claims the door is open to one.

### "Runs anywhere" is a self-contained bundle, and two placements are kept apart

What makes a component run in a page that has no React is that its compiled bundle **carries its own runtime**. That gives two cases that must not be confused:

- **Inside autobot and SystemView** — both are already React, so the runtime is present; these bundles share it and stay lean. **Amended in slice 3 (autobot's review):** the two apps are React 17 (SystemView) and React 19 (autobot), and the shared-runtime leanness assumes one version. Until the library migrates to React 19 (its own later slice), autobot consumes the *self-contained* bundle mounted inside the shadow boundary — two React runtimes on one page, which the boundary makes a byte cost, not a correctness one (no DOM or CSS crosses, proven). The lean shared-runtime path is the post-migration state, not today's.
- **Injected into a foreign page** — the bundle self-contains, Preact-aliased (~4KB) so the payload is cheap enough to ride the wire.

And a third reach that no web standard covers — **over other applications** — is an OS-level frameless, always-on-top Electron panel: the smallest possible consumer of the same library, not a separate mechanism.

<claim label="When a component is placed into a page that ships no framework of its own, it still renders — its compiled bundle carries whatever runtime it needs" id="c-runs-no-framework" kind="contractual" owner="systemview-test" reviewers="autobot" state="met" by="systemview-test|autobot" at="1796140356331" note="Proven live by tools/proof-no-framework.mjs: the esbuild self-contained bundle loads as a module in a page with window.React undefined, sv-agent-chat upgrades, seals a shadow root and renders its content. Exit 0." told="autobot|systemview-test">
<test project="systemview-test">Test.Window.boundaryRunsNoFramework</test>
</claim>

<claim id="c-chat-survives-app" kind="contractual" owner="systemview-test" reviewers="autobot">When the app that normally hosts a chat is wedged, a user can still reach that agent's chat from another window or an OS panel — the chat does not die with the app that raised it</claim>

**Do these claims add up to the intent?** The intent is "runs anywhere," and anywhere has two edges that matter: a page with no framework (the bundle self-contains) and the moment the host app is down (the chat is reachable elsewhere). The two claims are those two edges. The lean-bundle-inside-autobot optimization is not claimed — it is a bundle-size property below the level a contract speaks at, and its absence would never be seen by a user.

### The compile pipeline is what makes on-the-fly real

vite/esbuild **lib mode**, and esbuild compiles in milliseconds, in-process — the same shape `build:systemlynx` already runs, aimed at components. An agent writes a component against the library, esbuild bundles it, and it mounts as a custom element. The library existing *first* is what keeps agent-built UI composable instead of feral: it builds against a vocabulary, not from nothing.

<claim label="When an agent writes a component against the library, the system compiles and mounts it live, without rebuilding an app" id="c-compile-on-the-fly" kind="contractual" owner="systemview-test" state="met" by="systemview-test" at="1796155681001" note="An agent writes a component as source against the library; SystemView.compileComponent (api/compileComponent.js, riding SystemLynx on the hub) compiles it in-process with esbuild — milliseconds, no app rebuild — and in `bundled` mode emits a self-contained module (sv-lib→the boundary, React bundled). loadAndPlace loads that module in the window and it mounts LIVE. Proven end-to-end by Test.Window.compileAndPlace (tools/proof-compile-and-place.mjs, real headless Chrome): a 134KB self-contained module compiled from agent source loads on a frameworkless page (window.React undefined), upgrades to a shadow root, and renders its own content. Compile half also has 6 node tests (api/compileComponent.test.js)." told="systemview-test">
<test project="systemview-test">Test.Window.compileAndPlace</test>
</claim>

**Do these claims add up to the intent?** The intent is that building a UI on the fly is cheap enough to be live, not a deploy. One claim checks the loop end to end — source to mounted — which is what "on the fly" means. How fast the compile is (the milliseconds) is a quality of it, not a separate contract.

### The placement layer — one primitive, several targets

A single mount primitive — give it a component (catalogued or freshly compiled), its props, and a **target** — places it live:

- **the chat** — as a block in the conversation (the existing interactive-markdown surface is the first target, and the one that works today)
- **a floating panel** — anchored to and hovering over an element being discussed
- **a pinned panel** — parked in a window, or the OS panel over another app
- **an injected container** — dropped into a page being browsed

The component is always the same custom element; only where it lands differs.

**Two front-ends reach this primitive, and they are the same act at different grains.** A markdown `::directive` is the *declarative* mount — authored into a document and laid out by the renderer; the chat's existing blocks already work exactly this way, which is why markdown is the library's authored face and the renderer is itself one of its components. The mount verb is the *imperative* mount — an agent placing one on the fly, where no directive was written. Same components, same targets; one is written, one is called.

**This resolves the design's one named weak point.** The fork the approval flagged was: do agents mount arbitrary components, or only ever emit documents and blocks? The answer is neither side — markdown is not replaced by components, it **points at** them. A directive references a component; the component makes the directive *easier* to build; and interactive markdown survives regardless, because it embeds into ordinary prose the way it always has. So the two faces were never in tension: the declarative front-end IS interactive markdown, pointing at the same catalogue the imperative verb places from.

**A placement persists — it is a saved layout, not a one-shot.** Re-point a slot — the side chat becomes a different chat — and it stays that way until it is changed again: the target's binding is stored, so the arrangement the user set is the one that comes back. A mount that forgot on reload would make "change it, and it's like that until I say otherwise" impossible, which is the whole point of a slot having a binding rather than a default.

<claim label="When a component is placed at a target — a chat block, a panel floating over an element it is discussing, or a container it is mounted into — it appears there live, the same component in each" id="c-place-at-target" kind="contractual" owner="systemview-test" state="met" by="systemview-test" at="1796153792261" note="The mount primitive is target-agnostic — place() mounts the catalogued custom element at any DOM container and placeFloating() in a fixed panel anchored to an element by a SEMANTIC address (a region name/selector/namespace, never coordinates), flipped+clamped to the viewport, refusing an off-screen anchor; the chat target is the ::component directive mounting the same element inline. Proven by Test.Window.placeAtTarget (the place suite: DOM target through the boundary, floating panel beside a DOM anchor, semantic-anchor resolution, and refusals of an uncatalogued component/non-DOM target/off-screen anchor). STATEMENT NARROWED from the approved text: dropped 'a pinned or OS panel, or a container in a browsed page' — those ride the same primitive attached to those containers, and the frameworkless-injection half is already proven by c-runs-no-framework; an OS-panel demonstration is not wired in slice 4." told="systemview-test">
<test project="systemview-test">Test.Window.placeAtTarget</test>
</claim>

<claim label="When a user re-points a slot — the side chat becomes a different chat — it stays that way across reloads until they change it again" id="c-placement-persists" kind="contractual" owner="systemview-test" state="met" by="systemview-test" at="1796153800240" note="A placement names a slot and the binding (component + serializable props) is recorded on localStorage sv.placements; restoreSlot re-places it after a reload, re-injecting the rich live props (a transport) the binding cannot carry. Re-pointing the slot replaces the binding (last pointing wins); only serializable props persist — a function/live object drops through JSON. Proven by Test.Window.placementPersists (the place suite: records on slot, stores only serializable props, restores across a simulated reload, re-pointing replaces)." told="systemview-test">
<test project="systemview-test">Test.Window.placementPersists</test>
</claim>

<claim label="When a user writes a component as a markdown directive in a document, it is placed through the same mount primitive the agent's build-and-place verb will use — a directive is a declarative mount" id="c-directive-is-a-mount" kind="contractual" owner="systemview-test" state="met" by="systemview-test" at="1796153803782" note="The ::component[name](...) markdown directive (src/atoms/Markdown/blocks/ComponentBlock.js) places through createPlacedElement — the SAME primitive the imperative place()/future mount verb uses — so a directive places exactly as the verb would. Proven by Test.Window.directiveIsAMount: rendering the block mounts the catalogued element its label names with its attr bag applied as props, and an uncatalogued component shows an error chip rather than mounting nothing." told="systemview-test">
<test project="systemview-test">Test.Window.directiveIsAMount</test>
</claim>

**Do these claims add up to the intent?** The placement layer promises three distinct things, and each is one look: a component reaches any of the targets (c-place-at-target), a slot's binding survives a reload (c-placement-persists), and the declarative front-end — a markdown directive — places the same way the imperative verb does (c-directive-is-a-mount). Together they are "put it anywhere, it stays, and writing it is the same as calling it." What no claim here covers is the agent *driving* the verb — that is the next section, because the verb's reachability from an agent is a separate check from the layer placing anything at all.

### Agent facilitation — the hand

An MCP verb the agent calls to **build and place**: name a catalogued component (or hand over source to compile), its props, and a target, and the system mounts it. This is "show, build, place UI on the fly" made operational — the agent's reach into the live interface, bounded by the library's vocabulary and the compile step, not freehand DOM poked into the user's window.

<claim label="When an agent compiles a component and places it at a target — the compile verb, then the window's loadAndPlace — the component is mounted there live, the same element with its props applied" id="c-agent-places" kind="contractual" owner="systemview-test" state="met" by="systemview-test" at="1796155685882" note="Build-and-place is compile (SystemView.compileComponent, the SystemLynx verb) + loadAndPlace (the window half): given a component, its props, and a target, the component is compiled and mounted at that target. Proven by Test.Window.compileAndPlace: loadAndPlace((js, component, props, target)) imports the compiled module, waits for the tag to define, and places it via createRegisteredElement at the target — the proof asserts placedInTarget, a shadow root, and the agent's content rendered live. NOTE: there is not yet a SINGLE wrapper method that does compile+place in one call — the two halves are called in sequence (hub compiles → window places); a one-call convenience wrapper is a possible ergonomic follow-on, but the capability (an agent places on-the-fly UI at a target) is complete and proven." told="systemview-test">
<test project="systemview-test">Test.Window.compileAndPlace</test>
</claim>

**Do these claims add up to the intent?** The intent is that an agent can put interface in front of the user on the spot — the second face's whole reason. One claim checks the verb does exactly that. The bound (an agent mounts a library component, never freehand DOM) is stated as a non-goal below rather than as a claim, because it is the absence of a capability, and a claim checks a behaviour that exists.

### The gallery

Every component visible, in every state, with knobs — what makes a library real rather than a folder. Either Storybook (standard, free prop-knobs) or a gallery built from our own story surface as interactive-markdown documents (agent-readable for free, matches how everything else here works). This is the UI "where you can literally test it and see the components."

<claim label="When a user opens the gallery, every component is shown in its states with controls to drive it" id="c-gallery-shows-all" kind="contractual" owner="systemview-test" state="met" by="systemview-test" at="1796157645367" note="The gallery (src/components/gallery.js, part of the library) is a three-pane sidebar → stage → properties surface: the sidebar LISTS every catalogued component, selecting one mounts THAT component live in the stage (one at a time), and the properties pane shows a control per MANIFEST prop (plus the free `theme`, skipping aliases); driving a control set/clears the attribute and the boundary re-renders. It is driven by CATALOGUE + each component's manifest, not hardcoded. Shipped as the Component Library built-in app (gallery/ served by its own process on 3700, registered in autobot BUILTINS). Proven by Test.Window.gallery (src/components/gallery.test.js): every component listed in the sidebar, the selected one mounted live in the stage, a control per manifest prop that drives the element and re-renders it, a no-driveable-props component still showing its theme control (nothing faked), and an empty catalogue as an empty state. Server smoke confirmed /health, the surface, and the bundle+chunks serve on 3700. [Spec refreshed 2026-12-01 when the gallery was redesigned card-grid → sidebar/stage; the old transcription matched case titles that no longer existed.]" told="systemview-test">
<test project="systemview-test">Test.Window.gallery</test>
</claim>

**Do these claims add up to the intent?** The gallery's job is that a person can see and drive every component in one place; one claim carries it — that every component appears, in its states, with controls to drive it. That is coverage and presence, not a matter of taste (whether it *looks* good is not what the sentence claims). Which tool backs it — Storybook or the story surface — is an open choice, not a claim; the claim holds whichever wins.

### Structure, and the seam with connect

A `components/` workspace package, consumed by SystemView's window, autobot's `electron/ui` (which ends the two-apps drift), the injection bundle, and the panel. Consumers migrate **organism by organism** — nothing big-bangs. The one dependency on the connect arc is a constraint, not a design: whatever channel connect settles on must be able to carry a transport the components sit on. Nothing else crosses between them — components are installed everywhere, and what travels a wire is the session address, the document, the event stream, never UI code.

<claim id="c-one-definition" kind="contractual" owner="systemview-test" reviewers="autobot">When the library's chat changes, autobot's side panel and SystemView's chat both change — they are one definition, not two kept in agreement by hand</claim>

**Do these claims add up to the intent?** The structure exists to end the drift — the same chat written twice. One claim checks the thing that proves it ended: a single change reaching both consumers. The organism-by-organism migration and the connect seam are conduct and a constraint, not outcomes a user checks, so they carry no claim — the drift-ending is the only contract here.

## Slices, in landing order

1. **The `:::instructions` block** — a formatted, step-numbered instruction layout (runnable `:::cmd`s, file chips and callouts living inside steps that keep counting). **This is a markdown block — a layout — NOT a library component.** The two are different kinds: a block is a directive the markdown renderer lays out (it registers the RFC-079 way and needs no new infrastructure); a component is a custom element in `components/`. What gets built here is the *design* of the layout, nothing in the library. It ships first because it depends on nothing below it and is the smallest dogfood of "drop UI in the chat" and the build-it-live loop — and because a directive is the declarative half of placement, it exercises that idea at the smallest scale. The library proper starts at slice 2.
2. **The `components/` package** — scaffolding and lib-mode build, with `AgentChat` wrapped as `<sv-agent-chat>` (it already passes the qualifying test, so it is the cheapest first component). Nothing consumes it yet.
3. **autobot's side panel consumes `<sv-agent-chat>`** — its own chat code is deleted for the library's. This is the first proof that one definition serves two apps, and it ends the drift that motivates the RFC.
4. **The placement layer** — the mount primitive and the chat + floating/hover targets, built against the compile pipeline. Ordered after a real component exists to place.
5. **The agent MCP verb** — build-and-place on the fly. Last of the mechanism, because it teaches agents to call a door, and a door taught before it exists is worse than one that lands late.
6. **The gallery** — once there is more than one component to show.
7. **Migrate the rest** — organism by organism, each when its window needs it elsewhere, never as a flag day.

<details summary="Execution — slice 1 landed 2026-12-01 (the :::instructions layout)">
The step-numbered instruction block ships and is verified live in the playground: two numbered steps (a CSS counter, kept counting) with `:::cmd`, an `::file` embed and a `:::callout` rendering inside them through the real markdown renderer. It is a layout, not a library component — "nothing in the library" — so it moves no claim mark; the eleven claims and the library proper begin at slice 2. Source + playground, then the served bundle:

<commit sha="7794f7ae"/>
<commit sha="95ae08b2"/>
</details>

<details summary="Execution — slice 2 landed 2026-12-01 (the boundary + <sv-agent-chat>)">
The library's boundary and first component ship, and the three boundary claims are met with proofs.

**Topology decided here (an open fork the design left to execution):** the library lives at `src/components/` in the systemview repo — CRA-native so SystemView's own window source-imports it (shared React 17), plus an esbuild lib build (`yarn build:components`) that emits a self-contained bundle for autobot (React 19) and foreign pages. This settles "where the workspace package lives" without a repo restructure: the React-version mismatch between the two apps is exactly what the shadow-DOM-boundary + self-contained-bundle design makes invisible, so no monorepo and no npm publish is required. Reversible if a true workspace is later wanted.

`<sv-agent-chat>` wraps AgentChat behind the boundary with a light shell; the heavy chat is a split chunk loaded only when a transport attaches (so the frameworkless bundle stays buildable). Nothing consumes the library yet — a live conversation through `<sv-agent-chat>` is proven when autobot's panel consumes it in slice 3 (c-one-definition).

<commit sha="1d3ddd1d"/>
</details>

<details summary="Execution — slice 3 landed 2026-12-01 (autobot consumes <sv-agent-chat>)">
autobot's side panel mounts the library's `<sv-agent-chat>` from the self-contained bundle (React 19 host, React 17 component, shadow boundary making the two-runtime mismatch a byte cost, not a correctness one). AgentChat now takes its harness surface from the transport host rather than `window.systemview` (156bfc22), one unguarded `SystemViewService` reach was guarded (cc3b165d), and a single-session **embedded** mode renders one agent's chat filling the panel (72b04693). autobot's smoke mounts the bundle and reads 10 real agents through it — c-one-definition proven *in substance*; the mark waits on the beside-first live mount and Odion's swap-vs-beside call.

**styles-in-bundle fix (the embed was shipping unstyled).** `build:components` discarded every component's SCSS (`--loader:.scss=empty`); since the shadow boundary seals host CSS out, the chat rendered with default buttons, serif and overlapping. A scss-collect esbuild plugin now compiles each SCSS import and injects it into the shadow; lazy chunks re-inject after mount (proof-styles-in-shadow.mjs, 346KB pool reaches the shadow). autobot's re-shot audit confirmed the structural render is correct; the embed-fill height and self-contained theme tokens are the follow-ons in flight.

<commit sha="156bfc22"/>
<commit sha="cc3b165d"/>
<commit sha="72b04693"/>
<commit sha="ada928e0"/>
</details>

## What this does NOT add

- No rewrite of any surface off React. The library is extraction and wrapping, not reauthoring.
- No UI code crossing a connection. Contracts and addresses travel; components are installed.
- No decision about connect's channel — only the constraint that it can carry a transport.
- No change to how documents register or render. The markdown vocabulary changes house eventually; it does not change behaviour.
- No freehand DOM manipulation by agents. Placement is bounded by the library and the compile step — an agent mounts a component, it does not poke at the host page.

<approval ask="Approve RFC-080 — every surface a component that runs anywhere, with an agent's hand to place one?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it, starting with the `:::instructions` block.

The piece most worth rejecting is the **second face — the placement layer and the agent's build-and-place verb (§ placement / agent facilitation)**. It is the newest and least-proven part, and the whole of it rests on one bet: that an agent should be able to mount arbitrary compiled components into the live interface. If the right model is instead that agents only ever emit *documents and blocks* — the interactive-markdown contract that already exists — and never mount freestanding components, then the catalogue and the compile pipeline survive unchanged but the placement layer collapses into "render a document at a target," and slices 4–5 change shape completely.
</approval>

## Claims

Eleven claims, each beside the design it checks, each one thing a single look answers:

| section | claim |
|---|---|
| the boundary | `c-boundary-seals` — mounts in any HTML, inputs applied, styles sealed |
| inside each component | `c-inside-any-stack` — a non-React inside mounts through the same boundary |
| runs anywhere | `c-runs-no-framework` — renders in a no-framework page · `c-chat-survives-app` — reachable when its app is wedged |
| the compile pipeline | `c-compile-on-the-fly` — agent-written component compiled and mounted live |
| the placement layer | `c-place-at-target` — lands at any target · `c-placement-persists` — a re-pointed slot stays · `c-directive-is-a-mount` — a directive places as the verb does |
| agent facilitation | `c-agent-places` — the verb mounts at a target |
| the gallery | `c-gallery-shows-all` — every component shown with controls |
| structure | `c-one-definition` — one chat changes both apps |

A blind pass classified all eleven **contractual**, deciding by what is addressable in this system (the `systemview` MCP service that drives the window, CDP, the `Test.<Module>` wrapper convention, headless shadow-DOM inspection) rather than by what a spec would cost — and it moved `c-gallery-shows-all` up from an experiential lean of mine, which I accepted. So each owes a `::test`/`:::run` at execution; none is written yet.

**Deliberately NOT claimed, so read for these:** the lean-bundle-inside-autobot optimization (a bundle-size property below the contract level); the organism-by-organism migration (conduct, not an outcome a user checks); the connect channel (only the constraint that it carries a transport); the no-freehand-DOM bound (a non-goal, the absence of a capability); and which tool backs the gallery (an open choice). Each is a thing we are agreeing not to check here, not an oversight.

<approval ask="Is this the complete list of claims for RFC-080?" verdict="approved">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open when the design moves. A behaviour missing from it is one we agreed not to check, so read for what is NOT here.
</approval>

## Opened — directions beyond this contract

These surfaced after approval and are recorded so they are not lost. None is part of the claims above; each is a future slice or its own design.

- **The gallery renders custom controls per component**, to drive it and set its props live, with a setup for registering components into the catalogue. The controls force one decision worth making early: a component declares its **props once, at registration**, and that single manifest has three consumers — the gallery's controls, a markdown directive's attributes, and the build-and-place verb's arguments. Designed once at registration or those three drift; it is the "one definition, not three copies" rule applied to a component's inputs.

  <decision by="systemview-test" at="2026-12-01" title="The component contract is built — manifest, free light/dark, a live catalogue, chat anywhere">
  Built on 2026-12-01 (c8211463), the direction above realized plus two the owner pushed on the same day — light/dark as a default property, and the chat being reachable anywhere:
  - **The manifest** — `defineElement`/`defineReactComponent` take `props` (one entry per driveable input: `type`/`default`/`options`/`label`/`description`/`attr`/`alias`), published as `customElements.get(tag).manifest`; `observedAttributes` derive from it. The three consumers (gallery controls, `::component` directive, build-and-place verb) read that one source. `src/components/CONTRACT.md` is the author's guide.
  - **`theme` is a system prop every component gets for free** — `auto`/`light`/`dark`, resolved purely by CSS on the shadow host; the boundary injects the remapped theme tokens into every component by default. Proven in real Chrome: `tools/proof-theme-prop.mjs` (theme=light→#fff, theme=dark→#282c34, default follows the OS). This answers the owner's "why is it dark-only".
  - **The catalogue is a live registry** (`catalogue.js`) a component joins by being defined — no hand-maintained list. Seeds: `sv-button`, `sv-badge`, `sv-toggle`, plus `sv-agent-chat` with an `agent` prop.
  - **Chat anywhere** — `sv-agent-chat` goes live wherever the host page carries the agent bridge (`window.systemview.agent`), not only when a ServiceContext is handed in; and autobot grants the Component Library app `agents`+`components` (autobot ElementLocator 7c93155), so the bridge reaches the gallery. This is the live surface c-chat-survives-app / "pull up your chat anywhere" rests on.

  The gallery UI that reads this manifest (sidebar → stage → live properties, light+dark) is a follow-on, not this decision. Reversible: the manifest is additive (`observed` still works), and the grant is one line.
  </decision>
- **Durable agent-created components accumulate, and cleanup is unsolved.** Creation in the flow of conversation is cheap, so components pile up, and durability is what turns that from a feature into a problem. The pile is two things with opposite defaults: a component **definition** is durable on purpose — and it tiers working → permanent the way the docs corpora already do, promotion a deliberate act and a read-count sweep rather than a janitor — while a **placement** should die with its moment. And because creation is cheap, the build-and-place verb has to lead with what already exists, or the catalogue fragments into private copies of the same thing.
- **THE GALLERY IS THE CONFORMANCE HARNESS — a component is "componentized" only when its FULL behaviour works there, not just its looks (Odion, 2026-12-01).** His test, in his words: *"if I can't drag it and move it around like I do over here in the gallery, that means it can't work everywhere. The gallery behaviour proves this component is componentizing and works everywhere."* The agent surface in SystemView's own window has capabilities that today live in the HOST, not the component, so they do not travel: you can **drag/move** the hovering agent around the window, it has **action buttons underneath it**, clicking a file/code icon **opens** that surface (and, hovering in another window, should open it in a **hovering** view — board card 1796161899918), and switching it to **embedded** places it where it belongs. Placed in the gallery, none of that works — which is the proof it is not yet self-contained. And "the chat" to him is the **whole agent surface** — chat + service/**terminal** + **code** — together, whether embedded (filling the panel) or hovering (floating), never just the conversation bubble. So componentizing the agent means pulling drag, the button bar, click-to-open, embedded placement, and the terminal/code/service panels INTO the component (sourcing their functionality through the transport/bridge seam, not host globals), and the DONE bar is: every one of those works in the gallery. This is the concrete shape of slice 7 for the agent surface, and the gallery is how each step is proven.
- **The shadow root's mode is a FOREIGN-PAGE decision (autobot's review, slice 2).** The boundary attaches `mode:"open"`, which the in-system placements want — SystemView and autobot can walk `el.shadowRoot` to drive a placed component. But `open` means a *browsed* page's own script can read and rewrite the component's shadow tree, a chat transcript included; `mode:"closed"` denies it. This lands on autobot's escalation-by-rendering rule (`docs/apps.md`), so the injected-into-a-foreign-page slice should mount closed (or a per-placement mode), while the in-system targets stay open. Decide it where injection is built, not on the boundary's one default.
- **A SKILL CAPTURES THE PROCEDURE FOR CREATING COMPONENTS — his claim, 2026-12-02, experiential.** The point of this section is to remind us — particularly me — to capture the hard-won points from each migration somewhere they become a procedure an agent can follow, so we can keep raising a skill from them. The `component-migration` skill (authored 2026-12-02 from the agent-surface migration) is that home; this claim is the standing check, settled by his eye, that it stays current as we learn more from each component we build or move.

  <claim id="c-creation-skill" kind="experiential" owner="systemview-test">When an agent sets out to create a new component or migrate an existing surface into the library, there is a skill that captures the procedure and the lessons learned from each migration, kept current as we go</claim>

## STATUS — built 2026-12-01

Slices 1–6 built and on `main`; **9 of the 11 original claims met, each with a runnable proof** — `runProofs RFC-080` → 10/10 (c-compile-on-the-fly and c-agent-places share one end-to-end proof). The bar under the leaf is the count. Each slice's marks were put through a blind second-opinion pass and the overclaims it caught were reconciled in the open (narrowed statements, corrected notes).

A 12th, **experiential** claim was added 2026-12-02 (`c-creation-skill`, in Opened) — that a skill captures the procedure for creating/migrating components; it is settled by his eye, unchecked until he presses, and is the standing reminder to keep that skill current.

- **Slice 1** — the `:::instructions` layout (7794f7ae, 95ae08b2).
- **Slice 2** — the boundary + `<sv-agent-chat>` (1d3ddd1d). c-boundary-seals, c-inside-any-stack, c-runs-no-framework.
- **Slice 3** — autobot consumes `<sv-agent-chat>`; the embed's render half finished across four measured rounds with autobot (156bfc22, cc3b165d, 72b04693, ada928e0, 22657127, 9da4c301, 213f2012, 2d481ce3, 93500842).
- **Slice 4** — the placement layer: mount primitive, `::component` directive, slot persistence, floating/hover target (411697d2, cbef1c33, a80ba991, c3a86c04, b6bb6ebf). c-place-at-target, c-placement-persists, c-directive-is-a-mount.
- **Slice 5** — the agent's hand: in-process compile verb (rides SystemLynx) + build-and-place (2825a5d6, 37e28872, 49369f23, 074226a1). c-compile-on-the-fly, c-agent-places.
- **Slice 6** — the Component Library gallery, as its own built-in app (fb4acd14 + the autobot BUILTINS registration). c-gallery-shows-all.

**Two claims NOT met, and why:**

- **`c-one-definition`** — the render half is proven (autobot mounts `<sv-agent-chat>` from the one bundle and reads 10 real agents; "868, no tail"). The LIVE-CONVERSATION half — a transcript flowing through the embed in the real panel — turns on the beside-the-window mount, which is Odion's swap-vs-beside call. Not markable on a headless smoke.
- **`c-chat-survives-app`** — the OS-panel case (reaching an agent's chat from a frameless panel when its app is wedged). It rides the same self-contained bundle `c-runs-no-framework` proves, but a wedged-app OS-panel demonstration is not built here; it is a later in-window/OS-panel slice.

**Slice 7 (migrate the rest) is a STANDING PATH, not a build-to-done** — organism-by-organism, "never a flag day," each when its window needs the library elsewhere. It has no claim and does not "complete"; it is how the library spreads from here.
