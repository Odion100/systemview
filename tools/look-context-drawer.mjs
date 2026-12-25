// DOES THE DRAWER CONTAIN ITS VARIATIONS? — the check that would have caught both of his reports.
//
// His 2026-12-25 report, on the first attempt: *"What's popping up is something on the side of the
// screen, not in the chat. It's an overlay… the bottom drawer pops up with tabs and stuff, but
// it's not. It's hidden behind the work list stuff."*
//
// ONE CAUSE, TWO FACES. All three drawer variations are page-level slide-overs — `.cdc` is
// `position: fixed` with a scrim and a right-pinned `min(760px,92vw)` panel, `.cdd` is right-pinned
// too — so mounted in the chat's band, Composition resolved against the VIEWPORT and painted down
// the right of the screen. Having left the flow it also left the drawer's body measuring zero,
// which reads exactly like a z-index fight and is not one.
//
// WHY THIS IS A BROWSER CHECK AND NOT A JEST ONE: jsdom computes no layout and applies no
// stylesheet, so every React test passed through both failures. The defect was never in the markup
// — it was in which box the `inset: 0` resolved against. That needs a real cascade and a real
// layout, and nothing else here provides one.
//
// It mounts the REAL built CSS over the REAL class structure, with no React and no hub, so it runs
// anywhere and cannot go red for a reason that is not this one.
import http from "http";
import net from "net";
import fs from "fs";
import path from "path";
import { spawn } from "child_process";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const WebSocket = require("ws");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });

const cssFile = fs.readdirSync(path.join(ROOT, "build/static/css")).find((f) => /^main\..*\.css$/.test(f));
if (!cssFile) { console.log("FAIL — no built CSS; run the build first"); process.exit(2); }
const CSS = fs.readFileSync(path.join(ROOT, "build/static/css", cssFile), "utf8");

// The drawer's real structure, and around it a stand-in for the band it lives in — the worklist
// strip BELOW it, so "is it hidden behind the work list stuff" is a question this page can answer.
const bodyFor = (variation) => `
<div class="page" style="height:900px;display:flex">
  <div class="chat" style="width:420px;display:flex;flex-direction:column;justify-content:flex-end;border:1px solid #ccc">
    <div class="ctx-drawer-switch">
      <div class="ctx-drawer-switch__head">
        <div class="ctx-drawer-switch__tabs"><button class="ctx-drawer-switch__tab ctx-drawer-switch__tab--on">Standing</button><button class="ctx-drawer-switch__tab">Loaded</button></div>
        <button class="ctx-drawer-switch__x">x</button>
      </div>
      <div class="ctx-drawer-switch__body">${variation}</div>
    </div>
    <div class="worklist-stub" style="height:120px;background:#eee">worklist rows</div>
  </div>
  <div class="rest" style="flex:1;background:#f6f6f6">the page behind</div>
</div>`;

const VARIATIONS = {
  literal: `<aside class="ctxlit"><div class="ctxlit__head">standing</div><div class="ctxlit__body">block</div></aside>`,
  composition: `<div class="cdc"><div class="cdc__scrim"></div><aside class="cdc__panel"><div>composition</div></aside></div>`,
  diff: `<aside class="cdd"><div>changes</div></aside>`,
};

const PROBE = `(() => {
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
             right: Math.round(r.right), bottom: Math.round(r.bottom), position: cs.position, bg: cs.backgroundColor }; };
  const scrim = document.querySelector(".cdc__scrim");
  return JSON.stringify({
    drawer: box(document.querySelector(".ctx-drawer-switch")),
    body: box(document.querySelector(".ctx-drawer-switch__body")),
    variation: box(document.querySelector(".cdc, .cdd, .ctxlit")),
    worklist: box(document.querySelector(".worklist-stub")),
    scrim: scrim ? getComputedStyle(scrim).display : "absent",
    viewport: { w: innerWidth, h: innerHeight },
  });
})()`;

