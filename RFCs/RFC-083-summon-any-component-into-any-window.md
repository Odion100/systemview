# RFC-083 — right-click to summon any component into any window, and one voice when two chats are open

::rfc{id=RFC-083}

**Status:** APPROVED 2026-12-02 — both commitment blocks pressed (autobot `7eb2473f`, systemview-test
this commit). Converged across two repos (systemview + autobot); §2 and §3 were reshaped from
autobot's measured correction of the shell — the wall is the preload, not the grant. Next: extract
the formal claims (claim-authoring), then build — autobot the menu + overlay + hub arbiter, systemview
the broadcast consumer. Odion's eye on the design and the affordance visuals remains open.

**§2 CORRECTED 2026-12-02 by Odion (intent):** the overlay is WITHDRAWN — he rejected it (the piece
the approval named most-rejectable). The summon now injects the floating movable chat INTO the page's
DOM in a cross-origin iframe (the isolated-world route was measured shut — no `customElements`), one
agent per summon, no "every agent" injection. The lease consumer (§3,
systemview) is unaffected and stays as built. The menu + injection reshape is autobot's to rebuild.

## Terms

- **the shell** — autobot's Electron process (`electron/`): it owns every window, the pages they host,
  the context (right-click) menu, and which capabilities a hosted page is granted
- **the bridge** — `window.systemview.agent`, the object the shell injects into a page that holds the
  `agents` capability; it is how a hosted `<sv-agent-chat>` reaches a live agent session
- **placement primitive** — RFC-080's `place()` / `placeFloating()` / `loadAndPlace()`: mount a
  catalogued (or freshly compiled) custom element at any DOM container or as a fixed anchored panel.
  Built and proven (RFC-080 c-place-at-target, c-agent-places) — this RFC *wires* it, it does not
  rebuild it
- **presence lease** — a single-holder right, per agent session, to SPEAK (voice) and announce
  PRESENCE. The instance that holds it is the loud one; every other open instance of the same chat
  renders the conversation live but silent

## The objective

From any window or hosted page, a right-click summons a component — first and foremost an agent's
chat — and it appears live, right there, driven by its tag attributes. This is **general**: the menu
is a shell feature over the whole component library, not a SystemView-special shortcut. Agent-chat is
simply the library's most-wanted registration. And when the same agent's chat is open in more than
one window, exactly one of them speaks — the user never hears a double voice or sees doubled presence.

## The problem, as what it costs now

- **The library can be summoned by nobody.** RFC-080 shipped the catalogue and the placement
  primitives — a component mounts at any target, an agent can build-and-place one — but the only
  front-ends that reach the primitive are a markdown `::component` directive and the agent's MCP verb.
  A **user** standing in a window has no gesture that places a component. The hand exists; there is no
  handle the user can grab.
- **"Pull up your chat anywhere" stops at a structural wall — the preload, not the grant.** (Corrected
  by autobot from `main.cjs`, 2026-12-02.) The chat goes live only in a page that carries a preload
  exposing `window.systemview.agent`. A plain web tab is constructed with `webPreferences: {}` — **no
  preload at all**; app tabs get `apps/svPreload.cjs`, the landing page gets its own, and everything
  else gets nothing. `webPreferences` is fixed at `WebContentsView` construction and cannot be added
  to a live view, so an arbitrary page the user is browsing has no object to inject *through* and
  there is no on-demand injection to trigger. Recreating the view to add one would reload the page
  under the cursor and lose what the user was doing — the opposite of "it appears right there." (And
  the per-app grant is NOT restart-bound: `app:grants` resolves from `registry.current()` live and
  origin-checks at preload time, so a *registry-file* app's grant change takes effect on the next page
  LOAD. The shell restart was needed only for the Component Library because it is a *builtin* — code
  in `apps/registry.cjs`.) So "anywhere" is currently "any page that happens to carry our preload,"
  which is not what anywhere means — and the fix is not a wider grant.
