import React from "react";
import ReactDOM from "react-dom";
import { collectedStyles, subscribeStyles } from "./styleRegistry";
import { registerComponent } from "./catalogue";
// The theme tokens, compiled and remapped to the shadow host by the scss-collect plugin. Injected
// as the DEFAULT fallback for EVERY component (below), so light/dark is a boundary guarantee, not
// something each component re-wires. In SystemView's own window the host already defines the tokens
// on :root, so the fallback is skipped (fallbackProbe) and the window's live toggle inherits through.
import themeCss from "../sass/theme.scss";

// THE BOUNDARY — the one fixed part of the component library (RFC-080). Every surface the library
// publishes is a CUSTOM ELEMENT with a SHADOW ROOT: the host page's CSS cannot reach in and the
// component's cannot leak out, and the host needs no framework of its own. What renders INSIDE is
// the component's own choice — React (the reuse path, because the existing organisms are React),
// plain DOM, lit, anything self-bundled. Nothing on the boundary requires React; that is what
// `defineElement` keeps true and `defineReactComponent` is merely an adapter on top of.

// THE SYSTEM PROPS — what every component gets for FREE, declared once here rather than per
// component. `theme` is the headliner: light / dark / follow-the-host, resolved entirely by CSS on
// the shadow host (`:host([theme=dark])`, see src/sass/theme.scss via the scss-collect plugin), so a
// component needs zero code to be themable. The gallery reads these alongside a component's own
// manifest so the control appears for everything.
export const SYSTEM_PROPS = {
  theme: {
    type: "enum",
    options: ["auto", "light", "dark"],
    default: "auto",
    label: "Theme",
    system: true,
    description: "light, dark, or follow the host — resolved by the boundary, no component code",
  },
};

// defineElement(tag, { mount, styles, props, observed }) — the framework-AGNOSTIC primitive.
//   mount(container, props) must render into `container` and may return a handle:
//     { update(nextProps)?, unmount()? }
//   Any renderer satisfies it: a React adapter, a lit element, or three lines of document.*.
// String inputs arrive as observed ATTRIBUTES (re-render on change); rich inputs (a transport
// object, a history array) arrive as a PROPERTY set on the element — `el.props = {...}`.
//
// THE PROPS MANIFEST (RFC-080 "Opened directions") — a component declares its driveable inputs ONCE,
// at registration, and that single manifest has three consumers: the gallery's controls, a markdown
// directive's attributes, and the agent's build-and-place verb's arguments. Designed once here or
// those three drift. `props` is `{ name: { type, default, options?, label?, description?, attr? } }`;
// `type` is "string" | "boolean" | "enum" | "number". observedAttributes derive from it (every prop
// is attribute-backed unless it declares `attr:false` — a rich PROPERTY like a transport). The
// manifest is published as `customElements.get(tag).manifest` (system props merged in), so a consumer
// reads one source of truth. `observed` stays as an explicit override for a component with no manifest.
export function defineElement(tag, { mount, styles = "", props = null, observed = null, fallbackStyles = themeCss, fallbackProbe = "--sv-bg" } = {}) {
  if (typeof customElements === "undefined") return; // headless/node without a DOM — no-op
  if (customElements.get(tag)) return; // idempotent: a hot reload must never re-define a tag

  // ONE manifest, system props first so a component can never shadow `theme` by accident.
  const manifest = { ...SYSTEM_PROPS, ...(props || {}) };
  // observedAttributes derive from the component's OWN manifest props (not the system ones — `theme`
  // is CSS-only and needs no re-render), unless an explicit `observed` list is given for back-compat.
  const observedAttrs = observed || Object.keys(props || {}).filter((k) => manifest[k] && manifest[k].attr !== false);

  class SvElement extends HTMLElement {
    static get observedAttributes() {
      return observedAttrs;
    }
    static get manifest() {
      return manifest;
    }
    constructor() {
      super();
      this._shadow = this.attachShadow({ mode: "open" });

      // Fallback tokens FIRST, and only when the host document carries none (probe one). A
      // frameworkless page or an app whose CSS the boundary seals out has no --sv-* tokens, so the
      // component would compute black-on-black; inject a self-contained theme there. Where the host
      // defines the probe token (SystemView's own window), skip it and let the host's values
      // inherit through, so its live light/dark toggle is respected.
      if (typeof fallbackStyles === "string" && fallbackStyles && fallbackProbe && typeof getComputedStyle === "function") {
        const hostHas = getComputedStyle(document.documentElement).getPropertyValue(fallbackProbe).trim();
        if (!hostHas) {
          const fb = document.createElement("style");
          fb.textContent = fallbackStyles;
          this._shadow.appendChild(fb);
        }
      }

      // The collected pool next — every component SCSS the bundle compiled (tools/
      // esbuild-scss-collect.mjs → styleRegistry). It updates when a lazy chunk registers its CSS
      // after mount, which is why it is subscribed rather than set once.
      this._poolStyle = document.createElement("style");
      this._poolStyle.textContent = collectedStyles();
      this._shadow.appendChild(this._poolStyle);
      this._unsubscribe = subscribeStyles((all) => {
        this._poolStyle.textContent = all;
      });

      // The component's OWN explicit styles second, so they win the cascade over the shared pool.
      if (styles) {
        const s = document.createElement("style");
        s.textContent = styles;
        this._shadow.appendChild(s);
      }
      this._container = document.createElement("div");
      this._container.className = "sv-host";
      this._shadow.appendChild(this._container);
      this._props = {};
      this._handle = null;
    }
    connectedCallback() {
      this._mount();
    }
    disconnectedCallback() {
      if (this._handle && this._handle.unmount) this._handle.unmount();
      this._handle = null;
      if (this._unsubscribe) {
        this._unsubscribe();
        this._unsubscribe = null;
      }
    }
    attributeChangedCallback(name, _old, value) {
      if (value == null) delete this._props[name];
      else this._props[name] = value;
      this._update();
    }
    set props(p) {
      this._props = { ...this._props, ...p };
      this._update();
    }
    get props() {
      return this._props;
    }
    _collect() {
      const out = { ...this._props };
      for (const n of observedAttrs) {
        const v = this.getAttribute(n);
        if (v != null) out[n] = v;
      }
      return out;
    }
    _mount() {
      this._handle = mount(this._container, this._collect()) || {};
    }
    _update() {
      if (!this._handle) return this._mount();
      if (this._handle.update) this._handle.update(this._collect());
      else {
        if (this._handle.unmount) this._handle.unmount();
        this._mount();
      }
    }
  }
  customElements.define(tag, SvElement);
  // Joining the catalogue IS being defined — no separate hand-maintained list to drift.
  registerComponent(tag, { manifest });
}

// The REACT ADAPTER — React 17's render into the shadow container, the reuse path for the existing
// organisms. It is a thin wrapper over `defineElement`: the boundary does not know it is React.
export function defineReactComponent(tag, Component, opts = {}) {
  defineElement(tag, {
    styles: opts.styles || "",
    props: opts.props || null,
    // undefined (not []/"") so defineElement's defaults apply: observed derives from the manifest,
    // and fallbackStyles/fallbackProbe fall through to the boundary's theme default.
    observed: opts.observed || null,
    fallbackStyles: opts.fallbackStyles,
    fallbackProbe: opts.fallbackProbe,
    mount(container, props) {
      ReactDOM.render(React.createElement(Component, props), container);
      return {
        update(next) {
          ReactDOM.render(React.createElement(Component, next), container);
        },
        unmount() {
          ReactDOM.unmountComponentAtNode(container);
        },
      };
    },
  });
}
