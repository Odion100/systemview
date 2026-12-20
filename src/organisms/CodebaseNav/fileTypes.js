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


// THE FOLDER AXIS — and it DESCENDS, because a flat top-level split saturates on exactly the
// searches that need it most.
//
// MEASURED 2026-12-19. Searching `filter` returns 388 files. By TYPE that is `js 323` — 83% behind
// one chip, so the type axis offers nothing on the search most in need of narrowing. By top-level
// FOLDER it is `src 270 · api 30 · cli 18 · RFCs 11` — better, but `src` is still 70% on its own.
// One level deeper it is `src/organisms 141 · src/atoms 73 · src/utils 26 · src/molecules 8 ·
// src/pages 7 · src/components 7` and the saturation is gone.
//
// So the rule is not a depth, it is a CONDITION: while one folder holds most of the answer, replace
// it with its own children and ask again. A narrow search stays shallow (`callout` splits
// `src 27 · RFCs 3 · tools 2 · reports 2 · api 2`, nothing dominates, nothing descends), and a
// broad one goes as deep as it needs to. Bounded at four segments so a deep tree cannot walk the
// axis into one chip per file.

const DOMINANT = 0.6;
const MAX_DEPTH = 4;

/** The first `depth` segments of a path's FOLDER — "" for a file sitting at the root. */
export const folderOf = (path, depth = 1) => {
  const parts = String(path || "").split("/").filter(Boolean);
  if (parts.length < 2) return "";
  return parts.slice(0, Math.min(depth, parts.length - 1)).join("/");
};

/**
 * The folders present in a list of paths, commonest first — `{ shown, rest }`, the same contract
 * `typeTally` answers with, so the row renders them the same way.
 */
export const folderTally = (paths, cap = 6) => {
  const list = (paths || []).filter((p) => folderOf(p, 1));
  const total = list.length;
  const group = (depths) => {
    const counts = new Map();
    for (const p of list) {
      // each path is filed under the DEEPEST key any ancestor of it has been expanded to
      let key = folderOf(p, 1);
      for (let d = 2; d <= MAX_DEPTH; d += 1) {
        if (!depths.has(key)) break;
        const deeper = folderOf(p, d);
        if (!deeper || deeper === key) break;
        key = deeper;
      }
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  };
  const expanded = new Set();
  let counts = group(expanded);
  for (let i = 0; i < MAX_DEPTH && total; i += 1) {
    let big = "";
    let n = 0;
    for (const [k, v] of counts) if (v > n) [big, n] = [k, v];
    // STOP ON NO PROGRESS, not just on the condition. A folder whose children are all one more
    // level of the same single path would otherwise expand forever against an unchanged count.
    if (!big || n <= total * DOMINANT || expanded.has(big)) break;
    expanded.add(big);
    const next = group(expanded);
    if (next.size <= counts.size) break;
    counts = next;
  }
  const all = [...counts.entries()]
    .map(([dir, n]) => ({ dir, n }))
    .sort((a, b) => b.n - a.n || a.dir.localeCompare(b.dir));
  return { shown: all.slice(0, cap), rest: Math.max(0, all.length - cap) };
};

/** Does this path sit under any of the picked folders? No pick is every folder. */
export const keepsFolder = (path, picks) =>
  !picks ||
  !picks.length ||
  picks.some((d) => String(path || "") === d || String(path || "").startsWith(`${d}/`));
