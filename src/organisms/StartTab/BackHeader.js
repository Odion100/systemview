import React from "react";
import "./backHeader.scss";

// THE HEADER THAT GOES BACK — one of them, for every page that has one.
//
// HIS WORDS, 2026-12-21, naming it as a theme rather than a tweak: *"the theme is these pages have
// headers with carrots that go back, right? So those pages that have headers with the carrots that
// take you back, you should be able to click on the entire header, not have to reach for the
// carrot."*
//
// A THEME IS ONE COMPONENT. Three pages had each grown their own caret — `start-c__back`,
// `start-b__back`, and the timeline had none at all — and three copies of a control is three places
// for it to drift, which is exactly what happened: two of them were baseline-aligned (so the glyph
// sat off the line of the name) and the third did not exist.
//
// THE WHOLE HEADER IS THE PRESS, not the glyph. A 22px caret is a ~14px target; the header is the
// full width of the column. So the caret stops being the control and becomes the SIGN of one — it is
// `aria-hidden`, because the button already says what it does.
//
// WHICH IS WHY `children` EXISTS AND WHY IT IS RENDERED OUTSIDE THE BUTTON. A control that lives in
// the header and does something else — the project's root folder, which browses — cannot be nested
// inside a button (invalid, and it would inherit the press). It sits beside it as its own sibling.
//
// A HEADER WITH NO `onBack` IS STILL A HEADER. These pages are opened directly as well, with nothing
// behind them, and a caret that leads nowhere is a control that lies — so the title renders flat,
// unpressable, and the layout does not move.

export default function BackHeader({ onBack, title, meta, back = "Back to the new tab", children }) {
  const body = (
    <>
      {onBack ? (
        <span className="start-back__caret" aria-hidden="true">
          ‹
        </span>
      ) : null}
      <span className="start-back__title">{title}</span>
      {meta ? <span className="start-back__meta">{meta}</span> : null}
    </>
  );

  return (
    <header className="start-back">
      {onBack ? (
        <button type="button" className="start-back__zone" onClick={onBack} title={back} aria-label={back}>
          {body}
        </button>
      ) : (
        <div className="start-back__zone is-flat">{body}</div>
      )}
      {children}
    </header>
  );
}
