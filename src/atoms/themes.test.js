const fs = require("fs");
const path = require("path");
const { THEMES, DEFAULT_THEME, isTheme, themeById } = require("./themes");

const SRC = path.join(__dirname, "..");
const themes = fs.readFileSync(path.join(SRC, "sass", "themes.scss"), "utf8");
const theme = fs.readFileSync(path.join(SRC, "sass", "theme.scss"), "utf8");

// Declarations inside one selector's block. Crude on purpose — a real parser would hide the thing
// this file exists to catch, which is a token present in one place and absent in the other.
const tokensIn = (src, selector) => {
  const at = src.indexOf(selector);
  if (at < 0) return null;
  const open = src.indexOf("{", at);
  const close = src.indexOf("}", open);
  const body = src.slice(open + 1, close);
  const out = {};
  for (const raw of body.split("\n")) {
    // STRIP THE TRAILING COMMENT FIRST. theme.scss annotates several values inline
    // (`--sv-pane-header: #2e3347; // HIS color, second pass`), and a regex anchored on `;$`
    // silently skips exactly those — which made the real dark half look as though it had never
    // heard of a token it defines, and reported MY copy as the invention. The parser was wrong and
    // the copy was wrong, in the same run.
    const line = raw.replace(/\/\/.*$/, "");
    const m = line.match(/^\s*(--sv-[a-z-]+)\s*:\s*(.+?);\s*$/);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
};

describe("the registry and the stylesheet agree", () => {
  // `id` is the ONLY coupling between the JS list and the SCSS blocks, so it is the only thing that
  // can silently break. A typo gives a card that renders the default palette while claiming to be
  // something else — which looks like a theme that "doesn't work" rather than a name that is wrong.
  it("every theme the picker offers has tokens behind it (or IS the default)", () => {
    for (const t of THEMES) {
      if (t.id === DEFAULT_THEME) continue; // the default is theme.scss's bare :root, by design
      expect(themes).toContain(`[data-sv-theme="${t.id}"]`);
    }
  });

  it("and BOTH halves of every pair are reachable — the global class AND the scoped attribute", () => {
    // A THEME IS A PAIR, so a block for the light half alone is half a theme — and the failure is
    // silent in the worst possible place: the app would flip to dark and keep the theme's LIGHT
    // tokens, because `.sv-dark` would match nothing for that name and fall through to theme.scss.
    //
    // Both selectors are required and they are not redundant. `.sv-dark` is the global class, which
    // only ever lands on <html>; `[data-sv-mode="dark"]` is the scoped twin, which is the ONLY way a
    // preview card can show the dark half while the window is still light. Ship one without the
    // other and either the app or the card is wrong, never both.
    for (const t of THEMES) {
      if (t.id === DEFAULT_THEME) continue;
      expect(themes).toContain(`[data-sv-theme="${t.id}"].sv-dark`);
      expect(themes).toContain(`[data-sv-theme="${t.id}"][data-sv-mode="dark"]`);
    }
  });

  it("a theme never reaches past its own tokens — no DESCENDANT selectors", () => {
    // THE ONE RULE THAT KEEPS A PREVIEW HONEST, and it is a rule about SELECTORS. A card renders a
    // theme by scoping `data-sv-theme` to itself, which works only while a theme is a pure token
    // override. The moment one reaches a component — `[data-sv-theme="x"] .agent-chat__foo` — the
    // card would have to re-implement that rule to show it, and the card stops being the theme and
    // becomes a drawing of one.
    //
    // A descendant is exactly a SPACE in the selector, which is why this reads the selector and not
    // the body. (A first pass checked every line inside each block began with `--sv-`; it failed on
    // the wrapped continuation lines of the multi-line `--sv-canvas: radial-gradient(...)` values,
    // which is the test being naive rather than the stylesheet being wrong.)
    const selectors = themes.split("\n").filter((l) => /^\[data-sv-(theme|mode)/.test(l.trim()));
    expect(selectors.length).toBeGreaterThan(0); // the regex still finds them at all
    for (const raw of selectors) {
      // CUT AT THE FIRST BRACE, not at a trailing one: the light halves are written as one-liners
      // (`[data-sv-theme="nebula"] { @include nebula-light; }`), so stripping only a trailing `{`
      // leaves the whole body attached to the "selector" and every one of them reads as a descendant.
      const sel = raw.split("{")[0].replace(/,\s*$/, "").trim();
      expect(sel).not.toMatch(/\s/);
    }
  });

  it("every theme has a label and a blurb — a card shows what it looks like, the blurb says what it is for", () => {
    for (const t of THEMES) {
      expect(t.label.length).toBeGreaterThan(0);
      expect(t.blurb.length).toBeGreaterThan(20);
    }
  });

  it("an unknown name is refused rather than written through to <html>", () => {
    expect(isTheme("nebula")).toBe(true);
    expect(isTheme("a-theme-that-was-deleted")).toBe(false);
    // themeById falls back rather than returning undefined — a stale localStorage value must not
    // crash the picker, it must render the default.
    expect(themeById("a-theme-that-was-deleted").id).toBe(DEFAULT_THEME);
  });
});

describe("the default theme's scoped dark copy matches the real one", () => {
  // THIS IS THE ONE GENUINE COPY IN themes.scss, and it is here because the global `.sv-dark` class
  // only ever lands on <html> — a preview card needs the default's dark tokens reachable from a
  // scoped element, so they are restated once under `[data-sv-mode="dark"]`.
  //
  // A copy nobody checks is a copy that drifts. Add a token to `:root.sv-dark` and forget the scoped
  // block and nothing breaks visibly: the app is right and only the CARD is wrong, which is the
  // hardest kind of wrong to notice — the surface whose entire job is to show you the truth about a
  // theme would be the one surface lying about it.
  const real = tokensIn(theme, ":root.sv-dark");
  const scoped = tokensIn(themes, '[data-sv-theme="default"][data-sv-mode="dark"]');

  it("both blocks were found at all", () => {
    expect(real).toBeTruthy();
    expect(scoped).toBeTruthy();
  });

  it("every token the scoped copy carries has the SAME value as the real dark half", () => {
    const drifted = Object.entries(scoped)
      .filter(([k]) => k !== "--sv-canvas") // --sv-canvas is themes.scss's own; theme.scss predates it
      .filter(([k, v]) => real[k] !== undefined && real[k] !== v)
      .map(([k, v]) => `${k}: scoped ${v} vs real ${real[k]}`);
    expect(drifted).toEqual([]);
  });

  it("and it does not claim a token the real dark half has never heard of", () => {
    const invented = Object.keys(scoped).filter((k) => k !== "--sv-canvas" && real[k] === undefined);
    expect(invented).toEqual([]);
  });
});

describe("--sv-canvas is additive, never a migration", () => {
  // It defaults to the flat --sv-bg so every surface that has not opted in behaves exactly as
  // before. Lose this line and a theme-less window paints its canvas with nothing.
  it("falls back to --sv-bg at :root", () => {
    // Asserts the DECLARATION, not the shape of the block around it. The first version pinned
    // `:root { --sv-canvas: var(--sv-bg); }` with its closing brace, which failed the moment a second
    // token joined it — a test measuring formatting instead of the fact.
    const root = themes.slice(themes.indexOf(":root {"), themes.indexOf("}", themes.indexOf(":root {")));
    expect(root).toMatch(/--sv-canvas:\s*var\(--sv-bg\);/);
  });

  it("--sv-sky has NO global default, so each site keeps its own meaning of 'no sky'", () => {
    // THE CORRECTION TO MY FIRST ATTEMPT, pinned so it cannot be undone by someone tidying.
    // I gave the token a `:root` default of `--sv-surface` and it was wrong within the hour:
    // `.hww`'s dark half wants `--sv-bg` and `.code-pane`'s wants `--sv-surface`, so any single
    // baked-in default silently restyles one of them in every theme that has no sky.
    //
    // Unset at :root, each consuming site writes `var(--sv-sky, <what it had before>)` and a
    // sky-less theme resolves to exactly its old declaration. Add a default here and the bug comes
    // back as a quiet restyle of the default theme, which is the kind nobody files.
    const root = themes.slice(themes.indexOf(":root {"), themes.indexOf("}", themes.indexOf(":root {")));
    expect(root).not.toMatch(/--sv-sky\s*:/);
    // And nothing gets a compositing layer it did not ask for.
    expect(root).toMatch(/--sv-surface-blur:\s*none;/);
  });

  it("a theme that goes translucent supplies BOTH the alpha and the blur", () => {
    // Translucency without the blur reads as a hole cut through the chrome; the browser's side panel
    // pairs `rgba(18, 26, 38, 0.6)` with `backdrop-filter: blur(2px)` and that pairing is what makes
    // a block lay IN the sky. So a theme whose surface carries alpha owes a blur too — otherwise the
    // half that was easy to write ships without the half that makes it work.
    const blocks = themes.split(/@mixin /).slice(1);
    for (const b of blocks) {
      const name = b.slice(0, b.indexOf(" "));
      const surface = (b.match(/--sv-surface:\s*([^;]+);/) || [])[1] || "";
      if (!/rgba?\(/.test(surface)) continue; // opaque surface — nothing owed
      expect(`${name}:${b}`).toMatch(/--sv-surface-blur:\s*blur\(/);
      expect(`${name}:${b}`).toMatch(/--sv-sky:/);
    }
  });

  it("and the fallback is declared BEFORE any theme can override it", () => {
    // Equal specificity means source order decides. The fallback sitting after a theme block would
    // overwrite that theme's canvas on <html> — which is exactly the bug this file caught once.
    //
    // IT ASKS FOR THE EARLIEST THEME BLOCK OF ANY NAME, never a named one. This used to pin on
    // `nebula` because nebula happened to be first; with four themes in the file that is a
    // coincidence, and the day somebody adds a theme above it the test would keep passing while
    // measuring the wrong distance.
    const fallback = themes.search(/:root\s*\{\s*--sv-canvas:/);
    const firstTheme = themes.search(/^\[data-sv-theme="/m);
    expect(fallback).toBeGreaterThan(-1);
    expect(firstTheme).toBeGreaterThan(-1);
    expect(fallback).toBeLessThan(firstTheme);
  });
});
