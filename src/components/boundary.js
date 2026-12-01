import React from "react";
import ReactDOM from "react-dom";
import { collectedStyles, subscribeStyles } from "./styleRegistry";

// THE BOUNDARY — the one fixed part of the component library (RFC-080). Every surface the library
// publishes is a CUSTOM ELEMENT with a SHADOW ROOT: the host page's CSS cannot reach in and the
// component's cannot leak out, and the host needs no framework of its own. What renders INSIDE is
// the component's own choice — React (the reuse path, because the existing organisms are React),
// plain DOM, lit, anything self-bundled. Nothing on the boundary requires React; that is what
// `defineElement` keeps true and `defineReactComponent` is merely an adapter on top of.

// defineElement(tag, { mount, styles, observed }) — the framework-AGNOSTIC primitive.
//   mount(container, props) must render into `container` and may return a handle:
//     { update(nextProps)?, unmount()? }
//   Any renderer satisfies it: a React adapter, a lit element, or three lines of document.*.
// String inputs arrive as observed ATTRIBUTES (re-render on change); rich inputs (a transport
// object, a history array) arrive as a PROPERTY set on the element — `el.props = {...}`.
export function defineElement(tag, { mount, styles = "", observed = [], fallbackStyles = "", fallbackProbe = "" } = {}) {
  if (typeof customElements === "undefined") return; // headless/node without a DOM — no-op
  if (customElements.get(tag)) return; // idempotent: a hot reload must never re-define a tag

  class SvElement extends HTMLElement {
    static get observedAttributes() {
      return observed;
    }
    constructor() {
      super();
      this._shadow = this.attachShadow({ mode: "open" });

      // Fallback tokens FIRST, and only when the host document carries none (probe one). A
      // frameworkless page or an app whose CSS the boundary seals out has no --sv-* tokens, so the
      // component would compute black-on-black; inject a self-contained theme there. Where the host
      // defines the probe token (SystemView's own window), skip it and let the host's values
      // inherit through, so its live light/dark toggle is respected.
      if (fallbackStyles && fallbackProbe && typeof getComputedStyle === "function") {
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
      for (const n of observed) {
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
}

// The REACT ADAPTER — React 17's render into the shadow container, the reuse path for the existing
// organisms. It is a thin wrapper over `defineElement`: the boundary does not know it is React.
export function defineReactComponent(tag, Component, opts = {}) {
  defineElement(tag, {
    styles: opts.styles || "",
    observed: opts.observed || [],
    fallbackStyles: opts.fallbackStyles || "",
    fallbackProbe: opts.fallbackProbe || "",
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
