import React, { useState } from "react";
import { useMarkdownWrite } from "../context";
import inlineParts from "../inlineText";

// `:::approval{id=…}` — the story APPROVAL verdict, as a wrapper.
//
// An agent proposes something and needs an answer it can read back: a plan, a migration, a diff, a
// run it wants to make. It wraps the proposal in this block; you hit ✓ or ✗; the verdict is written
// INTO THE DOCUMENT as an attribute (`verdict=approved`), which is the whole point — the agent reads
// the document, so it reads the decision, with no second store to consult and nothing to sync.
//
// Same wrapper logic as `:::thread`: it belongs to what it surrounds, so it moves with it. And like
// `::question`, clicking the verdict you already gave CLEARS it — "I take that back" has to be
// expressible, or the first click is a trap.
// A STAMP WITH NO SIGNATURE. `at=` arrives as epoch milliseconds from a press and as a plain day
// (`2026-12-01`) when an agent wrote it by hand; both are the same fact to a reader, so both parse.
const when = (raw) => {
  const v = String(raw == null ? "" : raw).trim();
  if (!v) return "";
  // A BARE DAY IS A LOCAL DAY. `new Date("2026-12-01")` is parsed as UTC midnight, so west of
  // Greenwich it renders as the thirtieth of November — an approval showing the day before the one
  // written in the document. Caught by its own test. Epoch milliseconds carry a real instant and
  // are left alone; anything else is handed to the parser as written.
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  const d = day
    ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]))
    : new Date(/^\d+$/.test(v) ? Number(v) : v);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
};

const Approval = ({ attrs = {}, line, children }) => {
  const { editable, setAttr } = useMarkdownWrite();
  const [local, setLocal] = useState(null);
  // A PRESS IS NEWS. Who hears it and where the stamp lands is one rule for every deciding
  // block, so it lives in the hook rather than here.
  const verdict = local != null ? local : attrs.verdict || "";
  const label = attrs.ask || attrs.label || "Approval needed";
  const asked = String(attrs.for || "").trim();
  const by = local != null ? "" : String(attrs.by || "").trim();
  const at = local != null ? "" : when(attrs.at);

  // THE WRITE FIRST, ALWAYS. The decision is the point and the telling is bookkeeping, so a send
  // that refuses — no host door, nobody on the document, a hub that is down — must never cost the
  // verdict. That ordering is the whole safety property here, and it is why the send is not
  // awaited before the document is changed.
  const decide = (value) => {
    if (!editable) return;
    const next = verdict === value ? "" : value;
    setLocal(next);
    // ONE WRITE, AND IT CLEARS THE RECEIPT. told= is per-decision, not per-block: the members who
    // heard the OLD verdict have not heard this one, and a stale stamp reads as "fully delivered"
    // forever — measured live 2026-11-06: after one release, no press on this block could ever
    // reach anybody again, auto or not.
    setAttr(line, { verdict: next || null, told: null });

    // A PRESS JUMPS THE QUIET PERIOD. Prose waits twenty seconds and then his send, because an
    // unfinished paragraph is not a decision — a press is complete the instant it happens and is
    // usually the thing the others were waiting on. His: "maybe it should notify you right away."
    // THE SAVE IS THE ANNOUNCEMENT. The engine parses this write, the block fires, and the
    // members line's gate decides who hears it now and who waits for his press — a second send
    // from the window was the same decision delivered twice (retired 2026-11-06).
  };

  return (
    <div className={`md-approval${verdict ? ` md-approval--${verdict}` : ""}`}>
      <div className="md-approval__head">
        <span className="md-approval__kind">approval</span>
        <span className="md-approval__label">{label}</span>
        {/* WHO IS BEING ASKED. `for=` names the party the approval is addressed to — on a
            cross-repo RFC that is the whole point of the block, and it rendered nowhere. */}
        {asked ? <span className="md-approval__for">{asked}</span> : null}
        <span className="md-approval__actions">
          <button
            type="button"
            className={`md-approval__btn md-approval__btn--yes${verdict === "approved" ? " is-on" : ""}`}
            disabled={!editable}
            onClick={() => decide("approved")}
            title={
              !editable
                ? "Read-only here — this surface has nothing to save to"
                : verdict === "approved"
                ? "Click again to withdraw"
                : "Approve — writes into the document"
            }
          >
            ✓ Approve
          </button>
          <button
            type="button"
            className={`md-approval__btn md-approval__btn--no${verdict === "rejected" ? " is-on" : ""}`}
            disabled={!editable}
            onClick={() => decide("rejected")}
            title={
              !editable
                ? "Read-only here — this surface has nothing to save to"
                : verdict === "rejected"
                ? "Click again to withdraw"
                : "Reject — writes into the document"
            }
          >
            ✗ Reject
          </button>
        </span>
      </div>
      {/* NO BODY, NO BOX. A self-closing `<approval …/>` has no children, and this rendered the
          empty div anyway — a blank gap under the ask, which is what he photographed on RFC-057.
          Same family as the one-line callout that drew an empty box: a component reading only
          `children` says nothing when the content arrived as an attribute. */}
      {React.Children.count(children) ? <div className="md-approval__body">{children}</div> : null}
      {/* THE NOTE IS THE REASON, AND IT WAS RENDERED NOWHERE. On RFC-057 it holds seven hundred
          characters quoting him on why the thing was approved — the single most valuable line in
          the block — sitting in an attribute no component read. It gets its own row, whether or
          not a verdict has landed yet, because a note explaining a decision outlives the press. */}
      {String(attrs.note || "").trim() ? (
        <div className="md-approval__why">
          {inlineParts(attrs.note).map((parts, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <p key={i}>
              {parts.map((piece) =>
                piece.strong ? (
                  <strong key={piece.key}>{piece.strong}</strong>
                ) : piece.code ? (
                  <code key={piece.key}>{piece.code}</code>
                ) : (
                  <React.Fragment key={piece.key}>{piece.text}</React.Fragment>
                ),
              )}
            </p>
          ))}
        </div>
      ) : null}
      {verdict ? (
        <div className="md-approval__stamp">
          {verdict === "approved" ? "approved" : "rejected"}
          {/* THE SIGNATURE. `by=` and `at=` are written by the press and by agents recording one,
              and the stamp said "written into the document" without ever saying BY WHOM or WHEN —
              the two things a reader of a settled approval most wants. A press that just landed
              shows neither, because the attributes are not on disk until the save returns. */}
          {by || at ? (
            <span className="md-approval__stamp-who">
              {by ? `by ${by}` : ""}
              {by && at ? " · " : ""}
              {at}
            </span>
          ) : null}
          <span className="md-approval__stamp-note">written into the document</span>
        </div>
      ) : null}
    </div>
  );
};

export default Approval;
