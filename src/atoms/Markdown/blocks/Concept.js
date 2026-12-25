import React, { useMemo, useState } from "react";
import Bloom from "../../../organisms/ConceptOrrery/Bloom";
import { pressProvenance } from "./provenanceChips";
import { useStanza } from "./ontologyStanza";
import { conceptNode, splitList } from "./conceptNode";
import { useDocMembers } from "../context";
// THE DIAL'S OWN STYLESHEET, imported rather than copied — "that exact card" means one set of
// rules. Without this the `orrery-bloom__` classes resolve only on a page that happens to have
// mounted the orrery, so a stanza in the CHAT would draw unstyled.
import "../../../organisms/ConceptOrrery/bloom.scss";
import "./ontology.scss";

// RFC-085 — the unit. A concept in a document draws as THE CARD THE DIAL OPENS, his ask 2026-12-25
// with a shot of it: *"the card that shows up when you select one of the nodes … the card that pops
// up in the middle and shows the definition of the concept. Take that card, that exact card, and
// use it as the concept markdown."*
//
// SO IT MOUNTS `Bloom` ITSELF. Not a card styled to match it — the component, and its stylesheet,
// lifted into a partial both surfaces import. That is the same rule this file was carrying twelve
// hours ago for the table ("one stylesheet, so the row he learned to read on the profile page reads
// the same in a document"); only the shape he picked changed. The table reading is superseded and
// recoverable from git at 88a3d294 if that is ever wanted back.
//
// WHAT THE DOCUMENT FEEDS IT, and the two things it cannot:
//   · `scope` and `at` come off the enclosing `<ontology>`, because the address on the card is
//     `concept:<scope>:<id>` and a concept block carries no scope of its own. Standing alone, the
//     scope reads `document` — which is not a ladder rung and is exactly the point: a concept
//     written outside a stanza registers nowhere, and the card should say so rather than invent a
//     rung for it.
//   · `home` is the document being read — the file the concept is declared in, which is what
//     `home=` means in the store too.
//   · the IN-COUNT is always 0 and `observations` always empty. In-degree and filed notes exist
//     only once the whole registry is in hand; a stanza holds its own. Drawn honestly as zero
//     rather than hidden, which is the same call the table made this morning about its column.
//
// AND IT ARRIVES SHUT. The card folds to a row — the header, the address, the origin line, its
// edges and the tape — and opens on a caret by the header. That is built into the card itself and
// turned on here, which is the shape he asked for: the fold is across both instances, the decision
// to come in folded is this one's.
//
// `docs=` is WHAT DOCUMENTS IT — |-separated dialable corpus addresses. `from=` is WHAT DECIDED IT
// — |-separated registered-document addresses (G-105: both are FIELDS, never edges). Both stay
// PRESSABLE here, as they have been since slice 4: the card lists the addresses inside its chips
// and `onAddress` opens the chapter at its heading or the decision record at its row. A surface
// that shows an address it will not open is the dead affordance this arc keeps paying for.
export { splitList };

const textOf = (n) => {
  if (n == null || n === false) return "";
  if (typeof n === "string" || typeof n === "number") return String(n);
  if (Array.isArray(n)) return n.map(textOf).join("");
  if (React.isValidElement(n)) return textOf(n.props && n.props.children);
  return "";
};

const isWhyLead = (el) =>
  React.isValidElement(el) && (el.type === "strong" || el.type === "b") && /^\s*why\b/i.test(textOf(el));

/**
 * The Why, as the grammar writes it: a paragraph whose first content is a bold **Why:** lead.
 *
 * Read off the CHILDREN rather than the raw source, so the reason keeps its markdown — the bloom
 * draws it as its own tinted band and the lead itself is dropped, because the band already says
 * "Why" and printing it twice is what a copy-paste of the store's rendering would do.
 */
const whyOf = (child) => {
  const kids = React.Children.toArray((child.props && child.props.children) || []);
  const first = kids.find((k) => typeof k !== "string" || k.trim());
  if (!first || !isWhyLead(first)) return null;
  const rest = kids.slice(kids.indexOf(first) + 1);
  const lead = textOf(first).replace(/^\s*why\s*:?\s*/i, "").trim();
  const tail = rest.length && typeof rest[0] === "string" ? [rest[0].replace(/^\s*:?\s*/, ""), ...rest.slice(1)] : rest;
  return [lead, ...tail].filter((x) => x !== "");
};

