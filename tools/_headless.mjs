// Shared headless-Chrome driver for the RFC-080 browser proofs. Serves a directory, loads an
// in-memory HTML page as the index, evaluates one expression after the page settles, returns its
// value, and cleans up. Drives my OWN headless Chrome on an ephemeral port — never his window.
import http from "http";
import fs from "fs";
import path from "path";
import net from "net";
import { spawn } from "child_process";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const WebSocket = require("ws");

const MIME = { ".js": "text/javascript", ".html": "text/html", ".map": "application/json", ".css": "text/css" };
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () =>
  new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
  });

// renderInHeadless({ dir, page, readExpr, settleMs }) → the value of readExpr evaluated in the page.
// `page` is served at "/"; files under `dir` are served by path (so `import "./x.js"` resolves).
export async function renderInHeadless({ dir, page, readExpr, settleMs = 1500 }) {
  if (!fs.existsSync(CHROME)) throw new Error(`Chrome not found at ${CHROME}`);

  const server = http.createServer((req, res) => {
    const url = req.url === "/" ? "/__index.html" : req.url.split("?")[0];
    if (url === "/__index.html") {
      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end(page);
    }
    const file = path.join(dir, url);
    if (!file.startsWith(dir) || !fs.existsSync(file)) {
      res.writeHead(404);
      return res.end("nf");
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  const port = await freePort();
  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  const dbg = await freePort();
  const chrome = spawn(CHROME, [
    "--headless=new",
    "--disable-gpu",
    `--remote-debugging-port=${dbg}`,
    `--user-data-dir=/tmp/sv-proof-${dbg}`,
    `http://127.0.0.1:${port}/__index.html`,
  ]);

  const cleanup = () => {
    try {
      chrome.kill();
    } catch {}
    try {
      server.close();
    } catch {}
  };

  try {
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
    const target = targets.find((t) => t.type === "page");
    if (!target) throw new Error("no page target — Chrome did not come up");

    let id = 0;
    const ws = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false });
    await new Promise((r) => ws.on("open", r));
    const cmd = (method, params = {}) =>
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
    await cmd("Runtime.enable");
    await sleep(settleMs);
    const out = await cmd("Runtime.evaluate", { expression: readExpr });
    ws.close();
    return out.result && out.result.value;
  } finally {
    cleanup();
  }
}
