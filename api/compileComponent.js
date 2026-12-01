const esbuild = require("esbuild");
const path = require("path");

// Where "sv-lib" resolves when a component is compiled SELF-CONTAINED: the boundary alone
// (defineElement / defineReactComponent), not the whole catalogue — an agent writing a new
// component needs the primitives to register a tag, not the existing components.
const SV_LIB = path.resolve(__dirname, "../src/components/boundary.js");
const REPO = path.resolve(__dirname, "..");

// Compile a component an agent wrote against the library, IN-PROCESS, into an ES module the window
// can load and mount — the compile half of RFC-080's agent facilitation (c-compile-on-the-fly).
// esbuild in lib shape, in milliseconds, with no app rebuild: "an agent writes a component against
// the library, esbuild bundles it, and it mounts as a custom element."
//
// react / react-dom / the library ("sv-lib") stay EXTERNAL on purpose. The window that will mount
// the result already ships React and the component library, so the compiled module IMPORTS them
// (resolved by an import map in the window) rather than bundling a second React — which is what
// keeps an on-the-fly component small and keeps one React in the page. The agent's source is
// expected to register its own tag (defineElement / defineReactComponent from "sv-lib"); this
// function does not mount — placement is the window's half, through the same mount primitive.
//
// Returns { ok:true, js, warnings } or { ok:false, error } — a legible reason, never a thrown stack,
// because the caller is an agent that wrote the source and needs to know WHY it did not compile.
// `bundled: true` compiles a SELF-CONTAINED module — React and the boundary ("sv-lib") are bundled
// IN, so the window loads it with a plain import(blobURL) and it registers its tag carrying its own
// runtime (the proven c-runs-no-framework shape, aimed at an on-the-fly component). The default
// (external) keeps them imports for a window that already ships them — one React in the page.
async function compileComponent({ source, loader = "jsx", bundled = false } = {}) {
  if (!source || typeof source !== "string")
    return { ok: false, error: "compileComponent: source must be a non-empty string" };
  try {
    // The SAME scss-collect plugin the components build uses — so a bundled compile can resolve the
    // SCSS the boundary now pulls in (the theme tokens) and any .scss an agent's own source imports.
    // ESM plugin loaded into this CJS module on the spot. In external mode sv-lib is not bundled, so
    // the boundary's scss never enters the graph; the plugin simply never fires, which is harmless.
    const { scssCollectPlugin } = await import("../tools/esbuild-scss-collect.mjs");
    const result = await esbuild.build({
      stdin: { contents: source, loader, resolveDir: REPO },
      bundle: true,
      format: "esm",
      write: false,
      plugins: [scssCollectPlugin()],
      ...(bundled
        ? { alias: { "sv-lib": SV_LIB }, define: { "process.env.NODE_ENV": '"production"' }, platform: "browser", minify: true }
        : { external: ["react", "react-dom", "sv-lib"] }),
      jsx: "transform",
      jsxFactory: "React.createElement",
      jsxFragment: "React.Fragment",
      logLevel: "silent",
    });
    return {
      ok: true,
      js: result.outputFiles[0].text,
      warnings: (result.warnings || []).map((w) => w.text),
    };
  } catch (e) {
    // esbuild throws an object carrying an `errors` array for a syntax/resolve failure; surface the
    // first one with its line, so the agent sees the real reason rather than a Node stack trace.
    const first = e && e.errors && e.errors[0];
    const where = first && first.location ? ` (line ${first.location.line})` : "";
    return { ok: false, error: (first ? first.text : String((e && e.message) || e)) + where };
  }
}

module.exports = { compileComponent };