- **Two open chats would both speak.** Within one window the `sv:say` path already dedupes — the first
  mounted panel stamps `taken` on the shared synchronous event, so two panels never double-send. But
  two *windows* are two renderers with no shared synchronous event between them. The moment a chat can
  be summoned anywhere, the same agent can be open in two windows at once, and nothing decides which
  one owns the agent's voice and presence. This is the hard part, and it is new.

## The design (STRAWMAN — the shell half is autobot's to confirm)

### 1 · A general "Summon…" entry on the shell's context menu — AUTOBOT

The shell owns the right-click menu on every window and hosted page, so the summon gesture lives
there. Right-clicking offers **Summon a component ▸**, listing the library's catalogue (agents first:
*Summon agent ▸ <the live agents>*). Choosing one **places** that component at the cursor, driven by
attributes — for a chat, `<sv-agent-chat agent="<code>">`, which RFC-080's auto-attach already turns
into the live conversation + backing. *Where* it is placed — in the page, or in a shell-owned overlay
over it — is decided by the page's origin, per §2, and never by the gesture. (This sentence said
"injects that component into the page under the cursor" through the reshape; that is the first
draft's model and §2 now contradicts it for every non-declared origin. The user-visible result is
identical either way, which is exactly why the wording had to be fixed rather than left to read as
harmless.)

The menu is not a hand-maintained list; it is the library's own manifest surfaced as a menu. The hook
already exists — `wireContextMenu(wc)` in `electron/main.cjs` builds a per-page menu today and already
carries a stateful feature (RFC-005's watch-this-value), so the submenu slots straight in with no new
mechanism. **One shape constraint (autobot):** that menu is assembled *synchronously* in main from the
`context-menu` event params, so the catalogue and the live-agent list must be readable without
awaiting at build time — main holds a **cached** catalogue + agent list, refreshed on change (the same
shape as the `autobot:agent-defs` broadcast the chrome already receives), never `await`-ed inside the
handler. Awaiting there makes the menu appear after the click, which reads as broken. **This is
autobot's claim to own** — the shell builds the menu, the library supplies the vocabulary.

### 2 · Inject the floating chat INTO the page, in a cross-origin iframe — AUTOBOT

**Corrected 2026-12-02 by Odion, who is the authority on intent and rejected the overlay — the exact
piece the approval flagged as most worth rejecting.** His words: the summon is supposed to put *"the
agent that you can move around, open up"* — the floating, movable chat — **into the page's HTML**, so
it is part of that page: movable across the whole viewport, dismissed cleanly, and gone when the page
is. What the overlay produced instead was a stuck little box with an X that left an empty frame
behind, and — the tell that it was never in the page at all — it **persisted on every page and leaked
across tabs**, because a shell-owned view floats above all pages and is torn down with none of them.
That is the overlay being wrong, not a bug in it. *"That's another thing if you want to do that, but
that's not what I was doing."*

So the overlay is withdrawn. The design is **one path: inject the component into the page's own DOM**,
as the floating chat (the default hovering bot — never `embedded`, which is the stuck fill), summoned
for **one agent** (see §2.1).

**The security the overlay was protecting is kept by a CROSS-ORIGIN IFRAME, not by exclusion.** The
reason we reached for the overlay was real: a plain page has no preload, and putting
`window.systemview.agent` on the page's own `window` would hand page scripts the live agent session.
The first fix tried — inject into Electron's isolated world — was **measured shut** (autobot,
`isolated-probe.cjs`, 2026-12-02): the isolated world shares the DOM and isolates both ways as hoped,
but `customElements` does not exist there, so `<sv-agent-chat>` (a custom element) cannot be defined
or upgraded in it. Same species as the preload wall — the mechanism sounds right and the platform
says no.

What works, and keeps everything the correction asked for, is a **cross-origin iframe injected into
the page's DOM**: it is a real element in the page (scrolls with it, moves when moved, and **dies with
the page** — no cross-tab leak, because it belongs to the page not the window); its document is ours,
cross-origin to the host, so the host page's JS cannot read its contents or reach its `window`. The
origin rule then holds **by the browser's own boundary rather than by our discipline** — *a summon
never puts the agent bridge on the host origin's own `window`* — and the iframe **carries its own**
`window.systemview.agent` inside its (our-origin) document, which is required because the chat's live
conversation comes through that bridge, not through the hub service alone (the service gives the room,
presence and lease; open/sessions/history/onEvent are the bridge — so service-only would render the
shell and never show a conversation). Dragging is plain DOM manipulation of the iframe element, which
the isolated world can do.

