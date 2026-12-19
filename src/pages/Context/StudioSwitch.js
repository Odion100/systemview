import React from "react";
import "./studioswitch.scss";

// WHICH AGENT STUDIO — a pick he makes on the screen, not one an agent made in a branch.
//
// His ruling, 2026-12-12: alternatives do not stay in lanes, they end up on the screen as
// switchers and are cleaned up once he picks one or a combination. Variant C was built in a
// worktree and never arrived, so B was winning by default — which is the state that ruling
// exists to prevent.
//
// THIS FILE IS SCAFFOLDING WITH A PLANNED DEATH. It sits in the page rather than inside either
// studio so that cleanup is a deletion and not an extraction: when the pick lands, this file,
// its stylesheet, the loser's folder and the three lines in Context.js go in one commit.

export const STUDIOS = [
  ["b", "B · the dossier", "the surface that is live today"],
  ["c", "C · the profile dossier", "a rail of profiles, five facet cards, one dirty-tracked save"],
];

const KEY = "sv.ctx.studio";

// B IS THE DEFAULT because B is what is already on his screen. A switcher arriving is not a
// reason for the surface under it to change; an unreadable key reads as B for the same reason.
export function loadStudio() {
  try {
    const v = window.localStorage.getItem(KEY);
    return STUDIOS.some(([id]) => id === v) ? v : "b";
  } catch {
    return "b";
  }
}

export function saveStudio(id) {
  try {
    window.localStorage.setItem(KEY, id);
  } catch {
    /* a refused write loses the preference, never the switch */
  }
  return id;
}

export default function StudioSwitch({ pick, onPick }) {
  return (
    <div className="studioswitch">
      <span className="studioswitch__says">two versions of this surface — keep the one you want</span>
      <span className="studioswitch__picks">
        {STUDIOS.map(([id, label, why]) => (
          <button
            key={id}
            type="button"
            className={`studioswitch__tab${id === pick ? " is-on" : ""}`}
            title={why}
            aria-pressed={id === pick}
            onClick={() => onPick(id)}
          >
            {label}
          </button>
        ))}
      </span>
    </div>
  );
}
