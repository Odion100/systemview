import React from "react";
import { useMarkdownWrite, useDocMembers } from "../context";
import { normalizeState, nextState, names, parseDecisions } from "../decisions";
import { pressState, pressCosign, signersOf, deciderOf, cosignersOf } from "../decisionPress";

// `::decision[the fork]{id=d3 state=decided chose="…" over="…" owner=you by=… at=… ratify=…}`
//
// A DECISION IS A RECORD. His, 2026-11-12: *"it's not a matter of approval… it's a matter of
// record. In the future it will matter and of course it's different from approval because making a
// decision doesn't mean you have the approval. And when you think about it in an organization, it's
// different."* He is the only person using this today; the record is for when he is not.
//
// SO THIS IS NOT `::approval` WEARING MORE ATTRIBUTES, and the difference is load-bearing enough to
// state in the component that renders it:
//
//   an APPROVAL is one party SANCTIONING something. It gates the document, it is binary, and the
//   verdict is the whole of it.
//
//   a DECISION is one party CHOOSING. It gates nothing, it is n-way, and whether anybody ever
//   ratified it is a SEPARATE fact that is usually absent. `ratify=` is where that lives, and it is
//   opt-in precisely so that the common case — a decision nobody has to sign — is not painted as
//   pending something.
//
// WHAT IT RENDERS THAT PROSE CANNOT. The question stays the question after the answer lands; the
// choice sits beside what it was chosen OVER; and the state is addressable, countable and
// pressable. The rejected road is the half that disappears when a section gets rewritten — and the
// first thing anybody asks about a decision they did not sit in on.
//
// THE PRESS IS DELIBERATELY SMALL. It moves the state and stamps the clock; it does not offer an
// options picker. He speaks his decisions and they get written down — a widget for choosing would
// be modelling a ceremony that does not happen, and a decision recorded with nothing chosen says so
// out loud rather than pretending the fork closed cleanly.
const Decision = ({ attrs = {}, kind = "container", label = "", line, children }) => {
  // `title=` IS A REAL SPELLING IN REAL DOCUMENTS, and it rendered nothing. Ten decision blocks
  // across five documents — two buAPI RFCs, a planning report, and one of this repo's own RFCs —
  // carry `title=` with no `label=`, and this block only ever read the lifted `label`. So the
  // heading of each of those decisions, the one line saying what was being decided, was invisible.
  // Measured 2026-12-20 by auditing which attributes documents write that no component reads.
  //
  // Accepting the synonym rather than refusing it, for the same reason `Approval` accepts
  // `ask || label`: the documents already exist and are not wrong, the two words mean the same
  // thing to whoever typed them, and a block that stays silent teaches nobody which one to use.
  const heading = String(label || attrs.title || "").trim();
  const { editable, setAttr } = useMarkdownWrite();
  const { source: docSource = "" } = useDocMembers() || {};
  const written = normalizeState(attrs.state);
  // DECIDED IS A CURRENT STATE, AND CURRENT STATES DERIVE (his ruling, 2026-11-15): an open
  // `:::question` inside the fold is an unanswered fork, so a decided block carrying one reads
  // open again — and resurfaces decided on its own when the last pick is answered. The parse is
  // the roll-up's own (`parseDecisions`), so the card and the bar cannot disagree; the row is
  // found by the line the renderer already hands every block.
  const row = line ? parseDecisions(String(docSource || "")).find((r) => r.line === line) : null;
  const picks = (row && row.picks) || { total: 0, open: 0 };
  const state = row ? row.state : written;
  const id = attrs.id || "";
  const chose = String(attrs.chose || "").trim();
  const over = names(attrs.over);
  const owner = names(attrs.owner);
  const by = names(attrs.by);
  const ratify = names(attrs.ratify);
  const approved = names(attrs.approved);
  const awaiting = state === "decided" && ratify.length > 0 && !ratify.every((r) => approved.includes(r));
  const at = Number(attrs.at) || 0;

  // QUESTIONS INSIDE MAKE IT QUESTION-DRIVEN — the state derives from them in both directions, so
  // the press has nothing honest to write either way (a press on a derived state is a hand
  // overruling a derivation, the objective's rule here too). The questions are where this block
  // gets answered. A reversal still stands above the derivation, so the press stays live on a
  // reversed block.
  const derivedNow = picks.total > 0 && written !== "reversed";
  const press = () => {
    if (!editable || !line || derivedNow) return;
    const to = nextState(state);
    // THE CLOCK AND THE SIGNATURE ARE STAMPED WITH THE STATE, in one write — `setAttr` takes an
    // object for exactly this reason. A record whose WHEN is missing is the half of a record that
    // ages badly: "we decided this" is worth little without "and we decided it before X happened".
    //
    // AND WHO is the other half, missing until 2026-12-22. His report: *"I see some decision
    // blocks, doesn't say by who."* The press wrote `state` and `at` and never `by`, so every
    // decision made by pressing this button was made by nobody. The rule is in `decisionPress`,
    // beside the claims' one, because a second copy of it would be right for about a week.
    setAttr(line, pressState({ state: to, by: attrs.by, who: "you" }));
  };

  // CO-SIGNING IS ITS OWN BUTTON, because this block's main press is a CYCLE. A claim toggles
  // between two states, so countersigning rides the same control; pressing "decided" here means
  // REVERSE, so agreeing with somebody else's decision had nowhere to go. His: *"I can come by,
  // see it, and I can co-sign it. Maybe that means there's always another button."*
  const signed = signersOf(attrs.by).includes("you");
  const cosign = () => {
    if (!editable || !line) return;
    setAttr(line, pressCosign({ by: attrs.by, who: "you" }));
  };

  const when = at
    ? new Date(at).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
    : "";

  return (
    <div className={`md-decision md-decision--${state}${awaiting ? " md-decision--awaiting" : ""}`}>
      <div className="md-decision__head">
        <span className="md-decision__kind">decision</span>
        {id ? <span className="md-decision__id">{id}</span> : null}
        <button
          type="button"
          className={`md-decision__state md-decision__state--${state}`}
          disabled={!editable || derivedNow}
          onClick={press}
          title={
            derivedNow
              ? picks.open
                ? `open — ${picks.open} of ${picks.total} questions still open inside; answering them is what decides this`
                : `decided — question driven: every question inside is answered`
              : editable
              ? `${state} — press for ${nextState(state)}`
              : "Read-only here — this surface has nothing to save to"
          }
        >
          {state}
        </button>
        {/* amber while any question is open, GREEN once all are answered (his call) — the closed
            set is a positive fact, not an absence */}
        {picks.total ? (
          <span className={`md-decision__picks${picks.open ? "" : " is-answered"}`}>
            {picks.open ? `${picks.open} of ${picks.total} questions open` : `${picks.total} ${picks.total === 1 ? "question" : "questions"} answered`}
          </span>
        ) : null}
        {when ? <span className="md-decision__when">{when}</span> : null}
        {/* WHO OWED IT vs WHO MADE IT. Two names, never folded into one, because a decision taken
            by somebody it was not assigned to is exactly what a record has to be able to show. */}
        {state === "open" && owner.length ? (
          <span className="md-decision__owner">{owner.join(" · ")} to decide</span>
        ) : null}
        {/* THE FIRST NAME DECIDED IT; THE REST CO-SIGNED — his rule, *"the first person to decide
            [is] who the decision is by"*. Folding them into one list would lose which act each
            name performed, the same distinction `owner` vs `by` is keeping one line up. */}
        {state !== "open" && by.length ? <span className="md-decision__by">by {deciderOf(attrs.by)}</span> : null}
        {state !== "open" && cosignersOf(attrs.by).length ? (
          <span className="md-decision__cosigned">co-signed by {cosignersOf(attrs.by).join(" · ")}</span>
        ) : null}
        {/* DECIDED AND UNSIGNED IS A REAL STATE and it is most of his documents today, so it says
            so rather than rendering a blank space where a name should be. */}
        {state === "decided" && !by.length ? <span className="md-decision__by is-unsaid">by nobody written down</span> : null}
        {editable && state === "decided" ? (
          <button
            type="button"
            className={`md-decision__cosign${signed ? " is-on" : ""}`}
            onClick={cosign}
            title={
              signed
                ? "take your name off — the decision stands while anyone else holds it, and undeciding is the state button"
                : "co-sign — you agree with this decision somebody else made"
            }
          >
            {signed ? "signed" : "co-sign"}
          </button>
        ) : null}
      </div>
      {/* THE QUESTION, AND IT STAYS. A record that overwrote its own fork with the answer would
          lose the thing worth keeping — the reader a year out is asking what the choice WAS. */}
      {heading ? <div className="md-decision__question">{heading}</div> : null}
      {state === "open" ? (
        // AN OPEN DECISION THAT ALREADY CARRIES AN ANSWER IS A REAL STATE, and rendering it as
        // "nothing chosen yet" was this block LYING about its own contents. Found by reading the
        // first live meeting that used it (BUApp, 2026-11-12): a block carrying `chose=`, `over=`
        // and `by=odion` — his answer, written down, not yet closed — drew as though nobody had
        // said anything. That is the worst failure available to a record: contradicting the data
        // it is displaying.
        //
        // It is a legitimate thing to want: an answer captured in the room, left open because it
        // has not been confirmed. So it says both — what was answered, and that it is not closed.
        chose ? (
          <div className="md-decision__outcome md-decision__outcome--unclosed">
            <span className="md-decision__chose">{chose}</span>
            {over.length ? (
              <span className="md-decision__over">
                over {over.map((o) => (
                  <span key={o} className="md-decision__alt">{o}</span>
                ))}
              </span>
            ) : null}
            <span className="md-decision__unclosed">answered, not closed</span>
          </div>
        ) : (
          <div className="md-decision__pending">Open — nothing chosen yet</div>
        )
      ) : (
        <div className="md-decision__outcome">
          {chose ? (
            <span className="md-decision__chose">{chose}</span>
          ) : (
            // UNSAID IS SAID OUT LOUD, the way an unexplained blocked objective is. A reader cannot
            // otherwise tell "nobody wrote what was chosen" from "there was nothing to choose", and
            // those ask for different things.
            <span className="md-decision__chose is-unsaid">decided, and nobody wrote down what was chosen</span>
          )}
          {over.length ? (
            <span className="md-decision__over">
              over {over.map((o) => (
                <span key={o} className="md-decision__alt">{o}</span>
              ))}
            </span>
          ) : null}
        </div>
      )}
      {state === "reversed" ? (
        <div className="md-decision__reversed">Reversed — this is what WAS decided, not what stands</div>
      ) : null}
      {/* HIS DISTINCTION, MADE VISIBLE. Made, and still owed a signature — a state an approval block
          cannot express, because to an approval there is nothing to approve until it is pending. */}
      {awaiting ? (
        <div className="md-decision__ratify">
          Awaiting {ratify.filter((r) => !approved.includes(r)).join(" · ")} — decided, not approved
        </div>
      ) : null}
      {ratify.length && !awaiting && state === "decided" ? (
        <div className="md-decision__ratified">Ratified by {approved.join(" · ")}</div>
      ) : null}
      {/* A LEAF HAS NO BODY — ITS CHILDREN *ARE* ITS LABEL. remark-directive parses the bracket
          content of `::decision[the fork]` into the node's children, and `dlabel` is that same
          content flattened, so a block that draws both draws the question TWICE. Measured
          2026-12-22 by photographing the real render path: every one-line `<decision>` on screen
          said its question, then said it again under the outcome. Nothing in jest saw it — the
          block tests mount the component directly and pass a label with no children, which is the
          container shape, so they could not reproduce the leaf at all. */}
      {kind === "container" ? <div className="md-decision__body">{children}</div> : null}
    </div>
  );
};

export default Decision;
