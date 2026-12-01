import React from "react";
import ReactDOM from "react-dom";
import { act } from "react-dom/test-utils";
import { place, createPlacedElement, resolveTag, restoreSlot, placeFloating } from "./place";
import { savePlacement, loadPlacement, clearPlacement } from "./placements";
import { CATALOGUE } from "./index";
import ComponentBlock from "../atoms/Markdown/blocks/ComponentBlock";

// RFC-080 slice 4 — the mount primitive. Both faces of placement (the markdown `::component`
// directive and the agent build-and-place verb) resolve through here, so proving the primitive
// proves the shared contract: a catalogued component is placed at a target with its props applied
// (c-place-at-target), and refused when it is not catalogued (the placement bound).

describe("place — the mount primitive", () => {
  it("catalogues sv-agent-chat and registers its tag on import", () => {
    expect(CATALOGUE).toContain("sv-agent-chat");
    expect(customElements.get("sv-agent-chat")).toBeTruthy();
  });

  it("places a catalogued component at a target, string props as attributes", () => {
    const target = document.createElement("div");
    document.body.appendChild(target);
    const handle = place({ component: "sv-agent-chat", props: { "project-code": "systemview" }, target });

    expect(handle.element.tagName.toLowerCase()).toBe("sv-agent-chat");
    expect(target.querySelector("sv-agent-chat")).toBe(handle.element);
    expect(handle.element.getAttribute("project-code")).toBe("systemview");
    // It mounted through the boundary — a shadow root with the light empty-state (no transport given).
    expect(handle.element.shadowRoot).toBeTruthy();
    expect(handle.element.shadowRoot.textContent).toMatch(/transport/i);

    handle.unplace();
    expect(target.querySelector("sv-agent-chat")).toBeNull();
    target.remove();
  });

  it("applies a rich (non-string) prop as a PROPERTY, not an attribute", () => {
    // A neutral rich prop — NOT `service`, which would schedule sv-agent-chat's lazy heavy-chat
    // import (react-markdown, ESM) that jsdom's transform can't take. The split is what's under test.
    const el = createPlacedElement({ component: "sv-agent-chat", props: { config: { id: 7 } } });
    expect(el.getAttribute("config")).toBeNull();
    expect(el.props && el.props.config).toEqual({ id: 7 });
  });

  it("refuses a component that is not in the catalogue, loudly", () => {
    expect(() => resolveTag("sv-not-a-thing")).toThrow(/not a catalogued component/);
    expect(() => createPlacedElement({ component: "sv-not-a-thing" })).toThrow(/not a catalogued component/);
  });

  it("refuses a target that is not a DOM node", () => {
    expect(() => place({ component: "sv-agent-chat", props: {}, target: null })).toThrow(/DOM node/);
  });
});

// c-placement-persists — a re-pointed slot stays that way across reloads until changed again.
// (These exercise the binding round-trip. A live `service` prop is deliberately NOT mounted here —
// setting it would lazy-load the heavy chat chunk, which jsdom's transform can't take; the store's
// serializable-stripping is tested directly, and live-prop re-injection with a benign rich prop.)
describe("placements — a slot's binding survives a reload", () => {
  afterEach(() => clearPlacement("side"));

  it("records a binding when a placement names a slot", () => {
    const target = document.createElement("div");
    document.body.appendChild(target);
    place({ component: "sv-agent-chat", props: { "project-code": "systemview" }, target, slot: "side" });

    expect(loadPlacement("side")).toEqual({ component: "sv-agent-chat", props: { "project-code": "systemview" } });
    target.remove();
  });

  it("stores only serializable props — a function (a live transport's method) is never written", () => {
    savePlacement("side", { component: "sv-agent-chat", props: { "project-code": "systemview", onEvent: () => {}, send: function send() {} } });
    const binding = loadPlacement("side");
    expect(binding.props).toEqual({ "project-code": "systemview" });
    expect(binding.props.onEvent).toBeUndefined(); // functions drop through JSON — a live transport cannot persist
  });

  it("restores the slot after a 'reload' and re-injects a live prop the binding could not carry", () => {
    // The first session points the slot (only the serializable recipe persists).
    savePlacement("side", { component: "sv-agent-chat", props: { "project-code": "systemview" } });

    // A reload: a fresh container, module state gone — only localStorage survives.
    const target = document.createElement("div");
    document.body.appendChild(target);
    const handle = restoreSlot("side", target, { token: { v: "live" } }); // a rich stand-in for the re-supplied transport

    expect(handle).toBeTruthy();
    expect(handle.element.getAttribute("project-code")).toBe("systemview");
    expect(handle.element.props.token).toEqual({ v: "live" }); // live rich prop re-supplied at restore, merged over the binding
    expect(target.querySelector("sv-agent-chat")).toBe(handle.element);
    target.remove();
  });

  it("re-pointing a slot replaces its binding; an empty slot restores nothing", () => {
    savePlacement("side", { component: "sv-agent-chat", props: { "project-code": "systemview" } });
    savePlacement("side", { component: "sv-agent-chat", props: { "project-code": "buapi" } });
    expect(loadPlacement("side").props["project-code"]).toBe("buapi"); // last pointing wins

    clearPlacement("side");
    const target = document.createElement("div");
    expect(restoreSlot("side", target)).toBeNull();
  });
});

