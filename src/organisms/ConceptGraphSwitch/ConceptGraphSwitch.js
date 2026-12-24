// THE CONVERGENCE SWITCH FOR THE CONCEPTS BROWSER — rfc-execution §2.5, his standing procedure: a
// UI surface is built several ways by several subagents, brought in SWITCHABLE so he converges by
// eye in the live window, and the losers are DELETED after the pick. Two graphs came back for
// RFC-097's browser, so this is the one mount point the Context page's `concepts` view renders and
// it chooses between them.
//
// TEMPORARY BY DESIGN, exactly like `conceptVariants.js` is for the card: when he picks, the winner
// is mounted directly on the page and this folder goes with the loser. It is scaffolding, never
// architecture — which is why it holds no context, no provider, and no styles of its own: the two
// buttons wear `ctx-page__view`, the same class the page's own view tabs wear, so the switch costs
// the stylesheet nothing and cannot drift from the tabs above it.
//
// The pick rides localStorage so it survives the window's self-swap (App.js replaces the bundle on
// a quiet moment; a pick held only in memory would be lost at exactly the moment he is comparing).
import React, { useState } from "react";
import ConceptsGraph from "../ConceptsGraph/ConceptsGraph";
import ConceptOrrery from "../ConceptOrrery/ConceptOrrery";

const KEY = "sv-concept-graph";

// Each entry says what the variation IS in the label, not which agent built it — he is picking a
// surface, and "G1"/"G2" alone would make him press one to find out what it is.
export const GRAPHS = [
  ["G1", "Constellation", ConceptsGraph],
  ["G2", "Orrery", ConceptOrrery],
];

export function readPick() {
  try {
    const saved = window.localStorage.getItem(KEY);
    return GRAPHS.some(([k]) => k === saved) ? saved : "G1";
  } catch {
    return "G1";
  }
}

const ConceptGraphSwitch = () => {
  const [pick, setPick] = useState(readPick);
  const choose = (k) => {
    setPick(k);
    try {
      window.localStorage.setItem(KEY, k);
    } catch {
      /* storage off — the in-memory pick still holds for this visit */
    }
  };
  const entry = GRAPHS.find(([k]) => k === pick) || GRAPHS[0];
  const View = entry[2];

  return (
    <div className="ctx-graph-switch">
      <div className="ctx-page__views" role="group" aria-label="Concepts browser variation">
        {GRAPHS.map(([k, label]) => (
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
      <View />
    </div>
  );
};

export default ConceptGraphSwitch;
