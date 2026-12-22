// MEASUREMENT — when his × closes the ACTIVE document tab, which tab is active afterwards?
// His rule: the one to the LEFT, never the one to the right. Drives MY OWN headless Chrome on an
// ephemeral port against the served bundle — never his window on :9223.
import net from "net";
import { spawn } from "child_process";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const WebSocket = require("ws");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PC = "systemview-test";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });

const tab = (p) => ({ key: `file:${PC}:${p}`, kind: "file", at: 1, file: { path: p, projectCode: PC, language: "javascript" } });
const SEED = JSON.stringify({
  v: 6,
  panes: [{ tabs: [tab("alpha.js"), tab("bravo.js"), tab("charlie.js")], active: `file:${PC}:bravo.js` }],
  focus: 0, sizes: [1],
});

const dbg = await freePort();
const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-tabclose-${dbg}`, "about:blank"], { stdio: "ignore" });
const done = (code) => { try { chrome.kill(); } catch {} process.exit(code); };

let ws, id = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const evalIn = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + " :: " + (r.exceptionDetails.exception?.description || ""));
  return r.result.value;
};

try {
  let target = null;
  for (let i = 0; i < 40 && !target; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${dbg}/json/list`)).json();
      target = list.find((t) => t.type === "page");
    } catch {}
    if (!target) await sleep(250);
  }
  if (!target) throw new Error("no page target");
  ws = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false });
  await new Promise((r, j) => { ws.once("open", r); ws.once("error", j); });
  ws.on("message", (d) => { const m = JSON.parse(d); if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); } });
  await send("Runtime.enable");
  await send("Page.enable");

  // land on the app once so localStorage has the right origin, seed the strip, then reload into it
  await send("Page.navigate", { url: `http://localhost:3000/specs/${PC}` });
  await sleep(3500);
  await evalIn(`localStorage.removeItem("sv.codeFile"); localStorage.setItem("sv.tabs", ${JSON.stringify(SEED)}); "seeded"`);
  await send("Page.navigate", { url: `http://localhost:3000/specs/${PC}?tab=docs&file=bravo.js&fproj=${PC}&flang=javascript` });
  await sleep(4000);

  const before = await evalIn(`
    (() => {
      const t = [...document.querySelectorAll(".doc-tab")];
      return { strip: t.map(e => (e.innerText||"").trim().replace(/\\s+/g," ")),
               classes: t.map(e => e.className),
               codeFile: localStorage.getItem("sv.codeFile"),
               active: t.filter(e => e.className.includes("doc-tab--active")).map(e => (e.innerText||"").trim().replace(/\\s+/g," ")) };
    })()
  `);
  console.log("BEFORE  strip:", JSON.stringify(before.strip));
  console.log("BEFORE active:", JSON.stringify(before.active));
  console.log("BEFORE classes:", JSON.stringify(before.classes));
  console.log("BEFORE codeFile:", before.codeFile);

  // press the × on the ACTIVE tab — his gesture, not a store call
  const pressed = await evalIn(`
    (() => {
      const t = [...document.querySelectorAll(".doc-tab")].find(e => e.className.includes("doc-tab--active"));
      if (!t) return "no active tab";
      const x = t.querySelector(".doc-tab__close");
      if (!x) return "no close button";
      x.dispatchEvent(new MouseEvent("mousedown", {bubbles:true}));
      x.dispatchEvent(new MouseEvent("mouseup", {bubbles:true}));
      x.click();
      return "pressed " + (t.innerText||"").trim().replace(/\\s+/g," ");
    })()
  `);
  console.log("PRESS  :", pressed);
  await sleep(1800);

  const after = await evalIn(`
    (() => {
      const t = [...document.querySelectorAll(".doc-tab")];
      return { strip: t.map(e => (e.innerText||"").trim().replace(/\\s+/g," ")),
               active: t.filter(e => e.className.includes("doc-tab--active")).map(e => (e.innerText||"").trim().replace(/\\s+/g," ")),
               url: location.search,
               store: JSON.parse(localStorage.getItem("sv.tabs")||"null")?.panes?.[0]?.active || null };
    })()
  `);
  console.log("AFTER   strip:", JSON.stringify(after.strip));
  console.log("AFTER  active:", JSON.stringify(after.active));
  console.log("AFTER    .url:", after.url);
  console.log("AFTER  .store:", after.store);
  const landed = after.store || "";
  console.log(landed.endsWith("alpha.js") ? "\n✅ LEFT — landed on alpha.js" : landed.endsWith("charlie.js") ? "\n❌ RIGHT — landed on charlie.js" : "\n⚠️  landed on: " + landed);
  done(0);
} catch (e) {
  console.error("FAILED:", e.message);
  done(1);
}
