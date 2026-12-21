import { SCOPES, keepsScopes, isTest, isGenerated } from "../CodebaseNav/fileTypes";

// THE SIDE PANEL'S SCOPES, OVER THE FILE PANE'S ANSWER.
//
// His ask, 2026-12-21: the project button in a file should search *"just like the code panel, side
// panel."* The first pass read that as the three query MODES — match case, regex, whole word — and
// those are the half that reaches the server. The panel also offers three narrowings over what came
// back, and leaving them out made "the same search" true of the question and not of the answer.
//
// AND THE RULES ARE IMPORTED, NEVER RE-DERIVED. `isTest`, `isGenerated` and the composition in
// `keepsScopes` are the panel's own; a narrower copy of a rule that already exists is how a scope
// silently shrinks, and the shrink reads as "there was nothing there" rather than as an error.
//
// WHAT DIFFERS IS THE SHAPE, AND IT DIFFERS IN THE FILE PANE'S FAVOUR. The panel narrows FILES
// carrying `hit.matches`; this narrows GROUPS that already hold their own lines, so "2+ hits" is
// answered by the real count rather than by a number the search estimated.

/** The panel's `when` gate needs to know what is in the answer before any pick is applied —
 *  counting the NARROWED list would delete every scope but the one just pressed. */
export const scopeContext = (groups = []) => ({
  anyTest: groups.some((g) => isTest(g.path)),
  anyGenerated: groups.some((g) => isGenerated(g.path)),
  searching: groups.length > 0,
});

/** Only the scopes that could change this answer. A control that cannot affect anything is a
 *  control that lies about what it does. */
export const shownScopes = (groups = []) => {
  const ctx = scopeContext(groups);
  return SCOPES.filter((s) => s.when(ctx));
};

/**
 * `narrowGroups(groups, picks)` → `{ groups, hidden, hiddenRows, narrowedToNothing }`
 *
 * `hidden` IS NOT BOOKKEEPING AND MUST REACH THE SURFACE. A trim nobody mentions reads as "that is
 * all of them", which is the one sentence a search may not say when it is not true — and
 * `narrowedToNothing` is the distinction the empty state turns on: "this project does not contain
 * it" and "you filtered every row away" need different words and different cures.
 */
export const narrowGroups = (groups = [], picks) => {
  const kept = groups.filter((g) =>
    keepsScopes({ path: g.path, hit: { matches: (g.rows || []).length } }, picks),
  );
  const hidden = groups.length - kept.length;
  const keptSet = new Set(kept);
  return {
    groups: kept,
    hidden,
    hiddenRows: groups.reduce((n, g) => (keptSet.has(g) ? n : n + (g.rows || []).length), 0),
    narrowedToNothing: groups.length > 0 && kept.length === 0,
  };
};

export default narrowGroups;
