import React, { useCallback, useMemo, useRef, useState } from "react";
import { registerConceptVariant, splitList } from "./Concept";
import Relation, { isConceptAddress } from "./Relation";
import Uses from "./Uses";
import { pressProvenance, STALE_CAVEAT } from "./provenanceChips";
import "./conceptVariantC.scss";

// VARIATION C — THE NODE. Not a card: a position in a graph, drawn as one.
//
// The reading that makes this different from A and B: the grammar already says what the geometry
// is, and every card throws it away. `verb=` carries ONLY DIRECTION — `is-a` up, `has-part` down,
// lateral verbs sideways (the-concept-grammar.md, "What a relation is"). A card renders that as a
// list of sentences in authored order, which is the one arrangement that destroys it. Here the
// direction IS the position: kinship rises above the hub, parts hang below it, lateral ties flank
// it, and every edge is a drawn wire rather than a row of text. Reading the block tells you where
// the concept sits before you have read a word.
//
// SECOND LEVEL — AN EDGE HAS ATTRIBUTES OF ITS OWN. A relation is four fields (`verb`, `to`,
// `relationship`, `why`), not a line; `uses` is two (`ref`, `relationship`). Nothing has ever drawn
// the edge's own `why`, which is exactly why none of the 80 live relations carries one — a field
// nothing renders is a field nobody writes. So every node OPENS: press it and the edge's whole
// field set unfolds under the map, unwritten fields included and named as unwritten, because the
// point is what CAN be said here, not only what happens to be said today.
//
// THIRD LEVEL — THE RECORD. The hub opens the concept's own 13 fields (`id` `scope` `label` `body`
// `why` `at` `home` `docs` `from` `relations` `uses` `aliases` `observations`) with a state on
// each: written, unwritten, or held elsewhere — `at` is stamped on save, `scope` is worn by the
// ontology container, `observations` accrue on the store side. A reader can see the shape of the
// whole record from one block, not just the parts this document filled in.
//
// NOTHING STOPS SHOWING. The definition prose and the Why stay permanently visible below the map
// (they are the definition — hiding them behind a press would be the one unforgivable move), the
// relationship text the old rows carried is on every edge panel, and `every edge` unfolds the lot
// at once for the reader who wants the exhaustive view the rows used to give.
//
// WHAT THIS FILE DOES NOT REIMPLEMENT: the refusal. A `to=`/`ref=` that is not a concept address is
// NOT drawn as geometry — it keeps its own already-rendered row from Relation.js/Uses.js and is
// shown under the map as refused. One refusal rule, in the one file that owns it.

// ── the address grammar, read for position ──────────────────────────────────────────────────────
// `concept:<id>` in this scope, `concept:<scope>:<id>` across the ladder — the last segment is the
// id, everything between is the scope (`concept:project:systemlynx:client` → client @ project:systemlynx).
export const parseAddress = (addr) => {
  const address = String(addr || "").trim();
  const parts = address.replace(/^concept:/, "").split(":");
  const id = parts.pop() || "";
  return { address, id, scope: parts.join(":") };
};

// `verb=` carries only direction. Up-verbs and the one down-verb are closed sets the grammar names;
// everything else is lateral by definition, which is why the fallback is `side` and not a refusal.
export const direction = (verb) => {
  const v = String(verb || "").trim().toLowerCase();
  if (v === "is-a" || v === "kind-of") return "up";
  if (v === "has-part") return "down";
  return "side";
};

// ── the map's unit system ───────────────────────────────────────────────────────────────────────
// Abstract user units, laid out deterministically — no DOM measurement, so the drawing is the same
// in a 300px pane, a jsdom test and a full-width document. The svg scales uniformly from its
// viewBox; nothing here reads an element's size.
const NODE_H = 23;
const ROW_GAP = 17;
const COL_GAP = 18;
const CH = 6.05; // monospace advance at the node's 10px
const BASE_W = 352;

const nodeWidth = (text) => Math.max(48, Math.round(String(text).length * CH + 22));