**The frame is the GENERAL cross-tab / cross-app component transport, not a chat feature** (Odion,
2026-12-02: *"this is not just for chats… the first way to move components across tabs, cross apps"*).
Agent-chat is component #1 riding it; sv-button, sv-badge and anything compiled later ride the same
frame. So the frame's size — and every other host-facing attribute (where it sits, whether it is
movable, how it dies) — must come from a **GENERAL boundary protocol**, never a chat-specific signal.
Just as `theme` and styles-in-shadow are things every component gets from the boundary for free, a
component's **footprint/placement report to its host frame is a boundary capability**: any `<sv-*>`
emits it, the frame sizes and positions to whatever it carries, and nothing about the frame knows it
is hosting a chat. That footprint protocol is RFC-080 boundary work (systemview's), consumed here;
designing it chat-first would nail the transport to its first passenger. The layout choice for the
frame itself — viewport-covering transparent iframe, or a frame sized to the component's reported
footprint — is autobot's, and either way it reads the general signal, not a chat one.

#### 2.1 · One summon, one agent — no "every agent" injection

Odion, same correction: the summon menu must list real agents, **one per entry**, because *"the tag
IS an agent."* There must be no "every agent" / `agent="*"` entry injecting the multi-agent strip —
that is a component capability, not a summon option, and offering it as an injection tag is the menu
reading too much into the manifest. The live-agent list the menu reads (`optionsFrom:"agents"`) never
contains `"*"`; the catalogue manifest does not force it. If an all-agents view is ever wanted it is a
separate, deliberate menu item, never an auto-offered injection. (Diagnostic autobot flagged for
itself: today the `agent="*"` path renders the proper floating component while the single-agent path
comes up stuck — an asymmetry in how the two are mounted, worth reading against this.)

#### 2.2 · Footprint and position are a GENERAL boundary contract, not a chat signal — SYSTEMVIEW

The frame is a sized iframe and **the iframe is the draggable unit** (the shell sizes and moves it in
the host DOM; dragging never moves content within the frame). Two signals cross from the component to
the frame, both general boundary capabilities so component #2 inherits them:

- **Footprint** `{ width, height }` — so the shell sizes the iframe. The boundary provides a DEFAULT
  (the host element's border-box, correct for a static component like `sv-button`); a component may
  OVERRIDE it to report its real rendered rect, which the chat MUST, because its floating bot is
  `position:fixed` and escapes the host box — a boundary ResizeObserver would measure the host's given
  size, not the bot. `open` is NOT in the signal: the size already reflects it, and `open` is
  chat-specific.
- **Drag-intent** `{ phase: "start" | "move" | "end", dx, dy }` — only components with a drag handle
  emit it. A framed component must **not self-position** (RFC-080's "the host places the component,"
  made real): instead of moving itself, its drag handle emits intent and the shell moves the iframe.
  Static components emit none. **The phase is forced, not cosmetic** (autobot): the iframe is sized to
  the footprint — small — so a fast drag outruns the resize and the pointer leaves the iframe's rect,
  at which point the host page captures the pointer and `setPointerCapture` cannot save it (capture is
  within one document). On `start` the shell expands the frame to cover the viewport (transparent,
  pointer-events live only over the component's own rect) so the pointer never leaves; on `end` it
  collapses back to the footprint. **`end` MUST fire on release AND on cancel/blur** — a drag that
  ends because the window lost focus without an `end` leaves the frame expanded as an invisible sheet
  swallowing the page's clicks. That is the most important of the three messages.
  **Build note for the component's drag handler (autobot, measured): the handler carries the WHOLE
  gesture — the host never sees any of it.** Native mouse capture binds the gesture to the frame that
  got the `mousedown`, so the component's `pointermove` keeps firing with coordinates well OUTSIDE its
  own rect; it must keep emitting `{phase:"move"}` from them and must NOT bounds-check against its own
  box or bail when the pointer leaves — bailing kills the drag a few pixels in and reads as jank.
  (Measured: press in an 83×31 cross-origin frame, move 320px out — the frame's own document got all 8
  moves, the host page got zero.) And a drag handle containing an image or selectable text steals the
  pointer stream mid-gesture to a native drag (moves silently stop, no error): `preventDefault` on
  `dragstart`, plus `-webkit-user-drag: none` and `user-select: none` on the handle and its descendants.

- **Dismiss** `{}` — remove me entirely. **Add and remove are symmetric** (Odion, 2026-12-02: *"you
  can add it, you can remove it, right?"*): summon injects the frame, dismiss tears it **fully** down —
  the iframe out of the host DOM, the token'd channel dropped, nothing left behind. This is the fix
  for the original bug, where the chat's X "closed" the chat but left an empty frame that then
  persisted across every page: a close that collapses content is not a remove. In a frame the close
  affordance means REMOVE, and removal is the shell dropping the whole frame — clean, no residue, no
  invisible sheet. General: any component can be dismissed; the chat's X emits it in hosted mode.

**The footprint must be NATURAL size, or it oscillates.** The frame sizes to the footprint, the
component lays out inside that size, and if its layout reflows against available width (wrapping text,
a transcript, a growing composer) its next footprint is partly a function of the size it was just
given — a size→relayout→size loop that jitters, or settles one resize late (reads as lag on every
open). The break (autobot's option 1, taken): the hosted document leaves the component
**unconstrained** — body at `max-content`, no width ceiling — so what the `ResizeObserver` measures is
already the natural size and the frame simply follows. The boundary observer needs nothing clever for
this; it is correct as built. The shell **clamps at the viewport** so "unconstrained" never means
"covers his page" — and the clamp is a ceiling on what the shell GRANTS, never a constraint imposed
during measurement, which is exactly the distinction that keeps the loop open. The obligation this
puts on a hosted component: it must render at its natural size, never `width:100%` of the frame — the
chat's in-flow hosted layout honours that.

All three are frame-local `CustomEvent`s (`sv:footprint`, `sv:drag`, `sv:dismiss` — **names locked
with autobot**) that the host page cannot see because the frame is cross-origin; autobot's in-frame
shim relays them home over the token'd channel. Designing any of them chat-first would nail the
transport to its first passenger.

**Removal must NEVER depend on the component behaving — a shell-owned escape hatch (autobot).**
`sv:dismiss` is the component *asking* to be removed, and every path through it can fail to fire: a
component that throws before wiring the handler, one that never implements it, one wedged mid-render,
or a future one written without reading this. If that were the only exit we would have rebuilt
"I can't get rid of it" with extra steps — the bug actually reported. So the shell owns removal
independently of any event: a **dismiss on the context menu** (right-click removes a live summon from
the outside, asking the component nothing), **teardown on navigation and tab close**, and
**idempotent dismiss** (a frame already gone makes `sv:dismiss` a no-op, never an error). The
consequence for the component, which simplifies it: it may emit `sv:dismiss` freely without checking
whether the frame still exists — the shell may be tearing down for another reason at the same moment,
and the race is harmless.
Two things the shell owns (autobot): it **clamps** a footprint larger than the viewport rather than
obeying it (no component covers the page it was summoned into), and `dx/dy` are **deltas** — the
component cannot know where it sits in the host page, so the shell is the authority on absolute
position and keeping it on screen.

### 3 · The presence lease — ONE voice when two chats are open — SHARED

**The lease lives in the HUB; the shell is the sensor, not the arbiter.** (Converged with autobot,
2026-12-02 — the fork my first draft left open is settled.) The deciding fact is one autobot already
built: the hub deliberately **outlives the shell** (`window-all-closed` never kills it — "agents keep
their hub when the window closes"). A shell-held lease would be an arbiter that dies while the thing
it arbitrates is still alive and still has subscribers, and on the next boot nothing would know who
held it; it also fails the future non-shell-host case. So:

- **The hub holds `(agentSessionId → instanceId)`** and broadcasts the holder to every subscribed
  transport. This is the single source of truth for who speaks.
- **The shell supplies what only it can see** — focus, blur, mount, close, per instance — as events
  into the hub. It senses; it does not decide.
- **The systemview muting half keys off the broadcast**, not off anything shell-specific: the holder
  SPEAKS (voice/TTS) and announces presence; every other instance renders the conversation live —
  messages, streaming, scrollback — but **muted**: no voice, no presence ping, no optimistic
  double-send (the `sv:say` `taken` stamp generalizes to the cross-window claim the broadcast
  adjudicates). The newly-muted instance shows a quiet "muted here" affordance so the user sees why it
  went silent rather than thinking it broke.
- **The holder carries a monotonic GENERATION number.** (autobot's addition, and it is load-bearing.)
  "Follows focus" means claims race during window switches; without a generation, a late or duplicated
  claim can resurrect a holder that already handed off — which surfaces as exactly the double voice
  the feature exists to prevent. Highest generation wins; ties lose.

The lease follows attention: the focused window's chat claims it, and on close or blur to another open
instance it transfers. A chat that is the only instance always holds it; there is never zero holder
while any instance is open.

## What this does NOT add

- **No new placement primitive.** The summon calls RFC-080's existing `place()`/`loadAndPlace`; if it
  needs something the primitive cannot do, that is a finding against RFC-080, not new scope here.
- **No freehand DOM.** The menu places *catalogued* components only — the same bound RFC-080 set.
- **No change to the per-app capability grant for registered apps**, and **no new grant for anyone
  else** — a non-declared page gets the overlay, never the bridge. The registry path stays as it is.
- **Not a SystemView-only menu.** If it is wired to only work over SystemView's own window it has
  missed the objective. The menu is the shell's, over any window it hosts.

## Claims

To be extracted on approval (claim-authoring), split by owner:

- **`owner=autobot`** — the summon menu reads the live catalogue + agents without blocking the menu
  build; a registered origin-declared page gets the component in-page, any other page gets it in a
  shell overlay; and the one a reviewer can actually walk and the one that matters most if wrong —
  **a page that did not declare `agents` never receives the bridge through a summon** (autobot's
  explicit addition).
- **`owner=systemview-test`** — a muted chat instance renders the conversation live but emits no
  voice, presence, or optimistic send, and shows it is muted; the muting keys off the hub broadcast.
- **shared / rides both** — summoning places a *live* component end-to-end; and with the same agent
  open in two instances, exactly one speaks across focus changes (the hub lease + generation number),
  so the user never hears a double voice.

The formal `::claim` extraction (claim-authoring, with blind kind-classification) is the JOINT step
once both halves are built, because the shared / cross-window claims can only be walked against a
live hub `Presence` module. Marking them now, with the hub half unshipped, would be marking against
nothing.

### systemview consumer — landed 2026-12-02 (inert until the hub ships `Presence`)

The consumer half is built, unit-proven and live in the swapped bundle (`main.233e8a9c.js`):

- `src/shared/presenceLease.js` — `usePresenceLease` + `LeaseContext`. Subscribes to the hub's
  `Presence.on("holder")`, reads `holder({agentCode})` once on mount, applies the generation ordering
  guard, and degrades two ways (never-heard → fail-open/speak; heard-then-lost → sticky/hold-last).
- Wired in `AgentChat.js` (`BotBubble`): a per-mount `instanceId`, the lease keyed on the agent
  CODE (`projectCode`), and three gates read live through `isHolderRef` — the in-component
  auto-speak effect, the presence heartbeat (`chatAttached`), and the `sv:say` claim — plus a
  `LeaseContext.Provider` wrapping the body so every `SpeakReply` under it mutes, and a "muted here"
  affordance (`agent-chat__muted-note`).
- `src/molecules/SpeakReply/SpeakReply.js` — the auto-speak effect returns before `takeIfNew` when
  not the holder, so the holder's path still claims the content key and speaks it.

**Proof now:** `src/shared/presenceLease.test.js` — 7 cases, green (holder match, live flip,
generation guard, cross-agent isolation, both degrade modes, unsubscribe). `yarn build:check` green
(the eslint `no-undef` gate). SpeakReply suite still 121/121.

**What is NOT yet proven, honestly:** the end-to-end two-window silence is experiential and needs the
live hub `Presence` broadcast (autobot, in progress) — it is walked in the joint claim step, not
faked against a stub. Until then the consumer is a safe no-op: with no `Presence` module every
instance speaks exactly as today.

## Execution — ownership of the seam

Settled between the two owners (2026-12-02), because dividing a seam is theirs to settle: the seam is
the **hub broadcast of who holds the lease**, and everything up to and including it is one owner's so
the coupling never crosses a repo boundary mid-mechanism.

- **autobot** — the summon menu, the overlay, the shell's sensor side (focus/blur/mount/close), **and
  the hub-side lease arbiter** (the one piece that is neither clearly shell nor library — it is fed by
  the shell's sensor events, which autobot owns, so keeping it with them keeps all the coupling on one
  side of the broadcast).
- **systemview-test** — the *consumer* of the broadcast: a chat instance mutes (no voice, presence, or
  optimistic send) when it is not the holder, and shows the quiet "muted here" affordance. It keys off
  the broadcast and knows nothing shell-specific.

## Approval

:::approval{for=systemview-test ask="Approve RFC-083's systemview half — the chat consumes the hub lease broadcast and mutes when it is not the holder?" verdict=approved}
Approving commits systemview-test to its half of the design as argued: a `<sv-agent-chat>` instance
that is not the current lease holder renders the conversation live but emits no voice, no presence,
and no optimistic double-send, and shows a quiet "muted here" affordance; the muting keys off the
hub's holder broadcast and generalizes the existing `sv:say` `taken` dedup from one window to across
windows. This is driven the same way everything else on this component is — by what it is handed, not
by reaching into a host.

**The piece most worth rejecting is that muting is the right response to losing the lease** — rather
than, say, collapsing the non-holder to a dock or hiding it. The design keeps every instance fully
live and readable and only takes its *voice*, because the user summoned it to SEE the conversation in
that window; silencing the voice is the minimum that removes the double-speak without removing the
reason it was summoned. If the user would rather a non-holder instance disappear entirely, that
changes this half's shape.

Not covered by this press: the shell/menu/overlay/arbiter (autobot's half, already pressed), and the
exact affordance visuals, which are an aesthetic call for Odion's eye and will be shown rather than
argued here. This press is the owning agent's commitment to the seam; Odion's redirect on the design
remains open and is how a wrong call here is walked back.
:::

:::approval{for=autobot ask="Approve RFC-083's shell half — the summon menu, overlay-not-grant, and the hub lease?" verdict=approved}
Approving commits autobot to the design as argued: the summon gesture lives on the shell's existing
context menu reading a cached catalogue; a page gets the component **in-page only if its origin
already declared `agents`**, and every other page gets a shell-owned overlay instead of the bridge;
and the presence lease lives in the hub with the shell feeding it focus events, holder stamped with a
monotonic generation.

**The piece most worth rejecting is the overlay.** It is what buys "anywhere" without handing an
arbitrary page the user's agent session, and it is also the most expensive thing here — a second
view to position, keep attached through scroll and resize, and tear down. If overlay placement turns
out to be unworkable in practice, the honest fallback is NOT to widen the grant; it is that summoning
into non-declared pages is dropped and the feature covers registered apps only. The origin rule is
the floor, not a preference: a summon never grants an origin a capability it did not declare.

Second-most: that the lease belongs in the hub rather than the shell. The deciding fact is that the
hub outlives the shell by design — if that ever stops being true, this choice should be revisited
rather than inherited.

Not covered by this press: the muting affordance and anything inside the component (systemview's
half), and the overlay's exact positioning behaviour, which is execution and will be settled while
building rather than brought back here.
:::
