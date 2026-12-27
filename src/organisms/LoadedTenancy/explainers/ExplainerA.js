import React from "react";

// ── VARIATION A · THE REACH CHIP ─────────────────────────────────────────────────────────────────
//
// Every control on this rail carried a `title=` sentence about itself, and a title is the wrong
// place for the one fact that can bite: Δ IS NOT THIS AGENT'S. Turning it writes `maxDelta` into
// ~/.autobot/context/staleness.json through `Agent.staleness` — one file, every shell, the same
// field the fire evaluator grades from — so a reader who believes he is adjusting his own chart is
// adjusting the machine. A tooltip cannot carry that: it is transient, unselectable, unreachable
// from a keyboard, and it disappears at the moment the eye moves to the thing it describes.
//
// So pressing a control's NAME opens a row under the rail, caret pointing back at the control it
// came from, with ONE fixed anatomy the eye learns once:
//
//   <name>   [ REACH CHIP ]   what that reach means
//   what the control is
//   reaches — where the setting lives, and who else reads it
//
// THE CHIP IS THE SUBJECT, and the four reaches are ranked by who else is affected: a control that
// changes the machine must never look like a control that changes a drawing. Nothing is explained
// in general here — each row is one control's own answer, and the `agent` and `view` rows say
// "there is nothing to set" out loud, so the one row which DOES set something system-wide stands
// alone.
//
// FIVE CONTROLS, NOT SIX — the curve|delta switch has no press, because it has no WORD on the rail
// to press. Giving it one means adding a label to his rail, which is a second change riding along
// inside this one; the switch's findability is §C's slice and not this row's business.
const REACH = {
  system: ["system-wide", "one file — every shell on this machine reads the same number"],
  agent: ["this agent", "a reading off one slot's own record; there is nothing here to set"],
  browser: ["this browser", "stored in this window and read by nothing outside it"],
  view: ["this view", "not stored at all — it is gone when the panel is"],
};

const Shell = ({ id, name, reach, caretX, children }) => (
  <div className={`lt-why lt-why--${reach}`} id="lt-why" role="note" data-why={id} data-reach={reach}>
    {/* THE CARET IS MEASURED, NOT GUESSED — the row spans the head so its prose gets a readable
        measure, and the caret is what makes it this control's row rather than the rail's. With no
        measurement (a layout that has not happened yet, a control that left the rail) no caret is
        drawn at all. */}
    {caretX === null || caretX === undefined ? null : (
      <i className="lt-why__caret" style={{ left: `${caretX}px` }} aria-hidden="true" />
    )}
    <p className="lt-why__head">
      <span className="lt-why__name">{name}</span>
      <b className={`lt-why__reach lt-why__reach--${reach}`}>{REACH[reach][0]}</b>
      <span className="lt-why__scope">{REACH[reach][1]}</span>
    </p>
    {children}
  </div>
);

// THE PRESS IS THE CONTROL'S OWN NAME — never a question mark bolted on beside it. The word is
// already there and is already the thing a reader points at when asking what something is; the
// dial, the toggle and the reading under it keep behaving exactly as they did, so the row costs
// nothing to a reader who already knows. (The Δ, λ and p_now inputs carry their own `aria-label`,
// which is why their labels can become presses without leaving an input unnamed.)
export const Press = ({ id, open, onPress, className = "", title, children }) => (
  <button
    type="button"
    data-control={id}
    className={`${className} lt-why-press${open ? " lt-why-press--on" : ""}`}
    aria-expanded={!!open}
    aria-controls="lt-why-slot"
    title={title}
    onClick={() => onPress(id)}
  >
    {children}
  </button>
);