/**
 * One stanza's children, split into the three things the card draws from.
 *
 * THE LEAVES ARE READ OFF THE BLOCK PROPS, not off the raw markdown: `dname` and `dattrs` are this
 * renderer's own, so the prose the card draws and the edges it draws come from one parse and cannot
 * disagree about what the author wrote. (Variant B found its Why in the mounted DOM to avoid
 * matching element types; the block props are the stable half of the same pipeline and need no
 * mount at all.)
 */
export function stanzaParts(children) {
  const body = [];
  const leaves = [];
  let why = null;
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) {
      if (String(child == null ? "" : child).trim()) body.push(child);
      return;
    }
    const p = child.props || {};
    if (p.dname === "relation" || p.dname === "uses") {
      let a = {};
      try {
        a = JSON.parse(p.dattrs || "{}") || {};
      } catch {
        a = {};
      }
      leaves.push(
        p.dname === "uses"
          ? { kind: "uses", verb: "uses", to: a.ref || "", relationship: a.relationship || "", why: "" }
          : {
              kind: "relation",
              verb: a.verb || "",
              to: a.to || "",
              relationship: a.relationship || "",
              why: a.why || "",
            },
      );
      return;
    }
    const w = why ? null : whyOf(child);
    if (w) {
      why = w;
      return;
    }
    body.push(child);
  });
  return { body, why, leaves };
}

const Concept = ({ attrs = {}, kind = "container", label = "", children }) => {
  const stanza = useStanza();
  const members = useDocMembers() || {};
  const [peek, setPeek] = useState(null);

  // A LEAF HAS NO BODY — its children ARE its label (`::concept[run]{id=run}`), the leaf-label
  // defect class Decision.js pinned: remark-directive parses the bracket content into children, so
  // a card that draws both says its name twice.
  const leaf = kind === "leaf";
  const { body, why, leaves } = useMemo(() => (leaf ? { body: [], why: null, leaves: [] } : stanzaParts(children)), [leaf, children]);

  const node = useMemo(
    () =>
      conceptNode({
        attrs,
        leaves,
        label,
        scope: stanza.scope,
        at: stanza.at,
        home: String(members.docPath || "").split("/").pop() || "",
      }),
    [attrs, leaves, label, stanza.scope, stanza.at, members.docPath],
  );

  // THE TAPE is the hovered edge's own sentence, and it is the card's footer. The dial holds this
  // state because it owns the hover; in a document the card owns it, so the same footer reads the
  // same way — `relationship=` carries the substance of the relating, and an edge with none says so
  // by being silent rather than by printing a restated definition.
  const tape = useMemo(() => {
    const e = peek && node.out.find((x) => x.key === peek);
    if (!e) return null;
    return {
      verb: e.verb,
      fromLabel: node.label,
      toLabel: e.to.split(":").pop(),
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

  return (
    <div className="md-concept-card" data-concept={node.id || undefined}>
      {/* `pressOnly` IS THE ONE THING THAT DOES NOT GO ACROSS BOTH INSTANCES, and it is his own
          rule about where a difference belongs: *"you make the changes behind configurations … the
          only thing that doesn't go across both instances of the card is the expanding."* A
          document's stanza arrives SHUT — head, address, origin, edges and tape, as a row — and a
          press anywhere on it opens the body and the Why. It also makes the edges a SELECTION
          rather than a hover: in prose nothing may move unless the reader asks for it, because a
          tape that appears under the pointer reflows the page while he is reading it. The dial
          passes nothing: a card you pressed a node to open is already the expansion, and its tape
          sits in a fixed box over a graph where a hover costs nothing. */}
      <Bloom
        node={{ ...node, body: body.length ? body : null, why }}
        tape={tape}
        onPeek={setPeek}
        onAddress={onAddress}
        pressOnly
      />
    </div>
  );
};

export default Concept;
