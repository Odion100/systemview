// WATCH THE REAL APP GROW — my own Chrome, the live hub, sampled over minutes, then snapshotted.
//
//   MINUTES=5 node tools/watch-leak.mjs
//
// The offscreen render harness proved the markdown path does not retain, so the reproduction has
// to be the WHOLE app with a live feed. This loads the real window from the hub in its own Chrome
// on an ephemeral port — never his window — samples honestly on a clock, and takes a heap snapshot
// at the end ONLY if it actually saw growth. A snapshot of a flat page names nothing and costs a
// minute of parsing.
import http from "http";
import net from "net";
import fs from "fs";
import { spawn } from "child_process";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const WebSocket = require("ws");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const URL_ = process.argv[2] || "http://localhost:3000/specs/systemview-test";
const MINUTES = Number(process.env.MINUTES || 5);
const EVERY = Number(process.env.EVERY || 30);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });

const dbg = await freePort();
const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--window-size=1600,1000", `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-watch-${dbg}`, URL_]);
const cleanup = () => { try { chrome.kill(); } catch {} };

try {
  const get = (p) => new Promise((res, rej) => http.get({ host: "127.0.0.1", port: dbg, path: p }, (r) => { let b = ""; r.on("data", (c) => (b += c)); r.on("end", () => res(JSON.parse(b))); }).on("error", rej));
  let targets = [];
  for (let i = 0; i < 24 && !targets.find((t) => t.type === "page"); i += 1) { await sleep(500); try { targets = await get("/json"); } catch {} }
  const target = targets.find((t) => t.type === "page");
  if (!target) throw new Error("no page target");

  let id = 0; const waiters = new Map(); let chunks = [];
  const ws = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 2048 * 1024 * 1024 });
  ws.on("message", (raw) => { const m = JSON.parse(raw); if (m.method === "HeapProfiler.addHeapSnapshotChunk") chunks.push(m.params.chunk); if (m.id && waiters.has(m.id)) { waiters.get(m.id)(m.result); waiters.delete(m.id); } });
  await new Promise((r) => ws.on("open", r));
  const cmd = (method, params = {}) => new Promise((res) => { const i = ++id; waiters.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (e) => { const r = await cmd("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true }); return r && r.result && r.result.value; };

  await cmd("Runtime.enable"); await cmd("Performance.enable"); await cmd("HeapProfiler.enable");
  let mounted = false;
  for (let i = 0; i < 60 && !mounted; i += 1) { mounted = await ev("document.getElementsByTagName('*').length > 200"); if (!mounted) await sleep(500); }

  // STATE FIRST, because an instance that never attached to the session is not a reproduction of
  // his window and every number after this line would be about a different page.
  console.log(`URL   : ${URL_}`);
  console.log(`MOUNT : ${mounted}`);
  console.log(`CHAT  : mounted=${await ev("!!document.querySelector('[class*=agent-chat]')")} msgs=${await ev("document.querySelectorAll('[class*=agent-chat__msg],[class*=__message]').length")} cooking=${await ev("document.querySelectorAll('[class*=cook],[class*=status-line]').length")}`);
  console.log("");

  const sample = async (t) => {
    await cmd("HeapProfiler.collectGarbage");
    const ms = await cmd("Performance.getMetrics", {});
    const m = Object.fromEntries(ms.metrics.map((x) => [x.name, x.value]));
    const inDoc = await ev("(()=>{const w=document.createTreeWalker(document,NodeFilter.SHOW_ALL);let n=1;while(w.nextNode())n++;return n;})()");
    const msgs = await ev("document.querySelectorAll('[class*=agent-chat__msg],[class*=__message]').length");
    const row = { t, Nodes: m.Nodes, inDoc, det: m.Nodes - inDoc, L: m.JSEventListeners, H: m.JSHeapUsedSize, D: m.Documents, msgs };
    console.log(`t+${String(t).padStart(4)}s  Nodes ${String(row.Nodes).padStart(7)}  inDoc ${String(inDoc).padStart(7)}  diff ${String(row.det).padStart(6)}  listeners ${String(row.L).padStart(6)}  docs ${row.D}  heap ${(row.H / 1048576).toFixed(1)}MB  msgs ${msgs}`);
    return row;
  };

  const rows = [await sample(0)];
  for (let t = EVERY; t <= MINUTES * 60; t += EVERY) { await sleep(EVERY * 1000); rows.push(await sample(t)); }

  const a = rows[0], z = rows[rows.length - 1];
  const dN = z.Nodes - a.Nodes, dL = z.L - a.L;
  console.log(`\nOVER ${z.t}s:  nodes ${dN >= 0 ? "+" : ""}${dN}  listeners ${dL >= 0 ? "+" : ""}${dL}  heap ${((z.H - a.H) / 1048576).toFixed(1)}MB  messages ${a.msgs} -> ${z.msgs}`);
  // JUDGE THE TAIL, NOT FIRST-TO-LAST. Mounting the app is a one-off step of a thousand-odd nodes
  // and a first-to-last delta cannot tell it from accumulation — measured 2026-12-25, this tool
  // reported "GREW by 1096" and took a 35MB snapshot of a page whose last FIVE samples were
  // identical to the node. A leak keeps going; a mount happens once.
  const tail = rows.slice(1);
  const tailGrowth = tail.length > 1 ? tail[tail.length - 1].Nodes - tail[0].Nodes : 0;
  console.log(`AFTER MOUNT (from t+${tail[0] ? tail[0].t : 0}s, the one-off step excluded): nodes ${tailGrowth >= 0 ? "+" : ""}${tailGrowth} over ${tail.length} samples`);
  const grew = tailGrowth > 300;
  if (!grew) {
    console.log("NO SUSTAINED GROWTH. Whatever rose did so once, at mount. This instance did not");
    console.log("reproduce it, and the honest reading is about THIS instance rather than the product:");
    console.log("a fresh browser has no attached session and no transcript, so it is not in the state");
    console.log("his window is in. NOT evidence of absence.");
  } else {
    console.log(`GREW by ${dN} nodes — taking a snapshot, because now it is a snapshot of something.`);
    chunks = [];
    await cmd("HeapProfiler.takeHeapSnapshot", { reportProgress: false, treatGlobalObjectsAsRoots: true });
    fs.writeFileSync("/tmp/sv-leak.heapsnapshot", chunks.join(""));
    console.log(`WROTE /tmp/sv-leak.heapsnapshot (${(chunks.join("").length / 1048576).toFixed(0)}MB) — decode it with trace-detached's reader.`);
  }
  ws.close();
} finally { cleanup(); }
