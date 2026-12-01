// LIVING SPEC for RFC-080 styles-in-bundle: a component's compiled SCSS reaches INSIDE the shadow
// boundary. The heavy chat's styles are discarded by the old `--loader:.scss=empty` build; the fix
// compiles each SCSS import into registerStyles() (tools/esbuild-scss-collect.mjs) and the boundary
// injects the collected pool into every shadow root, updating it when a lazy chunk registers more.
//
// This proves the MECHANISM, headless and deterministic: load the bundle in a frameworkless page,
// set a transport so <sv-agent-chat> loads the heavy chat chunk, and assert the component's shadow
// root ends up carrying a real structural rule (`.markdown{padding…}`) that only exists in the
// chat's SCSS. The RENDERED-pixel proof (styled vs. default) is autobot's smoke+screenshot, which
// has the real transport. Exit 0 = proven, 1 = failed.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { renderInHeadless } from "./_headless.mjs";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "components.build");
const fail = (m) => {
  console.error("styles-in-shadow: FAIL —", m);
  process.exit(1);
};

if (!fs.existsSync(path.join(DIR, "lib.entry.js")))
  fail("components.build/lib.entry.js missing — run `yarn build:components` first");

const PAGE = `<!doctype html><html><body>
<div id="log">pending</div>
<div id="slot" style="height:600px;width:400px"></div>
<script type="module">
  import "./lib.entry.js";
  const host = document.createElement("sv-agent-chat");
  document.getElementById("slot").appendChild(host);
  // A transport (any truthy object) makes sv-agent-chat lazy-load the heavy chat chunk, whose SCSS
  // registers on chunk-eval — before React renders, so a fake transport is enough to exercise it.
  host.props = { service: { harness: {}, SystemView: {} }, "project-code": "systemview" };
  const started = Date.now();
  (function poll() {
    const styles = host.shadowRoot ? [...host.shadowRoot.querySelectorAll("style")].map((s) => s.textContent).join("\\n") : "";
    const hasStructural = /\\.markdown\\s*\\{[^}]*padding/.test(styles);
    if (hasStructural || Date.now() - started > 8000) {
      const cs = getComputedStyle(host);
      document.getElementById("log").textContent = JSON.stringify({
        hasShadow: !!host.shadowRoot,
        styleEls: host.shadowRoot ? host.shadowRoot.querySelectorAll("style").length : 0,
        poolBytes: styles.length,
        hasStructural,
        // The host page defines NO --sv-* tokens, so the boundary must inject the fallback theme:
        // --sv-bg then resolves on the shadow host rather than being empty (black-on-black).
        themeToken: cs.getPropertyValue("--sv-bg").trim(),
        // Given a 600px-tall slot, the fill chain (:host→.sv-host→content) must fill it, not
        // collapse to the header's ~61px.
        hostHeight: host.offsetHeight,
        reactOnWindow: typeof window.React,
      });
    } else {
      requestAnimationFrame(poll);
    }
  })();
</script></body></html>`;

try {
  const raw = await renderInHeadless({ dir: DIR, page: PAGE, readExpr: `document.getElementById('log').textContent`, settleMs: 6000 });
  const result = JSON.parse(raw);
  console.log("styles-in-shadow result:", JSON.stringify(result));
  if (result.reactOnWindow !== "undefined") fail("the page had a React global — not a frameworkless page");
  if (!result.hasShadow) fail("no shadow root — the element did not upgrade");
  if (!result.hasStructural)
    fail(`the chat's structural CSS (.markdown{…padding…}) never reached the shadow (pool ${result.poolBytes}B across ${result.styleEls} <style>)`);
  if (!result.themeToken)
    fail(`--sv-bg did not resolve in the shadow on a token-less page — the fallback theme was not injected (would be black-on-black)`);
  if (result.hostHeight < 500)
    fail(`the embed did not fill its 600px slot — collapsed to ${result.hostHeight}px (the 61px-header bug)`);
  console.log(
    `styles-in-shadow: PROVEN — structural CSS in the shadow (${result.poolBytes}B pool), fallback theme resolves (--sv-bg=${result.themeToken}), fills its slot (${result.hostHeight}px of 600).`
  );
  process.exit(0);
} catch (e) {
  fail(String((e && e.stack) || e));
}
