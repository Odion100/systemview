// THE PARTS REGISTRY — the optional pieces of a theme, each one a thing you can turn on.
//
// His ask, 2026-12-17, after seeing the header wear its own sky: *"I like it but I don't like it.
// Definitely don't like it for light mode. It looks good, but it might be overkill. If it was
// configurable — and other themes, other parts of a theme — then that would be cool."*
//
// So a part is not a token and not a theme. It is an EMBELLISHMENT a theme may offer and the window
// may decline: always optional, always off until somebody says otherwise, and never the only way to
// get a working theme. A theme with no parts is a complete theme.
//
// THE SAME SPLIT THE THEMES USE, for the same reason: this list is JS so the picker can enumerate
// what exists without parsing a stylesheet, and the rule it switches is SCSS so the cascade can
// reach it. `id` is the only coupling — it is the token in `data-sv-parts`, so a typo here produces
// a switch that changes nothing rather than silently inventing a rule. `themeParts.test.js` walks
// every id against the stylesheet that claims to honour it.
//
// `modes` IS A REFUSAL, NOT A PREFERENCE. A part that names `["dark"]` cannot take effect in light:
// `appTheme`'s apply filters it out on the way to the element, so the id never reaches
// `data-sv-parts` in that half and there is no rule to match. The refusal is enforced in exactly
// one place rather than repeated in the stylesheet, where the two copies would drift. He was
// definite about the header sky in daylight, and a setting that merely ASKS people not to do
// something is a setting that eventually does it.
//
// AND A PART IS CONFIGURED PER HALF — his instruction, 2026-12-17: *"remember to separate dark and
// light mode, configure together if they configure separately."* The light and dark switches sit
// together in the picker and hold separate answers, because the same embellishment is often right
// at night and wrong at noon. `modes` is what a part can NEVER wear; the two switches are what it
// is wearing.

export const PARTS = [
  {
    id: "header-sky",
    label: "Header sky",
    themes: ["nebula"],
    modes: ["dark"],
    blurb:
      "The header paints its own nebula instead of letting the page's show through it. A 62px band " +
      "across a window-sized cloud is one flat slice of it; painted here, the sky is sized to the " +
      "header — the same reason the floating chat carries its own.",
  },
];

export const isPart = (id) => PARTS.some((p) => p.id === id);

/** The parts a given theme offers — the picker asks per card, so a theme with none shows none. */
export const partsFor = (theme) => PARTS.filter((p) => p.themes.includes(theme));

/** Whether a part can take effect in this mode at all. The stylesheet enforces it; this reports it. */
export const partAppliesIn = (id, dark) => {
  const p = PARTS.find((x) => x.id === id);
  if (!p) return false;
  return p.modes.includes(dark ? "dark" : "light");
};

/** The `data-sv-parts` value for a set of ids — sorted, so the attribute never churns on reorder. */
export const partsAttr = (ids) =>
  [...ids].filter(isPart).sort().join(" ");
