import React from "react";
import { THEMES } from "../../atoms/themes";
import { useAppTheme } from "../../atoms/appTheme";
import "./styles.scss";

const CLASSNAME = "theme-picker";

// THEME PICKER — a card per theme, and the card IS the theme.
//
// His design, 2026-12-14: *"you would have a little card where you select the theme. A card shows
// you what the theme would look like."*
//
// THE CARD RENDERS THE THEME'S OWN TOKENS, SCOPED TO ITSELF — `data-sv-theme` on the preview element
// rather than a hand-picked swatch. That is the whole reason `themes.scss` writes its selectors
// unprefixed (`[data-sv-theme="x"]`, never `:root[...]`): the bare attribute matches any element, so
// a card can wear a theme the window is not wearing. A swatch of hand-copied hexes would look
// identical today and lie the first time somebody tuned a token; this cannot drift, because there is
// nothing to drift FROM.
//
// AND IT SHOWS BOTH HALVES, side by side, because a theme IS a pair. The thing being chosen is what
// the light/dark switch will flip between — so a card showing only the current half would hide
// exactly the fact that distinguishes one theme from another. The right half carries
// `data-sv-mode="dark"`, the scoped twin of the global `.sv-dark` class.
//
// The miniature is deliberately the three things every surface in the window is made of: the canvas
// behind, a panel on it, and text in the panel. Not a screenshot, not an illustration — the same
// three tokens, so what the card shows is what the app will do.
function Preview({ id, mode }) {
  return (
    <div
      className={`${CLASSNAME}__half`}
      data-sv-theme={id}
      {...(mode === "dark" ? { "data-sv-mode": "dark" } : {})}
      aria-hidden="true"
    >
      <div className={`${CLASSNAME}__pane`}>
        <span className={`${CLASSNAME}__line ${CLASSNAME}__line--strong`} />
        <span className={`${CLASSNAME}__line`} />
        <span className={`${CLASSNAME}__line ${CLASSNAME}__line--short`} />
      </div>
    </div>
  );
}

export default function ThemePicker() {
  const [current, setTheme] = useAppTheme();

  return (
    <div className={CLASSNAME}>
      <div className={`${CLASSNAME}__intro`}>
        A theme is a pair — the light/dark switch picks which half. Each card is rendered in its own
        theme, so what you see is what the window will wear.
      </div>
      <div className={`${CLASSNAME}__cards`}>
        {THEMES.map((t) => {
          const on = t.id === current;
          return (
            <button
              key={t.id}
              type="button"
              className={`${CLASSNAME}__card${on ? ` ${CLASSNAME}__card--on` : ""}`}
              onClick={() => setTheme(t.id)}
              aria-pressed={on}
              title={t.blurb}
            >
              <span className={`${CLASSNAME}__preview`}>
                <Preview id={t.id} mode="light" />
                <Preview id={t.id} mode="dark" />
              </span>
              <span className={`${CLASSNAME}__meta`}>
                <span className={`${CLASSNAME}__label`}>
                  {t.label}
                  {on ? <span className={`${CLASSNAME}__on`}>in use</span> : null}
                </span>
                <span className={`${CLASSNAME}__blurb`}>{t.blurb}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
