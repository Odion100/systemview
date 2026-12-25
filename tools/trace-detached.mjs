// NAME THE RETAINER — load a URL in MY OWN headless Chrome, force collection, take a heap snapshot,
// and report which objects hold the detached DOM.
//
//   node tools/trace-detached.mjs                               the docs tab, from the live hub
//   node tools/trace-detached.mjs 'http://localhost:3000/...'    any URL
//   SETTLE=20 node tools/trace-detached.mjs                      wait longer before snapshotting
//
// NEVER HIS WINDOW. A heap snapshot GC-pauses the page it is taken of, so taking one of the window
// he is working in is taking the window. This spawns its own Chrome on an ephemeral debugging port
// and loads the same URL, so the snapshot is of an equivalent page and costs him nothing.
//
// WHY A SNAPSHOT AT ALL. Node counts say a leak EXISTS; only the retaining edges say WHAT holds it.
// Three prior passes on this leak each ended in a layer ("React-level retention during streaming
// re-render") rather than a retainer, because counting was the only instrument in use.
//
// AND THE COUNT THAT MATTERS IS DETACHED, COUNTED HONESTLY. Performance.getMetrics().Nodes includes
// text and comment nodes; subtracting an ELEMENT count leaves every text node in the answer and
// labels them detached. Measured 2026-12-25: that error reported 26,693 detached on a window
// holding 12,482, and 1,805 on an offscreen render that had leaked 3.
import http from "http";
import net from "net";
import { spawn } from "child_process";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const WebSocket = require("ws");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const URL_ = process.argv[2] || "http://localhost:3000/specs/systemview-test?tab=docs&file=docs%2Fontology%2Fsystem.md&fproj=systemview-test&flang=markdown";
const SETTLE = Number(process.env.SETTLE || 12);
const TOP = Number(process.env.TOP || 14);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () =>
  new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); });
  });

const dbg = await freePort();
const chrome = spawn(CHROME, [
  "--headless=new", "--disable-gpu", "--window-size=1600,1000",
  `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-trace-${dbg}`, URL_,
]);
const cleanup = () => { try { chrome.kill(); } catch {} };

