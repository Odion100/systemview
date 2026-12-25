// MEASURE THE STREAMING LEAK — the chat's render path in real headless Chrome, driven offscreen.
//
//   node tools/measure-stream-leak.mjs            default: 40 rounds
//   ROUNDS=120 node tools/measure-stream-leak.mjs
//   TRACE=1 node tools/measure-stream-leak.mjs    also take a heap snapshot and name retainers
//
// WHY THIS EXISTS. The window's node count grows during agent streaming — 2026-12-07, ~197k
// retained vs ~24.8k live, +9k nodes per 6s with 8 cooking animations alive. It has been
// characterized three times and never NAMED, because the only instrument that names a retainer is
// a heap snapshot and taking one of his live window GC-pauses the window he is working in.
//
// AND THE TRIGGER IS STREAMING, NOT TIME. Re-measured 2026-12-25 on his live window sitting on the
// docs tab: 43,257 nodes, +0 growth across 45s, heap falling 523MB -> 124MB. The earlier figure was
// described as "the idle page", which reads as time being the variable; the PAGE was idle and the
// APP was streaming. A harness that loads the bundle and waits measures a flat line and reports
// "cannot reproduce" — so this one STREAMS, and refuses to trust a snapshot it did not first see
// grow.
//
// THE GC IS NOT OPTIONAL. Without forcing collection between samples, a rising node count means
// "not collected yet" rather than "retained", and every number here would be noise. Each sample
// calls HeapProfiler.collectGarbage first, so growth that survives IS retention.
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
const OUT = path.join(ROOT, "node_modules", ".cache", "stream-leak");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const MIME = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".map": "application/json" };
const ROUNDS = Number(process.env.ROUNDS || 40);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () =>
  new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); });
  });

// THE PAYLOAD IS THE HEAVY BLOCKS ON PURPOSE. The ruled-out investigation (note z20j) covered
// exactly these components' timers and listeners, so the reproduction has to actually mount them:
// a message of plain prose would exercise none of the code the leak was traced toward.
const CHUNK = `
Round __N__ landed and the record is <commit sha="93b970e0" project="systemview"/>.

The <file src="src/atoms/Markdown/registry.js">registry</file> carries it and a
<test>TestService.CLI.probe</test> proves it. See <ns>Math.chainUse</ns> and <branch>ElementLocator</branch>.

<claim id="c__N__">round __N__ rendered every weight</claim>

| what | count |
|---|---|
| rounds | __N__ |
| blocks | many |

\`\`\`js
const round = __N__;
\`\`\`
`;

fs.mkdirSync(OUT, { recursive: true });

