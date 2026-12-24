import React, { useEffect, useState } from "react";
import { getVariant, setVariant, onVariant, VARIANTS } from "./conceptVariants";

// RFC-085 — the container: `<ontology scope="project:systemlynx" label="SystemLynx" at="…">`.
//
// Two honesty rules drawn here rather than styled in:
// - `derived=` present means PROJECTED — regenerated from the named source file, hand-written by
//   nobody — and it renders VISIBLY distinct, naming its source, so a reader never mistakes a
//   projection for an authored standard (c-derived-wears-its-source).
// - the scope is worn on the container: system · project:<code> · agent:<slot> · document — the
//   ladder's level is a fact of the block, not a styling choice.
//
// The variant picker rides the container header while the three-variation convergence is live
// (rfc-execution §2.5) and is deleted with the switch when he picks.
const Ontology = ({ attrs = {}, label = "", children }) => {
  const scope = String(attrs.scope || "").trim();
  const heading = String(label || attrs.label || "ontology").trim();
  const derived = String(attrs.derived || "").trim();
  const [variant, setV] = useState(getVariant);
  useEffect(() => onVariant(setV), []);

  return (
    <section className={`md-ontology${derived ? " md-ontology--derived" : ""}`}>
      <header className="md-ontology__head">
        <span className="md-ontology__label">{heading}</span>
        {scope ? <code className="md-ontology__scope">{scope}</code> : null}
        {derived ? (
          <span className="md-ontology__derived" title="projected — regenerated from its source, hand-written by nobody">
            projected from <code>{derived}</code>
          </span>
        ) : null}
        <span className="md-ontology__variants" title="three-variation convergence — temporary switch">
          {VARIANTS.map((v) => (
            <button
              key={v}
              type="button"
              className={`md-ontology__variant${variant === v ? " is-active" : ""}`}
              onClick={() => setVariant(v)}
            >
              {v}
            </button>
          ))}
        </span>
      </header>
      <div className="md-ontology__body">{children}</div>
    </section>
  );
};

export default Ontology;
