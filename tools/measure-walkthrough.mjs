// LOOK at the :::walkthrough block rendered in the REAL chat — a bot message carrying the block,
// rendered by the actual chat parser inside <sv-agent-chat>, screenshotted. Proves it is not raw
// text (the bug the first cut shipped) and that the styled stepped walk, destination buttons and
// progress tally render. Mirrors tools/measure-chat-muted.mjs.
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

// The message the bot "sent" — the walkthrough block, exactly as an agent would drop it in the chat.
const WALK = [
  ':::walkthrough{title="Finish the mail setup" sub="Values in boxes are the things to copy."}',
  '[Add the MX record](https://cloud.digitalocean.com "Open DO DNS") host `@`, value `smtp.google.com.`, priority `1`. Press **Start authentication** after it resolves.',
  '[Add SPF — ONE record](https://cloud.digitalocean.com "Open DO DNS") TXT at `@`: `v=spf1 include:_spf.google.com ~all`. A second SPF TXT breaks both.',
  'Send yourself a test and check the headers show `dkim=pass` and `spf=pass`.',
  ':::',
].join("\n");

const FAKE_BRIDGE = `
  window.systemview = {
    theme: { current: () => ({ dark: false }), onChange: () => () => {} },
    agent: {
      sessions: async () => [{ projectCode: "systemview-test", sessionId: "s1" }],
      open: async () => ({
        onEvent: () => () => {},
        send: () => {}, answerPermission: () => {}, interrupt: () => {},
        history: async () => [{ kind: "text", text: ${JSON.stringify(WALK)}, ts: 1 }],
        initialEvents: [{ kind: "text", text: ${JSON.stringify(WALK)}, ts: 1 }],
        dispose: () => {}, kill: () => {},
      }),
      presence: { on: () => () => {}, holder: async () => ({ agentCode: "systemview-test", holderInstanceId: "me", generation: 1 }) },
    },
  };
`;

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;height:100%;background:#eef;font-family:system-ui}
  #dock{position:fixed;inset:0}
</style></head><body>
  <div id="dock"><sv-agent-chat agent="systemview-test" open x="70" y="80"></sv-agent-chat></div>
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
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-walk-${dbg}`, "--window-size=1280,900", "about:blank"]);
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

    let state = {};
    for (let i = 0; i < 30; i++) {
      await sleep(500);
      state = JSON.parse(await evalIn(`(() => {
        const sr = document.querySelector('sv-agent-chat') && document.querySelector('sv-agent-chat').shadowRoot;
        if (!sr) return JSON.stringify({ ready: false });
        const walk = sr.querySelector('.md-walk');
        const steps = sr.querySelectorAll('.md-walk__step');
        const links = sr.querySelectorAll('.md-walk__go');
        const txt = sr.textContent || "";
        const codes = sr.querySelectorAll('.md-walk__code');
        const noteTxt = [...sr.querySelectorAll('.md-walk__content')].map((n) => n.textContent).join(" ");
        return JSON.stringify({
          ready: !!walk,
          steps: steps.length,
          links: [...links].map((a) => a.getAttribute('href')),
          codeSpans: codes.length,
          codeSample: codes[0] ? codes[0].textContent : null,
          backtickLeak: noteTxt.includes('\`'),
          progress: (sr.querySelector('.md-walk__progress') || {}).textContent || null,
          firstHead: (sr.querySelector('.md-walk__head') || {}).textContent || null,
          rawLeak: txt.includes(':::walkthrough'),
        });
      })()`));
      if (state.ready && state.steps >= 3 && state.codeSpans >= 5) break;
    }

    // Bring the first destination row into view and CLIP the shot to it, so the navigate button and
    // the copy-link icon beside it are visible regardless of the transcript auto-scrolling to newest.
    const rect = JSON.parse(await evalIn(`(() => {
      const sr = document.querySelector('sv-agent-chat').shadowRoot;
      const dest = sr.querySelector('.md-walk__dest');
      if (!dest) return 'null';
      dest.scrollIntoView({ block: 'center' });
      const r = dest.getBoundingClientRect();
      return JSON.stringify({ x: Math.max(0, r.x - 12), y: Math.max(0, r.y - 12), width: r.width + 24, height: r.height + 24 });
    })()`));
    await sleep(300);
    const shot = await cmd("Page.captureScreenshot", rect ? { format: "png", clip: { ...rect, scale: 2 } } : { format: "png" });
    fs.writeFileSync("/tmp/walkthrough-dest.png", Buffer.from(shot.data, "base64"));
    const full = await cmd("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("/tmp/walkthrough.png", Buffer.from(full.data, "base64"));
    const copyCount = JSON.parse(await evalIn(`document.querySelector('sv-agent-chat').shadowRoot.querySelectorAll('.md-walk__copy').length`));
    console.log("  copy icons:", copyCount, " dest shot: /tmp/walkthrough-dest.png");
    console.log("  state:", JSON.stringify(state));
    console.log("  shot: /tmp/walkthrough.png");

    const ok = state.ready && state.steps === 3 && state.links.length === 2 && state.codeSpans >= 5 && !state.backtickLeak && !state.rawLeak;
    console.log(ok ? "walkthrough-renders-in-chat: PASS — styled walk, destinations as buttons, copyable values as code spans (no literal backticks)" : "walkthrough-renders-in-chat: FAIL");
    ws.close(); cleanup();
    process.exit(ok ? 0 : 1);
  } catch (e) { console.error("walkthrough-measure error:", String((e && e.message) || e)); cleanup(); process.exit(1); }
})();
