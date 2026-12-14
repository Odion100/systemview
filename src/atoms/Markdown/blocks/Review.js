import React from "react";
import { useMarkdownWrite } from "../context";

// `:::review{by=… at=…}` — A COUNTERSIGNING REVIEWER'S ACCOUNT, as a child of the claim it signs.
//
// THE BADGE RECORDED THAT SOMEBODY SIGNED AND NEVER WHY, which is the whole value of the second
// mind. Countersigning adds a name to `by=` and touches nothing else — correctly, because the
// standing `note=` is the AUTHOR'S statement of what THEY saw and a countersign must never rewrite
// it. But that left the reviewer's reasoning nowhere: the mark door refused the note and advised
// "say yours in the document's thread", and no door opens a thread on an RFC. Measured twice,
// independently, by two agents countersigning two different buAPI RFCs, each of whom then
// hand-wrote their scope into the prose because the instruction was unfollowable. One of those was
// a cross-repo claim neither signer could verify alone — exactly what a reviewer's note is for.
// Filed as autobot G-77.
//
// RFC-075 made a claim a container that carries its proof, so this is another child of the same
// container: it renders inside the claim's fold, beside the evidence, which is where a later reader
// of that claim meets it. The author's account stays theirs.
//
// IT IS NOT A PRESS. Nothing here writes — the signature is the press and it already happened; this
// is what the signature MEANT. The only interactive thing on it is nothing at all.
const Review = ({ attrs = {}, children }) => {
  const { editable } = useMarkdownWrite();
  const by = String(attrs.by || "").trim();
  const at = Number(attrs.at) || 0;
  // A REVIEW WITH NO SIGNER IS STILL A REVIEW, and hiding it would be the same disappearance this
  // block exists to stop — it renders unattributed rather than not at all.
  const when = at
    ? new Date(at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : "";
  return (
    <div className="md-review" data-editable={editable ? "1" : "0"}>
      <div className="md-review__head">
        <span className="md-review__badge" title="A countersigning reviewer's account of what they checked">
          reviewed
        </span>
        {by ? <span className="md-review__by">{by}</span> : <span className="md-review__by is-anon">unattributed</span>}
        {when ? <span className="md-review__at">{when}</span> : null}
      </div>
      <div className="md-review__body">{children}</div>
    </div>
  );
};

export default Review;