(async () => {
  const srvPort = await freePort();
  let page = "";
  const server = http.createServer((req, res) => {
    if (req.url.startsWith("/app.css")) { res.writeHead(200, { "Content-Type": "text/css" }); return res.end(CSS); }
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(`<!doctype html><html><head><link rel="stylesheet" href="/app.css"></head><body>${page}</body></html>`);
  });
  await new Promise((r) => server.listen(srvPort, "127.0.0.1", r));
  const dbg = await freePort();
  const prof = `/tmp/sv-drawer-${dbg}`;
  fs.rmSync(prof, { recursive: true, force: true });
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${dbg}`,
    `--user-data-dir=${prof}`, "--window-size=1400,1000", "about:blank"], { stdio: "ignore" });
  let bad = 0;
  try {
    const getJson = (p) => new Promise((res, rej) => { http.get({ host: "127.0.0.1", port: dbg, path: p }, (r) => { let b = ""; r.on("data", (c) => (b += c)); r.on("end", () => res(JSON.parse(b))); }).on("error", rej); });
    let targets = [];
    for (let i = 0; i < 25 && !targets.find((t) => t.type === "page"); i++) { await sleep(400); try { targets = await getJson("/json"); } catch {} }
    const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl, { perMessageDeflate: false });
    await new Promise((r) => ws.on("open", r));
    let id = 0;
    const cmd = (method, params = {}) => new Promise((resolve) => { const mid = ++id; const h = (raw) => { const m = JSON.parse(raw); if (m.id === mid) { ws.off("message", h); resolve(m.result); } }; ws.on("message", h); ws.send(JSON.stringify({ id: mid, method, params })); });
    const evalIn = async (e) => (await cmd("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true }))?.result?.value;
    await cmd("Page.enable");

    for (const [name, markup] of Object.entries(VARIATIONS)) {
      page = bodyFor(markup);
      await cmd("Page.navigate", { url: `http://127.0.0.1:${srvPort}/?v=${name}` });
      for (let i = 0; i < 30; i++) { if (await evalIn(`!!document.querySelector(".ctx-drawer-switch__body")`)) break; await sleep(200); }
      await sleep(250);
      const v = JSON.parse(await evalIn(PROBE));
      const { body: b, variation: s, worklist: w } = v;
      const problems = [];
      if (!b || b.h < 100) problems.push(`the drawer body measured ${b ? b.h : "null"}px — it collapsed`);
      if (!s) problems.push("no variation rendered");
      if (s && b) {
        if (s.position === "fixed") problems.push("the variation is position:fixed — it resolves against the viewport, not the drawer");
        if (s.right > b.right + 1 || s.x < b.x - 1) problems.push(`escapes horizontally: ${s.x}..${s.right} vs body ${b.x}..${b.right}`);
        if (s.bottom > b.bottom + 1 || s.y < b.y - 1) problems.push(`escapes vertically: ${s.y}..${s.bottom} vs body ${b.y}..${b.bottom}`);
        if (w && s.bottom > w.y + 1) problems.push(`overlaps the worklist below it (variation bottom ${s.bottom} vs worklist top ${w.y})`);
      }
      if (v.scrim !== "absent" && v.scrim !== "none") problems.push(`the scrim is painting (display:${v.scrim})`);
      const bg = v.drawer && v.drawer.bg;
      if (!bg || /rgba\(0, 0, 0, 0\)/.test(bg)) problems.push(`the drawer has no background (${bg}) — it will be see-through`);
      else if (/rgba\([^)]*,\s*0?\.\d+\)/.test(bg)) problems.push(`the drawer background is TRANSLUCENT (${bg}) — his rule: a surface over content takes --sv-overlay`);
      console.log(`\n── ${name} ──\n${JSON.stringify(v, null, 1)}`);
      if (problems.length) { bad += problems.length; problems.forEach((p) => console.log("  ✗", p)); }
      else console.log("  ✓ contained in the body · opaque · no scrim · clear of the worklist");
      const shot = await cmd("Page.captureScreenshot", { format: "png" });
      if (shot && shot.data) fs.writeFileSync(`/tmp/drawer-${name}.png`, Buffer.from(shot.data, "base64"));
    }
    ws.close();
  } finally { try { chrome.kill(); } catch {} try { server.close(); } catch {} }
  console.log(bad ? `\nDRAWER: ${bad} problem(s)` : "\nDRAWER: contained, opaque and clear on all three variations");
  process.exit(bad ? 2 : 0);
})();
