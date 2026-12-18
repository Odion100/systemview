// THE SELF-CONTAINED BUNDLE ENTRY — RFC-080's "runs anywhere" face. esbuild bundles this (lib mode,
// ESM, code-split) into a payload that carries its own React runtime, so a page shipping NO
// framework can load it as `<script type="module">` and use the custom elements directly. Built by
// `yarn build:components` → `components.build/`.
//
// The light shells register immediately; the heavy chat rides a split chunk loaded only when a
// transport attaches (see sv-agent-chat.js), which is what keeps this payload small enough to inject
// into a foreign page.

import "./sv-agent-chat";
import "./sv-button";
import "./sv-badge";
import "./sv-toggle";
import "./sv-frame";
import "./sv-lifecycle";
import { catalogueTags } from "./catalogue";

export { defineElement, defineReactComponent, SYSTEM_PROPS } from "./boundary";
export { catalogue, catalogueTags, getComponent, subscribeCatalogue } from "./catalogue";
export { place, placeFloating, loadAndPlace, createPlacedElement, restoreSlot } from "./place";
export { buildGallery } from "./gallery";

export const CATALOGUE = catalogueTags();
