import React from "react";

// THE ◎ IN THE BAND — and it OPENS THE CLIFF PAGE. It does not open a drawer, because there is no
// longer a drawer to open.
//
// HIS CORRECTION, 2026-12-25, after I built the indirection he had just finished ruling out:
// *"You're supposed to get rid of the loaded context in the drawer. You added the cliff page
// button… the fucking button that opens up the loaded context in the drawer goes away and that
// button opens up the cliff table page in the documents tab… So now you got a link to the cliff
// page."*
//
// That last sentence is the whole correction. What I shipped was ◎ → a drawer → a link → the cliff
// page: THREE surfaces to reach one reading. What he designed is ◎ → the cliff page. One press.
// The drawer is gone and its loaded-context body went with it, because the cliff page holds that
// reading whole and a glance of the same subject beside it is the duplication he has cancelled
// three separate convergences to be rid of.
//
// IT IS STILL NOT A TAB, and that part of the old header still holds: his two standing rulings on
// the band are that it is WORK IN FLIGHT and that none of its tabs comes and goes, so a summoned
// reading can never be one of them. It also still sits OUTSIDE the scroller, like the nudge cog —
// the tab row's length is unbounded, and a control riding as its last child scrolled out of reach
// the moment the tabs grew past the width.
//
// OFFER FIRST, NAVIGATE ONLY ON SILENCE. `sv:openCenterKind` lets a page that can host the reading
// claim it by setting `handled`, so pressing this inside a page that draws cliff tabs opens one
// there instead of taking his screen. The fallback is a route, and it is a LAST resort: the
// measured failure of the old version was that the fallback fired every time the band's project
// differed from the page's, which walked him onto another project's page — the exact complaint the
// offer-first contract exists to answer.
// WHERE IT SITS — the HEAD, which is the band's own header and is worn in BOTH states. His ask,
// 2026-12-29: *"that button that's in the drawer that opens into the loaded context… would make so
// much sense if it was on the header of the drawer which shows how much lanes an open runs… Instead
// of me having to open the draw to get to the button, it could be showing all the time."*
//
// That is the whole reason for a placement at all. In the tab row this control only existed while
// the band was OPEN, so reaching a reading about what the agent is holding cost a drawer press
// first — and the head is the one part of the band that is always on screen, already carrying the
// nudge bar for exactly the same reason (a nudge about to fire is seen without opening anything).
//
// `row` IS KEPT, AND IT IS NOT A FALLBACK — it is the variant the cog's own tests render, and the
// tab row's grammar (stretched box, 15px glyph, the underline every tab keeps) is a different
// shape from a 11px right-aligned header's. One component, two boxes, because the two rows size
// their children differently and a single class could only be wrong in one of them.
const ContextCog = ({ agent = "", place = "row" }) => (
  <div className={place === "head" ? "agent-chat__workband-cog" : "agent-chat__bandcog"}>
    <button
      type="button"
      className={place === "head" ? "agent-chat__workband-cog-btn" : "agent-chat__bandcog-btn"}
      title="Loaded Context — what this agent is holding, what it has touched, and where its last compaction fell"
      aria-label="Open the Loaded Context page"
      onClick={(e) => {
        // THE HEAD IS THE DRAWER'S TOGGLE, so a press that reached it would open the reading AND
        // move the band under him. Stopped in both variants: in the row it changes nothing, and a
        // guard that is only armed in one place is one somebody re-breaks by moving the control.
        e.stopPropagation();
        const d = { kind: "cliff", projectCode: agent || "" };
        window.dispatchEvent(new CustomEvent("sv:openCenterKind", { detail: d }));
        if (d.handled) return;
        const p = new URLSearchParams(window.location.search);
        ["file", "fproj", "fsvc", "flang", "flines", "fside", "fnav", "ftab", "help", "rdoc", "fmachine"].forEach((k) => p.delete(k));
        p.set("tab", "cliff");
        // `/specs/` — WHERE DOCUMENTS OPEN, the same route the dashboard tab takes. It briefly
        // pointed at `/context` because that was the only host I had written; his correction was
        // that a document tab has one route and every document host draws it, so the hosts were
        // fixed and this went back to matching `buildRoute`.
        window.history.pushState({}, "", `/specs/${agent || ""}?${p.toString()}`);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }}
    >
      ◎
    </button>
  </div>
);

export default ContextCog;
