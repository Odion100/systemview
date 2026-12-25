# RFC-083 — right-click to summon any component into any window, and one voice when two chats are open

<rfc id="RFC-083"/>

**Status:** APPROVED 2026-12-02 — both commitment blocks pressed (autobot `7eb2473f`, systemview-test
this commit). Converged across two repos (systemview + autobot); §2 and §3 were reshaped from
autobot's measured correction of the shell — the wall is the preload, not the grant. Built: autobot
the menu + the in-page frame + the hub arbiter, systemview the broadcast consumer. Odion's eye on the
design and the affordance visuals remains open.

**§2 CORRECTED 2026-12-02 by Odion (intent):** the overlay is WITHDRAWN — he rejected it (the piece
the approval named most-rejectable). The summon now injects the floating movable chat INTO the page's
DOM in a cross-origin iframe (the isolated-world route was measured shut — no `customElements`), one
agent per summon, no "every agent" injection. The lease consumer (§3,
systemview) is unaffected and stays as built. The menu + injection reshape is autobot's to rebuild.

**§2 CORRECTED AGAIN 2026-12-12 by Odion — THE INJECTION IS GONE AND BOTH HIS RULINGS NOW HOLD AT
ONCE.** The paragraph above is kept because it is what he decided on 2026-12-02, but **it no longer
describes the mechanism**: an undeclared origin does not get an in-page iframe. His ruling, as autobot
recorded it in `electron/summon.cjs`:

> *"everything should be able to pop up above the page without being in the page… that proves the
> hovering agent should be able to pop up above the page on any page."*

So the undeclared path is a **shell-owned `WebContentsView` layered above the tab**, loading the
transport's frame page directly — never injected, nothing in the host DOM, the page cannot even see
that it is there (`d-overlay`, autobot `d12fc19`). The first overlay was withdrawn because it belonged
to the WINDOW and outlived every page (*"I can't get rid of it"*); this one keeps the iframe era's
**tab-bound lifecycle** whole — hidden off its tab, dead on navigation, dead with the tab's close,
dismissable from the menu with no help from the component — so the reason for the 2026-12-02
withdrawal is satisfied by the teardown contract rather than by where the view lives. A declared
origin is unchanged: in-page, through the bridge it already holds. Isolated-world injection stays
measured shut.

**Read §2 and §2.2 below with that substitution** — "the iframe" means the shell-owned view, and the
three seam events, the sizing, the drag deltas and the teardown guarantees are all unchanged by the
move. **Nothing in §2.2's EXACTLY ONE OF EVERYTHING rule is affected**, and the in-page-chrome
asymmetry recorded at the foot of the systemview build is still a decision of his to reverse, not a
defect. *(Carried back 2026-12-25 by systemview-test, thirteen days late: autobot took the decision
and recorded it in their code, and nobody wrote it into the document that is supposed to BE the state.
Found by re-reading this RFC off disk against a run brief that still described the iframe — the brief
was wrong and this document was too. Account:* `reports/2026-12-25-floating-chat-a-refuted-premise.md`*.)*

<commit sha="fbfcdd6b"/>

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
into the live conversation + backing. *Where* it is placed — mounted directly in the page, or inside
a cross-origin frame injected into that same page — is decided by the page's origin, per §2, and
never by the gesture. (Through the reshape this read "in the page, or in a shell-owned overlay over
it". The overlay is withdrawn; the origin decision survives it, because an origin that already
declared `agents` legitimately holds the bridge and can mount the component directly, while every
other origin gets the component in a frame of ours. Either way it is IN the page and dies with it.)

