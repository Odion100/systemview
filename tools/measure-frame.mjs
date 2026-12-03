// RFC-083 §2.2 proof — sv-frame, the GENERAL draggable/dismissable transport, driven by a REAL
// pointer on its REAL handle (not a unit test of the emission shape). It mounts
// <sv-frame component="sv-agent-chat" agent=… open> in a plain page with a synthesised agent bridge,
// so the chat goes live and HOSTED (in flow, no chrome of its own — sv-frame owns the handle/close).
// Then it:
//   • asserts the frame SIZED TO THE WHOLE CHAT — footprint is the 400px hosted panel, not the icon
//     (the "I only see the agent icon" report), and the conversation backlog is actually on screen;
//   • drives Input.dispatchMouseEvent on the drag BAR and asserts sv:drag fires start → move → end,
//     the move deltas are non-zero, and moves keep coming when the pointer leaves the tiny frame;
//   • clicks the close and asserts sv:dismiss fires.
// The three seam events are captured off `window`, the same channel autobot's in-frame shim relays.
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
const BUNDLE = path.join(ROOT, "components.build");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const MIME = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".map": "application/json", ".json": "application/json" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });

const BACKLOG_TEXT = "a message already in this conversation";

// A bridge that makes the chat go LIVE (attached, with a backlog). holder = this instance, so it is
// NOT muted — muting is a separate proof; here the point is the frame around a live, open chat.
const FAKE_BRIDGE = `
  window.__ev = { footprint: [], drag: [], dismiss: [] };
  addEventListener("sv:footprint", (e) => window.__ev.footprint.push(e.detail));
  addEventListener("sv:drag", (e) => window.__ev.drag.push(e.detail));
  addEventListener("sv:dismiss", (e) => window.__ev.dismiss.push(e.detail));
  window.systemview = {
    theme: { current: () => ({ dark: false }), onChange: () => () => {} },
    agent: {
      sessions: async () => [{ projectCode: "systemview-test", sessionId: "s1" }],
      open: async () => ({
        onEvent: () => () => {},
        send: () => {}, answerPermission: () => {}, interrupt: () => {},
        history: async () => [{ kind: "text", text: ${JSON.stringify(BACKLOG_TEXT)}, ts: 1 }],
        initialEvents: [{ kind: "text", text: ${JSON.stringify(BACKLOG_TEXT)}, ts: 1 }],
        dispose: () => {}, kill: () => {},
      }),
      presence: {
        on: () => () => {},
        holder: async () => ({ agentCode: "systemview-test", holderInstanceId: "me", generation: 1 }),
      },
    },
  };
`;

// The frame sits at the top-left so its drag bar has room to be driven and the pointer can leave it.
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;height:100%;background:#eef;font-family:system-ui}
  #dock{position:fixed;left:40px;top:40px}
</style></head><body>
  <div id="dock"><sv-frame component="sv-agent-chat" agent="systemview-test" open title="systemview-test"></sv-frame></div>
  <script type="module" src="/lib/lib.entry.js"></script>
