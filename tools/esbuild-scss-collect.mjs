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
        return { contents: toRegisterModule(css), loader: "js", watchFiles: [args.path] };
      });

      // Plain CSS imports (a dependency shipping its own stylesheet) go in verbatim.
      build.onLoad({ filter: /\.css$/ }, (args) => {
        const css = readFileSync(args.path, "utf8");
        return { contents: toRegisterModule(css), loader: "js", watchFiles: [args.path] };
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
