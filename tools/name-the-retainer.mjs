// NAME THE RETAINER IN HIS LIVE WINDOW — the one instrument that ends the leak investigation.
//
//   node tools/name-the-retainer.mjs
//
// THIS ONE PAUSES HIS WINDOW, WHICH IS WHY IT IS A COMMAND HE PRESSES AND NOT SOMETHING A SESSION
// RUNS. Every other tool in this family reads; a heap snapshot stops the renderer while it walks
// the heap, and his window is an instrument we share. Reading is not taking; pausing is. So this
// exists to be pressed at a moment that costs him nothing — the same bargain src/App.js makes when
// it holds a bundle swap until the tab is hidden.
//
// WHAT IT COSTS, measured rather than guessed: his heap was 523MB on 2026-12-07 and is ~119MB now,
// and a 13MB heap snapshots in about two seconds. Expect single-digit seconds of frozen window.
//
// WHY IT IS THE LAST INSTRUMENT. Counting says a leak exists; only the retaining edges say what
// holds it. Three passes on this leak each ended in a LAYER ("React-level retention during
// streaming re-render") because counting was all anybody ran. The offscreen harness has since
// eliminated the markdown render path (+0 nodes on fixed content over 40 rounds) and a snapshot of
// the baseline app found ZERO detached objects in 375,662 heap nodes — so the ~12,000 detached
// nodes in his window come from session activity, and this is where they get named.
import http from "http";
import fs from "fs";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const WebSocket = require("ws");
const PORT = Number(process.env.CDP_PORT || 9223);
const OUT = process.env.OUT || "/tmp/his-window.heapsnapshot";
const TOP = Number(process.env.TOP || 20);

const get = (p) =>
  new Promise((res, rej) =>
    http.get({ host: "127.0.0.1", port: PORT, path: p }, (r) => {
      let b = ""; r.on("data", (c) => (b += c)); r.on("end", () => res(JSON.parse(b)));
    }).on("error", rej));

const list = await get("/json/list");
const t = list.find((x) => x.type === "page" && /localhost:3000/.test(x.url || ""));
if (!t) {
  console.log("NO SYSTEMVIEW TARGET on CDP :" + PORT + ". Pages seen:");
  for (const p of list.filter((x) => x.type === "page")) console.log("  " + (p.url || "(blank)"));
  process.exit(2);
}
console.log("TARGET :", t.title);
console.log("URL    :", t.url);

