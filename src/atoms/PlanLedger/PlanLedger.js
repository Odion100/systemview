import React from "react";
import "./styles.scss";

// THE PLAN VOCABULARY — the marks, the play, and the roll-up rule, shared by every surface that
// says where a plan is.
//
// THE LEDGER COMPONENT THAT LIVED HERE IS GONE, and its rows moved onto the `::objective` cards
// themselves (his design, 2026-11-15): the card carries the state — the attached plans, the
// counts, the stoppers, the run — and `::progress` slimmed to the decisions/claims roll-up shape,
// a bar that counts and navigates. What stays here is the visual language both read from, so a
// mark means one thing wherever it appears:
//
//   VIOLET→GREEN ACCENT  the only positive ink — progress, a finished objective, a spec that passed
//   CORAL                failed, or a dependency that cannot be resolved
//   CYAN                 moving right now
//   AMBER                blocked — somebody has to do something
//   SLATE                untouched

export const SAID = { pass: "passed", fail: "FAILED", running: "running now", "": "not run in this window" };

// THE STATE IS A WORD, derived and coloured — never a glyph (*"what do these symbols mean? They
// don't mean anything to me"*), and never a press: an objective completes when the plans serving
// it settle, so this is the DERIVATION's word, standing beside the typed one the block's own
// button carries.
//
// THE DISAGREEMENT OUTRANKS READY (his catch, 2026-11-15: an objective written done over a draft
// plan read "ready" in green beside an amber "written done, but…" — two signals fighting). Ready
// means "claims all met, nobody has pressed done"; once somebody HAS pressed done and the plans
// disagree, the honest word is the conflict, which the stopper spells out.
export const toneOf = (o) =>
  o.cycle ? "cycle" : o.complete ? "done" : o.saysDone ? "doing" : o.ready ? "ready" : o.state || "open";
export const wordOf = (o) =>
  o.cycle ? "cycle"
    : o.complete ? "done"
    : o.saysDone ? "in progress"
    : o.ready ? "ready"
    : o.state === "doing" ? "in progress"
    : o.state || "open";

// THE WORST STATION UNDER A GROUP of plans — the rank a "these are planned" mark may honestly
// wear. It was hardcoded "approved" the moment one plan existed, which painted a green page over
// a pile of drafts (his catch, same day).
// A gap's stations rank beside the others: open sits with draft (a filed problem is not progress
// on it), ACCEPTED SITS WITH APPROVED (somebody took it on, which is the same promise an approved
// plan makes and the first thing either kind can show), and resolved sits with settled (it is the
// gap's settled — declaration, proof and claim).
const STATION_RANK = {
  draft: 0,
  open: 0,
  rejected: 0,
  retired: 0,
  approved: 1,
  accepted: 1,
  inProgress: 1,
  settled: 2,
  resolved: 2,
};
export const worstStation = (plans) =>
  (plans || []).reduce(
    (w, p) => ((STATION_RANK[p.station] ?? 0) < (STATION_RANK[w] ?? 0) ? p.station || "draft" : w),
    "settled",
  );

/**
 * THE WORST THING UNDER A GROUP, so one control can speak for many — red wins, then moving.
 *
 * PART-RUN IS NOT RUNNING. The last line used to read `had.length === keys.length ? "pass" :
 * "running"`, which made "some of these have results and the rest do not" indistinguishable from
 * "something is executing right now". Nothing moving means nothing moving; a group that is only
 * partly answered has not all passed and is not going, so it says neither.
 */
export const rollup = (keys, marks) => {
  const had = keys.map((k) => marks[k]).filter(Boolean);
  if (!had.length) return "";
  if (had.includes("fail")) return "fail";
  if (had.includes("running")) return "running";
  return had.length === keys.length ? "pass" : "";
};

/**
 * THE SPEC MARK — the dot, saying these are specs and filling with how they last went. Hollow
 * until something runs them, then green, red, or filled and pulsing. Not a control: the triangle
 * beside it is, and it fills the same way.
 */
export const SpecDot = ({ tone }) => <span className={`pl__dot${tone ? ` is-${tone}` : ""}`} aria-hidden="true" />;

/**
 * THE PLAY — the dot's behaviour, on the play's shape. THE SHAPE FILLS, not a box behind it: an
 * outlined triangle, hollow until something runs it, filled green or red by what happened, and
 * taking the accent on hover exactly as the ring does.
 */
export const Play = ({ tone, title, onRun, onOpen }) => (
  <button
    type="button"
    className={`pl__play${tone ? ` is-${tone}` : ""}`}
    title={title}
    onClick={(e) => (e.shiftKey && onOpen ? onOpen() : onRun && onRun())}
  >
    {/* AN OUTLINE THAT FILLS — drawn as a path rather than a CSS border-triangle because a border
        triangle cannot be hollow, and hollow is the half that carries the meaning. */}
    <svg viewBox="0 0 18 18" aria-hidden="true">
      <path d="M5 3.4 14.6 9 5 14.6z" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  </button>
);

// THE DOCUMENT MARK. A plan is a document, and the one shape nobody has to be told is a page —
// so it is drawn as one: a leaf with a folded corner and ruled lines. It carries the plan's own
// station as its tint, which is what lets a column of cards be scanned for "what is still a
// draft" without reading a word.
export const DocMark = ({ station = "draft" }) => (
  <svg className={`pl__doc is-${station}`} viewBox="0 0 22 26" aria-hidden="true">
    <path
      className="pl__doc-leaf"
      d="M2.5 1.5h11l6 6v17a1 1 0 0 1-1 1h-16a1 1 0 0 1-1-1v-22a1 1 0 0 1 1-1z"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <path className="pl__doc-fold" d="M13.5 1.5v6h6" fill="none" strokeWidth="1.4" strokeLinejoin="round" />
    <g className="pl__doc-rule" strokeWidth="1.4" strokeLinecap="round">
      <path d="M6 11.5h6" />
      <path d="M6 15.5h10" />
      <path d="M6 19.5h10" />
    </g>
  </svg>
);

// A CLAIM IS `c`. The glyph drawn for it meant nothing — his: *"that symbol for claims don't mean
// nothing, we usually just put c in front of claims, we've been doing that."* Claim ids ARE `c1`,
// `c2` throughout; the letter is the system's own name for the kind and needs no learning.
export const ClaimMark = () => <i className="pl__kind">c</i>;