// `onSourceChange` MUST EXIST or every input block renders disabled — look-markdown.mjs paid for
// that lesson and this entry inherits it. Nothing saves anywhere; the handler only has to be there.
fs.writeFileSync(
  path.join(OUT, "entry.js"),
  `import React from "react";
import ReactDOM from "react-dom";
import { MemoryRouter } from "react-router-dom";
import Markdown from "${path.join(ROOT, "src/atoms/Markdown/Markdown")}";
import ServiceContext from "${path.join(ROOT, "src/ServiceContext")}";

const CHUNK = ${JSON.stringify(CHUNK)};
const root = document.getElementById("root");

// A FEED, not one block — the real chat holds a transcript and re-renders it, so a harness with a
// single message would measure a case the product never renders.
function Feed({ messages }) {
  return (
    <ServiceContext.Provider value={{ connectedServices: [] }}>
      <div className="markdown">
        {messages.map((m, i) => (
          <div key={i} className="sv-msg">
            <Markdown onSourceChange={() => {}}>{m}</Markdown>
          </div>
        ))}
      </div>
    </ServiceContext.Provider>
  );
}

let messages = [];
const draw = () =>
  new Promise((res) => {
    ReactDOM.render(
      <MemoryRouter><Feed messages={messages} /></MemoryRouter>,
      root,
      () => res(true),
    );
  });

// TWO MOTIONS, because they are different hypotheses and conflating them is how three passes ended
// in a layer instead of a retainer:
//   grow   — the streaming message gets LONGER, re-parsed and re-reconciled every chunk
//   churn  — messages are added and the oldest dropped, so subtrees UNMOUNT (the detached case)
window.__round = 0;
window.__stream = async (mode) => {
  window.__round += 1;
  const body = CHUNK.split("__N__").join(String(window.__round));
  if (mode === "churn") {
    messages = [...messages, body].slice(-6);
  } else {
    messages = messages.length ? [...messages.slice(0, -1), (messages[messages.length - 1] + body)] : [body];
  }
  await draw();
  return { round: window.__round, messages: messages.length, chars: messages.join("").length };
};
// THE DECISIVE MOTION. GROW confounds two things — more content and possible retention — because
// the node count SHOULD rise when the message gets longer. RERENDER holds the content fixed and
// re-renders it, so any growth at all is retention with nothing to explain it away.
window.__rerender = async () => {
  window.__round += 1;
  messages = [...messages];
  await draw();
  return { round: window.__round, messages: messages.length, chars: messages.join("").length };
};
window.__reset = async () => { messages = []; window.__round = 0; await draw(); return true; };
// COUNT EVERY NODE IN THE DOCUMENT, not every ELEMENT. Performance.getMetrics().Nodes counts
// text and comment nodes too, so subtracting an element count leaves text nodes sitting in the
// answer and labels them "detached" — which is an instrument confidently answering about the wrong
// field. Measured here on the first run: it reported 1,805 detached nodes on a render that had
// leaked none.
window.__live = () => {
  const w = document.createTreeWalker(document, NodeFilter.SHOW_ALL);
  let n = 1;
  while (w.nextNode()) n += 1;
  return n;
};
window.__chars = () => messages.join("").length;
window.__ready = true;
draw();
`,
);

const esbuild = await import("esbuild");
await esbuild.build({
  entryPoints: [path.join(OUT, "entry.js")],
  bundle: true,
  format: "esm",
  outfile: path.join(OUT, "bundle.js"),
  define: { "process.env.NODE_ENV": '"development"' },
  // AUTOMATIC, not classic — CRA compiles with React 17's automatic runtime and several components
  // use JSX without importing React. Classic turns those into `React is not defined`, which the
  // ErrorBoundary swallows as "could not be drawn": an instrument reporting its own fault.
  jsx: "automatic",
  loader: { ".js": "jsx", ".scss": "empty", ".css": "empty", ".png": "dataurl", ".svg": "text", ".jpg": "dataurl", ".gif": "dataurl" },
  logLevel: "error",
});

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;font:15px/1.6 Helvetica,Arial,sans-serif}</style></head><body><div id="root"></div><script type="module" src="./bundle.js"></script></body></html>`;

const server = http.createServer((req, res) => {
  const url = req.url === "/" ? "/__index.html" : req.url.split("?")[0];
  if (url === "/__index.html") { res.writeHead(200, { "Content-Type": "text/html" }); return res.end(PAGE); }
  const f = path.join(OUT, url);
  if (!f.startsWith(OUT) || !fs.existsSync(f)) { res.writeHead(404); return res.end("nf"); }
  res.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" });
  return fs.createReadStream(f).pipe(res);
});
const port = await freePort();
await new Promise((r) => server.listen(port, "127.0.0.1", r));
const dbg = await freePort();
const chrome = spawn(CHROME, [
  "--headless=new", "--disable-gpu", "--window-size=1200,900",
  `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-leak-${dbg}`,
  `http://127.0.0.1:${port}/__index.html`,
]);
const cleanup = () => { try { chrome.kill(); } catch {} try { server.close(); } catch {} };

