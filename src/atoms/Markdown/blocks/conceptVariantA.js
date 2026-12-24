import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import { registerConceptVariant, splitList } from "./Concept";
import { isConceptAddress } from "./Relation";
import { pressProvenance, STALE_CAVEAT } from "./provenanceChips";
import "./conceptVariantA.scss";

// VARIATION A — THE DECLARATION. Not a card: a concept is a formal statement of what a thing IS,
// so it is drawn the way a type is drawn — a signature line, a brace, and the record's MEMBERS in
// aligned columns of `name · type · value`, closing brace at the foot. His direction, verbatim:
// *"no one can think of something that shows its parameters like attributes, like an
// object-oriented programming or something."*
//
// WHAT A DECLARATION DOES THAT A CARD CANNOT: it declares the members that are EMPTY. Measured over
// the live store — 52 concepts, 80 relations — a concept record carries thirteen fields
// (id · scope · label · body · why · at · home · docs · from · relations · uses · aliases ·
// observations) and the cards rendered four of them. `aliases` is populated 0/52 and `uses` 0/52
// precisely because no surface ever showed they existed; every one of the 80 relations has a null
// `why` for the same reason. So the unset members are not hidden here, they are COUNTED and one
// press away — his ask was *"is this all the possibilities that can show?"* and a declaration can
// answer yes.
//
// AN EDGE IS A THING WITH ITS OWN ATTRIBUTES, not a line of text. Each relation is a member element
// that EXPANDS into its own four-member declaration (verb · to · relationship · why), so the second
// level is reachable and the empty `why` is visible with the rule that governs it.
//
// WHERE THE EDGES COME FROM: `<relation/>` and `<uses/>` are leaf directives, so they arrive as
// SIBLING children of the body prose, each wrapped in the pipeline's `div.md-block`. They are
// partitioned out of `children` by their attribute bag (duck-typed on `verb=`/`ref=`, with
// `data-md-name` authoritative when the wrapper is present) and re-seated as typed members. The one
// thing not rebuilt is the REFUSAL: a `to=` that is not a concept address renders the shared
// component's own visible refusal, by rendering the original child untouched — one refusal rule,
// one place (Relation.js), because a second copy of it here would be right for about a week.
const MONO_UNSET = "∅";

// ── reading React children without knowing the renderer's element types ─────────────────────────
const flatText = (node) => {
  if (node == null || node === false || node === true) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(flatText).join("");
  if (React.isValidElement(node)) return flatText(node.props && node.props.children);
  return "";
};

// A block-level directive arrives inside the pipeline's `div.md-block`, which carries its name as
// `data-md-name` — that attribute is AUTHORITATIVE, and the only child descended into. Everything
// else is prose and is never searched for an attribute bag, because an inline chip inside a
// paragraph legitimately carries `attrs.ref` and descending would classify — and therefore delete —
// the whole paragraph. (Element TYPE is no help: `p` is rendered through the comment wrapper, so a
// body paragraph's type is a function, not the string "p".)
const EDGE_NAMES = new Set(["relation", "uses"]);

const edgeAttrsOf = (node, depth = 0) => {
  if (!React.isValidElement(node) || depth > 6) return null;
  const attrs = node.props && node.props.attrs;
  if (attrs && (typeof attrs.verb === "string" || typeof attrs.ref === "string")) return attrs;
  let found = null;
  React.Children.forEach(node.props && node.props.children, (k) => {
    if (!found) found = edgeAttrsOf(k, depth + 1);
  });
  return found;
};

const edgeOf = (child) => {
  if (!React.isValidElement(child)) return null;
  const named = String((child.props && child.props["data-md-name"]) || "");
  if (named) return EDGE_NAMES.has(named) ? edgeAttrsOf(child) : null;
  // A bare edge component, as a test (or a future caller) mounts one — its own bag, no descent.
  const own = child.props && child.props.attrs;
  return own && (typeof own.verb === "string" || typeof own.ref === "string") ? own : null;
};