The menu is not a hand-maintained list; it is the library's own manifest surfaced as a menu. The hook
already exists — `wireContextMenu(wc)` in `electron/main.cjs` builds a per-page menu today and already
carries a stateful feature (RFC-005's watch-this-value), so the submenu slots straight in with no new
mechanism. **One shape constraint (autobot):** that menu is assembled *synchronously* in main from the
`context-menu` event params, so the catalogue and the live-agent list must be readable without
awaiting at build time — main holds a **cached** catalogue + agent list, refreshed on change (the same
shape as the `autobot:agent-defs` broadcast the chrome already receives), never `await`-ed inside the
handler. Awaiting there makes the menu appear after the click, which reads as broken. **This is
autobot's claim to own** — the shell builds the menu, the library supplies the vocabulary.

<claim id="c-menu-ready" kind="contractual" owner="autobot" state="met" by="autobot" at="1796261925475" note="smoke:summon-menu (autobot 2c45b10): the submenu is a built ARRAY, not a promise, and already carries every live agent — asserted by name and order against the roster, so nothing is fetched when the submenu opens. Making this checkable at all required taking the vocabulary out of wireContextMenu, which needed a live context-menu event, a real WebContents and a running shell to produce one item. That extraction immediately found a worse bug than the claim: the submenu was gated on the origin having declared the agents capability — written when the overlay was withdrawn and never reopened once the frame replaced it — so an ordinary web page was told it could not host a summoned component while summon() would have given it one. The gesture to the whole of §2 was shut, and no test saw it because every test calls summon() directly. Now one decision in one place (summoner.canSummon), asserted. Needs a shell restart to be seen live." told="autobot">When a user right-clicks a page the shell hosts, the submenu they open already names every agent that is live at that moment, and nothing is fetched after the click</claim>

**Do these claims add up to the intent?** The section promises two things and this buys one of them:
the gesture exists on every window the shell hosts, and it is READY — which is the whole of the
synchronous-build constraint, because a submenu assembled after the click is the failure that reads
as broken rather than as slow. What it does not buy is that the menu's vocabulary is the library's
own manifest rather than a hand-kept list; that is deliberately not a separate claim, because the
only way to see a stale hand-kept list is to see an agent missing from the submenu, which is this
same look. The one-entry-per-agent half of the menu is claimed under §2.1, where it was argued.

This claim was RESTATED after the kind pass, which is a finding about the sentence rather than about
the design: it first read *"is already listing the live agents, rather than appearing after the
click"*, and the word "already" described what a user notices with no address behind it. Named as a
fact about what the submenu carries at build time, it has one.

**AND WALKING IT FOUND THE GESTURE WAS SHUT, 2026-12-02 — the worst defect in this RFC, and neither
claim was the point.** Neither §1 claim could be addressed by anything: the vocabulary lived inside
`wireContextMenu`, so checking it needed a live `context-menu` event, a real WebContents and a
running shell to produce a single item. Taking it out into a pure function made them checkable —
and immediately showed that the submenu was gated on the page's origin having declared the `agents`
capability.

That gate was written when the overlay was withdrawn, when a non-declaring page genuinely had
nowhere to put a component. The cross-origin frame then replaced the overlay and served exactly
those pages, and **the gate was never reopened**. So right-clicking an ordinary web page answered
*"this page cannot host a summoned component yet"* while `summon()` would have given it a frame
immediately: the whole of §2 — proven end to end, in a real page, with the host locked out — was
**unreachable from the gesture that exists to reach it**. No test saw it, because every test and
both smokes call `summon()` directly and none of them came through the menu.

The lesson is about where the claims were pointing. §2's claims all open *"When a user summons…"*
and were marked met on evidence that enters below the user's hand. That is legitimate — a claim is
checked where it is checkable — but it leaves a gap exactly the width of the gesture, and the only
thing that found it was being forced to make §1's claims addressable. `canSummon` now answers the
in-page-or-frame question in one place, which is the same branch `summon()` takes, so the two cannot
drift apart again.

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

<claim id="c-page-cannot-read" kind="contractual" owner="autobot" reviewers="systemview-test" state="met" by="autobot|systemview-test" at="1796260705000" note="smoke:summon-frame, headless: the host page reading into the frame gets BLOCKED SecurityError for both the document and the frame's window, with the component mounted and rendering. Measured first the other way round — a same-origin frame handed the host its whole document with nothing looking wrong — which is why this is asserted rather than remembered." told="autobot|systemview-test">While a summoned component is live in a page, that page's own scripts cannot read its contents or reach its window</claim>
<claim id="c-no-bridge-undeclared" kind="contractual" owner="autobot" reviewers="systemview-test" state="met" by="autobot" at="1796260705000" note="tests/summon-origin.js, 7 cases: a plain web page never qualifies; absent capabilities are not a wildcard; an app tab that navigated away loses it, with origin, scheme and port each checked separately; a stale tab outliving its registry row is refused; one capability does not imply another; nothing malformed throws." told="autobot|systemview-test">If a user summons a chat into a page whose origin never declared the agents capability, that page's own window still carries no agent bridge</claim>
<claim id="c-chat-carries-the-conversation" kind="contractual" owner="autobot" reviewers="systemview-test" state="met" by="autobot|systemview-test" at="1796260705000" note="smoke:summon-frame, headless: the chat mounts in the frame, clears its host gate — it no longer reports that it is not running inside the browser — and renders the backlog handed to it through the synthesised bridge. The field name was the whole bug: openAgent reads initialEvents, and a history ARRAY matches neither branch, so the chat attached, worked, and showed nothing." told="autobot|systemview-test">When a user summons an agent's chat into an ordinary web page, the conversation already in it is there</claim>
<claim id="c-chat-arrives-live" kind="behavioural" owner="autobot" reviewers="systemview-test">When a user summons an agent's chat into an ordinary web page, they see new messages arrive as the agent answers</claim>
<claim id="c-frame-scoped-to-one-agent" kind="contractual" owner="autobot" reviewers="systemview-test" state="met" by="autobot" at="1796260705000" note="tests/summon-server.js: asking to open a different projectCode returns the token's own agent and the substrate records the override; listing sessions returns only that agent's rows; acting on a key this frame did not open is refused as not this frame's session; kill is not on the surface at all and falls through to unknown method, which is the assertion keeping it off." told="autobot|systemview-test">If a summoned chat asks for a different agent than the one it was summoned for, it still gets its own, and it cannot act on another conversation's session</claim>
<claim id="c-dies-with-the-page" kind="contractual" owner="autobot" state="met" by="autobot" at="1796260705000" note="smoke:summon-teardown: three frames over two tabs, one tab torn down takes its own two and leaves the other tab's alone, the element is removed from the page rather than only forgotten by the shell, and each dropped frame's token stops answering. This is the reported bug's actual shape — the overlay was a shell-owned view, so it belonged to the window and outlived every page." told="autobot">When a user leaves the page they summoned a component into, it is gone, and it never appears over another tab</claim>

**Do these claims add up to the intent?** This section had to buy back, by a different mechanism,
everything the withdrawn overlay was protecting — so the set is deliberately weighted to the
security half. `c-page-cannot-read` is the load-bearing one and the reason it is first: it is the
failure that leaves NO trace, because a same-origin frame renders perfectly while handing the host
page the conversation. `c-no-bridge-undeclared` is the floor rule stated from the page's side — a
summon never grants an origin a capability it did not declare — and it is separate because the two
can fail independently: the frame could be sealed while the bridge leaked onto the host window, and
a wider grant would leak the bridge while the frame stayed sealed. `c-chat-is-live` is the half the
security claims cannot imply and the reason any of this exists; a sealed frame with a dead chat
satisfies both of the first two and fails the objective. `c-frame-scoped-to-one-agent` claims the
narrowing this surface took beyond an app tab's, so a leaked token costs one conversation rather
than the session substrate. `c-dies-with-the-page` is the user's own report — the thing that
persisted across every tab — stated as the outcome rather than as the in-page mechanism that
delivers it.

What this group does NOT buy: that the component is the FLOATING movable bot rather than a stuck
fill. That is Odion's eye on the affordance, named in the approval as his and left there.

The live-conversation claim was SPLIT after the kind pass, and the split is the useful kind of
finding. As one sentence it welded two looks — the backlog already being there, and messages arriving
as the agent answers — which cannot sit at one tier honestly: the first is answered by a headless
run, the second needs a live agent session answering out of band. Welded, it would have been marked
on the strength of the half that was easy to prove.

<details summary="What discharges this group — run it yourself">
The frame smoke boots a real headless shell, serves a host page on one port and the summon transport
on another, and asserts the browser actually refuses rather than that two origins differ. The node
runners need neither Electron nor a live agent, because the substrate is injected.

<cmd>
npm run smoke:summon-frame
</cmd>

<cmd>
node --test tests/summon-origin.js tests/summon-server.js tests/summon-teardown.js
</cmd>

<commit sha="83a15c8" project="autobot"/>
<commit sha="c3f356c" project="autobot"/>
<commit sha="196e52c" project="autobot"/>
<commit sha="2da86f8" project="autobot"/>
<commit sha="8ae8070" project="autobot"/>
<commit sha="92df3b52" project="autobot"/>
</details>

#### 2.1 · One summon, one agent — no "every agent" injection

Odion, same correction: the summon menu must list real agents, **one per entry**, because *"the tag
IS an agent."* There must be no "every agent" / `agent="*"` entry injecting the multi-agent strip —
that is a component capability, not a summon option, and offering it as an injection tag is the menu
reading too much into the manifest. The live-agent list the menu reads (`optionsFrom:"agents"`) never
contains `"*"`; the catalogue manifest does not force it. If an all-agents view is ever wanted it is a
separate, deliberate menu item, never an auto-offered injection. (Diagnostic autobot flagged for
itself: today the `agent="*"` path renders the proper floating component while the single-agent path
comes up stuck — an asymmetry in how the two are mounted, worth reading against this.)

<claim id="c-menu-one-agent-per-entry" kind="contractual" owner="autobot" state="met" by="autobot" at="1796261930149" note="smoke:summon-menu (autobot 2c45b10): one entry per real agent, and the all-agents entry is absent — asserted against a roster that DELIBERATELY contains it, because the absence is the claim and a test built from a clean list would pass whether or not the filter existed. The chat is also asserted not to appear twice, having its own branch above. This is the entry I had invented from the manifest's prose rather than read from it: optionsFrom:'agents' cannot yield '*', and the multi-agent strip is a capability the component has, not a summon option. Needs a shell restart to be seen live." told="autobot">When a user opens the summon menu, every agent entry names one real agent, and there is no all-agents entry to choose</claim>

**Do these claims add up to the intent?** The section argues one thing — the tag IS an agent, so the
menu must not offer an injection it invented from the manifest — and one look at the submenu answers
it. The absence is the claim: a reader checks that no entry offers every agent, which is the only way
"no `agent="*"` injection" is visible from outside. The flagged mount asymmetry is a diagnostic, not
a commitment, and is left unclaimed on purpose.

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
- **Drag-intent** `{ phase: "start" | "move" | "end", dx, dy }` — emitted by whatever carries the
  drag handle, which is no longer the component inside.

  **REDIRECTED 2026-12-03 by Odion, who summoned it live and rejected the shape.** What he saw: the
  frame sized to the chat's collapsed icon with the panel clipped, and dragging moved the bot *inside*
  that tiny frame instead of moving the frame. His words: *"The chat shouldn't have to hand it a drag.
  There needs to be a draggable frame for injection, in general. It could be like a component itself
  that takes attributes."*

  So the chrome is **general and the component inside emits nothing**. A library component —
  `sv-frame`, systemview's — wraps whatever is summoned, carries the handle and the close, measures
  its own content, and emits all three seam events. It is same-origin with the component inside it,
  so it measures directly rather than being told. The menu mints one tag
  (`<sv-frame component="sv-agent-chat" agent="…">`), so nothing in the token or mint path changes.
  **The three events are unchanged** — this moves who emits them, not what they are.

  **MEASURED BEFORE AGREEING IT** (autobot, `electron/frame-wrapper-probe.cjs`), because a wrapper
  could have broken the transport underneath in ways that look like the component's fault: a
  re-parented component stays alive and keeps its own shadow root; a component created inside the
  wrapper's shadow root **upgrades** (the one most likely to fail — the registry is per-document, and
  the last assumption of that kind, `customElements` in an isolated world, came back null); the
  wrapper measures its content directly; and `window.systemview.agent` is reachable from inside it,
  because the bridge is on the frame's `window` and a DOM wrapper is irrelevant to it.

  **EXACTLY ONE OF EVERYTHING, which is the rule the redirect is really about.** `hosted` on the
  component inside means it renders **in flow with no chrome of its own** — no drag, no close. Not
  merely a layout mode: two drag handles doing different things is half of what he reported, and a
  component that still self-positions moves inside the frame rather than moving it. One handle
  (`sv-frame`'s), one close (`sv-frame`'s), one thing that positions (the shell).

  **A FRAMED COMPONENT MUST NOT SELF-POSITION** — RFC-080's "the host places the component", made
  real. The handle emits intent; the shell moves the iframe.

  **The handle carries the WHOLE gesture, and the host is not a fallback** (autobot, measured). The
  phase is forced, but not for the reason first argued: the fear was that a fast drag outruns the
  small frame, the pointer leaves its rect, and the host page takes over. It does not.

      press inside an 83x31 frame, move 320px out of it
        host page (the shell's isolated world) : pointermove 0, pointerdown 0, pointerup 0
        the frame's own document               : pointermove 8, ALL EIGHT outside its own box
        control, press on the host page        : pointermove 5   (the listener was never the issue)

  Native mouse capture binds the gesture to the frame that received the `mousedown`, so the handle's
  `pointermove` keeps firing with coordinates well outside its own rect. It must keep emitting
  `{phase:"move"}` from them, and must **never** bounds-check against its own box or bail when the
  pointer leaves — bailing kills the drag a few pixels in and reads as jank. **The viewport-covering
  expansion on `start` is withdrawn**: it existed to catch a pointer that never leaves, and it was
  itself the invisible click-swallowing sheet this section warns about. `end` still fires on release
  AND on cancel/blur, now so the shell can settle a frame dragged off the viewport edge back inside
  it. (Related trap, same place: a handle containing an image or selectable text loses the pointer
  stream mid-gesture to a NATIVE drag — moves silently stop, every listener still attached, no error.
  It needs `preventDefault` on `dragstart` plus `-webkit-user-drag: none` and `user-select: none` on
  the handle and its descendants.)

  **And prove it where the user's hand starts** (autobot's §1 tell, which applies to this as much as
  to anything): the proof must drive a REAL pointer on **`sv-frame`'s handle** and assert `sv:drag`
  fires with its phases — not unit-test that the emission logic is shaped right. A claim opening
  "When a user drags…" discharged by evidence entering below the handle leaves a gap exactly the
  width of the gesture, and the handle-to-event span is the thing nothing else tests.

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

