// CONCEPTS ARRIVES AT THE TABLE. ONE ICON GIVES YOU THE GRAPH.
//
// His instruction 2026-12-25, said twice because the first version of this did not do it: *"When you
// go to the concepts, you arrive at the table. It's not a tab. And then there's an icon that allows
// you to see it as a graph. That's it."*
//
// ── WHAT THIS FILE USED TO BE, AND WHY EACH PART WENT ─────────────────────────────────────────────
//
// A THREE-TAB BAR — `Orrery | Table | Cliff` — DEFAULTING TO GRAPH. So the table was not merely one
// tab among three, it was not even the landing: arriving at Concepts drew the orrery and the table
// had to be asked for. The tab bar is gone and the table is the surface; the orrery is behind a
// single control.
//
// THE CLIFF WAS THE THIRD TAB AND IT IS NOW A PAGE OF ITS OWN, opened from the context drawer's icon
// as a document tab (`kind: "cliff"`, `tabRoutes.js`). His reasoning is the one that matters here and
// it is not about layout: *"Cliff is about what a particular agent has loaded."* It is a reading of
// ONE AGENT'S tenancy, and this surface is the concept SET — which is why the cliff needed a
// per-agent guard here that neither of the other readings did, and why that guard reads in
// retrospect as the design telling us the view was in the wrong place.
//
// AND THE TABLE IS AGENT-NEUTRAL AGAIN. It had grown a per-agent CLIFF column, which is the same
// category error one level in: a concept does not fall off a cliff, an agent's hold on one does.
// `agent` no longer rides into this component at all.
//
// THE PICK STILL RIDES localStorage, and that is not habit — `App.js` swaps the served bundle at a
// quiet moment, so a pick held only in memory is lost whenever a build lands while he is reading.
import React, { useState } from "react";
import ConceptOrrery from "../ConceptOrrery/ConceptOrrery";
import ConceptTable from "../ConceptTable/ConceptTable";

const KEY = "sv-concept-view";

// TWO READINGS, AND THE TABLE IS FIRST BECAUSE FIRST IS WHAT "YOU ARRIVE AT" MEANS. The keys are
// `table` and `graph` rather than ordinals: an ordinal is only meaningful while there is a
// competition, and this stopped being one.
export const VIEWS = [
  ["table", "Table", ConceptTable],
  ["graph", "Orrery", ConceptOrrery],
];

// KEPT, AND DELIBERATELY EMPTY. Nothing here needs an agent any more — the one view that did was the
// cliff, and it left. The export stays because it is the seam that says "some reading might be
// per-agent", and a caller or a spec asking the question should get an answer rather than a crash;
// what it must never do again is be non-empty on this surface, because a per-agent reading of the
// concept SET is the error this change undoes.
export const NEEDS_AGENT = new Set();

// THE TABLE IS THE DEFAULT, and the fallback for anything unreadable. A stored `cliff` from before
// this change names a view that no longer lives here, so it resolves to the table rather than to an
// empty frame — somebody who last looked at the cliff gets the landing, not a blank.
export function readPick() {
  try {
    const saved = window.localStorage.getItem(KEY);
    return VIEWS.some(([k]) => k === saved) ? saved : "table";
  } catch {
    return "table";
  }
}

const ConceptViewSwitch = () => {
  const [pick, setPick] = useState(readPick);
  const showingGraph = pick === "graph";
  const toggle = () => {
    const next = showingGraph ? "table" : "graph";
    setPick(next);
    try {
      window.localStorage.setItem(KEY, next);
    } catch {
      /* storage off — the in-memory pick still holds for this visit */
    }
  };
  const entry = VIEWS.find(([k]) => k === pick) || VIEWS[0];
  const View = entry[2];

  return (
    <div className="ctx-graph-switch">
      {/* ONE CONTROL, AND IT SAYS WHERE IT TAKES YOU rather than which of two modes is lit. A pair of
          buttons with one pressed is a tab bar wearing different clothes; what was asked for is an
          icon that gets you the graph and gets you back. */}
      <div className="ctx-page__views" role="group" aria-label="Read the concept set as a graph">
        <button
          type="button"
          className={`ctx-page__view${showingGraph ? " ctx-page__view--on" : ""}`}
          aria-pressed={showingGraph}
          title={showingGraph ? "Back to the table of concepts" : "See the concept set as a graph"}
          onClick={toggle}
        >
          {showingGraph ? "▦" : "◍"}
        </button>
      </div>
      <View />
    </div>
  );
};

export default ConceptViewSwitch;
