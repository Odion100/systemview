// ─── WHICH FILES HAVE THIS TEXT ────────────────────────────────────────────────────────────────
//
// `git grep` answers one row per matching LINE. That is the right shape for jumping to a hit and
// the wrong one for "which files contain this": a term with forty hits in one file fills the whole
// result list with that file, and the question the tree's search box asks is about FILES.
//
// PURE, so it can be proven without a running hub or a repo — the rule that matters here is the
// counting and the ordering, and both are arithmetic.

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
function groupByFile(rows, cap = 300) {
  const byPath = new Map();
  for (const r of rows || []) {
    if (!r || !r.path) continue;
    const seen = byPath.get(r.path);
    if (seen) seen.matches += 1;
    else byPath.set(r.path, { path: r.path, matches: 1, line: r.line || 0, text: r.text || "" });
  }
  const files = [...byPath.values()].sort((a, b) => b.matches - a.matches || a.path.localeCompare(b.path));
  return { files: files.slice(0, cap), truncated: files.length > cap, total: files.length };
}

module.exports = { groupByFile };
