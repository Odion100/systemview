// `src=` IS THE SAME ATTRIBUTE AS `path=`, and the handbook has only ever taught `src=`.
//
// Measured 2026-12-20 by the attribute diff across 780 documents in 14 repos: `file src=` is
// written 22 times and read by nothing — every instance in `agents/AGENTS.md`, the file that
// teaches the form. Both readers take `label || attrs.path`, so the taught shape rendered a chip
// with an empty name. The same class as the three blocks that shipped empty the week before: a
// component that knew only ONE of the ways its content arrives.
//
// It lives in its own module because the registry cannot be imported from a test — it pulls
// FileEmbed → Markdown.js → react-markdown, whose ESM CRA's jest leaves untransformed, and the
// suite dies before an assertion runs. A pure function is the half that can be checked.
export const fileProps = (props = {}) => {
  const attrs = props.attrs || {};
  return attrs.src && !attrs.path ? { ...props, attrs: { ...attrs, path: attrs.src } } : props;
};

// THE SPEC IS WHATEVER NAMES THE FILE, from either door. The image test read only the label, so a
// `.png` arriving by attribute reached the file embed instead of the image viewer — the same miss
// one layer down, and the reason the alias lands here rather than in each reader.
export const fileSpec = (props = {}) =>
  String(props.label || (props.attrs || {}).path || "").trim();
