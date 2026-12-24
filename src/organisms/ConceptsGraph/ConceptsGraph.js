import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getAgent } from "../../utils/hub";
import { MAP_HUES } from "../Charts/hues";
import { buildGraph, matches, sentences } from "./graph";
import { constellation, ego } from "./layout";
import "./styles.scss";

// THE CONCEPTS, AS THE GRAPH THEY ARE (RFC-097's browser — variation G1).
//
// His ask was "a place where I could see all the concepts", and his correction about how:
// *"when it comes to the UI for viewing concepts, it's a graph, right? … think about it as a graph,
// to display it in a neat way."* So there is no list here and no detail pane beside one. There are
// two views of one graph and they are the same graph:
//
//  - THE CONSTELLATION — every concept at once, clustered by scope along the ladder, relaxed by
//    force. Density is handled by position, not by paging: scope gravity keeps a scope together,
//    the unconnected ones sit on their scope's RIM (hollow, in id order), and the filters take
//    whole verbs or whole scopes out of the picture without moving anything that stays.
//  - THE EGO RING — press a concept and it OPENS WHERE IT IS. The node becomes a readable block at
//    the centre of its own neighbourhood, its edges fan out by direction (what it is a kind of
//    above, what it is made of below, the lateral verbs to the sides), and every neighbour is a
//    press away. That is the walk: the trail across the top is where you have been, Esc is back out
//    to everything.
//
// IT WRITES NOTHING. RFC-097 says so twice and the door it reads is read-only by construction —
// `Agent.concepts` over the shell's registry. There is no save path in this file to misuse.

// The ladder in colour: one hue per scope, taken from the app's shared map palette rather than a
// private one, so a scope reads the same here as a service does on the topology graph.
const hueFor = (scopes, name) => MAP_HUES[Math.max(0, scopes.findIndex((s) => s.name === name)) % MAP_HUES.length];

// RADIUS IS DEGREE, in the layout's world units (see layout.js on why those are what they are). A
// hub reads as a hub without anyone counting its edges, and a rim node is small without being lost.
const NODE_R = (n) => (n.kind === "concept" ? 15 + Math.min(24, n.degree * 2.4) : 11);

// The opened concept, in world units — a node grown into something readable.
const CARD_W = 760;
const CARD_H = 320;

const fmtAt = (at) => {
  const t = Number(at);
  if (!t) return "";
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" });
};

const addressOf = (n) => `concept:${n.scope}:${n.id}`;

// A LABEL ON THE CANVAS IS CUT; A LABEL IN THE OPENED CONCEPT IS NOT. Most are two or three words,
// and then the live registry turns out to hold one whose label is an entire sentence — drawn in
// full it wrote itself across four of its neighbours. The whole name is still one hover away in the
// readout, and intact everywhere it is read rather than plotted.
const CUT = 24;
const short = (s) => (String(s).length > CUT ? `${String(s).slice(0, CUT - 1)}…` : String(s));

const FIELD_ROWS = 4;

// A field that EXISTS AND IS EMPTY has to look different from a field the surface does not show —
// the door ships `fields` for exactly this reason, so the opened concept prints every one of them
// and says "—" where there is nothing.
function Field({ name, value }) {
  const list = Array.isArray(value) ? value : value === null || value === undefined || value === "" ? [] : [value];
  // ONE FIELD MUST NOT EAT THE OTHERS. The Client concept carries seven aliases, and printed in
  // full they pushed every other field and the whole walk out of the card. The rest are in the
  // row's tooltip, and the count says they exist.
  const head = list.slice(0, FIELD_ROWS);
  const rest = list.length - head.length;
  return (
    <div className={`cg-field${list.length ? "" : " cg-field--empty"}`} title={list.length ? list.join("\n") : undefined}>
      <span className="cg-field__name">{name}</span>
      <span className="cg-field__value">
        {list.length ? head.map((v, i) => <span key={i} className="cg-field__item">{String(v)}</span>) : "—"}
        {rest > 0 ? <span className="cg-field__more">+{rest} more</span> : null}
      </span>
    </div>
  );
}

