// HOW TALL THE SHELL IS — one variable, written from two places.
//
// The codebase column has a seam under the file tree and a grip under the terminal, and both are
// the same gesture from opposite sides: move the line between code and shell. They have to agree,
// and neither owns the other, so the height lives here — in storage, with a signal — the same way
// navDock lets the nav and the bot agree about docking.
//
// In a column whose total height is FIXED there is exactly one free number. That number is this
// one: the tree takes whatever is left over, so setting the shell sets both.

const KEY = (pc) => `sv.cbNav.termH.${pc}`;
export const SIGNAL = "sv:cbTermH";

// The shell's own minimum, from .sv-term.
export const TERM_FLOOR = 90;
// The tree keeps this much whatever the shell wants — neither pane can erase the other.
export const TREE_FLOOR = 90;

export const readTermHeight = (pc) => {
  try {
    const v = Number(localStorage.getItem(KEY(pc)));
    return Number.isFinite(v) && v > 60 ? v : null;
  } catch {
    return null;
  }
};

export const writeTermHeight = (pc, h) => {
  try {
    if (h) localStorage.setItem(KEY(pc), String(Math.round(h)));
    else localStorage.removeItem(KEY(pc));
  } catch {}
  window.dispatchEvent(new CustomEvent(SIGNAL, { detail: { projectCode: pc, height: h || null } }));
};

// WHETHER THIS COLUMN IS A SPLIT AT ALL. A fixed-height flex column has a total to divide, so the
// seam moves the boundary. The side navigator's column is a plain block that grows with its
// content and scrolls with the rest of the nav — there is no total there, and the seam keeps its
// older meaning (a cap on the tree) because that is the only thing a cap can mean in a block.
export const isSplitColumn = (scroller) => {
  if (!scroller || typeof getComputedStyle !== "function") return false;
  return getComputedStyle(scroller).display === "flex";
};

/**
 * The shell's height after a drag, bounded by what the column can give.
 *
 * @param current   the shell's height right now
 * @param delta     pointer movement; DOWN is positive
 * @param sign      +1 when dragging the shell's own bottom edge (down = taller),
 *                  -1 when dragging the seam above it (down = shorter, the tree takes it)
 * @param room      how much the tree can still give before it hits its floor
 */
export const splitTermHeight = ({ current, delta, sign = 1, room = Infinity }) => {
  const want = Math.round(current + sign * delta);
  const ceiling = Math.max(TERM_FLOOR, Math.round(current + (Number.isFinite(room) ? room : Infinity)));
  return Math.max(TERM_FLOOR, Math.min(want, ceiling));
};
