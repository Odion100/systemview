// LIVING PROOF for the Component Library gallery (RFC-080 slice 6) — does it DISPLAY properly?
// Serves the real gallery/ surface + the built components.build bundle, loads it in my own headless
// Chrome (never his window) with a FAKE agent bridge injected (sessions + open), so the chat renders
// its FULL self the way it does in the shell. Checks what actually rendered:
//   - the 3-pane browser is there and the sidebar lists the catalogue;
//   - selecting sv-button mounts ONE live component in the stage (shadow root, a real button);
//   - selecting sv-agent-chat points at ONE live agent (not the strip, not an empty box) and renders
//     the FULL chat — the hovering agent and its stuff — via the manifest's agent picker;
//   - light and dark both render.
// Captures screenshots to /tmp so the render can be LOOKED AT. Exit 0 / 1.
import http from "http";
import fs from "fs";
import path from "path";
import net from "net";
import { spawn } from "child_process";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const WebSocket = require("ws");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const GALLERY = path.join(ROOT, "gallery");
const BUNDLE = path.join(ROOT, "components.build");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const MIME = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".map": "application/json", ".json": "application/json" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (m) => { console.error("gallery-display: FAIL —", m); process.exit(1); };
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });

if (!fs.existsSync(path.join(BUNDLE, "lib.entry.js"))) fail("components.build/lib.entry.js missing — run `yarn build:components`");

// A fake host bridge: theme (so the gallery themes) + agent (sessions so the picker fills, open so the
// chat mounts its full UI against an empty history). This stands in for the shell's real bridge.
const FAKE_BRIDGE = `
  window.systemview = {
    theme: { current: () => ({ dark: false }), onChange: () => () => {} },
    agent: {
      sessions: async () => [{ projectCode: "systemview-test" }, { projectCode: "buapi" }],
      open: async () => ({
        onEvent: () => () => {}, send: () => {}, answerPermission: () => {}, interrupt: () => {},
        history: async () => [], initialEvents: [], dispose: () => {}, kill: () => {},
      }),
    },
  };
`;

