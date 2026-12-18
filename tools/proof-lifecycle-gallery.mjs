// THE GALLERY — every registered display, against every shape, in real Chrome.
//
// The display list is read off the element's own manifest at runtime
// (`customElements.get("sv-lifecycle").manifest.display.options`), so this covers whatever is wired
// in rather than a list typed here that goes stale the first time somebody adds one.
//
// What it asserts is the seam's one rule: a display draws, or it REFUSES and names what it cannot
// say. Anything that renders nothing at all is a failure — a blank is the dishonest outcome the
// refusal exists to replace.
//
// Exit 0 = every cell drew or refused, 1 = something rendered nothing.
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
const SHOT = path.join(process.env.HOME, ".autobot", "shots", "lifecycle-gallery.png");
const MIME = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".map": "application/json" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () =>
  new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
  });

const fail = (m) => {
  console.error("lifecycle-gallery: FAIL —", m);
  process.exit(1);
};

if (!fs.existsSync(path.join(BUNDLE, "lib.entry.js")))
  fail("components.build/lib.entry.js missing — run `yarn build:components` first");

// One declaration per shape. Each carries enough annotation that a display with somewhere to put a
// gate, a note or an exit has something to draw there.
const SHAPES = [
  {
    key: "linear",
    lc: {
      name: "How an RFC lives",
      at: ["review"],
      states: [
        { id: "draft", note: "argued until settled" },
        { id: "review", gate: "he presses approve" },
        { id: "approved" },
        { id: "built", evidence: "the claims bar" },
      ],
      edges: [
        { from: "draft", to: "review" },
        { from: "review", to: "approved", label: "approved" },
        { from: "approved", to: "built" },
      ],
    },
  },
  {
    key: "cyclic",
    lc: {
      name: "How a claim gets proved",
      at: ["proved"],
      states: [{ id: "written" }, { id: "proved" }, { id: "marked" }, { id: "retired" }],
      edges: [
        { from: "written", to: "proved" },
        { from: "proved", to: "written", kind: "return", label: "the proof fails" },
        { from: "proved", to: "marked" },
        { from: "marked", to: "retired", kind: "exit" },
      ],
      laps: [
        { n: 1, done: ["written", "proved"], at: [] },
        { n: 2, done: ["written"], at: ["proved"] },
      ],
    },
  },
  {
    key: "split",
    lc: {
      name: "An arc under way",
      at: ["o2", "o3"],
      states: [
        { id: "o1", label: "the seam" },
        { id: "o2", label: "the grammar" },
        { id: "o3", label: "the displays" },
        { id: "o4", label: "the lanes" },
      ],
      edges: [
        { from: "o1", to: "o2" },
        { from: "o1", to: "o3", kind: "branch" },
        { from: "o2", to: "o4" },
        { from: "o3", to: "o4" },
      ],
    },
  },
];

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin:0; padding:20px; background:#f6f7fb; font:13px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; color:#46506a; }
  h1 { font-size:14px; margin:0 0 16px; color:#3b4460; }
  h2 { font-size:11px; font-weight:600; color:#6a74c4; margin:20px 0 8px; font-family:"SF Mono",Menlo,monospace; }
  .row { display:flex; gap:14px; align-items:flex-start; flex-wrap:wrap; }
  .cell { flex:0 0 auto; }
  .cell > .tag { font-size:9.5px; letter-spacing:.5px; text-transform:uppercase; color:#97a0b8; margin-bottom:4px; }
</style></head><body>
<h1>Every display, every shape</h1>
<div id="grid"></div>
<div id="log" style="display:none">pending</div>
<script type="module">
  import "./lib.entry.js";
  const SHAPES = ${JSON.stringify(SHAPES)};
  const manifest = (customElements.get("sv-lifecycle") || {}).manifest || {};
  const DISPLAYS = (manifest.display && manifest.display.options) || [];
  const grid = document.getElementById("grid");
  const cells = [];
  SHAPES.forEach((s) => {
    const h2 = document.createElement("h2");
    h2.textContent = s.key + " — " + s.lc.name;
    grid.appendChild(h2);
    const row = document.createElement("div");
    row.className = "row";
    grid.appendChild(row);
    DISPLAYS.forEach((d) => {
      const cell = document.createElement("div");
      cell.className = "cell";
      const tag = document.createElement("div");
      tag.className = "tag";
      tag.textContent = d;
      cell.appendChild(tag);
      const el = document.createElement("sv-lifecycle");
      el.setAttribute("theme", "light");
      el.setAttribute("display", d);
      cell.appendChild(el);
      row.appendChild(cell);
      el.props = { lifecycle: s.lc };
      cells.push({ shape: s.key, display: d, el });
    });
  });
  const stateOf = (el) => {
    const r = el.shadowRoot;
    if (!r) return "no-shadow";
    if (r.querySelector(".lc-refusal")) return "refused";
    if (r.querySelector(".lc__empty")) return "empty";
    const body = r.querySelector(".lc");
    if (!body) return "nothing";
    return body.children.length > 1 ? "drew" : "nothing";
  };
  const started = Date.now();
  (function poll() {
    const out = cells.map((c) => ({ shape: c.shape, display: c.display, got: stateOf(c.el) }));
    const settled = !out.some((o) => o.got === "no-shadow");
    if (settled || Date.now() - started > 9000) {
      document.getElementById("log").textContent = JSON.stringify({ displays: DISPLAYS, out, settled });
      return;
    }
    setTimeout(poll, 150);
  })();
</script></body></html>`;

const server = http.createServer((req, res) => {
  const url = req.url === "/" ? "/__index.html" : req.url.split("?")[0];
  if (url === "/__index.html") {
    res.writeHead(200, { "Content-Type": "text/html" });
    return res.end(PAGE);
  }
  const file = path.join(BUNDLE, url);
  if (!file.startsWith(BUNDLE) || !fs.existsSync(file)) {
    res.writeHead(404);
    return res.end("nf");
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
  return fs.createReadStream(file).pipe(res);
});

const port = await freePort();
await new Promise((r) => server.listen(port, "127.0.0.1", r));
const dbg = await freePort();
const chrome = spawn(CHROME, [
  "--headless=new",
  "--disable-gpu",
  "--window-size=2000,1400",
  `--remote-debugging-port=${dbg}`,
  `--user-data-dir=/tmp/sv-lcg-${dbg}`,
  `http://127.0.0.1:${port}/__index.html`,
]);
const done = () => {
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
  for (let i = 0; i < 20 && !targets.find((t) => t.type === "page"); i += 1) {
    await sleep(500);
    try {
      targets = await get("/json");
    } catch {}
  }
  const target = targets.find((t) => t.type === "page");
  if (!target) fail("no page target — Chrome did not come up");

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

  await sleep(2800);
  const read = await cmd("Runtime.evaluate", {
    expression: "document.getElementById('log').textContent",
    returnByValue: true,
  });
  let r;
  try {
    r = JSON.parse(read.result.value);
  } catch {
    fail(`could not read the result (got: ${read && read.result && read.result.value})`);
  }

  fs.mkdirSync(path.dirname(SHOT), { recursive: true });
  const shot = await cmd("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  fs.writeFileSync(SHOT, Buffer.from(shot.data, "base64"));

  console.log("lifecycle-gallery: displays →", r.displays.join(", "));
  r.out.forEach((o) => console.log(`  ${o.shape.padEnd(7)} ${o.display.padEnd(10)} ${o.got}`));
  console.log("lifecycle-gallery: shot →", SHOT);

  if (!r.displays.length) fail("the element's manifest lists no displays");
  const blank = r.out.filter((o) => o.got === "nothing" || o.got === "no-shadow" || o.got === "empty");
  if (blank.length)
    fail(`${blank.length} cell(s) rendered nothing — a blank is what the refusal exists to replace: ${blank.map((b) => `${b.display}/${b.shape}`).join(", ")}`);
  console.log("lifecycle-gallery: PROVEN — every display either drew or refused, on every shape");
} finally {
  done();
}
