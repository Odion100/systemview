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
   <!-- THE BAND, at a fixed height, exactly as .agent-chat__workband is sized by its flex basis.
        The drawer must FILL it: his report once the transparency was gone was that the pane
        "doesn't use up its space. And you can see behind it at the bottom." -->
   <!-- TALLER THAN ANY CAP THE DRAWER MIGHT CARRY — 600px against the 440px it used to have. A
        stub shorter than the cap cannot expose the cap: measured, the first version was 420px and
        the fills-the-band check passed with the bug deliberately put back. A stub that cannot fail
        is the third time that exact mistake has cost a round here. -->
   <div class="band-stub" style="height:600px;display:flex;flex-direction:column;background:#d8d8d8">
    <!-- POSITIONED, because .ctxd is position:absolute with inset:0 and therefore resolves against
         its nearest positioned ancestor. A static stub would make it resolve against the viewport,
         which is the ORIGINAL defect this tool was built for, so the stub must not reintroduce it.
         NOTE: no backticks anywhere in here. This block sits INSIDE a template literal and a
         backtick in a comment terminates it, which is exactly how this edit broke the first time. -->
    <div class="ctxd-host" style="position:relative;flex:1 1 auto;min-height:0">
      <div class="ctxd">
        <div class="ctxd__head">
          <div class="ctxd__layers"><div class="ctxd__layer"><div class="ctxd__layer-name">Loaded concepts</div></div><div class="ctxd__layer"><div class="ctxd__layer-name">Loaded context</div></div></div>
          <button class="ctxd__read">the cliff page</button>
          <button class="ctxd__x">x</button>
        </div>
        <div class="ctxd__body">${variation}</div>
      </div>
    </div>
    <!-- THE STRIP AS IT REALLY IS: the drawer's NEXT SIBLING, holding POSITIONED rows. The first
         version of this stub was a plain static div, which is exactly why this check passed while
         his window showed the worklist painting straight over the drawer. A static sibling cannot
         win a paint-order fight; a positioned one can, and the real rows are positioned. -->
    <!-- OFF while the drawer is open — one pane at a time in the band, which is what
         agent-chat__strip--off does, and what the drawer was never wired to. Kept in the DOM so
         the paint-order check still has a positioned later sibling to lose to if the drawer ever
         stops being its own stacking context. -->
    <div class="worklist-stub" style="height:120px;background:#eee;overflow-y:auto;display:none">
      <div style="position:relative;z-index:40">worklist row A</div>
      <div style="position:relative;z-index:12">worklist row B</div>
    </div>
   </div>
  </div>
  <div class="rest" style="flex:1;background:#f6f6f6">the page behind</div>
