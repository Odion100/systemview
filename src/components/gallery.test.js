import { defineElement } from "./boundary";
import { buildGallery } from "./gallery";
import { CATALOGUE } from "./index";

// RFC-080 c-gallery-shows-all — buildGallery shows every catalogued component in a card with
// controls that drive it. A test component with observed attributes stands in for "a component with
// states to show"; the catalogue pass proves it is driven by the catalogue, not hardcoded.

const TAG = "sv-gallery-test";
defineElement(TAG, {
  observed: ["title", "count"],
  mount(container, props) {
    const render = (p) => (container.textContent = `${p.title || ""}:${p.count || ""}`);
    render(props);
    return { update: render };
  },
});

describe("buildGallery — the catalogue made browsable", () => {
  it("renders a card per catalogued component with the live component mounted in it", () => {
    const root = document.createElement("div");
    const n = buildGallery(root, [TAG]);
    expect(n).toBe(1);
    const card = root.querySelector(`.gallery-card[data-component="${TAG}"]`);
    expect(card).toBeTruthy();
    expect(card.querySelector(TAG)).toBeTruthy(); // the component is live in its stage
  });

  it("shows a knob per observed attribute, and driving a knob drives the component", () => {
    const root = document.createElement("div");
    buildGallery(root, [TAG]);
    expect(root.querySelectorAll(".gallery-knob__input").length).toBe(2); // title, count
    const el = root.querySelector(TAG);
    const titleKnob = root.querySelector('[data-knob="title"]');
    titleKnob.value = "hello";
    titleKnob.dispatchEvent(new Event("input", { bubbles: true }));
    expect(el.getAttribute("title")).toBe("hello"); // the knob drove the attribute…
    expect(el.shadowRoot.textContent).toContain("hello"); // …and the component re-rendered
    titleKnob.value = "";
    titleKnob.dispatchEvent(new Event("input", { bubbles: true }));
    expect(el.getAttribute("title")).toBeNull(); // cleared when emptied
  });

  it("shows EVERY catalogued component — driven by CATALOGUE, not hardcoded", () => {
    const root = document.createElement("div");
    buildGallery(root, CATALOGUE);
    CATALOGUE.forEach((t) => expect(root.querySelector(`.gallery-card[data-component="${t}"]`)).toBeTruthy());
    expect(root.querySelectorAll(".gallery-card").length).toBe(CATALOGUE.length);
  });

  it("a component with no observed attributes says so rather than faking knobs", () => {
    const bare = "sv-gallery-bare";
    defineElement(bare, { mount: (c) => (c.textContent = "bare") });
    const root = document.createElement("div");
    buildGallery(root, [bare]);
    expect(root.querySelector(".gallery-knobs__none")).toBeTruthy();
    expect(root.querySelector(".gallery-knob__input")).toBeNull();
  });

  it("an empty catalogue renders an empty state, not a crash", () => {
    const root = document.createElement("div");
    expect(buildGallery(root, [])).toBe(0);
    expect(root.querySelector(".gallery-empty")).toBeTruthy();
  });
});
