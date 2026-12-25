import React, { useState } from "react";
import { fieldCount, FIELD_HOME, verbOf, age } from "./vocabulary";

// THE BLOOM — what a concept opens into when you press it.
//
// It is at the CENTRE of the dial and not off to one side, because the concept itself has moved
// there: its seat on the ring becomes an empty socket, a tether runs back to it, and its edges are
// re-anchored to the bloom's rim so they still reach their real neighbours. Nothing is a list with
// a detail pane — the thing you pressed is the middle of the graph now, and the graph bent to it.
//
// EVERY FIELD THE DOOR SHIPS IS IN HERE, including the empty ones. An absent `from=` renders as a
// struck chip reading "from — none", not as nothing: the door ships `fields` precisely so a surface
// can tell "this concept has no provenance" apart from "this surface does not show provenance", and
// collapsing those two is the omission that made the earlier cards feel like they were hiding
// things. The chips expand in place, so the addresses themselves are one press away.

const chipKinds = [
  { key: "docs", label: "docs", lead: "what documents it" },
  { key: "from", label: "from", lead: "what decided it" },
  { key: "aliases", label: "aliases", lead: "other names, one door" },
  { key: "uses", label: "uses", lead: "untyped references" },
  { key: "observations", label: "observations", lead: "notes filed against it" },
];