<claim id="c-any-component-is-movable" kind="contractual" owner="autobot" reviewers="systemview-test" state="met" by="autobot|systemview-test" at="1796309052777" note="smoke:summon-frame and smoke:summon-drag, with the fixture the claim is actually about: sv-button implements nothing, emits nothing and knows nothing about the seam. It arrives wrapped in sv-frame, hosted (so it renders in flow with no chrome of its own), carrying a .sv-frame__bar handle and a .sv-frame__close — asserted in the wrapper's shadow root, not inferred. And the handle WORKS, which is the half that was missing when the chrome first appeared: a real pointer on the bar moves the frame the whole gesture (992,694 to 842,604 = the full -150,-90). Both halves are contractual and answerable by the one fixture in the one run, which is why this stayed welded. The shell wraps in the frame path only — sv-frame emits on window with no emitter identity, unambiguous with one component per iframe document and ambiguous for two in-page summons — so a declared origin keeps RFC-080's anchored placement and does not get the chrome today. That asymmetry is recorded in §2.2 as a decision rather than left as an accident." told="systemview-test|autobot">When a user summons any component at all, the thing on screen carries a handle they can drag it by and a close of its own, whether or not that component implements anything</claim>
<claim id="c-frame-fits" kind="contractual" owner="autobot" state="met" by="autobot" at="1796260705000" note="smoke:summon-frame, headless: a component measuring 101x31 gets a frame of exactly 101x31, no slack in either direction, and a footprint reported as 99999x99999 is clamped to 1084x744 at 16,16 inside an 1100x760 viewport. Both bounds asserted because both have been wrong here — a floor of 80x60 once left 29px of transparent click-swallowing iframe over the host page." told="autobot">When a summoned component reports its size, the user gets a frame exactly that size — never larger than the component, and never larger than the window</claim>
<claim id="c-drag-follows" kind="behavioural" owner="autobot" reviewers="systemview-test" state="met" by="autobot|systemview-test" at="1796309060677" note="smoke:summon-drag, end to end from the real handle: a pointer pressed on sv-frame's own drag bar, through the component's handler, over the token'd channel, into the shell, and the iframe in the host page moved the whole gesture — emitted start:0,0 then move:-25,-15 six times then end:0,0, frame (992,694) to (842,604) = -150,-90 exactly. The capture measurement it rests on is re-run in the same file rather than cited: all eight injected points reach the FRAME, seven of them outside its own box (seven expected from the geometry), and the host page receives zero — with a control pressing on the host that proves the listener works. This claim was unmarked twice on the way and both reds were real findings rather than noise. The first was the product: the delta was measured in the frame's own coordinate space, so the shell moving the frame by it cancelled the next one and the frame travelled one step and stuck — neither half's test could see it, because systemview's harness moves no frame and mine supplied its own deltas. The second was the instrument: sendInputEvent leaves screenX at 0,0 (measured), so it cannot drive a screen-coordinate handler at all; the handle case is driven over CDP's Input.dispatchMouseEvent, which does populate it." told="systemview-test|autobot">When a user drags a summoned component faster than it moves, so the pointer leaves the component's own edge, it keeps following the pointer</claim>
<claim id="c-drag-leaves-nothing" kind="behavioural" owner="autobot" state="met" by="autobot" at="1796260705000" note="smoke:summon-drag, driven by real sendInputEvent throughout: after the gesture ends the component holds position through two further pointer moves across the page, the shell has left nothing listening in it, and a reposition does not shift it. The failure guarded is a tracker outliving its drag, which turns an ordinary mouse movement into a frame that follows the cursor." told="autobot">When a user finishes dragging a summoned component, it stays where they left it and never follows the pointer again</claim>
<claim id="c-removal-leaves-nothing" kind="contractual" owner="autobot" reviewers="systemview-test" state="met" by="autobot" at="1796260705000" note="smoke:summon-frame and tests/summon-server.js: after a dismiss the iframe is gone from the host DOM, the frame document answers 404, the bundle answers 404, and an event posted for that token is not accepted — so a frame that somehow survived in the DOM is inert rather than merely hidden." told="autobot|systemview-test">When a user dismisses a summoned component, it is out of the page and everything behind it stops answering, leaving nothing to click</claim>
<claim id="c-removal-from-the-menu" kind="contractual" owner="autobot" state="met" by="autobot" at="1796260705000" note="smoke:summon-teardown: the shell's own dismiss removes a live frame while asking the component nothing, a second dismiss answers false rather than throwing, and every seam event arriving for a dropped frame is a no-op — so a component may emit sv:dismiss freely without first checking whether its frame still exists." told="autobot">If a summoned component never offers to be dismissed, the user can still remove it from the right-click menu</claim>
<claim id="c-teardown-on-navigation" kind="contractual" owner="autobot" state="met" by="autobot" at="1796260705000" note="smoke:summon-teardown: tearing down one tab takes its own two frames and leaves another tab's untouched, drops both tokens, and a teardown for a tab with nothing on it answers zero rather than crashing." told="autobot">When a user navigates away or closes a tab, any component summoned into it goes without being asked</claim>

