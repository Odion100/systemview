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
import { savePlacement, loadPlacement } from "./placements";
import resolveTarget from "../spotlightTargets";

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

// Build an element for a tag that is REGISTERED but not in the static catalogue — an on-the-fly
// component an agent compiled and loaded (c-compile-on-the-fly). The bound is still real: the tag
// must be a defined custom element, not freehand DOM — it just was registered dynamically rather
// than shipped in the catalogue.
export function createRegisteredElement({ component, props }) {
  if (!component) throw new Error("place: no component named");
  if (typeof customElements === "undefined" || !customElements.get(component))
    throw new Error(`place: "${component}" is not a registered custom element — load its module first`);
  const el = document.createElement(component);
  applyProps(el, props);
  return el;
}

// The imperative mount: place a component at a target and return a handle. `target` is a DOM node to
// append into. Pass `slot` to make it a PERSISTENT placement — the binding (component + serializable
// props) is recorded so re-pointing the slot survives a reload (c-placement-persists); the live
// rich props are not stored, they are re-supplied on restore. Returns { element, update, unplace }.
export function place({ component, props, target, slot }) {
  const el = createPlacedElement({ component, props });
  if (!target || typeof target.appendChild !== "function")
    throw new Error("place: target must be a DOM node to mount into");
  target.appendChild(el);
  if (slot) savePlacement(slot, { component, props });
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

// BUILD-AND-PLACE, window half (RFC-080 slice 5, c-agent-places). The agent's component was
// compiled on the hub (SystemView.compileComponent, bundled) into a self-contained ES module; this
// loads that module so it registers its tag, then places the tag at a target through the same
// primitive a catalogued component uses. The module is loaded from a blob URL — webpackIgnore keeps
// CRA's bundler from trying to resolve a runtime URL — and the URL is revoked once imported.
// Returns the place handle. This is the other side of the compile verb: compile (hub) → place
// (window), so an agent puts interface in front of the user on the spot.
export async function loadAndPlace({ js, component, props, target }) {
  if (!js || typeof js !== "string") throw new Error("loadAndPlace: js must be the compiled module source");
  if (!component) throw new Error("loadAndPlace: component (the tag the module registers) must be named");
  if (!target || typeof target.appendChild !== "function") throw new Error("loadAndPlace: target must be a DOM node");
  const url = URL.createObjectURL(new Blob([js], { type: "text/javascript" }));
  try {
    await import(/* webpackIgnore: true */ url);
  } finally {
    URL.revokeObjectURL(url);
  }
  if (typeof customElements !== "undefined" && customElements.whenDefined) {
    await customElements.whenDefined(component);
  }
  const el = createRegisteredElement({ component, props });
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

// A FLOATING target: place a component in a panel that hovers over an element being discussed
// (RFC-080 placement layer — one of the targets for c-place-at-target). `anchor` is a live DOM node
// or a SEMANTIC address resolved the same way the spotlight resolves what an agent points at (a
// region name like "scratchpad", a {selector}, a {namespace}) — never raw coordinates, so it lands
// right at any window size and refuses honestly when the anchor does not resolve to an element. The panel is
// a fixed container positioned BELOW the anchor (r.bottom + 6), flipped above when it would fall off the bottom
// and clamped to the viewport (the same positioning the colour picker uses), repositioned on scroll
// and resize. unplace() removes the panel AND its listeners.
export function placeFloating({ component, props, anchor, size }) {
  const anchorEl = anchor && anchor.nodeType === 1 ? anchor : resolveTarget(anchor);
  if (!anchorEl) throw new Error(`placeFloating: anchor did not resolve: ${JSON.stringify(anchor)}`);

  const container = document.createElement("div");
  container.className = "sv-floating-placement";
  Object.assign(container.style, {
    position: "fixed",
    zIndex: "2147483000",
    width: `${(size && size.w) || 360}px`,
    height: `${(size && size.h) || 480}px`,
  });
  document.body.appendChild(container);

  const handle = place({ component, props, target: container });

  const reposition = () => {
    const r = anchorEl.getBoundingClientRect();
    const W = container.offsetWidth || (size && size.w) || 360;
    const H = container.offsetHeight || (size && size.h) || 480;
    const left = Math.min(Math.max(8, r.left), window.innerWidth - W - 8);
    const below = r.bottom + 6;
    const top = below + H > window.innerHeight - 8 ? Math.max(8, r.top - H - 6) : below;
    container.style.left = `${left}px`;
    container.style.top = `${top}px`;
  };
  reposition();
  // capture:true so a scroll in any ancestor container repositions, not only window scroll.
  window.addEventListener("scroll", reposition, true);
  window.addEventListener("resize", reposition);

  return {
    element: handle.element,
    container,
    reposition,
    update: handle.update,
    unplace() {
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
      if (container.parentNode) container.parentNode.removeChild(container);
    },
  };
}

// Re-place a slot's remembered binding after a reload. The stored binding carries the component and
// its serializable props; `liveProps` re-supplies the rich props that could not persist (a
// transport, a history). Returns the handle, or null if the slot holds no binding. This is how "the
// side chat stays that chat across reloads" is honoured — the arrangement is read back and mounted.
export function restoreSlot(slot, target, liveProps = {}) {
  const binding = loadPlacement(slot);
  if (!binding) return null;
  return place({
    component: binding.component,
    props: { ...binding.props, ...liveProps },
    target,
    slot, // re-record so a round-trip restore keeps the binding intact
  });
}
