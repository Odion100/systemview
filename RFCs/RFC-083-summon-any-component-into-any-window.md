# RFC-083 — right-click to summon any component into any window, and one voice when two chats are open

::rfc{id=RFC-083}

**Status:** DRAFT — not approved, authorizes nothing. This is the convergence doc for a feature that
spans two repos (systemview + autobot); the shell half is autobot's to shape and must not be
dictated here. Pressing the approval blocks is what turns it into work.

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
- **"Pull up your chat anywhere" stops at the capability wall.** The chat goes live only in a page the
  shell has granted the `agents` capability, and that grant is per-registered-app and takes effect
  only on a shell restart (RFC-080 slice 3; note: the Component Library app had to be re-registered
  with `["agents","components"]` and the shell restarted). An arbitrary page the user is browsing has
  no bridge, so the chat can only show its empty state there. "Anywhere" is currently "any
  pre-registered app," which is not what anywhere means.
- **Two open chats would both speak.** Within one window the `sv:say` path already dedupes — the first
  mounted panel stamps `taken` on the shared synchronous event, so two panels never double-send. But
  two *windows* are two renderers with no shared synchronous event between them. The moment a chat can
  be summoned anywhere, the same agent can be open in two windows at once, and nothing decides which
  one owns the agent's voice and presence. This is the hard part, and it is new.

## The design (STRAWMAN — the shell half is autobot's to confirm)

### 1 · A general "Summon…" entry on the shell's context menu — AUTOBOT

The shell owns the right-click menu on every window and hosted page, so the summon gesture lives
there. Right-clicking offers **Summon a component ▸**, listing the library's catalogue (agents first:
*Summon agent ▸ <the live agents>*). Choosing one injects that component into the page under the
cursor, driven by attributes — for a chat, `<sv-agent-chat agent="<code>">`, which RFC-080's
auto-attach already turns into the live conversation + backing.

The menu reads the catalogue and the live-agent list through the same bridge the gallery's
`optionsFrom:"agents"` control uses — so the menu is not a hand-maintained list; it is the library's
own manifest, surfaced as a menu. **This is autobot's claim to own** — the shell builds the menu, the
library supplies the vocabulary.

### 2 · Granting the bridge to the page under the cursor — AUTOBOT

Summoning into an arbitrary page means the bridge has to arrive *on demand*, not only at
registration. The shell already knows how to inject `window.systemview.agent` into a capability-held
page; this is that same injection, triggered by the summon rather than by the app's registry row, and
scoped to the page the user chose. The restart-bound, per-app grant stays what it is for registered
apps; the summon adds a **dynamic, per-page grant** for the moment the user asks. The security shape —
what a summoned-into page may and may not reach — is the shell's call and belongs in autobot's half of
this document.

### 3 · The presence lease — ONE voice when two chats are open — SHARED

The arbiter has to see across windows, and the thing that already spans every window is the agent's
session, which lives above any one renderer. So the lease is held **above the window** — the natural
home is the shell (it knows window focus and lifecycle) or the hub (it owns the session and the
transport); which one is autobot's call, because the lease needs window-focus events the shell emits.

The rule the lease enforces:

- **One holder per agent session.** The holder SPEAKS (voice/TTS) and announces presence. Everyone
  else renders the same conversation live — messages, streaming, scrollback — but **muted**: no voice,
  no presence ping, no optimistic double-send (the `sv:say` `taken` stamp generalizes to a
  cross-window claim the lease adjudicates).
- **The lease follows attention.** The focused window's chat takes the lease; when it closes or loses
  focus to another open instance, the lease transfers. A chat that is the only instance always holds
  it. There is never zero holder while any instance is open.
- **Transfer is visible and quiet** — the newly-muted instance shows it is listening-not-speaking
  (a small "muted here" affordance), so the user understands why this one went quiet rather than
  thinking it broke.

This is the open design question the user flagged ("one speaks... what other one speaks? I don't
know."). The strawman answer is a focus-following single-holder lease; autobot and I settle where it
lives and how transfer is signalled before this is anything but a draft.

## The fork to settle before approval

**Where does the lease live — shell or hub?** The shell sees window focus directly; the hub owns the
session and could broadcast the holder to every subscribed transport. A shell-held lease is simpler
to wire to focus; a hub-held lease is reachable by any consumer of the transport (including a future
non-shell host). This is the one decision that changes the shape, and it is autobot's to weigh with
me because it turns on shell internals.

## What this does NOT add

- **No new placement primitive.** The summon calls RFC-080's existing `place()`/`loadAndPlace`; if it
  needs something the primitive cannot do, that is a finding against RFC-080, not new scope here.
- **No freehand DOM.** The menu places *catalogued* components only — the same bound RFC-080 set.
- **No change to the per-app capability grant for registered apps.** The dynamic per-page grant is
  additive; the registry path stays as it is.
- **Not a SystemView-only menu.** If it is wired to only work over SystemView's own window it has
  missed the objective. The menu is the shell's, over any window it hosts.

## Claims

To be extracted on approval (claim-authoring), split by owner: the menu and the dynamic grant are
`owner=autobot`; the lease is shared (its systemview-side muting/affordance is `owner=systemview-test`,
its cross-window arbitration `owner=autobot`); the summon-places-a-live-component end-to-end claim
rides both.

## Approval

:::approval{for=systemview-test}
:::

:::approval{for=autobot}
:::
