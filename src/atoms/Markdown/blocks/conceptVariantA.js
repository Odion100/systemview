import React, { useLayoutEffect, useRef } from "react";
import { registerConceptVariant } from "./Concept";
import { pressProvenance, STALE_CAVEAT } from "./provenanceChips";
import "./conceptVariantA.scss";

// VARIATION A — the DICTIONARY ENTRY. A concept is a formal statement of what a thing IS, so the
// card borrows the oldest shape that ever carried one: headword first (label, then the id as the
// address it is keyed by), the definition at full reading size, the operational intent pulled out
// as its own band, and the provenance as a labeled ledger at the foot — "documented by" and
// "decided by" read as WORDS, so the two kinds are told apart by what they say, not only by a hue
// somebody has to have learned (RFC-085: docs= is WHAT DOCUMENTS IT, from= is WHAT DECIDED IT;
// both are fields, never edges — G-105).
//
// WHAT THIS FILE DOES NOT REBUILD: the body arrives as rendered children — paragraphs, and the
// shared Relation/Uses rows already inside them. The rows are styled in place (scoped under this
// card's own prefix), never re-rendered: one refusal rule lives in Relation.js and a second copy
// of it here would be right for about a week.
const splitList = (v) =>
  String(v || "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);

const ConceptCardA = ({ attrs = {}, kind = "container", label = "", children }) => {
  const id = String(attrs.id || "").trim();
  const heading = String(label || attrs.label || id || "concept").trim();
  const docs = splitList(attrs.docs);
  const from = splitList(attrs.from);
  const bodyRef = useRef(null);

  // THE WHY IS FOUND, NOT RE-RENDERED. The grammar writes it as a bold-led `**Why:**` paragraph and
  // the markdown pipeline has already turned that into `<p><strong>Why:</strong> …</p>` by the time
  // it lands here as children. Rebuilding the children to lift it out would mean re-parsing what a
  // renderer already parsed; instead the paragraph is recognised in the DOM it produced and
  // promoted with a class — the prose stays exactly the author's, at full reading size (the house
  // lesson: shrinking prose to make the furniture tidy makes the block unreadable).
  useLayoutEffect(() => {
    const root = bodyRef.current;
    if (!root) return;
    root.querySelectorAll("p > strong:first-child").forEach((s) => {
      if (/^why\b/i.test(s.textContent || "")) {
        s.parentElement.classList.add("md-cva-why");
        s.classList.add("md-cva-why__lead");
      }
    });
  });

  return (
    <article className="md-cva-card">
      <header className="md-cva-head">
        <span className="md-cva-kind">concept</span>
        <span className="md-cva-label">{heading}</span>
        {id ? (
          <code className="md-cva-id" title="the address within its scope — keyed (id, scope)">
            {id}
          </code>
        ) : null}
      </header>
      {/* A LEAF HAS NO BODY — ITS CHILDREN ARE ITS LABEL (the leaf-label defect class Decision.js
          pins): a one-line `::concept[Client]` arrives with the bracket content as children, and a
          card that drew both would say its headword twice. */}
      {kind === "container" ? (
        <div className="md-cva-body" ref={bodyRef}>
          {children}
        </div>
      ) : null}
      {docs.length || from.length ? (
        <footer className="md-cva-ledger">
          {docs.length ? (
            <div className="md-cva-row">
              <span className="md-cva-rowLabel">documented by</span>
              <span className="md-cva-chips">
                {docs.map((d) => (
                  <code
                    key={d}
                    className="md-cva-chip md-cva-chip--docs"
                    title={`what documents it — a dialable corpus address; the concept's span is the union of these sections; ${STALE_CAVEAT}`}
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
              </span>
            </div>
          ) : null}
          {from.length ? (
            <div className="md-cva-row">
              <span className="md-cva-rowLabel">decided by</span>
              <span className="md-cva-chips">
                {from.map((f) => (
                  <code
                    key={f}
                    className="md-cva-chip md-cva-chip--from"
                    title="what decided it — a registered-document address"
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
              </span>
            </div>
          ) : null}
        </footer>
      ) : null}
    </article>
  );
};

// OPTIONAL CONTAINER SKIN — the same honesty rules Ontology.js draws (scope worn on the container,
// derived= visibly projected and naming its source), in this variation's visual language: the
// container is a quiet shelf the entry-cards sit on, not a second card competing with them.
export const OntologySkinA = ({ attrs = {}, label = "", children }) => {
  const scope = String(attrs.scope || "").trim();
  const heading = String(label || attrs.label || "ontology").trim();
  const derived = String(attrs.derived || "").trim();
  return (
    <section className={`md-cva-ont${derived ? " md-cva-ont--derived" : ""}`}>
      <header className="md-cva-ont__head">
        <span className="md-cva-ont__label">{heading}</span>
        {scope ? <code className="md-cva-ont__scope">{scope}</code> : null}
        {derived ? (
          <span
            className="md-cva-ont__derived"
            title="projected — regenerated from its source, hand-written by nobody"
          >
            projected from <code>{derived}</code>
          </span>
        ) : null}
      </header>
      <div className="md-cva-ont__body">{children}</div>
    </section>
  );
};

registerConceptVariant("A", ConceptCardA);

export default ConceptCardA;
