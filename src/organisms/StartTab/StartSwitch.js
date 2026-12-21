import React, { useState } from "react";
import { useOpenByPath } from "../CenterTabs/CenterTabs";
import { openTab } from "../../pages/SystemView/tabsStore";
import { VARIANTS, FALLBACK, variantFor } from "./variants";
import StartC from "./c/StartC";
import "./styles.scss";

// THE SWITCHER — pills, then the page. Same costume as the dashboard's page strip, because they
// answer the same question: whose version of this am I looking at.
//
// THE DOOR IS SHARED, NOT COPIED. `useOpenByPath` already resolves a typed path, lists the
// directory part, filters by the basename fragment, keeps recents and opens the address — the
// popup's whole machine. Every variant takes it as a prop, so three versions of this page cannot
// drift into three answers about what "open" means, and a fix to resolution reaches all of them.
// What a variant owns is the LOOK and the reach: what it shows before you type, whether it
// searches content as well as names, how it lays the three halves out.

const PICK_KEY = "sv.startTab.variant";

const loadPick = () => {
  try {
    return localStorage.getItem(PICK_KEY) || FALLBACK;
  } catch {
    return FALLBACK;
  }
};

export default function StartSwitch({ projectCode, onClose }) {
  const [pick, setPick] = useState(loadPick);
  // THE PROJECT THIS TAB BECAME ABOUT. The front door offers five decisions and one of them is a
  // project — "name one and the tab is about it" — so picking one is not a navigation out of the
  // tab, it is the tab resolving. Held here rather than in the URL because the tab is deliberately
  // project-less (`tabPc` answers "" for `start`); writing a project into the route would make the
  // strip claim the tab belongs to one, which is the thing that was corrected out of it.
  const [chosen, setChosen] = useState("");
  const here = chosen || projectCode;
  const door = useOpenByPath(here);
  const Page = variantFor(pick);

  const choose = (key) => {
    setPick(key);
    try {
      localStorage.setItem(PICK_KEY, key);
    } catch {}
  };

  // THE FOUR DOORS OF THE NO-PROJECT STATE, ANSWERED HERE RATHER THAN IN EACH VARIANT. A front page
  // is a reading of what belongs on screen; where a door LEADS is one fact and belongs in one
  // place, or three candidates become three answers about what "the Dashboard" means.
  //
  // `dash` and `how` are opened as tabs, project-less on purpose — `tabPc` returns "" for them and
  // scoping the dashboard to whatever project was in the URL is a bug this window has already had.
  //
  // FILE NAVIGATION IS NOT A TAB YET, IT IS A VARIANT. His design is two pages reached by the `+`,
  // the navigator being the columns one; until that split lands, the honest wiring is to show it —
  // a door that silently does nothing is worse than a door that is not drawn.
  const navigate = (where) => {
    // FILE NAVIGATION AND PROJECT SEARCH ARE PAGES IN THIS TAB, not tabs of their own — his design
    // is two pages reached by the `+`, and these are them. `dash` and `how` are existing tabs and
    // open as tabs, project-less on purpose: `tabPc` answers "" for both, and scoping the dashboard
    // to whatever project was in the URL is a bug this window has already had.
    if (where === "files") return choose("b");
    if (where === "search") return choose("a");
    if (where === "dash" || where === "how") openTab("", { key: where, kind: where });
    return undefined;
  };

  return (
    <div className="start-tab">
      {/* ONE VARIANT IS NOT A CHOICE. The strip is the comparison instrument; with nothing to
          compare it is chrome taking a line off the page it is meant to be showing. */}
      {VARIANTS.length > 1 && (
        <div className="start-tab__switch" role="tablist" aria-label="Which version of this page">
          {VARIANTS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={key === pick}
              className={`start-tab__pill${key === pick ? " is-on" : ""}`}
              onClick={() => choose(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="start-tab__body">
        {/* ONCE A PROJECT IS NAMED, THE TAB IS ABOUT IT. The front door's job ends at the decision —
            it never renders what comes next — so the front page takes over here, and the search
            answer lives inside THAT page rather than on a page of its own. Typing does not move you
            anywhere; it fills the page you are already on. */}
        {chosen ? (
          <StartC projectCode={chosen} door={door} onClose={onClose} />
        ) : (
        <Page
          projectCode={projectCode}
          door={door}
          onClose={onClose}
          onNavigate={navigate}
          onPickProject={setChosen}
        />
        )}
      </div>
    </div>
  );
}
