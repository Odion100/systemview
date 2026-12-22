// MEASUREMENT — his report: "it doesn't show the files. They only show a few files and it shows all
// the folders on the root… I'm looking for my ENV file and I had to search for it… I really expected
// it to be something I found easily on the root."
//
// Drives MY OWN headless Chrome against the served bundle — never his window — opens the new tab's
// page on a project, and counts what the root listing actually puts on screen.
import net from "net";
import { spawn } from "child_process";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const WebSocket = require("ws");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PC = process.argv[2] || "autobot";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });

const dbg = await freePort();
const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--window-size=1600,1200", `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-startroot-${dbg}`, "about:blank"], { stdio: "ignore" });
const done = (c) => { try { chrome.kill(); } catch {} process.exit(c); };
let ws, id = 0;
const pending = new Map();
const send = (m, p = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const evalIn = async (e) => {
  const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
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
  await send("Page.navigate", { url: `http://localhost:3000/specs/${PC}?tab=start&start=s1` });
  await sleep(3000);

  // choose the project, which is what fills the page's own root listing
  const chose = await evalIn(`
    (() => {
      const rows = [...document.querySelectorAll(".start-cards__hit, .start-cards__list button, .start-cards__list li")];
      const want = ${JSON.stringify(PC.toLowerCase())};
      const hits = [...document.querySelectorAll(".start-cards__hit")];
      const b = hits.find(e => (e.innerText||"").trim().toLowerCase() === want);
      if (!b) return "no exact row among " + hits.length + ": " + hits.slice(0,6).map(e=>(e.innerText||"").trim()).join(",");
      b.click();
      return "clicked exact row " + (b.innerText||"").trim() + " of " + hits.length;
    })()
  `);
  console.log("PROJECT:", chose);
  for (let i = 0; i < 20; i++) { if (await evalIn(`document.querySelectorAll(".start-c__chip").length > 0`)) break; await sleep(600); }

  const read = async (label) => {
    const got = await evalIn(`
      (() => {
        const chips = [...document.querySelectorAll(".start-c__chip")].map(b => (b.innerText||"").trim());
        const heads = [...document.querySelectorAll(".start-c__head")].map(h => (h.innerText||"").trim().replace(/\\s+/g," "));
        return { chips, head: heads.find(h => /root|\\//.test(h)) || heads.join(" | ") };
      })()
    `);
    const dirs = got.chips.filter((c) => c.endsWith("/"));
    const files = got.chips.filter((c) => !c.endsWith("/"));
    console.log(`\n${label}  head: ${JSON.stringify(got.head)}`);
    console.log(`  ${got.chips.length} chips — ${dirs.length} folders, ${files.length} files`);
    console.log(`  files: ${files.join("  ") || "(none)"}`);
    const env = got.chips.findIndex((c) => /^\.env/.test(c));
    console.log(`  .env: ${env < 0 ? "NOT SHOWN" : `shown, at position ${env + 1} of ${got.chips.length}`}`);
    return got;
  };
  const dump = await evalIn(`
    (() => ({
      band: (document.querySelector(".start-cards__band")||{}).innerText || "",
      classes: [...document.querySelectorAll("[class*='start-']")].map(e=>e.className).filter((v,i,a)=>a.indexOf(v)===i).slice(0,25),
      heads: [...document.querySelectorAll(".start-c__head")].map(h=>(h.innerText||"").trim()),
      body: (document.body.innerText||"").slice(0, 700),
    }))()
  `);
  console.log("BAND:", JSON.stringify(dump.band));
  console.log("HEADS:", JSON.stringify(dump.heads));
  console.log("CLASSES:", JSON.stringify(dump.classes.slice(0,14)));
  console.log("BODY:\n" + dump.body.split("\n").map(l=>"    "+l).join("\n"));
  await read("ROOT");

  // and the half he asked for: descend, and see whether the listing follows
  const into = await evalIn(`
    (() => {
      const b = [...document.querySelectorAll(".start-c__chip")].find(e => /^(src|electron|api)\\/$/.test((e.innerText||"").trim()));
      if (!b) return "no folder chip to descend into";
      b.click(); return "descended into " + (b.innerText||"").trim();
    })()
  `);
  console.log("\nDESCEND:", into);
  await sleep(2500);
  await read("AFTER DESCENDING");
  done(0);
} catch (e) { console.error("FAILED:", e.message); done(1); }
