// CONFORMANCE PROOF (RFC-080) — THE KILLER USE CASE: the chat embedded on ANOTHER page in the
// browser, following him. /anywhere.html is an ordinary page (not the gallery) that drops one tag,
// <sv-agent-chat agent="systemview-test" embedded>, and imports the self-contained bundle. The proof:
// serve the gallery dir (so /anywhere.html and /lib/* resolve exactly as the live library app does),
// inject the agent bridge a granted app would carry, load the page, and assert the chat rendered
// LIVE and embedded on that arbitrary page — its own conversation surface, inside its shadow, styled.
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
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-anywhere-${dbg}`, "--window-size=1100,860", "about:blank"]);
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
    await cmd("Page.navigate", { url: `http://127.0.0.1:${port}/anywhere.html` });
    await sleep(3200); // the heavy chat is a split chunk, loaded once a transport attaches

    const info = JSON.parse(await evalIn(`(() => {
      // This is NOT the gallery — prove the page is the plain one, then that the chat travelled in.
      const isPlainPage = !document.querySelector('.gallery') && !!document.querySelector('.chat-dock');
      const host = document.querySelector('sv-agent-chat');
      const sr = host && host.shadowRoot;
      if (!sr) return JSON.stringify({ isPlainPage, mounted: !!host, shadow: false });
      const composer = sr.querySelector('textarea, [contenteditable], .agent-chat__composer, input');
      const surface = sr.querySelector('.agent-chat');
      const empty = sr.querySelector('.sv-agent-chat__empty');
      const r = host.getBoundingClientRect();
      const filled = r.width > 60 && r.height > 120;
      return JSON.stringify({ isPlainPage, mounted: true, shadow: true, embedded: host.hasAttribute('embedded'), hasComposer: !!composer, hasSurface: !!surface, empty: empty ? empty.textContent.trim().slice(0,60) : null, filled, rect: { w: Math.round(r.width), h: Math.round(r.height) } });
    })()`));
    console.log("  measured:", JSON.stringify(info));
    const shot = await cmd("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("/tmp/embed-anywhere.png", Buffer.from(shot.data, "base64"));
    console.log("  shot: /tmp/embed-anywhere.png");

    const live = info.isPlainPage && info.mounted && info.shadow && info.embedded && info.hasComposer && info.hasSurface && info.filled && !info.empty;
    console.log(!info.isPlainPage ? "embed-anywhere: FAIL — the test page is not the plain /anywhere.html"
      : !info.mounted || !info.shadow ? "embed-anywhere: FAIL — the chat tag did not mount on the page"
      : info.empty ? `embed-anywhere: FAIL — the chat is on the page but not live ("${info.empty}")`
      : !info.filled || !info.hasComposer || !info.hasSurface ? "embed-anywhere: FAIL — the chat mounted but did not render its embedded surface"
      : "embed-anywhere: PASS — the live chat is embedded on an ordinary page, filling its dock, its own surface in its shadow");
    ws.close(); cleanup(); process.exit(live ? 0 : 1);
  } catch (e) { console.error("embed-anywhere error:", String((e && e.message) || e)); cleanup(); process.exit(1); }
})();