// c-place-at-target (the floating target) — a component placed in a panel hovering over an element.
describe("placeFloating — a panel anchored to an element", () => {
  it("places a component in a fixed panel beside a live DOM anchor and cleans up", () => {
    const anchor = document.createElement("div");
    document.body.appendChild(anchor);
    const handle = placeFloating({ component: "sv-agent-chat", props: { "project-code": "systemview" }, anchor });

    expect(handle.container.parentNode).toBe(document.body); // a fixed panel in the page
    expect(handle.container.style.position).toBe("fixed");
    expect(handle.container.style.left).not.toBe(""); // positioned beside the anchor (clamped in jsdom)
    expect(handle.container.querySelector("sv-agent-chat")).toBe(handle.element); // the component is in it
    // …and it is LIVE there, not just created: the boundary upgraded it and it rendered content.
    expect(handle.element.shadowRoot).toBeTruthy();
    expect(handle.element.shadowRoot.textContent).toMatch(/transport/i);

    handle.unplace();
    expect(document.body.querySelector(".sv-floating-placement")).toBeNull(); // panel gone on unplace
    anchor.remove();
  });

  it("resolves a SEMANTIC anchor (a region name) the spotlight way, never coordinates", () => {
    const region = document.createElement("div");
    region.setAttribute("data-sv", "scratchpad");
    document.body.appendChild(region);
    const handle = placeFloating({ component: "sv-agent-chat", props: { "project-code": "systemview" }, anchor: "scratchpad" });

    expect(handle.container.querySelector("sv-agent-chat")).toBeTruthy();
    handle.unplace();
    region.remove();
  });

  it("refuses an anchor that does not resolve rather than placing into nothing", () => {
    expect(() => placeFloating({ component: "sv-agent-chat", props: {}, anchor: "nowhere-region" })).toThrow(/did not resolve/);
  });
});

// c-directive-is-a-mount — the ::component markdown directive places through the SAME primitive the
// mount verb uses, so a directive places exactly as the verb would. Rendering the block IS the test.
describe("::component directive is a mount", () => {
  it("mounts the catalogued element its label names, with attrs applied as props", () => {
    const root = document.createElement("div");
    document.body.appendChild(root);
    act(() => {
      ReactDOM.render(
        React.createElement(ComponentBlock, { label: "sv-agent-chat", attrs: { "project-code": "systemview" } }),
        root,
      );
    });
    const el = root.querySelector("sv-agent-chat");
    expect(el).toBeTruthy(); // the directive placed the custom element inline
    expect(el.getAttribute("project-code")).toBe("systemview"); // its attr bag became props
    // …and it is LIVE: the boundary upgraded it and it rendered, same as the imperative path.
    expect(el.shadowRoot).toBeTruthy();
    expect(el.shadowRoot.textContent).toMatch(/transport/i);
    act(() => ReactDOM.unmountComponentAtNode(root));
    root.remove();
  });

  it("shows an error chip for an uncatalogued component rather than mounting nothing", () => {
    const root = document.createElement("div");
    act(() => {
      ReactDOM.render(React.createElement(ComponentBlock, { label: "sv-nope", attrs: {} }), root);
    });
    expect(root.querySelector("sv-nope")).toBeNull();
    expect(root.textContent).toMatch(/did not place/);
    act(() => ReactDOM.unmountComponentAtNode(root));
  });
});
