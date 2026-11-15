import { useEffect, useRef, useState } from "react";

// DECISIONS AND CLAIMS STICK — those two, deliberately: the arc progress is large, and stuck it
// would own the page, so it stays out until he asks. THE LIST STAYS, ALWAYS: the pressable ids are
// the navigation — the whole reason the block sticks is so you can jump the page from it. CSS does
// the sticking (the `.md-block` wrapper holds the edge — a sticky element can only stick within
// its parent, and the wrapper's parent is the document).
//
// `stuck` MAY ONLY EVER CHANGE A COLOUR. A version that folded the list away changed the block's
// height right at the sticky line, and the page reflowed against its own scroll — shaking he had
// to fight. A colour swap does not reflow. The observer roots at the REAL scroll container (the
// panel's scroller sits well below the window top, so a viewport-rooted observer never sees the
// stick happen — measured in the live window, 2026-11-15); stuck means clipped past the stick line
// from above.
const KEY = "sv-rollup-pin";
const STICK_TOP = 3; // the decisions offset — the scss wrapper rule carries the same number
const prefOn = () => {
  try { return localStorage.getItem(KEY) !== "0"; } catch { return true; }
};

export function useStickyRollup() {
  const ref = useRef(null);
  const [pinned, setPinned] = useState(prefOn);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || !pinned || typeof IntersectionObserver === "undefined") {
      setStuck(false);
      return undefined;
    }
    // The root is the ancestor that CAN scroll — its overflow style, which never changes — not one
    // that happens to be scrollable right now. The old test added `scrollHeight > clientHeight`,
    // and a block mounting before the content below it laid out found the pane not-yet-scrollable,
    // rooted at the viewport, and never saw the stick happen until a refresh re-ran the walk
    // against settled layout (his report, 2026-11-15: "they don't gain their background when I
    // scroll... if I refresh the page it will start").
    let root = null;
    for (let n = el.parentElement; n; n = n.parentElement) {
      const o = getComputedStyle(n).overflowY;
      if (o === "auto" || o === "scroll") { root = n; break; }
    }
    const ob = new IntersectionObserver(
      ([e]) => setStuck(e.intersectionRatio < 1 && e.intersectionRect.top > e.boundingClientRect.top),
      { root, rootMargin: `-${STICK_TOP + 2}px 0px 0px 0px`, threshold: [1] },
    );
    ob.observe(el);
    return () => ob.disconnect();
  }, [pinned]);

  const toggle = () => {
    const next = !pinned;
    setPinned(next);
    setStuck(false);
    try { localStorage.setItem(KEY, next ? "1" : "0"); } catch {}
  };
  return { ref, pinned, stuck, toggle };
}

// The one control — top-right of the roll-up, always there: grayed when off, coloured when on.
// A control that hides until hovered reads as gone the moment it is pressed off (his catch).
export function PinToggle({ pinned, toggle }) {
  return (
    <button
      type="button"
      className={`md-pin__btn${pinned ? " is-on" : ""}`}
      title={pinned ? "stops sticking to the top while you scroll" : "stick to the top while you scroll"}
      onClick={toggle}
      aria-label={pinned ? "unpin" : "pin"}
    >
      📌
    </button>
  );
}
