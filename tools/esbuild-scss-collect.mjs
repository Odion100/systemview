// esbuild plugin: compile every SCSS/CSS import in the component graph and funnel the compiled CSS
// into the style registry instead of discarding it (RFC-080 styles-in-bundle).
//
// CRA injects `import "./styles.scss"` into a global stylesheet. That is wrong for the self-contained
// bundle: the shadow boundary seals global CSS out, so a component rendered from the bundle would be
// unstyled (autobot's embed screenshot: default buttons, serif, overlapping). This plugin turns each
// style import into a call to registerStyles(<compiled css>), which the boundary injects into every
// component's shadow root. See src/components/styleRegistry.js.
//
// The old `build:components` used `--loader:.scss=empty --loader:.css=empty` — this plugin REPLACES
// those loaders.

import * as sass from "sass";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const REGISTRY = resolve(HERE, "../src/components/styleRegistry.js");
const LOAD_PATHS = [resolve(HERE, "../src/sass"), resolve(HERE, "../src"), resolve(HERE, "../node_modules")];
const SILENCE = ["legacy-js-api", "import", "global-builtin", "mixed-decls", "color-functions"];

export function scssCollectPlugin() {
  return {
    name: "scss-collect",
    setup(build) {
      build.onLoad({ filter: /\.scss$/ }, (args) => {
        const { css } = sass.compile(args.path, {
          loadPaths: [dirname(args.path), ...LOAD_PATHS],
          style: "compressed",
          quietDeps: true,
          silenceDeprecations: SILENCE,
        });
        // The theme tokens are the one SCSS that is NOT injected into every shadow unconditionally:
        // they are a default-export STRING, remapped to the shadow host, that a component injects
        // ONLY when the host page provides no tokens (boundary fallbackStyles). Everything else
        // funnels into the always-injected pool.
        if (args.path.endsWith("src/sass/theme.scss")) {
          return { contents: toDefaultExport(shadowTheme(css)), loader: "js", watchFiles: [args.path] };
        }
        return { contents: toRegisterModule(shadowRules(css)), loader: "js", watchFiles: [args.path] };
      });

      // Plain CSS imports (a dependency shipping its own stylesheet) go in verbatim.
      build.onLoad({ filter: /\.css$/ }, (args) => {
        const css = readFileSync(args.path, "utf8");
        return { contents: toRegisterModule(shadowRules(css)), loader: "js", watchFiles: [args.path] };
      });
    },
  };
}

function toRegisterModule(css) {
  return `import { registerStyles } from ${JSON.stringify(REGISTRY)};\nregisterStyles(${JSON.stringify(css)});\n`;
}

function toDefaultExport(css) {
  return `export default ${JSON.stringify(css)};\n`;
}

// Remap the compiled theme for a shadow root: the tokens live on :root (and :root.sv-dark) in the
// document, but inside a shadow there is no :root — so define them on :host instead. The token blocks
// are flat (no nested braces), so a brace-balanced slice is safe.
//
// THREE BANDS, so the `theme` system prop (RFC-080 boundary contract) works as a CSS-only control:
//   1. :host                                   — light tokens, the base.
//   2. @media (prefers-color-scheme: dark)     — AUTO: follow the OS, UNLESS the host asked for light.
//        :host(:not([theme=light]))
//   3. :host([theme=dark])                      — explicit override, wins over the OS (source order
//        + :host([theme=light])                   after the media block); light forced back explicitly.
// So `<sv-x>` follows the OS, `<sv-x theme=dark>` is always dark, `<sv-x theme=light>` always light —
// which is what lets the gallery show the same component in both at once.
function shadowTheme(css) {
  const dark = css.match(/:root\.sv-dark\s*\{([^}]*)\}/);
  const light = css.match(/:root\s*\{([^}]*)\}/); // the first :root block — the light tokens
  const parts = [];
  if (light) parts.push(`:host{${light[1]}}`);
  if (dark) parts.push(`@media (prefers-color-scheme: dark){:host(:not([theme=light])){${dark[1]}}}`);
  if (dark) parts.push(`:host([theme=dark]){${dark[1]}}`);
  if (light) parts.push(`:host([theme=light]){${light[1]}}`);
  return parts.join("");
}

// Every stylesheet that is NOT the token file goes into the shadow verbatim — and the dark half of
// this app is authored against the DOCUMENT's switch, `:root.sv-dark .md-callout { … }`. Inside a
// shadow root `:root` matches nothing, so those rules are dead on arrival: the component renders its
// light half in both modes. Measured before this existed: 38 such rules in the component bundle,
// including every dark rule for callouts, claims and commit blocks.
//
// So remap them onto the same `theme` contract shadowTheme() gives the tokens, in the same two dark
// bands — explicit `[theme=dark]`, and OS-dark for a component nobody themed. Verified at the time of
// writing that no `:root.sv-dark` rule sits inside an @media block, which is what makes a top-level
// rewrite complete rather than approximate; darkBands() skips at-rules so one appearing later is
// ignored rather than silently mangled.
function shadowRules(css) {
  if (!css.includes(DOC_DARK)) return css;
  const explicit = css.split(DOC_DARK).join(":host([theme=dark])");
  const auto = darkBands(css);
  return auto ? `${explicit}@media (prefers-color-scheme: dark){${auto}}` : explicit;
}

const DOC_DARK = ":root.sv-dark";

// The top-level rules whose selector is document-dark, re-emitted for the un-themed component.
function darkBands(css) {
  const out = [];
  let i = 0;
  let selStart = 0;
  while (i < css.length) {
    if (css[i] !== "{") { i++; continue; }
    const sel = css.slice(selStart, i).trim();
    let depth = 1;
    let j = i + 1;
    while (j < css.length && depth > 0) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}") depth--;
      j++;
    }
    if (!sel.startsWith("@") && sel.includes(DOC_DARK)) {
      const kept = sel
        .split(",")
        .filter((one) => one.includes(DOC_DARK))
        .map((one) => one.split(DOC_DARK).join(":host(:not([theme=light]))"))
        .join(",");
      if (kept) out.push(`${kept}{${css.slice(i + 1, j - 1)}}`);
    }
    i = j;
    selStart = j;
  }
  return out.join("");
}
