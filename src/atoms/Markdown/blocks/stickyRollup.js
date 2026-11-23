import { useEffect, useRef, useState } from "react";

// THE ROLL-UPS ALWAYS STICK — THE PIN SAYS WHAT SHOWS (his design, 2026-11-15: *"it's sticky
// regardless and the pin determines if it's invisible or visible"*). Decisions, claims and
// progress ride the top of the pane whenever you scroll past them; the pin toggles whether the
// CARD floats there or only the pin itself does — so you can find what you wanted, hide the card,
// and reach back up for the pin when you want it again, without scrolling home. No hover-reveal:
// a hidden card that jumps out when the cursor drifts near the edge is not hidden — it returns on
// the press alone.
//
// THE LIST STAYS, ALWAYS, at the block's home position: the pressable ids are the navigation, and
// hiding only governs the FLOAT. CSS does the sticking (the `.md-block` wrapper holds the edge — a
// sticky element can only stick within its parent, and the wrapper's parent is the document).
//
// NOTHING HERE MAY CHANGE HEIGHT. A version that folded the list away changed the block's height
// right at the sticky line and the page reflowed against its own scroll — shaking he had to fight.
// So `stuck` only ever changes paint, and the hide is `visibility` — the invisible card keeps its
// slot in the flow, scroll and press alike reflow nothing. The observer roots at the REAL scroll
// container (the panel's scroller sits well below the window top, so a viewport-rooted observer
// never sees the stick happen — measured in the live window, 2026-11-15); stuck means clipped past
// the stick line from above.
const KEY = "sv-rollup-pin";
const STICK_TOP = 3; // the decisions offset — the scss wrapper rule carries the same number
const prefOn = () => {
  try { return localStorage.getItem(KEY) !== "0"; } catch { return true; }
};

export function useStickyRollup(signal) {
  const ref = useRef(null);
  const [pinned, setPinned] = useState(prefOn);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setStuck(false);
      return undefined;
    }
    // The root is the ancestor that CAN scroll — its overflow style, which never changes — not one
    // that happens to be scrollable right now. The old test added `scrollHeight > clientHeight`,
    // and a block mounting before the content below it laid out found the pane not-yet-scrollable,
    // rooted at the viewport, and never saw the stick happen until a refresh re-ran the walk
    // against settled layout (his report, 2026-11-15).
    let root = null;
    for (let n = el.parentElement; n; n = n.parentElement) {
      const o = getComputedStyle(n).overflowY;
      if (o === "auto" || o === "scroll") { root = n; break; }
    }
    // THE TRUTH, OFF GEOMETRY, RIGHT NOW. The observer below reports threshold CROSSINGS — and
    // when new content lands in the document, the bar can be CARRIED into or out of the stuck
    // zone by reflow without ever crossing while observed, so the class froze until the file was
    // closed and reopened (his report, 2026-11-23: "the background doesn't come in... until I
    // open and close the file"). A synchronous read at every (re)arm anchors the state to where
    // the bar actually is; the observer then keeps it current between arms.
    const truth = () => {
      const r = el.getBoundingClientRect();
      const top = root ? root.getBoundingClientRect().top : 0;
      setStuck(r.top <= top + STICK_TOP + 2 && r.bottom > top);
    };
    const ob = new IntersectionObserver(
      ([e]) => setStuck(e.intersectionRatio < 1 && e.intersectionRect.top > e.boundingClientRect.top),
      { root, rootMargin: `-${STICK_TOP + 2}px 0px 0px 0px`, threshold: [1] },
    );
    ob.observe(el);
    truth();
    // AND THE SCROLL ITSELF RE-READS IT — the observer has measurably missed crossings (a fast
    // jump lands with no report; reflow carries the bar across the line unreported), and a
    // missed crossing here is a background that never comes in. One rAF-throttled read per
    // scroll frame: three roll-ups per document, four numbers each — paint-cheap, and the state
    // can no longer be wrong for longer than a frame.
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; truth(); });
    };
    const scrollHost = root || window;
    scrollHost.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      ob.disconnect();
      scrollHost.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
    // `signal` re-arms on a document change — the caller passes its source, so new content
    // re-reads the geometry it just moved.
  }, [signal]);

  const toggle = () => {
    const next = !pinned;
    setPinned(next);
    try { localStorage.setItem(KEY, next ? "1" : "0"); } catch {}
  };
  return { ref, pinned, stuck, toggle };
}

// The one control — top-right of the roll-up, always there: grayed when the card is hidden,
// coloured when it shows. While hidden and floating, this button is the only thing still painted —
// the handle you reach for to bring the card back.
export function PinToggle({ pinned, toggle }) {
  return (
    <button
      type="button"
      className={`md-pin__btn${pinned ? " is-on" : ""}`}
      title={pinned ? "hide the card while it floats — the pin stays in reach" : "show the floating card again"}
      onClick={toggle}
      aria-label={pinned ? "hide while floating" : "show while floating"}
    >
      📌
    </button>
  );
}
