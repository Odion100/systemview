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
    expect(themes).toMatch(/:root\s*\{\s*--sv-canvas:\s*var\(--sv-bg\);\s*\}/);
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
