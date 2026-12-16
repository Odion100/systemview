import React from "react";
import { fillStyle } from "../../atoms/meterWidth";
import "./styles.scss";

// How far the bar has REACHED — done plus the marked-but-unproved middle, which is the same
// fraction the ring draws and the same one the document's own ::claims bar reports. Without it the
// words lead with `done`, which is zero wherever nothing carries a proof, and a card saying "0 of
// 30" sits next to a ring that is visibly 13% full.
const reached = (bar) => (bar && bar.total > 0 ? Math.round(((bar.done + bar.extra) / bar.total) * 100) : 0);

export const KIND_WORD = { rfc: "RFC", arc: "arc", gap: "gap", report: "report" };

/** The kind's letter in the kind's colour — the legend for every mark, bead and row. */
export const Chip = ({ kind, children }) => (
  <span className={`dba-chip dba-chip--${kind}`}>{children || KIND_WORD[kind] || kind}</span>
);

/**
 * What a document says about itself on hover.
 *
 * One component for every surface that shows one, so extending the card extends it everywhere —
 * the A track's marks and rows and the B track's beads all mount this. Each surface maps its own
 * shape onto these props and keeps its own POSITIONING in its own stylesheet; what the card is
 * made of lives here.
 *
 * `quiet` renders it aria-hidden instead of as a tooltip, for a host that already names itself and
 * would otherwise fold the whole card into its accessible name.
 */
const DocCard = ({ kind, id, title, project, state, bar, notes = [], quiet = false }) => (
  <span className="dba-card" {...(quiet ? { "aria-hidden": "true" } : { role: "tooltip" })}>
    <b className="dba-card__id">
      <Chip kind={kind} /> {id}
    </b>
    <i className="dba-card__title">{title || "untitled"}</i>
    {project ? <span className="dba-card__project">{project}</span> : null}
    {state ? <span className="dba-card__state">{state}</span> : null}
    {bar ? (
      <span className="dba-card__bar">
        <span className="dba-bar">
          <span className="dba-bar__done" style={fillStyle(bar.done, bar.total)} />
          <span className="dba-bar__extra" style={fillStyle(bar.extra, bar.total)} />
        </span>
        <em>
          <b className="dba-card__pct">{reached(bar)}%</b> {bar.done} of {bar.total} {bar.unitWord} {bar.doneWord}
          {bar.extra ? ` · ${bar.extra} ${bar.extraWord}` : ""}
        </em>
      </span>
    ) : null}
    {notes.map((n) =>
      n.tone === "quiet" ? (
        <span key={n.key} className="dba-card__stale">
          {n.text}
        </span>
      ) : (
        <span key={n.key} className={`dba-card__owes is-${n.tone}`}>
          {n.text}
        </span>
      ),
    )}
  </span>
);

/** A track-A mark or row. */
export const fromMark = (m) => ({
  kind: m.kind,
  id: m.id,
  title: m.title,
  state: m.line || m.station,
  bar: m.bar,
  notes: [
    ...(m.owes || []).map((o) => ({
      key: o.key,
      tone: o.group,
      text: `${o.group === "press" ? "needs your press" : "outstanding"} — ${o.says}`,
    })),
    ...(m.stale ? [{ key: "stale", tone: "quiet", text: "the file has moved since anybody parsed it" }] : []),
    ...(m.missing ? [{ key: "gone", tone: "quiet", text: "the registry points at a file that is gone" }] : []),
    ...(m.fixture ? [{ key: "fixture", tone: "quiet", text: "a proof fixture, not work" }] : []),
  ],
});

/** A track-B bead. */
export const fromBead = (b) => ({
  kind: b.kind,
  id: b.id,
  title: b.title,
  project: b.project,
  state: b.says,
  bar: b.bar,
  notes: [
    ...(b.warn ? [{ key: "warn", tone: "warn", text: b.warn }] : []),
    ...(b.owes ? [{ key: "owes", tone: "work", text: b.owes }] : []),
    ...(b.stale ? [{ key: "stale", tone: "quiet", text: "the file has changed since this was parsed" }] : []),
  ],
});

export default DocCard;
