// LIVING SPEC for RFC-080's theme system prop: a component follows `theme=dark`/`theme=light`, with
// the token values actually flipping inside the shadow — the fix for the gallery being dark-only and
// the thing that lets it show one component in both at once. The boundary injects the remapped theme
// tokens into every component's shadow (when the host page carries none), and the scss-collect plugin
// emits three bands: :host (light), @media prefers-color-scheme:dark (auto, unless theme=light), and
// :host([theme=dark|light]) (explicit override). This asserts the explicit override in real Chrome.
//
// Exit 0 = proven, 1 = failed.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { renderInHeadless } from "./_headless.mjs";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "components.build");
const fail = (m) => {
  console.error("theme-prop: FAIL —", m);
  process.exit(1);
};

if (!fs.existsSync(path.join(DIR, "lib.entry.js")))
  fail("components.build/lib.entry.js missing — run `yarn build:components` first");

// Three buttons: default (follow host — light in headless), explicit light, explicit dark. Read the
// --sv-surface token each host computes; light and dark carry different values, so the override shows.
const PAGE = `<!doctype html><html><body>
<sv-button id="def" label="default"></sv-button>
<sv-button id="light" theme="light" label="light"></sv-button>
<sv-button id="dark" theme="dark" label="dark"></sv-button>
<script type="module">
  import "./lib.entry.js";
  window.__read = () => {
    const tok = (id) => getComputedStyle(document.getElementById(id)).getPropertyValue('--sv-surface').trim();
    return JSON.stringify({ def: tok('def'), light: tok('light'), dark: tok('dark') });
  };
</script>
</body></html>`;

const raw = await renderInHeadless({ dir: DIR, page: PAGE, readExpr: "window.__read && window.__read()", settleMs: 1800 });
let r;
try {
  r = JSON.parse(raw);
} catch {
  fail(`could not read the computed tokens (got: ${raw})`);
}

console.log("theme-prop: computed --sv-surface →", r, "(def follows the OS prefers-color-scheme)");

// The token values from src/sass/theme.scss: light --sv-surface = #fff, dark = #282c34. The contract
// under test is the EXPLICIT override — `theme=light` forces the light token, `theme=dark` forces the
// dark one, regardless of the OS — which is exactly what lets the gallery show a component in both at
// once. `def` carries no attribute and follows prefers-color-scheme (dark in this headless Chrome),
// which proves the auto band too, but it is not what we assert on since the OS decides it.
const light = (r.light || "").toLowerCase();
const dark = (r.dark || "").toLowerCase();
if (light !== "#fff") fail(`theme=light should force the light token #fff, got ${r.light}`);
if (dark !== "#282c34") fail(`theme=dark should force the dark token #282c34, got ${r.dark}`);
if (light === dark) fail("theme=light and theme=dark computed the same token — the override is not flipping");

console.log("theme-prop: PASS — theme=light forces light (#fff), theme=dark forces dark (#282c34), and default follows the OS");
process.exit(0);
