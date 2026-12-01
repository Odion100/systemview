import { defineElement } from "./boundary";
import { buildGallery } from "./gallery";

// RFC-080 slice 6 — buildGallery is a three-pane library browser: a SIDEBAR of every catalogued
// component, a STAGE that mounts ONE selected component live, and a PROPERTIES panel driven by the
// component's manifest (a typed control per prop, plus the free `theme` system control, skipping
// aliases). Driving a control drives the live element. These tests define their own components so the
// assertions are about STRUCTURE, not the seed catalogue.

// A component with a full manifest: one of each control type, plus an ALIAS that must be skipped.
// `theme` is added for free by the boundary (SYSTEM_PROPS), so it appears without being declared.
const TAG = "sv-gallery-test";
defineElement(TAG, {
  props: {
    title: { type: "string", default: "", label: "Title", description: "the heading text" },
    variant: { type: "enum", options: ["a", "b"], default: "a", label: "Variant" },
    count: { type: "number", default: 0, label: "Count" },
    on: { type: "boolean", default: false, label: "On" },
    "title-2": { type: "string", alias: true, label: "Title (alias)" },
  },
  mount(container, p) {
    const render = (x) => (container.textContent = `${x.title || ""}:${x.variant || ""}`);
    render(p);
    return { update: render };
  },
});

const TAG2 = "sv-gallery-test-two";
defineElement(TAG2, { mount: (c) => (c.textContent = "two") });

describe("buildGallery — the three-pane library browser", () => {
  let root;
  beforeEach(() => {
    root = document.createElement("div");
    document.body.appendChild(root);
  });
  afterEach(() => root.remove());

  it("lists every given component in the sidebar (name + tag)", () => {
    const api = buildGallery(root, [TAG, TAG2]);
    expect(api.count).toBe(2);
    const items = root.querySelectorAll(".gallery-sidebar__item");
    expect(items.length).toBe(2);
    [TAG, TAG2].forEach((t) => expect(root.querySelector(`.gallery-sidebar__item[data-tag="${t}"]`)).toBeTruthy());
    // the tag itself is shown (the owner asked to see what tag it is)
    expect(root.querySelector(`.gallery-sidebar__item[data-tag="${TAG}"]`).textContent).toContain(TAG);
  });

  it("mounts the first component in the stage by default, and the panel shows its tag", () => {
    buildGallery(root, [TAG, TAG2]);
    const stage = root.querySelector(".gallery-stage");
    expect(stage.querySelector(TAG)).toBeTruthy();
    expect(root.querySelector(".gallery-props__tag").textContent).toBe(TAG);
  });

  it("selecting a sidebar item mounts THAT component in the stage, one at a time", () => {
    const api = buildGallery(root, [TAG, TAG2]);
    expect(root.querySelector(`.gallery-stage ${TAG}`)).toBeTruthy();

    api.select(TAG2);
    const stage = root.querySelector(".gallery-stage");
    expect(stage.querySelector(TAG2)).toBeTruthy();
    expect(stage.querySelector(TAG)).toBeNull(); // the previous one is gone — not a wall
    expect(root.querySelector(".gallery-props__tag").textContent).toBe(TAG2);

    // a click on the sidebar selects too
    root.querySelector(`.gallery-sidebar__item[data-tag="${TAG}"]`).click();
    expect(root.querySelector(".gallery-stage").querySelector(TAG)).toBeTruthy();
  });

  it("shows a control per manifest prop including the free `theme`, and skips aliases", () => {
    buildGallery(root, [TAG]);
    const props = root.querySelectorAll(".gallery-props__controls [data-prop]");
    const names = [...props].map((p) => p.getAttribute("data-prop"));
    // theme (system, free) + title, variant, count, on — NOT the alias title-2
    expect(names).toEqual(expect.arrayContaining(["theme", "title", "variant", "count", "on"]));
    expect(names).not.toContain("title-2");
    expect(root.querySelector('[data-control="theme"]')).toBeTruthy();
  });

  it("renders the right input per type (enum→select, boolean→checkbox, number/string→input)", () => {
    buildGallery(root, [TAG]);
    expect(root.querySelector('select[data-control="variant"]')).toBeTruthy();
    expect(root.querySelector('select[data-control="theme"]')).toBeTruthy();
    expect(root.querySelector('input[type="checkbox"][data-control="on"]')).toBeTruthy();
    expect(root.querySelector('input[type="number"][data-control="count"]')).toBeTruthy();
    expect(root.querySelector('input[type="text"][data-control="title"]')).toBeTruthy();
  });

  it("driving a control drives the live element's attribute (and re-renders it)", () => {
    buildGallery(root, [TAG]);
    const el = root.querySelector(`.gallery-stage ${TAG}`);

    const title = root.querySelector('[data-control="title"]');
    title.value = "hello";
    title.dispatchEvent(new Event("input", { bubbles: true }));
    expect(el.getAttribute("title")).toBe("hello");
    expect(el.shadowRoot.textContent).toContain("hello");

    title.value = "";
    title.dispatchEvent(new Event("input", { bubbles: true }));
    expect(el.getAttribute("title")).toBeNull(); // cleared when emptied

    const variant = root.querySelector('[data-control="variant"]');
    variant.value = "b";
    variant.dispatchEvent(new Event("change", { bubbles: true }));
    expect(el.getAttribute("variant")).toBe("b");

    const on = root.querySelector('[data-control="on"]');
    on.checked = true;
    on.dispatchEvent(new Event("change", { bubbles: true }));
    expect(el.getAttribute("on")).toBe("true"); // boolean on → "true"
    on.checked = false;
    on.dispatchEvent(new Event("change", { bubbles: true }));
    expect(el.getAttribute("on")).toBeNull(); // boolean off → attribute removed
  });

  it("the theme control drives the element's theme attribute", () => {
    buildGallery(root, [TAG]);
    const el = root.querySelector(`.gallery-stage ${TAG}`);
    const theme = root.querySelector('[data-control="theme"]');
    theme.value = "dark";
    theme.dispatchEvent(new Event("change", { bubbles: true }));
    expect(el.getAttribute("theme")).toBe("dark");
  });

  it("setChromeTheme stamps the mounted component so it tracks the chrome", () => {
    const api = buildGallery(root, [TAG]);
    api.setChromeTheme("dark");
    expect(root.querySelector(`.gallery-stage ${TAG}`).getAttribute("theme")).toBe("dark");
    // the theme control reflects the chrome default
    expect(root.querySelector('[data-control="theme"]').value).toBe("dark");
    api.setChromeTheme("auto");
    expect(root.querySelector(`.gallery-stage ${TAG}`).getAttribute("theme")).toBeNull();
  });

  it("a component with no driveable props still shows its theme control, nothing faked", () => {
    buildGallery(root, [TAG2]);
    // TAG2 has no own manifest props — only the free theme system control
    const names = [...root.querySelectorAll(".gallery-props__controls [data-prop]")].map((p) =>
      p.getAttribute("data-prop")
    );
    expect(names).toEqual(["theme"]);
  });

  it("an empty catalogue renders an empty state, not a crash", () => {
    const api = buildGallery(root, []);
    expect(api.count).toBe(0);
    expect(root.querySelector(".gallery-empty")).toBeTruthy();
    expect(root.querySelector(".gallery-sidebar")).toBeNull();
  });
});
