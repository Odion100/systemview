import React, { useEffect, useState } from "react";
import { getVariant, onVariant } from "./conceptVariants";
import { pressProvenance, STALE_CAVEAT } from "./provenanceChips";

// RFC-085 — the unit: a concept draws as a STRUCTURED CARD — label, body prose with the Why
// prominent, `docs=`/`from=` as pressable provenance chips, relations as readable sentences.
// Never prose with tags in it.
//
// THIS FILE IS THE SWITCHER, not the card. The card is being built three ways by three subagents
// (rfc-execution §2.5 — his procedure: three variations, switchable in the live window, he
// converges by eye). Each variation registers itself here; until one lands, the baseline below is
// what draws. After he picks, the winner is inlined and the switch (conceptVariants.js) is deleted
// with the losers.
//
// `docs=` is WHAT DOCUMENTS IT — |-separated dialable corpus addresses, the span rule's input.
// `from=` is WHAT DECIDED IT — |-separated registered-document addresses (G-105: both are FIELDS,
// never edges; the handbook and the decision record are not nodes in the graph).
export const splitList = (v) =>
  String(v || "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);

// The baseline card — honest and plain; the variations compete on making the same facts legible.
const BaselineConcept = ({ attrs = {}, label = "", children }) => {
  const id = String(attrs.id || "").trim();
  const heading = String(label || attrs.label || id || "concept").trim();
  const docs = splitList(attrs.docs);
  const from = splitList(attrs.from);
  return (
    <div className="md-concept md-concept--baseline">
      <div className="md-concept__head">
        <span className="md-concept__label">{heading}</span>
        {id ? <code className="md-concept__id">{id}</code> : null}
      </div>
      <div className="md-concept__body">{children}</div>
      {docs.length || from.length ? (
        <div className="md-concept__provenance">
          {docs.map((d) => (
            <code
              key={d}
              className="md-concept__chip md-concept__chip--docs"
              title={`what documents it; ${STALE_CAVEAT}`}
              role="button"
              tabIndex={0}
              onClick={async (e) => {
                const t = e.currentTarget;
                const r = await pressProvenance("docs", d);
                if (r && !r.ok) { t.title = r.refusal; t.classList.add("is-refused"); }
              }}
            >
              {d}
            </code>
          ))}
          {from.map((f) => (
            <code
              key={f}
              className="md-concept__chip md-concept__chip--from"
              title="what decided it"
              role="button"
              tabIndex={0}
              onClick={async (e) => {
                const t = e.currentTarget;
                const r = await pressProvenance("from", f);
                if (r && !r.ok) { t.title = r.refusal; t.classList.add("is-refused"); }
              }}
            >
              {f}
            </code>
          ))}
        </div>
      ) : null}
    </div>
  );
};

// The variation registry — each subagent's build lands as one entry; absent entries fall back to
// the baseline so a half-landed state never draws a hole.
const IMPLEMENTATIONS = { A: null, B: null, C: null };
export function registerConceptVariant(key, Component) {
  IMPLEMENTATIONS[key] = Component;
}

const Concept = (props) => {
  const [variant, setV] = useState(getVariant);
  useEffect(() => onVariant(setV), []);
  const Impl = IMPLEMENTATIONS[variant] || BaselineConcept;
  return <Impl {...props} />;
};

export { BaselineConcept };
export default Concept;
