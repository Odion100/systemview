import React, { useCallback, useRef } from "react";
import Ring from "./Ring";
import { readMark } from "../../reviewMark";
import DocCard, { fromBead } from "../../../../molecules/DocCard/DocCard";
import { HUES } from "./floor";

// ─── ONE BEAD ──────────────────────────────────────────────────────────────────────────────────
//
// A document, standing at its station, wearing its own progress and the mark of whatever it wants
// from him. IT NO LONGER OPENS ON ITS BODY — his ruling, 2026-11-06: *"Nothing should actually be
// clicked to travel, except an explicit symbol, like an arrow."* The arrow (`→`) is that symbol
// and the only thing here that travels; the body is either a SELECTION (an arc bead publishes its
// arc to the stack and everything below narrows to it) or plain reading.
//
// The arrow is a SIBLING of the body, never a child, because a selectable body is a button and a
// button inside a button is not markup.
const Bead = ({ bead, onOpen, onPick, picked = false }) => {
  const host = useRef(null);
  // The card is `position: fixed`, so it escapes the three overflow ancestors between a bead and
  // the page — the rail scrolls, the tile stack and the viewer both clip. Fixed has no anchor of
  // its own, so the coordinates are measured here, flipping below the bead when there is no room
  // above and clamping to the viewport sideways.
  const place = useCallback(() => {
    const el = host.current;
    const card = el && el.querySelector(".dba-card");
    if (!card) return;
    const r = el.getBoundingClientRect();
    card.style.visibility = "hidden";
    card.style.display = "flex";
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    card.style.display = "";
    card.style.visibility = "";
    const above = r.top - h - 8 >= 0;
    card.style.top = `${above ? r.top - h - 8 : r.bottom + 8}px`;
    card.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.left))}px`;
  }, []);
  const face = (
    <>
      {/* A BEAD IS ONE DOCUMENT, so it reads its own mark — `marksFor` is the pass for a LIST and
          would be a map of one here. Same store, same key, same answer as the list tile's dot. */}
      <Ring
        ratio={bead.ratio}
        hue={HUES[bead.kind]}
        drains={bead.drains}
        review={readMark(typeof localStorage === "undefined" ? null : localStorage, bead.project, bead.path)}
      />
      <span className="dbb-bead__id">{bead.id}</span>
      {bead.mark ? <span className="dbb-bead__mark">{bead.mark}</span> : null}
    </>
  );
  return (
    <span
      ref={host}
      onMouseEnter={place}
      onFocus={place}
      className={`dbb-bead${bead.press ? " is-press" : ""}${bead.work ? " is-work" : ""}${bead.stale ? " is-stale" : ""}${
        picked ? " is-on" : ""
      }`}
      style={{ "--hue": HUES[bead.kind] }}
    >
      {onPick ? (
        <button
          type="button"
          className="dbb-bead__body"
          aria-pressed={picked}
          onClick={() => onPick(bead)}
          title={picked ? "showing only this arc below — press to show everything" : "press to show only this arc below"}
        >
          {face}
        </button>
      ) : (
        <span className="dbb-bead__body">{face}</span>
      )}
      <button
        type="button"
        className="dbb-bead__go"
        title={`open ${bead.id}`}
        aria-label={`open ${bead.id}`}
        onClick={() => onOpen(bead)}
      >
        →
      </button>
      <DocCard {...fromBead(bead)} quiet />
    </span>
  );
};

export default Bead;
