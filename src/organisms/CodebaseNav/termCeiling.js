// HOW TALL THE TERMINAL MAY BE ASKED TO GROW.
//
// The codebase panel is a fixed-height flex column: services, the code section with its file tree,
// then the shell. The tree is the only child in it that can shrink — it scrolls, so its automatic
// minimum resolves to zero — which means a terminal height larger than the column takes every pixel
// out of the tree and then overflows anyway. Measured 2026-12-17 in the hovering chat: a 400px
// terminal in a 392px body left the file tree at height 0 and still ran 237px past the bottom.
//
// So the drag has a ceiling: what the column holds, less whatever must stay above the shell once
// the tree is down to its floor.

// The tree keeps this much whatever the terminal wants. Same floor the shell itself has, so neither
// pane can erase the other.
export const TREE_FLOOR = 90;
// The shell's own minimum, from .sv-term.
export const TERM_FLOOR = 90;

/**
 * @param scrollerH  the column's visible height (clientHeight)
 * @param above      pixels between the top of the column and the top of the shell, as it stands
 * @param treeH      the file tree's height right now
 * @param gripH      the drag handle's own height
 */
export const termCeiling = ({ scrollerH, above, treeH = 0, gripH = 0 }) => {
  if (!Number.isFinite(scrollerH) || !Number.isFinite(above)) return Infinity;
  // What the tree can still give up before it hits its floor.
  const slack = Math.max(0, (Number(treeH) || 0) - TREE_FLOOR);
  const minAbove = above - slack;
  return Math.max(TERM_FLOOR, Math.round(scrollerH - minAbove - (Number(gripH) || 0)));
};

export const clampTermHeight = (want, ceiling) =>
  Math.max(TERM_FLOOR, Math.min(Math.round(want), ceiling));
