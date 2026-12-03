// RFC-083 §3 conformance — the MUTED (non-holder) instance still renders the conversation and SAYS
// it is muted. Proves two systemview-owned claims without the live hub: the lease state is DRIVEN by
// a fake Presence on the bridge that reports a DIFFERENT instance as the holder, so this chat is a
// non-holder (isHolder=false) by construction. We assert its DOM, not the lease mechanism (that is
// autobot's half) — this is "given not-holder, the chat behaves right".
//   c-muted-instance-renders-live — the conversation (its backlog) is on screen, not hidden/collapsed
//   c-muted-instance-says-so       — the "muted here" affordance is shown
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

// A bridge that makes the chat go LIVE and NON-HOLDER. sessions()+open() give it a real attached
// session with a backlog; presence.holder() names "someone-else" as the holder, so this instance's
// own (random) id never matches — isHolder is false by construction.
const FAKE_BRIDGE = `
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
        holder: async () => ({ agentCode: "systemview-test", holderInstanceId: "someone-else", generation: 1 }),
      },
    },
  };
`;

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;height:100%;background:#fff;font-family:system-ui}
  #dock{position:fixed;inset:0}
</style></head><body>
  <div id="dock"><sv-agent-chat agent="systemview-test" open x="60" y="70"></sv-agent-chat></div>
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
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-muted-${dbg}`, "--window-size=1280,860", "about:blank"]);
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

    // Poll for the muted state to settle (holder() resolves async, then the chat re-renders muted).
    let state = {};
    for (let i = 0; i < 24; i++) {
      await sleep(500);
      state = JSON.parse(await evalIn(`(() => {
        const host = document.querySelector('sv-agent-chat');
        const sr = host && host.shadowRoot;
        if (!sr) return JSON.stringify({ ready: false });
        const txt = sr.textContent || "";
        const muteNote = sr.querySelector('.agent-chat__muted-note');
        const nobody = sr.querySelector('.agent-chat__nobody');
        const emptyShell = sr.querySelector('.sv-agent-chat__empty');
        return JSON.stringify({
          ready: true,
          mutedNote: !!muteNote,
          mutedNoteText: muteNote ? muteNote.textContent.trim() : null,
          hasMutedClass: !!sr.querySelector('.agent-chat--muted'),
          backlogShown: txt.includes(${JSON.stringify(BACKLOG_TEXT)}),
          emptyState: !!nobody || !!emptyShell,
        });
      })()`));
      if (state.ready && state.mutedNote && state.backlogShown) break;
    }

    const shot = await cmd("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("/tmp/chat-muted.png", Buffer.from(shot.data, "base64"));
    console.log("  state:", JSON.stringify(state));
    console.log("  shot: /tmp/chat-muted.png");

    const rendersLive = state.ready && state.backlogShown && !state.emptyState; // c-muted-instance-renders-live
    const saysMuted = state.ready && state.mutedNote && /mut/i.test(state.mutedNoteText || ""); // c-muted-instance-says-so
    console.log(rendersLive ? "c-muted-instance-renders-live: PASS — the non-holder shows the conversation (backlog on screen, not the empty state)" : "c-muted-instance-renders-live: FAIL");
    console.log(saysMuted ? "c-muted-instance-says-so: PASS — the non-holder shows the 'muted here' affordance" : "c-muted-instance-says-so: FAIL");
    ws.close(); cleanup();
    process.exit(rendersLive && saysMuted ? 0 : 1);
  } catch (e) { console.error("muted-measure error:", String((e && e.message) || e)); cleanup(); process.exit(1); }
})();
