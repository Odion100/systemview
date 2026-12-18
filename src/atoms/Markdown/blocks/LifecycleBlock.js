import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPlacedElement } from "../../../components/place";
import { parseAttrBag } from "../attrBag";
import { matchDirectiveLine } from "../../../shared/docHash";

// `::::lifecycle` — a life DECLARED as a container with its parts as children.
//
// His ask, 2026-12-17: *"What exists was created for a specific purpose. What I want is something
// generic, agnostic, where you can define the lifecycle as other details about it… But what if it's
// something that actually goes in a cycle? And I think that's maybe a matter of display."*
//
// The first reachable version of that rode a whole declaration as JSON inside one attribute, and a
// bag cannot hold bare JSON — the directive fell through as plain text. The grammar is the real
// answer, not the quoting: this vocabulary says "a thing with parts" with a CONTAINER and CHILDREN
// (`::::tasks`/`::task`, `::::decision`), and a block shaped that way never meets the quoting
// question at all. Each part is also its own line, which is what lets a press or a write land on
// one state rather than rewriting the whole declaration.
//
//   ::::lifecycle[How an RFC lives]{display=wheel at=review}
//   ::state[draft]{note="argued until settled"}
//   ::state[review]{gate="he presses approve"}
//   ::state[approved]
//   ::edge{from=review to=draft kind=return label="changes asked"}
//   ::lap[first time round]{done="draft|review" at=approved}
//   ::::
//
// THE DRAWING IS NOT THIS FILE'S. The declaration is handed to `<sv-lifecycle>` — the same element
// the component catalogue and `::component` place — through the same mount primitive. One renderer,
// one stylesheet, two doors: a second display seam here would be a second set of layouts to keep
// honest, and the refusal rule (a display that cannot draw a shape says so) would have to be
// re-implemented to stay true.
//
// STATES ARE ORDERED BY DECLARATION, and the SHAPE is derived from the edges — never asserted. An
// author says what connects to what; whether that is a line, a cycle or a live split is arithmetic
// (`shape.js`). There is no `::trigger` child: one lifecycle firing another is real and nothing
// DRAWS it yet, and a grammar term with no drawing behind it is a promise the picture cannot cash.

// A pipe-list is how this vocabulary already spells a set (`who=me|you`, `options=a|b`).
const list = (v) =>
  String(v == null ? "" : v)
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);

// parseAttrBag answers PAIRS with quoted values (the shared tokenizer); the parse wants a map.
const attrsOf = (inner) => {
  const out = {};
  (parseAttrBag(inner || "") || []).forEach(({ key, val }) => {
    if (key) out[key] = typeof val === "string" ? val.replace(/^["']|["']$/g, "") : val;
  });
  return out;
};

// The children, read off the raw body. A line that is not one of the three known children is
// ignored rather than guessed at — prose inside the block is a note to a reader, not a parse error.
export const parseLifecycle = (body, baseLine = 0) => {
  const states = [];
  const edges = [];
  const laps = [];
  String(body == null ? "" : body)
    .split("\n")
    .forEach((raw, i) => {
      const dir = matchDirectiveLine(raw.trim());
      if (!dir) return;
      const name = dir[2];
      const label = dir[3] || "";
      const a = attrsOf(dir[4]);
      const line = baseLine + 1 + i;
      if (name === "state") {
        const id = String(label || a.id || "").trim();
        if (!id) return;
        states.push({ id, label: a.label || "", note: a.note || "", gate: a.gate || "", evidence: a.evidence || "", line });
      } else if (name === "edge") {
        if (!a.from || !a.to) return;
        edges.push({ from: a.from, to: a.to, kind: a.kind || "forward", label: a.label || label, line });
      } else if (name === "lap") {
        laps.push({
          label,
          n: a.n != null ? Number(a.n) : undefined,
          done: list(a.done),
          at: list(a.at),
          skipped: list(a.skipped),
          line,
        });
      }
    });
  return { states, edges, laps };
};

// `at` is a SET — one current is the common case, not the only one. An arc with every objective
// live at once is in several states, and every display that lights a single node lies about it.
export const declarationOf = ({ attrs = {}, label = "", src = "", line = 0 } = {}) => {
  const { states, edges, laps } = parseLifecycle(src, line);
  return { name: String(label || attrs.name || ""), states, edges, laps, at: list(attrs.at) };
};

const LifecycleBlock = ({ attrs = {}, label, line, src }) => {
  const hostRef = useRef(null);
  const [error, setError] = useState(null);
  const lc = useMemo(() => declarationOf({ attrs, label, src, line }), [attrs, label, src, line]);
  const display = String(attrs.display || "").trim();
  // Stable across renders: the bag and the parse are rebuilt each render, so key off serialization.
  const key = JSON.stringify([lc, display]);

  useEffect(() => {
    const mount = hostRef.current;
    if (!mount) return undefined;
    let el;
    try {
      el = createPlacedElement({
        component: "sv-lifecycle",
        // NO DISPLAY DECLARED IS NOT A MISSING DISPLAY. The shape is derived, so the drawing that
        // can honestly carry it is derivable too — a cycle defaults to the wheel and a live split to
        // the laps, because a line handed either one draws every lap identically. `display=` picks
        // a different one and gets a refusal if it cannot say what the declaration says.
        props: { display: display || undefined, lifecycle: lc },
      });
      mount.appendChild(el);
      setError(null);
    } catch (e) {
      setError(String((e && e.message) || e));
    }
    return () => {
      if (el && el.parentNode) el.parentNode.removeChild(el);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (error)
    return (
      <span className="md-block-unknown" role="note">
        lifecycle did not draw: {error}
      </span>
    );
  return <div className="md-component md-lifecycle" ref={hostRef} style={{ display: "block" }} />;
};

// The children are parsed by the container, so these faces exist only for a stray child outside
// one — it says what it is instead of rendering as an unknown block.
export const StateFallback = ({ label, attrs = {} }) => (
  <span className="md-block-unknown" role="note">
    ::state[{label || attrs.id || "?"}] belongs inside a ::::lifecycle
  </span>
);

export default LifecycleBlock;
