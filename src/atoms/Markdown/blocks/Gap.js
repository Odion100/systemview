import React from "react";
import LifecycleTrail from "./lifecycle";

// RFC-073 §1.2 — `::gap{id=G-12}` at the top of a document.
//
// A GAP IS A MESSAGE FROM OUTSIDE. It is written INTO ANOTHER PROJECT'S repo by the agent who hit
// it there — a bug, or a feature that project is missing, found while doing work that needed it.
// Not the owner's own note (that is the board); it is filed where the fix lives, for that project's
// owner to pick up. The body may be one line: a gap needs only its leaf and its completion.
//
// `resolved=` is that completion — what DONE means for this kind (§1.4) — and it is the one state
// this leaf shows, because a reader opening a gap needs exactly one answer: is this still open.
// THE LEAF IS THE TRAIL (2026-10-28) — identity at the periphery, the lifecycle as the body.
// The resolved chip is gone: the trail's lit state IS that answer now.
const Gap = ({ attrs = {}, line }) => (
  <div className="md-arc md-gap">
    <span className="md-arc__who">
      <span className="md-arc__kind">gap</span>
      <span className="md-arc__id">{attrs.id || "gap"}</span>
      {/* WHO FILED IT, PROMINENTLY — a gap is a message from outside, and a message whose sender
          is unrecorded cannot be answered, thanked or asked a question. `by=` on the leaf is the
          filer; absence renders as a visible question rather than silence, because the question
          is what gets the attribute written (the same pressure as a claim's `owner?`). */}
      <span className={`md-arc__filer${attrs.by ? "" : " md-arc__filer--unrecorded"}`}>
        filed by <b>{attrs.by || "?"}</b>
      </span>
      {attrs.title ? <span className="md-arc__title">{attrs.title}</span> : null}
      {/* THE ARC IT SERVES, the same relation `::rfc` has carried all along. `arc=` is written on
          gaps 50 times across six repos and rendered nowhere, so a gap filed as part of an arc's
          work looked unattached while an RFC beside it said what it was for. Found by the attribute
          diff — every pair a document writes, minus every pair a component reads. */}
      {attrs.arc ? (
        <span className="md-arc__relation" title={`this gap serves ${attrs.arc}`}>
          for {attrs.arc}
        </span>
      ) : null}
    </span>
    <LifecycleTrail kind="gap" id={attrs.id} line={line} attrs={attrs} />
  </div>
);

export default Gap;
