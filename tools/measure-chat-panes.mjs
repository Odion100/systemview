// MEASUREMENT — can the file tree and the terminal be open AT THE SAME TIME in the hovering chat's
// codebase panel? His report, 2026-12-17: "I can't have terminal expanded and code expanded at the
// same time. If I expand terminal, code cannot be seen. It just takes up the space."
//
// Three height authorities meet inside that panel and the complaint is that they fight: the panel's
// own resize (agent-chat__cbpanel), the tree's draggable cap (--sv-tree-max), and the terminal's
// own height. This loads the gallery with a fake bridge whose `terminal.open` succeeds, opens the
// codebase panel, opens both sections, and measures what each one actually occupies — before and
// after dragging the terminal's grip down. Reading the flex rules cannot answer this; layout can.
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
const GALLERY = path.join(ROOT, "gallery");
const BUNDLE = path.join(ROOT, "components.build");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PC = "systemview-test";
const MIME = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".map": "application/json", ".json": "application/json" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });

// A bridge with a REAL-SHAPED terminal transport, so TerminalSection renders its shell rather than
// its "no host" empty state — the whole point is to measure the two panes together.
const FAKE_BRIDGE = `
  window.systemview = {
    theme: { current: () => ({ dark: false }), onChange: () => () => {} },
    agent: {
      sessions: async () => [{ projectCode: "${PC}" }],
      open: async () => ({ onEvent: () => () => {}, send: () => {}, answerPermission: () => {}, interrupt: () => {}, history: async () => [], initialEvents: [], dispose: () => {}, kill: () => {} }),
    },
    terminal: {
      open: async () => ({
        onData: (cb) => { setTimeout(() => cb("$ \\r\\n"), 30); return () => {}; },
        onExit: () => () => {},
        write: () => {}, resize: () => {}, history: async () => "", dispose: () => {},
      }),
      sessions: async () => [],
    },
  };
  // TRACE THE BUS. Registered before React mounts, so the capture logger runs ahead of every
  // other capture listener and the bubble logger ahead of every other bubble one.
  window.__bus = [];
  addEventListener("sv:openFileInNav", (e) => {
    window.__bus.push({ phase: "capture-first", path: e.detail && e.detail.path, handled: !!(e.detail && e.detail.handled) });
  }, true);
  addEventListener("sv:openFileInNav", (e) => {
    window.__bus.push({ phase: "bubble-first", path: e.detail && e.detail.path, handled: !!(e.detail && e.detail.handled) });
  });
  try {
    localStorage.setItem("sv.chat.cbOpen.${PC}", "true");
    localStorage.setItem("sv.cbNav.code2.${PC}", "true");
    localStorage.setItem("sv.cbNav.term.${PC}", ${process.env.SV_TERMFOLDED ? '"false"' : '"true"'});
    const panelH = ${Number(process.env.SV_PANELH) || 0};
    if (panelH) localStorage.setItem("sv.cbSize.${PC}", JSON.stringify({ w: 406, h: panelH }));
    const forced = ${Number(process.env.SV_TERMH) || 0};
    if (forced) localStorage.setItem("sv.cbNav.termH.${PC}", String(forced));
    else localStorage.removeItem("sv.cbNav.termH.${PC}");
    localStorage.removeItem("sv.cbNav.treeH.${PC}");
  } catch {}
`;

const server = http.createServer((req, res) => {
  let url = req.url.split("?")[0]; if (url === "/") url = "/index.html";
  const file = url.startsWith("/lib/") ? path.join(BUNDLE, url.slice(5)) : path.join(GALLERY, url);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end("nf"); }
  res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});

