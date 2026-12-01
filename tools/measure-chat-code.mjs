// MEASUREMENT (not a pass/fail gate yet) — does the agent bot DRAG when the chat is placed in a
// foreign host (the gallery)? This is the first conformance probe for componentizing the agent
// surface: load the gallery with a fake agent bridge, select sv-agent-chat (full, non-embedded),
// find the bot element in the shadow, drag it with real CDP mouse/pointer events, and report whether
// its on-screen position actually moved. Measured ground truth beats reading 4000 lines.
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
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-drag-${dbg}`, "--window-size=1280,860", "about:blank"]);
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
    const mouse = (type, x, y) => cmd("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });

    await cmd("Page.enable"); await cmd("Runtime.enable");
    await cmd("Page.addScriptToEvaluateOnNewDocument", { source: FAKE_BRIDGE });
    await cmd("Page.navigate", { url: `http://127.0.0.1:${port}/` });
    await sleep(1800);
    for (let i = 0; i < 20; i++) { if (await evalIn("!!window.__galleryReady")) break; await sleep(300); }
    await evalIn("document.querySelector('.gallery-sidebar__item[data-tag=\"sv-agent-chat\"]')?.click()");
    await sleep(2500);

    // Find the draggable bot in the shadow and its screen rect. Try a few likely selectors.
    const info = JSON.parse(await evalIn(`(() => {
      const host = document.querySelector('.gallery-stage__mount > sv-agent-chat');
      const sr = host && host.shadowRoot;
      if (!sr) return JSON.stringify({ err: 'no shadow' });
      const sel = ['[data-sv="bot"]','[class*="bot"]','[class*="agent-chat"]'];
      let bot = null, used = null;
      for (const s of sel) { const e = sr.querySelector(s); if (e) { bot = e; used = s; break; } }
      if (!bot) return JSON.stringify({ err: 'no bot element', roots: [...sr.children].map(c=>c.className||c.tagName) });
      const r = bot.getBoundingClientRect();
      const root = sr.querySelector('.agent-chat');
      const cs = root && getComputedStyle(root);
      const allCss = [...sr.querySelectorAll('style')].map(s=>s.textContent).join('\\n');
      const rootRule = allCss.match(/\\.agent-chat\\s*\\{[^}]{0,80}/);
      return JSON.stringify({ used, rect: { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width/2, cy: r.y + r.height/2 }, rootPos: cs && cs.position, rootW: root && Math.round(root.getBoundingClientRect().width), cssHasFixed: /\\.agent-chat\\s*\\{[^}]*position:\\s*fixed/.test(allCss), rootRule: rootRule && rootRule[0], rootClass: root && root.className, parentDisplay: root && root.parentElement && getComputedStyle(root.parentElement).display });
    })()`));
    if (info.err) { console.log("drag-measure: could not find bot —", JSON.stringify(info)); ws.close(); cleanup(); process.exit(2); }
    console.log("  bot:", info.used, JSON.stringify(info));

    // Click the CODE button (.agent-chat__minicode) in the button bar and check the codebase panel
    // (tree + git + terminal — the "full surface") opens and renders in the gallery.
    const codeBtn = JSON.parse(await evalIn(`(() => {
      const sr = document.querySelector('.gallery-stage__mount > sv-agent-chat').shadowRoot;
      const b = sr.querySelector('.agent-chat__minicode');
      if (!b) return JSON.stringify({ found: false });
      const r = b.getBoundingClientRect();
      return JSON.stringify({ found: true, cx: r.x + r.width/2, cy: r.y + r.height/2 });
    })()`));
    console.log("  code button:", JSON.stringify(codeBtn));
    if (!codeBtn.found) { console.log("code-measure: FAIL — no code button in the bar"); ws.close(); cleanup(); process.exit(1); }
    await mouse("mousePressed", codeBtn.cx, codeBtn.cy); await sleep(40); await mouse("mouseReleased", codeBtn.cx, codeBtn.cy); await sleep(900);
    const code = JSON.parse(await evalIn(`(() => {
      const sr = document.querySelector('.gallery-stage__mount > sv-agent-chat').shadowRoot;
      const panel = sr.querySelector('[data-sv="codebase"], .agent-chat__cbpanel');
      const r = panel && panel.getBoundingClientRect();
      const onScreen = r && r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight + 1 && r.right <= window.innerWidth + 1;
      const verticallyVisible = r && r.top < window.innerHeight && r.bottom > 0 && Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0) > 60;
      return JSON.stringify({ rect: r && { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, winH: window.innerHeight, onScreen, verticallyVisible, on: !!sr.querySelector('.agent-chat__minicode--on') });
    })()`));
    console.log("  codebase panel:", JSON.stringify(code));
    const r = await cmd("Page.captureScreenshot", { format: "png" }); fs.writeFileSync("/tmp/gallery-chat-code.png", Buffer.from(r.data, "base64")); console.log("  shot: /tmp/gallery-chat-code.png");
    const opened = code.rect && code.rect.w > 40 && code.rect.h > 40;
    const worked = opened && code.onScreen;
    console.log(!opened ? "code-measure: FAIL — the code panel does not open in the gallery"
      : code.onScreen ? "code-measure: PASS — the code/terminal panel opens AND sits fully on screen"
      : "code-measure: PARTIAL — the panel opens but is off-screen (bot pinned at the bottom; panel opens below the fold)");
    ws.close(); cleanup(); process.exit(worked ? 0 : 1);
  } catch (e) { console.error("drag-measure error:", String((e && e.message) || e)); cleanup(); process.exit(1); }
})();