let id = 0; const waiters = new Map(); let chunks = [];
const ws = new WebSocket(t.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 2048 * 1024 * 1024 });
ws.on("message", (raw) => {
  const m = JSON.parse(raw);
  if (m.method === "HeapProfiler.addHeapSnapshotChunk") chunks.push(m.params.chunk);
  if (m.id && waiters.has(m.id)) { waiters.get(m.id)(m.result); waiters.delete(m.id); }
});
await new Promise((r) => ws.on("open", r));
const cmd = (method, params = {}) => new Promise((res) => { const i = ++id; waiters.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = await cmd("Runtime.evaluate", { expression: e, returnByValue: true }); return r && r.result && r.result.value; };

await cmd("Performance.enable");
await cmd("HeapProfiler.enable");

// THE HONEST COUNT FIRST, so the snapshot has something to be checked against. Nodes counts text
// and comment nodes, so the denominator is every node in the document and not every ELEMENT —
// that error read 26,693 on this window against a true 12,482.
const ms = await cmd("Performance.getMetrics", {});
const m = Object.fromEntries(ms.metrics.map((x) => [x.name, x.value]));
const inDoc = await ev("(()=>{const w=document.createTreeWalker(document,NodeFilter.SHOW_ALL);let n=1;while(w.nextNode())n++;return n;})()");
console.log(`BEFORE : Nodes ${m.Nodes.toLocaleString()} · in document ${inDoc.toLocaleString()} · DETACHED ${(m.Nodes - inDoc).toLocaleString()} · listeners ${m.JSEventListeners.toLocaleString()} · heap ${(m.JSHeapUsedSize / 1048576).toFixed(0)}MB`);

console.log("\nPAUSING THE WINDOW NOW — taking the snapshot.");
const t0 = Date.now();
chunks = [];
await cmd("HeapProfiler.takeHeapSnapshot", { reportProgress: false, treatGlobalObjectsAsRoots: true });
const raw = chunks.join(""); chunks = [];
console.log(`DONE in ${((Date.now() - t0) / 1000).toFixed(1)}s — ${(raw.length / 1048576).toFixed(0)}MB. The window is free again.`);
fs.writeFileSync(OUT, raw);
ws.close();

// --- decode ---------------------------------------------------------------------------------
const snap = JSON.parse(raw);
const meta = snap.snapshot.meta;
const NF = meta.node_fields.length, EF = meta.edge_fields.length;
const nName = meta.node_fields.indexOf("name"), nType = meta.node_fields.indexOf("type");
const nSelf = meta.node_fields.indexOf("self_size"), nEdge = meta.node_fields.indexOf("edge_count");
const eType = meta.edge_fields.indexOf("type"), eName = meta.edge_fields.indexOf("name_or_index"), eTo = meta.edge_fields.indexOf("to_node");
const nodeTypes = meta.node_types[0], edgeTypes = meta.edge_types[0];
const N = snap.nodes.length / NF;
const nameOf = (i) => snap.strings[snap.nodes[i * NF + nName]];
const typeOf = (i) => nodeTypes[snap.nodes[i * NF + nType]];
console.log(`\nPOPULATION: ${N.toLocaleString()} heap nodes, ${(snap.edges.length / EF).toLocaleString()} edges`);

const det = [];
for (let i = 0; i < N; i += 1) if (nameOf(i).startsWith("Detached ")) det.push(i);
const by = new Map(); let bytes = 0;
for (const i of det) { const k = nameOf(i); by.set(k, (by.get(k) || 0) + 1); bytes += snap.nodes[i * NF + nSelf]; }
console.log(`\n### DETACHED OBJECTS: ${det.length.toLocaleString()} (${(bytes / 1024).toFixed(0)}KB self)`);
for (const [k, v] of [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`  ${String(v).padStart(7)}  ${k}`);
if (!det.length) {
  console.log("  NONE — and that is a real answer, not a failed run: whatever the node delta above is");
  console.log("  counting is not reachable detached DOM. Do not read a count as a retainer without this.");
  process.exit(0);
}

const firstEdge = new Uint32Array(N + 1);
for (let i = 0, a = 0; i < N; i += 1) { firstEdge[i] = a; a += snap.nodes[i * NF + nEdge]; }
firstEdge[N] = snap.edges.length / EF;
const isDet = new Set(det);
const holders = new Map();
for (let i = 0; i < N; i += 1) {
  if (isDet.has(i)) continue; // an edge from inside the detached tree names nothing
  for (let e = firstEdge[i]; e < firstEdge[i + 1]; e += 1) {
    const to = snap.edges[e * EF + eTo] / NF;
    if (!isDet.has(to)) continue;
    const ty = edgeTypes[snap.edges[e * EF + eType]], rawName = snap.edges[e * EF + eName];
    const lbl = ty === "element" || ty === "hidden" ? `[${rawName}]` : snap.strings[rawName];
    const k = `${typeOf(i)} ${nameOf(i) || "(anon)"}  --${lbl}-->`;
    holders.set(k, (holders.get(k) || 0) + 1);
  }
}
console.log(`\n### WHAT HOLDS THEM — edges in from OUTSIDE the detached set (${holders.size} distinct)`);
if (!holders.size) {
  console.log("  Nothing outside points in. The set is retained only by itself, which means it is");
  console.log("  garbage Chrome had not yet reclaimed rather than a leak.");
} else {
  for (const [k, v] of [...holders.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`  ${String(v).padStart(7)}  ${k}`);
  console.log(`\nTHE TOP LINE IS THE RETAINER. Snapshot kept at ${OUT} if it needs a second read.`);
}
