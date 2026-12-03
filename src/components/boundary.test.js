import React from "react";
import { defineElement, defineReactComponent } from "./boundary";

// RFC-080 slice 2 — the boundary. jsdom supports customElements and attachShadow, so these run in
// jest. Each test defines a FRESH tag (customElements.define can't redefine one). They prove the two
// boundary claims: c-boundary-seals (renders in any HTML, inputs applied, styles sealed in the
// shadow) and c-inside-any-stack (a non-React component mounts through the same boundary).

const tag = (() => {
  let n = 0;
  return (p) => `sv-test-${p}-${++n}`;
})();

describe("c-boundary-seals — a component mounts in any HTML, inputs applied, styles sealed", () => {
  it("renders a React component inside a shadow root, with an attribute applied as a prop", () => {
    const t = tag("react");
    defineReactComponent(t, ({ who }) => React.createElement("p", { className: "greet" }, `hi ${who}`), {
      observed: ["who"],
    });
    const el = document.createElement(t);
    el.setAttribute("who", "odion");
    document.body.appendChild(el);

    expect(el.shadowRoot).toBeTruthy(); // the encapsulation boundary exists
    const p = el.shadowRoot.querySelector("p.greet");
    expect(p).toBeTruthy();
    expect(p.textContent).toBe("hi odion");
    // The content lives in the SHADOW tree, not the light DOM — host selectors can't reach it.
    expect(el.querySelector("p.greet")).toBeNull();
    el.remove();
  });

  it("seals the component's styles INSIDE the shadow root — they never land in document.head", () => {
    const t = tag("styled");
    defineReactComponent(t, () => React.createElement("p", null, "x"), {
      styles: ".greet { color: rgb(1, 2, 3); }",
    });
    const before = document.head.querySelectorAll("style").length;
    const el = document.createElement(t);
    document.body.appendChild(el);

    // The shadow carries two <style>s — the shared collected pool and the component's own — so look
    // across both rather than assuming the component's is the only one.
    const shadowCss = [...el.shadowRoot.querySelectorAll("style")].map((s) => s.textContent).join("\n");
    expect(shadowCss).toContain("rgb(1, 2, 3)");
    // The style did NOT leak into the host document's head.
    expect(document.head.querySelectorAll("style").length).toBe(before);
    el.remove();
  });

  it("applies a rich input set as a PROPERTY (the transport), not just string attributes", () => {
    const t = tag("prop");
    defineReactComponent(
      t,
      ({ transport }) => React.createElement("p", { className: "n" }, String(transport ? transport.id : "none")),
      {}
    );
    const el = document.createElement(t);
    document.body.appendChild(el);
    expect(el.shadowRoot.querySelector(".n").textContent).toBe("none");
    el.props = { transport: { id: 42 } };
    expect(el.shadowRoot.querySelector(".n").textContent).toBe("42");
    el.remove();
  });

  it("re-renders when an observed attribute changes", () => {
    const t = tag("attr");
    defineReactComponent(t, ({ label }) => React.createElement("span", { className: "l" }, label || ""), {
      observed: ["label"],
    });
    const el = document.createElement(t);
    el.setAttribute("label", "one");
    document.body.appendChild(el);
    expect(el.shadowRoot.querySelector(".l").textContent).toBe("one");
    el.setAttribute("label", "two");
    expect(el.shadowRoot.querySelector(".l").textContent).toBe("two");
    el.remove();
  });
});

