// LOOK AT A DOCUMENT, RENDERED — the Markdown atom in real Chrome, photographed.
//
// An agent's own testimony about a surface is the weakest evidence available to it, and until this
// existed there was no cheap way to SEE a block render: the window's bundle needs the hub, and his
// window holds its swap on purpose. This bundles the atom on its own, serves it headless on an
// ephemeral port, reads back every chip it drew, and writes a screenshot. It never touches his
// window.
//
// It earned its place the first time it ran: the generic inline chip inherited `.md-chip`'s 8px
// right margin — correct for a chip standing alone, and in prose it left a visible hole before the
// following comma. Nothing in jsdom could have shown that.
//
//   node tools/look-markdown.mjs                 the built-in sampler (every weight, both themes)
//   node tools/look-markdown.mjs path/to/doc.md  any document on disk
//
// Exit 0 = it rendered and nothing was left as raw source; 1 = raw directive text reached the page.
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
const OUT = path.join(ROOT, "node_modules", ".cache", "look-markdown");
const SHOT = path.join(process.env.HOME, ".autobot", "shots", "look-markdown.png");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const MIME = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () =>
  new Promise((res) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
  });

// THE SAMPLER — one line per weight, so a regression in any of them shows in one photograph.
const SAMPLE = `# Every block, written in a sentence

The record is <commit sha="93b970e0" project="systemview"/> and it landed. A
<test>TestService.CLI.probe</test> proves it, and the <diff src="api/index.js">change</diff> is small.

The four that navigate: <ns>Math.chainUse</ns>, <file src="src/atoms/Markdown/registry.js">the registry</file>,
<ui>scratchpad</ui> and <help>markdown</help>.

A <claim id="c16">the lit block is scrolled to with center</claim>, a <task id="t1">wire it</task>, an
<objective id="O2">the grammar</objective> and a <branch>ElementLocator</branch>.

Forced: <file src="docs/cli.md" render="link">the CLI reference</file> is a chip even alone on its line.
`;

const doc = process.argv[2] ? fs.readFileSync(process.argv[2], "utf8") : SAMPLE;

fs.mkdirSync(OUT, { recursive: true });
// `onSourceChange` IS WHAT MAKES A BLOCK LIVE, and the entry below passes a no-op one. Without it
// `editable` is false and every input block renders DISABLED — the claim checks measured at opacity
// 0.3 across the board, a faithful picture of a read-only pane and useless for judging a control he
// presses. Nothing saves anywhere; the handler only has to exist.
//
// AND THIS COMMENT IS HERE RATHER THAN INSIDE THE TEMPLATE because a backtick in a comment inside a
// template literal TERMINATES it. Written in there, this file stopped parsing — and the tool then
// served its last successful build, so two measurements came back looking fine and were stale.
fs.writeFileSync(
  path.join(OUT, "entry.js"),
  `import React from "react";
import ReactDOM from "react-dom";
import { MemoryRouter } from "react-router-dom";
import Markdown from "${path.join(ROOT, "src/atoms/Markdown/Markdown")}";
import ServiceContext from "${path.join(ROOT, "src/ServiceContext")}";
const SRC = ${JSON.stringify(doc)};
const One = ({ dark }) => (
  <ServiceContext.Provider value={{ connectedServices: [] }}>
    <div className={dark ? "markdown markdown--dark" : undefined}>
      <Markdown dark={dark} onSourceChange={() => {}}>{SRC}</Markdown>
    </div>
  </ServiceContext.Provider>
);
ReactDOM.render(
  <MemoryRouter>
    <div style={{ font: "15px/1.6 Helvetica, Arial, sans-serif" }}>
      <div style={{ padding: 24, background: "#fff" }}><One /></div>
      <div style={{ padding: 24, background: "#21252b" }}><One dark /></div>
    </div>
  </MemoryRouter>,
  document.getElementById("root"),
);
`,
);

