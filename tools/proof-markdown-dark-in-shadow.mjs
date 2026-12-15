// LIVING SPEC: the DARK half of the app's own stylesheets reaches a component's shadow root.
//
// The theme TOKENS were remapped onto :host long ago (proof-theme-prop). Everything else was not.
// The app authors its dark rules against the document's switch — `:root.sv-dark .md-callout { … }` —
// and `:root` cannot match inside a shadow root, so every one of those rules was dead code in the
// component bundle: 38 of them, including every dark rule for commit blocks, claims and objectives.
// The symptom was a chat that rendered its LIGHT markdown in both modes wherever it was embedded.
//
// scss-collect now remaps them into the same two dark bands the tokens use. This asserts the result
// in real Chrome, on a rule that is NOT a token — a hard-coded colour that only a remapped rule can
// deliver — so a regression in the remap cannot hide behind the tokens still working.
//
// Exit 0 = proven, 1 = failed.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { renderInHeadless } from "./_headless.mjs";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "components.build");
const fail = (m) => {
  console.error("markdown-dark-in-shadow: FAIL —", m);
  process.exit(1);
};

if (!fs.existsSync(path.join(DIR, "lib.entry.js")))
  fail("components.build/lib.entry.js missing — run `yarn build:components` first");

// src/atoms/Markdown/styles.scss: .md-commit__scope is #8e5aa8 light, #b48ad2 dark. Neither is a
// token, so the colour can only arrive through a collected rule.
const LIGHT = "rgb(142, 90, 168)";
const DARK = "rgb(180, 138, 210)";

const PAGE = `<!doctype html><html><body>
<div id="log">pending</div>
<div id="slot" style="height:600px;width:400px"></div>
<script type="module">
  import "./lib.entry.js";
  // One host per theme. A truthy transport makes sv-agent-chat lazy-load the heavy chat chunk,
  // whose SCSS — the markdown styles under test — registers on chunk-eval.
  const mk = (theme) => {
    const h = document.createElement("sv-agent-chat");
    h.setAttribute("theme", theme);
    document.getElementById("slot").appendChild(h);
    h.props = { service: { harness: {}, SystemView: {} }, "project-code": "systemview" };
    return h;
  };
  const light = mk("light"), dark = mk("dark");
  const pool = (h) => h.shadowRoot ? [...h.shadowRoot.querySelectorAll("style")].map((s) => s.textContent).join("\\n") : "";
  const started = Date.now();
  (function poll() {
    const ready = /md-commit__scope/.test(pool(light)) && /md-commit__scope/.test(pool(dark));
    if (ready || Date.now() - started > 9000) {
      const probe = (h) => {
        if (!h.shadowRoot) return "no-shadow";
        const wrap = document.createElement("div");
        wrap.className = "markdown";
        wrap.innerHTML = '<span class="md-commit__scope">x</span>';
        h.shadowRoot.appendChild(wrap);
        return getComputedStyle(wrap.querySelector(".md-commit__scope")).color;
      };
      document.getElementById("log").textContent = JSON.stringify({
        ready, light: probe(light), dark: probe(dark),
      });
      return;
    }
    setTimeout(poll, 150);
  })();
</script></body></html>`;

const raw = await renderInHeadless({ dir: DIR, page: PAGE, readExpr: `document.getElementById('log').textContent`, settleMs: 11000 });
let r;
try {
  r = JSON.parse(raw);
} catch {
  fail(`could not read the computed colours (got: ${raw})`);
}

console.log("markdown-dark-in-shadow: .md-commit__scope colour →", r);

if (r.light === "no-shadow" || r.dark === "no-shadow") fail("the component has no shadow root");
if (!r.ready) fail("the markdown stylesheet never registered in the shadow — the chat chunk did not load");
if (r.light !== LIGHT) fail(`theme=light should give the light markdown colour ${LIGHT}, got ${r.light}`);
if (r.dark !== DARK) fail(`theme=dark should give the DARK markdown colour ${DARK}, got ${r.dark} — the dark rules are not reaching the shadow`);

console.log(`markdown-dark-in-shadow: PASS — a non-token dark markdown rule flips inside the shadow (${LIGHT} → ${DARK})`);
process.exit(0);
