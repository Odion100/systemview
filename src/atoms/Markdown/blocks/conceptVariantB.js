import React, { useEffect, useRef } from "react";
import { registerConceptVariant, splitList } from "./Concept";
import { pressProvenance, STALE_CAVEAT } from "./provenanceChips";
import "./conceptVariantB.scss";

// VARIATION B — THE LEXICON ENTRY. A concept is a formal statement of what a thing IS, so the card
// reads like a dictionary entry: the headword (label) leads, the address (id) sits at the right
// edge where the eye finishes the line, the definition runs at full reading size, the Why is
// pulled out as a tinted INTENT BAND with its own micro-label, and provenance closes the entry as
// two labeled ledger rows — "documents it" (docs=, corpus addresses) and "decided it" (from=,
// registered-document addresses) — one chip per address.
//
// THE WHY IS FOUND IN THE DOM, NOT IN THE PROPS. The grammar says the Why is a bold-led `**Why:**`
// paragraph inside the body, and the body arrives as rendered children whose element types belong
// to the markdown pipeline — so matching React types would couple this card to the renderer's
// internals. The real DOM is stable: a paragraph whose first content is a <strong> reading "Why"
// is the Why by the grammar's own convention, and it is tagged `md-cvb-why` after mount.
//
// A LEAF HAS NO BODY — ITS CHILDREN ARE ITS LABEL (the leaf-label defect class Decision.js pinned:
// remark-directive parses `::concept[run]`'s bracket content into children, so a card that draws
// both says its name twice). `kind="leaf"` suppresses the body; and when the heading already IS
// the id (the no-label fallback), the id chip is skipped so a leaf never stutters.
const WHY_RE = /^why\b/i;

const Chips = ({ list, mod, title }) =>
  list.map((addr) => (
    <code
      key={addr}
      className={`md-cvb-chip md-cvb-chip--${mod}`}
      title={mod === "docs" ? `${title}; ${STALE_CAVEAT}` : title}
      role="button"
      tabIndex={0}
      onClick={async (e) => {
        const t = e.currentTarget;
        const r = await pressProvenance(`${mod === "docs" ? "docs" : "from"}`, addr);
        if (r && !r.ok) { t.title = r.refusal; t.classList.add("is-refused"); }
      }}
    >
      {addr}
    </code>
  ));

const ConceptVariantB = ({ attrs = {}, kind = "container", label = "", children }) => {
  const id = String(attrs.id || "").trim();
  const heading = String(label || attrs.label || id || "concept").trim();
  const docs = splitList(attrs.docs);
  const from = splitList(attrs.from);
  const leaf = kind === "leaf";
  const bodyRef = useRef(null);

  // Tag the Why paragraph(s) after every render — idempotent, so re-running costs nothing.
  useEffect(() => {
    const root = bodyRef.current;
    if (!root) return;
    root.querySelectorAll("p").forEach((p) => {
      let node = p.firstChild;
      while (node && node.nodeType === 3 && !node.textContent.trim()) node = node.nextSibling;
      if (node && node.nodeType === 1 && node.tagName === "STRONG" && WHY_RE.test(node.textContent || "")) {
        p.classList.add("md-cvb-why");
        node.classList.add("md-cvb-why-label");
      }
    });
  });

  return (
    <article className="md-cvb">
      <header className="md-cvb-head">
        <span className="md-cvb-kind">concept</span>
        <span className="md-cvb-label">{heading}</span>
        {id && id !== heading ? <code className="md-cvb-id">{id}</code> : null}
      </header>
      {!leaf && children ? (
        <div className="md-cvb-body" ref={bodyRef}>
          {children}
        </div>
      ) : null}
      {docs.length || from.length ? (
        <footer className="md-cvb-prov">
          {docs.length ? (
            <div className="md-cvb-prov-row md-cvb-prov-row--docs">
              <span className="md-cvb-prov-key">documents it</span>
              <span className="md-cvb-prov-chips">
                <Chips list={docs} mod="docs" title="what documents it — a dialable corpus address" />
              </span>
            </div>
          ) : null}
          {from.length ? (
            <div className="md-cvb-prov-row md-cvb-prov-row--from">
              <span className="md-cvb-prov-key">decided it</span>
              <span className="md-cvb-prov-chips">
                <Chips list={from} mod="from" title="what decided it — a registered-document address" />
              </span>
            </div>
          ) : null}
        </footer>
      ) : null}
    </article>
  );
};

// OPTIONAL CONTAINER SKIN — the same honesty rules the shared Ontology draws (scope worn on the
// container, derived= visibly projected naming its source), dressed as the entry list this card
// family belongs to. The live window's container styling rides `.md-ontology:has(.md-cvb)` in the
// scss instead, so variation B dresses the shared container only while ITS cards are inside it.
export const OntologySkinB = ({ attrs = {}, label = "", children }) => {
  const scope = String(attrs.scope || "").trim();
  const heading = String(label || attrs.label || "ontology").trim();
  const derived = String(attrs.derived || "").trim();
  return (
    <section className={`md-cvb-ont${derived ? " md-cvb-ont--derived" : ""}`}>
      <header className="md-cvb-ont-head">
        <span className="md-cvb-ont-kind">ontology</span>
        <span className="md-cvb-ont-label">{heading}</span>
        {scope ? <code className="md-cvb-ont-scope">{scope}</code> : null}
        {derived ? (
          <span className="md-cvb-ont-derived" title="projected — regenerated from its source, hand-written by nobody">
            projected from <code>{derived}</code>
          </span>
        ) : null}
      </header>
      <div className="md-cvb-ont-body">{children}</div>
    </section>
  );
};

registerConceptVariant("B", ConceptVariantB);

export default ConceptVariantB;