const esbuild = await import("esbuild");
await esbuild.build({
  entryPoints: [path.join(OUT, "entry.js")],
  bundle: true,
  format: "esm",
  outfile: path.join(OUT, "bundle.js"),
  define: { "process.env.NODE_ENV": '"development"' },
  // AUTOMATIC, NOT CLASSIC — CRA compiles with React 17's automatic runtime, so several components
  // legitimately use JSX without importing React (`UiLink` is one). esbuild's default is classic,
  // which turns those into `React is not defined` at runtime and the ErrorBoundary swallows it as
  // "could not be drawn" — an instrument reporting a fault that exists only inside itself.
  jsx: "automatic",
  // The scss is compiled SEPARATELY and linked as an ordinary stylesheet — the component bundle's
  // scss-collect plugin rewrites it for a shadow root, which is the wrong shape for a plain page.
  loader: { ".js": "jsx", ".scss": "empty", ".css": "empty", ".png": "dataurl", ".svg": "text", ".jpg": "dataurl", ".gif": "dataurl" },
  logLevel: "error",
});
// EVERY STYLESHEET A BLOCK IMPORTS, not just the markdown one. `::claims` and the arc's ledger
// share `PlanLedger/styles.scss` deliberately — one visual vocabulary for "where is this and what
// does it owe" — so compiling only `Markdown/styles.scss` renders the roll-up as unstyled text and
// the instrument reports a surface the window never shows. Caught looking at the claims bar.
const sass = require("sass");
// AND THE THEME, because without it this tool cannot be trusted about COLOUR — which is most of
// what it is for. A token the markdown scope redeclares (`--sv-blue`, `--sv-amber`) resolved
// here and one the theme owns (`--sv-danger`, `--sv-red`, `--sv-dead`) resolved to NOTHING, so
// a danger callout photographed with no disc and a rule the colour of the text. The block was
// correct; the instrument was missing the half of the cascade that colours it, and reported the
// absence as a rendering. Measured 2026-12-20, the second time this tool was caught reporting
// confidently about something it could not see.
// AND IT IS DERIVED, NOT TYPED. This was a hand-kept list of three, and a hand-kept list is the
// instrument that answers cleanly about the wrong field: a block whose stylesheet joined later is
// photographed unstyled and the photograph still reads like a rendering. Measured 2026-12-25 — the
// concept card (`ConceptOrrery/bloom.scss`, imported by the concept block) drew with no frame at
// all here while being correct in the window. So the list is now READ OFF THE IMPORTS: every
// `import "….scss"` reachable from the markdown atom's own sources, resolved to a real path.
const scssImports = (dir, seen = new Set()) => {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) {
      scssImports(full, seen);
      continue;
    }
    if (!/\.js$/.test(name) || /\.test\.js$/.test(name)) continue;
    for (const m of fs.readFileSync(full, "utf8").matchAll(/import\s+"([^"]+\.scss)"/g)) {
      const target = path.resolve(path.dirname(full), m[1]);
      if (fs.existsSync(target)) seen.add(path.relative(ROOT, target));
    }
  }
  return seen;
};
// AND `themes.scss`, WITH A THEME CHOSEN THE WAY THE APP CHOOSES ONE — the second half of the same
// gap, found the same way and measured rather than assumed. `--sv-block` and `--sv-block-border`
// exist ONLY inside a theme mixin (`[data-sv-theme="nebula"]`) and NOT in the default palette, so
// with no theme every bordered block in this instrument's history has been photographed with no
// fill and no edge while being correct in his window.
//
// AND THE ATTRIBUTE CANNOT BE HAND-WRITTEN ONTO THE PAGE: `appTheme.js` is in this bundle's import
// graph and REMOVES `data-sv-theme` on load when storage names no theme (the default palette is the
// bare `:root`). Measured — the attribute was gone by the time anything rendered, which is why the
// first attempt at this changed the photograph not at all. So the theme is written where the app
// reads it, `localStorage["sv.appTheme"]`, before the bundle runs.
const SHEETS = ["src/sass/theme.scss", "src/sass/themes.scss", ...[...scssImports(path.join(ROOT, "src/atoms/Markdown"))].sort()];
fs.writeFileSync(
  path.join(OUT, "md.css"),
  SHEETS.map((rel) =>
    sass.compile(path.join(ROOT, rel), {
      loadPaths: [path.join(ROOT, "src")],
      quietDeps: true,
      silenceDeprecations: ["import", "global-builtin", "color-functions", "mixed-decls"],
    }).css,
  ).join("\n"),
);

