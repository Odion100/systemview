// LIVING SPEC for RFC-080 c-runs-no-framework: the self-contained component bundle renders in a page
// that ships NO framework. Loads the built entry (run `yarn build:components` first) as a module in
// an otherwise-empty page in headless Chrome, mounts <sv-agent-chat>, and asserts it rendered inside
// a shadow root while the page itself had no React global. Exit 0 = proven, 1 = failed.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { renderInHeadless } from "./_headless.mjs";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "components.build");
const fail = (m) => {
  console.error("c-runs-no-framework: FAIL —", m);
  process.exit(1);
};

if (!fs.existsSync(path.join(DIR, "lib.entry.js")))
  fail("components.build/lib.entry.js missing — run `yarn build:components` first");

const PAGE = `<!doctype html><html><body><div id="log">pending</div>
<script type="module">
  import "./lib.entry.js";
  const host = document.createElement("sv-agent-chat");
  document.body.appendChild(host);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const el = host.shadowRoot ? host.shadowRoot.querySelector(".sv-agent-chat__empty") : null;
    document.getElementById("log").textContent = JSON.stringify({
      hasShadow: !!host.shadowRoot,
      rendered: el ? el.textContent : null,
      reactOnWindow: typeof window.React,
    });
  }));
</script></body></html>`;

try {
  const raw = await renderInHeadless({ dir: DIR, page: PAGE, readExpr: `document.getElementById('log').textContent` });
  const result = JSON.parse(raw);
  console.log("c-runs-no-framework result:", JSON.stringify(result));
  if (result.reactOnWindow !== "undefined") fail("the page had a React global — not a frameworkless page");
  if (!result.hasShadow) fail("no shadow root — the element did not upgrade");
  if (!result.rendered || !/transport/i.test(result.rendered)) fail(`element did not render (got: ${result.rendered})`);
  console.log("c-runs-no-framework: PROVEN — frameworkless page, bundle carried its own runtime, shadow rendered.");
  process.exit(0);
} catch (e) {
  fail(String((e && e.stack) || e));
}