// IT IS MOUNTED IN TWO PLACES NOW, and the second one is a DOCUMENT. His ask 2026-12-25, with a
// shot of this card open on the dial: *"take that card, that exact card, and use it as the concept
// markdown."* So a `<concept>` block builds the same node shape and mounts this component — the one
// card, not a copy of its look. Two props are optional for exactly that reason and both are HONEST
// ABSENCES rather than switches: with no `onClose` there is no ✕, because a card that is the
// document's own prose has no dial to go back to; with no `onAddress` the provenance lists stay
// plain text, because only the markdown atom knows how to open a corpus heading or a decision
// record. The dial passes neither today and draws exactly what it drew before.
//
// AND IT HAS A PRESS-ONLY MODE — `pressOnly`, the third of those props and the one he named the
// rule for:
// *"you make the changes behind configurations … or at least some of them, because some of them
// apply across the card. The only thing that doesn't go across both instances of the card is the
// expanding."* So the collapse is built HERE, in the one card, and switched on by whoever mounts
// it. A document does (a stanza of six concepts is six rows you open, not six walls of prose); the
// dial does not, because a card you pressed a node to open is already the expansion.
//
// IT IS ONE SWITCH FOR TWO BEHAVIOURS, AND THAT IS HIS INSTRUCTION RATHER THAN A SHORTCUT: *"here's
// another configuration … it's controlled by the same mode where you could expand and de-expand.
// The hover over the block doesn't exist. It's click. Click the references to see the information.
// It's a selection … you can select the next block or you can unselect."* The two share one
// property, which is what the name says: in prose NOTHING MOVES UNLESS YOU ASK IT TO. On the dial
// hovering an edge is free — the tape sits in a fixed box over a graph. In a document the tape
// grows and shrinks inside the flow, so a hover reflows the page under the reader's eyes: *"it
// really shakes the document … it moves, it shifts everything."*
//
// THE TAPE STILL COMES FROM THE HOST EITHER WAY. However the edge is chosen — hovered or pressed —
// the card reports it through `onPeek` and the host builds the sentence, so there is one data path
// and not two.
//
// WHAT A SHUT CARD STILL SHOWS, and this is his shape rather than mine: *"the card need to be able
// to come in hiding the body — the body section and the why — and it will show the footer section
// and the header section, as like a row."* So the head, the address, the origin line, the EDGES and
// the tape stay; the aliases, the body, the Why and the provenance chips go.
//
// THE REFUSALS STAY SHUT OR OPEN, which is the one thing I decided rather than was told. An edge
// that reaches nothing is the grammar refusing a pointer that lies, and a refusal is surfaced and
// never forced past — hiding it behind a press would teach exactly the mistake the visible refusal
// exists to stop. It also sits in the same footer group as the edges it belongs to.
export default function Bloom({ node, width, height, tape, onWalk, onClose, onPeek, onAddress, pressOnly }) {
  const [open, setOpen] = useState(null);
  const [shut, setShut] = useState(!!pressOnly);
  const [picked, setPicked] = useState(null);
  if (!node) return null;
  const folded = !!pressOnly && shut;
  // IT IS A BALLOON, NOT A DISC, AND THAT IS WHY IT IS READABLE. It used to be a circle, so the
  // content had to live in the INSCRIBED SQUARE or the corners ate it — 277×277 inside a 416×416
  // footprint, 44% of the space readable and the rest round corner. His words looking at it:
  // *"the circle in the middle … so small … maybe you just have space to grow … or a balloon."*
  // A balloon spends its whole box, so the inset is now a margin rather than a geometric tax.
  const stubs = node.stubs || [];

  return (
    <div
      className={`orrery-bloom${pressOnly ? " orrery-bloom--press-only" : ""}${folded ? " orrery-bloom--shut" : ""}`}
      style={{ width, height }}
      data-key={node.key}
      // ANYWHERE ON THE CARD, his correction 2026-12-25: *"you should be able to click anywhere on
      // the card."* It was the head only, which is the table-row rule and the wrong one here — a
      // folded card IS the row, so the row is the whole thing.
      //
      // TWO PRESSES IT MUST NOT EAT, and they are why this is one handler at the root rather than
      // stopPropagation sprinkled on each control: a press that lands on a BUTTON belongs to that
      // button (the edge pills, the field chips, the provenance addresses, the ✕), and a press that
      // ends a text SELECTION is somebody copying a definition out of the body, not asking for it
      // to disappear. Checking both here means a control added later is covered by construction.
      onClick={pressOnly ? (e) => {
        if (e.target.closest("button, a, input, textarea, select")) return;
        const sel = typeof window !== "undefined" && window.getSelection && window.getSelection();
        if (sel && String(sel).trim()) return;
        setShut((v) => !v);
      } : undefined}
    >
      <div className="orrery-bloom__inner">
        <div className={`orrery-bloom__head${pressOnly ? " orrery-bloom__head--press" : ""}`}>
          {pressOnly ? (
            <button
              type="button"
              className="orrery-bloom__caret"
              aria-expanded={!folded}
              aria-label={`${folded ? "Expand" : "Collapse"} ${node.label || node.id}`}
              onClick={(e) => {
                e.stopPropagation();
                setShut((v) => !v);
              }}
            >
              {folded ? "▸" : "▾"}
            </button>
          ) : null}
          <div className="orrery-bloom__label">{node.label || node.id}</div>
          {onClose ? (
            <button
              type="button"
              className="orrery-bloom__close"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              title="back to the whole dial"
            >
              ✕
            </button>
          ) : null}
        </div>
        <div className="orrery-bloom__addr" title="the address, dialable verbatim">
          concept:{node.scope}:{node.id}
        </div>
        <div className="orrery-bloom__origin">
          <span className="orrery-bloom__home">{node.home || "no home file recorded"}</span>
          {node.at ? <span className="orrery-bloom__age">· {age(node.at)}</span> : null}
          <span className="orrery-bloom__deg">
            · {node.out.length} out / {node.in.length} in
          </span>
        </div>

        <div className="orrery-bloom__scroll">
          {folded ? null : (
            <>
          {node.aliases && node.aliases.length ? (
            <div className="orrery-bloom__aliases">
              <span className="orrery-bloom__aliases-lead">also answers to</span>
              {node.aliases.map((a) => (
                <span key={a} className="orrery-bloom__alias">
                  {a}
                </span>
              ))}
            </div>
          ) : null}

          <div className="orrery-bloom__body">{node.body || <em>no body — a drawer, not a concept</em>}</div>

          {node.why ? (
            <div className="orrery-bloom__why">
              <span className="orrery-bloom__why-lead">Why</span>
              {node.why}
            </div>
          ) : (
            <div className="orrery-bloom__why orrery-bloom__why--absent">
              <span className="orrery-bloom__why-lead">Why</span>
              none recorded
            </div>
          )}

          <div className="orrery-bloom__chips">
            {chipKinds.map(({ key, label, lead }) => {
              const n = fieldCount(node, key);
              const on = open === key;
              return (
                <button
                  key={key}
                  type="button"
                  title={`${label} — ${lead}`}
                  className={`orrery-bloom__chip${n ? "" : " orrery-bloom__chip--empty"}${on ? " orrery-bloom__chip--open" : ""}`}
                  onClick={() => setOpen(on ? null : key)}
                >
                  {label} <b>{n || "none"}</b>
                </button>
              );
            })}
          </div>

          {open ? (
            <ul className="orrery-bloom__list">
              {(node[open] || []).length ? (
                (node[open] || []).map((v) =>
                  onAddress && (open === "docs" || open === "from") ? (
                    <li key={v} className="orrery-bloom__item orrery-bloom__item--press">
                      <button type="button" onClick={(e) => onAddress(open, v, e.currentTarget)}>
                        {v}
                      </button>
                    </li>
                  ) : (
                    <li key={v} className="orrery-bloom__item">
                      {v}
                    </li>
                  ),
                )
              ) : (
                <li className="orrery-bloom__item orrery-bloom__item--empty">
                  the field exists on every concept and this one carries nothing — {FIELD_HOME[open]}
                </li>
              )}
            </ul>
          ) : null}
            </>
          )}

          {/* THE EDGES THAT POINT NOWHERE live here and nowhere else, because they have no
              neighbour seat to aim at. The grammar refuses them VISIBLY on purpose — silence
              would teach the mistake — so they are named with the address that failed. */}
          {stubs.length ? (
            <div className="orrery-bloom__stubs">
              <div className="orrery-bloom__stubs-lead">edges that reach nothing</div>
              {stubs.map((s, i) => (
                <div key={`${s.verb}-${s.to}-${i}`} className={`orrery-bloom__stub orrery-bloom__stub--${s.kind}`}>
                  <span className="orrery-bloom__stub-verb">{s.verb}</span>
                  <code>{s.to}</code>
                  <span className="orrery-bloom__stub-kind">
                    {s.kind === "refused"
                      ? "refused — not a concept address"
                      : s.kind === "self"
                        ? "points at itself"
                        : "no concept at that address"}
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          <div className="orrery-bloom__relations">
            {[...node.out.map((e) => ({ e, dir: "out" })), ...node.in.map((e) => ({ e, dir: "in" }))].map(({ e, dir }) => {
              const v = verbOf(e.verb);
              const otherKey = dir === "out" ? e.to : e.from;
              return (
                <button
                  key={e.key}
                  type="button"
                  className={`orrery-bloom__rel orrery-bloom__rel--${dir} orrery-bloom__rel--${v.tone}${
                    pressOnly && picked === e.key ? " orrery-bloom__rel--picked" : ""
                  }`}
                  aria-pressed={pressOnly ? picked === e.key : undefined}
                  onMouseEnter={pressOnly ? undefined : () => onPeek && onPeek(e.key)}
                  onMouseLeave={pressOnly ? undefined : () => onPeek && onPeek(null)}
                  onClick={
                    pressOnly
                      ? () => {
                          const next = picked === e.key ? null : e.key;
                          setPicked(next);
                          if (onPeek) onPeek(next);
                        }
                      : () => onWalk && onWalk(otherKey)
                  }
                  title={e.relationship || v.reads}
                >
                  <span className="orrery-bloom__rel-arrow">{dir === "out" ? "→" : "←"}</span>
                  <span className="orrery-bloom__rel-verb">{e.verb}</span>
                  <span className="orrery-bloom__rel-target">{otherKey.split(":").pop()}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* THE TAPE — the hovered edge's own sentence. `relationship=` carries the substance of the
            RELATING and `why=` the reason that lives at neither endpoint; zero of the eighty live
            edges carried a why when this was built, because nothing had ever rendered one. */}
        <div className={`orrery-bloom__tape${tape ? " orrery-bloom__tape--on" : ""}`}>
          {tape ? (
            <>
              <span className="orrery-bloom__tape-sentence">
                {tape.fromLabel} <b>{tape.verb}</b> {tape.toLabel}
              </span>
              {tape.relationship ? <span className="orrery-bloom__tape-rel">{tape.relationship}</span> : null}
              {tape.why ? <span className="orrery-bloom__tape-why">why: {tape.why}</span> : null}
            </>
          ) : (
            // THE IDLE FOOTER TELLS THE TRUTH ABOUT WHETHER THERE IS ANYTHING TO HOVER. A card with
            // no edges at all used to invite a gesture that could not be made — visible the moment
            // the fold made this strip the bottom of a one-line row, on a concept nobody had
            // connected to anything yet.
            <span className="orrery-bloom__tape-idle">
              {node.out.length + node.in.length + stubs.length
                ? pressOnly
                  ? "press an edge to read what it says"
                  : "hover an edge to read what it says"
                : "no edges — this concept reaches nothing and nothing reaches it"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