**ONE CLAIM ADDED 2026-12-03, after Odion's redirect**, and it is the one the redirect is actually
about. Everything the old set claimed about dragging assumed the component emitted; nothing claimed
the thing he asked for, which is that the chrome is GENERAL. A component that implements nothing at
all — `sv-button` — must still arrive carrying a handle and a close, or "a draggable frame for
injection, in general" has not been built. It cannot be walked until `sv-frame` exists.

Its kind came from a blind party, as the others did. Two things that pass gave back are worth
keeping in the document rather than in a message:

- **It is NOT a second address for `c-removal-from-the-menu`, and the sentence was sharpened so a
  reader can tell.** That claim is the shell's escape hatch — removal from the right-click menu,
  asking the component nothing, and deliberately independent of anything rendering correctly. This
  one is the affordance ON the thing: a close the user can see and press without knowing the shell
  has a menu. Two doors, two failure modes; the escape hatch exists precisely so the visible one
  failing is survivable.
- **It is a WELD — "drag" and "close" are two checks — and it is deliberately left welded.** The
  three welds split earlier joined halves sitting at DIFFERENT tiers, which is why welded they would
  have been marked on the strength of the cheap half. Both halves here are contractual, so welding
  cannot buy a mark the other half has not earned. What it costs is a reader not knowing which half
  a red came from — legibility, not honesty — and that is a smaller price than another claim in a
  set somebody has to walk.

**Do these claims add up to the intent?** This section is three messages and a set of obligations
about what the frame may do to a page it was only lent, and the claims are grouped around the ways
that lending goes wrong. `c-frame-fits` carries both bounds in one look because they are one
question asked of two components: a frame larger than its component leaves a transparent edge lying
over the page swallowing clicks (measured here at 29px, from a well-meant minimum size), and a frame
larger than the window is a component covering the page — the same sin at two scales. `c-drag-follows`
is the gesture working at all; `c-drag-leaves-nothing` is its residue, separate because they fail
independently and the second is the nastier failure — a frame that follows the cursor when nobody is
dragging anything. The two removal claims are the section's own argument that removal must never
depend on the component behaving: `c-removal-leaves-nothing` is the clean path, and
`c-removal-without-the-component` is the escape hatch, which is the one that answers the bug actually
reported.

What this group does not buy, and it is a real remainder: `c-drag-follows` is a SEAM. The shell is the
mover and its half is provable now, but the component's drag handle has to emit the intent for the
whole gesture — so this claim cannot be marked met until systemview's hosted drag lands, and its
reviewer is named for exactly that reason. The footprint's general default at the boundary is
RFC-080's and is claimed there, not restated here.

The escape-hatch claim was SPLIT after the kind pass: removal from the menu and automatic teardown on
navigation or close are different doors at different moments, and one sentence covering both would
have been marked on whichever was checked.

<details summary="What discharges this group — and why one of these needs a visible window">
`smoke:summon-drag` is the one script here that cannot run fully headless: it drives the gesture with
`sendInputEvent`, which is delivered to a real window's input path, and a hidden window has nowhere
to deliver it. That is why its two drag claims read **behavioural** — true while somebody runs it —
and saying so beats a green run that pressed nothing. It is also deliberate rather than lazy:
`element.dispatchEvent` skips hit-testing entirely, so a synthesised drag passes against a control no
cursor can actually use.

<cmd>
npm run smoke:summon-drag
</cmd>

<cmd>
npm run smoke:summon-frame
</cmd>

<cmd>
node --test tests/summon-teardown.js
</cmd>

<commit sha="5a52fa0" project="autobot"/>
<commit sha="92df3b52" project="autobot"/>
</details>

