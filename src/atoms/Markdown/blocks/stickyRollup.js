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
    const ob = new IntersectionObserver(
      ([e]) => setStuck(e.intersectionRatio < 1 && e.boundingClientRect.top < (e.rootBounds ? e.rootBounds.top + 1 : 1)),
      { threshold: [1] },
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
