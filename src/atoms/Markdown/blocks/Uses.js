import React from "react";
import { isConceptAddress } from "./Relation";

// RFC-085 — the untyped reference: `<uses ref="concept:system:run" relationship="…"/>`.
// Weaker than a relation, stronger than a bare mention — a pointer at a concept defined elsewhere.
// Same address grammar as `to=` (one shape, one resolver), same refusal when it names anything
// that is not a concept.
const Uses = ({ attrs = {} }) => {
  const ref = String(attrs.ref || "").trim();
  const relationship = String(attrs.relationship || "").trim();

  if (!isConceptAddress(ref)) {
    return (
      <div className="md-uses md-uses--refused" role="note">
        <span className="md-relation__refusal">not a reference</span>
        <span className="md-relation__reason">
          {" "}
          — <code>uses</code> points at a concept, and <code>{ref || "(empty)"}</code> is not a{" "}
          <code>concept:</code> address.
        </span>
      </div>
    );
  }

  return (
    <div className="md-uses">
      <span className="md-uses__label">uses</span>
      <span className="md-relation__arrow"> → </span>
      <span className="md-relation__target">{ref.replace(/^concept:/, "")}</span>
      {relationship ? <span className="md-relation__predicate"> — {relationship}</span> : null}
    </div>
  );
};

export default Uses;
