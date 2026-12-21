import React, { useCallback, useState } from "react";
import { useOpenByPath } from "../CenterTabs/CenterTabs";
import { openTab } from "../../pages/SystemView/tabsStore";
import StartPage from "./page/StartPage";
import StartB from "./b/StartB";
import StartE3 from "./e3/StartE3";
import "./styles.scss";

// THE NEW TAB — ONE PAGE, AND TWO PLACES IT OPENS OUT INTO.
//
// THERE ARE NO VARIATIONS. His convergence, 2026-12-21: *"Plain old page is gone. Home mostly blank
// is gone… and there's actually no more variations."* The switcher, the remembered pick, the
// fallback and the six candidate front doors are all deleted. What they were comparing was one page
// in different states, which is why nothing could ever be chosen between them.
//
// PICKING A PROJECT IS NOT A NAVIGATION — and that is the single most load-bearing line in this
// file. `pickProject` sets `chosen` and does NOT touch `at`: you stay on the same page, and the only
// thing that changes is that the band above the search bar fills in. *"Pick the project is the same
// page."*
//
// TWO CARDS LEAVE THIS TAB AND TWO DO NOT, which is his distinction and the reason `navigate` has
// two shapes in it: *"Dashboard and how we work cards need to be distinct from the [cards] which
// walk files and timeline, because those cards stay within this new tab. Those are the ones [that]
// pop out a page when you navigate."*
//
//   · `files` and `timeline` → `at`, so they render INSIDE this tab, each with a caret back.
//   · `dash` and `how` → `openTab`, project-less on purpose (`tabPc` answers "" for both; scoping
//     the dashboard to whatever project was in the URL is a bug this window has already had).
//
// THE DOOR IS SHARED, NOT COPIED. `useOpenByPath` resolves a typed path, lists the directory part,
// filters by the basename fragment, keeps recents and opens the address. Every surface here takes it
// as a prop, so they cannot drift into several answers about what "open" means.
//
// AND THE PANE'S OWN `projectCode` IS NOT THE PAGE'S PROJECT. *"You always start in a project when
// you shouldn't."* It is only what the door resolves a RELATIVE path against; the page is about
// whatever has been chosen in it, which on a fresh tab is nothing.

export default function StartSwitch({ projectCode, onClose, seedProject = "", seedQuery = "" }) {
  // WHERE THIS TAB HAS GOT TO — the page, or one of the two surfaces that open out of it. It begins
  // on the page with nothing chosen, on every tab, with no memory: remembering it would re-create
  // the two-tabs-are-one-page defect from the other side, with two tabs opening onto the same
  // remembered place.
  const [at, setAt] = useState("page");
  // SEEDED, WHEN SOMETHING OPENED THIS TAB WITH A QUESTION ALREADY IN IT. The file pane's project
  // button does exactly that — *"don't forget whatever is already in the file search, so you switch
  // easily from a file search to a codebase search."* The term you were hunting inside one file is
  // the term you want across the project, and retyping it is the whole friction.
  //
  // IT IS AN INITIAL VALUE, NOT A BINDING. Once the tab is open it is yours: clearing the box or
  // pressing back must not snap it to what opened it, which is what a prop read every render would
  // do.
  const [chosen, setChosen] = useState(seedProject || "");

  const door = useOpenByPath(chosen || projectCode);

  const navigate = useCallback((where) => {
    // `search` IS THIS PAGE. The timeline still offers "Search every project" as a way in, and it
    // pointed at a separate search page that no longer exists — so the control did nothing at all.
    // There was never a search page: *"There's the project page where you got searching, then they
    // got the navigation through files."* So it comes back here, which is where searching happens.
    if (where === "search") return setAt("page");
    if (where === "files") return setAt("files");
    if (where === "timeline") return setAt("timeline");
    if (where === "dash" || where === "how") return openTab("", { key: where, kind: where });
    return undefined;
  }, []);

  // NAMING A PROJECT IS THE TAB RESOLVING, NOT A NAVIGATION OUT OF IT — `at` is deliberately
  // untouched here.
  const pickProject = useCallback((code) => {
    if (code) setChosen(code);
  }, []);

  const top = useCallback(() => {
    setAt("page");
    setChosen("");
  }, []);

  return (
    <div className="start-tab">
      <div className="start-tab__body">
        {at === "page" ? (
          <StartPage
            projectCode={chosen}
            door={door}
            onClose={onClose}
            onNavigate={navigate}
            onPickProject={pickProject}
            seedQuery={seedQuery}
            /* THE CARET ONLY WHEN THERE IS SOMEWHERE TO GO. With no project chosen this page IS the
               top, and a caret that leads nowhere is a control that lies. */
            onBack={chosen ? top : undefined}
          />
        ) : null}
        {at === "files" ? <StartB projectCode={chosen || projectCode} door={door} onClose={onClose} onBack={top} /> : null}
        {/* THE TIMELINE NEEDS A WAY BACK TOO — his instruction, and it had none at all: *"the timeline
            card needs a carrot to be able to go back into it, just remember that."* Picking a project
            from inside it lands on the page with that project in the band, which is the same move the
            project-search card makes. */}
        {at === "timeline" ? (
          <StartE3
            onNavigate={navigate}
            onPickProject={(code) => {
              if (!code) return;
              setChosen(code);
              setAt("page");
            }}
            onBack={top}
          />
        ) : null}
      </div>
    </div>
  );
}
