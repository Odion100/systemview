import React from "react";
import { registerConceptVariant, splitList } from "./Concept";
import { pressProvenance, STALE_CAVEAT } from "./provenanceChips";
import "./conceptVariantC.scss";

// VARIATION C — the lexicon entry (RFC-085, three-variation convergence).
//
// The reading: a concept is a DEFINITION, so the card borrows the shape of a dictionary entry —
// the headword first and biggest, the id as the address it files under, the body at full reading
// size, and the Why elevated IN PLACE: it stays exactly where the author put it in the prose, but
// it steps out of the paragraph flow into an amber panel, because the operational intent is the
// line a skimming reader is here for.
//
// Provenance is a FOOTER RAIL, not decoration on the head — `docs=` (what documents it) and
// `from=` (what decided it) are two labelled groups of pressable chips in two hues, so the eye can
// tell the handbook from the decision record without reading an address. Both are fields, never
// edges (G-105), and the rail keeps them visibly apart from the relations above it.
//
// Relations and uses arrive already rendered inside `children` (shared rows — never rebuilt here);
// this card styles them as hanging sentence lines under the prose, verb worn as a pill.

// Flatten an element tree to its text — how the Why paragraph is recognised regardless of what
// component the markdown renderer used for it. The grammar's own rule makes this safe: the Why is
// the bold-led paragraph that SAYS "Why" (RFC-085, the unit's body).
export const textOf = (node) => {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (React.isValidElement(node)) return textOf(node.props && node.props.children);
  return "";
};

const isWhy = (child) => React.isValidElement(child) && /^why\b/i.test(textOf(child).trim());

// The Why is elevated IN PLACE — wrapped where it stands, so authored order survives (a relation
// written after the Why stays after it). Extracting it to a fixed slot would re-order the body.
const elevateWhy = (children) =>
  React.Children.toArray(children).map((child) =>
    isWhy(child) ? (
      <div key={child.key || "why"} className="md-cvc-why">
        <span className="md-cvc-why-mark" aria-hidden="true">
          why
        </span>
        <div className="md-cvc-why-prose">{child}</div>
      </div>
    ) : (
      child
    ),
  );

const Chips = ({ list, kind, title, label }) =>
  list.length ? (
    <span className={"md-cvc-prov-group md-cvc-prov-group--" + kind}>
      <span className="md-cvc-prov-label">{label}</span>
      {list.map((addr) => (
        <button
          key={addr}
          type="button"
          className={"md-cvc-chip md-cvc-chip--" + kind}
          title={kind === "docs" ? title + "; " + STALE_CAVEAT : title}
          onClick={async (e) => {
        const t = e.currentTarget;
        const r = await pressProvenance(kind === "docs" ? "docs" : "from", addr);
        if (r && !r.ok) { t.title = r.refusal; t.classList.add("is-refused"); }
      }}
        >
          {addr}
        </button>
      ))}
    </span>
  ) : null;

const ConceptVariantC = ({ attrs = {}, label = "", children }) => {
  const id = String(attrs.id || "").trim();
  const heading = String(label || attrs.label || id || "concept").trim();
  const docs = splitList(attrs.docs);
  const from = splitList(attrs.from);

  return (
    <article className="md-cvc">
      <header className="md-cvc-head">
        <span className="md-cvc-kind">concept</span>
        <span className="md-cvc-label">{heading}</span>
        {id ? <code className="md-cvc-id">{id}</code> : null}
      </header>
      <div className="md-cvc-body">{elevateWhy(children)}</div>
      {docs.length || from.length ? (
        <footer className="md-cvc-prov">
          <Chips list={docs} kind="docs" label="documented in" title="what documents it — a dialable corpus address" />
          <Chips list={from} kind="from" label="decided by" title="what decided it — a registered-document address" />
        </footer>
      ) : null}
    </article>
  );
};

// A light skin for the container, matching the entry's register: the ontology reads as the
// lexicon's title rail — label, scope worn as a chip, derived= as the projection notice.
export const OntologySkinC = ({ attrs = {}, label = "", children }) => {
  const scope = String(attrs.scope || "").trim();
  const heading = String(label || attrs.label || "ontology").trim();
  const derived = String(attrs.derived || "").trim();
  return (
    <section className={"md-cvc-ont" + (derived ? " md-cvc-ont--derived" : "")}>
      <header className="md-cvc-ont-head">
        <span className="md-cvc-ont-label">{heading}</span>
        {scope ? <code className="md-cvc-ont-scope">{scope}</code> : null}
        {derived ? (
          <span className="md-cvc-ont-derived" title="projected — regenerated from its source, hand-written by nobody">
            projected from <code>{derived}</code>
          </span>
        ) : null}
      </header>
      <div className="md-cvc-ont-body">{children}</div>
    </section>
  );
};

// The variation registers itself with the switcher (Concept.js); until the pick lands, absent
// entries fall back to the baseline there.
registerConceptVariant("C", ConceptVariantC);

export default ConceptVariantC;
