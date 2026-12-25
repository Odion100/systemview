// THE TWO WAYS OF LOOKING AT THE CONCEPT SET — and this stopped being a convergence switch the
// moment he picked. His ruling, 2026-12-24, after looking at the two graphs in the live window:
// *"I don't like the constellation one, but I do like the other one. So get rid of the
// constellations… And then we need to have another view that's just like a table of objects…
// And then that would be the two options on the concept. You could keep this toggle. Because it's
// not enough to see the graph. You've got to also see a regular table."*
//
// So this is PERMANENT now, and it is not a variation picker: the two entries are two genuine
// READINGS of one set, kept side by side because they answer different questions. The orrery
// answers *how is this connected* — the scope ladder as geometry, edges as the subject. The table
// answers *what is there, and what does each one hold* — a row per concept, expandable to the whole
// record. Neither is a worse version of the other, which is why neither is going away.
//
// It still holds no context, no provider and no styles of its own: the two buttons wear
// `ctx-page__view`, the same class the page's own view tabs wear, so the toggle costs the
// stylesheet nothing and cannot drift from the tabs above it.
//
// The pick rides localStorage so it survives the window's self-swap (App.js replaces the bundle on
// a quiet moment; a pick held only in memory would be lost whenever a build lands).
import React, { useState } from "react";
import ConceptOrrery from "../ConceptOrrery/ConceptOrrery";
import ConceptTable from "../ConceptTable/ConceptTable";

const KEY = "sv-concept-view";

// Each entry says what the READING is in the label. The keys are `graph` and `table` rather than
// ordinals, because an ordinal is only meaningful while there is a competition.
export const VIEWS = [
  ["graph", "Orrery", ConceptOrrery],
  ["table", "Table", ConceptTable],
];

export function readPick() {
  try {
    const saved = window.localStorage.getItem(KEY);
    return VIEWS.some(([k]) => k === saved) ? saved : "graph";
  } catch {
    return "graph";
  }
}

// `agent` RIDES THROUGH TO THE TABLE AND NOT TO THE ORRERY. Both read the whole set (RFC-097 d2 —
// the browser is not per-agent); only the table grew a per-agent CLIFF column, and the orrery has no
// row to hang one on.
const ConceptViewSwitch = ({ agent = null }) => {
  const [pick, setPick] = useState(readPick);
  const choose = (k) => {
    setPick(k);
    try {
      window.localStorage.setItem(KEY, k);
    } catch {
      /* storage off — the in-memory pick still holds for this visit */
    }
  };
  const entry = VIEWS.find(([k]) => k === pick) || VIEWS[0];
  const View = entry[2];

  return (
    <div className="ctx-graph-switch">
      <div className="ctx-page__views" role="group" aria-label="How to read the concept set">
        {VIEWS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            className={`ctx-page__view${pick === k ? " ctx-page__view--on" : ""}`}
            aria-pressed={pick === k}
            title={`${k} — ${label}`}
            onClick={() => choose(k)}
          >
            {label}
          </button>
        ))}
      </div>
      <View agent={agent} />
    </div>
  );
};

export default ConceptViewSwitch;