// THE WHY IS A PARAGRAPH, FOUND BY WHAT IT SAYS. The grammar writes it as a bold-led `**Why:**`
// line inside the body; it is matched on the child's TEXT rather than its markup or its element
// type, so a Why carrying a code span or a link is still recognised and the comment wrapper around
// every paragraph cannot hide it. Its lead-in word is dropped, so the member row reads as a value
// instead of repeating its own key.
const WHY_RE = /^\s*why\b\s*:/i;
const isWhyParagraph = (child) => React.isValidElement(child) && WHY_RE.test(flatText(child));

const whyValue = (child) => {
  const kids = React.Children.toArray(child.props && child.props.children);
  if (!kids.length) return kids;
  const [lead, ...rest] = kids;
  if (React.isValidElement(lead) && /^\s*why\b\s*:?\s*$/i.test(flatText(lead))) return rest;
  if (typeof lead === "string") return [lead.replace(WHY_RE, "").replace(/^\s+/, ""), ...rest];
  return kids;
};

// ── the member row — name · type · value, in columns, the way a declaration lists its fields ─────
const Member = ({ name, type, note, value, unset, children }) => (
  <div className={`md-cva__m${unset ? " md-cva__m--unset" : ""}`}>
    <span className="md-cva__mkey" title={note || undefined}>
      {name}
    </span>
    <span className="md-cva__mtype">{type}</span>
    {value !== undefined ? (
      <span className="md-cva__mval">{value === null ? <span className="md-cva__nil">{MONO_UNSET}</span> : value}</span>
    ) : (
      <span className="md-cva__mval md-cva__mval--spacer" />
    )}
    {children ? <div className="md-cva__mblock">{children}</div> : null}
  </div>
);

// A provenance element is a DIALABLE ADDRESS — pressing it opens what it names, and a refusal is
// shown on the element that refused rather than swallowed.
const Address = ({ kind, value }) => (
  <button
    type="button"
    className={`md-cva__addr md-cva__addr--${kind}`}
    title={
      kind === "docs"
        ? `what documents it — a dialable corpus address; ${STALE_CAVEAT}`
        : "what decided it — a registered-document address"
    }
    onClick={async (e) => {
      const t = e.currentTarget;
      const r = await pressProvenance(kind, value);
      if (r && !r.ok) {
        t.title = r.refusal;
        t.classList.add("is-refused");
      }
    }}
  >
    {value}
  </button>
);

// ── the edge, as a member element that expands into its own declaration ──────────────────────────
const EdgeMember = ({ edge, index, open, onToggle }) => {
  const { attrs, node } = edge;
  const uses = typeof attrs.verb !== "string" || !String(attrs.verb).trim();
  const addr = String((uses ? attrs.ref : attrs.to) || "").trim();
  const verb = String(attrs.verb || "").trim() || "uses";
  const relationship = String(attrs.relationship || "").trim();
  const why = String(attrs.why || "").trim();

  // The refusal belongs to the shared component — render the original child so documentation
  // dressed as an edge says so in the one voice that says it.
  if (!isConceptAddress(addr)) return <div className="md-cva__edge md-cva__edge--refused">{node}</div>;

  return (
    <div className={`md-cva__edge${open ? " is-open" : ""}`}>
      <button type="button" className="md-cva__edgeHead" aria-expanded={open} onClick={onToggle}>
        <span className="md-cva__mi">[{index}]</span>
        <span className="md-cva__caret">{open ? "▾" : "▸"}</span>
        <span className="md-cva__verb">{verb}</span>
        <span className="md-cva__arrow">{"→"}</span>
        <span className="md-cva__target">{addr.replace(/^concept:/, "")}</span>
        {relationship ? <span className="md-cva__pred">{relationship}</span> : null}
      </button>
      {open ? (
        <div className="md-cva__edgeBody">
          {uses ? null : <Member name="verb" type="verb" value={verb} note="direction only — is-a up, has-part down, lateral verbs sideways" />}
          <Member
            name={uses ? "ref" : "to"}
            type="concept.address"
            value={addr}
            note="concept:<id> in this scope, or concept:<scope>:<id> across the ladder"
          />
          <Member
            name="relationship"
            type="string"
            value={relationship || null}
            unset={!relationship}
            note="the substance of the RELATING — never a restated definition of either endpoint"
          />
          <Member
            name="why"
            type="intent"
            value={why || null}
            unset={!why}
            note="optional, and only for the edge whose reason lives at NEITHER endpoint — zero of the 80 live relations carry one"
          />
        </div>
      ) : null}
    </div>
  );
};

