// THE THEME REGISTRY — the named pairs the picker offers.
//
// A theme is a PAIR: a light token set and a dark one. The picker chooses which pair is live; the
// light/dark switch that already exists then chooses which half. His design, 2026-12-14: *"we have
// a switch for light dark mode — we're talking about a different area where you pick a theme, so
// when it does switch it would be switching on a different theme, a different light and dark."*
//
// THIS LIST IS JS AND THE TOKENS ARE SCSS, and that split is deliberate rather than lazy: the
// picker needs to enumerate what exists without parsing a stylesheet, and the tokens need to live
// where the cascade can reach them. What keeps the two honest is that `id` is the ONLY coupling —
// it is the `data-sv-theme` value, so a typo here produces a card that renders the default palette
// instead of silently inventing one. `themes.test.js` walks every id against `themes.scss`.
//
// `blurb` is not decoration. A card shows what a theme LOOKS like; the blurb says what it is FOR,
// which a swatch cannot — and the two together are the whole picker.

export const DEFAULT_THEME = "default";

export const THEMES = [
  {
    id: "default",
    label: "SystemView",
    blurb: "The window's own palette — whitesmoke and slate, flat surfaces, nothing behind the panes.",
  },
  {
    id: "nebula",
    label: "Nebula",
    blurb:
      "The browser's new tab and side-panel chat, brought inside. Space at night, a cool dawn sky by day — " +
      "a gradient behind the chat and the docs rather than a flat canvas.",
  },
];

export const themeById = (id) => THEMES.find((t) => t.id === id) || THEMES[0];

/** Is this a theme we actually ship? Anything else must fall back rather than be written to <html>. */
export const isTheme = (id) => THEMES.some((t) => t.id === id);
