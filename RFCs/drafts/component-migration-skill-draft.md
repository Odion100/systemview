<!-- DRAFT of the `component-migration` skill (RFC-080). NOT a live skill — a skill must be created
THROUGH THE SYSTEM (definitions.createSkill / "+ new skill" on the agent profile), never hand-written
into ~/.claude/skills (skill-authoring §2). This file is the lean draft to create from, plus the eval
sets, so the create-through-the-system + 6-pass trigger eval + behaviour eval loop is teed up. -->

# DRAFT — component-migration skill

## Description (the trigger — ≤1024 chars, pushy, what + when)

Convert an existing SystemView organism into a library component (RFC-080) that runs in ANY host —
another window, a built-in app, an injected page, an OS panel — not only the window that raised it.
Use when migrating a surface into `src/components/` (`<sv-*>` behind the boundary), when a component
works in SystemView's own window but breaks elsewhere (invisible, unstyled, can't drag, panels off
screen, controls dead), when "componentize X", "make X run anywhere", or "move X into the library".
The outcome is a `<sv-*>` whose FULL behaviour is proven in the gallery by a headless conformance
probe. Do NOT use it to author the library boundary itself, to build the gallery surface, or to write
a brand-new component from nothing (that is ordinary component work) — this is MIGRATING an existing
organism and proving it travels.

## Executing this skill
<!-- the verbatim execution section (skill-authoring §8), source "skill:component-migration" -->

## 1 · Wrap the organism behind the boundary, with a manifest

Register it as a custom element via `defineReactComponent("sv-x", Component, { props, styles })`. Declare
the driveable inputs ONCE in `props` (the manifest) — type/default/options/label — because that one
source feeds the gallery controls, the `::component` directive, and the build-and-place verb; declared
three places, they drift. `context("the component contract and the props manifest")`.

## 2 · Source functionality through the transport SEAM, never host globals

The reason a surface can't leave its window is it reaches into the host's globals. Find every such
reach and route it through the object the component is HANDED: a transport, a service value, the shell
bridge (`window.systemview.agent`, granted per-app). Guard absence (`SystemViewService || {}`) so a
host that supplies less still renders. A component whose data comes through a seam travels; one that
reads `window.*` directly does not.

## 3 · Put LOAD-BEARING LAYOUT INLINE, not in the stylesheet

A foreign-host shadow root can LOSE a stylesheet rule that wins in the app's own document — measured:
`.agent-chat{position:fixed}` was injected into the shadow yet computed `static`, collapsing a floating
element to in-flow full width and killing its drag, buttons and click-to-open at once. Set position
(and any layout the component's behaviour depends on) in the inline `style`, where it cannot be
overridden. Inline is a no-op where the stylesheet already won; the fix where it didn't.

## 4 · Sync every prop that can change after mount to its derived state

A `useState` initialised from a prop runs its initialiser ONCE — flip the prop live and the state is
stale. Measured: `open` initialised from `embedded` left the surface blank when `embedded` was toggled
on after mount. For each prop a host can change (a gallery control, a re-pointed slot), add
`useEffect(() => { if (prop) setDerived(...) }, [prop])`.

## 5 · Let the HOST place the component; respect its own layout design

A surface tuned to pin at one window's corner opens its anchored UI off-screen elsewhere. Accept a
host-seeded position (a `seedPos` used only when there is no saved one; the window keeps its default)
and have the host set it (`x`/`y` attrs; the gallery places the bot at the stage top before mount).
Fix VISIBILITY by positioning with room — NOT by changing the component's own layout rules (panels
open downward by deliberate design; do not flip them).

## 6 · Prove it in the gallery with a headless conformance probe — measure CONTENT, not boxes

Write a probe per behaviour under `tools/` on the `measure-chat-*.mjs` pattern: serve `gallery/` +
`components.build/` in headless Chrome with a fake bridge injected
(`Page.addScriptToEvaluateOnNewDocument`), drive the REAL control with `Input.dispatchMouseEvent`
(drag, click a button), assert the outcome AND capture a screenshot you then `Read`. Assert the thing
is VISIBLE and on-screen (`getBoundingClientRect` returns dims for off-screen/empty nodes — "the box
fills" passed over a blank surface once), and that host-coupled helpers DEGRADE (return null) rather
than throw. Your headless browser is an instrument, not the product — confirm against the real window
where it matters (`context("a fault only my headless browser can reach")`). Each probe exits non-zero
until green; `yarn build:components` then run it.

## 7 · Verify, commit per fix, swap the running usage

`yarn verify` (the window must still build + pass — the organism still renders in its own window). Commit
each fix tracing to its probe, push. Then migrate the running usage organism-by-organism — never a flag
day (RFC-080 slice 7).

## Done when
Every behaviour the organism has in its own window has a gallery probe that is green; `yarn verify` is
clean; the running usage is swapped or the swap is the next recorded slice.

---

## Trigger eval queries (≥10 each way, concrete objects, his voice)
POSITIVE:
- migrate the agent chat into the component library so it runs anywhere
- the board panel works in the window but breaks in the gallery — componentize it
- move the terminal organism into src/components as an sv- element
- make the documents panel run in another window, not just this one
- componentize the dashboard so it can be placed in an app
- the report viewer only works in the window that raised it — make it travel
- wrap AgentProfile as a library component and prove it in the gallery
- turn the codebase nav into an sv- component that runs in an injected page
- the chat drags in the window but not in the gallery — fix the migration
- pull the stage organism into the library so it runs in an OS panel
NEGATIVE (near-misses):
- build the gallery's three-pane browser surface
- author the shadow boundary / defineReactComponent in boundary.js
- write a brand-new sv-badge component from scratch
- add a knob to the gallery's properties panel
- the chat's conversation feed drops a message — fix the bug
- publish systemview-plugin to npm
- write the RFC for the component library
- review the gallery diff for correctness

## Behaviour eval prompts (2–3 real jobs, run vs no-skill baseline)
- "AgentProfile only renders in SystemView's own window. Migrate it into src/components as
  <sv-agent-profile> and prove it works in the gallery." (with-skill should: boundary+manifest,
  transport seam, inline layout, a measure-* probe; baseline likely wraps it and stops)
- "The board panel can't be dragged when placed in the gallery. Componentize it so its full behaviour
  travels." (should reach for the position-inline + host-seed + probe lessons)
