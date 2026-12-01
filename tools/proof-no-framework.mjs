// LIVING SPEC for RFC-080 c-runs-no-framework: the self-contained component bundle renders in a page
// that ships NO framework. Serves components.build/ (run `yarn build:components` first), loads the
// entry as a module in an otherwise-empty page in headless Chrome, mounts <sv-agent-chat>, and
// asserts it rendered inside a shadow root while the page itself had no React global.
//
// Exit 0 = proven, 1 = failed or could not run. Drives my OWN headless Chrome — never his window.
import http from "http";
import fs from "fs";
import path from "path";
import { spawn } from "child_process";
import { fileURLToPath } from "url";
import net from "net";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const WebSocket = require("ws");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "components.build");

const MIME = { ".js": "text/javascript", ".html": "text/html", ".map": "application/json" };
const freePort = () =>
  new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

function fail(msg) {
  console.error("c-runs-no-framework: FAIL —", msg);
  process.exit(1);
}

(async () => {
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

  const server = http.createServer((req, res) => {
    const url = req.url === "/" ? "/__proof.html" : req.url.split("?")[0];
    if (url === "/__proof.html") {
      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end(PAGE);
    }
    const file = path.join(DIR, url);
    if (!file.startsWith(DIR) || !fs.existsSync(file)) {
      res.writeHead(404);
      return res.end("nf");
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  const port = await freePort();
  await new Promise((r) => server.listen(port, "127.0.0.1", r));

  const dbg = await freePort();
  if (!fs.existsSync(chromePath)) {
    server.close();
    fail(`Chrome not found at ${chromePath}`);
  }
  const chrome = spawn(chromePath, [
    "--headless=new",
    "--disable-gpu",
    `--remote-debugging-port=${dbg}`,
    `--user-data-dir=/tmp/nf-proof-${dbg}`,
    `http://127.0.0.1:${port}/__proof.html`,
  ]);

  const get = (p) =>
    new Promise((res, rej) => {
      http
        .get({ host: "127.0.0.1", port: dbg, path: p }, (r) => {
          let b = "";
          r.on("data", (c) => (b += c));
          r.on("end", () => res(JSON.parse(b)));
        })
        .on("error", rej);
    });

  let targets = [];
  for (let i = 0; i < 20 && !targets.find((t) => t.type === "page"); i++) {
    await sleep(500);
    try {
      targets = await get("/json");
    } catch {}
  }
  const page = targets.find((t) => t.type === "page");
  if (!page) {
    chrome.kill();
    server.close();
    fail("no page target — Chrome did not come up");
  }

  let id = 0;
  const ws = new WebSocket(page.webSocketDebuggerUrl, { perMessageDeflate: false });
  await new Promise((r) => ws.on("open", r));
  const sendCmd = (method, params = {}) =>
    new Promise((resolve) => {
      const mid = ++id;
      const h = (raw) => {
        const m = JSON.parse(raw);
        if (m.id === mid) {
          ws.off("message", h);
          resolve(m.result);
        }
      };
      ws.on("message", h);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  await sendCmd("Runtime.enable");
  await sleep(1500);
  const out = await sendCmd("Runtime.evaluate", { expression: `document.getElementById('log').textContent` });
  ws.close();
  chrome.kill();
  server.close();

  let result;
  try {
    result = JSON.parse(out.result.value);
  } catch {
    fail(`could not read result: ${out.result && out.result.value}`);
  }
  console.log("c-runs-no-framework result:", JSON.stringify(result));
  if (result.reactOnWindow !== "undefined") fail("the page had a React global — not a frameworkless page");
  if (!result.hasShadow) fail("no shadow root — the element did not upgrade");
  if (!result.rendered || !/transport/i.test(result.rendered))
    fail(`element did not render its content (got: ${result.rendered})`);
  console.log("c-runs-no-framework: PROVEN — frameworkless page, bundle carried its own runtime, shadow rendered.");
  process.exit(0);
})().catch((e) => fail(String((e && e.stack) || e)));