// Greedy row packing — a concept with nine parts wraps into rows instead of running off the sheet.
const packRows = (list, maxW) => {
  const rows = [];
  let row = [];
  let w = 0;
  list.forEach((e) => {
    const nw = nodeWidth(e.target.id);
    if (row.length && w + COL_GAP + nw > maxW) {
      rows.push({ items: row, w });
      row = [];
      w = 0;
    }
    w += (row.length ? COL_GAP : 0) + nw;
    row.push({ e, w: nw });
  });
  if (row.length) rows.push({ items: row, w });
  return rows;
};

// THE LAYOUT. Pure: edges in, coordinates out — exported because the geometry is the claim this
// variation makes, so it is checkable without rendering anything.
export function layoutGraph(edges, hub) {
  const ups = edges.filter((e) => e.dir === "up");
  const downs = edges.filter((e) => e.dir === "down");
  const sides = edges.filter((e) => e.dir === "side");
  // Laterals alternate right/left so a single one does not leave the hub lopsided and six balance.
  const right = sides.filter((_, i) => i % 2 === 0);
  const left = sides.filter((_, i) => i % 2 === 1);

  const hubW = Math.max(146, Math.round(Math.max(String(hub.label).length * 7.7, String(hub.id).length * 6.4) + 38));
  const hubH = hub.id && hub.id !== hub.label ? 48 : 38;
  const colW = (list) => (list.length ? Math.max(...list.map((e) => nodeWidth(e.target.id))) : 0);
  const leftW = colW(left);
  const rightW = colW(right);

  const bandW = hubW + (leftW ? leftW + COL_GAP : 0) + (rightW ? rightW + COL_GAP : 0);
  const W = Math.max(BASE_W, bandW, ...edges.map((e) => nodeWidth(e.target.id)));

  // The band — left column, hub, right column — is centred in the sheet, and the HUB'S OWN centre
  // comes out of that, never from W/2: a wide lateral on one side only would otherwise slide the
  // hub into it (measured on `client`, whose 143-wide `namespace-addressing` sat on top of it).
  const bandStart = (W - bandW) / 2;
  const hubX = bandStart + (leftW ? leftW + COL_GAP : 0) + hubW / 2;

  const upRows = packRows(ups, W);
  const downRows = packRows(downs, W);
  const nodes = [];

  let y = 0;
  // Tiers hang off the hub's axis, not the sheet's, so the fan of wires stays symmetric — clamped
  // so a row wider than the offset still fits on the sheet.
  const layRows = (rows) =>
    rows.forEach((row) => {
      let x = Math.max(0, Math.min(W - row.w, hubX - row.w / 2));
      row.items.forEach(({ e, w }) => {
        nodes.push({ ...e, x: Math.round(x + w / 2), y: Math.round(y + NODE_H / 2), w, h: NODE_H });
        x += w + COL_GAP;
      });
      y += NODE_H + ROW_GAP;
    });

  layRows(upRows);
  const bandTop = y;
  const slots = Math.max(left.length, right.length);
  const bandH = Math.max(hubH + 8, slots * NODE_H + Math.max(0, slots - 1) * 11);
  const cy = Math.round(bandTop + bandH / 2);

  const layColumn = (list, cx) =>
    list.forEach((e, i) => {
      const step = NODE_H + 11;
      const top = cy - ((list.length - 1) * step) / 2;
      nodes.push({ ...e, x: Math.round(cx), y: Math.round(top + i * step), w: nodeWidth(e.target.id), h: NODE_H });
    });
  layColumn(right, bandStart + bandW - rightW / 2);
  layColumn(left, bandStart + leftW / 2);

  y = bandTop + bandH;
  if (downRows.length) {
    y += ROW_GAP;
    layRows(downRows);
    y -= ROW_GAP;
  }

  const box = { x: Math.round(hubX), y: cy, w: hubW, h: hubH };
  // Every wire leaves the hub's EDGE on the side the direction says, and lands on the node's facing
  // edge — so the drawing reads as a connection and not as a line crossing a box.
  const wire = (n) => {
    if (n.dir === "up" || n.dir === "down") {
      const hy = n.dir === "up" ? box.y - box.h / 2 : box.y + box.h / 2;
      const ny = n.dir === "up" ? n.y + n.h / 2 : n.y - n.h / 2;
      const mid = (hy + ny) / 2;
      return `M ${box.x} ${hy} C ${box.x} ${mid} ${n.x} ${mid} ${n.x} ${ny}`;
    }
    const toRight = n.x > box.x;
    const hx = toRight ? box.x + box.w / 2 : box.x - box.w / 2;
    const nx = toRight ? n.x - n.w / 2 : n.x + n.w / 2;
    const mid = (hx + nx) / 2;
    return `M ${hx} ${box.y} C ${mid} ${box.y} ${mid} ${n.y} ${nx} ${n.y}`;
  };

  return {
    width: Math.round(W),
    height: Math.round(Math.max(y, bandTop + bandH)),
    hub: box,
    nodes: nodes.map((n) => ({ ...n, d: wire(n) })),
    tally: { up: ups.length, down: downs.length, side: sides.length },
  };
}

