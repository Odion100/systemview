// THE COMPONENT LIBRARY — RFC-080. The catalogue (the surfaces that exist, each a self-standing
// custom element) and the boundary that makes each one framework-free at the tag. This is the
// SOURCE entry: same-React consumers (SystemView's own window, and in slice 3 autobot's panel via
// its own build) import from here and the custom elements self-register. The self-contained bundle
// for frameworkless pages is `lib.entry.js`, built by `yarn build:components`.

// Importing a component module registers its tag — the catalogue is the set of modules imported here.
import "./sv-agent-chat";

export { defineElement, defineReactComponent } from "./boundary";

// The placement layer (RFC-080 slice 4/5) — the mount primitive and its faces, part of the
// library's public surface: place a catalogued component at a target, float one over an anchor,
// persist a slot, or load-and-place an on-the-fly component the hub just compiled.
export { place, placeFloating, loadAndPlace, createPlacedElement, restoreSlot } from "./place";
export { buildGallery } from "./gallery";

// The tags this library defines, for consumers that want to assert availability without poking
// customElements directly.
export const CATALOGUE = ["sv-agent-chat"];
