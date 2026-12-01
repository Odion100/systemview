// The Component Library app surface (RFC-080 slice 6). Thin glue: the three-pane browser lives in the
// LIBRARY (buildGallery), so this loads the self-contained bundle — which registers every catalogued
// tag and exports the catalogue API + the builder — renders it, FOLLOWS THE BROWSER'S light/dark, and
// keeps the sidebar in step with the LIVE catalogue (a component an agent compiles on the fly appears
// without a reload).
import { catalogueTags, subscribeCatalogue, buildGallery } from "/lib/lib.entry.js";

const mount = document.getElementById("gallery");
let api = buildGallery(mount, catalogueTags());

// FOLLOW THE BROWSER — no per-app toggle. The harness sets the room's light and every app follows it,
// exactly like SystemView's own window (src/atoms/appTheme.js). `window.systemview.theme` is exposed
// to every app page (ungated): current() is synchronous so the first paint is right, onChange tracks
// every flip of the browser's light/dark. A plain browser (dev/smoke, no bridge) falls back to
// prefers-color-scheme so the page still themes.
const host = window.systemview && window.systemview.theme;
const osDark = () => !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
let dark = osDark();
if (host) {
  try { dark = !!host.current().dark; } catch {}
}

function apply() {
  document.documentElement.classList.toggle("sv-dark", dark);
  // Components track the browser too — set each mounted element's `theme`; its own control still overrides.
  api.setChromeTheme(dark ? "dark" : "light");
}

if (host && typeof host.onChange === "function") {
  try { host.onChange((t) => { dark = !!t.dark; apply(); }); } catch {}
} else if (window.matchMedia) {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  if (mq.addEventListener) mq.addEventListener("change", (e) => { dark = e.matches; apply(); });
}

// Rebuild when the catalogue grows — a late registration (an agent's live build) joins the sidebar.
subscribeCatalogue((snapshot) => {
  api = buildGallery(mount, snapshot.map((e) => e.tag));
  apply();
  window.__galleryCount = api.count;
});

apply();

// Signals for the shell and a headless proof: the gallery rendered, and how many it shows.
window.__galleryReady = true;
window.__galleryCount = api.count;
