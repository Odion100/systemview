// LIVING SPEC for RFC-080 c-compile-on-the-fly + c-agent-places, end to end: an agent writes a
// component against the library, the system COMPILES it in-process (SystemView.compileComponent,
// bundled), and the window LOADS and PLACES it live at a target — no app rebuild. This is the full
// build-and-place loop: compile (hub/Node) → loadAndPlace (window).
//
// The compile runs here in Node via the hub's own compileComponent module (the same function the
// SystemView.compileComponent verb exposes). The load+place runs in real headless Chrome using the
// library bundle's loadAndPlace. Exit 0 = proven, 1 = failed.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
import { renderInHeadless } from "./_headless.mjs";

const require = createRequire(import.meta.url);
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "components.build");
const { compileComponent } = require("../api/compileComponent");
const fail = (m) => {
  console.error("compile-and-place: FAIL —", m);
  process.exit(1);
};

if (!fs.existsSync(path.join(DIR, "lib.entry.js")))
  fail("components.build/lib.entry.js missing — run `yarn build:components` first");

// The component an agent writes — against the library, as source. It registers its own tag.
const AGENT_SOURCE = `
  import { defineReactComponent } from "sv-lib";
  import React from "react";
  function Proof({ label }) {
    return React.createElement("div", { className: "agent-made" }, "agent-built: " + (label || ""));
  }
  defineReactComponent("sv-proofcomp", Proof, { observed: ["label"], styles: ".agent-made{color:rgb(3,7,11)}" });
`;

const compiled = await compileComponent({ source: AGENT_SOURCE, bundled: true });
if (!compiled.ok) fail(`the hub did not compile the agent's component: ${compiled.error}`);
console.log(`compiled on the fly: ${compiled.js.length} bytes (self-contained)`);

const PAGE = `<!doctype html><html><body><div id="log">pending</div><div id="slot"></div>
<script>window.__agentJs = ${JSON.stringify(compiled.js)};</script>
<script type="module">
  import { loadAndPlace } from "./lib.entry.js";
  const slot = document.getElementById("slot");
  (async () => {
    try {
      const h = await loadAndPlace({ js: window.__agentJs, component: "sv-proofcomp", props: { label: "on-the-fly" }, target: slot });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      document.getElementById("log").textContent = JSON.stringify({
        placedInTarget: slot.querySelector("sv-proofcomp") === h.element,
        hasShadow: !!h.element.shadowRoot,
        rendered: h.element.shadowRoot ? h.element.shadowRoot.textContent : null,
        reactOnWindow: typeof window.React,
      });
    } catch (e) {
      document.getElementById("log").textContent = JSON.stringify({ error: String((e && e.message) || e) });
    }
  })();
</script></body></html>`;

try {
  const raw = await renderInHeadless({ dir: DIR, page: PAGE, readExpr: `document.getElementById('log').textContent`, settleMs: 3500 });
  const result = JSON.parse(raw);
  console.log("compile-and-place result:", JSON.stringify(result));
  if (result.error) fail(`the window threw loading/placing the compiled component: ${result.error}`);
  if (result.reactOnWindow !== "undefined") fail("a framework global appeared — this was not a frameworkless page");
  if (!result.placedInTarget) fail("the compiled component was not placed at the target");
  if (!result.hasShadow) fail("the compiled component did not upgrade (no shadow root)");
  if (!result.rendered || !/agent-built: on-the-fly/.test(result.rendered))
    fail(`the compiled component did not render its content live (got: ${result.rendered})`);
  console.log("compile-and-place: PROVEN — an agent-written component compiled in-process, loaded, and mounted live at a target.");
  process.exit(0);
} catch (e) {
  fail(String((e && e.stack) || e));
}