const server = http.createServer((req, res) => {
  let url = req.url.split("?")[0];
  if (url === "/") url = "/index.html";
  const file = url.startsWith("/lib/") ? path.join(BUNDLE, url.slice(5)) : path.join(GALLERY, url);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end("nf"); }
  res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  const port = await freePort();
  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  const dbg = await freePort();
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--force-color-profile=srgb", `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-gallery-${dbg}`, "--window-size=1280,860", "about:blank"]);
  const cleanup = () => { try { chrome.kill(); } catch {} try { server.close(); } catch {} };

  try {
    const getJson = (p) => new Promise((res, rej) => { http.get({ host: "127.0.0.1", port: dbg, path: p }, (r) => { let b = ""; r.on("data", (c) => (b += c)); r.on("end", () => res(JSON.parse(b))); }).on("error", rej); });
    let targets = [];
    for (let i = 0; i < 20 && !targets.find((t) => t.type === "page"); i++) { await sleep(500); try { targets = await getJson("/json"); } catch {} }
    const target = targets.find((t) => t.type === "page");
    if (!target) fail("Chrome did not come up");
    let id = 0;
    const ws = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false });
    await new Promise((r) => ws.on("open", r));
    const cmd = (method, params = {}) => new Promise((resolve) => { const mid = ++id; const h = (raw) => { const m = JSON.parse(raw); if (m.id === mid) { ws.off("message", h); resolve(m.result); } }; ws.on("message", h); ws.send(JSON.stringify({ id: mid, method, params })); });
    const evalIn = async (expr) => { const r = await cmd("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + " / " + expr.slice(0, 70)); return r.result.value; };
    const shot = async (name) => { const r = await cmd("Page.captureScreenshot", { format: "png" }); const f = `/tmp/gallery-${name}.png`; fs.writeFileSync(f, Buffer.from(r.data, "base64")); console.log("  shot:", f); };

    await cmd("Page.enable");
    await cmd("Runtime.enable");
    await cmd("Page.addScriptToEvaluateOnNewDocument", { source: FAKE_BRIDGE });
    await cmd("Page.navigate", { url: `http://127.0.0.1:${port}/` });
    await sleep(1800);

    for (let i = 0; i < 20; i++) { if (await evalIn("!!window.__galleryReady")) break; await sleep(300); }
    if (!(await evalIn("!!window.__galleryReady"))) fail("gallery never signalled ready");
    const tagList = JSON.parse(await evalIn("JSON.stringify([...document.querySelectorAll('.gallery-sidebar__item')].map(b=>b.getAttribute('data-tag')))") || "[]");
    console.log("  sidebar tags:", tagList.join(", "));
    if (!tagList.includes("sv-agent-chat")) fail("sidebar missing sv-agent-chat");
    if (!(await evalIn("!!document.querySelector('.gallery-sidebar') && !!document.querySelector('.gallery-stage') && !!document.querySelector('.gallery-props')"))) fail("3-pane layout missing");

    // sv-button — one live component.
    await evalIn("document.querySelector('.gallery-sidebar__item[data-tag=\"sv-button\"]')?.click()");
    await sleep(400);
    const btn = JSON.parse(await evalIn(`(() => { const el=document.querySelector('.gallery-stage__mount > *'); const b=el&&el.shadowRoot&&el.shadowRoot.querySelector('button.sv-btn'); return JSON.stringify({ tag: el&&el.tagName.toLowerCase(), only: document.querySelectorAll('.gallery-stage__mount > *').length, buttonText: b&&b.textContent }); })()`));
    console.log("  sv-button:", JSON.stringify(btn));
    if (btn.tag !== "sv-button" || btn.only !== 1 || !btn.buttonText) fail("sv-button did not mount as one live component");
    await shot("light-button");

    // sv-agent-chat — points at ONE live agent (not the strip, not empty) and renders the FULL chat.
    await evalIn("document.querySelector('.gallery-sidebar__item[data-tag=\"sv-agent-chat\"]')?.click()");
    await sleep(2500); // the heavy chat is a lazy chunk + a transport open
    const chat = JSON.parse(await evalIn(`(() => {
      const el = document.querySelector('.gallery-stage__mount > sv-agent-chat');
      const sr = el && el.shadowRoot;
      const agent = el && el.getAttribute('agent');
      const placeholder = sr && sr.querySelector('.sv-agent-chat__empty');
      const chatRoot = sr && sr.querySelector('.agent-chat, [class*="agent-chat"]');
      // the agent picker in the properties panel, populated from the fake sessions()
      const picker = document.querySelector('.gallery-props [data-control="agent"]');
      const opts = picker ? [...picker.options].map(o=>o.value) : [];
      return JSON.stringify({ agent, isPlaceholder: !!placeholder, hasChat: !!chatRoot, pickerOptions: opts });
    })()`));
    console.log("  sv-agent-chat:", JSON.stringify(chat));
    if (chat.agent === "*") fail("chat defaulted to the multi-agent strip — should be ONE agent");
    if (!chat.agent) fail("chat did not point at a live agent — empty box");
    if (!chat.pickerOptions.includes("systemview-test")) fail("agent picker was not populated from the live agents");
    if (!chat.hasChat) fail("the FULL chat did not render (no agent-chat root) — only a stripped/empty state");
    await shot("light-chat-full");

    // dark renders too.
    await evalIn("document.querySelector('.gallery-sidebar__item[data-tag=\"sv-badge\"]')?.click()");
    await sleep(300);
    await evalIn("document.documentElement.classList.add('sv-dark')");
    const dark = await evalIn("getComputedStyle(document.querySelector('.gallery-header')).backgroundColor");
    await evalIn("const b=document.querySelector('.gallery-stage__mount > sv-badge'); b && b.setAttribute('theme','dark')");
    await sleep(200);
    await shot("dark-badge");
    await evalIn("document.documentElement.classList.remove('sv-dark')");
    const light = await evalIn("getComputedStyle(document.querySelector('.gallery-header')).backgroundColor");
    console.log("  chrome bg dark/light:", dark, "/", light);
    if (dark === light) fail("chrome did not change between light and dark");

    ws.close();
    console.log("gallery-display: PASS");
    cleanup();
    process.exit(0);
  } catch (e) {
    cleanup();
    fail(String((e && e.message) || e));
  }
})();
