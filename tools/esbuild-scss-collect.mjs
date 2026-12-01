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
