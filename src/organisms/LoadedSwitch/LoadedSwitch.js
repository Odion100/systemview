// THE CONVERGENCE SWITCH FOR THE LOADED ROWS — rfc-execution §2.5, his standing procedure: a UI
// surface is built three ways by three subagents off minimal briefs, brought in SWITCHABLE so he
// converges by eye in the live window, and the losers are DELETED after the pick.
//
// TEMPORARY BY DESIGN. The concept browser's toggle stopped being one of these the moment he picked
// and became two permanent readings; this one is still scaffolding, and when he picks, the winner is
// mounted directly on the profile and this folder goes with the two that lost.
//
// All three read the SAME door with the same prop, so the comparison is about the surface and
// nothing else — if one of them looks better because it had better data, the convergence is
// measuring the wrong thing.
import React, { useState } from "react";
import LoadedLedger from "../LoadedLedger/LoadedLedger";
import LoadedLifelines from "../LoadedLifelines/LoadedLifelines";
import LoadedTenancy from "../LoadedTenancy/LoadedTenancy";

const KEY = "sv-loaded-variant";

// Labelled by what each one DOES, not by which agent built it: "L1" alone would make him press one
// to find out what it is, which is a look he pays for and learns nothing from.
export const VARIANTS = [
  ["ledger", "Ledger", LoadedLedger],
  ["lifelines", "Lifelines", LoadedLifelines],
  ["tenancy", "Tenancy", LoadedTenancy],
];

export function readPick() {
  try {
    const saved = window.localStorage.getItem(KEY);
    return VARIANTS.some(([k]) => k === saved) ? saved : "ledger";
  } catch {
    return "ledger";
  }
}

const LoadedSwitch = ({ agent = null }) => {
  const [pick, setPick] = useState(readPick);
  const choose = (k) => {
    setPick(k);
    try {
      window.localStorage.setItem(KEY, k);
    } catch {
      /* storage off — the in-memory pick still holds for this visit */
    }
  };
  const entry = VARIANTS.find(([k]) => k === pick) || VARIANTS[0];
  const View = entry[2];

  return (
    <div className="agent-profile__loaded">
      <div className="agent-profile__loaded-head">
        <span className="agent-profile__loaded-word">loaded</span>
        <div className="ctx-page__views" role="group" aria-label="Loaded-rows variation">
          {VARIANTS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={`ctx-page__view${pick === k ? " ctx-page__view--on" : ""}`}
              aria-pressed={pick === k}
              onClick={() => choose(k)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <View agent={agent} />
    </div>
  );
};

export default LoadedSwitch;
