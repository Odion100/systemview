import React, { useMemo } from "react";
import { OntologyStanzaProvider } from "./ontologyStanza";

// RFC-085 — the container: `<ontology scope="project:systemlynx" label="SystemLynx" at="…">`.
//
// IT HOLDS CARDS, his ask 2026-12-25 — the same card the concept dial opens when you press a node.
// The container's own job is unchanged and small: name the stanza, wear the scope, declare a
// projection, and hand its children the two things a concept cannot know about itself (the scope
// its address is built from, and the stanza's `at=`).
//
// THE TABLE IT WAS THIS MORNING IS SUPERSEDED, not forgotten — 88a3d294 in git if the row reading
// is ever wanted back. What survives from that pass is its actual lesson, and it is the reason the
// card is imported rather than reproduced: one stylesheet, or two surfaces drift.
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
  const stanza = useMemo(() => ({ scope, at: String(attrs.at || "").trim(), label: heading }), [scope, attrs.at, heading]);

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
        <OntologyStanzaProvider value={stanza}>{children}</OntologyStanzaProvider>
      </div>
    </section>
  );
};

export default Ontology;