try {
  const get = (p) =>
    new Promise((res, rej) =>
      http.get({ host: "127.0.0.1", port: dbg, path: p }, (r) => {
        let b = ""; r.on("data", (c) => (b += c)); r.on("end", () => res(JSON.parse(b)));
      }).on("error", rej));
  let targets = [];
  for (let i = 0; i < 20 && !targets.find((t) => t.type === "page"); i += 1) {
    await sleep(500);
    try { targets = await get("/json"); } catch {}
  }
  const target = targets.find((t) => t.type === "page");
  if (!target) throw new Error("no page target — Chrome did not come up");

  let id = 0;
  const ws = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 512 * 1024 * 1024 });
  await new Promise((r) => ws.on("open", r));
  const cmd = (method, params = {}) =>
    new Promise((resolve) => {
      const mid = ++id;
      const h = (raw) => { const m = JSON.parse(raw); if (m.id === mid) { ws.off("message", h); resolve(m.result); } };
      ws.on("message", h);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  const evaluate = async (expression) => {
    const r = await cmd("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r && r.exceptionDetails) throw new Error(`page threw: ${r.exceptionDetails.text} ${r.exceptionDetails.exception?.description || ""}`);
    return r && r.result && r.result.value;
  };

  await cmd("Runtime.enable");
  await cmd("Performance.enable");
  await cmd("HeapProfiler.enable");

  const problems = [];
  ws.on("message", (raw) => {
    const m = JSON.parse(raw);
    if (m.method === "Runtime.exceptionThrown") problems.push(m.params?.exceptionDetails?.text || "exception");
    if (m.method === "Runtime.consoleAPICalled" && m.params?.type === "error") {
      problems.push((m.params.args || []).map((a) => a.value || a.description).join(" ").slice(0, 200));
    }
  });

  // POLL, NEVER SLEEP — a hidden/headless renderer schedules its paint through a timer, so a check
  // that reads too early reports an EMPTY SURFACE, which reads exactly like a bug in the surface.
  let ready = false;
  for (let i = 0; i < 40 && !ready; i += 1) { ready = await evaluate("!!window.__ready"); if (!ready) await sleep(250); }
  if (!ready) throw new Error(`the page never became ready. problems: ${problems.join(" | ") || "(none reported)"}`);

  const metrics = async () => {
    // FORCE COLLECTION FIRST. Growth that survives a GC is RETENTION; growth that does not is just
    // garbage the collector had not reached, and reporting it as a leak is the whole trap here.
    await cmd("HeapProfiler.collectGarbage");
    const ms = await cmd("Performance.getMetrics", {});
    const m = Object.fromEntries(ms.metrics.map((x) => [x.name, x.value]));
    return {
      Nodes: m.Nodes, Listeners: m.JSEventListeners, Docs: m.Documents,
      Heap: m.JSHeapUsedSize, Live: await evaluate("window.__live()"),
    };
  };

  const run = async (mode) => {
    await evaluate("window.__reset()");
    // RERENDER needs something to re-render. Prime a realistic transcript first, then hold it fixed.
    if (mode === "rerender") {
      for (let i = 0; i < 6; i += 1) await evaluate('window.__stream("churn")');
      await evaluate("window.__round = 0");
    }
    const rows = [];
    const first = await metrics();
    rows.push({ round: 0, ...first, chars: 0, msgs: 0 });
    let last = null;
    for (let r = 1; r <= ROUNDS; r += 1) {
      last = mode === "rerender"
        ? await evaluate("window.__rerender()")
        : await evaluate(`window.__stream(${JSON.stringify(mode)})`);
      if (r % Math.max(1, Math.floor(ROUNDS / 4)) === 0 || r === ROUNDS) {
        rows.push({ round: r, ...(await metrics()), chars: last.chars, msgs: last.messages });
      }
    }
    return rows;
  };

  const show = (title, rows) => {
    console.log(`\n### ${title}`);
    console.log("round  Nodes     Live      DETACHED  Listeners  Heap     msgs  chars");
    for (const r of rows) {
      const det = r.Nodes - (r.Live || 0);
      console.log(
        String(r.round).padEnd(7) + String(r.Nodes).padEnd(10) + String(r.Live).padEnd(10) +
        String(det).padEnd(10) + String(r.Listeners).padEnd(11) +
        ((r.Heap / 1048576).toFixed(1) + "MB").padEnd(9) + String(r.msgs).padEnd(6) + String(r.chars));
    }
    const a = rows[0], z = rows[rows.length - 1];
    const perRound = (z.Nodes - a.Nodes) / (z.round || 1);
    // THE NUMBER THAT MEANS SOMETHING. A raw node delta cannot tell retention from a longer
    // message, and the first run of this tool reported "REPRODUCED: 98 nodes/round" on growth that
    // tracked `chars` almost exactly. Nodes-per-char is flat when the render is honest.
    const dens = (r) => (r.chars ? r.Nodes / r.chars : null);
    const d0 = dens(rows.find((r) => r.chars > 0) || {});
    const dz = dens(z);
    const detached = z.Nodes - (z.Live || 0);
    console.log(`  -> nodes ${z.Nodes - a.Nodes >= 0 ? "+" : ""}${z.Nodes - a.Nodes} over ${z.round} rounds (${perRound.toFixed(1)}/round), ` +
      `listeners ${z.Listeners - a.Listeners >= 0 ? "+" : ""}${z.Listeners - a.Listeners}, heap ${((z.Heap - a.Heap) / 1048576).toFixed(1)}MB`);
    if (d0 && dz) console.log(`  -> nodes/char ${d0.toFixed(4)} -> ${dz.toFixed(4)} (flat = growth is CONTENT, rising = retention)`);
    console.log(`  -> TRULY DETACHED at end (Nodes minus every node in the document): ${detached}`);
    return { perRound, detached, listeners: z.Listeners - a.Listeners, d0, dz, mode: title.split(" ")[0] };
  };

  console.log(`POPULATION: ${ROUNDS} rounds per mode, 3 modes, payload ${CHUNK.length} chars/chunk, real Chrome headless on :${dbg}`);
  console.log("Every sample is taken AFTER a forced HeapProfiler.collectGarbage — surviving growth is retention.");

  const grow = show("GROW — the streaming message gets longer (re-parse + reconcile, nothing unmounts)", await run("grow"));
  const churn = show("CHURN — messages appended and the oldest dropped (subtrees UNMOUNT)", await run("churn"));
  const rerender = show("RERENDER — identical content redrawn, content held FIXED (the decisive one)", await run("rerender"));

  console.log("\n### VERDICT");
  const leaking = [];
  // RERENDER is judged on the raw delta, because its content does not move — any growth is retention.
  if (rerender.perRound > 1) leaking.push(`RERENDER retains ~${rerender.perRound.toFixed(1)} nodes/round on FIXED content`);
  if (rerender.listeners > 10) leaking.push(`RERENDER retains ${rerender.listeners} listeners on FIXED content`);
  // GROW and CHURN are judged on DENSITY, because their content does move.
  if (grow.d0 && grow.dz && grow.dz > grow.d0 * 1.15) leaking.push(`GROW density rose ${grow.d0.toFixed(4)} -> ${grow.dz.toFixed(4)}`);
  if (churn.detached > 2000) leaking.push(`CHURN leaves ${churn.detached} nodes detached after unmount`);
  if (!leaking.length) {
    console.log("NEITHER MODE REPRODUCES RETENTION in the markdown render path.");
    console.log("That is a FINDING, not a failed run: it means the retainer is NOT in Markdown/ and the");
    console.log("next place to look is AgentChat's own components (the cooking lines, RetainClock, the");
    console.log("lane rows) — which is where the 8 live 'cooking' animations in the original measurement were.");
  } else {
    console.log("REPRODUCED: " + leaking.join("; "));
    console.log("A snapshot of this is a snapshot of a real leak. Re-run with TRACE=1 to name the retainer.");
  }
  if (problems.length) console.log(`\nPAGE PROBLEMS (${problems.length}): ` + problems.slice(0, 5).join(" | "));
  else console.log("\nNo page errors — the render is clean, so the numbers are about the product and not about this harness.");

  ws.close();
  process.exitCode = leaking.length ? 0 : 0;
} finally {
  cleanup();
}
