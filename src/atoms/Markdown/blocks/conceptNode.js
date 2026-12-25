import { ADDRESS, keyOf } from "../../../organisms/ConceptOrrery/orrery";

// THE NODE A STANZA CAN FEED THE DIAL'S CARD.
//
// His ask 2026-12-25, with a shot of the dial open on `concept:system:rfc`: *"the card that pops up
// in the middle and shows the definition of the concept — take that card, that exact card, and use
// it as the concept markdown."* `Bloom` already draws that card from a NODE, so the document half is
// this: turn one `<concept>` block into the same shape the graph builder produces, and mount the
// same component on it. No second card, no copy of its look.
//
// THE ADDRESS GRAMMAR AND THE KEY SHAPE ARE THE ORRERY'S OWN, imported rather than restated — a
// `to=` has to resolve to the same string here and there, or the card in a document would disagree
// with the card on the dial about what `concept:client` means.
//
// THE LEAVES ARRIVE AS DATA, read off the block's own children by `stanzaParts` — one source for
// the card, so the prose it draws and the edges it draws cannot disagree about what the author
// wrote. This file stays pure so the address rules can be held to a test without a renderer.
//
// WHAT A STANZA KNOWS AND THE REGISTRY DOES NOT: nothing. The reverse is the interesting half, and
// it is stated rather than faked —
//   · `in` is ALWAYS EMPTY. In-degree exists only once every concept is in hand; a stanza holds its
//     own. The bloom prints "0 in" and that is honest for a document, which knows of no incoming
//     edge. (The same reason the table version refused an in-column this morning.)
//   · THERE IS NO `unresolved` STUB. "No concept at that address" needs the whole set to answer, so
//     a document can only refuse an address that is not an address at all (`refused`) or one that
//     points at the concept itself (`self`). A pointer that merely misses is drawn as a live edge
//     here and would be drawn as a stub on the dial; the dial is the surface that can tell.
//   · `observations` is empty — notes are filed against a concept in the store, never in a document.
export const splitList = (v) =>
  String(v || "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);

/** One `<concept>` block, as the node `Bloom` draws. */
export function conceptNode({ attrs = {}, leaves = [], scope = "", home = "", at = "", label = "" } = {}) {
  const id = String(attrs.id || "").trim();
  const sc = String(scope || "").trim() || "document";
  const key = keyOf(sc, id);
  const out = [];
  const stubs = [];

  leaves.forEach((rel, i) => {
    const m = ADDRESS.exec(String(rel.to || "").trim());
    if (!m) {
      stubs.push({ ...rel, kind: "refused" });
      return;
    }
    const target = keyOf(m[1] || sc, m[2]);
    if (target === key) {
      stubs.push({ ...rel, kind: "self" });
      return;
    }
    out.push({
      key: `${key}>${target}#${rel.verb}#${i}`,
      from: key,
      to: target,
      verb: rel.verb || "uses",
      relationship: rel.relationship || "",
      why: rel.why || "",
      address: rel.to,
      kind: rel.kind,
    });
  });

  return {
    key,
    id,
    scope: sc,
    label: String(label || attrs.label || id || "concept").trim(),
    home: String(home || "").trim(),
    at: String(at || "").trim(),
    docs: splitList(attrs.docs),
    from: splitList(attrs.from),
    aliases: splitList(attrs.aliases),
    // `uses` as a FIELD is the store's untyped-reference list; in a document the same thing is
    // written as a `<uses>` leaf, so the field is populated from the leaves that resolved.
    uses: out.filter((e) => e.kind === "uses").map((e) => e.address),
    observations: [],
    relations: [],
    out,
    in: [],
    stubs,
  };
}

export default conceptNode;