export default function ConceptsGraph() {
  const [load, setLoad] = useState({ state: "loading", payload: null, error: "" });
  const [focus, setFocus] = useState(null);
  const [trail, setTrail] = useState([]);
  const [q, setQ] = useState("");
  const [offScopes, setOffScopes] = useState(() => new Set());
  const [offVerbs, setOffVerbs] = useState(() => new Set());
  const [hover, setHover] = useState(null);
  const [cam, setCam] = useState({ k: 1, x: 0, y: 0 });
  const svgRef = useRef(null);
  const dragRef = useRef(null);

  useEffect(() => {
    let dead = false;
    const agent = getAgent();
    if (!agent || typeof agent.concepts !== "function") {
      setLoad({ state: "absent", payload: null, error: "" });
      return () => { dead = true; };
    }
    Promise.resolve(agent.concepts({}))
      .then((payload) => {
        if (dead) return;
        setLoad({ state: "ok", payload: payload || null, error: "" });
      })
      .catch((e) => {
        if (!dead) setLoad({ state: "failed", payload: null, error: String((e && e.message) || e) });
      });
    return () => { dead = true; };
  }, []);

  const graph = useMemo(() => buildGraph(load.payload || {}), [load.payload]);

  // THE LAYOUT IS COMPUTED OVER THE WHOLE GRAPH, NEVER OVER THE FILTERED ONE. Hiding a scope must
  // not re-arrange the concepts that stay — a map that re-draws itself whenever you look away from
  // part of it cannot be learned, and learning it is the point.
  const sky = useMemo(() => (graph.nodes.length ? constellation(graph) : null), [graph]);
  const ring = useMemo(() => (focus && graph.byKey.has(focus) ? ego(graph, focus) : null), [graph, focus]);

  // Memoized because it feeds a useCallback: a fresh Map on every render would rebuild the edge
  // list on every render with it.
  const placed = useMemo(() => (ring ? ring.positions : (sky && sky.positions) || new Map()), [ring, sky]);
  const bounds = (ring || sky || {}).bounds || { x: -400, y: -300, w: 800, h: 600 };

  const shown = useCallback(
    (key) => {
      const n = graph.byKey.get(key);
      return !!n && placed.has(key) && !offScopes.has(n.scope);
    },
    [graph, placed, offScopes],
  );

  const edges = useMemo(
    () => graph.edges.filter((e) => shown(e.source) && shown(e.target) && !offVerbs.has(e.verb)),
    [graph, shown, offVerbs],
  );

  const lit = useMemo(() => {
    // What the hover is holding: the hovered node and everything one edge away from it.
    if (!hover) return null;
    const near = new Set([hover]);
    graph.edges.forEach((e) => {
      if (e.source === hover) near.add(e.target);
      if (e.target === hover) near.add(e.source);
    });
    return near;
  }, [graph, hover]);

  const walk = (key) => {
    if (!key || !graph.byKey.has(key)) return;
    setTrail((t) => (focus && focus !== key ? [...t, focus] : t));
    setFocus(key);
    setCam({ k: 1, x: 0, y: 0 });
  };
  const back = () => {
    setTrail((t) => {
      const next = [...t];
      const prev = next.pop();
      setFocus(prev || null);
      return next;
    });
    setCam({ k: 1, x: 0, y: 0 });
  };
  const outward = () => {
    setFocus(null);
    setTrail([]);
    setCam({ k: 1, x: 0, y: 0 });
  };

  // ── camera ─────────────────────────────────────────────────────────────────────────────────
  // Wheel zoom has to preventDefault, which React's synthetic handler cannot promise, so the
  // listener is attached by hand and non-passive.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return undefined;
    const onWheel = (ev) => {
      // THE OPENED CONCEPT SCROLLS, THE CANVAS ZOOMS. The card is a real scrollable box inside the
      // drawing, so a wheel over it belongs to it — swallowing that into a zoom makes the body of a
      // long concept unreachable.
      if (ev.target && ev.target.closest && ev.target.closest(".cg-open__card")) return;
      ev.preventDefault();
      const r = el.getBoundingClientRect();
      const s = r.width && r.height ? Math.min(r.width / bounds.w, r.height / bounds.h) : 1;
      const ox = (r.width - bounds.w * s) / 2;
      const oy = (r.height - bounds.h * s) / 2;
      const cx = s ? bounds.x + (ev.clientX - r.left - ox) / s : 0;
      const cy = s ? bounds.y + (ev.clientY - r.top - oy) / s : 0;
      setCam((c) => {
        const k = Math.max(0.35, Math.min(5, c.k * (ev.deltaY < 0 ? 1.12 : 1 / 1.12)));
        const ratio = k / c.k;
        return { k, x: cx - (cx - c.x) * ratio, y: cy - (cy - c.y) * ratio };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [bounds.w, bounds.h, bounds.x, bounds.y]);

  const onDown = (ev) => {
    if (ev.target.closest && ev.target.closest(".cg-node")) return;
    dragRef.current = { x: ev.clientX, y: ev.clientY, cam };
  };
  const onMove = (ev) => {
    const d = dragRef.current;
    if (!d) return;
    const el = svgRef.current;
    const r = el ? el.getBoundingClientRect() : { width: 0, height: 0 };
    const s = r.width && r.height ? Math.min(r.width / bounds.w, r.height / bounds.h) : 1;
    setCam({ k: d.cam.k, x: d.cam.x + (ev.clientX - d.x) / s, y: d.cam.y + (ev.clientY - d.y) / s });
  };
  const onUp = () => {
    dragRef.current = null;
  };

  useEffect(() => {
    const onKey = (ev) => {
      if (ev.key === "Escape") outward();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ── the states that are not a graph ────────────────────────────────────────────────────────
  if (load.state === "loading") return <div className="cg cg--msg">reading the concept registry…</div>;
  if (load.state === "absent")
    return (
      <div className="cg cg--msg">
        <strong>No concepts door on this hub.</strong>
        <p>`Agent.concepts` is not served here, so there is nothing to draw. Restart the hub if it was just added.</p>
      </div>
    );
  if (load.state === "failed")
    return (
      <div className="cg cg--msg cg--bad">
        <strong>The concepts door answered with an error.</strong>
        <p>{load.error}</p>
      </div>
    );
  // UNREADABLE IS NOT EMPTY, and the door says which it is. A registry that could not be READ
  // rendered as "no concepts yet" is a surface lying about the one thing it exists to report.
  if (!graph.reachable)
    return (
      <div className="cg cg--msg cg--bad">
        <strong>The concept registry could not be read.</strong>
        <p>
          This is not an empty registry — the file itself did not answer{graph.file ? ":" : "."}
          {graph.file ? <code>{graph.file}</code> : null}
        </p>
      </div>
    );
  if (!graph.nodes.length)
    return (
      <div className="cg cg--msg">
        <strong>The registry is readable and empty.</strong>
        <p>No concept has been registered yet. The first ontology pressed into a document lands here.</p>
      </div>
    );

  const focused = focus ? graph.byKey.get(focus) : null;
  const hoveredNode = hover ? graph.byKey.get(hover) : null;
  const near = focused ? sentences(graph, focus) : [];
  const hiddenCount = graph.nodes.filter((n) => !placed.has(n.key)).length;

  const nodeAt = (key) => placed.get(key);

  const path = (e) => {
    const a = nodeAt(e.source);
    const b = nodeAt(e.target);
    if (!a || !b) return "";
    // A gentle arc, bowed the same way for every edge, so two concepts pointing at each other draw
    // two visible lines instead of one with a hidden twin.
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    const bow = Math.min(46, d * 0.12);
    return `M ${a.x} ${a.y} Q ${mx - (dy / d) * bow} ${my + (dx / d) * bow} ${b.x} ${b.y}`;
  };

  // Where an edge writes its verb: out at three-quarters toward the far end when the focus is one
  // of its ends (the near half is under the opened concept), at the midpoint otherwise.
  const verbAt = (e, fromFocus) => {
    const a = nodeAt(e.source);
    const b = nodeAt(e.target);
    if (!fromFocus) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const near = e.source === focus ? a : b;
    const far = e.source === focus ? b : a;
    return { x: near.x + (far.x - near.x) * 0.8, y: near.y + (far.y - near.y) * 0.8 };
  };

  return (
    <div className="cg">
      <div className="cg-bar">
        <div className="cg-bar__counts">
          <strong>{graph.counts.concepts}</strong> concepts
          <span className="cg-dot">·</span>
          <strong>{graph.counts.edges}</strong> edges
          <span className="cg-dot">·</span>
          <strong>{graph.scopes.length}</strong> scopes
          {graph.counts.isolated ? (
            <>
              <span className="cg-dot">·</span>
              <span className="cg-bar__rim" title="registered, with no edge either way — seated on their scope's rim">
                {graph.counts.isolated} on the rim
              </span>
            </>
          ) : null}
          {graph.counts.ghosts ? (
            <>
              <span className="cg-dot">·</span>
              <span className="cg-bar__ghost" title="a relation target whose address is legal but names no registered concept">
                {graph.counts.ghosts} unregistered target{graph.counts.ghosts === 1 ? "" : "s"}
              </span>
            </>
          ) : null}
          {graph.counts.refused ? (
            <>
              <span className="cg-dot">·</span>
              <span className="cg-bar__refused" title="a to= that is not a concept address — refused by the grammar, shown here">
                {graph.counts.refused} refused
              </span>
            </>
          ) : null}
        </div>

        <input
          className="cg-bar__find"
          value={q}
          placeholder="find a concept — id, label, alias"
          aria-label="find a concept"
          onChange={(ev) => setQ(ev.target.value)}
          onKeyDown={(ev) => {
            if (ev.key !== "Enter") return;
            const hit = graph.nodes.find((n) => n.kind === "concept" && matches(n, q));
            if (hit) walk(hit.key);
          }}
        />
      </div>

      <div className="cg-filters">
        {graph.scopes.map((s) => (
          <button
            key={s.name}
            type="button"
            className={`cg-chip cg-chip--scope${offScopes.has(s.name) ? " cg-chip--off" : ""}`}
            style={{ "--cg-hue": hueFor(graph.scopes, s.name) }}
            aria-pressed={!offScopes.has(s.name)}
            onClick={() =>
              setOffScopes((prev) => {
                const next = new Set(prev);
                if (next.has(s.name)) next.delete(s.name);
                else next.add(s.name);
                return next;
              })
            }
          >
            <span className="cg-chip__swatch" />
            {s.name}
            <span className="cg-chip__n">{s.concepts}</span>
          </button>
        ))}
        <span className="cg-filters__gap" />
        {graph.verbs.map((v) => (
          <button
            key={v.verb}
            type="button"
            className={`cg-chip cg-chip--verb cg-chip--${v.family}${offVerbs.has(v.verb) ? " cg-chip--off" : ""}`}
            aria-pressed={!offVerbs.has(v.verb)}
            onClick={() =>
              setOffVerbs((prev) => {
                const next = new Set(prev);
                if (next.has(v.verb)) next.delete(v.verb);
                else next.add(v.verb);
                return next;
              })
            }
          >
            {v.verb || "(no verb)"}
            <span className="cg-chip__n">{v.count}</span>
          </button>
        ))}
      </div>

      {focused ? (
        <div className="cg-trail">
          <button type="button" className="cg-trail__out" onClick={outward}>
            all concepts
          </button>
          {trail.map((k) => {
            const n = graph.byKey.get(k);
            return (
              <button key={k} type="button" className="cg-trail__step" onClick={() => walk(k)}>
                {n ? n.label : k}
              </button>
            );
          })}
          <span className="cg-trail__here">{focused.label}</span>
          {trail.length ? (
            <button type="button" className="cg-trail__back" onClick={back}>
              back
            </button>
          ) : null}
          {hiddenCount ? <span className="cg-trail__rest">{hiddenCount} further out</span> : null}
        </div>
      ) : null}

      <div className="cg-canvas">
        <svg
          ref={svgRef}
          className="cg-svg"
          viewBox={`${bounds.x} ${bounds.y} ${bounds.w} ${bounds.h}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
          role="application"
          aria-label="the concept graph"
        >
          <defs>
            <marker id="cg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" />
            </marker>
          </defs>

          <g transform={`translate(${cam.x} ${cam.y}) scale(${cam.k})`}>
            {/* THE SCOPE FIELDS — a quiet halo and the scope's name behind its cluster, so the
                ladder is legible without reading a single node. Only in the constellation: the ego
                ring is one concept's neighbourhood and can hold concepts from any scope. */}
            {!focused && sky
              ? graph.scopes
                  .filter((s) => !offScopes.has(s.name))
                  .map((s) => {
                    const a = sky.names.get(s.name);
                    if (!a) return null;
                    return (
                      <text key={s.name} className="cg-scope-name" x={a.x} y={a.y} style={{ "--cg-hue": hueFor(graph.scopes, s.name) }}>
                        {s.name}
                      </text>
                    );
                  })
              : null}

            <g className="cg-edges">
              {edges.map((e) => {
                const dim = lit && !(lit.has(e.source) && lit.has(e.target));
                const onFocus = focused && (e.source === focus || e.target === focus);
                return (
                  <g key={e.key} className={`cg-edge cg-edge--${e.family}${dim ? " cg-edge--dim" : ""}${onFocus ? " cg-edge--on" : ""}`}>
                    <path d={path(e)} markerEnd="url(#cg-arrow)">
                      <title>{`${(graph.byKey.get(e.source) || {}).label} — ${e.verb} — ${(graph.byKey.get(e.target) || {}).label}${e.relationship ? `\n${e.relationship}` : ""}${e.why ? `\nwhy: ${e.why}` : ""}`}</title>
                    </path>
                    {onFocus || (lit && lit.has(e.source) && lit.has(e.target)) ? (
                      // THE VERB SITS OUT BY THE NEIGHBOUR, not at the midpoint. On the ego ring
                      // the midpoint of every edge is a couple of hundred units from the centre —
                      // which is underneath the opened concept, where fifteen verbs were being
                      // drawn and none could be seen.
                      <text
                        className="cg-edge__verb"
                        x={verbAt(e, onFocus).x}
                        y={verbAt(e, onFocus).y}
                      >
                        {e.verb}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </g>

            <g className="cg-nodes">
              {graph.nodes
                .filter((n) => placed.has(n.key) && !offScopes.has(n.scope))
                .map((n) => {
                  const p = placed.get(n.key);
                  const hit = matches(n, q);
                  const dim = (!hit && q) || (lit && !lit.has(n.key));
                  const isFocus = n.key === focus;
                  const cls = [
                    "cg-node",
                    `cg-node--${n.kind}`,
                    sky && sky.rim.has(n.key) && !focused ? "cg-node--rim" : "",
                    dim ? "cg-node--dim" : "",
                    q && hit ? "cg-node--hit" : "",
                    isFocus ? "cg-node--focus" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <g
                      key={n.key}
                      className={cls}
                      transform={`translate(${p.x} ${p.y})`}
                      style={{ "--cg-hue": hueFor(graph.scopes, n.scope) }}
                      role="button"
                      tabIndex={0}
                      aria-label={`${n.label} — ${addressOf(n)}`}
                      onClick={() => walk(n.key)}
                      onKeyDown={(ev) => {
                        if (ev.key === "Enter" || ev.key === " ") walk(n.key);
                      }}
                      onMouseEnter={() => setHover(n.key)}
                      onMouseLeave={() => setHover((h) => (h === n.key ? null : h))}
                    >
                      <circle className="cg-node__disc" r={NODE_R(n)} />
                      {n.kind === "concept" ? null : <text className="cg-node__mark" y="4">{n.kind === "refused" ? "!" : "?"}</text>}
                      <text className="cg-node__label" y={NODE_R(n) + 32}>
                        {short(n.label)}
                      </text>
                      <title>{`${addressOf(n)}${n.kind === "concept" ? `\n${n.degree} edge${n.degree === 1 ? "" : "s"}` : n.kind === "ghost" ? "\nno concept registered at this address" : "\nrefused — not a concept address"}`}</title>
                    </g>
                  );
                })}
            </g>

            {/* THE OPENED CONCEPT — the node itself, grown into something readable, standing where
                the node stood. Not a pane beside the graph: the centre of the ring IS the concept,
                and its neighbours are still drawn around it while you read it. */}
            {focused ? (
              <foreignObject className="cg-open" x={-CARD_W / 2} y={-CARD_H / 2} width={CARD_W} height={CARD_H}>
                <div className="cg-open__card" style={{ "--cg-hue": hueFor(graph.scopes, focused.scope) }}>
                  <div className="cg-open__head">
                    <span className="cg-open__label">{focused.label}</span>
                    <code className="cg-open__addr">{addressOf(focused)}</code>
                  </div>
                  {focused.kind !== "concept" ? (
                    <p className="cg-open__warn">
                      {focused.kind === "ghost"
                        ? "Nothing is registered at this address — an edge points here and the concept does not exist."
                        : "Refused: this is not a concept address. Documentation dressed as an edge is refused by the grammar."}
                    </p>
                  ) : (
                    // TWO COLUMNS, because one was a scroll and the walk was below the fold: what
                    // the concept IS on the left, what the registry HOLDS about it on the right —
                    // every field, and every edge as a sentence you can press to walk.
                    <div className="cg-open__cols">
                      <div className="cg-open__main">
                        <div className="cg-open__body">{focused.concept.body}</div>
                        {focused.concept.why ? <div className="cg-open__why"><strong>Why:</strong> {focused.concept.why}</div> : null}
                      </div>
                      <div className="cg-open__side">
                        <div className="cg-open__fields">
                          <Field name="scope" value={focused.concept.scope} />
                          <Field name="aliases" value={focused.concept.aliases} />
                          <Field name="docs" value={focused.concept.docs} />
                          <Field name="from" value={focused.concept.from} />
                          <Field name="uses" value={focused.concept.uses} />
                          <Field name="observations" value={focused.concept.observations} />
                          <Field name="home" value={focused.concept.home} />
                          <Field name="at" value={fmtAt(focused.concept.at)} />
                        </div>
                        <div className="cg-open__edges">
                          {near.length ? (
                            near.map((e) => (
                              <button
                                key={e.key}
                                type="button"
                                className={`cg-sentence cg-sentence--${e.family}${e.outbound ? "" : " cg-sentence--in"}`}
                                onClick={() => walk(e.other)}
                                title={e.relationship || undefined}
                              >
                                <span className="cg-sentence__verb">{e.outbound ? e.verb : `${e.verb} ←`}</span>
                                <span className="cg-sentence__other">{e.otherLabel}</span>
                                {e.relationship ? <span className="cg-sentence__rel">{e.relationship}</span> : null}
                              </button>
                            ))
                          ) : (
                            <span className="cg-open__alone">No edges either way — this concept sits on its scope&apos;s rim.</span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </foreignObject>
            ) : null}
          </g>
        </svg>

        {/* THE READOUT — what the pointer is over, stated as an address. It is canvas chrome, not a
            second surface: it never holds anything you cannot see on the graph behind it. */}
        <div className="cg-readout" aria-live="polite">
          {hoveredNode ? (
            <>
              <code>{addressOf(hoveredNode)}</code>
              <span className="cg-readout__why">
                {hoveredNode.kind === "concept"
                  ? hoveredNode.concept.why || (hoveredNode.concept.body || "").split("\n")[0]
                  : hoveredNode.kind === "ghost"
                    ? "unregistered target"
                    : "refused edge target"}
              </span>
            </>
          ) : (
            <span className="cg-readout__hint">
              {focused ? "press a neighbour to walk · Esc for everything" : "press a concept to open it · scroll to zoom · drag to pan"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
