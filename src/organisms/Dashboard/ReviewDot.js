import React from "react";
import { stateOf, nextState } from "./reviewMark";

// THE CIRCULAR BUTTON AT THE END OF A ROW — his shape, in his words: *"instead of words, use a
// circular button at the end of the row… with different symbols."*
//
// IT IS A SIBLING OF THE ROW, NOT A CHILD OF IT, and that is forced rather than chosen: `.dba-row`
// is itself a `<button>`, and a button inside a button is invalid markup — the browser hoists the
// inner one out and the row stops being one row. So the `<li>` holds both and lays them out
// together; "at the end of the row" is literally where it sits.
//
// ONE CLICK FORWARD, SHIFT-CLICK BACK — his *"maybe just a click, or click both."* Three states, so
// going back is a real saving rather than a flourish: from `needs you` to `reviewed` is one press
// instead of two.
const ReviewDot = ({ mark = "", onSet, title = "" }) => {
  const st = stateOf(mark);
  return (
    <button
      type="button"
      className={`dba-dot${st.id ? ` dba-dot--${st.id}` : ""}`}
      // THE STATE IS SPOKEN, not just drawn. A row of circles is unreadable to a screen reader and
      // to anybody who has not learned the three glyphs yet, and the title is where the cycle is
      // taught — including the shift, which nothing else on the page would reveal.
      aria-label={`${title ? `${title} — ` : ""}${st.word}`}
      title={`${st.word}${title ? ` · ${title}` : ""}\n${st.hint} · shift-click to go back`}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        onSet(nextState(mark, e.shiftKey));
      }}
    >
      {st.symbol}
    </button>
  );
};

export default ReviewDot;
