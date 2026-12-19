// ─── WHICH FILES HAVE THIS TEXT ────────────────────────────────────────────────────────────────
//
// `git grep` answers one row per matching LINE. That is the right shape for jumping to a hit and
// the wrong one for "which files contain this": a term with forty hits in one file fills the whole
// result list with that file, and the question the tree's search box asks is about FILES.
//
// PURE, so it can be proven without a running hub or a repo — the rule that matters here is the
// counting and the ordering, and both are arithmetic.

// HOW MANY MATCHING LINES RIDE BACK WITH EACH FILE. Enough to see what you found without the
// result list becoming the file: five is about one screen-third per row at the tree's type size.
const PREVIEW = 5;

// A MATCHING LINE CAN BE A MINIFIED BUNDLE — one "line" of 400kb. The preview is a glance, so it
// is cut to something that fits a row, and the cut happens HERE rather than in the window because
// the window would have to receive the 400kb first to throw it away.
const MAX_TEXT = 400;
const trim = (t) => {
  const s = String(t == null ? "" : t).replace(/\s+$/, "");
  return s.length > MAX_TEXT ? s.slice(0, MAX_TEXT) + "…" : s;
};

/**
 * Fold `{path, line, text}` rows into one row per file.
 *
 * `matches` is how many lines in that file matched. The first hit's line and text ride along so a
 * row can show WHERE without a second call — the first is chosen rather than the "best" because
 * there is no ranking inside a file that would not be invented.
 *
 * ORDERED BY COUNT, THEN BY PATH. Most-matching first is the useful order for "where does this
 * live", and the path tiebreak makes the list stable: the same search twice must not reshuffle
 * rows that tie, or the row you were reaching for moves under the cursor.
 */
function groupByFile(rows, cap = 300, preview = PREVIEW) {
  const byPath = new Map();
  for (const r of rows || []) {
    if (!r || !r.path) continue;
    const seen = byPath.get(r.path);
    if (seen) {
      seen.matches += 1;
      // THE PREVIEW IS A HEAD, NOT A SAMPLE. The first few in file order are the ones a reader can
      // place; picking "representative" lines out of the middle would be inventing a ranking inside
      // a file that nothing here knows how to justify. `matches` still counts every one of them,
      // so a row saying "40" with five lines under it is not lying about either number.
      if (seen.lines.length < preview) seen.lines.push({ line: r.line || 0, text: trim(r.text) });
    } else {
      byPath.set(r.path, {
        path: r.path,
        matches: 1,
        line: r.line || 0,
        text: trim(r.text),
        lines: [{ line: r.line || 0, text: trim(r.text) }],
      });
    }
  }
  const files = [...byPath.values()].sort((a, b) => b.matches - a.matches || a.path.localeCompare(b.path));
  return { files: files.slice(0, cap), truncated: files.length > cap, total: files.length };
}

module.exports = { groupByFile };