// ── the thirteen members the model declares, in record order ─────────────────────────────────────
// Everything a concept HAS, whether this block carries it or not. `source` says where a value that
// is not on the tag would come from, so an unset member reads as "declared, not carried here"
// rather than as "does not exist".
const STORE_ONLY = "carried by the store record, not by the authored block";

const ConceptDeclaration = ({ attrs = {}, kind = "container", label = "", children }) => {
  const leaf = kind === "leaf";
  const id = String(attrs.id || "").trim();
  const name = String(label || attrs.label || "").trim();
  const sigName = id || name.toLowerCase().replace(/\s+/g, "-") || "concept";
  const docs = splitList(attrs.docs);
  const from = splitList(attrs.from);
  const aliases = splitList(attrs.aliases);
  const observations = splitList(attrs.observations);
  const rootRef = useRef(null);

  const [showUnset, setShowUnset] = useState(false);
  const [openEdges, setOpenEdges] = useState(() => []);

  // SCOPE IS INHERITED FROM THE ENCLOSING ONTOLOGY, and it is populated 52/52 in the store while
  // appearing on no card — because the `<ontology scope=…>` container owns it, not the concept. The
  // container renders it one level up, so it is read from there and shown as an INHERITED member
  // (the declaration language already has a word for that).
  //
  // ON MOUNT ONLY, and that is not a shortcut: the container's header is committed in the same
  // commit as this block, and switching the variation swaps the component TYPE — which remounts.
  // A scope that changed without a remount is not a state this surface can be in.
  const [inherited, setInherited] = useState("");
  useLayoutEffect(() => {
    const host = rootRef.current;
    const found = host
      ? String(host.closest(".md-ontology")?.querySelector(".md-ontology__scope")?.textContent || "").trim()
      : "";
    setInherited((prev) => (prev === found ? prev : found));
  }, []);

  // Partition the children: edges become members, the Why becomes a member, the rest is the body.
  const { prose, relations, usesRefs, why } = useMemo(() => {
    const out = { prose: [], relations: [], usesRefs: [], why: null };
    if (leaf) return out;
    React.Children.toArray(children).forEach((child, i) => {
      const bag = edgeOf(child);
      if (bag) {
        const rec = { attrs: bag, node: child, key: `e${i}` };
        if (typeof bag.verb === "string" && String(bag.verb).trim()) out.relations.push(rec);
        else out.usesRefs.push(rec);
        return;
      }
      if (!out.why && isWhyParagraph(child)) {
        out.why = whyValue(child);
        return;
      }
      out.prose.push(child);
    });
    return out;
  }, [children, leaf]);

  const scope = String(attrs.scope || "").trim();
  const bases = relations.filter((r) => String(r.attrs.verb).trim() === "is-a").map((r) => String(r.attrs.to || "").replace(/^concept:/, ""));

  // Every attribute the author wrote that the model does NOT declare is still shown — a declaration
  // that quietly dropped an attribute would be the exact failure this surface exists to end.
  const DECLARED = new Set(["id", "scope", "label", "docs", "from", "aliases", "observations", "at", "home", "why", "body"]);
  const extras = Object.keys(attrs).filter((k) => !DECLARED.has(k) && String(attrs[k] ?? "").trim());

  const at = String(attrs.at || "").trim();
  const home = String(attrs.home || "").trim();
  const edgeKeys = [...relations, ...usesRefs].map((e) => e.key);
  const isOpen = (k) => openEdges.includes(k);
  const toggleEdge = (k) => setOpenEdges((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]));
  const everything = showUnset && edgeKeys.every((k) => openEdges.includes(k));
  const toggleAll = () => {
    setShowUnset(!everything);
    setOpenEdges(everything ? [] : edgeKeys);
  };

  const arrayMember = (key, type, list, render, note) => ({
    key,
    unset: !list.length,
    note,
    node: (
      <Member key={key} name={key} type={`${type}[${list.length}]`} note={note} unset={!list.length} value={list.length ? undefined : null}>
        {list.length ? <div className="md-cva__list">{list.map(render)}</div> : null}
      </Member>
    ),
  });

  const members = [
    {
      key: "scope",
      unset: !scope && !inherited,
      node: (
        <Member
          key="scope"
          name="scope"
          type="scope"
          note="where on the ladder — system · project:<code> · agent:<slot> · document"
          unset={!scope && !inherited}
          value={
            scope || inherited ? (
              <>
                <span className="md-cva__lit">{scope || inherited}</span>
                {!scope && inherited ? (
                  <span className="md-cva__from" title="inherited from the enclosing <ontology scope=…>">
                    {"⤴"} inherited
                  </span>
                ) : null}
              </>
            ) : null
          }
        />
      ),
    },
    {
      key: "label",
      unset: !name,
      node: (
        <Member
          key="label"
          name="label"
          type="string"
          note="the human name — it goes the opposite way from the id by design"
          unset={!name}
          value={name ? <span className="md-cva__str">{`"${name}"`}</span> : null}
        />
      ),
    },
    {
      key: "body",
      unset: !prose.length,
      node: (
        <Member key="body" name="body" type="prose" note="what the thing IS — substantive prose a stranger can use" unset={!prose.length} value={prose.length ? undefined : null}>
          {prose.length ? <div className="md-cva__prose">{prose}</div> : null}
        </Member>
      ),
    },
    {
      key: "why",
      unset: !why,
      node: (
        <Member key="why" name="why" type="intent" note="operational intent — when to reach for it, and what goes wrong without it" unset={!why} value={why ? undefined : null}>
          {why ? <div className="md-cva__prose md-cva__prose--why">{why}</div> : null}
        </Member>
      ),
    },
    arrayMember(
      "docs",
      "corpus.address",
      docs,
      (d, i) => (
        <div className="md-cva__el" key={d}>
          <span className="md-cva__mi">[{i}]</span>
          <Address kind="docs" value={d} />
        </div>
      ),
      "WHAT DOCUMENTS IT — dialable corpus addresses; a field, never an edge"
    ),
    arrayMember(
      "from",
      "document.ref",
      from,
      (f, i) => (
        <div className="md-cva__el" key={f}>
          <span className="md-cva__mi">[{i}]</span>
          <Address kind="from" value={f} />
        </div>
      ),
      "WHAT DECIDED IT — registered-document addresses; a field, never an edge"
    ),
    arrayMember(
      "relations",
      "relation",
      relations,
      (e, i) => <EdgeMember key={e.key} edge={e} index={i} open={isOpen(e.key)} onToggle={() => toggleEdge(e.key)} />,
      "typed edges, concept-to-concept only — each one a thing with its own attributes"
    ),
    arrayMember(
      "uses",
      "reference",
      usesRefs,
      (e, i) => <EdgeMember key={e.key} edge={e} index={i} open={isOpen(e.key)} onToggle={() => toggleEdge(e.key)} />,
      "the UNTYPED reference — weaker than a relation, stronger than a bare mention"
    ),
    arrayMember(
      "aliases",
      "string",
      aliases,
      (a, i) => (
        <div className="md-cva__el" key={a}>
          <span className="md-cva__mi">[{i}]</span>
          <span className="md-cva__str">{`"${a}"`}</span>
        </div>
      ),
      "the other ways somebody asks for this thing — populated 0 of 52, because nothing showed it existed"
    ),
    arrayMember(
      "observations",
      "note.id",
      observations,
      (o, i) => (
        <div className="md-cva__el" key={o}>
          <span className="md-cva__mi">[{i}]</span>
          <code className="md-cva__lit">{o}</code>
        </div>
      ),
      `what has been filed against it — ${STORE_ONLY}`
    ),
    {
      key: "at",
      unset: !at,
      node: <Member key="at" name="at" type="timestamp" note={`when it was last written — ${STORE_ONLY}`} unset={!at} value={at ? <span className="md-cva__lit">{at}</span> : null} />,
    },
    {
      key: "home",
      unset: !home,
      node: <Member key="home" name="home" type="source" note={`the document that owns it — ${STORE_ONLY}`} unset={!home} value={home ? <span className="md-cva__lit">{home}</span> : null} />,
    },
    ...extras.map((k) => ({
      key: k,
      unset: false,
      node: (
        <Member
          key={k}
          name={k}
          type="string"
          note="written on this block, and NOT a member the model declares"
          value={<span className="md-cva__str">{`"${String(attrs[k])}"`}</span>}
        />
      ),
    })),
  ];

  const set = members.filter((m) => !m.unset);
  const unset = members.filter((m) => m.unset);

  return (
    <section className="md-cva" ref={rootRef} data-concept={id || undefined}>
      <div className="md-cva__sig">
        <span className="md-cva__kw">concept</span>
        <span className="md-cva__name">{sigName}</span>
        {bases.length ? (
          <span className="md-cva__ext">
            <span className="md-cva__op">:</span>
            {bases.map((b, i) => (
              <span className="md-cva__base" key={b} title="an is-a edge — its substance is the relations member below">
                {i ? ", " : ""}
                {b}
              </span>
            ))}
          </span>
        ) : null}
        <span className="md-cva__op md-cva__op--brace">{"{"}</span>
        <button
          type="button"
          className="md-cva__all"
          aria-expanded={everything}
          title="every member the model declares, and every edge's own attributes"
          onClick={toggleAll}
        >
          {everything ? "collapse" : "expand all"}
        </button>
      </div>

      <div className="md-cva__members">{set.map((m) => m.node)}</div>

      {unset.length ? (
        <div className="md-cva__rest">
          <button type="button" className="md-cva__more" aria-expanded={showUnset} onClick={() => setShowUnset((v) => !v)}>
            <span className="md-cva__caret">{showUnset ? "▾" : "▸"}</span>
            {showUnset ? "hide" : "declared, unset"}
            <span className="md-cva__count">{unset.length}</span>
          </button>
          {showUnset ? <div className="md-cva__members md-cva__members--unset">{unset.map((m) => m.node)}</div> : null}
        </div>
      ) : null}

      <div className="md-cva__sig md-cva__sig--close">
        <span className="md-cva__op md-cva__op--brace">{"}"}</span>
      </div>
    </section>
  );
};

// OPTIONAL CONTAINER SKIN — the scope ladder's level and `derived=`'s projection are honesty rules
// the container owes whatever the variation (Ontology.js draws them too); in this variation's
// language the container is the NAMESPACE the declarations sit in.
export const OntologySkinA = ({ attrs = {}, label = "", children }) => {
  const scope = String(attrs.scope || "").trim();
  const heading = String(label || attrs.label || "ontology").trim();
  const derived = String(attrs.derived || "").trim();
  return (
    <section className={`md-cva-ns${derived ? " md-cva-ns--derived" : ""}`}>
      <div className="md-cva-ns__sig">
        <span className="md-cva__kw">ontology</span>
        {scope ? <code className="md-cva-ns__scope">{scope}</code> : null}
        <span className="md-cva-ns__label">{heading}</span>
        {derived ? (
          <span className="md-cva-ns__derived" title="projected — regenerated from its source, hand-written by nobody">
            projected from <code>{derived}</code>
          </span>
        ) : null}
      </div>
      <div className="md-cva-ns__body">{children}</div>
    </section>
  );
};

registerConceptVariant("A", ConceptDeclaration);

export default ConceptDeclaration;
