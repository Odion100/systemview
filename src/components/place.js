// THE MOUNT PRIMITIVE (RFC-080 slice 4). One function places a catalogued component — give it a
// component name, its props, and a target, and the component appears there live. Two front-ends
// call it and they are the same act at different grains (RFC §"the placement layer"): the markdown
// `::component` directive is the DECLARATIVE mount (authored into a document), and the agent
// build-and-place MCP verb — slice 5 — is the IMPERATIVE mount (placed on the fly). Both resolve
// through here so a directive places exactly as the verb would (c-directive-is-a-mount).
//
// What it places is always the same custom element the boundary defines; only the TARGET differs.
// This file owns resolving (component → a registered tag) and applying props the boundary's way
// (string props as attributes, rich props as a property). Targets and persistence build on top.

import { CATALOGUE } from "./index";

// A rich (non-string) prop rides as an element PROPERTY — the boundary reads el.props for the
// transport, history, anything that is not a string attribute. A string prop rides as an ATTRIBUTE
// so it shows up in observedAttributes and re-renders on change. This split is the boundary's
// contract (src/components/boundary.js), mirrored here so both faces apply props identically.
function applyProps(el, props = {}) {
  const rich = {};
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (typeof v === "string") el.setAttribute(k, v);
    else if (typeof v === "number" || typeof v === "boolean") el.setAttribute(k, String(v));
    else rich[k] = v; // objects, arrays, functions — the transport and friends
  }
  if (Object.keys(rich).length) el.props = rich;
}

// Resolve a component name to its custom-element tag. The catalogue is the vocabulary a placement
// is bounded by — an agent mounts a library component, never freehand DOM (RFC non-goal). A name
// off the catalogue is refused loudly rather than mounting an empty unknown element.
export function resolveTag(component) {
  if (!component) throw new Error("place: no component named");
  if (!CATALOGUE.includes(component))
    throw new Error(`place: "${component}" is not a catalogued component (have: ${CATALOGUE.join(", ")})`);
  if (typeof customElements !== "undefined" && !customElements.get(component))
    throw new Error(`place: "${component}" is catalogued but its tag is not registered — import the library first`);
  return component;
}

// Build a placed element without attaching it — the shared core. The declarative face hands this to
// React via a ref; the imperative face (place) attaches it to a target itself.
export function createPlacedElement({ component, props }) {
  const tag = resolveTag(component);
  const el = document.createElement(tag);
  applyProps(el, props);
  return el;
}

// The imperative mount: place a component at a target and return a handle. `target` is a DOM node to
// append into (slot resolution and floating/pinned targets layer on top in the next step). Returns
// { element, update(nextProps), unplace() } so a caller can re-point or remove the placement.
export function place({ component, props, target }) {
  const el = createPlacedElement({ component, props });
  if (!target || typeof target.appendChild !== "function")
    throw new Error("place: target must be a DOM node to mount into");
  target.appendChild(el);
  return {
    element: el,
    update(nextProps) {
      applyProps(el, nextProps);
    },
    unplace() {
      if (el.parentNode) el.parentNode.removeChild(el);
    },
  };
}
