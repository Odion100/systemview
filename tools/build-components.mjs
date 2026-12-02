// Build the self-contained component bundle (RFC-080). Was an inline esbuild CLI string in
// package.json; it is a script now because it needs the scss-collect plugin (a custom plugin cannot
// be passed on the CLI), which compiles each component's SCSS into the shadow instead of discarding
// it. Output: components.build/ (ESM, code-split, carries its own React runtime).
//
// Run: yarn build:components  →  node tools/build-components.mjs

import * as esbuild from "esbuild";
import { rmSync, writeFileSync, unlinkSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { scssCollectPlugin } from "./esbuild-scss-collect.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const OUTDIR = resolve(ROOT, "components.build");

rmSync(OUTDIR, { recursive: true, force: true });

await esbuild.build({
  entryPoints: [resolve(ROOT, "src/components/lib.entry.js")],
  bundle: true,
  format: "esm",
  splitting: true,
  outdir: OUTDIR,
  platform: "browser",
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
  loader: {
    ".js": "jsx",
    ".png": "dataurl",
    ".svg": "text",
    ".jpg": "dataurl",
    ".gif": "dataurl",
  },
  plugins: [scssCollectPlugin()],
});

console.log("build:components → components.build/ (styles compiled into the shadow via scss-collect)");

// catalogue.json — the STATIC manifest the shell's right-click "Summon a component" menu reads
// (RFC-083 §1). The catalogue (src/components/catalogue.js) is a RUNTIME registry, populated as
// definitions execute inside a page that loaded the bundle — so the Electron main process, which
// builds the context menu in CommonJS with no DOM and no page to ask, cannot read it. This
// serializes it beside the bundle at build time, generated from the SAME registry the gallery reads
// (not a hand-maintained list, so it can never drift from what actually registers). An agent's
// on-the-fly components are outside it by design — the menu places only catalogued ones.
//
// Extraction runs in Node, where boundary.defineElement no-ops (no DOM) and so never reaches
// registerComponent. A generous shim of the browser globals lets define() proceed far enough to
// publish each manifest; nothing renders — the manifest is pure data read off the definition.
const SHIM = `
globalThis.HTMLElement = globalThis.HTMLElement || class {};
globalThis.customElements = globalThis.customElements || { get() { return undefined; }, define() {}, whenDefined() { return Promise.resolve(); } };
const _noop = () => {};
const _el = () => ({ style: {}, setAttribute: _noop, appendChild: _noop, addEventListener: _noop, attachShadow: () => ({ appendChild: _noop }) });
globalThis.window = globalThis.window || { addEventListener: _noop, removeEventListener: _noop, matchMedia: () => ({ matches: false, addEventListener: _noop, addListener: _noop }), requestAnimationFrame: (cb) => setTimeout(cb, 0), cancelAnimationFrame: clearTimeout };
globalThis.document = globalThis.document || { createElement: _el, createTextNode: _el, head: { appendChild: _noop }, body: { appendChild: _noop }, addEventListener: _noop };
globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || ((cb) => setTimeout(cb, 0));
globalThis.cancelAnimationFrame = globalThis.cancelAnimationFrame || clearTimeout;
`;
const extract = await esbuild.build({
  stdin: {
    contents: `import { catalogue } from "./src/components/catalogue.js"; import "./src/components/lib.entry.js"; globalThis.__CATALOGUE__ = catalogue();`,
    resolveDir: ROOT,
    loader: "js",
  },
  bundle: true,
  format: "esm",
  // browser resolution (like the real bundle), so the TTS stack resolves to its wasm/web build
  // rather than onnxruntime-node's native .node binaries; it is still plain JS run under the shim.
  platform: "browser",
  write: false,
  define: { "process.env.NODE_ENV": '"production"' },
  loader: { ".js": "jsx", ".png": "dataurl", ".svg": "text", ".jpg": "dataurl", ".gif": "dataurl" },
  plugins: [scssCollectPlugin()],
  banner: { js: SHIM },
});
const tmp = resolve(OUTDIR, `_catalogue-extract.${Date.now()}.mjs`);
writeFileSync(tmp, extract.outputFiles[0].text);
try {
  await import(pathToFileURL(tmp).href);
  const list = (globalThis.__CATALOGUE__ || []).map(({ tag, manifest }) => ({ tag, manifest }));
  writeFileSync(resolve(OUTDIR, "catalogue.json"), JSON.stringify(list, null, 2));
  console.log(`build:components → catalogue.json (${list.length} components: ${list.map((c) => c.tag).join(", ")})`);
} finally {
  try { unlinkSync(tmp); } catch {}
}
// The extracted bundle leaves live handles (the library's module-top timers/listeners), so Node
// would not exit on its own and `yarn build:components` would hang. Everything is written by here,
// so exit explicitly. A throw above still propagates as a non-zero exit before this line.
process.exit(0);