try {
  const get = (p) =>
    new Promise((res, rej) =>
      http.get({ host: "127.0.0.1", port: dbg, path: p }, (r) => {
        let b = ""; r.on("data", (c) => (b += c)); r.on("end", () => res(JSON.parse(b)));
      }).on("error", rej));
  let targets = [];
  for (let i = 0; i < 24 && !targets.find((t) => t.type === "page"); i += 1) {
    await sleep(500);
    try { targets = await get("/json"); } catch {}
  }
  const target = targets.find((t) => t.type === "page");
  if (!target) throw new Error("no page target — Chrome did not come up");

  let id = 0;
  const ws = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 2048 * 1024 * 1024 });
  await new Promise((r) => ws.on("open", r));
  const waiters = new Map();
  let chunks = [];
  ws.on("message", (raw) => {
    const m = JSON.parse(raw);
    if (m.method === "HeapProfiler.addHeapSnapshotChunk") chunks.push(m.params.chunk);
    if (m.id && waiters.has(m.id)) { waiters.get(m.id)(m.result); waiters.delete(m.id); }
  });
  const cmd = (method, params = {}) =>
    new Promise((resolve) => { const mid = ++id; waiters.set(mid, resolve); ws.send(JSON.stringify({ id: mid, method, params })); });
  const ev = async (expression) => {
    const r = await cmd("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    return r && r.result && r.result.value;
  };

  await cmd("Runtime.enable");
  await cmd("Performance.enable");
  await cmd("HeapProfiler.enable");

  // POLL FOR THE APP, never a bare sleep — a headless renderer schedules paint through a timer and
  // a read taken too early reports an empty surface, which reads exactly like a broken surface.
  let mounted = false;
  for (let i = 0; i < 60 && !mounted; i += 1) {
    mounted = await ev("!!document.querySelector('#root') && document.getElementsByTagName('*').length > 200");
    if (!mounted) await sleep(500);
  }
  console.log(`URL      : ${URL_}`);
  console.log(`MOUNTED  : ${mounted ? "yes" : "NO — the page never drew; every number below is about an empty page"}`);
  await sleep(SETTLE * 1000);

  const counts = async (label) => {
    await cmd("HeapProfiler.collectGarbage");
    const ms = await cmd("Performance.getMetrics", {});
    const m = Object.fromEntries(ms.metrics.map((x) => [x.name, x.value]));
    const inDoc = await ev("(()=>{const w=document.createTreeWalker(document,NodeFilter.SHOW_ALL);let n=1;while(w.nextNode())n++;return n;})()");
    const els = await ev("document.getElementsByTagName('*').length");
    console.log(`${label.padEnd(9)} Nodes ${String(m.Nodes).padStart(7)}  inDoc ${String(inDoc).padStart(7)}  DETACHED ${String(m.Nodes - inDoc).padStart(7)}  elements ${String(els).padStart(6)}  listeners ${String(m.JSEventListeners).padStart(6)}  heap ${(m.JSHeapUsedSize / 1048576).toFixed(1)}MB`);
    return { nodes: m.Nodes, inDoc, detached: m.Nodes - inDoc };
  };

  const before = await counts("settled");

  chunks = [];
  await cmd("HeapProfiler.takeHeapSnapshot", { reportProgress: false, treatGlobalObjectsAsRoots: true });
  const snap = JSON.parse(chunks.join(""));
  chunks = [];
  console.log(`SNAPSHOT : ${snap.nodes.length / snap.snapshot.meta.node_fields.length} heap nodes, ${(snap.strings.length).toLocaleString()} strings`);

  // --- decode the snapshot ------------------------------------------------------------------
  const meta = snap.snapshot.meta;
  const NF = meta.node_fields.length, EF = meta.edge_fields.length;
  const nType = meta.node_fields.indexOf("type"), nName = meta.node_fields.indexOf("name");
  const nSelf = meta.node_fields.indexOf("self_size"), nEdge = meta.node_fields.indexOf("edge_count");
  const eType = meta.edge_fields.indexOf("type"), eName = meta.edge_fields.indexOf("name_or_index"), eTo = meta.edge_fields.indexOf("to_node");
  const nodeTypes = meta.node_types[0], edgeTypes = meta.edge_types[0];
  const N = snap.nodes.length / NF;
  const nameOf = (i) => snap.strings[snap.nodes[i * NF + nName]];
  const typeOf = (i) => nodeTypes[snap.nodes[i * NF + nType]];
  const sizeOf = (i) => snap.nodes[i * NF + nSelf];

  // edge offsets per node
  const firstEdge = new Uint32Array(N + 1);
  for (let i = 0, acc = 0; i < N; i += 1) { firstEdge[i] = acc; acc += snap.nodes[i * NF + nEdge]; }
  firstEdge[N] = snap.edges.length / EF;

  // reverse index: who points AT each node
  const indeg = new Uint32Array(N);
  const E = snap.edges.length / EF;
  for (let e = 0; e < E; e += 1) indeg[snap.edges[e * EF + eTo] / NF] += 1;
  const retStart = new Uint32Array(N + 1);
  for (let i = 0, acc = 0; i < N; i += 1) { retStart[i] = acc; acc += indeg[i]; }
  retStart[N] = E;
  const retNode = new Uint32Array(E);
  const retEdge = new Uint32Array(E);
  const fill = new Uint32Array(N);
  for (let i = 0; i < N; i += 1) {
    for (let e = firstEdge[i]; e < firstEdge[i + 1]; e += 1) {
      const to = snap.edges[e * EF + eTo] / NF;
      const slot = retStart[to] + fill[to]; fill[to] += 1;
      retNode[slot] = i; retEdge[slot] = e;
    }
  }
  const edgeLabel = (e) => {
    const t = edgeTypes[snap.edges[e * EF + eType]];
    const raw = snap.edges[e * EF + eName];
    return t === "element" || t === "hidden" ? `[${raw}]` : snap.strings[raw];
  };

  // --- the detached population -------------------------------------------------------------
  const detached = [];
  for (let i = 0; i < N; i += 1) if (nameOf(i).startsWith("Detached ")) detached.push(i);
  const byType = new Map();
  let detBytes = 0;
  for (const i of detached) {
    const k = nameOf(i); byType.set(k, (byType.get(k) || 0) + 1); detBytes += sizeOf(i);
  }
  console.log(`\n### THE DETACHED POPULATION IN THE HEAP — ${detached.length} objects, ${(detBytes / 1024).toFixed(0)}KB self`);
  if (!detached.length) {
    console.log("NONE. The heap holds no object named 'Detached …', so whatever Performance.Nodes is");
    console.log("counting above is not reachable detached DOM — it is either collectable or counted");
    console.log("by a different measure. Do not read the node delta as a retainer without this list.");
  }
  for (const [k, v] of [...byType.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP)) {
    console.log(`  ${String(v).padStart(6)}  ${k}`);
  }

  // --- who retains them ----------------------------------------------------------------------
  // One hop up from every detached node, grouped. The detached set points at each other heavily,
  // so a path is only informative once it leaves the detached set — that is the actual holder.
  const holders = new Map();
  const isDet = new Set(detached);
  for (const i of detached) {
    for (let s = retStart[i]; s < retStart[i + 1]; s += 1) {
      const from = retNode[s];
      if (isDet.has(from)) continue; // inside the detached tree: not the holder
      const key = `${typeOf(from)} ${nameOf(from) || "(anon)"}  --${edgeLabel(retEdge[s])}-->`;
      holders.set(key, (holders.get(key) || 0) + 1);
    }
  }
  console.log(`\n### WHAT HOLDS THEM — edges INTO the detached set from outside it (${holders.size} distinct)`);
  if (!holders.size) console.log("  (nothing outside the detached set points into it — it is retained only by itself,");
  if (!holders.size) console.log("   which means it is garbage Chrome has not yet reclaimed rather than a leak)");
  for (const [k, v] of [...holders.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP)) {
    console.log(`  ${String(v).padStart(6)}  ${k}`);
  }

  console.log("");
  await counts("after");
  ws.close();
} finally {
  cleanup();
}
