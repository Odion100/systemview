// PROOF — a `::::lifecycle` with NO `display=` is drawn by the display its SHAPE can carry, and a
// display named explicitly that cannot carry the shape REFUSES instead of flattening it.
//
// The shape is derived from the edges (`src/components/lifecycle/shape.js`), so the drawing that can
// honestly say it is derivable too: linear → line, cyclic → wheel, split → laps. The failure this
// guards is already in the codebase — a line handed a cycle draws lap 3 identically to lap 1, so the
// loop is simply absent and the reader believes the drawing.
//
// The declarations here are what `parseLifecycle` produces from block source (specced in
// `src/atoms/Markdown/blocks/LifecycleBlock.test.js`); this takes them to the REAL element in REAL
// Chrome and reads back which display drew, plus a screenshot to look at.
//
// Exit 0 = proven, 1 = failed.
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
const SHOT = path.join(process.env.HOME, ".autobot", "shots", "lifecycle-derived-display.png");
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
  console.error("lifecycle-derived-display: FAIL —", m);
  process.exit(1);
};

if (!fs.existsSync(path.join(BUNDLE, "lib.entry.js")))
  fail("components.build/lib.entry.js missing — run `yarn build:components` first");

// Each case is what the grammar parses to, and what the drawing must come out as.
const CASES = [
  {
    title: "::::lifecycle[How an RFC lives] — linear, no display declared",
    expect: "line",
    lc: {
      name: "How an RFC lives",
      at: ["review"],
      states: [{ id: "draft" }, { id: "review" }, { id: "approved" }, { id: "built" }],
      edges: [],
    },
  },
  {
    title: "a return edge makes it cyclic — still no display declared",
    expect: "wheel",
    lc: {
      name: "How a claim gets proved",
      at: ["written"],
      states: [{ id: "written" }, { id: "proved" }, { id: "marked" }, { id: "retired" }],
      edges: [
        { from: "proved", to: "written", kind: "return", label: "the proof fails" },
        { from: "marked", to: "retired", kind: "exit" },
      ],
    },
  },
  {
    title: "three objectives live at once — `at` is a set, so the shape is split",
    expect: "laps",
    lc: {
      name: "An arc under way",
      at: ["o1", "o2", "o3"],
      states: [{ id: "o1" }, { id: "o2" }, { id: "o3" }],
      edges: [],
    },
  },
  {
    title: "display=line on a cycle — the refusal, not a flattened loop",
    expect: "refusal",
    display: "line",
    lc: {
      name: "How a claim gets proved",
      at: ["written"],
      states: [{ id: "written" }, { id: "proved" }, { id: "marked" }],
      edges: [{ from: "proved", to: "written", kind: "return", label: "the proof fails" }],
    },
  },
];

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin:0; padding:22px; background:#f6f7fb; font:13px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; color:#46506a; }
  h1 { font-size:14px; margin:0 0 4px; color:#3b4460; }
  p.sub { margin:0 0 18px; font-size:11.5px; color:#8b93a7; }
  .case { margin-bottom:18px; }
  .case > h2 { font-size:11px; font-weight:600; color:#6a74c4; margin:0 0 6px; font-family:"SF Mono",Menlo,monospace; }
</style></head><body>
<h1>A lifecycle you declare — the display derived from the shape</h1>
<p class="sub">No <code>display=</code> on the first three. The fourth names one that cannot say what the declaration says.</p>
<div id="cases"></div>
<div id="log" style="display:none">pending</div>
<script type="module">
  import "./lib.entry.js";
  const CASES = ${JSON.stringify(CASES)};
  const host = document.getElementById("cases");
  const els = CASES.map((c) => {
    const wrap = document.createElement("div");
    wrap.className = "case";
    const h = document.createElement("h2");
    h.textContent = c.title;
    wrap.appendChild(h);
    const el = document.createElement("sv-lifecycle");
    el.setAttribute("theme", "light");
    if (c.display) el.setAttribute("display", c.display);
    wrap.appendChild(el);
    host.appendChild(wrap);
    el.props = { lifecycle: c.lc };
    return el;
  });
  const drewAs = (el) => {
    const r = el.shadowRoot;
    if (!r) return "no-shadow";
    if (r.querySelector(".lc-refusal")) return "refusal";
    if (r.querySelector(".lc-laps")) return "laps";
    if (r.querySelector(".lc-wheel")) return "wheel";
    if (r.querySelector(".lc-ladder")) return "ladder";
    if (r.querySelector(".lc-line")) return "line";
    return "nothing";
  };
  const started = Date.now();
  (function poll() {
    const drew = els.map(drewAs);
    if (!drew.includes("no-shadow") && !drew.includes("nothing")) {
      document.getElementById("log").textContent = JSON.stringify({
        drew,
        head: els.map((el) => (el.shadowRoot.querySelector(".lc__shape") || {}).textContent || ""),
      });
      return;
    }
    if (Date.now() - started > 9000) {
      document.getElementById("log").textContent = JSON.stringify({ drew, timeout: true });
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
  "--window-size=760,1080",
  `--remote-debugging-port=${dbg}`,
  `--user-data-dir=/tmp/sv-lc-${dbg}`,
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

  await sleep(2500);
  const read = await cmd("Runtime.evaluate", {
    expression: "document.getElementById('log').textContent",
    returnByValue: true,
  });
  const raw = read && read.result && read.result.value;
  let r;
  try {
    r = JSON.parse(raw);
  } catch {
    fail(`could not read the result (got: ${raw})`);
  }

  fs.mkdirSync(path.dirname(SHOT), { recursive: true });
  const shot = await cmd("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  fs.writeFileSync(SHOT, Buffer.from(shot.data, "base64"));

  console.log("lifecycle-derived-display: drew →", JSON.stringify(r.drew));
  console.log("lifecycle-derived-display: heads →", JSON.stringify(r.head));
  console.log("lifecycle-derived-display: shot →", SHOT);

  const want = CASES.map((c) => c.expect);
  if (r.timeout) fail("one of the elements never drew anything");
  want.forEach((w, i) => {
    if (r.drew[i] !== w) fail(`case ${i + 1} (${CASES[i].title}) drew "${r.drew[i]}", expected "${w}"`);
  });
  console.log("lifecycle-derived-display: PROVEN — every shape drew the display that can carry it");
} finally {
  done();
}
