import React, { useEffect } from "react";
import { humanAge } from "../ruler";

// ── VARIATION B · THE REACH BADGE AND THE ADDRESS ────────────────────────────────────────────────
//
// Every control on this rail looks like every other one and they are NOT the same kind of thing.
// Most are a drawing's knobs, one is a reading nobody turns, and TWO OF THEM TURN THE WHOLE
// MACHINE: Δ and λ write through `Agent.staleness` into `~/.autobot/context/staleness.json`, one
// file on this machine that every shell and the fire evaluator read. A reader looking at the rail
// cannot tell which is which, and the cost of guessing wrong is asymmetric — nothing bad happens
// while you believe a system dial is local, right up until you turn it.
//
// So B makes REACH the first-class fact in two places rather than one:
//
//   AT REST — each control keeps its word as a word and gains a small press beside it, TINTED BY
//   REACH. That tint is the glance: Δ and λ read as different BEFORE anybody presses anything,
//   because a press is what you do after you have already wondered, and nobody wonders about a dial
//   that looks exactly like the four beside it.
//
//   ON PRESS — one row under the rail, four lines, always in this order:
//
//     <WORD>  [ BADGE: how far it travels ]                                             ×
//     what the control is
//     what that reach MEANS — the same sentence for every control that shares the reach
//     THE SETTING LIVES AT   <address>
//
// The badge is the headline and THE ADDRESS IS THE PROOF. A sentence about reach is a claim; a file
// path, a ledger or the honest admission that the setting lives in memory and dies there is a claim
// somebody can go and check. Every row ends on one, including the rows whose answer is "nowhere".
//
// THE FIVE REACHES ARE A CLOSED SET, DECLARED ONCE, and their glosses are shared rather than
// rewritten per control — that is what makes the asymmetry legible: `pnow`'s hand dial and Δ are
// both dials, and reading the two rows side by side the only thing that differs is the badge and
// the address. A control whose reach is not one of these five has no row to draw, which is
// deliberate; the alternative is a sixth reach invented at a call site and never reconciled.
const REACH = {
  system: {
    word: "system-wide",
    gloss:
      "ONE FILE, EVERY SHELL. Turning it here turns it for every agent on this machine, not just the slot selected above — and the next shell to start reads the number you left.",
  },
  agent: {
    word: "this agent only",
    gloss:
      "Read off the selected slot's own record. Picking another agent reads another number, and nothing here writes anything anywhere.",
  },
  view: {
    word: "this view only",
    gloss:
      "This component's own state. It changes what is drawn on this page and touches nothing on disk; closing the tab forgets it.",
  },
  browser: {
    word: "this browser only",
    gloss:
      "Kept in this browser's local storage. No other machine and no shell reads it — the agents keep working off whatever the file says, whatever this dial shows.",
  },
  // NO CONTROL WEARS THIS TODAY and the word stays anyway. `tokens` was the rail's one reading and
  // it is not on the rail any more; the set is declared once precisely so the next reading-only
  // control is not given a sixth word invented beside it.
  reading: {
    word: "no reach — it is a reading",
    gloss:
      "There is no setting here to reach anywhere. The figure is measured upstream and printed; this surface has no hand on it.",
  },
};

// THE WORD, PER CONTROL — the row's own heading, matching what the rail says so the eye can land on
// the row and know which press it came from without the caret.
const WORD = { since: "since", records: "records", mdelta: "Δ max", lambda: "λ", pnow: "now @" };

// THE TINT, PER CONTROL — and `pnow` is deliberately absent. The press is handed `id`, `open` and
// `onPress` and no facts at all, so it cannot know whether now @ is this moment the agent's
// measured reading or this browser's hand dial. Both of those reaches are local, so an untinted
// press is honest; the one tint that has to be exact — system — is exact.
const TINT = { since: "view", records: "view", mdelta: "system", lambda: "system" };

// WHAT EACH CONTROL IS, IN ITS OWN WORDS. The `title=` sentences already on the rail were the raw
// material and are deliberately NOT reused verbatim: a tooltip says what a thing does to the chart,
// and these have to say what it does to the SYSTEM. `where` is an address — a file path, a record,
// or the honest admission that the setting lives in memory and dies there. Both halves take the
// live facts, so the row can state the standing value rather than describing a dial in the
// abstract, and can never disagree with the rail it hangs under.
const NO_DISK = () => "nowhere on disk — this component's own state, re-chosen every visit";

