import { defineElement } from "./boundary";
import "./sv-frame";

// RFC-083 §2.2 — sv-frame, the GENERAL draggable/dismissable transport. jsdom supports customElements
// and attachShadow; it has no ResizeObserver and getBoundingClientRect returns zeros, so both are
// faked (as in boundary.test.js). Pointer events are driven with MouseEvent (jsdom carries clientX/Y
// and button); setPointerCapture is absent in jsdom, which sv-frame try/catches, so it is a no-op here.

const innerTag = (() => {
  let n = 0;
  return () => `sv-frame-inner-${++n}`;
})();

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
const captureAll = (name) => {
  const seen = [];
  const fn = (e) => seen.push(e.detail);
  window.addEventListener(name, fn);
  return { seen, stop: () => window.removeEventListener(name, fn) };
};
const frameOf = (el) => el.shadowRoot.querySelector(".sv-frame");
const barOf = (el) => el.shadowRoot.querySelector(".sv-frame__bar");
// sv-frame reads SCREEN coords for drag deltas (a frame-relative reference self-cancels once the
// frame moves — see sv-frame.js). With no frame offset in jsdom, screen == client, so the asserted
// deltas are unchanged; set both so the handler sees a real screenX.
const ptr = (type, x, y, extra = {}) => {
  const e = new MouseEvent(type, { clientX: x, clientY: y, screenX: x, screenY: y, button: 0, bubbles: true, cancelable: true });
  Object.assign(e, extra);
  return e;
};

describe("sv-frame — mounting and pass-through", () => {
  it("attribute form mounts the named component inside, forces hosted, and passes non-reserved attrs through", () => {
    const t = innerTag();
    defineElement(t, { mount: (c, p) => (c.textContent = `inner:${p.label || ""}`), observed: ["label"] });
    const el = document.createElement("sv-frame");
    el.setAttribute("component", t);
    el.setAttribute("title", "My Thing"); // reserved — must NOT reach the inner
    el.setAttribute("label", "hi"); // pass-through — must reach the inner
    document.body.appendChild(el);

    const inner = el.shadowRoot.querySelector(t);
    expect(inner).toBeTruthy();
    expect(inner.hasAttribute("hosted")).toBe(true); // the inner renders in flow, no chrome
    expect(inner.getAttribute("label")).toBe("hi");
    expect(inner.hasAttribute("title")).toBe(false); // reserved stays on the frame
    el.remove();
  });

  it("slot form adopts an existing child as the inner and forces hosted on it", () => {
    const t = innerTag();
    defineElement(t, { mount: (c) => (c.textContent = "slotted") });
    const el = document.createElement("sv-frame");
    const child = document.createElement(t);
    el.appendChild(child);
    document.body.appendChild(el);

    const inner = el.shadowRoot.querySelector(t);
    expect(inner).toBe(child); // the same element, re-parented into the frame content
    expect(inner.hasAttribute("hosted")).toBe(true);
    el.remove();
  });

  it("flags itself as measuring its content so a wrapped component defers its own footprint", () => {
    const insts = fakeRO();
    const t = innerTag();
    // A boundary component that WOULD emit its own footprint when hosted (it has no ownsFootprint).
    defineElement(t, { mount: (c) => (c.textContent = "x") });
    const el = document.createElement("sv-frame");
    el.setAttribute("component", t);
    document.body.appendChild(el);

    // sv-frame itself owns footprint and runs exactly ONE ResizeObserver (on its own root). If the
    // inner had NOT deferred, its boundary would have created a second RO for the hosted inner.
    expect(insts.length).toBe(1);
    el.remove();
  });
});

describe("sv-frame — footprint (sv:footprint)", () => {
  it("measures the whole frame and reports { width, height }", () => {
    const insts = fakeRO();
    const el = document.createElement("sv-frame");
    document.body.appendChild(el);
    frameOf(el).getBoundingClientRect = rect(412, 580);
    const cap = captureAll("sv:footprint");
    insts[insts.length - 1].trigger(); // a layout change inside the frame
    cap.stop();
    expect(cap.seen[cap.seen.length - 1]).toEqual({ width: 412, height: 580 });
    el.remove();
  });

  it("dedupes an identical size — a no-op relayout does not re-emit", () => {
    const insts = fakeRO();
    const el = document.createElement("sv-frame");
    document.body.appendChild(el);
    frameOf(el).getBoundingClientRect = rect(300, 200);
    const cap = captureAll("sv:footprint");
    const ro = insts[insts.length - 1];
    ro.trigger();
    ro.trigger(); // same size
    cap.stop();
    expect(cap.seen.length).toBe(1);
    el.remove();
  });
});

describe("sv-frame — drag (sv:drag), the whole gesture from the handle", () => {
  it("emits start → move (with deltas) → end, and never bounds-checks a pointer that leaves the frame", () => {
    fakeRO();
    const el = document.createElement("sv-frame");
    el.setAttribute("title", "Drag me");
    document.body.appendChild(el);
    const bar = barOf(el);
    const cap = captureAll("sv:drag");

    bar.dispatchEvent(ptr("pointerdown", 100, 100, { pointerId: 1 }));
    bar.dispatchEvent(ptr("pointermove", 130, 150, { pointerId: 1 })); // +30, +50
    bar.dispatchEvent(ptr("pointermove", 900, 900, { pointerId: 1 })); // far OUTSIDE the frame — still emits
    bar.dispatchEvent(ptr("pointerup", 900, 900, { pointerId: 1 }));
    cap.stop();

    expect(cap.seen[0]).toEqual({ phase: "start", dx: 0, dy: 0 });
    expect(cap.seen[1]).toEqual({ phase: "move", dx: 30, dy: 50 });
    expect(cap.seen[2]).toEqual({ phase: "move", dx: 770, dy: 750 }); // delta since last, no bail
    expect(cap.seen[3]).toEqual({ phase: "end", dx: 0, dy: 0 });
    el.remove();
  });

  it("ends the drag on window blur (so a frame dragged off-edge can be settled back)", () => {
    fakeRO();
    const el = document.createElement("sv-frame");
    document.body.appendChild(el);
    const bar = barOf(el);
    const cap = captureAll("sv:drag");
    bar.dispatchEvent(ptr("pointerdown", 10, 10, { pointerId: 1 }));
    window.dispatchEvent(new Event("blur"));
    cap.stop();
    expect(cap.seen.map((d) => d.phase)).toEqual(["start", "end"]);
    el.remove();
  });

  it("does NOT drag when movable is off", () => {
    fakeRO();
    const el = document.createElement("sv-frame");
    el.setAttribute("movable", "false");
    document.body.appendChild(el);
    const cap = captureAll("sv:drag");
    barOf(el).dispatchEvent(ptr("pointerdown", 10, 10, { pointerId: 1 }));
    cap.stop();
    expect(cap.seen.length).toBe(0);
    el.remove();
  });
});

describe("sv-frame — dismiss (sv:dismiss)", () => {
  it("emits sv:dismiss when the close is pressed", () => {
    fakeRO();
    const el = document.createElement("sv-frame");
    document.body.appendChild(el);
    const cap = captureAll("sv:dismiss");
    el.shadowRoot.querySelector(".sv-frame__close").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    cap.stop();
    expect(cap.seen.length).toBe(1);
    el.remove();
  });

  it("hides the close when closable is off", () => {
    fakeRO();
    const el = document.createElement("sv-frame");
    el.setAttribute("closable", "false");
    document.body.appendChild(el);
    expect(el.shadowRoot.querySelector(".sv-frame__close").style.display).toBe("none");
    el.remove();
  });
});
