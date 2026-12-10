import { useEffect, useRef } from "react";

// RESPONSIVE YIELD — his ask, 2026-12-10: *"Screen is too skinny… the documents go away or go
// below the chat… so that it could stop fighting for space with the fucking chat. If I want to
// have a skinny view, split screen."* A half-width window held three columns PLUS the floating
// chat; skinny has to mean one thing at a time.
//
// So: below `narrowAt`, every wall panel handed in yields to its rail — the document takes the
// row — and what was open is REMEMBERED, not forgotten: widening the window gives it back. Two
// deliberate edges:
//   - A hand that pulls a panel open while narrow WINS. The yield fires once per crossing (the
//     memo is the latch), so it never re-collapses what the user just opened.
//   - On widening, only what WAS open is reopened. A panel the user opened while narrow is left
//     exactly as they put it — restore never closes anything.
//
// The engine (useWallPanel) persists open-state to localStorage on every set, so a reload while
// narrow comes back collapsed. That is the responsive answer, not a leak: a skinny window should
// wake up skinny-shaped, and the rail is one pull from open.
export default function useNarrowYield({ narrowAt, panels }) {
  const memo = useRef(null); // what was open at the crossing — null means "not in narrow mode"
  const live = useRef(panels);
  live.current = panels; // read the current open/setOpen on every event, not the mount's

  useEffect(() => {
    const apply = () => {
      const narrow = window.innerWidth < narrowAt;
      if (narrow && memo.current == null) {
        memo.current = live.current.map((p) => p.open);
        live.current.forEach((p) => p.open && p.setOpen(false));
      } else if (!narrow && memo.current != null) {
        const was = memo.current;
        memo.current = null;
        live.current.forEach((p, i) => was[i] && p.setOpen(true));
      }
    };
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, [narrowAt]);
}
