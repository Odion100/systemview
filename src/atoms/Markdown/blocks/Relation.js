import React from "react";

// RFC-085 — the edge, and the one refusal the grammar owes (`o18`'s edge discipline).
//
// `<relation verb="loaded-by" to="concept:service" relationship="…" why="…" />`
//
// READ ALOUD IT IS A SENTENCE: subject (the enclosing concept) — verb — target, with the
// `relationship=` as the predicate. The row renders exactly that shape, because legibility IS the
// claim (c-relations-read-aloud): never attribute soup.
//
// AND A `to=` THAT IS NOT A CONCEPT ADDRESS RENDERS A VISIBLE REFUSAL — documentation dressed as an
// edge is the failure the edge discipline exists to kill, and silence would teach it. A refusal is
// surfaced, never forced past: the row says what it refused and why, and draws no edge.
//
// The address grammar is ONE shape for both slots (relation `to=` and uses `ref=`):
// `concept:<id>` resolves in the current scope, `concept:<scope>:<id>` crosses the ladder —
// `concept:project:systemlynx:client`. A store key and a pointer checker resolve the same string.
export const isConceptAddress = (to) => /^concept:[a-z0-9][\w:-]*$/.test(String(to || "").trim());

const Relation = ({ attrs = {} }) => {
  const verb = String(attrs.verb || "").trim();
  const to = String(attrs.to || "").trim();
  const relationship = String(attrs.relationship || "").trim();
  const why = String(attrs.why || "").trim();

  if (!isConceptAddress(to)) {
    return (
      <div className="md-relation md-relation--refused" role="note">
        <span className="md-relation__refusal">not an edge</span>
        <span className="md-relation__reason">
          {" "}
          — a relation points concept-to-concept only, and <code>{to || "(empty)"}</code> is not a{" "}
          <code>concept:</code> address. Documentation belongs in the body or in <code>docs=</code>.
        </span>
      </div>
    );
  }

  const target = to.replace(/^concept:/, "");
  return (
    <div className="md-relation">
      <span className="md-relation__verb">{verb || "relates-to"}</span>
      <span className="md-relation__arrow"> → </span>
      <span className="md-relation__target">{target}</span>
      {relationship ? <span className="md-relation__predicate"> — {relationship}</span> : null}
      {why ? <span className="md-relation__why"> ({why})</span> : null}
    </div>
  );
};

export default Relation;
