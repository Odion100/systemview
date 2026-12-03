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
  // RFC-083 §2.2 — HOSTED: a host (a cross-origin summon frame, a placement slot) owns this
  // component's SIZE and POSITION. Set it and the boundary reports the component's footprint
  // (`sv:footprint`, the host border-box) so the host can size to it — correct because a hosted
  // component renders in-flow, position being the host's job, not its own. A component that drags
  // emits drag-intent instead of self-positioning (its own concern); removal is the host's. General
  // for EVERY component, so the summon transport is never nailed to its first passenger (the chat).
  hosted: {
    type: "boolean",
    default: false,
    label: "Hosted",
    system: true,
    // A host/frame SETS this to take over size and position; it is not a gallery knob a user toggles
    // (like the chat's x/y placement seeds), so it is hidden from the controls — same treatment, same
    // reason: a host-internal placement signal, never a driveable input.
    hidden: true,
    description: "a host owns this component's size and position — it reports its footprint and lets the host place it, instead of placing itself",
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
  const baseObserved = observed || Object.keys(props || {}).filter((k) => manifest[k] && manifest[k].attr !== false);
  // `hosted` is a behavioural system prop (unlike CSS-only `theme`): it switches footprint reporting
  // on/off, so it must be observed even though it is not one of the component's own props.
  const observedAttrs = baseObserved.includes("hosted") ? baseObserved : [...baseObserved, "hosted"];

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
      this._footprintRO = null; // RFC-083 §2.2 — set only in hosted mode
    }
    connectedCallback() {
      // Idempotent: on the PARSER/upgrade path, attributeChangedCallback runs first (the element is
      // already connected during upgrade) and mounts via _update's no-handle branch — so mounting
      // again here would DUPLICATE. A component appending real DOM (sv-frame) rendered twice,
      // side by side. Mount only if not already mounted; otherwise refresh.
      if (!this._handle) this._mount();
      else this._update();
      this._syncHosted();
    }
    disconnectedCallback() {
      if (this._handle && this._handle.unmount) this._handle.unmount();
      this._handle = null;
      if (this._unsubscribe) {
        this._unsubscribe();
        this._unsubscribe = null;
      }
      if (this._footprintRO) {
        this._footprintRO.disconnect();
        this._footprintRO = null;
      }
    }
    attributeChangedCallback(name, _old, value) {
      if (value == null) delete this._props[name];
      else this._props[name] = value;
      // Don't render or observe before the element is connected: attributeChangedCallback fires for
      // every attribute set BEFORE append (batched at upgrade), and mounting then — with only the
      // attributes seen so far — produced a premature mount that connectedCallback then DUPLICATED. A
      // component appending real DOM (sv-frame) got two copies; React merely re-rendered into one.
      // connectedCallback mounts once, with every attribute present. _props stays in sync regardless.
      if (!this.isConnected) return;
      this._update();
      if (name === "hosted") this._syncHosted();
    }
    // RFC-083 §2.2 — HOSTED mode: the host owns position and size, so the component REPORTS its
    // footprint and the host sizes to it. The default is the host element's border-box, measured by
    // a ResizeObserver — correct for any component rendering in-flow at its NATURAL size (the host
    // document is left unconstrained, so what the observer sees is natural, not a function of the box
    // the host currently gives it; that is what keeps a size→relayout→size feedback loop from
    // closing — the measurement is never constrained, only the host's GRANT is clamped, on its side).
    // A component that must measure itself (e.g. one whose rendered content escapes its host box) sets
    // `handle.ownsFootprint` and emits `sv:footprint` itself; then the boundary stays out of the way.
    _isHosted() {
      const v = this._props.hosted;
      return v === "" || v === "true" || v === true || this.hasAttribute("hosted");
    }
    // RFC-083 §2.2 (post-redirect) — a component WRAPPED by sv-frame is measured by the frame, from
    // the outside and same-origin, so the inner must NOT also emit its own footprint: two emitters on
    // one `sv:footprint` channel race and the shell sizes to whichever landed last. sv-frame flags
    // itself `_svMeasuresContent`, and the wrapped component's shadow-including host IS that frame
    // (it lives in the frame's shadow content slot), so it defers. General: any measuring wrapper
    // sets the flag; the inner stays silent whatever it is.
    _measuredByWrapper() {
      const root = this.getRootNode && this.getRootNode();
      const host = root && root.host;
      return !!(host && host._svMeasuresContent);
    }
    _syncHosted() {
      // A component that reports its own footprint, or is measured by its wrapper, takes the boundary
      // out of it entirely.
      const on = this._isHosted() && !(this._handle && this._handle.ownsFootprint) && !this._measuredByWrapper();
      if (on && !this._footprintRO && typeof ResizeObserver !== "undefined") {
        this._footprintRO = new ResizeObserver(() => this._emitFootprint());
        this._footprintRO.observe(this);
        this._emitFootprint();
      } else if (!on && this._footprintRO) {
        this._footprintRO.disconnect();
        this._footprintRO = null;
      }
    }
    _emitFootprint() {
      if (this._handle && this._handle.ownsFootprint) return; // component reports its own
      if (this._measuredByWrapper()) return; // a wrapping frame measures it from the outside
      if (typeof window === "undefined" || typeof this.getBoundingClientRect !== "function") return;
      const r = this.getBoundingClientRect();
      const width = Math.ceil(r.width);
      const height = Math.ceil(r.height);
      if (!width && !height) return; // nothing rendered yet — don't report a zero footprint
      window.dispatchEvent(new CustomEvent("sv:footprint", { detail: { width, height } }));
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
