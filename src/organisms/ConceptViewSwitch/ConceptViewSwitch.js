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
import LoadedTenancy from "../LoadedTenancy/LoadedTenancy";

const KEY = "sv-concept-view";

// Each entry says what the READING is in the label. The keys are `graph` and `table` rather than
// ordinals, because an ordinal is only meaningful while there is a competition.
// THE CLIFF IS A THIRD READING, AND IT IS A VIEW RATHER THAN A PANE IN THE DRAWER. His instruction
// 2026-12-25: *"have another view where you could see those charts that show when it's falling off a
// cliff."* The drawer is the glance — rows, with each row carrying whether it survives — and the
// drawing of WHEN things fell off belongs where there is room for an axis.
//
// IT IS NOT A NEW CHART. `LoadedTenancy` already draws the cliff as geometry: one age axis, every
// tenancy against it, and the compaction as a vertical rule dropped through every lane. Building a
// fourth drawing of the same fact to satisfy the word "chart" would be inventing work; what was
// actually missing is that it had no NAME and no home except a convergence switcher.
//
// AND THE CHOICE BETWEEN THE THREE IS MADE HERE, NOT BY HIM. *"That outweighs everything I said
// before because it's just annoying trying to choose."* Tenancy is the pick: it is the only one of
// the three whose whole design is the cliff, and the rule passing unbroken through the standing
// register is that distinction drawn rather than labelled. Ledger and Lifelines go with the losers.
export const VIEWS = [
  ["graph", "Orrery", ConceptOrrery],
  ["table", "Table", ConceptTable],
  ["cliff", "Cliff", LoadedTenancy],
];

// THE CLIFF READING IS PER-AGENT AND THE OTHER TWO ARE NOT (RFC-097 d2 — the browser is not
// per-agent). So it is the one view that can be asked for with nothing to answer about, and
// "nobody is selected" has to read as itself rather than as an empty chart.
export const NEEDS_AGENT = new Set(["cliff"]);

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
      {NEEDS_AGENT.has(entry[0]) && !agent ? (
        <div className="ctx-graph-switch__msg">
          <strong>No agent selected.</strong>
          <p>
            The cliff is read against one agent&apos;s own holds and dials, so there is nothing to draw until one is
            chosen. The other two readings are over the whole set and do not need one.
          </p>
        </div>
      ) : (
        <View agent={agent} />
      )}
    </div>
  );
};

export default ConceptViewSwitch;
