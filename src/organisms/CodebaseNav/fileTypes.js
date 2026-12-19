// THE FILE-TYPE CHIPS — derived from the list that is showing, never from a list anybody curates.
//
// HIS LANDING, 2026-12-19: *"As soon as you start searching, there's a filter of different file
// types that are matching the search. So the filter should be based on the list that's showing."*
//
// WHY DERIVED BEATS CURATED, measured in this repo the same day. The TREE holds 17 extensions and
// seven of them are png/svg/ttf/ico — not text, never searchable, so "every file type" would be a
// row of chips that cannot match anything. A SEARCH's results never spread past FOUR: `good` →
// js 32 · md 15 · scss 8 · json 1, `callout` → js 23 · md 9 · scss 3 · mjs 2, `worklist` → js 37 ·
// md 25 · scss 5 · json 1. Four types are 92% of the repo, so the answer carries its own short
// list. That is also why the strip never needed to scroll: there is nothing to overflow.
//
// And it is right in a repo nobody anticipated — a Python tree shows `.py` without anyone adding it.

/** The extension, lowercased, with no dot — "" for a file that has none (Makefile, LICENSE). */
export const extOf = (path) => {
  const base = String(path || "").split("/").pop();
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
};

/**
 * The types present in a list of paths, commonest first — `[{ ext, n }]`.
 *
 * CAPPED, AND THE CAP IS REPORTED rather than silently applied: `rest` is how many types did not
 * get a chip, so the row can say so. A truncation nobody mentions reads as "that is all there is".
 */
export const typeTally = (paths, cap = 6) => {
  const counts = new Map();
  for (const p of paths || []) {
    const ext = extOf(p);
    if (!ext) continue;
    counts.set(ext, (counts.get(ext) || 0) + 1);
  }
  const all = [...counts.entries()]
    .map(([ext, n]) => ({ ext, n }))
    // Count first, then the name — so the row is stable between two searches that tie, rather than
    // reordering itself under his cursor because a Map happened to iterate differently.
    .sort((a, b) => b.n - a.n || a.ext.localeCompare(b.ext));
  return { shown: all.slice(0, cap), rest: Math.max(0, all.length - cap) };
};

/** Does this path survive the picked types? No pick is not a filter — it is every type. */
export const keepsType = (path, picks) =>
  !picks || !picks.length || picks.includes(extOf(path));
