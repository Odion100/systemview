# The component library — surfaces that run in any host

RFC-080 and RFC-083. The library is SystemView's organisms turned into **custom elements with
shadow roots**, so a surface — an agent chat, a button, a badge — mounts in any HTML, carries its
own styles sealed in the shadow, and needs no framework from the host page. What renders *inside* is
the component's choice (React is the reuse path because the organisms already are, but plain DOM or
any self-bundled library works identically). This page is the REFERENCE — what the library IS and
what the boundary gives a component for free. The PROCEDURE for authoring or migrating one is a
skill (`component-authoring`, `component-migration`); the block vocabulary that places one is
[markdown.md](markdown.md).

The source lives in `src/components/`: `boundary.js` (the one fixed part), `catalogue.js` (the
registry), `place.js` (the placement primitives), `sv-frame.js` and the `sv-*.js` component modules.
`src/components/CONTRACT.md` is the in-repo copy of the authoring contract.

## `defineReactComponent` / `defineElement` — author one in one call

Two entry points on the boundary, and `defineReactComponent` is a thin adapter over `defineElement`
— nothing in the library requires React.

```js
import React from "react";
import { defineReactComponent } from "./boundary";

const STYLES = `:host { display:inline-block } .thing { color: var(--sv-text) }`;
function SvThing(props) { return React.createElement("span", { className: "thing" }, props.label || ""); }

defineReactComponent("sv-thing", SvThing, {
  styles: STYLES,
  props: { label: { type: "string", default: "", label: "Label" } },
});
```

A plain-DOM author calls `defineElement(tag, { mount, styles, props, observed })` instead: `mount`
renders into the container and may return a handle `{ update(nextProps)?, unmount()?, ownsFootprint? }`.
`defineElement` is idempotent per tag — a hot reload re-calling it is swallowed — and a no-op where
there is no DOM (headless node), so importing a component module in a test never throws.

## The manifest — declared once, read by three consumers

