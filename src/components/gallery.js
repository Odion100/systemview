// THE GALLERY (RFC-080 slice 6) — the catalogue made browsable. buildGallery renders, for every
// catalogued component, a card holding the live component in a stage and KNOBS: one control per
// observed attribute that drives the component (the boundary re-renders on an observed-attribute
// change). It is part of the LIBRARY, not a separate app's private code — the Component Library
// built-in app (gallery/) is a thin surface that calls this with the catalogue. Driven entirely by
// the catalogue and each element's observedAttributes, so it stays right as components are added.

function knob(el, attr) {
  const label = document.createElement("label");
  label.className = "gallery-knob";
  const name = document.createElement("span");
  name.className = "gallery-knob__name";
  name.textContent = attr;
  const input = document.createElement("input");
  input.type = "text";
  input.className = "gallery-knob__input";
  input.setAttribute("data-knob", attr);
  input.value = el.getAttribute(attr) || "";
  input.placeholder = attr;
  // Driving the knob drives the component: set/clear the attribute, and the shadow re-renders.
  input.addEventListener("input", () => {
    if (input.value === "") el.removeAttribute(attr);
    else el.setAttribute(attr, input.value);
  });
  label.appendChild(name);
  label.appendChild(input);
  return label;
}

function card(tag) {
  const el = document.createElement(tag);
  const cls = typeof customElements !== "undefined" ? customElements.get(tag) : null;
  const observed = (cls && cls.observedAttributes) || [];

  const section = document.createElement("section");
  section.className = "gallery-card";
  section.setAttribute("data-component", tag);

  const head = document.createElement("header");
  head.className = "gallery-card__head";
  const title = document.createElement("h2");
  title.className = "gallery-card__title";
  title.textContent = tag;
  head.appendChild(title);
  section.appendChild(head);

  const knobs = document.createElement("div");
  knobs.className = "gallery-knobs";
  if (observed.length) {
    observed.forEach((a) => knobs.appendChild(knob(el, a)));
  } else {
    const none = document.createElement("span");
    none.className = "gallery-knobs__none";
    none.textContent = "no attributes to drive";
    knobs.appendChild(none);
  }
  section.appendChild(knobs);

  const stage = document.createElement("div");
  stage.className = "gallery-stage";
  stage.appendChild(el);
  section.appendChild(stage);

  return section;
}

// Render the whole gallery into `root` for `catalogue` (the tags to show). Returns the count shown.
export function buildGallery(root, catalogue = []) {
  if (!root) throw new Error("buildGallery: a root element is required");
  root.innerHTML = "";
  if (!catalogue.length) {
    const empty = document.createElement("p");
    empty.className = "gallery-empty";
    empty.textContent = "No components in the catalogue yet.";
    root.appendChild(empty);
    return 0;
  }
  catalogue.forEach((tag) => root.appendChild(card(tag)));
  return catalogue.length;
}