</div>`;

// THERE IS ONE BODY NOW, NOT THREE VARIATIONS. Composition and Changes were deleted on 2026-12-25
// when the convergence was cancelled, and the ConceptTable glance was deleted the same day when the
// cliff reading moved to a page of its own. The key is kept so the CLI's `--variation` still
// resolves rather than erroring at somebody who reads the old header.
const VARIATIONS = {
  literal: `<aside class="ctxlit"><div class="ctxlit__head">standing</div><div class="ctxlit__body">block</div></aside>`,
};

const PROBE = `(() => {
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
             right: Math.round(r.right), bottom: Math.round(r.bottom), position: cs.position, bg: cs.backgroundColor }; };
  return JSON.stringify({
    drawer: box(document.querySelector(".ctxd")),
    body: box(document.querySelector(".ctxd__body")),
    variation: box(document.querySelector(".ctxlit")),
    worklist: box(document.querySelector(".worklist-stub")),
    band: box(document.querySelector(".band-stub")),
    // WHO IS ACTUALLY PAINTED THERE — the question geometry cannot answer and the one that caught
    // him out twice. Containment says the boxes overlap correctly; this says what you would SEE.
    painted: (() => {
      const drawer = document.querySelector(".ctxd");
      const b = document.querySelector(".ctxd__body");
      if (!drawer || !b) return null;
      const r = b.getBoundingClientRect();
      return [0.25, 0.5, 0.85].map((fy) => {
        const x = Math.round(r.x + r.width / 2), y = Math.round(r.y + r.height * fy);
        const el = document.elementFromPoint(x, y);
        return { at: [x, y], hit: el ? (String(el.className || "").slice(0, 40) || el.tagName) : "none",
                 insideDrawer: !!(el && drawer.contains(el)) };
      });
    })(),
    // AND IS WHAT IS PAINTED ACTUALLY OPAQUE — an alpha below 1 anywhere in the stack is a surface
    // he reads the conversation through.
    alphas: [".ctxd", ".ctxd__head", ".ctxlit"]
      .map((sel) => { const el = document.querySelector(sel); if (!el) return null;
        const bg = getComputedStyle(el).backgroundColor;
        const m = bg.match(/rgba?\(([^)]+)\)/); const parts = m ? m[1].split(",").map((n) => parseFloat(n)) : [];
        return { sel, bg, alpha: parts.length === 4 ? parts[3] : 1 }; }).filter(Boolean),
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
      for (let i = 0; i < 30; i++) { if (await evalIn(`!!document.querySelector(".ctxd__body")`)) break; await sleep(200); }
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
        // Only meaningful while the strip is actually SHOWING. With the drawer open the strip is
        // `--off`, so a hidden element's zero-box would make this fire on the correct state.
        if (w && w.w > 0 && w.h > 0 && s.bottom > w.y + 1) problems.push(`overlaps the worklist below it (variation bottom ${s.bottom} vs worklist top ${w.y})`);
      }
      // THE SCRIM CHECK IS GONE WITH THE SCRIM. It belonged to `.cdc`, the Composition variation,
      // deleted 2026-12-25 when the convergence was cancelled. Left in place it read
      // `display:undefined` and reported a problem forever — a check outliving its subject
      // answers confidently about nothing, which is the whole failure this tool exists to catch.
      // PAINT ORDER. If anything outside the drawer is on top at a point inside the drawer's own
      // body, the drawer is behind it — no background can fix that, and this is the check that was
      // missing when he reported "the Z index isn't above it" for the second time.
      (v.painted || []).forEach((p) => {
        if (!p.insideDrawer) problems.push(`something OUTSIDE the drawer paints at ${p.at} inside its body — "${p.hit}" is on top`);
      });
      // TRANSPARENCY. Anything in the stack with alpha < 1 is a surface he reads the chat through.
      (v.alphas || []).forEach((a) => {
        if (a.alpha < 1) problems.push(`${a.sel} is TRANSLUCENT (${a.bg}, alpha ${a.alpha}) — he will see through it`);
      });
      if (!v.drawer || /rgba\(0, 0, 0, 0\)/.test(v.drawer.bg)) problems.push(`the drawer has no background (${v.drawer && v.drawer.bg}) — it will be see-through`);
      // DOES IT USE THE SPACE. A pane that replaces the worklist and then stops short leaves the
      // band's own ground showing under it, which is what he saw once it stopped being
      // transparent. Allow a pixel of rounding and nothing more.
      if (v.band && v.drawer && v.drawer.bottom < v.band.bottom - 1)
        problems.push(`the drawer stops ${v.band.bottom - v.drawer.bottom}px short of the band — you can see behind it at the bottom`);
      console.log(`\n── ${name} ──\n${JSON.stringify(v, null, 1)}`);
      if (problems.length) { bad += problems.length; problems.forEach((p) => console.log("  ✗", p)); }
      else console.log("  ✓ contained · opaque · no scrim · fills the band");
      const shot = await cmd("Page.captureScreenshot", { format: "png" });
      if (shot && shot.data) fs.writeFileSync(`/tmp/drawer-${name}.png`, Buffer.from(shot.data, "base64"));
    }
    ws.close();
  } finally { try { chrome.kill(); } catch {} try { server.close(); } catch {} }
  console.log(bad ? `\nDRAWER: ${bad} problem(s)` : "\nDRAWER: contained, opaque, filling the band, and losing no paint-order fight to the strip");
  process.exit(bad ? 2 : 0);
})();
