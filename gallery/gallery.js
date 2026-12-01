// The Component Library app surface (RFC-080 slice 6). Thin glue: the gallery logic lives in the
// LIBRARY (buildGallery), so this just loads the self-contained bundle — which registers every
// catalogued tag and exports the catalogue + the builder — and renders it. Driven by CATALOGUE, so
// the app shows whatever the library publishes with no change here.
import { CATALOGUE, buildGallery } from "/lib/lib.entry.js";

const count = buildGallery(document.getElementById("gallery"), CATALOGUE);

// Signals for the shell and a headless proof: the gallery rendered, and how many it shows.
window.__galleryReady = true;
window.__galleryCount = count;
