// THE COMPONENT LIBRARY — RFC-080. The catalogue (the surfaces that exist, each a self-standing
// custom element) and the boundary that makes each one framework-free at the tag. This is the
// SOURCE entry: same-React consumers (SystemView's own window, and in slice 3 autobot's panel via
// its own build) import from here and the custom elements self-register. The self-contained bundle
// for frameworkless pages is `lib.entry.js`, built by `yarn build:components`.

// Importing a component module registers its tag into the live catalogue (catalogue.js). The set of
// imports here is the seed catalogue this package ships; anything defined later (another app, a
// component an agent compiled on the fly) joins the same registry by being defined.
import "./sv-agent-chat";
import "./sv-button";
import "./sv-badge";
import "./sv-toggle";
import "./sv-frame";
import "./sv-lifecycle";
import { catalogueTags } from "./catalogue";

export { defineElement, defineReactComponent, SYSTEM_PROPS } from "./boundary";
export { catalogue, catalogueTags, getComponent, subscribeCatalogue } from "./catalogue";

// The placement layer (RFC-080 slice 4/5) — the mount primitive and its faces, part of the
// library's public surface: place a catalogued component at a target, float one over an anchor,
// persist a slot, or load-and-place an on-the-fly component the hub just compiled.
export { place, placeFloating, loadAndPlace, createPlacedElement, restoreSlot } from "./place";
export { buildGallery } from "./gallery";

// The seed tags, snapshotted after the imports above registered them — a back-compat convenience for
// a consumer that only wants availability. The LIVE source is catalogue()/subscribeCatalogue, which
// also sees components registered after load; the gallery uses those.
export const CATALOGUE = catalogueTags();
