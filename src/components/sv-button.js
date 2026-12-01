import React from "react";
import { defineReactComponent } from "./boundary";

// <sv-button> — a themed button, the smallest real component. It exists mostly to carry the
// CONTRACT: a manifest declared once (label / variant / disabled) that the gallery, a ::component
// directive and the build-and-place verb all read, and a shadow styled entirely off the theme
// tokens — so it follows light/dark for free via the boundary's `theme` system prop, nothing wired.
const STYLES = `
  :host { display: inline-block; }
  .sv-btn {
    font: 500 13px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
    padding: 8px 15px; border-radius: 7px; cursor: pointer;
    border: 1px solid var(--sv-border, #d7dbe6);
    background: var(--sv-surface, #fff); color: var(--sv-text, #46506a);
    transition: background .12s ease, border-color .12s ease;
  }
  .sv-btn:hover { border-color: var(--sv-blue, #6886ba); }
  .sv-btn--primary { background: var(--sv-blue, #6886ba); border-color: var(--sv-blue, #6886ba); color: #fff; }
  .sv-btn--primary:hover { background: var(--sv-blue-hover, #5a76a8); border-color: var(--sv-blue-hover, #5a76a8); }
  .sv-btn--danger { background: var(--sv-danger, #c0504d); border-color: var(--sv-danger, #c0504d); color: #fff; }
  .sv-btn--ghost { background: transparent; }
  .sv-btn:disabled { opacity: .45; cursor: not-allowed; }
`;

const isTrue = (v) => v === "" || v === "true"; // attribute-as-boolean: present/"true" = on

function SvButton(props) {
  const variant = props.variant || "primary";
  return React.createElement(
    "button",
    { className: `sv-btn sv-btn--${variant}`, disabled: isTrue(props.disabled) },
    props.label || "Button"
  );
}

defineReactComponent("sv-button", SvButton, {
  styles: STYLES,
  props: {
    label: { type: "string", default: "Button", label: "Label" },
    variant: { type: "enum", options: ["primary", "ghost", "danger"], default: "primary", label: "Variant" },
    disabled: { type: "boolean", default: false, label: "Disabled" },
  },
});

export default SvButton;