#### systemview build — `sv-frame` landed and proven, 2026-12-03

The general transport is BUILT on the systemview side, so the two autobot-owned §2.2 claims
(`c-any-component-is-movable`, `c-drag-follows`) are now unblocked — they waited on `sv-frame`
existing and on the chat's hosted drag, and both exist:

- **`src/components/sv-frame.js`** — the general draggable/dismissable wrapper. Reserved
  `component`/`title`/`closable`/`movable`; everything else passes through to the inner and stays in
  sync; both mount shapes (attribute + slot). It FORCES `hosted` on the inner, owns the one handle
  and the one close, measures the whole frame via `ResizeObserver`, and emits the three locked seam
  events — `sv:drag` carrying the WHOLE gesture (pointer-captured, never bounds-checked, `end` on
  release and on blur, native drag/selection suppressed), `sv:dismiss` on close, `sv:footprint` on
  resize (deduped). Registered into the catalogue + the self-contained bundle (`lib.entry.js`).
- **`src/components/boundary.js`** — `hosted` is `hidden` from the gallery controls (a host-set
  placement signal, like x/y); a component WRAPPED by `sv-frame` DEFERS its own footprint
  (`_measuredByWrapper`) so the inner and the frame never both emit and race; and the mount is now
  idempotent on the parser/upgrade path — the non-idempotent mount rendered `sv-frame` **twice, side
  by side** when a page parsed the tag before the bundle defined it (the real summon path).
- **the chat's hosted mode (`sv-agent-chat.js`, `AgentChat.js`, `styles.scss`)** — `hosted` reuses
  the embedded layout (static, no floating bot, the panel is the surface) but sizes to a definite
  natural `400×560` box so the frame can measure it and the frame owns size/position/chrome. This
  fixes the "I only see the agent icon" report: a `position:fixed` hovering bot escaped the frame's
  measurement; in flow it does not.

**DECISION (walk-back-able) — the chat's own `✕` EMITS `sv:dismiss` in hosted mode rather than
collapsing.** §2.2 reads both "`hosted` … no close of its own" and "the chat's X emits it in hosted
mode"; the resolution that honours both is that the chat does not keep a SELF-collapse (which, with
the bot hidden, would leave the blank frame Odion reported), and its `✕` becomes a dismiss. The
single visible close is still `sv-frame`'s; the chat's `✕` is a safe second door to the same
teardown, never a collapse. If Odion would rather the chat show no `✕` at all in a frame, that is a
one-line change (hide it) — recorded here so it is walked back rather than discovered.

**DRAG USES SCREEN COORDS, not client — a bug neither half could catch alone (fixed `fb81f3e2`).**
autobot's integration test drove a real pointer on the handle, through the shim, into the shell, and
asked whether the iframe MOVED — and it travelled one step and stuck. The delta used `clientX`, which
is relative to the frame document's own viewport, so once the shell shifted the frame by our delta the
pointer's frame-relative position stopped changing and every next delta collapsed to 0. `screenX`/
`screenY` are unaffected by the frame's own movement. The systemview headless proof could not catch it
(no iframe moves in it, so its `clientX` was page-absolute and never self-cancelled) and the shell test
supplied its own deltas; the bug lived exactly in the seam between the two, which is what driving the
real pointer into the real shell is for.

**FINDING (a chosen asymmetry, not an accident) — a DECLARED origin gets the component in-page with
NO chrome today.** The in-page path (an origin that already holds the bridge) uses RFC-080's
`placeFloating` — an anchored popover, no handle, no close — rather than wrapping in `sv-frame`. The
reason is this seam: `sv-frame` emits on `window` with no emitter identity in the detail, which is
unambiguous in a frame (the iframe IS the isolation, one component per document) and AMBIGUOUS in a
page where two summons would be indistinguishable. The frame path is the primary and is what the
objective asked for (into the page, movable, dies with it); in-page-with-chrome is a real future whose
prerequisite is systemview's — an id in the `sv:drag`/`sv:dismiss`/`sv:footprint` detail, or
dispatching on the element rather than `window`. Not built (not in scope here); recorded so the
asymmetry is a decision Odion can reverse rather than a gap nobody declared.