// ── reading the children ────────────────────────────────────────────────────────────────────────
// Edges arrive as RENDERED CHILDREN, because the window converts `<relation …/>` to a `::relation`
// leaf directive before it renders (unfenced.js / tagGrammar) — so the attribute bag rides as JSON
// on the generic block element. Both shapes are read: the live one (`dname`/`dattrs`) and the
// component mounted directly, which is what a test does.
const blockOf = (child) => {
  if (!React.isValidElement(child)) return null;
  const p = child.props || {};
  if (typeof p.dname === "string" && p.dname) {
    let attrs = {};
    try {
      attrs = JSON.parse(p.dattrs || "{}") || {};
    } catch {
      attrs = {};
    }
    return { name: p.dname, attrs };
  }
  if (typeof p.name === "string" && p.name) return { name: p.name, attrs: p.attrs || {} };
  if (child.type === Relation) return { name: "relation", attrs: p.attrs || {} };
  if (child.type === Uses) return { name: "uses", attrs: p.attrs || {} };
  return null;
};

const toEdge = (name, attrs, address, i) => {
  const verb = name === "uses" ? "uses" : String(attrs.verb || "").trim() || "relates-to";
  return {
    i,
    name,
    verb,
    dir: direction(verb),
    target: parseAddress(address),
    relationship: String(attrs.relationship || "").trim(),
    why: String(attrs.why || "").trim(),
    weak: name === "uses",
  };
};

// Pull the edges OUT of the body and leave the prose behind. A valid edge becomes geometry; an
// invalid one keeps its own rendered refusal row untouched and is handed back for the refused strip.
export function harvest(children, edges, refused, depth = 0) {
  const kept = [];
  React.Children.toArray(children).forEach((child) => {
    const b = blockOf(child);
    if (b && (b.name === "relation" || b.name === "uses")) {
      const address = String((b.name === "relation" ? b.attrs.to : b.attrs.ref) || "").trim();
      if (isConceptAddress(address)) edges.push(toEdge(b.name, b.attrs, address, edges.length));
      else refused.push(child);
      return;
    }
    // Only plain DOM wrappers and fragments are descended into — never a component, whose children
    // are its own business. Two levels is every nesting the pipeline actually produces.
    const transparent = React.isValidElement(child) && (typeof child.type === "string" || child.type === React.Fragment);
    if (depth < 2 && transparent && child.props && child.props.children) {
      const inner = harvest(child.props.children, edges, refused, depth + 1);
      if (inner.length !== React.Children.count(child.props.children)) {
        if (inner.length) kept.push(React.cloneElement(child, {}, inner));
        return;
      }
    }
    kept.push(child);
  });
  return kept;
}

