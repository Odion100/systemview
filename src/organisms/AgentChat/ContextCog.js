import React from "react";

// THE SUMMON FOR THE CONTEXT DRAWER, pinned beside the nudge cog at the right end of the tab row.
//
// IT IS NOT A TAB, AND THAT IS THE WHOLE REASON IT IS A BUTTON HERE. His two standing rulings on
// the band (bandTabs.js) are that the band is WORK IN FLIGHT and nothing else, and that none of its
// tabs comes and goes — which is why every BAND_KINDS entry is `always: true`. RFC-097 asks for a
// drawer that is SUMMONED. A tab that is always present cannot be summoned, and a tab that appears
// and vanishes is the thing he ruled against by name, so the two cannot be reconciled and the
// standing context gets a control of its own instead. The band is left exactly as he ruled it.
//
// AND IT SITS OUTSIDE THE SCROLLER, like the cog, for a reason already paid for once: the tab row's
// length is unbounded by design, and a control that rode as the row's last child scrolled out of
// reach the moment the tabs grew past the width.
const ContextCog = ({ open = false, onToggle }) => (
  <div className="agent-chat__bandcog">
    <button
      type="button"
      className={`agent-chat__bandcog-btn${open ? " agent-chat__bandcog-btn--on" : ""}`}
      title={open ? "close the standing context" : "standing context — the block this agent receives every turn, and what it has loaded"}
      aria-pressed={open}
      aria-label="Standing context"
      onClick={() => onToggle && onToggle(!open)}
    >
      ◎
    </button>
  </div>
);

export default ContextCog;
