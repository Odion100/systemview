import React from "react";
import { OntologyTableProvider } from "./ontologyTable";

// RFC-085 — the container: `<ontology scope="project:systemlynx" label="SystemLynx" at="…">`.
//
// IT IS A TABLE NOW, his ruling 2026-12-25 — *"all of them should be instances of the table that's
// currently in the concepts on the agent's profile page."* The concepts inside draw as rows in the
// profile table's own `ctbl__` classes, so one stylesheet serves both and the row he learned to read
// on the Context page reads the same inside a document.
//
// THE A|B|C SWITCH IS GONE, and that is the ruling's point rather than a side effect: the
// three-variation convergence was CANCELLED, not decided — *"that outweighs everything I said before
// because it's just annoying trying to choose."* A control that no longer changes what is on screen
// is the dead affordance this arc keeps paying for.
//
// Two honesty rules drawn here rather than styled in:
// - `derived=` present means PROJECTED — regenerated from the named source file, hand-written by
//   nobody — and it renders VISIBLY distinct, naming its source, so a reader never mistakes a
//   projection for an authored standard (c-derived-wears-its-source).
// - the scope is worn on the container. THE LADDER HAS THREE RUNGS — `system` · `project:<code>` ·
//   `agent:<slot>` — and this header used to list a fourth, `document`, which the store refuses: a
//   stanza written that way registers nothing at all (measured 2026-12-25, autobot G-123 for the
//   silent half). The scope is printed verbatim whatever it says, because a reader has to be able to
//   see a wrong one; what changed is that nothing here advertises the broken token any more.
const Ontology = ({ attrs = {}, label = "", children }) => {
  const scope = String(attrs.scope || "").trim();
  const heading = String(label || attrs.label || "ontology").trim();
  const derived = String(attrs.derived || "").trim();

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
      </header>
      <div className="md-ontology__body">
        <table className="ctbl__table md-ontology__table">
          <tbody>
            {/* The children are told they are in a table. A `<concept>` that hears nothing wraps
                itself, because a bare `<tr>` outside a `<table>` is invalid HTML — and a concept
                block is allowed to stand alone in a document. */}
            <OntologyTableProvider value>{children}</OntologyTableProvider>
          </tbody>
        </table>
      </div>
    </section>
  );
};

export default Ontology;
