import React, { useCallback, useState } from "react";
import { useOpenByPath } from "../CenterTabs/CenterTabs";
import { openTab } from "../../pages/SystemView/tabsStore";
import { VARIANTS, FALLBACK, variantFor } from "./variants";
import StartC from "./c/StartC";
import StartB from "./b/StartB";
import "./styles.scss";

// THE NEW TAB — an overview you can switch, and two places it goes.
//
// THREE PAGES, AND THE SWITCHER IS ONLY ABOUT THE FIRST OF THEM. *"You still go into one page when
// it comes to into the project. All of the other variations get the fuck away. I'm only talking
// about this top."* So: several candidate OVERVIEWS on a strip, one project page, one file
// navigation. Searching is something you do inside the project page — there was never a search
// page, and every door I built to reach one was invented along with it.
//
// THE DOOR IS SHARED, NOT COPIED. `useOpenByPath` already resolves a typed path, lists the
// directory part, filters by the basename fragment, keeps recents and opens the address. Every page
// takes it as a prop, so they cannot drift into several answers about what "open" means.
//
// THREE DEFECTS THIS FILE CAUSED, all named by him in one sitting:
//
//   1. IT ALWAYS STARTED IN A PROJECT. *"You always start in a project when you shouldn't."* The
//      pane's `projectCode` was handed down as the page's project, so the tab arrived resolved. It
//      is now only what the DOOR resolves a relative path against — never what the page is about.
//
//   2. THERE WAS NO WAY BACK. *"You left no way to go back on most of these pages once you click
//      into a project."* The way back is drawn by this shell rather than by each page, so no page
//      can forget it and there is one answer about what "back" means.
//
//   3. TWO NEW TABS WERE ONE PAGE. *"There's not multiple new tab pages. They seem to copy each
//      other… why does this seem to be in the same state?"* The host rendered ONE of these per
//      PANE, so every start tab in a pane shared a component and therefore a state. The host now
//      renders one per TAB, keyed — see Documentation.js.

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
  // WHERE THIS TAB HAS GOT TO — `top`, or one of the two destinations. It begins at `top` with
  // nothing chosen, on every tab, with no memory: remembering it would re-create defect 3 from the
  // other side, with two tabs opening onto the same remembered place.
  const [at, setAt] = useState("top");
  const [chosen, setChosen] = useState("");

  const door = useOpenByPath(chosen || projectCode);
  const Page = variantFor(pick);

  const choose = (key) => {
    setPick(key);
    try {
      localStorage.setItem(PICK_KEY, key);
    } catch {}
  };

  // WHERE A DOOR LEADS IS ANSWERED ONCE, here, rather than in each overview — or several candidates
  // become several answers about what "the Dashboard" means. `dash` and `how` are existing tabs and
  // open as tabs, project-less on purpose: `tabPc` answers "" for both, and scoping the dashboard to
  // whatever project was in the URL is a bug this window has already had.
  const navigate = useCallback((where) => {
    if (where === "files") return setAt("files");
    if (where === "dash" || where === "how") return openTab("", { key: where, kind: where });
    return undefined;
  }, []);

  // NAMING A PROJECT IS THE TAB RESOLVING, not a navigation out of it. The overview's job ends at
  // the decision — it never renders what comes next.
  const pickProject = useCallback((code) => {
    if (!code) return;
    setChosen(code);
    setAt("project");
  }, []);

  const top = useCallback(() => {
    setAt("top");
    setChosen("");
  }, []);

  return (
    <div className="start-tab">
      {/* THE STRIP IS THE COMPARISON INSTRUMENT, so it only belongs on the page being compared. On a
          destination it would be chrome offering to change a page you are not looking at. */}
      {at === "top" && VARIANTS.length > 1 && (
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
      {/* THE WAY BACK IS HANDED TO THE PAGE, NOT DRAWN ABOVE IT. It was a row of its own here, and
          that is not where anybody looks: you came in by pressing a project's NAME, so the way out
          belongs against that name. His words, after I had put it in the wrong place twice: *"you
          don't have a carrot next to the project to go back."* The shell still OWNS it — one answer
          about what back means — and each page places it where its own subject is. */}
      <div className="start-tab__body">
        {at === "top" ? (
          <Page projectCode="" door={door} onClose={onClose} onNavigate={navigate} onPickProject={pickProject} />
        ) : null}
        {/* THE PROJECT PAGE IS WHERE SEARCHING HAPPENS — the answer renders inside it, so typing
            moves you nowhere. */}
        {at === "project" ? <StartC projectCode={chosen} door={door} onClose={onClose} onBack={top} /> : null}
        {at === "files" ? <StartB projectCode={chosen || projectCode} door={door} onClose={onClose} onBack={top} /> : null}
      </div>
    </div>
  );
}
