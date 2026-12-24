import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getAgent } from "../../utils/hub";
import Bloom from "./Bloom";
import { RING_FIELDS, fieldCount, FIELD_HOME, verbOf, verbRank } from "./vocabulary";
import { buildGraph, layout, edgePath, spokePath, arcPath, pointAt, neighbourhood, matches, shortLabel, GEOM } from "./orrery";
import "./styles.scss";

// THE CONCEPT ORRERY — RFC-097's browser, drawn as the graph it is.
//
// The scope ladder IS the geometry: `system` innermost, projects next, agents outermost, in the
// order the door returns them, because that is the order a lookup resolves in. Pressing a concept
// does not open a pane beside the graph — the concept LEAVES ITS SEAT for the centre, its seat
// stays behind as an empty socket with a tether back to it, and its edges re-anchor to the bloom's
// rim so they still reach the real neighbours they always reached. The graph bends to what you are
// reading; nothing is listed and nothing is carded.
//
// THIS SURFACE WRITES NOTHING. One door, read-only (`Agent.concepts`), and no other call exists in
// this folder. RFC-097's own "what this does NOT add" makes that binding and the claim
// `c-the-surfaces-never-write` is what it is checked by.

// The registry is written continuously now the gate is armed, so the dial re-reads. Re-layout is
// free of surprises because the layout is deterministic: identical rows redraw identically, and
// only a real change moves anything.
const REREAD_MS = 20000;

const signature = (res) =>
  !res ? "none" : [res.reachable, res.total, (res.concepts || []).map((c) => `${c.scope}:${c.id}:${c.at}`).join(",")].join("|");

const SCOPE_TONES = ["rfc", "gap", "report", "arc", "accent"];

