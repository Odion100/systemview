// CONFORMANCE PROBE (RFC-080) — does clicking a file in a FLOATING chat open a HOVERING file viewer
// IN A FOREIGN HOST? In the gallery there is no SystemView window to catch sv:openFileInNav and show
// the file in a centre pane, so before this feature the click was dead. Now the floating chat takes
// the file itself and renders it in its own card. The probe: load the gallery with a fake agent
// bridge, select sv-agent-chat (full, floating), dispatch the SAME event a file chip dispatches
// (openAddress → sv:openFileInNav), and assert the [data-sv="fileview"] card opens, sits on screen,
// and did NOT crash the chat (a service-less host must degrade, not throw). Measured, with a shot.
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
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });

const FAKE_BRIDGE = `
  window.systemview = {
    theme: { current: () => ({ dark: false }), onChange: () => () => {} },
    agent: {
      sessions: async () => [{ projectCode: "systemview-test" }],
      open: async () => ({ onEvent: () => () => {}, send: () => {}, answerPermission: () => {}, interrupt: () => {}, history: async () => [], initialEvents: [], dispose: () => {}, kill: () => {} }),
    },
  };
`;

const server = http.createServer((req, res) => {
  let url = req.url.split("?")[0]; if (url === "/") url = "/index.html";
  const file = url.startsWith("/lib/") ? path.join(BUNDLE, url.slice(5)) : path.join(GALLERY, url);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end("nf"); }
  res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  const port = await freePort();
  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  const dbg = await freePort();
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-fileopen-${dbg}`, "--window-size=1280,860", "about:blank"]);
  const cleanup = () => { try { chrome.kill(); } catch {} try { server.close(); } catch {} };
  try {
    const getJson = (p) => new Promise((res, rej) => { http.get({ host: "127.0.0.1", port: dbg, path: p }, (r) => { let b = ""; r.on("data", (c) => (b += c)); r.on("end", () => res(JSON.parse(b))); }).on("error", rej); });
    let targets = [];
    for (let i = 0; i < 20 && !targets.find((t) => t.type === "page"); i++) { await sleep(500); try { targets = await getJson("/json"); } catch {} }
    const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl, { perMessageDeflate: false });
    await new Promise((r) => ws.on("open", r));
    let id = 0;
    const cmd = (method, params = {}) => new Promise((resolve) => { const mid = ++id; const h = (raw) => { const m = JSON.parse(raw); if (m.id === mid) { ws.off("message", h); resolve(m.result); } }; ws.on("message", h); ws.send(JSON.stringify({ id: mid, method, params })); });
    const evalIn = async (e) => { const r = await cmd("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; };

    await cmd("Page.enable"); await cmd("Runtime.enable");
    await cmd("Page.addScriptToEvaluateOnNewDocument", { source: FAKE_BRIDGE });
    await cmd("Page.navigate", { url: `http://127.0.0.1:${port}/` });
    await sleep(1800);
    for (let i = 0; i < 20; i++) { if (await evalIn("!!window.__galleryReady")) break; await sleep(300); }
    await evalIn("document.querySelector('.gallery-sidebar__item[data-tag=\"sv-agent-chat\"]')?.click()");
    await sleep(2500);

    // Confirm the chat mounted (its bot is in the shadow) before we drive it.
    const pre = JSON.parse(await evalIn(`(() => {
      const host = document.querySelector('.gallery-stage__mount > sv-agent-chat');
      const sr = host && host.shadowRoot;
      if (!sr) return JSON.stringify({ err: 'no shadow' });
      const bot = sr.querySelector('[data-sv="bot"]');
      return JSON.stringify({ hasBot: !!bot, already: !!sr.querySelector('[data-sv="fileview"]') });
    })()`));
    console.log("  pre:", JSON.stringify(pre));
    if (pre.err || !pre.hasBot) { console.log("fileopen-measure: FAIL — the chat did not mount in the gallery", JSON.stringify(pre)); ws.close(); cleanup(); process.exit(1); }

    // Drive the REAL integration point: a file chip opens a file via openAddress, which dispatches
    // sv:openFileInNav on window. Dispatch the same event for this project's file.
    await evalIn(`window.dispatchEvent(new CustomEvent("sv:openFileInNav", { detail: { path: "src/App.js", projectCode: "systemview-test", language: "javascript" } }))`);
    await sleep(1200);

    const after = JSON.parse(await evalIn(`(() => {
      const sr = document.querySelector('.gallery-stage__mount > sv-agent-chat').shadowRoot;
      const card = sr.querySelector('[data-sv="fileview"]');
      const botStill = !!sr.querySelector('[data-sv="bot"]');
      if (!card) return JSON.stringify({ opened: false, botStill });
      const r = card.getBoundingClientRect();
      const onScreen = r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight + 1 && r.right <= window.innerWidth + 1;
      const title = (sr.querySelector('[data-sv="fileview"] .agent-chat__tv-title') || {}).textContent || "";
      return JSON.stringify({ opened: true, botStill, title, rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, onScreen, winH: window.innerHeight, winW: window.innerWidth });
    })()`));
    console.log("  after:", JSON.stringify(after));
    const shot = await cmd("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("/tmp/gallery-chat-fileopen.png", Buffer.from(shot.data, "base64"));
    console.log("  shot: /tmp/gallery-chat-fileopen.png");

    const opened = after.opened && after.rect && after.rect.w > 60 && after.rect.h > 60;
    const worked = opened && after.onScreen && after.botStill;
    console.log(!after.botStill ? "fileopen-measure: FAIL — the chat crashed (bot gone) opening a file in a service-less host"
      : !opened ? "fileopen-measure: FAIL — no hovering file viewer opened on a file click in a foreign host"
      : !after.onScreen ? "fileopen-measure: PARTIAL — the viewer opened but is off-screen"
      : "fileopen-measure: PASS — a clicked file opens a hovering viewer that sits on screen, chat intact");
    ws.close(); cleanup(); process.exit(worked ? 0 : 1);
  } catch (e) { console.error("fileopen-measure error:", String((e && e.message) || e)); cleanup(); process.exit(1); }
})();
