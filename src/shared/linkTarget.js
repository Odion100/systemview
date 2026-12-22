// WHERE A LINK GOES, decided in ONE place.
//
// The chat already had this rule and the document renderer had nothing at all: a markdown link in a
// report rendered as a bare `<a href>`, so clicking an external one NAVIGATED THE WHOLE WINDOW away
// from SystemView. In a shell where a tab layout, open panes and a running conversation are the
// workspace, that is the same catastrophe as a reload — the thing this codebase refuses hardest —
// except it also lands on somebody else's page. His question, 2026-12-22: *"all links are supposed
// to pop up in another window by default, right?"* They are, and in a document they did not.
//
// Shared rather than copied because two copies of "is this ours" drift, and the half that drifts is
// always the one nobody is looking at.

/** Ours? A bare path is, by definition. A malformed href reads as external rather than throwing
 *  inside a render — the safe side, since the cost of being wrong is a new tab instead of a lost
 *  workspace. */
export const sameOrigin = (href) => {
  if (!/^https?:\/\//i.test(String(href || ""))) return true;
  try {
    return new URL(href, window.location.origin).origin === window.location.origin;
  } catch {
    return false;
  }
};

/** What the router should be handed: our own links carry only path + query + hash, never the origin
 *  (history.push with a full URL pushes a literal, unmatched route and lands on a blank page). */
export const routerPath = (href) => {
  try {
    const u = new URL(href, window.location.origin);
    return `${u.pathname}${u.search}${u.hash}`;
  } catch {
    return href;
  }
};

/** The anchor props a link should carry. External opens away and cannot reach back through
 *  `window.opener`; ours are left alone for whoever is rendering them to handle. */
export const linkProps = (href) =>
  sameOrigin(href) ? {} : { target: "_blank", rel: "noopener noreferrer" };
