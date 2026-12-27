import React from "react";

// ── VARIATION C · TWO PARTS, AND THE ADDRESS PRINTED UNDER THEM ──────────────────────────────────
//
// His shape, 2026-12-27, in his own words: *"you click it and then right underneath pops up."*
//
// TWO PARTS, AND ONLY TWO. What the control IS, and HOW IT APPLIES. A third part was in the
// transcript and did not survive it; it was guessed at once already and argued for as though he had
// said it, so it is not guessed at again here (q-the-middle-term, answered "two parts").
//
// THE FACT THIS ROW EXISTS TO CARRY IS Δ'S REACH. `~/.autobot/context/staleness.json` has no agent
// anywhere in its path — one file, every shell, and the fire evaluator grades every agent from it.
// The dial is reached through ONE agent's chat, drawn on a page keyed `cliff:<agent>`, and until
// this row nothing on the surface said so: turning it while looking at one agent silently turned it
// for all of them. λ now lives in the same file one field over, so it carries the same sentence.
//
// A REACH IS ONLY LEGIBLE BESIDE THE REACHES IT IS NOT, so all four answers this rail can give are
// named rather than coloured-and-left-to-guess — and the row ENDS BY PRINTING THE ADDRESS, so the
// reach can be checked instead of trusted. That last line is C's whole wager: a claim about how far
// a dial reaches is worth exactly as much as the path it names.
//
// WHAT C DOES NOT DO, deliberately, because A already does it: it does not quote the live reading
// back. The rail is three centimetres above the row with the number on it, and a second copy of a
// figure is a second thing that can be wrong. Facts are read here only where they change WHICH
// answer is true — `now @` has two natures — and to name the slot in a row that is one slot's.
const REACH = {
  system: {
    word: "system-wide",
    says: () =>
      "One file, every shell. Turning it here turns it for every agent on this machine — there is no agent anywhere in the path it is written to.",
  },
  agent: {
    word: "this agent only",
    says: ({ slot }) => (
      <>
        Read from <code>{slot || "this slot"}</code>&apos;s own records. No other slot is touched, and nothing is written.
      </>
    ),
  },
  view: {
    word: "this view only",
    says: () =>
      "A reading choice held in the page while it is open. Nothing on disk changes, no other agent sees it, and a reload forgets it.",
  },
  browser: {
    word: "this browser only",
    says: () =>
      "Kept in this browser's local storage. No agent, no shell and no file on this machine reads it — it is a stand-in for a figure the door has not measured.",
  },
};

// `is` is the first part — the control's subject, in a sentence, said as what it DOES rather than
// what it is named (two of these are named for something other than what they do, and the row is
// where that stops being a trap). `where` is the address the setting lands at, printed so the reach
// can be checked rather than taken on trust. `also` is the consequence sentence, and only the
// controls whose hand leaves this machine's one file have one.
const CONTROLS = {
  since: {
    name: "since",
    is: "A floor on how far back the door reads, and it narrows the TOUCHED halves only — a hold is standing or it is not, so no floor can apply to the relevant concepts.",
    reach: "view",
    where: "handed to Agent.loadedRows as `since` on the next read",
  },
  records: {
    name: "records",
    is: "It does not show the records. It reveals the FILE PATH under each of the four bands — where they sit on disk, which is the least interesting true fact about them, and the one that says how far this page reaches.",
    reach: "view",
    where: "nothing is written — the paths come out of the answer's own `sources`",
  },
  mdelta: {
    name: "Δ max",
    is: "The finish distance: how many window-points a row drifts past its foot before it is spent. Every finish line on the chart sits this far from its own bar's foot, and every bar caps there.",
    reach: "system",
    where: "~/.autobot/context/staleness.json · maxDelta",
    also: "The same file the fire evaluator grades from, so the Δ you dial is the Δ that fires. You are looking at one agent and turning the number for all of them.",
  },
  lambda: {
    name: "λ",
    is: "The cost curve's one constant — c(p) = e^(λp) — the steepness of the climb toward the cliff. One shape for every row: steepen it and context late in the window is declared to cost more than context early in it. It is offered in curve and nowhere else, because in delta there is nothing on screen that reads it.",
    reach: "system",
    where: "~/.autobot/context/staleness.json · lambda",
    also: "Written through Agent.staleness into the same file Δ lives in, one field over — so the knob turns the SYSTEM and not a drawing: the scheduler grades from the field the turn lands in.",
  },
  // THE STORE'S CLOCK — on the CLOCKS rail, not the rows one. It is here because the contract has
  // two rails behind a switch and his complaint was literally about being on the wrong one; a row
  // that exists on only one of them answers "where is this set" with half an answer.
  expiry: {
    name: "expires",
    is: "The store's own clock, and not this page's curve: how many days a record may go unreached before the sweep takes it. Zero is not a dial turned down to nothing — it is OFF, which is a setting; a door that has not answered is neither, and the rail says so rather than drawing a confident zero.",
    reach: "system",
    where: "~/.autobot/context/staleness.json · expiryWindow",
    also: "The same file Δ and λ live in, read by the sweep that does the deleting. Turning it while looking at one agent sets the clock for every agent on this machine, and only a registered document is safe from it.",
  },
  // `now @` IS ONE CONTROL WITH TWO NATURES — a measurement, or a hand — and it gets two bodies
  // rather than one hedged sentence, because "where this number came from" is the whole of what the
  // row has to answer about it. Which one is true is read off the facts, never guessed.
  pnow: {
    name: "now @",
    is: "A reading, not a setting: the newest MEASURED window position, off the delivery ledger. In the measured mode the hand dial is not rendered at all, and the figure is shown with its age so a stale one cannot pass for now.",
    reach: "agent",
    where: "read off the agent's delivery ledger — nothing here to turn",
  },
  pnowDial: {
    name: "now @ — the hand dial",
    is: "A STAND-IN, and the only hand on this rail that moves a line nothing measured: where now sits between the cliff and the auto-compact boundary. It draws the now line and every bar's head, and nothing underneath them. The moment a fresh measurement arrives it locks and the measurement wins.",
    reach: "browser",
    where: "localStorage · sv-loaded-context-pnow",
  },
};