export default function ConceptOrrery() {
  const [res, setRes] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | nodoor | failed
  const [focus, setFocus] = useState(null);
  const [hover, setHover] = useState(null);
  const [peek, setPeek] = useState(null);
  const [query, setQuery] = useState("");
  const [labelMode, setLabelMode] = useState("auto");
  const [hiddenVerbs, setHiddenVerbs] = useState(() => new Set());
  const [hiddenScopes, setHiddenScopes] = useState(() => new Set());
  const [legend, setLegend] = useState(true);
  // THE KEY MOVES, because he asked why it did not: *"you can move the whole graph around, but
  // why you can't move the key around."* It was pinned bottom-right, which is exactly where a
  // dense outer ring lands on a wide pane — so the one thing explaining the dial was sitting on
  // the part of the dial it was explaining, and panning the graph moved the dial out from under
  // it rather than moving it out of the way.
  //
  // Offset from its own anchor rather than absolute coordinates: the corner it hangs off stays
  // the corner it hangs off when the pane resizes, and a stored position can never put it
  // off-screen in a narrower window. It persists, because a thing he moved and that moves back
  // is worse than one that never moved.
  const [legendAt, setLegendAt] = useState(() => {
    try {
      const raw = JSON.parse(window.localStorage.getItem("sv-orrery-legend") || "null");
      if (raw && Number.isFinite(raw.dx) && Number.isFinite(raw.dy)) return raw;
    } catch { /* storage off — it sits where it always sat */ }
    return { dx: 0, dy: 0 };
  });
  const dragRef = useRef(null);
  const [rotation, setRotation] = useState(0);
  const [rotTarget, setRotTarget] = useState(0);
  const [cam, setCam] = useState({ k: 1, x: 0, y: 0 });
  const stageRef = useRef(null);
  const sigRef = useRef("none");

  // ── the one door ────────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    const agent = getAgent();
    if (!agent || typeof agent.concepts !== "function") {
      setState("nodoor");
      return undefined;
    }
    let alive = true;
    const read = () =>
      Promise.resolve(agent.concepts({}))
        .then((answer) => {
          if (!alive) return;
          const sig = signature(answer);
          if (sig === sigRef.current) return;
          sigRef.current = sig;
          setRes(answer);
          setState("ready");
        })
        .catch(() => {
          if (alive) setState((s) => (s === "ready" ? s : "failed"));
        });
    read();
    const timer = setInterval(read, REREAD_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  // A POINTER EVENT WITHOUT COORDINATES CANNOT MOVE ANYTHING, and saying so is not defensive
  // padding — the first version read `e.clientX` straight and put `translate(NaNpx, NaNpx)` on the
  // key the moment an event arrived without one. Its own suite caught that, which is the argument
  // for the suite: a NaN in a transform is invisible until the thing silently stops being on
  // screen at all.
  const at = (e) => (Number.isFinite(e.clientX) && Number.isFinite(e.clientY) ? { x: e.clientX, y: e.clientY } : null);

  const legendDown = (e) => {
    const p = at(e);
    if (!p) return;
    // Pointer capture so a fast drag that leaves the handle keeps tracking — without it the key
    // sticks to the cursor and is dropped wherever the pointer happens to re-enter.
    dragRef.current = { ...p, dx: legendAt.dx, dy: legendAt.dy };
    if (e.currentTarget.setPointerCapture && e.pointerId !== undefined) {
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not a real pointer */ }
    }
  };
  const legendMove = (e) => {
    const d = dragRef.current;
    const p = at(e);
    if (!d || !p) return;
    // dx grows LEFT and dy grows UP, because the key hangs off the bottom-right corner — dragging
    // it toward the middle of the dial has to be a positive move in both.
    setLegendAt({ dx: d.dx - (p.x - d.x), dy: d.dy - (p.y - d.y) });
  };
  const legendUp = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    try {
      window.localStorage.setItem("sv-orrery-legend", JSON.stringify(legendAt));
    } catch { /* storage off — the move still holds for this visit */ }
  };

  const graph = useMemo(() => buildGraph(res), [res]);
  const L = useMemo(() => layout(graph), [graph]);
  const hits = useMemo(() => matches(graph, query), [graph, query]);
  const edgeByKey = useMemo(() => new Map(graph.edges.map((e) => [e.key, e])), [graph]);
  const near = useMemo(() => (focus ? neighbourhood(graph, focus) : null), [graph, focus]);
  const hoverNear = useMemo(() => (hover ? neighbourhood(graph, hover) : null), [graph, hover]);

  // ── the dial spins so the focused seat comes to the top ──────────────────────────────────────
  // The rotation is ONE NUMBER and every position is derived from it, so spinning fifty-two nodes
  // and eighty curves costs one state update per frame rather than a re-layout.
  const spinTo = useCallback(
    (key) => {
      const p = key && L.placed.get(key);
      if (!p) return;
      const want = -Math.PI / 2 - p.angle;
      setRotTarget((cur) => {
        // Travel the short way round — a dial that takes the long way reads as a different dial.
        let next = want;
        while (next - cur > Math.PI) next -= Math.PI * 2;
        while (cur - next > Math.PI) next += Math.PI * 2;
        return next;
      });
    },
    [L],
  );

  useEffect(() => {
    if (rotation === rotTarget) return undefined;
    if (typeof requestAnimationFrame !== "function") {
      setRotation(rotTarget);
      return undefined;
    }
    const from = rotation;
    const to = rotTarget;
    const t0 = Date.now();
    let raf = 0;
    let live = true;
    const step = () => {
      if (!live) return;
      const p = Math.min(1, (Date.now() - t0) / 620);
      const e = 1 - Math.pow(1 - p, 3);
      setRotation(from + (to - from) * e);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      live = false;
      if (raf) cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rotTarget]);

  const walk = useCallback(
    (key) => {
      setFocus(key);
      setPeek(null);
      spinTo(key);
    },
    [spinTo],
  );

  const clear = useCallback(() => {
    setFocus(null);
    setPeek(null);
  }, []);

  // ── pan and zoom ────────────────────────────────────────────────────────────────────────────
  // The wheel listener is attached by hand because React's is passive — `preventDefault` from an
  // onWheel prop does nothing and the page scrolls out from under the dial.
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !el.addEventListener) return undefined;
    const onWheel = (ev) => {
      ev.preventDefault();
      setCam((c) => ({ ...c, k: Math.max(0.42, Math.min(4.2, c.k * (ev.deltaY < 0 ? 1.12 : 1 / 1.12))) }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const onKey = (ev) => {
      if (ev.key === "Escape") clear();
    };
    if (typeof window === "undefined" || !window.addEventListener) return undefined;
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [clear]);

  const drag = useRef(null);
  const onPointerDown = (ev) => {
    if (ev.target.closest && ev.target.closest("[data-node]")) return;
    drag.current = { x: ev.clientX, y: ev.clientY, cam };
  };
  const onPointerMove = (ev) => {
    if (!drag.current) return;
    const d = drag.current;
    setCam({ ...d.cam, x: d.cam.x + (ev.clientX - d.x), y: d.cam.y + (ev.clientY - d.y) });
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  // ── what is visible, and what is lit ─────────────────────────────────────────────────────────
  const visible = useCallback((key) => !hiddenScopes.has(graph.byKey.get(key).scope), [graph, hiddenScopes]);
  const litKeys = near ? near.keys : hoverNear ? hoverNear.keys : null;
  const litEdges = useMemo(() => {
    const set = new Set();
    if (focus) for (const e of graph.edges) if (e.from === focus || e.to === focus) set.add(e.key);
    else if (hover) for (const e of graph.edges) if (e.from === hover || e.to === hover) set.add(e.key);
    return set;
  }, [graph, focus, hover]);

  const tape = useMemo(() => {
    const e = peek && edgeByKey.get(peek);
    if (!e) return null;
    const a = graph.byKey.get(e.from);
    const b = graph.byKey.get(e.to);
    return {
      verb: e.verb,
      fromLabel: (a && a.label) || e.from,
      toLabel: (b && b.label) || e.to,
      relationship: e.relationship,
      why: e.why,
    };
  }, [peek, edgeByKey, graph]);

  const showLabel = (key, p) => {
    if (labelMode === "none") return false;
    if (labelMode === "all") return true;
    if (focus === key || hover === key) return true;
    if (litKeys && litKeys.has(key)) return true;
    if (hits && hits.has(key)) return true;
    if (cam.k >= 1.55) return true;
    return graph.byKey.get(key).deg >= 6 || p.unmoored;
  };

  const ext = L.extent;
  const focusNode = focus ? graph.byKey.get(focus) : null;
  const focusPlaced = focus ? L.placed.get(focus) : null;
  // THE CARD IS AT THE CENTRE. It was briefly moved off-centre, opposite the focused seat, and that
  // was WRONG and entirely mine — he asked for one thing ("I can see it being a little smaller")
  // and got two. His correction: *"Why would you move it out of the center, even if you was gonna
  // shrink it… Shrinking it could have been the solution, that's it. But you shrunk it, and you
  // moved it."* Moving it only relocated the occlusion, and it cost him the ability to tell whether
  // the shrink alone had worked.
  const balloonAt = { x: 0, y: 0 };

  // ── the empty and the unreadable are DIFFERENT FACTS ─────────────────────────────────────────
  if (state === "nodoor")
    return (
      <div className="orrery orrery--msg">
        <p>
          The concepts door is not attached to this window. <code>Agent.concepts</code> is the hub's read-only registry
          endpoint; without the hub there is nothing to draw and nothing to invent.
        </p>
      </div>
    );
  if (state === "loading") return <div className="orrery orrery--msg orrery--loading">reading the concept registry…</div>;
  if (!graph.reachable || state === "failed")
    return (
      <div className="orrery orrery--msg orrery--unreachable">
        <p>
          <b>The registry could not be read.</b> That is not the same fact as an empty ontology — nothing has been counted
          here, so nothing below should be believed.
        </p>
        {graph.file ? <code>{graph.file}</code> : null}
      </div>
    );
  if (!graph.nodes.length)
    return (
      <div className="orrery orrery--msg">
        <p>
          The registry is readable and holds <b>no concepts</b>. The file exists, the gate is listening, and nothing has
          been authored yet.
        </p>
        {graph.file ? <code>{graph.file}</code> : null}
      </div>
    );

  return (
    <div className="orrery">
      {/* THE STRIP — the census, and every control. It carries the counts the door ships rather
          than ones recounted here, so the surface cannot disagree with its own data. */}
      <div className="orrery__strip">
        <div className="orrery__census">
          <b>{graph.total}</b> concepts
          <span className="orrery__sep">·</span>
          <b>{graph.counts.edges}</b> edges
          <span className="orrery__sep">·</span>
          <b>{graph.scopes.length}</b> scopes on the ladder
          {graph.counts.crossScope ? (
            <>
              <span className="orrery__sep">·</span>
              <span title="a reference that climbs the ladder — a project pointing at a system concept">
                <b>{graph.counts.crossScope}</b> cross-scope
              </span>
            </>
          ) : null}
          {graph.counts.unmoored ? (
            <>
              <span className="orrery__sep">·</span>
              <span className="orrery__warnish" title="no edge in or out — seated on the dotted span of its own ring">
                <b>{graph.counts.unmoored}</b> unmoored
              </span>
            </>
          ) : null}
          {graph.counts.refused + graph.counts.unresolved ? (
            <>
              <span className="orrery__sep">·</span>
              <span className="orrery__badish" title="an edge whose target is not a concept, or is a concept that does not exist">
                <b>{graph.counts.refused + graph.counts.unresolved}</b> edges reach nothing
              </span>
            </>
          ) : null}
        </div>

        <div className="orrery__controls">
          <input
            className="orrery__search"
            value={query}
            placeholder="find — id, label, alias, body"
            aria-label="find a concept"
            onChange={(ev) => setQuery(ev.target.value)}
          />
          {hits ? <span className="orrery__hits">{hits.size} match</span> : null}
          <button
            type="button"
            className="orrery__btn"
            onClick={() => setLabelMode(labelMode === "auto" ? "all" : labelMode === "all" ? "none" : "auto")}
            title="how many names the dial carries at once"
          >
            labels: {labelMode}
          </button>
          <button type="button" className="orrery__btn" onClick={() => { setCam({ k: 1, x: 0, y: 0 }); setRotTarget(0); }}>
            reset view
          </button>
          <button type="button" className={`orrery__btn${legend ? " orrery__btn--on" : ""}`} onClick={() => setLegend(!legend)}>
            key
          </button>
        </div>
      </div>

      <div className="orrery__filters">
        {graph.scopes.map((s, i) => (
          <button
            key={s.name}
            type="button"
            className={`orrery__scope orrery__scope--${SCOPE_TONES[i % SCOPE_TONES.length]}${hiddenScopes.has(s.name) ? " orrery__scope--off" : ""}`}
            onClick={() =>
              setHiddenScopes((cur) => {
                const next = new Set(cur);
                if (next.has(s.name)) next.delete(s.name);
                else next.add(s.name);
                return next;
              })
            }
            title={`ring ${i + 1} of the ladder`}
          >
            {s.name} <b>{s.concepts}</b>
          </button>
        ))}
        <span className="orrery__filters-gap" />
        {graph.verbs
          .slice()
          .sort((a, b) => verbRank(a.verb) - verbRank(b.verb) || b.count - a.count)
          .map((v) => (
            <button
              key={v.verb}
              type="button"
              className={`orrery__verb orrery__verb--${verbOf(v.verb).tone}${hiddenVerbs.has(v.verb) ? " orrery__verb--off" : ""}`}
              onClick={() =>
                setHiddenVerbs((cur) => {
                  const next = new Set(cur);
                  if (next.has(v.verb)) next.delete(v.verb);
                  else next.add(v.verb);
                  return next;
                })
              }
              title={`${v.verb} — ${verbOf(v.verb).reads} (${verbOf(v.verb).axis})`}
            >
              {v.verb} <b>{v.count}</b>
            </button>
          ))}
      </div>

      <div
        className="orrery__stage"
        ref={stageRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        <svg
          className="orrery__canvas"
          viewBox={`${-ext} ${-ext} ${ext * 2} ${ext * 2}`}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={`${graph.total} concepts across ${graph.scopes.length} scopes, drawn as a graph`}
          onClick={(ev) => {
            if (ev.target === ev.currentTarget || ev.target.tagName === "rect") clear();
          }}
        >
          <defs>
            {["kin", "part", "govern", "call", "mirror", "proxy", "weak", "lateral"].map((tone) => (
              <marker
                key={tone}
                id={`orr-head-${tone}`}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M0,1 L10,5 L0,9 z" className={`orrery__head orrery__head--${tone}`} />
              </marker>
            ))}
          </defs>

          <rect x={-ext} y={-ext} width={ext * 2} height={ext * 2} className="orrery__ground" />

          <g transform={`translate(${cam.x},${cam.y}) scale(${cam.k})`}>
            {/* THE RINGS — a scope's band, drawn SOLID where concepts hold each other and DOTTED
                across the span seating the ones nothing holds. The circle thins exactly where the
                ontology does, which is a fact you read before any label. */}
            {L.rings.map((ring, i) => {
              const off = hiddenScopes.has(ring.scope);
              const tone = SCOPE_TONES[i % SCOPE_TONES.length];
              const pad = ring.step / 2;
              return (
                <g key={ring.scope} className={`orrery__ring orrery__ring--${tone}${off ? " orrery__ring--off" : ""}`}>
                  {ring.bound.length ? (
                    <path
                      className="orrery__band"
                      d={arcPath(ring.radius, ring.boundStart - pad, ring.boundEnd + pad, rotation)}
                      fill="none"
                    />
                  ) : null}
                  {ring.unmoored.length ? (
                    <path
                      className="orrery__band orrery__band--unmoored"
                      d={arcPath(ring.radius, ring.unmooredStart - pad, ring.unmooredEnd + pad, rotation)}
                      fill="none"
                    />
                  ) : null}
                  <text
                    className="orrery__ring-name"
                    x={pointAt(ring.boundStart - pad - 0.04, ring.radius, rotation).x}
                    y={pointAt(ring.boundStart - pad - 0.04, ring.radius, rotation).y - 11}
                    textAnchor="middle"
                  >
                    {ring.scope}
                  </text>
                </g>
              );
            })}

            {/* THE EDGES. A focused concept's edges are drawn separately, below, because they have
                been re-anchored to the bloom — the node moved and they came with it. */}
            {graph.edges.map((e) => {
              if (hiddenVerbs.has(e.verb)) return null;
              if (!visible(e.from) || !visible(e.to)) return null;
              if (focus && (e.from === focus || e.to === focus)) return null;
              const a = L.placed.get(e.from);
              const b = L.placed.get(e.to);
              if (!a || !b) return null;
              const v = verbOf(e.verb);
              const lit = litEdges.has(e.key) || peek === e.key;
              const dim = (litKeys && !lit) || (hits && !(hits.has(e.from) && hits.has(e.to)));
              return (
                <path
                  key={e.key}
                  d={edgePath(a, b, rotation)}
                  fill="none"
                  className={`orrery__edge orrery__edge--${v.tone} orrery__edge--${e.kind} orrery__edge--axis-${v.axis}${lit ? " orrery__edge--lit" : ""}${dim ? " orrery__edge--dim" : ""}`}
                  markerEnd={`url(#orr-head-${v.tone})`}
                  markerStart={v.axis === "both" ? `url(#orr-head-${v.tone})` : undefined}
                  onMouseEnter={() => setPeek(e.key)}
                  onMouseLeave={() => setPeek((k) => (k === e.key ? null : k))}
                >
                  <title>{`${e.verb} → ${e.to}${e.relationship ? ` — ${e.relationship}` : ""}`}</title>
                </path>
              );
            })}

            {/* THE TETHER AND THE SPOKES — where the focused concept came from, and where its edges
                reach now that it sits in the middle. */}
            {focusPlaced ? (
              <g className="orrery__focus">
                <path
                  className="orrery__tether"
                  d={`M${balloonAt.x},${balloonAt.y} L${pointAt(focusPlaced.angle, focusPlaced.radius, rotation).x},${pointAt(focusPlaced.angle, focusPlaced.radius, rotation).y}`}
                />
                <circle
                  className="orrery__socket"
                  cx={pointAt(focusPlaced.angle, focusPlaced.radius, rotation).x}
                  cy={pointAt(focusPlaced.angle, focusPlaced.radius, rotation).y}
                  r={focusPlaced.r + 5}
                />
                {graph.edges
                  .filter((e) => (e.from === focus || e.to === focus) && !hiddenVerbs.has(e.verb))
                  .map((e) => ({ e, other: e.from === focus ? e.to : e.from }))
                  .filter(({ other }) => L.placed.get(other) && visible(other))
                  // Sorted by seat and then STAGGERED in pairs: a hub's fifteen spokes leave the
                  // rim at angles close enough that their verbs overprint each other, and two
                  // rings of labels is cheaper to read than a verb nobody can make out.
                  .sort((a, b) => L.placed.get(a.other).angle - L.placed.get(b.other).angle)
                  .map(({ e, other: otherKey }, i) => {
                    const p = L.placed.get(otherKey);
                    const v = verbOf(e.verb);
                    const label = pointAt(p.angle, GEOM.bloom + (i % 2 ? 56 : 32), rotation);
                    return (
                      <g key={e.key} className={`orrery__spoke orrery__spoke--${v.tone}${peek === e.key ? " orrery__spoke--lit" : ""}`}>
                        <path
                          d={spokePath(p, rotation, GEOM.bloom + 4)}
                          fill="none"
                          className={`orrery__edge orrery__edge--${v.tone} orrery__edge--lit orrery__edge--axis-${v.axis}`}
                          markerEnd={e.from === focus ? `url(#orr-head-${v.tone})` : undefined}
                          markerStart={e.to === focus ? `url(#orr-head-${v.tone})` : undefined}
                          onMouseEnter={() => setPeek(e.key)}
                          onMouseLeave={() => setPeek((k) => (k === e.key ? null : k))}
                        >
                          <title>{`${e.verb} — ${e.relationship || verbOf(e.verb).reads}`}</title>
                        </path>
                        <text className="orrery__spoke-verb" x={label.x} y={label.y} textAnchor="middle">
                          {e.from === focus ? e.verb : `← ${e.verb}`}
                        </text>
                      </g>
                    );
                  })}
              </g>
            ) : null}

            {/* THE NODES. Size is degree, the ring of segments is the field set — lit where the
                field carries something, faint where it exists and is empty. */}
            {graph.nodes.map((n) => {
              const p = L.placed.get(n.key);
              if (!p || hiddenScopes.has(n.scope)) return null;
              const tone = SCOPE_TONES[L.rings.findIndex((r) => r.scope === n.scope) % SCOPE_TONES.length];
              const at = pointAt(p.angle, p.radius, rotation);
              const isFocus = focus === n.key;
              const dim = (litKeys && !litKeys.has(n.key)) || (hits && !hits.has(n.key));
              const out = Math.cos(p.angle + rotation);
              const lx = at.x + out * (p.r + 9);
              const ly = at.y + Math.sin(p.angle + rotation) * (p.r + 9) + 4;
              return (
                <g
                  key={n.key}
                  data-node={n.key}
                  className={`orrery__node orrery__node--${tone}${p.unmoored ? " orrery__node--unmoored" : ""}${isFocus ? " orrery__node--focus" : ""}${dim ? " orrery__node--dim" : ""}${hits && hits.has(n.key) ? " orrery__node--hit" : ""}`}
                  onMouseEnter={() => setHover(n.key)}
                  onMouseLeave={() => setHover((k) => (k === n.key ? null : k))}
                  onClick={() => (isFocus ? clear() : walk(n.key))}
                >
                  <circle cx={at.x} cy={at.y} r={p.r + 9} className="orrery__hit" />
                  {/* THE FIELD RING, ON EVERY NODE AND ALWAYS. Six segments, lit where the field
                      carries something and faint where it exists and is empty — which is the whole
                      point: a concept with no provenance has to look DIFFERENT from a surface that
                      declined to ask. Drawing these only on hover would hide exactly the fact they
                      were added to show. */}
                  {RING_FIELDS.map((f, i) => {
                    const span = (Math.PI * 2) / RING_FIELDS.length;
                    const has = fieldCount(n, f.key) > 0;
                    return (
                      <path
                        key={f.key}
                        d={arcPath(p.r + 4.2, i * span + 0.1, (i + 1) * span - 0.1)}
                        transform={`translate(${at.x},${at.y})`}
                        fill="none"
                        className={`orrery__field${has ? " orrery__field--on" : ""}`}
                      />
                    );
                  })}
                  <circle cx={at.x} cy={at.y} r={p.r} className="orrery__dot" />
                  {n.out.length === 0 && n.deg > 0 ? (
                    <circle cx={at.x} cy={at.y} r={Math.max(1.6, p.r * 0.34)} className="orrery__sink" />
                  ) : null}
                  {n.stubs.length ? (
                    <g className="orrery__stub">
                      <path
                        d={`M${at.x + out * (p.r + 2)},${at.y + Math.sin(p.angle + rotation) * (p.r + 2)} L${at.x + out * (p.r + 16)},${at.y + Math.sin(p.angle + rotation) * (p.r + 16)}`}
                      />
                      <circle
                        cx={at.x + out * (p.r + 19)}
                        cy={at.y + Math.sin(p.angle + rotation) * (p.r + 19)}
                        r={2.8}
                        className="orrery__stub-end"
                      />
                      <title>{`${n.stubs.length} edge(s) reaching nothing`}</title>
                    </g>
                  ) : null}
                  {showLabel(n.key, p) && !isFocus ? (
                    <text className="orrery__name" x={lx} y={ly} textAnchor={out >= 0 ? "start" : "end"}>
                      {shortLabel(n.label || n.id)}
                    </text>
                  ) : null}
                  <title>{`${n.label || n.id} — ${n.scope} · ${n.out.length} out / ${n.in.length} in`}</title>
                </g>
              );
            })}

            {focusNode ? (
              <foreignObject
                x={balloonAt.x - GEOM.balloon.w / 2}
                y={balloonAt.y - GEOM.balloon.h / 2}
                width={GEOM.balloon.w}
                height={GEOM.balloon.h}
                className="orrery__bloom-host"
              >
                <Bloom
                  node={focusNode}
                  width={GEOM.balloon.w}
                  height={GEOM.balloon.h}
                  tape={tape}
                  onWalk={walk}
                  onClose={clear}
                  onPeek={setPeek}
                />
              </foreignObject>
            ) : null}
          </g>
        </svg>

        {legend ? (
          <div className="orrery__legend" style={{ transform: `translate(${-legendAt.dx}px, ${-legendAt.dy}px)` }}>
            <div
              className="orrery__legend-head orrery__legend-head--grab"
              onPointerDown={legendDown}
              onPointerMove={legendMove}
              onPointerUp={legendUp}
              onPointerCancel={legendUp}
              onDoubleClick={() => {
                // Double-press puts it back. A draggable thing with no way home is a thing you can
                // lose, and losing the key behind the dial is the state this change exists to end.
                setLegendAt({ dx: 0, dy: 0 });
                try { window.localStorage.removeItem("sv-orrery-legend"); } catch { /* storage off */ }
              }}
              title="drag to move the key · double-press to put it back"
            >
              how to read the dial
            </div>
            <ul className="orrery__legend-list">
              <li>
                <span className="orrery__legend-swatch orrery__legend-swatch--ring" /> a ring is a scope on the ladder —
                system inside, agents outside. A reference climbs <b>inward</b>.
              </li>
              <li>
                <span className="orrery__legend-swatch orrery__legend-swatch--dotted" /> the dotted span of a ring seats
                its <b>unmoored</b> concepts: no edge in, no edge out.
              </li>
              <li>
                <span className="orrery__legend-swatch orrery__legend-swatch--size" /> a node's size is its degree; a
                hollow pip in the middle means <b>nothing goes out</b> of it.
              </li>
              <li>
                <span className="orrery__legend-swatch orrery__legend-swatch--field" /> the ring of six segments is the
                field set — lit where the field carries something, faint where it exists and is empty.
              </li>
              <li>
                <span className="orrery__legend-swatch orrery__legend-swatch--stub" /> a spur ending in a dot is an edge
                that <b>reaches nothing</b> — a refused target, or an address with no concept at it.
              </li>
            </ul>
            <div className="orrery__legend-head">the six segments, clockwise from noon</div>
            <ol className="orrery__legend-fields">
              {RING_FIELDS.map((f) => (
                <li key={f.key}>
                  <b>{f.label}</b> — {f.note}
                </li>
              ))}
            </ol>
            <div className="orrery__legend-head">every field the door ships</div>
            <ul className="orrery__legend-fields orrery__legend-fields--all">
              {(graph.fields.length ? graph.fields : Object.keys(FIELD_HOME)).map((f) => (
                <li key={f}>
                  <b>{f}</b> — {FIELD_HOME[f] || "not drawn"}
                </li>
              ))}
            </ul>
            <div className="orrery__legend-file" title="the registry this dial was drawn from">
              {graph.file}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
