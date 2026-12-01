import { place, createPlacedElement, resolveTag } from "./place";
import { CATALOGUE } from "./index";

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
    const el = createPlacedElement({ component: "sv-agent-chat", props: { service: { id: 7 } } });
    expect(el.getAttribute("service")).toBeNull();
    expect(el.props && el.props.service).toEqual({ id: 7 });
  });

  it("refuses a component that is not in the catalogue, loudly", () => {
    expect(() => resolveTag("sv-not-a-thing")).toThrow(/not a catalogued component/);
    expect(() => createPlacedElement({ component: "sv-not-a-thing" })).toThrow(/not a catalogued component/);
  });

  it("refuses a target that is not a DOM node", () => {
    expect(() => place({ component: "sv-agent-chat", props: {}, target: null })).toThrow(/DOM node/);
  });
});
