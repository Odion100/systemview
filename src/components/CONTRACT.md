# The component contract — how to author a SystemView library component

RFC-080. A library component is a **custom element with a shadow root**: it mounts in any HTML, its
styles are sealed in the shadow (the host page's CSS cannot reach in, its own cannot leak out), and
the host needs no framework. What renders *inside* is the component's own choice — React is the reuse
path because the organisms already are, but plain DOM or any self-bundled library works identically.

## Author one in one call

```js
import React from "react";
import { defineReactComponent } from "./boundary";

const STYLES = `:host { display:inline-block } .thing { color: var(--sv-text) }`;

function SvThing(props) {
  return React.createElement("span", { className: "thing" }, props.label || "");
}

defineReactComponent("sv-thing", SvThing, {
  styles: STYLES,
  props: {
    label:   { type: "string",  default: "",        label: "Label" },
    variant: { type: "enum",    default: "a", options: ["a", "b"], label: "Variant" },
    on:      { type: "boolean", default: false,     label: "On" },
  },
});
```

Plain-DOM / non-React authors call `defineElement(tag, { mount, styles, props })` instead — `mount`
renders into the container and may return `{ update, unmount }`. Nothing on the boundary requires React.

## The manifest is declared ONCE and has three consumers

`props` is the **manifest** — the single declaration of a component's driveable inputs. It is the one
source read by all three of:

1. **the gallery's controls** — a control per prop, typed by `type`;
2. **a `::component` markdown directive's** attributes;
3. **the agent build-and-place verb's** arguments.

Declared once here, or those three drift. Each entry: `{ type, default, options?, label?, description?,
attr?, alias? }`. `type` is `"string" | "boolean" | "enum" | "number"`. `observedAttributes` derive
from the manifest automatically (every prop is attribute-backed unless it declares `attr:false`, for a
rich **property** like a transport object). The merged manifest (system props + yours) is published as
`customElements.get(tag).manifest`.

- `attr: false` — a rich PROPERTY, set with `el.props = {…}`, not an attribute (a transport, a history array).
- `alias: true` — a second name for another prop, kept for back-compat; a consumer may de-emphasize it.

## Light / dark is FREE — the `theme` system prop

Every component gets `theme` (`auto` | `light` | `dark`) from the boundary (`SYSTEM_PROPS`) with no
component code. It is resolved purely by CSS on the shadow host:

- `<sv-x>` — follows the host / OS (`prefers-color-scheme`);
- `<sv-x theme="dark">` — always dark; `<sv-x theme="light">` — always light.

For this to work, **style off the theme tokens** (`var(--sv-bg)`, `var(--sv-text)`, `var(--sv-blue)`,
`var(--sv-kind-rfc)`, …) rather than hardcoded hexes. The boundary injects the remapped theme tokens
into the shadow as a fallback whenever the host page provides none (a frameworkless page, the gallery,
an OS panel); in SystemView's own window the tokens already sit on `:root` and inherit through, so the
window's live toggle is respected. Tokens live in `src/sass/theme.scss`; the scss-collect plugin remaps
them to `:host` with the three theme bands.

## Joining the catalogue is being defined

There is no hand-maintained list. `defineElement` registers the tag + manifest into the live catalogue
(`catalogue.js`) as it defines the element, so a seed module in this package, another app's component
bundle, or a component an agent compiled on the fly all appear the moment their definition runs. Read
it with `catalogue()`, `getComponent(tag)`, `subscribeCatalogue(fn)`.

## Where another project's components live

In that project's own repo, served by its own process — declared in its app manifest's `components`
field (RFC-004 §3), exactly like an app is a URL served by its own process. Nothing is copied into
systemview. When that bundle loads in a page, its `defineElement` calls register into the same catalogue.

## A component that reaches an agent (the chat)

`<sv-agent-chat>` goes live wherever the host page carries the **agent bridge** (`window.systemview.agent`,
granted by the shell's `agents` capability) — it does not require a ServiceContext to be handed in, so it
works in the gallery and any granted app, not only SystemView's own window. Set `agent="<project-code>"`
to pull up that one agent's chat; omit it for the multi-agent strip. This is the "pull up your chat
anywhere" test: the chat does not die with the app that raised it.
