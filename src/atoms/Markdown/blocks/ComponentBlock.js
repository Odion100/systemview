import React, { useEffect, useRef, useState } from "react";
import { createPlacedElement } from "../../../components/place";

// `::component[sv-agent-chat]{project-code=systemview}` — the DECLARATIVE mount (RFC-080 slice 4).
// A markdown directive that places a catalogued library component inline in the document, through
// the SAME mount primitive the agent build-and-place verb uses (createPlacedElement). That shared
// path is the claim: a directive places exactly as the verb would (c-directive-is-a-mount).
//
// The component to place is the LABEL (`[sv-agent-chat]`), like `:ns[Math.add]` names its subject.
// The attribute bag is the component's props: string values ride as attributes, and `props=<json>`
// carries rich props (a transport, a history) the boundary applies as a property. An unknown or
// uncatalogued component is shown as a visible error chip, never a silent empty element.
export default function ComponentBlock({ label, attrs = {} }) {
  const hostRef = useRef(null);
  const [error, setError] = useState(null);

  const component = String(label || "").trim();
  // Stable across renders so the effect does not remount on every parse — the bag is re-created each
  // render, so key off its serialization, not its identity.
  const propsKey = JSON.stringify(attrs);

  useEffect(() => {
    const mount = hostRef.current;
    if (!mount) return undefined;
    let handle;
    try {
      const props = {};
      for (const [k, v] of Object.entries(attrs)) {
        if (k === "props") continue; // handled below as rich JSON
        props[k] = v;
      }
      if (attrs.props) {
        try {
          Object.assign(props, JSON.parse(attrs.props));
        } catch (_e) {
          throw new Error(`props= is not valid JSON`);
        }
      }
      const el = createPlacedElement({ component, props });
      mount.appendChild(el);
      handle = el;
      setError(null);
    } catch (e) {
      setError(String((e && e.message) || e));
    }
    return () => {
      if (handle && handle.parentNode) handle.parentNode.removeChild(handle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [component, propsKey]);

  if (error)
    return (
      <span className="md-block-unknown" role="note">
        component “{component}” did not place: {error}
      </span>
    );
  // The custom element fills this host; the boundary seals its own styles inside its shadow.
  return <div className="md-component" ref={hostRef} style={{ display: "block" }} />;
}
