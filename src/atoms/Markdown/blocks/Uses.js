import React, { useEffect, useMemo, useState } from "react";
import Bloom from "../../../organisms/ConceptOrrery/Bloom";
import { ADDRESS, buildGraph, keyOf, scopeRank } from "../../../organisms/ConceptOrrery/orrery";
import { getAgent } from "../../../utils/hub";
import { pressProvenance } from "./provenanceChips";
import { useStanza } from "./ontologyStanza";
import { isConceptAddress } from "./Relation";
// THE DIAL'S OWN STYLESHEET, same rule as Concept.js: "that exact card" means one set of rules.
import "../../../organisms/ConceptOrrery/bloom.scss";
import "./ontology.scss";

// RFC-085 — the untyped reference, and SINCE G-139 THE REFERENCE IS THE PAYLOAD: a references-only
// foot is what most documents carry, and attaching one stands the reader on these concepts. So a
// top-level `<uses>` draws THE CARD — his ruling, the same one Concept.js carries: *"the card that
// pops up in the middle and shows the definition of the concept — take that card, that exact card,
// and use it as the concept markdown."* A reference rendered as a flat row while a declaration two
// documents over renders as the card was the ruling applied to one sibling and not the other.
//
// WHERE THE CARD'S SUBSTANCE COMES FROM, because a reference is exactly the case where the document
// does NOT hold it: the concept is defined elsewhere, so the node is RESOLVED from the registry —
// the same `Agent.concepts` door the orrery reads, built through the same `buildGraph`, so the card
// in the foot and the card on the dial cannot disagree about what the concept is. One fetch per
// window per half-minute, shared across every uses leaf (a foot with four references is one read).
//
// WHAT STAYS WHEN RESOLUTION CANNOT HAPPEN — the row this file has always drawn: no hub attached,
// the door missing, the address dead in the registry, or still in flight. That is the document's
// own half (the address and the author's sentence), shown rather than a spinner, because a foot
// that cannot reach the store still says what the author said. A dead address on a live store is
// NOT upgraded to a refusal here: the registry moves, and "not there right now" is the dial's call
// to make, not a markdown block's.
//
// THE AUTHOR'S SENTENCE RIDES ABOVE THE CARD, never inside it. `relationship=` is why THIS document
// reaches for the concept — the document's half — and the card below is the concept's own. Folding
// the sentence into the card's body would present the author's reason as the concept's definition,
// which is the exact confusion the two halves exist to prevent.

const TTL = 30_000;
let cache = { at: 0, promise: null };

function readRegistry() {
  const now = Date.now();
  if (cache.promise && now - cache.at < TTL) return cache.promise;
  const agent = getAgent();
  if (!agent || typeof agent.concepts !== "function") return Promise.resolve(null);
  cache = {
    at: now,
    promise: Promise.resolve(agent.concepts({}))
      .then((answer) => buildGraph(answer))
      .catch(() => null),
  };
  return cache.promise;
}

/** Resolve a ref against the graph: exact key when scoped; the ladder from the stanza's scope up when bare. */
function resolveNode(graph, ref, stanzaScope) {
  if (!graph || !Array.isArray(graph.nodes)) return null;
  const m = ADDRESS.exec(String(ref || "").trim());
  if (!m) return null;
  const [, scope, id] = m;
  if (scope) return graph.nodes.find((n) => n.key === keyOf(scope, id)) || null;
  const candidates = graph.nodes.filter((n) => n.id === id);
  if (!candidates.length) return null;
  const local = stanzaScope && candidates.find((n) => n.scope === stanzaScope);
  return local || [...candidates].sort((a, b) => scopeRank(a.scope) - scopeRank(b.scope))[0];
}

const Uses = ({ attrs = {} }) => {
  const ref = String(attrs.ref || "").trim();
  const relationship = String(attrs.relationship || "").trim();
  const stanza = useStanza();
  const [node, setNode] = useState(null);
  const [peek, setPeek] = useState(null);

  const valid = isConceptAddress(ref);
  const stanzaScope = (stanza && stanza.scope) || "";

  useEffect(() => {
    if (!valid) return undefined;
    let alive = true;
    readRegistry().then((graph) => {
      if (!alive) return;
      setNode(resolveNode(graph, ref, stanzaScope));
    });
    return () => {
      alive = false;
    };
  }, [valid, ref, stanzaScope]);

  // The hovered-or-pressed edge's sentence, as the card's footer — same wiring as Concept.js, so an
  // edge reads the same in a declared stanza and a referenced one.
  const tape = useMemo(() => {
    if (!node) return null;
    const e = [...(node.out || []), ...(node.in || [])].find((x) => x.key === peek);
    if (!e) return null;
    return {
      verb: e.verb,
      fromLabel: node.label || node.id,
      toLabel: String(e.to || "").split(":").pop(),
      relationship: e.relationship,
      why: e.why,
    };
  }, [peek, node]);

  const onAddress = async (which, value, el) => {
    const r = await pressProvenance(which, value);
    if (r && !r.ok && el) {
      el.title = r.refusal;
      el.classList.add("is-refused");
    }
  };

  if (!valid) {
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

  const lead = (
    <div className="md-uses">
      <span className="md-uses__label">uses</span>
      <span className="md-relation__arrow"> → </span>
      <span className="md-relation__target">{ref.replace(/^concept:/, "")}</span>
      {relationship ? <span className="md-relation__predicate"> — {relationship}</span> : null}
    </div>
  );

  if (!node) return lead;

  return (
    <div className="md-uses md-uses--resolved">
      {lead}
      <div className="md-concept-card" data-concept={node.id || undefined}>
        <Bloom node={node} tape={tape} onPeek={setPeek} onAddress={onAddress} pressOnly />
      </div>
    </div>
  );
};

export default Uses;
