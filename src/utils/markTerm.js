import React from "react";

// THE MATCHED RUN, MARKED — one definition, because two search surfaces show the same hit.
//
// It lived inside `CodebaseNav` and the file pane's project search did not have it, so the same
// query gave a marked line in the side panel and a flat one in the file. His read, 2026-12-21:
// *"the code panel resolves well. This ain't resolving yet nicely."* That is what was missing —
// not the matching, which was already shared, but the one thing that makes a result readable at a
// glance: where in the line the thing you asked for actually is.
//
// SPLIT, NEVER innerHTML. The text is a line of somebody's source — it will contain `<`, `&` and
// quotes, and the one way to render it that cannot execute any of them is to hand React an array
// of strings and elements and let it escape every one.
//
// CASE-INSENSITIVE ALWAYS, and that is deliberate rather than an oversight: this marks what the
// SEARCH found, and the search may have been case-insensitive. Marking strictly would leave a
// returned line with nothing highlighted, which reads as a wrong result rather than as a
// case-folded one. A regex search is the honest gap — the literal query is not what matched, so
// nothing is marked and the line is shown plain, which is better than marking the wrong run.
export const markTerm = (text, term, className = "md-hitmark") => {
  const t = String(text == null ? "" : text);
  const q = String(term || "").trim();
  if (!q) return t;
  const out = [];
  const hay = t.toLowerCase();
  const needle = q.toLowerCase();
  let at = 0;
  for (;;) {
    const i = hay.indexOf(needle, at);
    if (i < 0) break;
    if (i > at) out.push(t.slice(at, i));
    out.push(
      <mark key={`${i}`} className={className}>
        {t.slice(i, i + q.length)}
      </mark>,
    );
    at = i + q.length;
  }
  if (!out.length) return t;
  if (at < t.length) out.push(t.slice(at));
  return out;
};

export default markTerm;
