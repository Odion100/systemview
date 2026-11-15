import { useEffect, useRef, useState } from "react";

// THE ROLL-UPS STICK — `::decisions`, `::claims`, `::progress` pin to the top of the scroll while
// the document runs on underneath, so the counts stay in view exactly when they are being read
// against the blocks below. One mechanism for all three, because three blocks inventing three
// sticky behaviours is how one of them ends up subtly wrong.
//
// TWO STATES, TWO QUESTIONS. `pinned` is the PREFERENCE — the toggle, kept in localStorage so it
// holds across documents (his ask: "maybe they could have a toggle on them"). `stuck` is the FACT —
// is the block actually holding the top edge right now — detected by the -1px trick: the sticky
// top is -1px, so the moment it pins, its own top edge leaves the viewport and the observer's
// ratio dips below 1. The fact drives the compaction (a stuck roll-up shows its bar and counts,
// not its whole list); the preference drives whether any of this happens.
const KEY = "sv-rollup-pin";
// Where the hold is, below the container's top edge — the scss wrapper rule carries the same number.
export const STICK_TOP = 8;
const prefOn = () => {
  try { return localStorage.getItem(KEY) !== "0"; } catch { return true; }
};

export function useStickyRollup(externalRef) {
  const ownRef = useRef(null);
  const ref = externalRef || ownRef;
  const [pinned, setPinned] = useState(prefOn);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || !pinned || typeof IntersectionObserver === "undefined") {
      setStuck(false);
      return undefined;
    }
    // THE ROOT IS THE REAL SCROLL CONTAINER, NOT THE VIEWPORT — the panel's scroller sits well
    // below the window top, so a viewport-rooted observer never sees the stick happen (measured:
    // is-stuck never fired in the code pane). And the stick line is STICK_TOP below the container
    // edge — "top padding when sticky" is the offset of the hold, not padding in the card — so the
    // root's top margin pulls in past it, and crossing that line is the fact.
    let root = null;
    for (let n = el.parentElement; n; n = n.parentElement) {
      const o = getComputedStyle(n).overflowY;
      if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight) { root = n; break; }
    }
    const ob = new IntersectionObserver(
      ([e]) => setStuck(e.intersectionRatio < 1 && e.intersectionRect.top > e.boundingClientRect.top),
      { root, rootMargin: `-${STICK_TOP + 2}px 0px 0px 0px`, threshold: [1] },
    );
    ob.observe(el);
    return () => ob.disconnect();
  }, [ref, pinned]);

  const toggle = () => {
    const next = !pinned;
    setPinned(next);
    setStuck(false);
    try { localStorage.setItem(KEY, next ? "1" : "0"); } catch {}
  };

  return { ref, pinned, stuck, toggle };
}

// The one control — top-right of the roll-up, quiet until hovered. Pressing it answers for every
// roll-up at once: one preference, not three drifting ones.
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
