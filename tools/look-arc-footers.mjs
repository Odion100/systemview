// LOOK — ARC-003's rendered objective footers, in MY OWN headless Chrome against the served
// bundle (never his window). The measured failure class (2026-11-17): ten needs= read fine in
// source and every one rendered "nothing here answers to it" in red. The window is the evidence.
import net from "net";
import { spawn } from "child_process";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const WebSocket = require("ws");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PC = "systemview-test";
const FILE = "ARCs/ARC-003-the-system-gets-its-ontology.md";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });

const dbg = await freePort();
const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--window-size=1600,2200", `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-arcfooters-${dbg}`, "about:blank"], { stdio: "ignore" });
const done = (c) => { try { chrome.kill(); } catch {} process.exit(c); };

let ws, id = 0;
for (let i = 0; i < 40; i++) {
  await sleep(250);
  let target;
  try { target = (await (await fetch(`http://127.0.0.1:${dbg}/json/list`)).json()).find((t) => t.type === "page"); } catch {}
  if (target) { ws = new WebSocket(target.webSocketDebuggerUrl); break; }
}
if (!ws) { console.error("no CDP target"); done(1); }
await new Promise((r) => (ws.onopen = r));
const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evaljs = async (expr) => (await send("Runtime.evaluate", { expression: expr, returnByValue: true })).result?.result?.value;

await send("Page.enable");
await send("Page.navigate", { url: `http://localhost:3000/specs/${PC}?tab=docs&file=${encodeURIComponent(FILE)}&fproj=${PC}&flang=markdown` });
await sleep(9000);
const out = await evaljs(`(() => {
  const txt = document.body.innerText || "";
  const unresolved = (txt.match(/answers to it/g) || []).length;
  const elsewhere = (txt.match(/another project/g) || []).length;
  const needsLines = (txt.match(/needs /g) || []).length;
  const objHeads = document.querySelectorAll('[class*="objective"]').length;
  const ids = ["O-concept-grammar","O-dynamic-projection","O-concept-store","O-write-gate","O-chunk-by-concept","O-geometry-instrument","O-stanza-practice","O-retrieval-procedures","O-loop-context-concepts","O-systemlynx-reference","O-seed-system","O-cleanup-campaign"];
  const present = ids.filter(i => txt.includes(i)).length;
  const gather = txt.includes("O-cleanup-campaign") && txt.includes("O-concept-grammar");
  const approval = txt.includes("Approve this arc?");
  return { unresolved, elsewhere, needsLines, objHeads, present, gather, approval, len: txt.length };
})()`);
console.log(JSON.stringify(out));
done(0);