const RAIL = {
  since: {
    reach: "view",
    what: (f) => (
      <>
        A floor on how far back the two MORTAL halves are counted — it goes to the door as <code>since</code>, and the door
        applies it to dialed concepts and skill runs. The standing half ignores it: a hold is either standing or it is not, so
        there is no age for a floor to cut. Standing at <b>{f.windowLabel}</b>.
      </>
    ),
    where: NO_DISK,
  },
  records: {
    reach: "view",
    what: (f) => (
      <>
        Reveals the FILE each band was counted from, printed under the band that counted it — and under the cliff, which is
        counted from a fourth record that fails on its own.{" "}
        {f.paths ? "They are under the bands now, for as long as this row is open." : "They are hidden right now."}
      </>
    ),
    where: NO_DISK,
  },
  mdelta: {
    reach: "system",
    what: (f) => (
      <>
        The finish distance: how many window-points a row may drift past its foot before it counts as fully rotted. Every
        row&apos;s finish line sits this far from its foot and every bar caps there — so turning it down is how you make
        everything fire at once. Standing at <b>{f.maxDelta}</b> {f.maxDelta === 1 ? "point" : "points"}.
      </>
    ),
    where: () =>
      "~/.autobot/context/staleness.json, written through `Agent.staleness` — the same file the fire evaluator grades from and the same one the scheduler reads, so the Δ dialed here is the Δ that fires",
  },
  // λ — THE SECOND DIAL ON THE SAME FILE, which is the whole reason it earns a row of its own rather
  // than a clause in Δ's. Two controls, one address, one field apart: read the two rows in sequence
  // and the badge says the same word twice, which is the fact the rail could not say.
  lambda: {
    reach: "system",
    what: (f) => (
      <>
        The cost curve&apos;s one constant — c(p) = e<sup>λp</sup>, the steepness of the rise toward the cliff. One shape for
        every row, so steepening it says a piece of context late in the window costs more than the same piece early in it.
        Offered in <b>curve</b> and nowhere else: in delta nothing drawn reads λ, and a dial that visibly does nothing teaches
        a reader to ignore dials. Standing at <b>{f.lambda}</b>.
      </>
    ),
    where: () =>
      "~/.autobot/context/staleness.json, written through `Agent.staleness` — Δ's own file, one field over; the scheduler grades the curve from the field this dial lands in, so the λ drawn here is the λ that grades",
  },
  pnowMeasured: {
    reach: "agent",
    what: (f) => (
      <>
        Where this agent&apos;s window actually stood at its newest positioned delivery —{" "}
        <b>{Math.round((f.doorP || 0) * 100)}%</b>, measured {f.doorPAt === null || f.doorPAt === undefined ? "—" : humanAge(f.now - f.doorPAt)} ago
        {f.doorPFresh ? "" : ", and stale with nothing fresher on record"}. There is no dial in this state on purpose: in the
        measured mode a reading owns the now line, however stale, because a hand once drew it at 61% while the ledger held 4%.
      </>
    ),
    where: (f) => `${f.slot || "the selected agent"}'s delivery ledger — read, never written from here`,
  },
  pnowDial: {
    reach: "browser",
    what: () => (
      <>
        A HAND stand-in for where now sits in the window, drawn only because nothing has been measured for this agent. It
        moves the now line and every head that derives from it, and it is the one number on this rail that nothing on disk
        stands behind.
      </>
    ),
    where: () =>
      "localStorage `sv-loaded-context-pnow` — the clocks presentation reads the same key, so the two views agree with each other and with nothing else",
  },
};

// ONE ID, TWO STATES. `now @` is a measured reading in delta when the ledger has a position, and a
// hand dial everywhere else — the rail renders two different controls under one word, so the row
// follows the facts rather than the word. This mirrors exactly what the rail itself branches on, so
// the row cannot describe a dial that is not on screen.
const copyFor = (id, f) =>
  id === "pnow"
    ? RAIL[f.draw === "delta" && f.doorP !== null && f.doorP !== undefined ? "pnowMeasured" : "pnowDial"]
    : RAIL[id];

