import React, { useState } from "react";
import { pressProvenance, STALE_CAVEAT } from "./provenanceChips";
import { useInOntologyTable } from "./ontologyTable";
// THE TABLE'S OWN STYLESHEET, imported rather than copied — "an instance of the table" means one
// set of rules. Without this the `ctbl__` classes resolve only on a page that happens to have
// mounted ConceptTable, so a stanza in the CHAT would draw unstyled.
import "../../../organisms/ConceptTable/styles.scss";
import "./ontology.scss";

// RFC-085 — the unit. A concept in a document draws as a ROW OF THE TABLE, his ruling 2026-12-25:
// *"when it comes to the agent page, we have the table and the graph. So this is the table of
// concepts. And I'm going with that table… all of them should be instances of the table that's
// currently in the concepts on the agent's profile page. So that outweighs everything I said before
// because it's just annoying trying to choose."*
//
// THAT CANCELLED THE A|B|C CONVERGENCE RATHER THAN DEFERRING IT, which is the reading this file acts
// on. He had earlier ruled KEEP B on the three cards; the table ruling is later and names every
// surface ("all of them"), so it supersedes. The three variants, their styles, their tests and the
// registry that switched between them are gone. Recoverable from git if that reading was wrong.
//
// IT IS THE TABLE'S CLASSES, NOT A COPY OF ITS LOOK. `ctbl__row`, `ctbl__name`, `ctbl__expander`,
// `ctbl__detail` — one stylesheet, so the row he learned to read on the profile page reads the same
// in a document. A second set of class names styled to match is how two surfaces drift.
//
// WHAT A DOCUMENT'S ROW CANNOT CARRY, and so does not pretend to: the `in` count. In-degree only
// exists once the whole registry is in hand (the profile table computes it across every concept),
// and a stanza knows only its own. A column that would always read 0 is worse than no column.
//
// `docs=` is WHAT DOCUMENTS IT — |-separated dialable corpus addresses, the span rule's input.
// `from=` is WHAT DECIDED IT — |-separated registered-document addresses (G-105: both are FIELDS,
// never edges; the handbook and the decision record are not nodes in the graph).
export const splitList = (v) =>
  String(v || "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);

/** The provenance chips, unchanged — they are the one part of the card that was never the problem. */
const Chips = ({ docs, from }) =>
  docs.length || from.length ? (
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
            if (r && !r.ok) {
              t.title = r.refusal;
              t.classList.add("is-refused");
            }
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
            if (r && !r.ok) {
              t.title = r.refusal;
              t.classList.add("is-refused");
            }
          }}
        >
          {f}
        </code>
      ))}
    </div>
  ) : null;

/** The row and its expansion — the same two `<tr>`s the profile table draws. */
const ConceptRow = ({ attrs = {}, label = "", children }) => {
  const [open, setOpen] = useState(false);
  const id = String(attrs.id || "").trim();
  const heading = String(label || attrs.label || id || "concept").trim();
  const docs = splitList(attrs.docs);
  const from = splitList(attrs.from);
  const toggle = () => setOpen((o) => !o);

  return (
    <>
      {/* THE ROW IS THE CONTROL — the same rule as the profile table, and the same trap: the inner
          button must stopPropagation or the row handler fires behind it and the press reads as
          having done nothing. */}
      <tr className={`ctbl__row${open ? " ctbl__row--open" : ""}`} onClick={toggle} data-key={id || heading}>
        <td className="ctbl__x">
          <button
            type="button"
            className="ctbl__expander"
            aria-expanded={open}
            aria-label={`${open ? "Collapse" : "Expand"} ${heading}`}
            onClick={(e) => {
              e.stopPropagation();
              toggle();
            }}
          >
            {open ? "▾" : "▸"}
          </button>
        </td>
        <td className="ctbl__name">
          <span className="ctbl__label">{heading}</span>
          {id ? <code className="ctbl__id">{id}</code> : null}
        </td>
        <td className="md-concept__chips-cell">
          <Chips docs={docs} from={from} />
        </td>
      </tr>
      {open ? (
        <tr className="ctbl__detail-row">
          <td colSpan={3}>
            <div className="ctbl__detail">
              {/* THE BODY AND THE RELATIONS ARE THE CHILDREN THE PARSER ALREADY GAVE US. The
                  relations render themselves — a `<relation>` with a `to=` that is not a concept
                  address still draws its own visible refusal, which is the grammar refusing to let
                  a pointer lie, and that must not be swallowed by moving it into a cell. */}
              <div className="md-concept__body">{children}</div>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
};

// A STANDALONE CONCEPT WRAPS ITSELF. Nothing in the grammar requires a `<concept>` to sit inside an
// `<ontology>`, and a bare `<tr>` outside a `<table>` is invalid HTML that React hoists away — so a
// concept that hears no container becomes a one-row table rather than a mangled fragment.
const Concept = (props) => {
  const inTable = useInOntologyTable();
  if (inTable) return <ConceptRow {...props} />;
  return (
    <table className="ctbl__table md-concept__lone">
      <tbody>
        <ConceptRow {...props} />
      </tbody>
    </table>
  );
};

export { ConceptRow };
export default Concept;