// THE IDS THE TWO RAILS CAN PRESS, AND NO MORE: `since`, `records`, Δ, λ and `now @` on the rows
// rail; `since`, `records`, λ, `expires` and `now @` on the clocks one. The curve|delta switch has
// no row because it has no WORD on the rail to press, and giving it one means adding a label to his
// rail, which is a second change riding along inside this one.
// C SPLITS A ROW ONLY WHERE THE REACH OR THE ADDRESS CHANGES — `now @` is read off a ledger or out
// of localStorage, which are two different answers to "how far does this go", so it is two bodies.
// `expires` is one address in every state it can be in, however it is drawn on the rail, so it is
// one body and the rail keeps the figure.
const controlFor = (id, f) => {
  if (id === "pnow")
    return f.draw === "delta" && f.doorP !== null && f.doorP !== undefined ? CONTROLS.pnow : CONTROLS.pnowDial;
  return CONTROLS[id] || null;
};

// THE PRESS. C's affordance is a 14px `?` — uniform across the controls that dial and the ones that
// are pure readings, so "this one can be asked" is one shape and not five. It rides BESIDE the
// control's own word inside the same button: the word stays a word, and the badge is what says the
// word is answerable. (Nothing of the control's BODY is taken — the dials, the toggle and the
// readings keep doing exactly what they did, which is the rule C was built on: a control that
// explains itself instead of working is a control that stopped working.)
export const Press = ({ id, open, onPress, className = "", title, children }) => (
  <button
    type="button"
    data-control={id}
    className={`${className} lt-explain-press${open ? " lt-explain-press--on" : ""}`}
    aria-expanded={!!open}
    aria-controls="lt-explain"
    title={title}
    onClick={() => onPress(id)}
  >
    {children}
    <i className="lt-explain-press__ask" aria-hidden="true">
      ?
    </i>
  </button>
);

// THE ROW ITSELF. It is a ROW and not a popover on purpose — it takes space in the head's flow and
// pushes the chart down, because something that explains a control by covering the chart that
// control draws is answering one question by hiding the other.
export const Row = ({ id, facts, caretX, onClose }) => {
  const f = facts || {};
  const ctl = controlFor(id, f);
  if (!ctl) return null;
  const reach = REACH[ctl.reach];
  return (
    <div className="lt-explain" id="lt-explain" data-ctl={id} data-reach={ctl.reach} role="note">
      {/* THE CARET IS MEASURED AGAINST THE PRESS THAT OPENED THE ROW, so "directly underneath that
          control" is true of the pixels and not only of the DOM. The rail wraps and its members
          come and go with the answer, so no written offset could keep pointing at the right one —
          and with no measurement there is NO CARET, because a pointer aimed at nothing is worse
          than no pointer. The row still names its control, in words and in `data-ctl`. */}
      {caretX === null || caretX === undefined ? null : (
        <i className="lt-explain__caret" style={{ left: `${caretX}px` }} aria-hidden="true" />
      )}
      <div className="lt-explain__head">
        <b className="lt-explain__name">{ctl.name}</b>
        <span className={`lt-reach lt-reach--${ctl.reach}`}>{reach.word}</span>
        <button
          type="button"
          className="lt-explain__close"
          onClick={onClose}
          aria-label="close the explainer row"
        >
          ×
        </button>
      </div>
      {/* THE TWO PARTS, and the second one is labelled where the first is not: "what it is" reads
          as itself, where "how it applies" is the part a reader has never been offered before and
          would otherwise skim as more of the first. */}
      <p className="lt-explain__is">{ctl.is}</p>
      <p className="lt-explain__applies">
        <span className="lt-explain__term">how it applies</span> {reach.says(f)}
        {ctl.also ? <b className="lt-explain__also"> {ctl.also}</b> : null}
      </p>
      {/* AND THE ADDRESS, LAST. The reach above is a claim; this is where it can be checked. */}
      <code className="lt-explain__where">{ctl.where}</code>
    </div>
  );
};

const ExplainerC = { Press, Row, label: "C" };
export default ExplainerC;