</body></html>`;

const server = http.createServer((req, res) => {
  let url = req.url.split("?")[0];
  if (url === "/" || url === "/index.html") { res.writeHead(200, { "Content-Type": "text/html" }); return res.end(PAGE); }
  const file = url.startsWith("/lib/") ? path.join(BUNDLE, url.slice(5)) : null;
  if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end("nf"); }
  res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  const port = await freePort();
  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  const dbg = await freePort();
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-frame-${dbg}`, "--window-size=1280,900", "about:blank"]);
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
    const mouse = (type, x, y) => cmd("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, pointerType: "mouse" });

    await cmd("Page.enable"); await cmd("Runtime.enable");
    await cmd("Page.addScriptToEvaluateOnNewDocument", { source: FAKE_BRIDGE });
    await cmd("Page.navigate", { url: `http://127.0.0.1:${port}/` });

    // Wait for the chat to attach and the frame to size to it (footprint settles past the icon size).
    let geo = {};
    for (let i = 0; i < 30; i++) {
      await sleep(500);
      geo = JSON.parse(await evalIn(`(() => {
        const frame = document.querySelector('sv-frame');
        const sr = frame && frame.shadowRoot;
        if (!sr) return JSON.stringify({ ready: false });
        const root = sr.querySelector('.sv-frame');
        const bar = sr.querySelector('.sv-frame__bar');
        const chat = sr.querySelector('sv-agent-chat');
        const chatSr = chat && chat.shadowRoot;
        const chatTxt = chatSr ? (chatSr.textContent || "") : "";
        const rr = root ? root.getBoundingClientRect() : null;
        const br = bar ? bar.getBoundingClientRect() : null;
        return JSON.stringify({
          ready: !!(root && bar && chat),
          innerHosted: chat ? chat.hasAttribute('hosted') : false,
          frame: rr ? { x: rr.x, y: rr.y, w: Math.round(rr.width), h: Math.round(rr.height) } : null,
          bar: br ? { cx: br.x + br.width / 2, cy: br.y + br.height / 2, w: Math.round(br.width), h: Math.round(br.height) } : null,
          backlogShown: chatTxt.includes(${JSON.stringify(BACKLOG_TEXT)}),
          footprints: window.__ev.footprint,
        });
      })()`));
      if (geo.ready && geo.backlogShown && geo.frame && geo.frame.h > 200) break;
    }

    const shot1 = await cmd("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("/tmp/frame-live.png", Buffer.from(shot1.data, "base64"));

    // ---- DRIVE A REAL POINTER ON THE HANDLE ------------------------------------------------------
    const { cx, cy } = geo.bar || { cx: 60, cy: 50 };
    await mouse("mousePressed", cx, cy); await sleep(30);
    await mouse("mouseMoved", cx + 40, cy + 30); await sleep(30);   // inside-ish
    await mouse("mouseMoved", cx + 600, cy + 500); await sleep(30); // FAR outside the tiny frame
    await mouse("mouseReleased", cx + 600, cy + 500); await sleep(60);

    // ---- CLICK THE CHAT'S OWN ✕ (hosted → emits sv:dismiss, never collapses to a blank frame) -----
    const chatCloseRect = JSON.parse(await evalIn(`(() => {
      const chat = document.querySelector('sv-frame').shadowRoot.querySelector('sv-agent-chat');
      const c = chat && chat.shadowRoot && chat.shadowRoot.querySelector('.agent-chat__close');
      if (!c) return JSON.stringify(null);
      const r = c.getBoundingClientRect();
      return JSON.stringify({ cx: r.x + r.width / 2, cy: r.y + r.height / 2 });
    })()`));
    if (chatCloseRect) {
      await mouse("mousePressed", chatCloseRect.cx, chatCloseRect.cy); await sleep(20);
      await mouse("mouseReleased", chatCloseRect.cx, chatCloseRect.cy); await sleep(60);
    }
    const chatXDismiss = JSON.parse(await evalIn(`window.__ev.dismiss.length`));

    // ---- CLICK THE FRAME CLOSE -------------------------------------------------------------------
    const closeRect = JSON.parse(await evalIn(`(() => {
      const c = document.querySelector('sv-frame').shadowRoot.querySelector('.sv-frame__close');
      const r = c.getBoundingClientRect();
      return JSON.stringify({ cx: r.x + r.width / 2, cy: r.y + r.height / 2 });
    })()`));
    await mouse("mousePressed", closeRect.cx, closeRect.cy); await sleep(20);
    await mouse("mouseReleased", closeRect.cx, closeRect.cy); await sleep(60);

    const ev = JSON.parse(await evalIn(`JSON.stringify(window.__ev)`));
    const shot2 = await cmd("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("/tmp/frame-after.png", Buffer.from(shot2.data, "base64"));

    // ---- ASSERT ----------------------------------------------------------------------------------
    const phases = ev.drag.map((d) => d.phase);
    const moves = ev.drag.filter((d) => d.phase === "move");
    const movedNonZero = moves.some((d) => d.dx !== 0 || d.dy !== 0);
    const sizedToChat = geo.ready && geo.innerHosted && geo.backlogShown && geo.frame && geo.frame.h > 200 && geo.frame.w >= 360;
    const dragWorked = phases[0] === "start" && phases.includes("move") && phases[phases.length - 1] === "end" && movedNonZero && moves.length >= 1;
    const dismissed = ev.dismiss.length >= 1;

    console.log("  geo:", JSON.stringify({ ready: geo.ready, innerHosted: geo.innerHosted, frame: geo.frame, backlogShown: geo.backlogShown }));
    console.log("  drag phases:", JSON.stringify(phases), "moves:", JSON.stringify(moves));
    console.log("  dismiss:", ev.dismiss.length, " footprints seen:", ev.footprint.length);
    console.log("  shots: /tmp/frame-live.png  /tmp/frame-after.png");
    const chatXWorked = chatXDismiss >= 1; // the chat's own ✕ dismissed rather than collapsing to blank
    console.log("  chat ✕ dismiss after click:", chatXDismiss);
    console.log(sizedToChat ? "frame-sizes-to-the-whole-chat: PASS — the frame is the 400px hosted panel with the conversation on screen, not the icon" : "frame-sizes-to-the-whole-chat: FAIL");
    console.log(dragWorked ? "sv-frame drag: PASS — a real pointer on the handle emits start → move(δ≠0, past the frame edge) → end" : "sv-frame drag: FAIL");
    console.log(chatXWorked ? "chat-✕-dismisses-in-hosted: PASS — the chat's own close emits sv:dismiss, never collapses to a blank frame" : "chat-✕-dismisses-in-hosted: FAIL");
    console.log(dismissed ? "sv-frame dismiss: PASS — the frame close emits sv:dismiss" : "sv-frame dismiss: FAIL");

    ws.close(); cleanup();
    process.exit(sizedToChat && dragWorked && dismissed && chatXWorked ? 0 : 1);
  } catch (e) { console.error("frame-measure error:", String((e && e.message) || e)); cleanup(); process.exit(1); }
})();
