import React from "react";
import Ring from "./Ring";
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
// The document's own words, as a card rather than a `title=` string. Outside both buttons and
// aria-hidden, so neither button's name picks it up.
const BeadCard = ({ bead }) => (
  <span className="dbb-card" aria-hidden="true">
    <b className="dbb-card__id">
      <span className="dbb-card__kind">{bead.kind}</span> {bead.id}
    </b>
    {bead.title ? <i className="dbb-card__title">{bead.title}</i> : null}
    {bead.project ? <span className="dbb-card__project">{bead.project}</span> : null}
    {bead.says ? <span className="dbb-card__says">{bead.says}</span> : null}
    {bead.warn ? <span className="dbb-card__warn">{bead.warn}</span> : null}
    {bead.owes ? <span className="dbb-card__owes">{bead.owes}</span> : null}
    {bead.stale ? <span className="dbb-card__stale">the file has changed since this was parsed</span> : null}
  </span>
);

const Bead = ({ bead, onOpen, onPick, picked = false }) => {
  const face = (
    <>
      <Ring ratio={bead.ratio} hue={HUES[bead.kind]} drains={bead.drains} />
      <span className="dbb-bead__id">{bead.id}</span>
      {bead.mark ? <span className="dbb-bead__mark">{bead.mark}</span> : null}
    </>
  );
  return (
    <span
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
      <BeadCard bead={bead} />
    </span>
  );
};

export default Bead;