// The Why is found by its TEXT, not by element type — the grammar's own rule (a bold-led paragraph
// that says "Why") is stabler than whatever component the markdown renderer used for a paragraph.
export const textOf = (node) => {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (React.isValidElement(node)) return textOf(node.props && node.props.children);
  return "";
};
const isWhy = (child) => React.isValidElement(child) && /^why\b/i.test(textOf(child).trim());

// ── the field row — one for every attribute, present or not ─────────────────────────────────────
// `state` is the honest part: written · unwritten (the field exists here and is empty) · elsewhere
// (the field is real but this block is not where it lives). An empty row is information.
const Field = ({ name, state, note, children }) => (
  <div className={`md-cvc-field is-${state}`} data-field={name}>
    <span className="md-cvc-field-key">{name}</span>
    <span className="md-cvc-field-val">
      {children}
      {note ? <em className="md-cvc-field-note">{note}</em> : null}
    </span>
  </div>
);

const Empty = ({ what }) => <span className="md-cvc-empty">unwritten — {what}</span>;

const ProvButton = ({ kind, addr }) => (
  <button
    type="button"
    className={`md-cvc-addr md-cvc-addr--${kind}`}
    title={
      kind === "docs"
        ? `what documents it — a dialable corpus address; ${STALE_CAVEAT}`
        : "what decided it — a registered-document address"
    }
    onClick={async (e) => {
      const t = e.currentTarget;
      const r = await pressProvenance(kind, addr);
      if (r && !r.ok) {
        t.title = r.refusal;
        t.classList.add("is-refused");
      }
    }}
  >
    {addr}
  </button>
);

// ── the edge panel — the second level, an edge's own four fields ────────────────────────────────
const EdgePanel = ({ edge, subject, onJump, jumped }) => (
  <div className={`md-cvc-panel md-cvc-panel--${edge.dir}`} data-edge={edge.target.id}>
    <p className="md-cvc-sentence">
      <span className="md-cvc-sentence-subject">{subject}</span>
      <span className="md-cvc-sentence-verb"> {edge.verb.replace(/-/g, " ")} </span>
      <span className="md-cvc-sentence-object">{edge.target.id}</span>
    </p>
    <Field name="verb" state="written" note={`direction: ${edge.dir === "side" ? "lateral" : edge.dir}`}>
      <code>{edge.verb}</code>
    </Field>
    <Field
      name={edge.name === "uses" ? "ref" : "to"}
      state="written"
      note={edge.target.scope ? `scope-qualified — the sibling hop into ${edge.target.scope}` : "resolves in this scope"}
    >
      <button type="button" className="md-cvc-addr md-cvc-addr--edge" onClick={() => onJump(edge)}>
        {edge.target.address}
      </button>
      {jumped && jumped.id === edge.target.id && jumped.refusal ? (
        <em className="md-cvc-refusal">{jumped.refusal}</em>
      ) : null}
    </Field>
    <Field name="relationship" state={edge.relationship ? "written" : "unwritten"}>
      {edge.relationship ? edge.relationship : <Empty what="the substance of the relating, said about neither endpoint" />}
    </Field>
    {edge.name === "uses" ? null : (
      <Field
        name="why"
        state={edge.why ? "written" : "unwritten"}
        note={edge.why ? null : "optional — only for the reason that lives at neither endpoint"}
      >
        {edge.why ? edge.why : <Empty what="no reason recorded on this edge" />}
      </Field>
    )}
  </div>
);

