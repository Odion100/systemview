// Build the self-contained component bundle (RFC-080). Was an inline esbuild CLI string in
// package.json; it is a script now because it needs the scss-collect plugin (a custom plugin cannot
// be passed on the CLI), which compiles each component's SCSS into the shadow instead of discarding
// it. Output: components.build/ (ESM, code-split, carries its own React runtime).
//
// Run: yarn build:components  →  node tools/build-components.mjs

import * as esbuild from "esbuild";
import { rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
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
