// LIVING SPEC for RFC-080 c-boundary-seals, the REACH-IN half the jsdom suite can't reach: a CSS
// cascade property jsdom does not resolve across a shadow boundary. This drives real Chrome and
// OBSERVES it: the host page's head carries `.greet { color: rgb(9,9,9) }`; the component mounts a
// `.greet` node with its OWN shadow style `color: rgb(1,2,3)`. If the shadow node computes to
// rgb(1,2,3), the host's rule did NOT reach in and the component's DID apply — both directions of
// the sentence, now measured. (Leak-out and the DOM-isolation half are the jest suite's.)
//
// Loads the built bundle (run `yarn build:components` first) for defineElement. Exit 0 = proven.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { renderInHeadless } from "./_headless.mjs";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "components.build");
const fail = (m) => {
  console.error("c-boundary-seals (reach-in): FAIL —", m);
  process.exit(1);
};

if (!fs.existsSync(path.join(DIR, "lib.entry.js")))
  fail("components.build/lib.entry.js missing — run `yarn build:components` first");

const PAGE = `<!doctype html><html><head>
  <style>.greet { color: rgb(9, 9, 9) !important; }</style>
</head><body><div id="log">pending</div>
<script type="module">
  import { defineElement } from "./lib.entry.js";
  defineElement("sv-seal-probe", {
    styles: ".greet { color: rgb(1, 2, 3); }",
    mount(c) { const p = document.createElement("p"); p.className = "greet"; p.textContent = "x"; c.appendChild(p); },
  });
  const el = document.createElement("sv-seal-probe");
  document.body.appendChild(el);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const p = el.shadowRoot.querySelector(".greet");
    const shadowColor = getComputedStyle(p).color;
    // A light-DOM .greet for contrast — it SHOULD take the host's rgb(9,9,9).
    const light = document.createElement("p"); light.className = "greet"; document.body.appendChild(light);
    const lightColor = getComputedStyle(light).color;
    document.getElementById("log").textContent = JSON.stringify({ shadowColor, lightColor });
  }));
</script></body></html>`;

try {
  const raw = await renderInHeadless({ dir: DIR, page: PAGE, readExpr: `document.getElementById('log').textContent` });
  const result = JSON.parse(raw);
  console.log("c-boundary-seals reach-in result:", JSON.stringify(result));
  if (result.lightColor !== "rgb(9, 9, 9)")
    fail(`host rule not active in light DOM (got ${result.lightColor}) — the test itself is wrong`);
  if (result.shadowColor === "rgb(9, 9, 9)") fail("host CSS REACHED IN — the shadow node took the host's color");
  if (result.shadowColor !== "rgb(1, 2, 3)")
    fail(`component's own style did not apply inside the shadow (got ${result.shadowColor})`);
  console.log("c-boundary-seals (reach-in): PROVEN — host rule applied in light DOM, did NOT cross into the shadow; component's own style won inside.");
  process.exit(0);
} catch (e) {
  fail(String((e && e.stack) || e));
}