// ── THE ROWS THEMSELVES ──────────────────────────────────────────────────────────────────────────
// One per control, written where the control is rather than in a legend, and each one answering the
// same two questions in the same order.
export const Row = ({ id, facts, caretX }) => {
  const f = facts || {};
  const slot = f.slot;

  if (id === "since")
    return (
      <Shell id="since" name="since" reach="view" caretX={caretX}>
        <p className="lt-why__is">
          A floor on the READ, not a dial on anything. It re-asks the door with a <code>since</code> floor and drops every
          dialed concept and skill run older than it — the MORTAL halves only, because a hold is standing or it is not and
          no floor applies to the standing register. Right now: <b>{f.windowLabel}</b>.
        </p>
        <p className="lt-why__lives">
          <span className="lt-why__k">reaches</span>
          Nowhere but this read. It is not written to a file and not kept in this browser — re-open the panel and it is
          back to <b>all</b>. Narrowing it can hide what the last compaction cost, and the note under the axis says so when
          it does.
        </p>
      </Shell>
    );

  if (id === "records")
    return (
      <Shell id="records" name="records" reach="view" caretX={caretX}>
        <p className="lt-why__is">
          Reveals the file each band above was drawn from, the call ledger behind the cliff included — the same press that
          opened this row. Nothing is re-read and nothing is written; the paths were already in the answer.
        </p>
        <p className="lt-why__lives">
          <span className="lt-why__k">reaches</span>
          The toggle is this view&apos;s. <b>The files are not</b> — <code>concept-holds.json</code>,{" "}
          <code>concept-usage.jsonl</code>, <code>worklists/</code> and the day&apos;s call ledger are one copy per machine,
          written by every agent on it. The rows above are <code>{slot}</code>&apos;s slice of them, filtered by the door and
          not by anything here.
        </p>
      </Shell>
    );

  if (id === "expiry")
    return (
      <Shell id="expiry" name="expires" reach="system" caretX={caretX}>
        <p className="lt-why__is">
          THE STORE&apos;S CLOCK, not this page&apos;s curve — how many days a record may go unreached before the sweep takes
          it. Currently{" "}
          <b>{f.windowKnown === false ? "unknown — the hub has not answered" : f.expiryWindow === 0 ? "off" : `${f.expiryWindow} days`}</b>.
          Zero is drawn as <b>off</b> because that is what it means, and an unanswered door is drawn as <b>?</b> rather than
          as a confident zero: a clock nobody can read must never look switched off.
        </p>
        <p className="lt-why__lives">
          <span className="lt-why__k">reaches</span>
          <code>~/.autobot/context/staleness.json</code> — <b>one file, no agent anywhere in the path</b>, read by every
          shell on this machine and by the sweep that does the deleting. Turning it while looking at <code>{slot}</code>
          changes it for every agent, and only a registered document is safe from the clock.
        </p>
      </Shell>
    );

  if (id === "mdelta")
    return (
      <Shell id="mdelta" name="Δ max" reach="system" caretX={caretX}>
        <p className="lt-why__is">
          The finish distance. Every row&apos;s dotted finish line sits Δ window-points from its foot and every bar caps
          there, so Δ is how far a piece of context may travel before this page calls it spent. Currently <b>{f.maxDelta}</b>{" "}
          {f.maxDelta === 1 ? "point" : "points"}.
        </p>
        <p className="lt-why__lives">
          <span className="lt-why__k">reaches</span>
          Turning it writes <code>maxDelta</code> into <code>~/.autobot/context/staleness.json</code> through{" "}
          <code>Agent.staleness</code>. <b>One file — not one per agent, not one per window.</b> Every shell on this machine
          draws its finish lines from that number and the evaluator that decides whether a row has expired grades from the
          same field, so turning Δ down to watch them all fire turns it down for everybody.{" "}
          <i>
            (<code>sv-loaded-context-max-delta</code> in this browser is only the seed the knob paints from before the file
            answers — it is no longer written.)
          </i>
        </p>
      </Shell>
    );

  if (id === "lambda")
    return (
      <Shell id="lambda" name="λ" reach="system" caretX={caretX}>
        <p className="lt-why__is">
          The cost curve&apos;s one constant — c(p) = e<sup>λp</sup>, rising toward the cliff. Currently <b>{f.lambda}</b>.
          One shape for every row: steepening it says context late in the window costs more than context early in it.
        </p>
        <p className="lt-why__lives">
          <span className="lt-why__k">reaches</span>
          Turning it writes <code>lambda</code> through <code>Agent.staleness</code> into the same{" "}
          <code>~/.autobot/context/staleness.json</code> Δ lives in, so <b>the knob turns the system, not a drawing</b> — the
          scheduler grades from the field the turn lands in. It is only offered in <b>curve</b>, because in delta nothing on
          screen reads λ and a dial that visibly does nothing teaches a reader to ignore dials.
        </p>
      </Shell>
    );

  if (id === "pnow" && f.draw === "delta" && f.doorP !== null && f.doorP !== undefined)
    return (
      <Shell id="pnow" name="now @" reach="agent" caretX={caretX}>
        <p className="lt-why__is">
          Where NOW sits in the window — <b>{Math.round(f.doorP * 100)}%</b>, the newest MEASURED position, written at a
          delivery moment. This is the measured mode: the hand dial is not rendered at all, so nothing here can move the now
          line.
        </p>
        <p className="lt-why__lives">
          <span className="lt-why__k">reaches</span>
          <code>{slot}</code>&apos;s delivery ledger, and nothing else. The figure is only as fresh as that agent&apos;s last
          positioned delivery, which is why its age is printed beside it
          {f.doorPFresh ? "" : " and said to be stale"} instead of being redrawn as now.
        </p>
      </Shell>
    );

  if (id === "pnow")
    return (
      <Shell id="pnow" name="now @" reach="browser" caretX={caretX}>
        <p className="lt-why__is">
          A stand-in for a measurement this answer does not carry: where now sits between the cliff and the auto-compact
          boundary. It moves the DRAWING — the now line and every bar&apos;s head — and nothing underneath it.
        </p>
        <p className="lt-why__lives">
          <span className="lt-why__k">reaches</span>
          <code>sv-loaded-context-pnow</code>, in this browser. The clocks presentation reads the same key; no file is
          written, no agent is told, and the moment a fresh measurement arrives the dial locks and the measurement wins.
        </p>
      </Shell>
    );

  return null;
};

const ExplainerA = { Press, Row, label: "A" };
export default ExplainerA;
