// MEASUREMENT — buapi-a9 reports a divergence in this engine: `tv(main[0].results.verifyToken)` as an
// OBJECT PROPERTY resolves under headless runProofs and arrives `undefined` when Odion presses Run in
// the window. Their repro is one press, so this is that press — in MY OWN headless Chrome on an
// ephemeral port, against the served bundle. NEVER his window on :9223.
import net from "net";
import { spawn } from "child_process";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const WebSocket = require("ws");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PC = "buAPI";
const DOC = process.argv[2] || "reports/TMP-TV-DIAGNOSTIC.md";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });

const dbg = await freePort();
const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--window-size=1700,1300", `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-tv-${dbg}`, "about:blank"], { stdio: "ignore" });
const done = (c) => { try { chrome.kill(); } catch {} process.exit(c); };
let ws, id = 0;
const pending = new Map();
const send = (m, p = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const evalIn = async (e) => {
  const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + " :: " + (r.exceptionDetails.exception?.description || ""));
  return r.result.value;
};

try {
  let t = null;
  for (let i = 0; i < 40 && !t; i++) {
    try { t = (await (await fetch(`http://127.0.0.1:${dbg}/json/list`)).json()).find((x) => x.type === "page"); } catch {}
    if (!t) await sleep(250);
  }
  ws = new WebSocket(t.webSocketDebuggerUrl, { perMessageDeflate: false });
  await new Promise((r, j) => { ws.once("open", r); ws.once("error", j); });
  ws.on("message", (d) => { const m = JSON.parse(d); if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); } });
  await send("Runtime.enable");
  await send("Page.enable");

  // WHAT THE REQUEST ACTUALLY CARRIES, off the wire — the one reading that settles "did the window
  // send undefined or did the service answer wrong".
  await send("Network.enable");
  const posts = [];
  ws.on("message", (d) => {
    const m = JSON.parse(d);
    if (m.method === "Network.requestWillBeSent" && m.params.request && m.params.request.postData) {
      posts.push({ url: m.params.request.url, body: String(m.params.request.postData).slice(0, 1200) });
    }
  });

  await send("Page.navigate", { url: `http://localhost:3000/specs/${PC}?tab=docs&file=${encodeURIComponent(DOC)}&fproj=${PC}&flang=markdown` });
  await sleep(7000);

  console.log("BUNDLE served:", await evalIn(`[...document.querySelectorAll("script[src]")].map(s=>s.src.split("/").pop()).join(" ")`));
  const seen = await evalIn(`(() => ({ runs: document.querySelectorAll("[data-md-name='run']").length, md: !!document.querySelector(".markdown") }))()`);
  console.log("document:", JSON.stringify(seen));
  if (!seen.runs) throw new Error("no run block rendered");

  // Run blocks start CLOSED now — open it first, then press Run.
  const opened = await evalIn(`
    (() => {
      let n = 0;
      document.querySelectorAll("[data-md-name='run']").forEach((blk) => {
        const f = blk.querySelector(".test-saved-section__fold");
        if (f && /▸/.test((blk.innerText || "").slice(0, 3))) { f.click(); n++; }
      });
      return "opened " + n + " block(s)";
    })()
  `);
  console.log("OPEN:", opened);
  await sleep(1200);

  // THE FOLD'S OWN LABEL CONTAINS THE WORD "RUN", so a /run/i match finds the fold and not the
  // control — pressing it toggles the card shut and the measurement then reports "(not shown)".
  // The control is the one with the ▶.
  // THE CONTROL IS `.test-story__run` — found by reading TestStory.js rather than by guessing at
  // text, because the fold's own label also contains the word "RUN" and matching on that presses
  // the fold, which toggles the card shut and makes the reading say "(not shown)".
  const ran = await evalIn(`
    (() => {
      const out = [];
      document.querySelectorAll("[data-md-name='run']").forEach((blk, i) => {
        const el = blk.querySelector(".test-saved-section__hrun");
        if (el) { el.click(); out.push(i + ":" + (el.className || el.tagName)); }
        else out.push(i + ":none — buttons were " + [...blk.querySelectorAll("button")].map((b) => b.className).slice(0, 8).join(" / "));
      });
      return out.join("  |  ");
    })()
  `);
  console.log("PRESS:", ran);

  for (let i = 0; i < 40; i++) {
    const txt = await evalIn(`[...document.querySelectorAll("[data-md-name='run']")].map(b=>b.innerText||"").join(" ")`);
    if (/DELIBERATE-MISMATCH|got |failed|passed|error/i.test(txt)) break;
    await sleep(750);
  }
  // OPEN EVERYTHING BEFORE READING — a closed block's innerText has no results in it, and reading a
  // collapsed card is how a measurement reports "(not shown)" about a run that worked.
  // OPEN ONLY WHAT IS CLOSED — a blanket click toggles the open ones shut.
  for (const pass of [1, 2]) {
    await evalIn(`
      (() => { let n=0; document.querySelectorAll("[data-md-name='run']").forEach(box=>{ if (/▸/.test((box.innerText||"").slice(0,3))) { const f = box.querySelector(".test-saved-section__fold"); if (f) { f.click(); n++; } } }); return n; })()
    `);
    await sleep(900);
  }
  // EVERY STEP OPEN — the argument the service received is inside the step's own fold.
  await evalIn(`
    (() => { let n=0; document.querySelectorAll("[data-md-name='run'] .test-action__head").forEach(h=>{ if (/▸/.test((h.innerText||"").slice(0,3))) { h.click(); n++; } }); return n; })()
  `);
  await sleep(1500);
  const blocks = await evalIn(`
    [...document.querySelectorAll("[data-md-name='run']")].map(b => (b.innerText||"").replace(/\\n{2,}/g,"\\n"))
  `);
  blocks.forEach((b, i) => {
    const arrived = (b.match(/"to"\s*:\s*([^\n]*)/) || [])[1];
    console.log(`\n─── BLOCK ${i + 1} ───  "to" received: ${JSON.stringify((arrived || "(not shown)").trim())}`);
    console.log(b.split("\n").map((l) => "  " + l).join("\n").slice(0, 1400));
  });

  const relevant = posts.filter((p) => /verifyToken|clearMockMail|specRead|argument|targetValues|tv\(/.test(p.body));
  console.log("\n─── WHAT WENT OVER THE WIRE ───");
  for (const p of relevant.slice(0, 4)) console.log("  " + p.url + "\n    " + p.body.replace(/\s+/g, " ").slice(0, 900) + "\n");
  if (!relevant.length) console.log("  (no request body mentioned the reference or the methods)");
  done(0);
} catch (e) { console.error("FAILED:", e.message); done(1); }