// ── the record panel — the third level, the concept's whole field set ───────────────────────────
const RecordPanel = ({ id, label, scope, attrs, docs, from, edges, hasBody, why }) => {
  const relations = edges.filter((e) => e.name === "relation");
  const uses = edges.filter((e) => e.name === "uses");
  const at = String(attrs.at || "").trim();
  const home = String(attrs.home || "").trim();
  const aliases = splitList(attrs.aliases);
  return (
    <div className="md-cvc-panel md-cvc-panel--record">
      <p className="md-cvc-sentence">
        <span className="md-cvc-sentence-subject">{label}</span>
        <span className="md-cvc-sentence-verb"> the record </span>
        <span className="md-cvc-sentence-object">13 fields</span>
      </p>
      <Field name="id" state={id ? "written" : "unwritten"} note="the address within its scope — a store key, never prose">
        {id ? <code>{id}</code> : <Empty what="no address" />}
      </Field>
      <Field
        name="scope"
        state={scope ? "written" : "elsewhere"}
        note={scope ? null : "worn by the ontology container this concept sits in"}
      >
        {scope ? <code>{scope}</code> : null}
      </Field>
      <Field name="label" state={label ? "written" : "unwritten"}>
        {label}
      </Field>
      <Field name="body" state={hasBody ? "written" : "unwritten"} note={hasBody ? "below, at full reading size" : null}>
        {hasBody ? null : <Empty what="a concept with no body is a drawer, not a concept" />}
      </Field>
      <Field name="why" state={why ? "written" : "unwritten"} note={why ? "below, on its own rail" : null}>
        {why ? null : <Empty what="no operational intent recorded" />}
      </Field>
      <Field name="at" state={at ? "written" : "elsewhere"} note={at ? null : "stamped by the store when the concept is saved"}>
        {at ? <code>{at}</code> : null}
      </Field>
      <Field name="home" state={home ? "written" : "elsewhere"} note={home ? null : "the document this block is written in"}>
        {home ? <code>{home}</code> : null}
      </Field>
      <Field name="docs" state={docs.length ? "written" : "unwritten"} note="a FIELD, never an edge — the handbook is not a node">
        {docs.length ? docs.map((d) => <ProvButton key={d} kind="docs" addr={d} />) : <Empty what="nothing documents it" />}
      </Field>
      <Field name="from" state={from.length ? "written" : "unwritten"} note="a FIELD, never an edge — the decision record is not a node">
        {from.length ? from.map((f) => <ProvButton key={f} kind="from" addr={f} />) : <Empty what="no decision recorded" />}
      </Field>
      <Field name="relations" state={relations.length ? "written" : "unwritten"} note={relations.length ? "drawn above — press one to open its fields" : null}>
        {relations.length ? `${relations.length} — ${relations.map((e) => e.verb).join(", ")}` : <Empty what="an island in the graph" />}
      </Field>
      <Field name="uses" state={uses.length ? "written" : "unwritten"} note="the untyped reference — weaker than a relation, stronger than a mention">
        {uses.length ? `${uses.length}` : <Empty what="nothing pointed at loosely" />}
      </Field>
      <Field name="aliases" state={aliases.length ? "written" : "unwritten"}>
        {aliases.length ? aliases.map((a) => <code key={a}>{a}</code>) : <Empty what="no other name resolves to this one" />}
      </Field>
      <Field name="observations" state="elsewhere" note="notes filed against this concept — they accrue on the store side, not in the document">
        {null}
      </Field>
    </div>
  );
};