// THE TWO HALVES ARE ONE PAGE, AND THAT IS HONEST ABOUT THE ATOM AND NOT ABOUT THE THEME. The
// dark pane is `.markdown--dark`, a SCOPE — but a theme's dark tokens live on the ROOT
// (`[data-sv-theme=x].sv-dark`), so anything the markdown scope does not redeclare (`--sv-block`,
// `--sv-block-border`, the kind colours) is the LIGHT theme's value sitting under dark-mode text
// in that half. Real in this photograph, not real in his window, where the root carries the mode.
// `SV_LOOK_MODE=dark` puts the mode on the root so the dark half is the truth instead — written as
// `localStorage["sv.appDark"]`, not as a class, for the same reason as the theme: `appTheme.js`
// owns both and rewrites the root from storage the moment the bundle loads.
const PAGE = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="./md.css">
<script>localStorage.setItem("sv.appTheme", ${JSON.stringify(process.env.SV_LOOK_THEME || "nebula")});</script>
<script>${process.env.SV_LOOK_MODE === "dark" ? 'localStorage.setItem("sv.appDark", "true");' : 'localStorage.removeItem("sv.appDark");'}</script>
<style>:root{--sv-border:#dfe3ec;--sv-bg:#fff;--sv-text-muted:#8b93a7;--sv-dead:#b4675a}body{margin:0}</style>
</head><body><div id="root"></div><script type="module" src="./bundle.js"></script></body></html>`;

const server = http.createServer((req, res) => {
  const url = req.url === "/" ? "/__index.html" : req.url.split("?")[0];
  if (url === "/__index.html") {
    res.writeHead(200, { "Content-Type": "text/html" });
    return res.end(PAGE);
  }
  const f = path.join(OUT, url);
  if (!f.startsWith(OUT) || !fs.existsSync(f)) {
    res.writeHead(404);
    return res.end("nf");
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" });
  return fs.createReadStream(f).pipe(res);
});
const port = await freePort();
await new Promise((r) => server.listen(port, "127.0.0.1", r));
const dbg = await freePort();
const chrome = spawn(CHROME, [
  "--headless=new",
  "--disable-gpu",
  "--window-size=1100,1000",
  `--remote-debugging-port=${dbg}`,
  `--user-data-dir=/tmp/sv-lookmd-${dbg}`,
  `http://127.0.0.1:${port}/__index.html`,
]);
try {
  const get = (p) =>
    new Promise((res, rej) =>
      http
        .get({ host: "127.0.0.1", port: dbg, path: p }, (r) => {
          let b = "";
          r.on("data", (c) => (b += c));
          r.on("end", () => res(JSON.parse(b)));
        })
        .on("error", rej),
    );
  let targets = [];
  for (let i = 0; i < 20 && !targets.find((t) => t.type === "page"); i += 1) {
    await sleep(500);
    try {
      targets = await get("/json");
    } catch {}
  }
  const target = targets.find((t) => t.type === "page");
  if (!target) throw new Error("no page target — Chrome did not come up");
  let id = 0;
  const ws = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false });
  await new Promise((r) => ws.on("open", r));
  const cmd = (method, params = {}) =>
    new Promise((resolve) => {
      const mid = ++id;
      const h = (raw) => {
        const m = JSON.parse(raw);
        if (m.id === mid) {
          ws.off("message", h);
          resolve(m.result);
        }
      };
      ws.on("message", h);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  await sleep(3500);
  const r = await cmd("Runtime.evaluate", {
    returnByValue: true,
    expression: `(() => {
      const chips = [...document.querySelectorAll(".md-chip")].map((c) => ({
        kind: (c.querySelector(".md-chip__kind") || {}).textContent || "",
        cls: c.className, text: c.textContent.trim(),
      }));
      // RAW SOURCE ON THE PAGE is the failure this instrument exists to catch — a tag or a directive
      // that reached the reader as text rather than as a block. CODE IS EXEMPT, and the exemption is
      // not a convenience: a document ABOUT this grammar is full of examples, and an instrument that
      // cannot tell an example from a failure reports every handbook page as broken. Walk the text
      // nodes and skip anything under a <code> or <pre>.
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let prose = "";
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!n.parentElement || n.parentElement.closest("code, pre")) continue;
        prose += n.nodeValue + "\\n";
      }
      // THE PATTERN WAS BLIND TO THE COMMONEST FAILURE. It demanded a SPACE after the tag name, so
      // it saw a tag carrying attributes and never a bare one, and a closing tag never matched at
      // all. Measured 2026-12-20: a document whose third callout sat on the page as literal source,
      // in both themes, in this tool's own screenshot, was reported as "nothing reached the page as
      // raw source". A checker that passes while the thing it checks is visibly wrong is worse than
      // no checker, because it gets cited.
      //
      // Attributes optional, closing tags counted, and a directive carrying only a LABEL counted
      // too — one that failed to render is raw source exactly as a bagged one is.
      // (Backslashes are doubled: this whole block is a template literal evaluated in the page.)
      const raw = prose.match(/<\\/?[a-z][\\w-]*(?:\\s[^>]*?)?\\/?>|:{1,4}[a-z][\\w-]*[[{][^\\]}]*[\\]}]/g) || [];
      return { chips, raw, blocks: document.querySelectorAll("[data-md-start]").length };
    })()`,
  });
  const v = (r.result && r.result.value) || {};
  (v.chips || []).forEach((c) => console.log(`  ${(c.kind || "—").padEnd(12)} ${c.cls.includes("--block") ? "generic" : "own    "}  ${c.text}`));
  console.log(`look-markdown: ${(v.chips || []).length} chip(s), ${v.blocks} placed block(s)`);
  fs.mkdirSync(path.dirname(SHOT), { recursive: true });
  const shot = await cmd("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  fs.writeFileSync(SHOT, Buffer.from(shot.data, "base64"));
  console.log("look-markdown: shot →", SHOT);
  if ((v.raw || []).length) {
    console.error("look-markdown: FAIL — raw directive source reached the page:", v.raw.join(" · "));
    process.exit(1);
  }
  console.log("look-markdown: nothing reached the page as raw source");
} finally {
  try {
    chrome.kill();
  } catch {}
  try {
    server.close();
  } catch {}
}