// THE PRESS RIDES BESIDE THE WORD, IT DOES NOT REPLACE IT. The control's word keeps looking like a
// word — a rail of buttons makes every reading look like a dial, which is the confusion this
// variation exists to end — and what gets added is one small glyph, the same shape on every
// control, carrying the REACH as its tint. The tint is the only thing that varies, and it varies
// with the closed set above and never with a state, a value or an age. It carries the reach in its
// accessible name too, because the tint is exactly the half a screen reader cannot have.
//
// `aria-controls` NAMES THE SLOT, NOT THE ROW. `lt-why-slot` is the window's own container for
// whichever variation is on screen and it is in the document whether a row is open or not, so the
// region an assistive reader is sent to always exists; a press pointing at `lt-reachrow` would
// dangle every time the row is closed, which is most of the time.
export const Press = ({ id, open, onPress, className = "", title, children }) => {
  const reach = TINT[id];
  const word = WORD[id] || id;
  return (
    <span className="lt-reach-ctl">
      <span className={className}>{children}</span>
      <button
        type="button"
        data-control={id}
        data-reach={reach}
        className={`lt-reach-press${reach ? ` lt-reach-press--${reach}` : ""}${open ? " lt-reach-press--on" : ""}`}
        aria-expanded={!!open}
        aria-controls="lt-why-slot"
        aria-label={`what ${word} is, and how far it reaches${reach ? ` — ${REACH[reach].word}` : ""}`}
        title={title || `${word} — what it is, and how far it reaches`}
        onClick={() => onPress(id)}
      >
        i
      </button>
    </span>
  );
};

// THE ROW ITSELF — ONE at a time, directly under the rail, with a caret pointing back at the press
// that opened it. One rather than one per control: two open explainers side by side would be a
// reader comparing two sentences, when the thing worth comparing is the BADGE, and a single row
// forces the badge to be re-read on every press.
export const Row = ({ id, facts, caretX, onClose }) => {
  const f = facts || {};
  const copy = copyFor(id, f);

  // ESCAPE CLOSES IT, because the row is a transient overlay on a rail he is working in, and
  // reaching back for the same small press to dismiss it is a worse deal than the key every overlay
  // on this machine already answers to. The × in the head is the same exit for a hand on a mouse.
  useEffect(() => {
    if (!copy || typeof onClose !== "function") return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [copy, onClose]);

  if (!copy) return null;
  const reach = REACH[copy.reach];
  const measured = caretX !== null && caretX !== undefined;
  return (
    // `data-control` names the control on the ROW as well as on its press. The row is the head's
    // last child and the press is up in the rail, so a `[data-control]` lookup still finds the press
    // first — and a reader walking the DOM gets told which control this row belongs to without
    // having to decode a pixel offset.
    <div
      className={`lt-reachrow lt-reachrow--${copy.reach}`}
      id="lt-reachrow"
      role="note"
      data-control={id}
      data-reach={copy.reach}
      style={measured ? { "--lt-caret": `${caretX}px` } : undefined}
    >
      {/* THE CARET IS MEASURED OR IT IS NOT DRAWN. A pointer aimed at a position nothing stands
          behind is worse than no pointer: the row still says which control it is in words, in its
          heading and in its `data-control`. */}
      {measured ? <i className="lt-reachrow__caret" aria-hidden="true" /> : null}
      <div className="lt-reachrow__head">
        <span className="lt-reachrow__word">{WORD[id] || id}</span>
        {/* THE BADGE IS THE HEADLINE — the one thing a reader is meant to take away without reading
            a sentence, carrying the reach word verbatim from the closed set. */}
        <span className={`lt-reachrow__badge lt-reachrow__badge--${copy.reach}`}>{reach.word}</span>
        <button type="button" className="lt-reachrow__close" aria-label="close the explainer" onClick={onClose}>
          ×
        </button>
      </div>
      <p className="lt-reachrow__what">{copy.what(f)}</p>
      <p className="lt-reachrow__reach">{reach.gloss}</p>
      <p className="lt-reachrow__where">
        <span className="lt-reachrow__where-word">the setting lives at</span> <code>{copy.where(f)}</code>
      </p>
    </div>
  );
};

const ExplainerB = { Press, Row, label: "B" };
export default ExplainerB;
