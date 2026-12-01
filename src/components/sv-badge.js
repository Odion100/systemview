import React from "react";
import { defineReactComponent } from "./boundary";

// <sv-badge> — a kind chip (the RFC/ARC/GAP/REPORT pills the trail and the dashboards use). It is
// the clearest demonstration of the theme contract: the four kind colours are theme tokens, so the
// chip shifts correctly between light and dark with no component code — set `theme` and watch.
const STYLES = `
  :host { display: inline-block; }
  .sv-badge {
    display: inline-flex; align-items: center;
    font: 600 11px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
    letter-spacing: .02em; padding: 4px 10px; border-radius: 999px; color: #fff;
    background: var(--sv-text-muted, #8b93a7);
  }
  .sv-badge--rfc { background: var(--sv-kind-rfc, #5a77e5); }
  .sv-badge--arc { background: var(--sv-kind-arc, #9a4fe0); }
  .sv-badge--gap { background: var(--sv-kind-gap, #c07a16); }
  .sv-badge--report { background: var(--sv-kind-report, #0d8065); }
`;

function SvBadge(props) {
  const kind = props.kind || "neutral";
  return React.createElement("span", { className: `sv-badge sv-badge--${kind}` }, props.label || kind.toUpperCase());
}

defineReactComponent("sv-badge", SvBadge, {
  styles: STYLES,
  props: {
    label: { type: "string", default: "", label: "Label" },
    kind: { type: "enum", options: ["neutral", "rfc", "arc", "gap", "report"], default: "rfc", label: "Kind" },
  },
});

export default SvBadge;