`props` is the **manifest**: the single declaration of a component's driveable inputs. Each entry is
`{ type, default, options?, label?, description?, attr?, alias?, hidden? }`, where `type` is
`"string" | "boolean" | "enum" | "number"`. It is the one source read by all three of the gallery's
controls, a `::component` directive's attributes, and the agent build-and-place verb's arguments —
declared once here or those three drift. The merged manifest (system props first, then the
component's) is published as `customElements.get(tag).manifest`.

- `attr: false` — a rich **property** set with `el.props = {…}` (a transport object, a history
  array), not an attribute. `observedAttributes` derive from the manifest: every prop is
  attribute-backed unless it declares `attr: false`.
- `alias: true` — a second name for another prop, kept for back-compat (`project-code` aliases
  `agent`); a consumer may de-emphasise it.
- `hidden: true` — a host-set placement signal, not a gallery knob (the chat's `x`/`y` seeds, the
  system `hosted` prop); the gallery filters these out of its controls.

**Attributes-first is the whole model (RFC-080).** A library component is configured FROM THE
OUTSIDE by its tag's attributes — that is the reason it is a tag — and an attribute must pull REAL
behaviour, never a cosmetic: `agent="<code>"` LOADS that agent's live conversation and backing, it
does not just set a displayed name. State a component persists must be clearable from its
attributes, so the same tag always reconstructs the same surface.

## `theme` — light / dark / follow-the-host, free from the boundary

Every component gets a `theme` system prop (`auto` | `light` | `dark`) with no component code,
resolved purely by CSS on the shadow host. For it to work, **style off the theme tokens**
(`var(--sv-bg)`, `var(--sv-text)`, `var(--sv-blue)`, …) rather than hardcoded hexes. The boundary
injects the remapped theme tokens into each shadow as a DEFAULT fallback, but only when the host
document provides none (it probes `--sv-bg`): SystemView's own window defines the tokens on `:root`
so its live toggle inherits through, while a frameworkless page, the gallery, or an OS panel gets the
tokens self-contained. Tokens live in `src/sass/theme.scss`; the scss-collect plugin remaps them to
`:host` in three bands so the `theme` attribute works CSS-only.

## Styles are sealed in the shadow — the scss-collect pipeline

A component's styles live INSIDE its shadow root: the host page's CSS cannot reach in and the
component's cannot leak out (`c-boundary-seals`). In the self-contained bundle a component is styled
ONLY by what is injected into its shadow — there is no global stylesheet. `yarn build:components`
(`tools/build-components.mjs`) runs a scss-collect plugin (`tools/esbuild-scss-collect.mjs`) that
compiles every `import "./x.scss"` with dart-sass and funnels the CSS into `src/components/styleRegistry.js`
instead of a global sheet. The boundary injects `collectedStyles()` into every shadow at mount AND
subscribes, so a lazily-loaded chunk's styles re-inject after mount.

## `:host` is the WEAKEST declaration — load-bearing layout goes shadow-internal

A host page's rule on the tag name silently beats `:host`, and the component has no way to notice.
`:host` is the lowest-priority place a custom element can declare anything, so a consumer writing the
most natural line in the world — `sv-agent-chat { display: block; height: 100% }` — defeats the
component's `:host { display: flex }`. Measured (RFC-080 slice 3): that one declaration left
`.sv-host { flex: 1 1 auto }` with no flex container, the chat collapsed from 868px to its 63px
header, and the page looked EMPTY while the full surface sat in the shadow — no error, no warning.

- **Authoring:** anything load-bearing goes on a SHADOW-INTERNAL element (the boundary creates
  `.sv-host`), which no host rule can reach. `:host` is for defaults a consumer MAY override.
- **Consuming:** set only what you must on the tag (a height, a grid placement); let the component
  choose its own `display`.

The same reasoning kills `canvas`/`canvastext` and other `color-scheme`-derived values in an injected
widget — it carries its own palette rather than resolving off the host's.

## The catalogue — joining it is being defined

There is no hand-maintained list. `defineElement` registers the tag + manifest into the live
catalogue (`src/components/catalogue.js`) as it defines the custom element, so a seed module in this
package, another app's component bundle, or a component an agent compiled on the fly all appear the
moment their definition runs. Read it with `catalogue()`, `catalogueTags()`, `getComponent(tag)`, and
`subscribeCatalogue(fn)` — the subscription is how the gallery picks up a component registered after
it rendered. `yarn build:components` also emits `catalogue.json` (tag + manifest per component) for a
consumer that needs the vocabulary without loading the bundle — the summon menu reads it.

## The transport / bridge seam — data comes through what it is HANDED

A component reaches live data through what it is HANDED, never through host globals — this is the
seam that lets it run anywhere. Two routes: a **transport / service value** passed as a property (a
`ServiceContext` value in SystemView's own window), and the **shell bridge** `window.systemview.agent`,
injected by the shell into a page that holds the `agents` capability. `<sv-agent-chat>` goes live
wherever EITHER is present, and guards the absence of the other (an empty `ServiceContext` is a valid
floor). That is what makes "pull up your chat anywhere" real: the chat does not die with the app that
raised it, and it never reaches into `window` for its data.

## Placement — `place` / `placeFloating` / `loadAndPlace`

`src/components/place.js` mounts a catalogued component at a target. These are the primitives the
`::component` directive and the agent build-and-place verb call; this is the bound set (no freehand
DOM):

- `place({ component, props, target, slot })` — mount the component at a DOM container.
- `placeFloating({ component, props, anchor, size })` — mount as an anchored popover that repositions
  on scroll (an origin that already holds the bridge gets the component this way).
- `loadAndPlace({ js, component, props, target })` — compile an on-the-fly module string, then place
  the tag it registers (an agent's freshly-built component).
- `createPlacedElement({ component, props })` / `restoreSlot(slot, target, liveProps)` — the element
  without mounting, and re-mounting a persisted slot.

## `hosted` — a host owns the component's size and position (RFC-083)

`hosted` is a boolean system prop, free on every component like `theme`. Setting it declares that a
HOST — a summon frame, a placement slot — owns this component's SIZE and POSITION, so the component
renders IN FLOW (position is the host's job, not its own) and REPORTS its footprint instead of
placing itself. The boundary's default footprint is the host element's border-box, measured by a
`ResizeObserver` and emitted as `sv:footprint`. Two escape hatches on the handle: a component that
must measure its own rendered rect (one whose content escapes its host box) sets
`handle.ownsFootprint` and emits `sv:footprint` itself; and a component WRAPPED by `sv-frame` defers
measurement to the frame entirely (the boundary detects its shadow-host is a measuring wrapper and
stays silent), so the inner and the frame never both emit and race.

A hosted component must render at its NATURAL size, never `width: 100%` of its host — otherwise its
layout reflows against the size it was just given and a size→relayout→size loop jitters. The chat's
hosted mode sizes to a definite `400×560` box for exactly this reason.

## The three seam events — `sv:footprint`, `sv:drag`, `sv:dismiss`

A hosted component (or the frame that wraps it) crosses THREE signals to its host, all frame-local
`CustomEvent`s dispatched on `window` — the host page cannot see them because the frame is
cross-origin, and the shell's in-frame shim relays them home. The names are locked (shared with
autobot):

- **`sv:footprint` `{ width, height }`** — the host sizes to it; deduped so a no-op relayout does not
  re-emit.
- **`sv:drag` `{ phase: "start"|"move"|"end", dx, dy }`** — `dx`/`dy` are DELTAS and the shell is the
  authority on absolute position. The handle carries the WHOLE gesture: it is pointer-captured, so
  `move` keeps firing with coordinates well OUTSIDE the frame's own box, and it must NEVER
  bounds-check or bail when the pointer leaves (that kills the drag a few pixels in and reads as
  jank). `end` fires on release AND on blur/cancel. **Measure deltas in SCREEN coordinates
  (`screenX`/`screenY`), never client:** the frame itself moves in response to the delta, so a
  frame-relative reference self-cancels — the frame travels one step and sticks.
- **`sv:dismiss` `{}`** — remove me entirely. In a frame a close means REMOVE, never "collapse
  content" (a collapse that leaves an empty frame was the original bug). The component may emit it
  freely without checking whether the frame still exists — the shell owns teardown and a dismiss for
  a gone frame is a no-op.

Designing any of these chat-first would nail the transport to its first passenger; they are general
boundary capabilities, so component #2 inherits them.

## `sv-frame` — the general draggable, dismissable transport

`sv-frame` (`src/components/sv-frame.js`) is the frame around a summoned component — the thing that
makes "a draggable frame for injection, in general" real. It wraps WHATEVER is summoned, forces
`hosted` on the inner (so the inner renders in flow with no chrome of its own), carries the ONE drag
handle and the ONE close, measures the whole frame, and emits all three seam events. The component
inside emits nothing about chrome — exactly one handle, one close, one thing that positions (the
shell).

Two mount shapes: the attribute form `<sv-frame component="sv-agent-chat" agent="<code>" open>` (the
summon menu mints this — reserved `component`/`title`/`closable`/`movable`, everything else passes
through to the inner and stays in sync), and the slot form `<sv-frame><sv-thing></sv-thing></sv-frame>`
(the escape hatch). `sv-frame` sets `handle.ownsFootprint` so the boundary stays out of its way, and
flags itself so the wrapped component defers its own footprint.

## The custom-element lifecycle traps — mount once, measure natural

Two boundary facts a component author never sees until they bite:

- **Mount is idempotent across the parser/upgrade path.** When a page parses `<sv-x …>` BEFORE the
  bundle defines the tag (the real summon path), the element is connected-then-upgraded, and
  `attributeChangedCallback` runs — already connected — before `connectedCallback`. A non-idempotent
  mount rendered the component TWICE (sv-frame appeared side by side). The boundary now mounts only
  if not already mounted and refreshes otherwise; a component whose `mount` returns an `update` handle
  refreshes in place rather than remounting on every prop change.
- **Footprint must be measured unconstrained.** The hosted document leaves the component at
  `max-content` with no width ceiling, so what the `ResizeObserver` sees is the natural size and the
  frame simply follows. The clamp (so "unconstrained" never means "covers the page") is a ceiling on
  what the shell GRANTS, applied on the shell's side — never a constraint during measurement, which
  is what keeps the feedback loop open.

## The gallery — the full-behaviour conformance harness

A component is "in the library" only when its full behaviour works in the gallery
(`buildGallery`): drag, buttons, click-to-open, the panels, theme, the manifest controls. A headless
CDP probe is how that is proven without a human — load the gallery (or a bare page) with a fake
bridge, drive the real control with `Input.dispatchMouseEvent`, assert the on-screen result AND look
at the screenshot. The headless instrument is not the product: `getBoundingClientRect` returns
dimensions for an empty or off-screen node, so assert the content is visible and in the viewport, not
merely that a box exists. (And `Input.dispatchMouseEvent` populates `screenX`/`screenY`, while
Electron's own `sendInputEvent` leaves them at zero — so a screen-coordinate handler can only be
driven over CDP.)
