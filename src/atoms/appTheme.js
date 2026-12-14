import { useEffect, useState } from "react";
import { setEditorDark } from "./CodeView/editorTheme";
import { DEFAULT_THEME, isTheme } from "./themes";

// ONE global APP theme (light/dark) — the PageHeader pill drives it, any component can subscribe.
// The `sv-dark` class flip on <html> lives HERE (not in the header component), so the CSS tokens and
// JS consumers (react-json-view themes etc.) can never drift apart.
let dark = localStorage.getItem("sv.appDark") === "true";
// THE HARNESS SETS THE ROOM'S LIGHT (his ask): hosted, the browser's own light/dark is the source
// of truth — adopt it before first paint (current() is sync for exactly this) and follow every
// flip. The header pill still works between flips; the next harness change wins again.
const host = typeof window !== "undefined" && window.systemview && window.systemview.theme;
if (host) {
  try { dark = !!host.current().dark; } catch {}
}
// ── THE THEME (which PAIR) LIVES BESIDE THE MODE (which HALF), for the reason stated above ──────
// The `sv-dark` flip lives in this module so the CSS tokens and the JS consumers can never drift.
// The theme is the same kind of fact one layer up, so it lives here too rather than in the picker
// component — a picker that owned the state would be a second place `<html>` gets written.
//
// SELECTING THE DEFAULT REMOVES THE ATTRIBUTE rather than setting `data-sv-theme="default"`. The
// default palette IS the bare `:root` in theme.scss; writing a competing `[data-sv-theme=default]`
// token block would be a second copy of the same values, and the two would drift the first time
// anybody tuned one. So absence is the default, said in one place.
//
// AN UNKNOWN NAME FALLS BACK rather than being written through. A stale localStorage value from a
// theme that has since been deleted would otherwise put an attribute on `<html>` that matches no
// block — which renders as the default anyway, but reports a theme the window is not wearing.
let theme = DEFAULT_THEME;
try {
  const saved = localStorage.getItem("sv.appTheme");
  if (saved && isTheme(saved)) theme = saved;
} catch {}

const subs = new Set();
const apply = () => {
  document.documentElement.classList.toggle("sv-dark", dark);
  if (theme && theme !== DEFAULT_THEME) document.documentElement.setAttribute("data-sv-theme", theme);
  else document.documentElement.removeAttribute("data-sv-theme");
};
apply();
if (host) {
  try { host.onChange((t) => setAppDark(!!t.dark)); } catch {}
}

export const getAppDark = () => dark;
export const setAppDark = (v) => {
  dark = !!v;
  localStorage.setItem("sv.appDark", String(dark));
  apply();
  // The ONE app toggle carries the documents with it — flipping the app also flips all three editor
  // theme groups (code / docs / diff). Each group can then diverge until the next app-level flip.
  setEditorDark(dark);
  subs.forEach((f) => f());
};

export const getAppTheme = () => theme;
export const setAppTheme = (id) => {
  const next = isTheme(id) ? id : DEFAULT_THEME;
  if (next === theme) return;
  theme = next;
  try { localStorage.setItem("sv.appTheme", theme); } catch {}
  apply();
  // The theme moves tokens only — no editor group changes, because a theme is a palette and the
  // editor's light/dark is the MODE. Flipping the theme must not silently re-light a document.
  subs.forEach((f) => f());
};

/** Subscribe to the theme the way useAppDark subscribes to the mode — one subscriber set, both facts. */
export function useAppTheme() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    subs.add(f);
    return () => subs.delete(f);
  }, []);
  return [theme, setAppTheme];
}

export function useAppDark() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    subs.add(f);
    return () => subs.delete(f);
  }, []);
  return [dark, () => setAppDark(!dark)];
}

// react-json-view theme for the app theme — light keeps the stock look; dark is a base16 set tuned to
// the oneDark token palette, TRANSPARENT bg so the tree sits on whatever card it renders in.
// (rjv mapping: 07 keys/braces · 09 strings · 0A null · 0B floats · 0C indices · 0E booleans · 0F ints)
const RJV_DARK = {
  base00: "transparent",
  base01: "#343944",
  base02: "#3a3f4b",
  base03: "#b8bfd3",
  base04: "#6f7789",
  base05: "#b8bfd3",
  base06: "#c5cbdc",
  base07: "#b8bfd3",
  base08: "#e06c75",
  base09: "#98c379",
  base0A: "#d19a66",
  base0B: "#98c379",
  base0C: "#61afef",
  base0D: "#8891e0",
  base0E: "#c678dd",
  base0F: "#d19a66",
};
export const jsonTheme = (d) => (d ? RJV_DARK : "rjv-default");