// What each of the three authorities occupies right now, in one reading.
const ROOT_Q = `(() => {
  const host = document.querySelector('sv-agent-chat');
  return (host && host.shadowRoot) || document;
})()`;
const PROBE = `(() => {
  const sr = ${ROOT_Q};
  // SCOPE EVERYTHING TO THE PANEL. The side navigator renders the SAME CodebaseNav, so a
  // document-wide .codebase-nav__tree selector matches whichever comes first in the DOM — measuring one
  // surface while reasoning about the other.
  const panelEl = sr.querySelector('[data-sv="codebase"]');
  if (!panelEl) return JSON.stringify({ err: 'the codebase panel is not open' });
  const q = (s) => (s === '[data-sv="codebase"]' ? panelEl : panelEl.querySelector(s));
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), cx: Math.round(r.x + r.width / 2) }; };
  const panel = q('[data-sv="codebase"]');
  const body  = q('.agent-chat__cbpanel-body');
  const cbody = q('.codebase-nav__cb-body');
  const tree  = q('.codebase-nav__tree');
  const term  = q('.sv-term');
  const grip  = q('.codebase-nav__term-grip');
  const svc   = q('.codebase-nav__services');
  const svcPane = svc && svc.closest('.cbnav-pane');
  const svcBody = svcPane && svcPane.querySelector('.cbnav-pane__body');
  const tgrip = q('.codebase-nav__tree-grip');
  // "cannot be seen" is about the VISIBLE slice inside the scroller, not the layout height.
  const seen = (el, within) => {
    if (!el || !within) return null;
    const a = el.getBoundingClientRect(), b = within.getBoundingClientRect();
    return Math.max(0, Math.round(Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)));
  };
  return JSON.stringify({
    panel: box(panel), body: box(body), cbody: box(cbody),
    tree: box(tree), term: box(term),
    treeVisible: seen(tree, body), termVisible: seen(term, body),
    treeMax: tree && getComputedStyle(tree).maxHeight,
    cbodyScroll: cbody && { scrollH: cbody.scrollHeight, clientH: cbody.clientHeight },
    bodyScroll: body && { scrollH: body.scrollHeight, clientH: body.clientHeight },
    gripAt: grip && box(grip), treeGripAt: tgrip && box(tgrip),
    // THE THIRD SECTION, which the split so far has not accounted for at all.
    services: svcPane && {
      h: Math.round(svcPane.getBoundingClientRect().height),
      wants: svcBody ? svcBody.scrollHeight : null,
      shown: svcBody ? svcBody.clientHeight : null,
      flex: getComputedStyle(svcPane).flex,
      maxH: getComputedStyle(svcPane).maxHeight,
      bodyOv: svcBody && getComputedStyle(svcBody).overflowY,
      clipped: svcBody ? svcBody.scrollHeight - svcBody.clientHeight : null,
    },
    // THE VERDICT, in his words: can both be seen at once?
    bothSeen: !!(tree && term && seen(tree, cbody) >= 60 && seen(term, cbody) >= 60),
    overflow: cbody ? cbody.scrollHeight - cbody.clientHeight : null,
    // WHO IS ACTUALLY BEING SHRUNK — walk up from the tree to the scroller and report each
    // ancestor's flex and measured height. The crushed element is rarely the one you edited.
    chain: (() => {
      const out = []; let el = tree;
      while (el && el !== cbody?.parentElement) {
        const cs = getComputedStyle(el);
        out.push({ cls: String(el.className).slice(0, 44), h: Math.round(el.getBoundingClientRect().height), flex: cs.flexGrow + " " + cs.flexShrink + " " + cs.flexBasis, minH: cs.minHeight, disp: cs.display, ov: cs.overflowY });
        el = el.parentElement;
      }
      return out;
    })(),
  });
})()`;

