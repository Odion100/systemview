// THE CONCEPT SET HAS TWO READINGS AND ONE CONTROL — and the control is not a tab, in its markup
// as well as in its shape.
//
// HIS INSTRUCTION, 2026-12-25: *"When you go to the concepts, you arrive at the table. It's not a
// tab. And then there's an icon that allows you to see it as a graph."*
//
// HIS CORRECTION THE SAME DAY, after looking at what I shipped: *"I told you I didn't want tabs,
// right? So now you have a tab there that's kind of switches between, it's designed like a tab. Why
// don't you just make that shit into a circle, wrap it, have the icon there. And put that fucking
// shit in the same row as all the tabs… and push it all the way to the right. So this page can have
// its fucking space without the extra row for a fucking weird ass tab."*
//
// He was right in the most literal possible way: the first version wore `.ctx-page__views` and
// `.ctx-page__view` — the page tabs' OWN classes — in a row of its own directly under the real tab
// row. It was not merely tab-shaped, it was the same component with one child. So:
//
//   · the control is a CIRCLE (`.ctx-page__orb`), not a tab;
//   · it lives in the PAGE'S tab row, pushed hard right, so Concepts keeps the height the second
//     row was taking;
//   · it draws ONLY on the Concepts view — his check, *"obviously the icon would only show when
//     you're in the concepts page, right?"* — which falls out of the page rendering it under the
//     same condition as the view itself, rather than from a flag inside this file.
//
// WHICH IS WHY THE PICK LIVES ON THE PAGE NOW. The control and the view are no longer siblings in
// one container — one sits in the tab row and the other below it — so a component owning both
// cannot exist without a portal. The page already owns `view` and the url state; it owns this too,
// and this module keeps the parts that are genuinely about the readings: what they are, how a pick
// is read back, and which of them renders.
import React from "react";
import ConceptOrrery from "../ConceptOrrery/ConceptOrrery";
import ConceptTable from "../ConceptTable/ConceptTable";

const KEY = "sv-concept-view";

// TABLE FIRST — it is the LANDING, and the order here is what says so.
export const VIEWS = [
  ["table", "Table", ConceptTable],
  ["graph", "Orrery", ConceptOrrery],
];

// NOTHING HERE IS PER-AGENT. The concept set is the set whoever is selected (RFC-097 d2); the one
// reading that WAS per-agent — the cliff — is a page of its own, opened from the band's ◎.
export const NEEDS_AGENT = new Set();

// A PICK STORED BEFORE THIS DESIGN — `cliff`, or one of the A/B/C round's keys — FALLS BACK TO THE
// TABLE rather than stranding whoever last looked at it on a blank frame.
export function readPick() {
  try {
    const saved = window.localStorage.getItem(KEY);
    return VIEWS.some(([k]) => k === saved) ? saved : "table";
  } catch {
    return "table";
  }
}

export function writePick(next) {
  try {
    window.localStorage.setItem(KEY, next);
  } catch {
    /* storage off — the in-memory pick still holds for this visit */
  }
}

/**
 * THE CIRCLE, for the page's own tab row. It says where it TAKES you rather than which of two modes
 * is lit: a pair of buttons with one pressed is the tab bar this replaced.
 */
export const ConceptViewToggle = ({ pick = "table", onToggle }) => {
  const showingGraph = pick === "graph";
  return (
    <button
      type="button"
      className={`ctx-page__orb${showingGraph ? " ctx-page__orb--on" : ""}`}
      aria-pressed={showingGraph}
      aria-label={showingGraph ? "Back to the table of concepts" : "See the concept set as a graph"}
      title={showingGraph ? "Back to the table of concepts" : "See the concept set as a graph"}
      onClick={() => onToggle && onToggle(showingGraph ? "table" : "graph")}
    >
      {showingGraph ? "▦" : "◍"}
    </button>
  );
};

const ConceptViewSwitch = ({ pick = "table" }) => {
  const entry = VIEWS.find(([k]) => k === pick) || VIEWS[0];
  const View = entry[2];
  return <View />;
};

export default ConceptViewSwitch;
