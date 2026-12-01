// The Component Library app surface (RFC-080 slice 6). Thin glue: the three-pane browser lives in the
// LIBRARY (buildGallery), so this loads the self-contained bundle — which registers every catalogued
// tag and exports the catalogue API + the builder — renders it, wires the chrome's light/dark toggle
// to the mounted components, and keeps the sidebar in step with the LIVE catalogue (a component an
// agent compiles on the fly appears without a reload).
import { catalogueTags, subscribeCatalogue, buildGallery } from "/lib/lib.entry.js";

const mount = document.getElementById("gallery");
const toggle = document.getElementById("theme-toggle");
const toggleLabel = document.getElementById("theme-toggle-label");

// Default to the OS. The header toggle flips between light and dark from there.
let dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;

let api = buildGallery(mount, catalogueTags());

function applyChrome() {
  document.documentElement.classList.toggle("sv-dark", dark);
  toggleLabel.textContent = dark ? "Light" : "Dark"; // the button names what it switches TO
  // Components track the chrome by default (their own theme control still overrides afterwards).
  api.setChromeTheme(dark ? "dark" : "light");
}

toggle.addEventListener("click", () => {
  dark = !dark;
  applyChrome();
});

// Rebuild when the catalogue grows — a late registration (an agent's live build) joins the sidebar.
subscribeCatalogue((snapshot) => {
  api = buildGallery(mount, snapshot.map((e) => e.tag));
  applyChrome();
  window.__galleryCount = api.count;
});

applyChrome();

// Signals for the shell and a headless proof: the gallery rendered, and how many it shows.
window.__galleryReady = true;
window.__galleryCount = api.count;