describe("c-inside-any-stack — a non-React component mounts through the same boundary", () => {
  it("mounts a plain-DOM component with no React, identically sealed", () => {
    const t = tag("plain");
    // No React anywhere — just a mount function that poke-builds DOM.
    defineElement(t, {
      observed: ["text"],
      styles: ".box { border: 1px solid; }",
      mount(container, props) {
        const render = (p) => {
          container.innerHTML = "";
          const box = document.createElement("div");
          box.className = "box";
          box.textContent = p.text || "empty";
          container.appendChild(box);
        };
        render(props);
        return { update: render };
      },
    });
    const el = document.createElement(t);
    el.setAttribute("text", "vanilla");
    document.body.appendChild(el);

    expect(el.shadowRoot).toBeTruthy(); // same boundary, no React
    const box = el.shadowRoot.querySelector(".box");
    expect(box.textContent).toBe("vanilla");
    const shadowCss = [...el.shadowRoot.querySelectorAll("style")].map((s) => s.textContent).join("\n");
    expect(shadowCss).toContain("border");
    el.setAttribute("text", "still vanilla");
    expect(el.shadowRoot.querySelector(".box").textContent).toBe("still vanilla");
    el.remove();
  });

  it("mounts EXACTLY ONCE on the parser/upgrade path — attributes present before the definition", () => {
    // The real summon path: a page parses <sv-frame …> before the bundle defines it, so the element
    // is connected-but-not-upgraded with every attribute already set. On upgrade, attributeChangedCallback
    // runs (connected) and connectedCallback runs — and a non-idempotent mount rendered the component
    // TWICE (sv-frame appeared side by side). This pins one mount.
    const t = tag("upgrade");
    const el = document.createElement(t); // undefined tag — no callbacks yet
    el.setAttribute("text", "x");
    document.body.appendChild(el); // connected, still not upgraded
    let mounts = 0;
    // sv-frame's shape: mount returns an `update` handle, so a prop change refreshes in place rather
    // than remounting. With that, the upgrade path (attributeChangedCallback + connectedCallback, in
    // either order) must still mount exactly once — the double-render that put two sv-frames side by
    // side was connectedCallback mounting unconditionally after the attribute callback already had.
    defineElement(t, {
      observed: ["text"],
      mount: (c, p) => {
        mounts += 1;
        c.textContent = p.text || "";
        return { update: (n) => { c.textContent = n.text || ""; } };
      },
    });
    expect(mounts).toBe(1);
    el.remove();
  });

  it("the boundary is a no-op where there is no DOM (headless node) rather than throwing", () => {
    // defineElement guards on customElements being defined; in jsdom it IS, so this just proves the
    // guard path is reachable without error when called twice on one tag (idempotent).
    const t = tag("idem");
    const spec = { mount: (c) => (c.textContent = "once") };
    defineElement(t, spec);
    expect(() => defineElement(t, spec)).not.toThrow(); // re-define is swallowed
  });
});

describe("RFC-083 §2.2 — hosted mode reports footprint (sv:footprint)", () => {
  // jsdom has no ResizeObserver and getBoundingClientRect returns zeros, so both are faked: the RO
  // captures its callback so a resize can be driven, and the host's rect is stubbed to a real size.
  let realRO;
  beforeEach(() => {
    realRO = global.ResizeObserver;
  });
  afterEach(() => {
    global.ResizeObserver = realRO;
  });
  const fakeRO = () => {
    const insts = [];
    global.ResizeObserver = class {
      constructor(cb) {
        this.cb = cb;
        this.disconnected = false;
        insts.push(this);
      }
      observe() {}
      disconnect() {
        this.disconnected = true;
      }
      trigger() {
        this.cb([]);
      }
    };
    return insts;
  };
  const rect = (w, h) => () => ({ width: w, height: h, top: 0, left: 0, right: w, bottom: h, x: 0, y: 0 });
  const capture = () => {
    const seen = [];
    const fn = (e) => seen.push(e.detail);
    window.addEventListener("sv:footprint", fn);
    return { seen, stop: () => window.removeEventListener("sv:footprint", fn) };
  };

  it("emits { width, height } when hosted and the component resizes", () => {
    const insts = fakeRO();
    const t = tag("fp-hosted");
    defineReactComponent(t, () => React.createElement("p", null, "x"), {});
    const el = document.createElement(t);
    el.setAttribute("hosted", "");
    el.getBoundingClientRect = rect(320, 240);
    const cap = capture();
    document.body.appendChild(el);
    insts[insts.length - 1].trigger(); // a layout change inside the frame
    cap.stop();
    expect(cap.seen[cap.seen.length - 1]).toEqual({ width: 320, height: 240 });
    el.remove();
  });

  it("sets up NO observer when not hosted", () => {
    const insts = fakeRO();
    const t = tag("fp-unhosted");
    defineReactComponent(t, () => React.createElement("p", null, "x"), {});
    const el = document.createElement(t);
    document.body.appendChild(el);
    expect(insts.length).toBe(0);
    el.remove();
  });

  it("stays silent when the component owns its own footprint", () => {
    const insts = fakeRO();
    const t = tag("fp-owns");
    defineElement(t, {
      mount(c) {
        c.textContent = "x";
        return { ownsFootprint: true };
      },
    });
    const el = document.createElement(t);
    el.setAttribute("hosted", "");
    el.getBoundingClientRect = rect(10, 10);
    const cap = capture();
    document.body.appendChild(el);
    cap.stop();
    expect(insts.length).toBe(0); // boundary does not observe — the component reports its own
    expect(cap.seen.length).toBe(0);
    el.remove();
  });

  it("disconnects the observer when hosted is turned off", () => {
    const insts = fakeRO();
    const t = tag("fp-toggle");
    defineReactComponent(t, () => React.createElement("p", null, "x"), {});
    const el = document.createElement(t);
    el.setAttribute("hosted", "");
    document.body.appendChild(el);
    const ro = insts[insts.length - 1];
    expect(ro).toBeTruthy();
    el.removeAttribute("hosted");
    expect(ro.disconnected).toBe(true);
    el.remove();
  });
});
