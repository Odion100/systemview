import React, { useState } from "react";
import LoadedTenancy from "../LoadedTenancy/LoadedTenancy";
import LoadedRows from "../LoadedRows/LoadedRows";
import LoadedClocks from "../LoadedClocks/LoadedClocks";
import "./styles.scss";

// THE RAIL — three presentations of one answer, and nothing ever asks him to settle it.
//
// The previous three-way (RFC-097 slice 2b) was a CONVERGENCE: variations existed to be judged,
// a press was owed, and he cancelled it with heat — "it's just annoying trying to choose" — so
// the winner became the base and the losers were deleted (fab82d9e). This is the other shape he
// then asked for by name: a STANDING switcher. All three live, his pick persists, no verdict is
// ever demanded, and a presentation that stops earning its seat is deleted by an ordinary edit
// rather than by a judgment ceremony.
//
// The three share one door, one λ (the same storage key, asserted in each suite), and the lane
// layer — what differs is the center of gravity: the LEDGER draws WHEN (spans on one age axis),
// ROWS draws the SCAN (one interleaved list by age at entry), CLOCKS draws the ROT (each row's
// own curve from its own last delivery — the per-row geometry slice 7 grows into).

const KEY = "sv-loaded-context-view";

const VIEWS = [
  ["ledger", "ledger", LoadedTenancy],
  ["rows", "rows", LoadedRows],
  ["clocks", "clocks", LoadedClocks],
];

const readView = () => {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) || "null");
    if (VIEWS.some(([k]) => k === v)) return v;
  } catch {
    /* torn value — the default stands */
  }
  return "ledger";
};

export default function LoadedContextRail({ agent }) {
  const [view, setView] = useState(readView);
  const pick = (k) => {
    setView(k);
    try {
      window.localStorage.setItem(KEY, JSON.stringify(k));
    } catch {
      /* storage off — the switch still works, it just resets next visit */
    }
  };
  const Active = (VIEWS.find(([k]) => k === view) || VIEWS[0])[2];
  return (
    <div className="lcr">
      <div className="lcr__rail" role="tablist" aria-label="loaded context presentations">
        {VIEWS.map(([k, word]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={view === k}
            className={`lcr__tab${view === k ? " lcr__tab--on" : ""}`}
            onClick={() => pick(k)}
          >
            {word}
          </button>
        ))}
      </div>
      <Active agent={agent} />
    </div>
  );
}