const ConceptVariantC = ({ attrs = {}, kind = "container", label = "", children }) => {
  const id = String(attrs.id || "").trim();
  const heading = String(label || attrs.label || id || "concept").trim();
  const scope = String(attrs.scope || "").trim();
  const docs = splitList(attrs.docs);
  const from = splitList(attrs.from);
  const leaf = kind === "leaf";

  const [open, setOpen] = useState(null); // null | "all" | { kind: "edge" | "record", i }
  const [hot, setHot] = useState(null);
  const [jumped, setJumped] = useState(null);
  const rootRef = useRef(null);
  const flash = useRef(null);

  const { body, edges, refused, why } = useMemo(() => {
    const es = [];
    const rs = [];
    const kept = leaf ? [] : harvest(children, es, rs);
    // The Why is elevated IN PLACE — wrapped where the author put it, so authored order survives.
    const prose = kept.map((child, n) =>
      isWhy(child) ? (
        <div key={child.key || `why${n}`} className="md-cvc-why">
          {child}
        </div>
      ) : (
        child
      ),
    );
    return { body: prose, edges: es, refused: rs, why: kept.some(isWhy) };
  }, [children, leaf]);

  const plan = useMemo(() => layoutGraph(edges, { label: heading, id }), [edges, heading, id]);

  // THE MAP IS NAVIGABLE. Every concept in an ontology renders as its own block on the same page,
  // so an edge's target usually EXISTS in the document — pressing the address scrolls to it and
  // flashes it. When it does not (a sibling-hop into another project, a concept defined elsewhere),
  // that is said out loud rather than swallowed as a dead press.
  const onJump = useCallback((edge) => {
    const target = edge.target.id;
    const safe = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(target) : target;
    const el =
      typeof document !== "undefined" && document.querySelector ? document.querySelector(`[data-concept-id="${safe}"]`) : null;
    if (!el) {
      setJumped({ id: target, refusal: `not on this page — ${edge.target.address} is defined elsewhere` });
      return;
    }
    setJumped({ id: target, refusal: "" });
    if (el.scrollIntoView) el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.add("is-cvc-found");
    if (flash.current) clearTimeout(flash.current);
    flash.current = setTimeout(() => el.classList.remove("is-cvc-found"), 1400);
  }, []);

  const shown = hot != null ? edges[hot] : null;
  const panels =
    open === "all"
      ? edges
      : open && open.kind === "edge" && edges[open.i]
        ? [edges[open.i]]
        : [];

  return (
    <section
      className={`md-cvc${leaf ? " md-cvc--leaf" : ""}`}
      data-concept-id={id}
      data-degree={edges.length}
      ref={rootRef}
    >
      {/* The map scales uniformly from its viewBox and never grows past its natural size, so a wide
          document pane does not blow the node text up to headline weight. */}
      <div className="md-cvc-stage">
        <svg
          className="md-cvc-map"
          viewBox={`-2 -2 ${plan.width + 4} ${plan.height + 4}`}
          style={{ maxWidth: `${plan.width + 4}px` }}
          role="img"
          aria-label={`${heading} — ${edges.length} edges: ${plan.tally.up} up, ${plan.tally.down} down, ${plan.tally.side} lateral`}
        >
          <g className="md-cvc-wires">
            {plan.nodes.map((n, i) => (
              <path
                key={`w${n.target.id}-${i}`}
                className={`md-cvc-wire md-cvc-wire--${n.dir}${n.weak ? " md-cvc-wire--weak" : ""}${
                  hot === n.i || (open && open.kind === "edge" && open.i === n.i) ? " is-hot" : ""
                }`}
                d={n.d}
                pathLength="1"
                style={{ animationDelay: `${i * 70}ms` }}
              />
            ))}
          </g>

          <g
            className={`md-cvc-hub${open && open.kind === "record" ? " is-open" : ""}`}
            role="button"
            tabIndex={0}
            aria-label={`${heading} — open the record's 13 fields`}
            onClick={() => setOpen(open && open.kind === "record" ? null : { kind: "record" })}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setOpen(open && open.kind === "record" ? null : { kind: "record" });
              }
            }}
          >
            <rect
              className="md-cvc-hub-box"
              x={plan.hub.x - plan.hub.w / 2}
              y={plan.hub.y - plan.hub.h / 2}
              width={plan.hub.w}
              height={plan.hub.h}
              rx="7"
            />
            <text className="md-cvc-hub-label" x={plan.hub.x} y={plan.hub.y + (plan.hub.h > 40 ? -2 : 4)} textAnchor="middle">
              {heading}
            </text>
            {plan.hub.h > 40 ? (
              <text className="md-cvc-hub-id" x={plan.hub.x} y={plan.hub.y + 13} textAnchor="middle">
                {id}
              </text>
            ) : null}
          </g>

          {plan.nodes.map((n) => (
            <g
              key={`n${n.i}`}
              className={`md-cvc-node md-cvc-node--${n.dir}${n.weak ? " md-cvc-node--weak" : ""}${
                open && open.kind === "edge" && open.i === n.i ? " is-open" : ""
              }`}
              role="button"
              tabIndex={0}
              aria-label={`${n.verb} ${n.target.id} — open this edge's fields`}
              onMouseEnter={() => setHot(n.i)}
              onMouseLeave={() => setHot(null)}
              onFocus={() => setHot(n.i)}
              onBlur={() => setHot(null)}
              onClick={() => setOpen(open && open.kind === "edge" && open.i === n.i ? null : { kind: "edge", i: n.i })}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setOpen(open && open.kind === "edge" && open.i === n.i ? null : { kind: "edge", i: n.i });
                }
              }}
            >
              <rect
                className="md-cvc-node-box"
                x={n.x - n.w / 2}
                y={n.y - n.h / 2}
                width={n.w}
                height={n.h}
                rx="5"
              />
              <text className="md-cvc-node-text" x={n.x} y={n.y + 3.5} textAnchor="middle">
                {n.target.id}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* The sentence the grammar says an edge IS — read aloud on hover, so the map never costs the
          legibility the rows had. With nothing hovered it says the degree instead. */}
      <p className="md-cvc-readout" aria-live="polite">
        {shown ? (
          <>
            <span className="md-cvc-readout-edge">
              {heading} — {shown.verb.replace(/-/g, " ")} — {shown.target.id}
            </span>
            {shown.relationship ? <span className="md-cvc-readout-pred"> — {shown.relationship}</span> : null}
          </>
        ) : (
          <span className="md-cvc-readout-degree">
            {edges.length
              ? `degree ${edges.length} · ${plan.tally.up} up · ${plan.tally.down} down · ${plan.tally.side} lateral`
              : "degree 0 — nothing points out of this concept yet"}
          </span>
        )}
      </p>

      <div className="md-cvc-controls">
        <button
          type="button"
          className={`md-cvc-control${open && open.kind === "record" ? " is-on" : ""}`}
          onClick={() => setOpen(open && open.kind === "record" ? null : { kind: "record" })}
        >
          the record
        </button>
        {edges.length ? (
          <button
            type="button"
            className={`md-cvc-control${open === "all" ? " is-on" : ""}`}
            onClick={() => setOpen(open === "all" ? null : "all")}
          >
            every edge
          </button>
        ) : null}
      </div>

      {open && open.kind === "record" ? (
        <RecordPanel
          id={id}
          label={heading}
          scope={scope}
          attrs={attrs}
          docs={docs}
          from={from}
          edges={edges}
          hasBody={body.length > 0}
          why={why}
        />
      ) : null}

      {panels.map((e) => (
        <EdgePanel key={`p${e.i}`} edge={e} subject={heading} onJump={onJump} jumped={jumped} />
      ))}

      {/* THE DEFINITION NEVER HIDES. The map says where the concept sits; this says what it IS, at
          full reading size, exactly as authored. */}
      {body.length ? <div className="md-cvc-inscription">{body}</div> : null}

      {/* Provenance sits OUTSIDE the map on purpose — `docs=` and `from=` are fields, not edges
          (G-105), so drawing them as wires would teach the one thing the edge discipline forbids. */}
      {docs.length || from.length ? (
        <div className="md-cvc-prov">
          {docs.length ? (
            <div className="md-cvc-prov-row">
              <span className="md-cvc-prov-key">documented by</span>
              {docs.map((d) => (
                <ProvButton key={d} kind="docs" addr={d} />
              ))}
            </div>
          ) : null}
          {from.length ? (
            <div className="md-cvc-prov-row">
              <span className="md-cvc-prov-key">decided by</span>
              {from.map((f) => (
                <ProvButton key={f} kind="from" addr={f} />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* A refused edge keeps its OWN row — the refusal rule lives in Relation.js and a second copy
          here would be right for about a week. It is shown under the map, drawn as no geometry. */}
      {refused.length ? <div className="md-cvc-refused">{refused}</div> : null}
    </section>
  );
};

registerConceptVariant("C", ConceptVariantC);

export default ConceptVariantC;