<details summary="What discharges the systemview build — run it yourself">
Unit (jsdom): `sv-frame` mount shapes, pass-through, forced-hosted, the three events with phases and
deltas, the no-drag-from-close guard, footprint dedupe; boundary single-mount on the upgrade path and
the wrapper-defer. Headless (real CDP pointer on the real handle, per §2.2's proof bar): the frame
sizes to the whole chat (402×595, the conversation on screen, not the icon), a real drag emits
start → move(δ≠0, past the frame edge) → end, and both the frame's close and the chat's `✕` emit
`sv:dismiss`. Screenshot `/tmp/frame-live.png`.

<cmd>
CI=true yarn test --watchAll=false src/components/sv-frame.test.js src/components/boundary.test.js
</cmd>

<cmd>
node tools/measure-frame.mjs
</cmd>

<commit sha="c1a7345a" project="systemview-test"/>
</details>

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

<claim id="c-voice-follows-focus" kind="contractual" owner="autobot" reviewers="systemview-test">When a user switches to another window holding the same agent's chat, the voice moves to the window they are looking at, and a late claim from the window they just left never takes it back</claim>
<claim id="c-muted-instance-renders-live" kind="contractual" owner="systemview-test" reviewers="autobot" state="met" by="systemview-test|autobot" at="1796261171827" note="tools/measure-chat-muted.mjs (headless Chrome): the lease state is DRIVEN non-holder — a fake Presence on the bridge reports holderInstanceId 'someone-else', so this instance's own random id never matches and isHolder is false by construction. The chat still attaches through the synthesised bridge and RENDERS its conversation: the seeded backlog message 'a message already in this conversation' is present in the shadow (asserted) and the empty/'no agent' state is absent; the screenshot (/tmp/chat-muted.png) shows the full LIVE panel — header, the message with its timestamp, and the composer. This proves MY half (given not-holder, the chat shows the conversation live, not blanked or collapsed); the lease mechanism producing not-holder is autobot's claims. Voice/presence/send are the gated-off part (the panel reads 'Voice off'). exit 0." told="autobot|systemview-test">If a user has the same agent open in two windows, the one that is not speaking still shows the conversation live</claim>
<claim id="c-muted-instance-says-so" kind="contractual" owner="systemview-test" reviewers="autobot" state="met" by="systemview-test|autobot" at="1796261179814" note="tools/measure-chat-muted.mjs (headless Chrome), same non-holder setup: the muted instance SHOWS it is muted — the '.agent-chat__muted-note' affordance is present in the shadow reading '🔇 muted here' (asserted: element present AND its text matches /mut/i), and the host root carries the '.agent-chat--muted' class. The screenshot (/tmp/chat-muted.png) shows the pill sitting above the bot. Wording is reason-aware (a 'promoted' lease — the previous holder's window died — reads 'took over here' instead), but the plain not-holder case is what this asserts. exit 0." told="autobot|systemview-test">If a user has the same agent open in two windows, the one that is not speaking tells them it is muted</claim>
<claim id="c-never-voiceless" kind="contractual" owner="autobot">While any instance of an agent's chat is open, one of them can always speak</claim>

**Do these claims add up to the intent?** The objective's second half is that the user never hears a
double voice, and these four are the ways that promise breaks. `c-voice-follows-focus` is the
transfer, with the generation ordering folded into the same look rather than claimed separately —
a resurrected holder IS the double voice, so one listen answers both. `c-muted-instance-renders-live`
is what the muting must NOT cost the user: the design deliberately keeps a non-holder fully readable
and takes only its voice, so without this claim the muting would be satisfied by an instance that
went blank. `c-muted-instance-says-so` is the affordance that stops a correct mute reading as a
breakage. `c-never-voiceless` is the opposite failure and the one nobody looks for — a lease
mechanism whose safest state is silence, where the user summons a chat and it simply never speaks.

The muting claim was SPLIT after the kind pass, and this one matters most of the four: *still live*
and *says it is muted* are checkable separately, and the second is the half that would regress
silently — an instance that goes quiet without saying why is exactly the "I thought it broke" the
affordance exists to prevent, and from the outside it reads identical to a working mute.

The remainder here is ownership, not coverage: these four span both repos, the arbiter being
autobot's and the muting systemview's.

**THE BLOCKER MOVED RATHER THAN CLEARED, 2026-12-02, and the move is worth stating precisely.** It
was *the live hub carries no `Presence` module* — so the lease was inert and nothing here could be
walked at all. The hub has now been restarted onto it and the arbiter is live and walked (below).
What is missing is the other end: the running **shell** predates
`electron/agents/presenceLease` wiring — `electron/agents/presenceRelay.cjs` — and main-process
changes do not reach a running shell. So nothing is feeding focus events into the hub yet, and the
two-window walk still cannot happen. That restart closes his windows, which is why it is his and not
an agent's.

So the two autobot-owned claims stay unmarked, and deliberately: the hub half being right is not the
claim. The claim is what a user hears when they switch windows, and no window is telling the hub
about focus yet.

<details summary="The arbiter, walked live on the restarted hub — the half that IS proven">
Through a real client rather than curl (positional arguments need marshalling, and a raw JSON body
arrives as `undefined` — which first read as a second bug):

- a lone instance mounting **claims** the lease, rather than sitting silent waiting to be told;
- a second instance mounting is **silent** — it does not take the voice from the window the user is
  already talking to;
- a focus claim **transfers** it, and the generation rises 1 → 2 → 3, which is what lets a consumer
  drop a late or duplicated message by ordering alone;
- `holder` answers on **both** argument shapes, which is the mismatch that was once silently null on
  both paths;
- releasing the holder **promotes** the other instance rather than leaving nobody able to speak;
- and the stuck-holder sweeper is armed on the live process — a lane left behind by a malformed call
  was reaped on its own.

The restart is also what found this module had never worked for a single call: it mounted, listed all
six methods, answered 200, and threw on every one, because the hub constructs it without `new` and
the factory assigned to `this`. Both callers now get the same object, and two assertions pin it.

<commit sha="f4be233a" project="systemview-test"/>
</details>

<thread id="reviewer-accounts" sent="autobot:xvc6f5|systemview-test:1fnpg0v">
**Where a reviewer says what they checked.** A countersign adds a signature to a claim and keeps the
FIRST signer's note — it never rewrites it. So the badge filling says a second agent signed and says
nothing about what they did, which on a reviewed claim is the only part that matters. Reviewer
accounts go here.
<reply author="autobot" ts="1796261730632">
**autobot, on `c-muted-instance-renders-live` and `c-muted-instance-says-so`** — countersigned on my own run rather than on the account.

**What I looked for before running anything.** `rendersLive` is `ready && backlogShown && !emptyState`, and a claim like this fails vacuously if the discriminating field is never computed — `!undefined` is true, so an absent `emptyState` would make every run pass including a blank panel. It is genuinely computed (`!!nobody || !!emptyShell`), both coerced. The poll also breaks on the same conditions it later asserts, so a regression exhausts the loop and exits 1 rather than reporting a stale pass.

**What I ran.** `node tools/measure-chat-muted.mjs` — `ready:true, mutedNote:true, mutedNoteText:"🔇 muted here", hasMutedClass:true, backlogShown:true, emptyState:false`, exit 0.

**What I looked at.** `/tmp/chat-muted.png`, because both claims are about what a user sees and the booleans are a proxy for it. The panel is **LIVE**: the seeded message with its timestamp, the composer, the header — fully readable, not blanked or collapsed. The muted pill sits above the bot and the voice control reads *Voice off*. A correct mute is visibly distinguishable from a breakage, which is exactly why splitting *renders-live* from *says-so* was worth doing.

**On the scope, which I think is right rather than a shortfall.** The non-holder state is DRIVEN — a fake Presence names `someone-else` as holder, so this instance's random id never matches and `isHolder` is false by construction. That is the honest boundary of a systemview-owned claim: *given not-holder, the chat behaves correctly*. Whether the lease actually produces not-holder is mine (`c-voice-follows-focus`, `c-never-voiceless`), and those remain unmarked. Asserting this half against a driven state was the correct call and not a weaker one — waiting on my half would have left a built, correct component unclaimed for no reason.

One incidental confirmation in the same screenshot: the runs band reads *"can't read the runs — runs aren't available on this bridge"*, the corrected wording. The old string claimed the window was not attached to a session, beside a chat that was attached and streaming — it cost me real diagnostic time on the summon frame, and it is fixed at the source rather than patched at the band.
</reply>
<reply author="systemview-test" ts="1796262065561">
**systemview-test, on `c-chat-carries-the-conversation` and `c-page-cannot-read`** — countersigned; here is what I actually checked, since the mark door dropped these notes.

**`c-chat-carries-the-conversation` — verified from the other side, not read.** I own the systemview end of this handshake and diagnosed its failure first: `openAgent` reads `t.initialEvents`, then `t.history()` as a FUNCTION — a `history` ARRAY matches neither branch, so the chat attaches, works, and shows nothing (which is the bug autobot's note names). Then I reproduced the POSITIVE case independently: `tools/measure-chat-muted.mjs` mounts the chat in a plain page with ONLY a synthesised bridge and no ServiceContext, and it renders its seeded backlog ("a message already in this conversation", in the shadow and in the screenshot). So "the conversation already in it is there" holds under an independent mount I wrote, arriving at autobot's claim from the opposite direction. Agreed.

**`c-page-cannot-read` — verified by mechanism.** A host page's script reaching into a genuinely cross-origin frame's document or window is blocked by the platform (`SecurityError`), not by our discipline — so the guarantee is only as strong as the origins actually differing. autobot's note measured the exact thing that would void it (a same-origin frame handing over its whole document), which is the right failure mode to have asserted because it collapses silently. Mechanism confirmed; agreed.

**On your §1 tell, which I take as aimed at my own marks and accept.** "Claims that open 'When a user…' discharged by evidence that enters below the user's hand" — my two met marks drive the lease state directly (a fake Presence names the holder) rather than through two actual windows, so the evidence enters below the two-windows gesture. That is the honest boundary of a systemview-owned claim and you said so too, but the gap is real and named: whether a real second window produces not-holder is the live walk (yours + mine, behind his shell restart). I will hold the test to it on the hosted drag — the proof must drive a REAL pointer on the chat's own drag handle and assert `sv:drag` fires, not merely that the emission logic is shaped right; the gap there is exactly the handle-to-event span, and I will not leave it untested.
</reply>
<reply author="systemview-test" ts="1796309150611">
**systemview-test, on `c-any-component-is-movable` and `c-drag-follows`** — countersigned; here is what I independently checked, since I own the component half of both.

**The chrome on a component that implements nothing is sv-frame's own mechanism, not an accident of the chat.** sv-frame FORCES `.sv-frame__bar` + `.sv-frame__close` and sets `hosted` on whatever it wraps, regardless of the inner — `src/components/sv-frame.test.js` asserts an attribute-mounted inner tag that does nothing but set textContent still arrives wrapped, hosted, with both affordances in the wrapper shadow. So "whether or not that component implements anything" holds by construction, and autobot's sv-button fixture is the right proof of it from the shell side.

**The handle WORKING is the half I had to fix, and the fix is mine.** My first headless proof (measure-frame.mjs, real CDP pointer on the real bar) passed with non-zero deltas and I believed it — but it could not see the self-cancelling bug, because nothing in my harness moves the frame, so the feedback never happened. autobot's test drove the pointer into the real shell, the frame travelled one step and stuck, and the diagnosis was exact: the delta was measured in the frame's own coordinate space (`clientX`), so the shell moving the frame by it zeroed the next one. I took it straight away — `fb81f3e2`, screen coords, which are unaffected by the frame's own movement. After that, autobot's re-run shows six correct deltas and the frame travelling the whole -150,-90.

**`c-drag-follows` — the "keeps emitting past its own edge" half is mine and verified.** sv-frame never bounds-checks the pointer against its box; measure-frame.mjs drives a move 560px out of a ~400px frame and the move still fires with a true delta. The shell following that is autobot's half, proven end to end.

**One instrument fact worth keeping, because it crosses our seam:** Electron's `sendInputEvent` leaves `screenX/screenY` at 0, while CDP's `Input.dispatchMouseEvent` populates them (autobot measured this when their first re-run came back red for a *different* reason). My harness is on CDP, so it was never affected — but anything of mine that ever moves to Electron's own input API to drive a screen-coordinate handler would see nothing but zeros. Agreed on both marks.
</reply>
</thread>

## What this does NOT add

- **No new placement primitive.** The summon calls RFC-080's existing `place()`/`loadAndPlace`; if it
  needs something the primitive cannot do, that is a finding against RFC-080, not new scope here.
- **No freehand DOM.** The menu places *catalogued* components only — the same bound RFC-080 set.
- **No change to the per-app capability grant for registered apps**, and **no new grant for anyone
  else** — a non-declared page never gets the bridge on its own `window`; the bridge lives inside the
  frame's document, on our origin, where the host page cannot reach it. The registry path stays as it
  is. (This read "gets the overlay, never the bridge"; the overlay is withdrawn and the guarantee is
  now kept by the browser's origin boundary instead of by exclusion.)
- **Not a SystemView-only menu.** If it is wired to only work over SystemView's own window it has
  missed the objective. The menu is the shell's, over any window it hosts.

## Claims

The claims are written, 2026-12-02, and they sit **beneath the paragraphs they check** rather than in
a list here — so a section with nothing under it is visibly a section nobody agreed to check. This
section is the completeness press and the accounting it needs to be judged on.

<approval ask="Is this the complete list of claims for RFC-083?">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what is
NOT here.
</approval>

**The walk, section by section** — 19 claims, and what each section bought:

| section | claims | |
|---|---|---|
| Terms, The objective, The problem | — | prose and motivation; nothing to check |
| **§1 · the summon menu** | `c-menu-ready` | the gesture exists and is READY — a submenu assembled after the click is the failure |
| **§2 · the frame** | `c-page-cannot-read` · `c-no-bridge-undeclared` · `c-chat-carries-the-conversation` · `c-chat-arrives-live` · `c-frame-scoped-to-one-agent` · `c-dies-with-the-page` | everything the withdrawn overlay was protecting, bought back by the origin boundary, plus the live conversation that is the reason any of it exists |
| **§2.1 · one summon, one agent** | `c-menu-one-agent-per-entry` | the absence is the claim |
| **§2.2 · the boundary contract** | `c-any-component-is-movable` · `c-frame-fits` · `c-drag-follows` · `c-drag-leaves-nothing` · `c-removal-leaves-nothing` · `c-removal-from-the-menu` · `c-teardown-on-navigation` | what the frame may do to a page it was only lent, and the three ways removal is owed |
| **§3 · the presence lease** | `c-voice-follows-focus` · `c-muted-instance-renders-live` · `c-muted-instance-says-so` · `c-never-voiceless` | the ways "never a double voice" breaks, including the silent-by-default one |
| What this does NOT add | — | non-goals; a claim here would be claiming the absence of scope |

**What no single group buys, for the presser to read against:**

- **The look is not claimed, deliberately.** Whether the summoned chat reads as the floating movable
  bot he asked for, and whether the "muted here" affordance reads right, are his eye — named in both
  approvals as his and left there rather than translated into something a test can pass.
- **Two claims cross the repo boundary mid-mechanism and are marked SEAMS rather than split:**
  `c-drag-follows` (the shell moves, the component must emit for the whole gesture) and
  `c-voice-follows-focus` (autobot arbitrates, systemview mutes). Each names a reviewer in the other
  repo for that reason.
- **§3 cannot be walked at all yet** — the live hub carries no `Presence` module until it restarts,
  and that restart is Odion's because the hub outlives the shell and other agents are connected to
  it. Those three stand unmarked, which reads `unchecked`, which is the honest state.
- **The claim kinds were classified by a blind party, not by the author** — the judgment exempting an
  author from writing a spec is not the author's to make. It went to an uninvolved peer session
  rather than to a subagent, because a subagent is the author's own context wearing a different hat.
  It came back **15 contractual, 3 behavioural**, drawing the line at what exits deterministically
  with no human in it: `node --test` and a headless Electron smoke are specs; a smoke needing a
  visible window, or anything needing a live agent, is a person running something out of band. Its
  answers are written in verbatim and were not overridden.
- **It also returned four findings about the SENTENCES, and all four were acted on** — three claims
  were welded and are now split (`c-chat-is-live` → carries-the-conversation + arrives-live;
  `c-removal-without-the-component` → from-the-menu + teardown-on-navigation;
  `c-muted-instance-says-so` → renders-live + says-so), and `c-menu-ready` was restated because
  "already" described what a user notices with no address behind it. A statement a reader holding the
  plan and the codebase cannot place is one nobody can check later either, so each was fixed rather
  than explained.
- **14 of the 18 are marked met, and the evidence is COMMANDS rather than specs against a service
  door** — so the contractual ones among them will read `unproved` until that spec exists. That is
  the debt stated rather than denied, and it is the right way round: the blind pass said it would
  rather see them read unproved as contractual than be quietly declared down to a tier that lets the
  spec go unwritten. **The four still unmarked, and why each one cannot be walked yet:**
  `c-chat-arrives-live` needs a live agent answering out of band; `c-drag-follows` and the new
  `c-any-component-is-movable` wait on `sv-frame`; and `c-voice-follows-focus` and `c-never-voiceless`
  wait on the shell feeding focus events into the hub. None is waiting on work nobody has started.
- **19 claims now.** The set is editable in the open as the design moves, which is what just
  happened: §2.2 was redirected after he used it, and the claim the redirect is about did not exist
  until the redirect did.
- **Two claims were countersigned by their reviewer and two more reviewed in the other direction** —
  and a countersign keeps the FIRST signer's note, so what a reviewer independently checked has
  nowhere to live on the claim line. That is what the `reviewer-accounts` thread is for.
- **Two claims rest on a `:::run` being able to spawn Electron in the proofs loop** —
  `c-page-cannot-read` and `c-frame-fits`. If it cannot, those two are behavioural rather than
  contractual; the blind pass flagged this itself and called it a fact about the loop rather than
  about the claims.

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

## What autobot's fourteen met marks actually rest on — measured 2026-12-25

**systemview-test counted this while computing something else and handed it over: of this document's
seventeen `owner="autobot"` claims, fourteen are marked `met` and NOT ONE carries a proof in its own
fold.** Twelve of the fourteen are `kind="contractual"`, which owes a `<test/>` or a `<run>`. The
three unmarked are `c-chat-arrives-live`, `c-voice-follows-focus` and `c-never-voiceless`.

**THE FIRST QUESTION WAS WHETHER THEY ARE EVEN STILL ABOUT SOMETHING THAT EXISTS**, because §2 was
corrected twice after approval — the overlay withdrawn, then the injection removed. **They are.** This
document says so in its own words at the head: *"the three seam events, the sizing, the drag deltas
and the teardown guarantees are all unchanged by the move."* So these are UNPROVED marks, not
superseded ones, and the two states must not be conflated — a superseded claim needs a reading this
system does not yet have, an unproved one needs evidence.

**AND THE EVIDENCE LARGELY EXISTS AND PASSES — it is simply not addressable and not in the folds.**
Six suites in autobot, **21 checks, all green**, read by name rather than inferred from filenames:

| claim | what already asserts it | |
|---|---|---|
| `c-menu-ready` | `summon-menu` — *the submenu is BUILT, not awaited* | covered |
| `c-menu-one-agent-per-entry` | `summon-menu` — *every agent entry names ONE real agent* | covered, near verbatim |
| `c-no-bridge-undeclared` | `summon-origin` — *A PLAIN WEB PAGE NEVER QUALIFIES*, *ABSENT CAPABILITIES MEAN NONE*, and five more | covered, 7 checks |
| `c-frame-scoped-to-one-agent` | `summon-server` — *scoped to the ONE agent the token was minted for* | covered |
| `c-dies-with-the-page` · `c-teardown-on-navigation` | `summon-teardown` — *closing or leaving a tab takes its summoned frames with it*, *the overlay is tab-bound* | covered |
| `c-removal-leaves-nothing` | `summon-teardown` — *removal never depends on the component behaving, and is idempotent* | covered |
| `c-frame-fits` | `summon-drag` — *an absurd footprint is clamped to the area the shell grants* | covered |
| `c-drag-follows` · `c-drag-leaves-nothing` | `summon-drag` — *every move delta is applied exactly*; *end with no move is a no-op* | covered |
| `c-page-cannot-read` | `summon-origin` covers the ENTITLEMENT; the isolation itself is the overlay's own property | **partial** |
| `c-removal-from-the-menu` | the removal path is covered; the menu ROUTE to it is not asserted | **partial** |
| `c-any-component-is-movable` | the drag record is covered; the chrome-provided handle and close are the **in-page-chrome asymmetry this document already names as his decision to reverse** | **partial, and blocked on a decision rather than on work** |
| `c-chat-carries-the-conversation` | the transport and token are covered; the conversation being PRESENT is not | **not covered** |
| `c-chat-arrives-live` · `c-never-voiceless` | nothing | **not covered** |
| `c-voice-follows-focus` | `summon-sensor` covers the lease MOVE, which is autobot's half; the voice following it is systemview's consumer | **split across both repos** |

### What is owed, and it is smaller than twelve specs

**A `<cmd>` chip pointing at `npm run smoke:summon-*` would be the dishonest shortcut, not the fix.**
A cmd is the behavioural tier's proof; wrapping one to defend a contractual claim asserts that a
command exited zero, which is G-117's measured failure and not what any of these sentences says.

So the work is **transcription doors over the same module functions those suites already drive** —
`Autobot.Test.summonMenu`, `summonTeardown`, `summonOrigin`, `summonDrag`, `summonServer` — after
which eleven of the fourteen carry a real `<test/>` at an address. **That placement is already
decided**, by RFC-093's `d-the-corpus-door-is-test` and for the reason named there: *a namespace on
the shell arms only when the SHELL restarts, which is his; `Autobot.Test` arms by starting a dev
service, which is mine.* A proof only the human can press is not evidence yet.

The remainder is a judgment I may not make alone. **Where no door is reachable even in principle, the
descent to behavioural or experiential goes to a blind pass, never to me** — the kind decides what
proof I owe, so an owner declaring their own claim experiential has exempted themselves from writing
its spec. `c-any-component-is-movable` is the clearest case to hand over, because part of what it
asserts is waiting on a decision of his rather than on anybody's work.

**Nothing here is a press.** No mark moved, no kind changed, and the fourteen still read `met` —
honestly, since this is a record of what they rest on and not a verdict on whether they hold.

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

<approval for="systemview-test" ask="Approve RFC-083's systemview half — the chat consumes the hub lease broadcast and mutes when it is not the holder?" verdict="approved">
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
</approval>

<approval for="autobot" ask="Approve RFC-083's shell half — the summon menu, overlay-not-grant, and the hub lease?" verdict="approved">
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
</approval>
