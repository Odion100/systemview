import React, { useState, useEffect } from "react";
import Toggle from "../atoms/Toggle/Toggle";
import { defineReactComponent } from "./boundary";

// <sv-toggle> — the real Toggle atom (src/atoms/Toggle), wrapped behind the boundary. It proves the
// reuse path the RFC rests on: an existing React atom becomes a self-standing custom element with a
// manifest and no rewrite. It drives itself (flips on click) so it is live in the gallery with no
// transport; `checked` seeds the initial state and re-seeds if the knob changes it.
const STYLES = `
  :host { display: inline-flex; }
  .sv-toggle { display: inline-flex; align-items: center; gap: 9px;
    font: 13px/1 -apple-system, system-ui, sans-serif; color: var(--sv-text, #46506a); }
`;

const isTrue = (v) => v === "" || v === "true";

function SvToggle(props) {
  const seed = isTrue(props.checked);
  const [on, setOn] = useState(seed);
  useEffect(() => { setOn(seed); }, [seed]);
  return React.createElement(
    "label",
    { className: "sv-toggle" },
    React.createElement(Toggle, { round: isTrue(props.round), isChecked: on, onChange: () => setOn((v) => !v) }),
    props.label ? React.createElement("span", { className: "sv-toggle__label" }, props.label) : null
  );
}

defineReactComponent("sv-toggle", SvToggle, {
  styles: STYLES,
  props: {
    label: { type: "string", default: "", label: "Label" },
    checked: { type: "boolean", default: false, label: "Checked" },
    round: { type: "boolean", default: true, label: "Round" },
  },
});

export default SvToggle;
