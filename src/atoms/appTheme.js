import { useEffect, useState } from "react";
import { setEditorDark } from "./CodeView/editorTheme";
import { DEFAULT_THEME, isTheme } from "./themes";
import { isPart, partsAttr, partAppliesIn } from "./themeParts";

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

// THE PARTS A THEME IS WEARING — here and not in the picker, for the reason stated above: this
// module is the one place `<html>` is written, and a component that owned this would be a second.
//
// ONE SET PER HALF, because a theme is a pair and so is this. His instruction, 2026-12-17:
// *"remember to separate dark and light mode — configure together if they configure separately."*
// The same embellishment is frequently right in one half and wrong in the other, which is the
// whole reason this exists: the header sky read well at night and he was definite that it did not
// in daylight. One switch across both halves would have forced that trade.
//
// Unknown ids are dropped on the way in, the same way an unknown theme falls back, so a part that
// has since been deleted cannot leave a token on the element that matches no rule.
const EMPTY = () => ({ light: new Set(), dark: new Set() });
let parts = EMPTY();
try {
  const saved = JSON.parse(localStorage.getItem("sv.themeParts") || "null");
  if (saved && typeof saved === "object") {
    for (const half of ["light", "dark"]) {
      if (Array.isArray(saved[half])) parts[half] = new Set(saved[half].filter(isPart));
    }
  }
} catch {}

const subs = new Set();
const apply = () => {
  document.documentElement.classList.toggle("sv-dark", dark);
  if (theme && theme !== DEFAULT_THEME) document.documentElement.setAttribute("data-sv-theme", theme);
  else document.documentElement.removeAttribute("data-sv-theme");
  // ONLY THE HALF THAT IS LIVE reaches the element, and only the parts that half may actually
  // wear. That is where a part's `modes` is ENFORCED — one place, rather than repeated in the
  // stylesheet where the two copies would drift. A part switched on for a half it cannot apply to
  // is not quietly honoured; it never reaches the attribute.
  //
  // ABSENCE IS OFF, the same way absence is the default theme — no `data-sv-parts=""` sitting on
  // the element claiming something is configured when nothing is.
  const half = dark ? "dark" : "light";
  const attr = partsAttr([...parts[half]].filter((id) => partAppliesIn(id, dark)));
  if (attr) document.documentElement.setAttribute("data-sv-parts", attr);
  else document.documentElement.removeAttribute("data-sv-parts");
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

/** Which parts a half is wearing. `half` is "light" or "dark" — never the live mode by default,
 *  because the picker shows both halves at once and must be able to ask about the one you are not
 *  currently in. */
export const getThemeParts = (half) => [...(parts[half] || [])].sort();
export const hasThemePart = (id, half) => !!(parts[half] && parts[half].has(id));
export const setThemePart = (id, half, on) => {
  if (!isPart(id) || !parts[half]) return;
  if (on) parts[half].add(id);
  else parts[half].delete(id);
  try {
    localStorage.setItem(
      "sv.themeParts",
      JSON.stringify({ light: [...parts.light].sort(), dark: [...parts.dark].sort() }),
    );
  } catch {}
  apply();
  subs.forEach((f) => f());
};

/** The parts, on the same subscriber set as the theme and the mode — three facts, one signal. */
export function useThemeParts() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    subs.add(f);
    return () => subs.delete(f);
  }, []);
  return [hasThemePart, setThemePart];
}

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