(async () => {
  const port = await freePort();
  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  const dbg = await freePort();
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${dbg}`, `--user-data-dir=/tmp/sv-panes-${dbg}`, "--window-size=1280,1700", "about:blank"]);
  const cleanup = () => { try { chrome.kill(); } catch {} try { server.close(); } catch {} };
  try {
    const getJson = (p) => new Promise((res, rej) => { http.get({ host: "127.0.0.1", port: dbg, path: p }, (r) => { let b = ""; r.on("data", (c) => (b += c)); r.on("end", () => res(JSON.parse(b))); }).on("error", rej); });
    let targets = [];
    for (let i = 0; i < 20 && !targets.find((t) => t.type === "page"); i++) { await sleep(500); try { targets = await getJson("/json"); } catch {} }
    const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl, { perMessageDeflate: false });
    await new Promise((r) => ws.on("open", r));
    let id = 0;
    const cmd = (method, params = {}) => new Promise((resolve) => { const mid = ++id; const h = (raw) => { const m = JSON.parse(raw); if (m.id === mid) { ws.off("message", h); resolve(m.result); } }; ws.on("message", h); ws.send(JSON.stringify({ id: mid, method, params })); });
    const evalIn = async (e) => { const r = await cmd("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; };
    const mouse = (type, x, y) => cmd("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
    const read = async (label) => { const v = JSON.parse(await evalIn(PROBE)); console.log(`\n── ${label} ──\n${JSON.stringify(v, null, 2)}`); return v; };

    await cmd("Page.enable"); await cmd("Runtime.enable");
    await cmd("Page.addScriptToEvaluateOnNewDocument", { source: FAKE_BRIDGE });
    const APP = process.env.SV_APP || `http://localhost:3000/specs/${PC}`;
    await cmd("Page.navigate", { url: APP });
    await sleep(4000);
    for (let i = 0; i < 25; i++) { if (await evalIn(`!!(${ROOT_Q}).querySelector('.agent-chat')`)) break; await sleep(500); }
    await sleep(1500);

    // The panel may already be open from the seeded flag; press the CODE button only if it is not.
    const on = await evalIn(`!!(${ROOT_Q}).querySelector('[data-sv="codebase"]')`);
    if (!on) {
      const b = JSON.parse(await evalIn(`(() => { const sr = ${ROOT_Q}; const e = sr.querySelector('.agent-chat__minicode'); if (!e) return JSON.stringify({found:false}); const r = e.getBoundingClientRect(); return JSON.stringify({found:true, cx: r.x+r.width/2, cy: r.y+r.height/2}); })()`));
      if (!b.found) { console.log("panes: FAIL — no code button"); ws.close(); cleanup(); process.exit(2); }
      await mouse("mousePressed", b.cx, b.cy); await sleep(40); await mouse("mouseReleased", b.cx, b.cy); await sleep(1200);
    }

    const before = await read("both sections open, nothing dragged");
    if (before.err) { console.log("panes: FAIL —", before.err); ws.close(); cleanup(); process.exit(2); }

    // CLICK A FILE IN THE FLOATING CHAT'S OWN CODEBASE PANEL, then ask BOTH surfaces what moved.
    // His report: "it opens up its own display of the docs with the floating chat, but it also
    // affects the tabs, the real document."
    const tabsNow = () => evalIn(`JSON.stringify(Array.from(document.querySelectorAll('.doc-tab, [class*="tab-strip"] [class*="tab"]')).map(e => (e.textContent||'').trim()).filter(Boolean))`);
    const tabsBefore = await tabsNow();
    console.log("\nwindow tabs BEFORE:", before);

    const clicked = await evalIn(`(() => {
      const sr = ${ROOT_Q};
      const panelEl = sr.querySelector('[data-sv="codebase"]');
      if (!panelEl) return 'no panel';
      // a FILE row in the chat's tree (not a folder) — the leaf rows carry a file icon
      const rows = Array.from(panelEl.querySelectorAll('.codebase-nav__row'));
      const file = rows.find(r => /\.(js|md|json|scss)$/.test((r.textContent||'').trim()));
      if (!file) return 'no file row among ' + rows.length;
      const name = (file.textContent||'').trim();
      file.click();
      return 'clicked ' + name;
    })()`);
    console.log("in the chat's panel:", clicked);
    await sleep(1500);

    const chatAfter = await evalIn(`(() => {
      const sr = ${ROOT_Q};
      const fv = sr.querySelector('[data-sv="fileview"]');
      return JSON.stringify({
        chatOpenedItsOwnCard: !!fv,
        chatCardTitle: fv ? (fv.querySelector('.agent-chat__tv-title')||{}).textContent : null,
      });
    })()`);
    console.log("the chat:          ", chatAfter);
    console.log("window tabs AFTER: ", await tabsNow());
    console.log("the bus:           ", await evalIn("JSON.stringify(window.__bus)"));

    // THE OTHER DIRECTION — a file clicked in the WINDOW'S OWN side navigator must land in the
    // window and must NOT reach into the floating chat's card. His words: "the code panel on the
    // side can affect the floating chat. Both are wrong."
    const sideClick = await evalIn(`(() => {
      const panelEl = document.querySelector('[data-sv="codebase"]');
      // every codebase tree on the page EXCEPT the one the chat is carrying
      const rows = Array.from(document.querySelectorAll('.codebase-nav__row'))
        .filter(r => !panelEl || !panelEl.contains(r));
      // A DIFFERENT FILE from the one the chat is already showing, or the reading cannot tell
      // "the chat ignored this" from "the chat already had it open".
      const already = panelEl ? ((document.querySelector('[data-sv="fileview"] .agent-chat__tv-title')||{}).textContent || '') : '';
      const file = rows.find(r => {
        const t = (r.textContent||'').trim();
        return /\\.(js|md|json|scss)$/.test(t) && !t.includes(already);
      });
      if (!file) return 'no DIFFERENT side-navigator file row among ' + rows.length;
      const name = (file.textContent||'').trim();
      file.click();
      return 'clicked ' + name;
    })()`);
    console.log("\nin the SIDE navigator:", sideClick);
    await sleep(1500);
    console.log("the chat's card now: ", await evalIn(`(() => {
      const fv = ${ROOT_Q}.querySelector('[data-sv="fileview"]');
      return JSON.stringify({ title: fv ? (fv.querySelector('.agent-chat__tv-title')||{}).textContent : null });
    })()`));
    console.log("window tabs now:     ", await tabsNow());

    const shot = await cmd("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync("/tmp/chat-panes.png", Buffer.from(shot.data, "base64"));
    console.log("\nshot: /tmp/chat-panes.png");
    ws.close(); cleanup(); process.exit(0);
  } catch (e) { console.error("panes error:", String((e && e.message) || e)); cleanup(); process.exit(1); }
})();
