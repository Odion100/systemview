// LOADED — what the selected agent's context actually contains right now, drawn as a tenancy ledger.
//
// RFC-097 slice 2's surface. One hub door, `Agent.loadedRows({ agent, since })`, read the way every
// other reader in this folder tree reads its own door. NOTHING HERE WRITES: there is no second call
// in this file, no hold button, no drop button, and RFC-097's own "what this does NOT add" is what
// makes that binding. The suite beside it asserts the agent module is touched in exactly one place.
//
// ── WHY A LEDGER WITH A SHARED AXIS, AND NOT TWO LISTS ────────────────────────────────────────────
//
// His complaint produced the work: *"I'm supposed to be able to see running context and just
// context."* Two groups under one word, and the reason for putting them together is that they are
// THE SAME CONTEXT WITH OPPOSITE FAILURE MODES — held costs attention and survives a compaction,
// touched is cheap and dies with the conversation. Two lists side by side, each with its own
// implicit scale, would show the two halves and hide the comparison; the comparison is the surface.
//
// So every row — a hold, a dial, a skill run — is drawn against ONE age axis, and the thing the eye
// reads first is whether a row's span reaches the NOW edge. Held reaches it. An open skill run
// reaches it. A closed run stops at its last write. A dial is a single instant that never reaches
// it, because nothing is keeping it there. That is the standing/mortal distinction rendered as
// geometry, out of fields the door already ships — `open`, `heldAt`, `updatedAt`, `refreshed` — and
// not out of any age threshold.
//
// ── THE CLIFF IS A RULE ACROSS THE LEDGER, NOT A BADGE ON A ROW (RFC-097 slice 3) ─────────────────
//
// A tenancy ledger already has the thing a cliff needs: one axis, and every tenancy drawn against
// it. So the compaction is drawn where it happened — a vertical RULE dropped through every lane at
// its own age — and the eye reads the consequence off geometry it is already reading:
//
//   · a mortal row that entered to the LEFT of the rule is greyed. Its tenancy ended at the rule,
//     whatever its record still says, because the conversation holding it was replaced by a summary
//     of itself. Those grey rows ARE the returning agent's re-dial list.
//   · a standing row CROSSES the rule, unbroken, and nothing in that register greys. Holding is how
//     a dial survives a compaction, so `lost` is a field a held row does not have — the asymmetry is
//     the feature and the rule passing cleanly through the standing register is it, drawn.
//   · an OPEN skill run can be grey AND flush to the now edge at once. The run record is what
//     resumes; the skill's prose is what the summary replaced. Two facts, two marks, neither
//     resolved into the other.
//
// The grey comes off the door's `lost` boolean and NOTHING here recomputes it from an age — see the
// note on tone below, which this is the third leg of.
//
// WHAT IT COST IN TOKENS IS NOT ON THE AXIS (autobot G-119). The compaction row now carries
// `preTokens`, `postTokens`, `freed` and a trigger, and not one of those is a POSITION. This axis
// answers WHEN and every mark on it is a moment; a magnitude hung off the rule would make the rule
// say two kinds of thing at once, and the reader who had just learned to read it as a time would
// have to unlearn that. So the figure goes where this surface already keeps the cliff's cost as a
// magnitude — the CENSUS, beside `N lost at the cliff`, which is the same fact counted in rows
// instead of tokens — and the arithmetic goes in the prose BELOW the axis, where `freed` can be
// shown beside the two numbers it came from and the subtraction can be redone rather than trusted.
//
// ── NO ROW CARRIES A DERIVED SCORE — AND THE CURVE IS NOT ONE (`d1`, then `d-staleness-curve`) ────
//
// Nothing on a ROW changes with age except POSITION, which is the timestamp rendered — the same act
// as writing "26m ago". No colour varies with age: tone is carried by GROUP (which record a row
// came from), by OPEN/CLOSED and by LOST — three booleans the door ships, none of them an age.
// There is no traffic light and no word placing a row on a curve; the door still ships
// `score: null`. What `d-staleness-curve` (2026-12-25) ADDED is the WINDOW's own cost curve, drawn
// over the timeline: c(p) = e^(λp), rising from the now edge toward the cliff mark, with λ as his
// dial. It is a property of the axis — the price of distance — and not a judgment on any row; the
// equation lives once, in `gauge.js`, where the delivery scheduler will read the same λ. The cliff
// stays the one derived mark on a row, derived in the door against a record, never here against a
// clock.
//
// ── MEASURED BEFORE IT WAS DESIGNED, 2026-12-24 ──────────────────────────────────────────────────
//
// On the live records: `held` is EMPTY with `absent: true`, touched concepts is ONE row, and skills
// is the populated band with five runs for this agent — one of them an arc-planning run opened
// twenty days ago and still open. A surface that only looks right when full is wrong on the day it
// ships, so the empty bands are built first-class: each band states which of the four things its
// record is saying, in its own words, and an empty band with a reason is a finished band.
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { getAgent } from "../../utils/hub";
import { pctStyle } from "../../atoms/meterWidth";
import { buildBands, cliffMark, recordState } from "./lanes";
import RowText from "./RowText";
import { makeRuler, humanAge, clockOf, MOMENT_KEYS, DURATION_KEYS, HOUR, DAY } from "./ruler";
import { staleGauge } from "./gauge";
import { deltaAxis, maxDeltaOf, BASE_DELTA_PCT, clampBaseDelta } from "./delta";
import { windowFrame } from "../LoadedClocks/clocks";
import { useExplainerVariant } from "./explainers";
import "./styles.scss";

// All three records are written continuously while an agent works, and they are small. A stale copy
// is how a surface stops reflecting a live session with nobody able to work out why.
const REREAD_MS = 15000;

// The door's `since` is a floor on the TOUCHED halves only — a hold is either standing or it is not,
// so it has no floor to apply. The control says so rather than leaving him to notice.
const WINDOWS = [
  ["all", 0],
  ["24h", DAY],
  ["6h", 6 * HOUR],
  ["1h", HOUR],
];

// p_now — the SHARED stand-in (same key, default and bounds as the clocks presentation, which
// named it for the surface so whatever adopts it later adopts it as-is). The door does not ship
// window position yet; the moment `res.window.p` arrives, the door's figure is used and the dial
// locks. The literal is duplicated the way LAMBDA_KEY already is between the two folders — each
// suite pins its own copy against the shared name.
const PNOW_KEY = "sv-loaded-context-pnow";
const PNOW_DEFAULT = 0.5;
const PNOW_MIN = 0.05;
const PNOW_MAX = 0.95;

const BAND = {
  held: {
    word: "held",
    record: "~/.autobot/context/concept-holds.json",
    recordName: "the holds file",
    unit: "hold",
    absent:
      "No holds file exists. That is the ORDINARY state and not a breakage: a hold rides a worklist, so a machine with no sourced run open has never written the file. Nothing is held.",
    empty: "The holds file is readable and carries no hold for this agent.",
    unreadable:
      "The holds file could not be read. That is a different fact from nothing being held — nothing has been counted here, so the emptiness below means nothing at all.",
  },
  concepts: {
    word: "concepts",
    record: "~/.autobot/context/concept-usage.jsonl",
    recordName: "the dial log",
    unit: "dialed concept",
    absent: "The dial log does not exist yet. The file is absent, which means no concept has ever been dialed on this machine.",
    empty: "The dial log is readable and carries no dial by this agent inside the window.",
    unreadable:
      "The dial log could not be read. Nothing has been counted from it, so neither the emptiness below nor the torn-line count means anything.",
  },
  skills: {
    word: "skills",
    record: "~/.autobot/worklists/",
    recordName: "the run records",
    unit: "skill run",
    absent: "The worklists directory does not exist. No run has ever been opened on this machine, so no skill has been taken up.",
    empty: "The worklists directory is readable and holds no run sourced to a skill for this agent inside the window.",
    unreadable:
      "The worklists directory could not be read. Nothing has been counted from it, so the emptiness below is not a statement about what this agent has absorbed.",
  },
};

// THE FOURTH RECORD — the call ledger, whose `kind: "compaction"` rows are the cliff. It fails
// independently of the other three and gets the same four answers in its own words, for the same
// reason: "no compaction" and "I could not read the ledger" are different facts and a surface that
// renders them the same way is lying about one of them.
const CLIFF = {
  record: "~/.autobot/logs/calls-YYYY-MM-DD.jsonl",
  recordName: "the call ledger",
  absent:
    "The call ledger directory does not exist. No day of calls has ever been written on this machine, so no compaction could have been recorded — which is a statement about the RECORD and not about whether this agent has ever compacted.",
  unreadable:
    "The call ledger could not be read. Nothing has been counted from it, so the lack of a rule below means nothing at all — no row on this surface should be read as having survived anything.",
  unknown:
    "The answer carried no record state for the call ledger, so the cliff cannot be vouched for either way.",
  untold:
    "This answer carries no cliff at all — the door reported none, so nothing here is a statement about compaction. The greying is the door's own `lost` field and there is none in this answer to read.",
};

// WHAT A GREY ROW IS, PER GROUP. A concept and a skill are lost the same way and recovered
// differently, and the row says which — that is the whole of what makes the grey a re-dial list
// rather than a mood.
const LOST_SAYS = {
  concept: "lost at the cliff — a re-dial reloads it",
  skill: "lost at the cliff — the run resumes, its prose does not",
};

// WHY IT COMPACTED is now one word in the facts line (his trim, 2026-12-26: the top shows, the
// legend explains) — manual or auto, printed bare; what each means is the legend's to say.

// A TOKEN COUNT, GROUPED. The locale is pinned rather than left to the host so the surface, his
// screenshot and the suite all read the same number. `null` is the door not having said, and it
// prints as the same em-dash every unsaid field on this surface uses — a genuine 0 is a number and
// takes this path, which is the whole reason the test is `typeof` and not truthiness.
const tokens = (n) => (typeof n === "number" && Number.isFinite(n) ? n.toLocaleString("en-US") : "—");

// ── THE CURVE'S ONE KNOB (d-staleness-curve → RFC-100 slice 7) ───────────────────────────────────
// λ's HOME is `~/.autobot/context/staleness.json`, reached through `Agent.staleness`: the mount
// reads it, every turn write-through-merges it, and the scheduler grades from the same file. The
// storage key below is only the SEED — the value drawn while the door answers, kept because the
// sibling presentations (clocks, rows) still read it; it is no longer written from here.
const LAMBDA_KEY = "sv-loaded-context-lambda";
const LAMBDA_DEFAULT = 3;
// The curve bends BOTH WAYS — his ask, 2026-12-26: negative λ is fast-early-then-flat, 0 is the
// plain linear delta (the gauge's own λ→0 limit), positive is flat-then-dive. One equation, the
// whole range; the dial just stopped hiding half of it.
const LAMBDA_MIN = -6;
const LAMBDA_MAX = 6;

// ── THE DRAWING SWITCH — his ask, 2026-12-26 ─────────────────────────────────────────────────────
// "We could keep the curve. You can switch from a curve to a simple delta by just in the UI — boom,
// switch — and then the parabola goes away. That way I can still have this working and then work on
// the parabola later." Two drawings of ONE geometry: DELTA is the bar alone — entry to now, the
// window-distance itself — and CURVE lays c(p) = e^(λp) over the same bars. The switch decides what
// is DRAWN and nothing else: the axis, the bars, the cliff rule and the greying are identical in
// both, and λ keeps its home in the staleness file either way (the scheduler still grades from it —
// this surface just stops showing a dial nothing on screen reads while the curve is off).
const DRAW_KEY = "sv-loaded-context-draw";
// HIS KNOB — the max delta, the finish distance in window points (default 25). "I should be able
// to control what the delta is… bring it down to two just to see if they all fire."
const MAX_DELTA_KEY = "sv-loaded-context-max-delta";
const readDraw = () => {
  try {
    return window.localStorage.getItem(DRAW_KEY) === "delta" ? "delta" : "curve";
  } catch {
    return "curve";
  }
};

const readLambda = () => {
  try {
    // ABSENT IS NOT ZERO. `Number(JSON.parse(null))` is 0, and with a range that now includes 0
    // (λ bends both ways), an empty storage key would silently read as the linear curve instead
    // of the default — caught by the suite's own equation pin the day the range widened.
    const stored = window.localStorage.getItem(LAMBDA_KEY);
    if (stored === null) return LAMBDA_DEFAULT;
    const raw = Number(JSON.parse(stored));
    if (Number.isFinite(raw) && raw >= LAMBDA_MIN && raw <= LAMBDA_MAX) return raw;
  } catch {
    /* storage off — the default stands */
  }
  return LAMBDA_DEFAULT;
};

// THE CURVE, drawn over a band's lanes — the cost of window-distance travelled SINCE the last
// compaction, rising from the cliff rule toward now. What is drawn is `staleGauge(λ, 0, p)`: the
// normalized area under c(p) = e^(λp), read off the one exported function, never re-typed. The
// WINDOW HE IS LIVING IN started at the rule — fresh and cheap there — and fills toward the next
// boundary, which lies ahead of the strip's right edge; so p runs 0 AT THE RULE (x = cliffPct) to
// 1 at the now edge. The first drawing ran this backwards — zero at now, the spike beside an event
// already behind him — and he read it correctly as nonsense (2026-12-26, "the curve is going
// vertical… adjacent, compaction"): time goes left to right on this strip, and so must the cost.
// A light stroke under the lanes — the rows stay the subject.
const CurvePath = ({ lambda, cliffPct, weight = 1 }) => {
  // WEIGHT STEEPENS THE READING, NEVER THE EXPONENT — the same `min(1, w·S)` the clocks view
  // grades with (clocks.js rowGauge), so "a heavier row visibly steeper" is one convention on both
  // presentations. w = 1 — the identity — until the record carries one (the door ships `weight`
  // through now; the collector persisting it is autobot's half).
  const w = Number.isFinite(Number(weight)) && Number(weight) > 0 ? Number(weight) : 1;
  const pts = [];
  for (let i = 0; i <= 32; i += 1) {
    const p = i / 32;
    const x = cliffPct + p * (100 - cliffPct);
    const s = Math.min(1, w * staleGauge(lambda, 0, p));
    const y = 100 - s * 98 - 1; // 1% of headroom each side, so neither end clips
    pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return (
    <svg className="lt-curve" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <polyline className="lt-curve__path" points={pts.join(" ")} data-lambda={lambda} data-w={w} />
    </svg>
  );
};

const valueOf = (key, v, now) => {
  if (v === null || v === undefined || v === "") return "—";
  if (Array.isArray(v)) return v.length ? v.join(", ") : "(none)";
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (MOMENT_KEYS.includes(key)) return `${clockOf(v)}  ·  ${humanAge(now - Number(v))} ago`;
  if (DURATION_KEYS.includes(key)) return humanAge(v);
  return String(v);
};

// THE DETAIL IS DRIVEN OFF THE ROW OBJECT'S OWN KEYS, never off a list written here. Two reasons,
// both learned from surfaces that drifted: a field the door gains shows up without this component
// being taught about it, and a reader can see that what is printed IS the record rather than a
// selection somebody made. `kind` is the only thing dropped — the band it sits in already says it.
const Detail = ({ lane, now }) => (
  <dl className="lt-detail">
    {Object.entries(lane.row)
      .filter(([k]) => k !== "kind")
      .map(([k, v]) => (
        <div className="lt-detail__pair" key={k}>
          <dt>{k}</dt>
          <dd>{valueOf(k, v, now)}</dd>
        </div>
      ))}
  </dl>
);

const Lane = ({ lane, ruler, now, open, onToggle, lambda, cliffPct, agent }) => {
  // THE REAL FOOT WHERE THE RECORD CARRIES ONE. A dial row ships `contextTokens` — the window
  // position of its LATEST dial (G-122, latest-wins upstream), which is exactly his re-dial rule:
  // "if it's re-dialed, the bar restarts wherever the current percentage of our context is." On
  // the delta axis that position is real; rows without one ride the time-share stand-in.
  const tok =
    lane.row && typeof lane.row.contextTokens === "number" && Number.isFinite(lane.row.contextTokens)
      ? lane.row.contextTokens
      : null;
  const posOf = (age, t) => {
    if (!ruler.posOf) return ruler.pct(age);
    const p = ruler.posOf(age, t);
    return p === null ? 0 : p;
  };
  // A SINGLE-DIAL ROW STAYS A POINT: its only dial IS the latest, so the token position belongs to
  // both ends — otherwise the time-share stand-in on one end and the real reading on the other
  // would stretch a span the record does not have.
  const startTok = lane.group === "concept" && lane.row && lane.row.dials === 1 ? tok : null;
  // A HELD ROW WITH A POSITIONED DELIVERY HAS A REAL FOOT — `pos.p` is the window position of its
  // latest positioned delivery (the boundary replant included), a fraction of the raw window the
  // delta axis can place DIRECTLY, no stand-in and no scaling through `now`. G-155's acceptance
  // measured it on 11 of 11 live rows; this is the read that turns the feet from drawings into
  // measurements. Rows without one keep the time-share stand-in.
  const posP =
    lane.row && lane.row.pos && Number.isFinite(Number(lane.row.pos.p)) ? Math.min(1, Math.max(0, Number(lane.row.pos.p))) : null;
  const laneWeight = lane.row && lane.row.weight != null ? lane.row.weight : 1;
  // ── THE DELTA GEOMETRY — his rulings, 2026-12-26, second conversation ──────────────────────────
  // NO TIME FACTOR: the foot is a MEASUREMENT (a held row's ledger position, a dial's token share)
  // or a stand-in at the origin that says so — never an age. The head is the foot plus the WEIGHTED
  // delta since entry, driven by the ONE now source the top bar reads, so without weight the bars
  // align with the now line and with weight they run ahead of it — "that just confirms the logic."
  // A LOST row froze at the cliff: it draws as a point at its foot (weight 0 = no growth), because
  // nothing dead is gaining context. The finish line is STATIC at BASE_DELTA_PCT from the foot —
  // weight never moves it; weight decides how fast the bar arrives (w × gain, so 2 grows 2%/1%).
  let footX;
  let headX;
  let limitX = null;
  let footStandIn = false;
  // A CLOSED RUN FROZE AT ITS CLOSE — his catch, reading the first live delta: "the bar was
  // supposed to be the length when the run was closed." Nothing closed is gaining context, so a
  // closed run grows exactly as much as a lost row: not at all. Where it froze is a position the
  // run record does not yet carry (G-159 asks autobot for open/close stamps, readable now that
  // the window file exists) — until then the frozen bar stands at its foot rather than wearing a
  // length nothing measured.
  const frozen = lane.lost || (lane.group === "skill" && lane.row && lane.row.open === false);
  // G-159 — THE CLOSE POSITION, when the record carries one: where the window stood when the run
  // closed, as a 0..1 fraction off the door. Excluded-by-name before Number(), fifth member of
  // that family on this page.
  const closeP = (() => {
    const v = lane.row ? lane.row.closeP : null;
    if (v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) * 100 : null;
  })();
  let unplaced = false;
  if (ruler.delta && !lane.undated) {
    const fq0 = ruler.footQ({ p: posP, tokens: tok });
    footStandIn = fq0 === null;
    // A BAR IS BORN ON THE NOW LINE — his rule, read off BUApp's chart (G-159): "you're lined up
    // with now when you first start, and then you start growing and you follow now." So the
    // stand-in for an unmeasured OPEN row is a width-zero mark AT NOW, which is exactly what a
    // just-born bar is — never a 25-point bar footed at the empty window, the lie he caught (an
    // agent at 55% wearing a full rot history one minute old). An unmeasured CLOSED row has no
    // honest place at all unless its close was stamped: it is UNPLACED, and absence is said
    // instead of drawn.
    let fq;
    if (fq0 !== null) fq = fq0;
    else if (!frozen) fq = ruler.np;
    else fq = closeP; // a frozen row's last honest position, when the close was stamped
    unplaced = fq === null || fq === undefined;
    if (!unplaced) {
      footX = ruler.x(fq);
      // A CLOSED RUN KEEPS THE LENGTH IT HAD AT ITS CLOSE — his catch, now drawable because the
      // record carries the position (G-159's closePos): head = the close reading, capped at the
      // finish distance like any head. Without a stamp the frozen bar stays a point at its foot,
      // which is the old honest floor.
      const headQv = frozen
        ? closeP !== null && fq0 !== null
          ? fq + Math.min(Math.max(0, closeP - fq), ruler.base || BASE_DELTA_PCT)
          : fq
        : ruler.headQ(fq, laneWeight);
      headX = ruler.x(headQv);
    } else {
      footX = ruler.x(ruler.np);
      headX = footX; // geometry unused — the span is not drawn for an unplaced row
    }
    // A lost row gets no finish line — its clock stopped at the cliff and a finish line on a dead
    // bar is decoration. A STAND-IN foot gets none either: the finish is foot+25 and a presumed
    // foot would hang a static line on an unmeasured place. And a finish line PAST THE DRAWABLE
    // EDGE is not drawn at all: clamping it to the edge would place a mark somewhere it is not,
    // which is the one thing a static line must never do.
    if (!lane.lost && !footStandIn) {
      const finQ = ruler.finishQ(fq0);
      limitX = finQ !== null && finQ <= ruler.edgePct ? ruler.x(finQ) : null;
    }
  } else {
    // The time ruler and the normalized window frame, unchanged — their geometry is theirs.
    footX = lane.undated ? 0 : posOf(lane.startAge, startTok);
    headX = posOf(lane.endAge || 0, tok);
  }
  // ON THE MIRRORED DELTA AXIS the foot maps RIGHT of the head — the bar grows leftward — so the
  // drawn rect is min/|diff| of the two ends rather than assuming foot-left. On the unmirrored
  // axes min/abs degrade to exactly the old arithmetic.
  const left = Math.min(footX, headX);
  const width = Math.abs(headX - footX);
  // THE SEGMENT FLOOR IS `atoms/meterWidth`'s, not one invented here — a span that exists must be
  // visible. Measured on the live records: a run that opened 1h27m ago and closed 1h23m ago is
  // 0.46% of the track, which is under three pixels and says nothing about something that is not
  // nothing. `nonZero` is the honest half of it: a single dial has GENUINELY no extent, so it keeps
  // a floor of zero and lets its pip carry it.
  //
  // The floor grows a span rightward, and that is safe here rather than lucky: the log axis has its
  // highest resolution at the now edge (one minute is ~6% of the track there), so a span narrow
  // enough to hit the floor is by construction nowhere near it.
  const style = { left: `${left}%`, ...pctStyle(width, { nonZero: lane.hasSpan }) };
  const says = lane.lost ? LOST_SAYS[lane.group] : null;
  // A HELD LANE CARRIES NO `lost` AND SO CARRIES NO ATTRIBUTE — undefined, never "no". "No" is an
  // answer to a question the standing half does not have, and answering for a record that said
  // nothing is the one thing this surface must never do.
  const lostAttr = lane.lost === undefined ? undefined : lane.lost ? "yes" : "no";
  return (
    /* `--faded` is the greyed tail behind a live skill row (RFC-102 §E) — a procedure that has
       been here before, which is a different statement from `--lost`, where the conversation
       carrying the skill's prose was replaced. A row can be neither, either, or both. */
    <div
      className={`lt-lane lt-lane--${lane.group}${open ? " lt-lane--open" : ""}${lane.lost ? " lt-lane--lost" : ""}${
        lane.faded ? " lt-lane--faded" : ""
      }`}
      data-behind={lane.behind ? String(lane.behind) : undefined}
    >
      <button
        type="button"
        className="lt-lane__press"
        aria-expanded={open}
        aria-label={`${lane.name} — ${[...lane.facts, says].filter(Boolean).join(" · ")}`}
        onClick={() => onToggle(lane.key)}
      >
        <span className="lt-lane__label">
          <span className="lt-lane__name">{lane.name}</span>
          <span className="lt-lane__sub">{lane.sub}</span>
        </span>

        <span className="lt-lane__track">
          {/* THE ROW'S CURVE — his ruling, said fifteen times and finally heard right: the SAME
              parabola the band used to draw, stretched across EACH ROW — rising from the cliff
              rule to the now edge in the row's own track. Not anchored at the row's entry (that
              crammed every curve into the right sliver of a log axis — measured in his window,
              four rows all starting at 82.7%). Per-row differentiation is WEIGHT steepening the
              reading — a heavier row visibly steeper, same convention as the clocks view — when
              the record carries one; the domain is the window's, same as it ever was. */}
          {!lane.undated && typeof lambda === "number" ? (
            <CurvePath lambda={lambda} cliffPct={typeof cliffPct === "number" ? cliffPct : 0} weight={lane.row && lane.row.weight != null ? lane.row.weight : 1} />
          ) : null}
          {lane.undated ? (
            <span className="lt-lane__undated">no moment in the record — nothing to place</span>
          ) : unplaced ? (
            // G-159 — a closed run with no position stamped at either end. Absence stated beats a
            // bar drawn somewhere it never stood.
            <span className="lt-lane__undated" data-unplaced="yes">
              closed with no position on record — nothing to place
            </span>
          ) : (
            <span
              className={`lt-span lt-span--${lane.group}${lane.reachesNow ? " lt-span--now" : ""}${
                lane.hasSpan ? "" : " lt-span--point"
              }${lane.lost ? " lt-span--lost" : ""}${ruler.mirror ? " lt-span--rtl" : ""}${
                // A WEIGHTED BAR WEARS ITS OWN TINT — his ask: "some type of indication on the
                // bar, something subtle, maybe just the color change" — because position alone
                // cannot say it: behind now means light OR fully rotted, and only the tint plus
                // the finish line disambiguate. The number itself is one expand away.
                ruler.delta && Number(laneWeight) > 0 && Number(laneWeight) !== 1 ? " lt-span--weighted" : ""
              }`}
              data-w={ruler.delta && Number(laneWeight) !== 1 ? laneWeight : undefined}
              style={style}
              data-start-age={lane.startAge}
              data-end-age={lane.endAge}
              data-reaches-now={lane.reachesNow ? "yes" : "no"}
              data-lost={lostAttr}
              data-foot-standin={footStandIn ? "yes" : undefined}
              title={footStandIn ? "no birth position in this row's record (G-159) — drawn at now, where a just-born bar stands; it grows from here as the window grows" : undefined}
            >
              <i className="lt-span__entry" />
              {lane.reachesNow ? <i className="lt-span__edge" /> : <i className="lt-span__last" />}
            </span>
          )}
          {limitX !== null ? (
            <i
              className="lt-lane__limit"
              style={{ left: `${limitX}%` }}
              data-max-delta={maxDeltaOf(laneWeight, ruler.base)}
              data-w={laneWeight}
              title={`the finish line — ${ruler.base || BASE_DELTA_PCT} window-points from the foot, same for every row; at weight ${laneWeight} the bar arrives there after ${maxDeltaOf(laneWeight, ruler.base)} real points`}
            />
          ) : null}
        </span>

        <span className="lt-lane__facts">
          {lane.facts.map((f) => (
            <span className="lt-fact" key={f}>
              {f}
            </span>
          ))}
          {says ? <span className="lt-fact lt-fact--lost">{says}</span> : null}
        </span>
      </button>
      {open ? (
        <>
          <Detail lane={lane} now={now} />
          {/* §F2 — WHAT THE AGENT ACTUALLY GOT, beside the detail and never folded into it. The
              detail prints the ROW'S OWN KEYS and two guards pin that property; the body is not on
              the row, it is on a concept one door away, so injecting it would break both guards and
              tell the reader a lie about where the text came from. */}
          {lane.row && lane.row.kind === "concept" ? <RowText row={lane.row} agent={agent} /> : null}
        </>
      ) : null}
    </div>
  );
};

const Band = ({ band, ruler, now, paths, openKey, onToggle, extra, cliffPct, lambda, agent }) => {
  const copy = BAND[band.id];
  const state = recordState(band.source, band.lanes.length);
  return (
    <div className={`lt-band lt-band--${band.id} lt-band--${state}`}>
      <div className="lt-band__head">
        <span className="lt-band__word">{copy.word}</span>
        <span className="lt-band__count">
          {band.count} {copy.unit}
          {band.count === 1 ? "" : "s"}
        </span>
        <span className="lt-band__record" title={copy.record}>
          off {copy.recordName}
        </span>
        {extra}
      </div>

      {state === "ok" ? null : (
        <p className={`lt-record lt-record--${state}`} role="note">
          {state === "unknown" ? "The answer carried no record state for this band, so nothing here can be vouched for." : copy[state]}
        </p>
      )}
      {paths && band.source ? (
        <code className="lt-band__path">{band.source.file || band.source.dir}</code>
      ) : null}

      {band.lanes.length ? (
        /* ONE TABLE, PAGE-SCROLLED — his reversal, 2026-12-26, of his own same-day directive:
           the per-band scrollers broke scrolling for him ("I'm not able to scroll when these
           tables are multiple scrollable — put them back to how they were"). The bands flow at
           their full height again and the page is the one scroller. */
        <div className="lt-lanes">
          <span className="lt-grid" aria-hidden="true">
            {/* A `rulerOnly` tick (the hard valve) names itself on the ruler and draws NO line
                through the lanes — "you don't want to have the lines looking crazy." */}
            {ruler.ticks.filter((t) => !t.rulerOnly).map((t) => (
              <i
                key={t.label}
                className={`lt-grid__line${t.now ? " lt-grid__line--now" : ""}${t.boundary ? " lt-grid__line--boundary" : ""}${t.hard ? " lt-grid__line--hard" : ""}`}
                style={{ left: `${t.pct}%` }}
              />
            ))}
            {/* THE RULE, dropped through this band's lanes at the compaction's own age. It is a
                separate class from the gridlines ON PURPOSE: a gridline is a named duration and
                this is an EVENT, and the two must never be mistaken for each other by a reader or
                by a count. It is drawn in EVERY band, including the standing one, because a held
                span crossing it unbroken is the asymmetry being shown rather than asserted. */}
            {typeof cliffPct === "number" ? <i className="lt-cliff__rule" style={{ left: `${cliffPct}%` }} /> : null}
          </span>
          {band.lanes.map((lane) => (
            <Lane key={lane.key} lane={lane} ruler={ruler} now={now} open={openKey === lane.key} onToggle={onToggle} lambda={lambda} cliffPct={cliffPct} agent={agent} />
          ))}
        </div>
      ) : null}
    </div>
  );
};

export default function LoadedTenancy({ agent }) {
  const [res, setRes] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | nodoor | failed
  const [windowIdx, setWindowIdx] = useState(0);
  const [openKey, setOpenKey] = useState(null);
  // ── THE EXPLAINER ROW'S ONE PIECE OF STATE — which control's row is open, or null ─────────────
  // One at a time, so the rail can never show two answers to one question, and a second press on
  // the same name closes it: the control explains itself and then gets out of the way.
  const [why, setWhy] = useState(null);
  const pressWhy = useCallback((k) => setWhy((w) => (w === k ? null : k)), []);
  const closeWhy = useCallback(() => setWhy(null), []);
  const [paths, setPaths] = useState(false);
  // WHICH VARIATION IS ON SCREEN. Three were built independently and are switchable so he converges
  // by eye; on his pick the losers are deleted and the switch goes with them.
  const { variant, turn: turnVariant, keys: variantKeys, explainer, many: manyVariants } = useExplainerVariant();
  const WhyPress = explainer.Press;
  const WhyRow = explainer.Row;
  // λ — THE DIAL'S HOME IS THE FILE, REACHED THROUGH THE DOOR (RFC-100 slice 7: Agent.staleness).
  // The drawn value SEEDS from the old storage key so the knob does not jump while the door
  // answers; the file's λ then stands, and every turn WRITES THROUGH — the hub merges λ (and λ
  // only) into ~/.autobot/context/staleness.json, the same file the scheduler grades from, so the
  // curve he sees and the grading the system does cannot disagree. The localStorage WRITE is
  // retired here: a second copy only this folder ever wrote is the drift this slice exists to end.
  // (clocks/rows still carry their own reads — their adoption is the next retirement.)
  const [lambda, setLambda] = useState(readLambda);
  // THE DRAWING — delta (bars alone) or curve (the parabola over them). Persisted so the window he
  // left in delta opens in delta; the geometry underneath never varies with it.
  const [draw, setDraw] = useState(readDraw);
  const turnDraw = useCallback((v) => {
    setDraw(v);
    try {
      window.localStorage.setItem(DRAW_KEY, v);
    } catch {
      /* storage off — the press still draws, it just resets next visit */
    }
  }, []);
  // WHERE THE CARET POINTS. Measured after layout from the pressed control's own box, because the
  // row is a full-width line and the control is somewhere along a dense right-aligned rail. No box
  // yet (or no control, or no row) → no caret, and the row still reads.
  const headRef = useRef(null);
  const [caretX, setCaretX] = useState(null);
  useLayoutEffect(() => {
    if (!why || !headRef.current) {
      setCaretX(null);
      return;
    }
    const el = headRef.current.querySelector(`[data-control="${why}"]`);
    // THE SLOT, NOT THE ROW'S OWN CLASS. `.lt-why` is variation A's class name; measuring against
    // it meant the caret silently stopped drawing the moment another variation was selected — a
    // fault that renders as "no caret" rather than as an error. The slot is the same element in
    // every variation, which is the whole reason it exists.
    const row = headRef.current.querySelector(".lt-why-slot");
    if (!el || !row) {
      setCaretX(null);
      return;
    }
    // Measured against the ROW, not the head: the row is capped at a readable measure, so a pixel
    // counted from the head's left edge would aim the caret at empty air.
    const base = row.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const x = box.left - base.left + box.width / 2;
    setCaretX(Number.isFinite(x) && x > 0 ? Math.round(x) : null);
  }, [why, variant, draw]);
  // THE MAX-DELTA DIAL — his knob on the finish distance, and SINCE 2026-12-26 ITS HOME IS THE
  // FILE, exactly λ's shape one field over: the old localStorage copy was the knob lying — he set
  // Δ=11 expecting the ×2 fixture to fire and the shell graded on nothing, because the value never
  // left this browser. The drawn value SEEDS from the old storage key so the knob does not jump
  // while the door answers; the file's Δ then stands, and every turn WRITES THROUGH — the hub
  // merges maxDelta (and maxDelta only) into ~/.autobot/context/staleness.json, the same file the
  // fire evaluator reads, so the Δ he dials is the Δ that fires. The localStorage WRITE is retired
  // here for the same reason λ's was: a second copy only this folder ever wrote is drift.
  const [maxDelta, setMaxDelta] = useState(() => {
    try {
      return clampBaseDelta(window.localStorage.getItem(MAX_DELTA_KEY));
    } catch {
      return BASE_DELTA_PCT;
    }
  });
  const turnMaxDelta = useCallback((v) => {
    const b = clampBaseDelta(v);
    setMaxDelta(b);
    const hub = getAgent();
    if (hub && typeof hub.staleness === "function") {
      // Fire-and-forget, the door's own contract: a refusal leaves the drawn value standing and
      // the next mount re-reads whatever the file really holds.
      Promise.resolve(hub.staleness({ maxDelta: b })).catch(() => {});
    }
  }, []);
  useEffect(() => {
    const hub = getAgent();
    if (!hub || typeof hub.staleness !== "function") return undefined;
    let alive = true;
    Promise.resolve(hub.staleness({}))
      .then((r) => {
        // Only a λ the dial could have produced moves the knob — an absent file answers with no
        // `lambda` at all, and that absence is the seed standing, never a zero.
        if (!alive || !r) return;
        if (typeof r.lambda === "number" && Number.isFinite(r.lambda) && r.lambda >= LAMBDA_MIN && r.lambda <= LAMBDA_MAX) setLambda(r.lambda);
        // Δ adopts the same way — only a value the dial could have produced moves the knob; an
        // absent field is the seed standing, never a reset to 25.
        if (typeof r.maxDelta === "number" && Number.isFinite(r.maxDelta) && r.maxDelta >= 1 && r.maxDelta <= 50) setMaxDelta(clampBaseDelta(r.maxDelta));
      })
      .catch(() => {
        /* hub down — the seeded value stands; the dial still draws */
      });
    return () => {
      alive = false;
    };
  }, []);
  const turnLambda = useCallback((v) => {
    setLambda(v);
    const hub = getAgent();
    if (hub && typeof hub.staleness === "function") {
      // Fire-and-forget BY DESIGN: a refusal or a lost write leaves the drawn value standing (the
      // door's own contract — it never clamps), and the next mount re-reads whatever the file
      // really holds, which is the honest reconciliation.
      Promise.resolve(hub.staleness({ lambda: v })).catch(() => {});
    }
  }, []);

  // ── THE ONE DOOR ─────────────────────────────────────────────────────────────────────────────
  // `agent` is a slot string and may be null before a selection exists. With no selection the door
  // would happily answer across every agent, but the surface word is per-agent — rows attributed to
  // nobody is a worse answer than no rows — so nothing is asked until there is a slot to ask about.
  const span = WINDOWS[windowIdx][1];
  useEffect(() => {
    if (!agent) return undefined;
    const hub = getAgent();
    if (!hub || typeof hub.loadedRows !== "function") {
      setState("nodoor");
      return undefined;
    }
    let alive = true;
    setState((s) => (s === "ready" ? s : "loading"));
    const read = () =>
      Promise.resolve(hub.loadedRows({ agent, since: span ? Date.now() - span : undefined }))
        .then((answer) => {
          if (!alive) return;
          if (!answer || typeof answer !== "object") {
            setState("failed");
            return;
          }
          setRes(answer);
          setState("ready");
        })
        .catch(() => {
          // A read that fails after one succeeded leaves the last answer standing rather than
          // blanking a surface he is mid-read of; the first failure is the one that must say so.
          if (alive) setState((s) => (s === "ready" ? s : "failed"));
        });
    read();
    const timer = setInterval(read, REREAD_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [agent, span]);

  const { bands, maxAge } = useMemo(() => buildBands(res), [res]);
  const cliff = useMemo(() => cliffMark(res), [res]);
  // THE RULER TAKES THE CLIFF INTO ITS SPAN. A compaction older than every row on screen would
  // otherwise clamp to the left edge and read as "off the end of the chart" — the same mistake the
  // ruler already refuses to make with the oldest ROW, and for the same reason: a mark pinned to the
  // edge is not a measurement. It happens whenever the `since` floor is newer than the compaction.
  const ruler = useMemo(() => makeRuler(Math.max(maxAge, cliff.agoMs || 0)), [maxAge, cliff.agoMs]);
  const toggle = useCallback((key) => setOpenKey((k) => (k === key ? null : key)), []);

  const now = res ? Number(res.now) || Date.now() : Date.now();

  // ── WINDOW COORDINATES — the axis is PERCENT OF CONTEXT, his third telling ──────────────────
  // "If the chart said percentage like I told you… that should line up with our auto-compaction
  // line. The bar expresses your delta from the context at injection up to the compaction line —
  // one hour doesn't make any sense." The gauge lives in window space (RFC-100 §3) and this
  // surface was drawing it in log-time, where no λ could make the curve read true. With a cliff
  // to anchor p = 0, the axis converts: the BOUNDARY AHEAD is the right edge, now sits between
  // at p_now, and every row's bar is its own delta. The frame is clocks.js's — one geometry,
  // both presentations — and p_now is the shared stand-in until the door ships `res.window.p`
  // (same key, same bounds, same lock-when-the-door-speaks as the clocks view).
  const [pNowDial, setPNowDial] = useState(() => {
    try {
      // ABSENT IS NOT ZERO — the same trap readLambda already names: `Number(JSON.parse(null))` is
      // 0, which clamps to PNOW_MIN, so a fresh browser seeded the dial at 5% instead of the
      // default. Found 2026-12-26 by the delta suite expecting now @ 50 and reading now @ 5.
      const stored = window.localStorage.getItem(PNOW_KEY);
      if (stored === null) return PNOW_DEFAULT;
      const v = Number(JSON.parse(stored));
      return Number.isFinite(v) ? Math.max(PNOW_MIN, Math.min(PNOW_MAX, v)) : PNOW_DEFAULT;
    } catch {
      return PNOW_DEFAULT;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(PNOW_KEY, JSON.stringify(pNowDial));
    } catch {
      /* storage off — the stand-in still works, it just resets next visit */
    }
  }, [pNowDial]);
  // ABSENT IS NOT ZERO, FOURTH APPEARANCE ON THIS PAGE — `Number(null)` is 0 and 0 is finite, so
  // this reader took an UNMEASURED window (`p: null`, the door's honest absence) as a measurement
  // of zero. The old `doorP > 0` usability gate happened to mask it; the moment delta started
  // trusting any measurement over the dial, every unmeasured agent snapped to now @ 1%. Null and
  // undefined are excluded BY NAME before Number is taken — same cure as the pnow seed, delta.js's
  // num(), and the door comments warned.
  const doorP =
    res && res.window && res.window.p !== null && res.window.p !== undefined && Number.isFinite(Number(res.window.p))
      ? Number(res.window.p)
      : null;
  // THE READING LOCKS THE DIAL ONLY WHILE IT IS FRESH — G-156's own bound: the figure is only as
  // fresh as the agent's last positioned delivery, and a stale number rendered as `now` is the
  // hand dial back again, invisible this time. Fifteen minutes is the executor's call, recorded
  // here: an active session writes positioned deliveries on collections and boundaries well
  // inside it, and an idle one's old reading should inform, not steer. Past the bound the reading
  // is SHOWN — dated, as what it is — while the dial stays the stand-in.
  const doorPAt =
    res && res.window && res.window.pAt !== null && res.window.pAt !== undefined && Number.isFinite(Number(res.window.pAt))
      ? Number(res.window.pAt)
      : null;
  const P_FRESH_MS = 15 * 60 * 1000;
  const doorPFresh = doorPAt !== null && now - doorPAt <= P_FRESH_MS;
  const doorPUsable = doorP !== null && doorP > 0 && doorP < 1 && doorPFresh;
  const pNow = doorPUsable ? doorP : pNowDial;
  const frame = useMemo(() => windowFrame(cliff, now, pNow), [cliff, now, pNow]);
  // The axis the lanes consume — shape-compatible with the ruler ({pct, ticks}), so every band
  // and lane reads one object whichever space is live. Window ticks are PERCENTS; `pct` maps an
  // age through the frame (pre-cliff clamps to 0 — the boundary re-delivered what survived it,
  // so a standing row's window-life began at the rule). No frame → the time ruler, unchanged.
  const axis = useMemo(() => {
    if (!frame) return ruler;
    const nowX = frame.pNow * 100;
    return {
      window: true,
      nowX,
      pct: (ageMs) => {
        const p = frame.toPd(ageMs);
        return (p === null ? 0 : p) * 100;
      },
      ticks: [
        { label: "the cliff · 0%", pct: 0 },
        { label: "25%", pct: 25 },
        { label: "50%", pct: 50 },
        { label: "75%", pct: 75 },
        { label: "now", pct: nowX, now: true },
        { label: "auto-compact", pct: 100, boundary: true },
      ],
    };
  }, [frame, ruler]);
  // ── THE DELTA AXIS — real percent, his design (delta state only) ─────────────────────────────
  // The thresholds are the door's (config, real); the cliff drawn through the lanes is the
  // AUTO-COMPACTION LINE AHEAD, dotted, one per chart; now is the ONE source (the top bar's own
  // number — the door's measurement when fresh, the dial otherwise) and every bar's head derives
  // from it. NO TIME FACTOR — his ruling: nothing here consumes an age, so nothing moves between
  // measurements. When the thresholds are missing the normalized axis stands and the gap is said
  // below, out loud.
  const win = (res && res.window) || null;
  // IN DELTA THE DIAL NEVER DRIVES THE LINE WHILE A MEASUREMENT EXISTS — his catch, watching the
  // hand dial's 61% draw past the valve while the ledger said 4%: "the now line is supposed to be
  // moving… but the now line is all the way at the end." Delta is the measured mode, so now is the
  // newest MEASUREMENT whatever its age — dated loudly when stale — and the hand dial stands in
  // only when nothing was ever measured. (The ledger writes p only at delivery moments, which is
  // why a stale figure exists at all; the live writer is the gap filed at autobot.)
  const pDeltaNow = doorP !== null ? doorP : pNow;
  const dAxis = useMemo(
    () =>
      draw === "delta" && win
        ? deltaAxis({
            softPct: win.softPct,
            hardPct: win.hardPct,
            nowPct: pDeltaNow * 100,
            newestPos: res && res.tokensSinceAsOf ? res.tokensSinceAsOf.position : null,
            baseDelta: maxDelta,
          })
        : null,
    [draw, win, pDeltaNow, res, maxDelta],
  );
  const shown = dAxis || axis;

  const counts = (res && res.counts) || { held: 0, touched: 0, skills: 0, alsoHeld: 0, tornDialLines: 0, lost: 0, touchedDropped: 0, skillRunsDropped: 0 };
  const held = bands.find((b) => b.id === "held");
  const concepts = bands.find((b) => b.id === "concepts");
  const skills = bands.find((b) => b.id === "skills");
  const cliffPct = cliff.at === null ? null : shown.pct(cliff.agoMs);
  // THE TRAP THIS SURFACE WOULD OTHERWISE SET. With a `since` floor NEWER than the compaction, every
  // row in the answer entered after the cliff, so nothing greys — and a reader who has just been
  // told the grey is the re-dial list would read "nothing was lost" off a window he chose. That is
  // the window's doing, not the compaction's, and it is said out loud rather than left to be noticed.
  const floorAfterCliff = cliff.at !== null && span > 0 && cliff.agoMs > span;

  // ── THE ANSWERS THAT ARE NOT ROWS, AND ARE NOT EACH OTHER ────────────────────────────────────
  if (!agent)
    return (
      <div className="lt lt--msg lt--noagent">
        <b>No agent is selected.</b>
        <p>
          Loaded is per-agent — every row is attributed to the slot that holds or touched it. Pick an agent and its context
          is read; nothing is asked of the hub until there is a slot to ask about.
        </p>
      </div>
    );
  if (state === "nodoor")
    return (
      <div className="lt lt--msg lt--nodoor">
        <b>The loaded-rows door is not attached to this window.</b>
        <p>
          <code>Agent.loadedRows</code> is the hub&apos;s read-only reader over the three context records. Without the hub
          there is nothing to read, and this surface has no second path to invent one from.
        </p>
      </div>
    );
  if (state === "failed")
    return (
      <div className="lt lt--msg lt--failed">
        <b>The door was reached and the read did not come back.</b>
        <p>
          That is not an empty context — nothing has been counted, so nothing should be believed about what{" "}
          <code>{agent}</code> is running on. The three records each report their own readability, and none of them got to.
        </p>
      </div>
    );
  if (state === "loading" || !res) return <div className="lt lt--msg lt--loading">reading {agent}&apos;s context records…</div>;

  return (
    <div className="lt">
      {/* THE HEAD — the surface word, the slot, and the census the DOOR shipped rather than one
          recounted here, so the strip cannot disagree with the lanes under it. */}
      <div className="lt-head" ref={headRef}>
        <div className="lt-head__word">
          <span className="lt-head__loaded">Loaded context</span>
          <span className="lt-head__agent">{res.agent || agent}</span>
        </div>

        <div className="lt-head__census">
          <span className="lt-census lt-census--held">
            <b>{counts.held}</b> held
          </span>
          <span className="lt-census lt-census--touched">
            <b>{counts.touched + counts.skills}</b> touched
          </span>
          {/* THE COST, AS A COUNT — and only where a cliff exists to have cost it. "0 lost" beside
              no compaction at all would read as a compaction that cost nothing, which is the one
              reading `cliff.at` exists to prevent; with a mark, zero is a real and useful answer. */}
          {cliff.at === null ? null : (
            <span className="lt-census lt-census--lost" title="touched rows that entered before the last compaction">
              <b>{counts.lost || 0}</b> lost at the cliff
            </span>
          )}
          {/* AND THE SAME COST IN ITS OTHER UNIT. The census is where this surface states what the
              cliff cost as a MAGNITUDE — `N lost at the cliff` is exactly that — so the token figure
              belongs beside it and not on the axis above, where every mark is a moment and a count
              of tokens would be the one mark that is not. `freed !== null` and not `freed &&`: a
              compaction that freed nothing freed zero, and zero is an answer. */}
          {cliff.at !== null && cliff.cost && cliff.cost.freed !== null ? (
            <span className="lt-census lt-census--freed" title="tokens the compaction freed — the door's own figure, not one recomputed here">
              <b>{tokens(cliff.cost.freed)}</b> tokens freed
            </span>
          ) : null}
          {counts.alsoHeld ? (
            <span className="lt-census lt-census--absorbed" title="a concept sits in one group, never both">
              <b>{counts.alsoHeld}</b> absorbed by the relevant concepts
            </span>
          ) : null}
          {counts.touchedDropped || counts.skillRunsDropped ? (
            <span
              className="lt-census lt-census--dropped"
              title="the bands draw what is standing and a short tail behind it; these older rows are off the page, not hidden behind a control"
            >
              <b>{(counts.touchedDropped || 0) + (counts.skillRunsDropped || 0)}</b> older row
              {(counts.touchedDropped || 0) + (counts.skillRunsDropped || 0) === 1 ? "" : "s"} not drawn
            </span>
          ) : null}
          {counts.tornDialLines ? (
            <span className="lt-census lt-census--torn" title="lines the dial log held that could not be parsed">
              <b>{counts.tornDialLines}</b> torn dial line{counts.tornDialLines === 1 ? "" : "s"} — counted, not hidden
            </span>
          ) : null}
        </div>

        <div className="lt-head__controls">
          <span className="lt-windows" role="group" aria-label="since — a floor on the touched halves">
            <span className="lt-windows__word" title="the door's `since` is a floor on the touched halves only — a hold is standing or it is not, so no floor applies to it">
              since
            </span>
            {WINDOWS.map(([label], i) => (
              <button
                key={label}
                type="button"
                className={`lt-win${i === windowIdx ? " lt-win--on" : ""}`}
                aria-pressed={i === windowIdx}
                onClick={() => setWindowIdx(i)}
              >
                {label}
              </button>
            ))}
          </span>
          {/* `records` IS NOT AN EXPLAINER PRESS. His correction, 2026-12-27: a row on it does the
              same thing the row on `since` did, and neither was the ask. It keeps the paths toggle
              it has always been until he says what the control his word promises actually is. */}
          <button
            type="button"
            className={`lt-win lt-win--wide${paths ? " lt-win--on" : ""}`}
            aria-pressed={paths}
            onClick={() => setPaths((v) => !v)}
          >
            records
          </button>
          {/* THE DRAWING SWITCH — delta is the bar alone, curve lays the parabola over it. What is
              drawn is the only thing that changes hands here. */}
          <span className="lt-windows lt-draw" role="group" aria-label="the drawing — the bar alone, or the cost curve over it">
            {["curve", "delta"].map((d) => (
              <button
                key={d}
                type="button"
                className={`lt-win${draw === d ? " lt-win--on" : ""}`}
                aria-pressed={draw === d}
                onClick={() => turnDraw(d)}
              >
                {d}
              </button>
            ))}
          </span>
          {/* HIS DIAL (d-staleness-curve). λ is the cost curve's one constant — c(p) = e^(λp) —
              and turning it redraws the curve live AND writes through the door: the scheduler
              grades from the same file the turn lands in, so the knob turns the SYSTEM, not a
              drawing (RFC-100 c-the-knob-turns-the-system). Shown only while the curve is: in
              delta mode nothing on screen reads λ, and a dial that visibly does nothing teaches a
              reader to ignore dials. The file keeps its value and the scheduler keeps grading. */}
          {/* HIS MAX-DELTA KNOB — the finish distance in window points, default 25. Shown only in
              delta, where it is the geometry: every finish line sits base-from-foot and every bar
              caps there, so turning it moves the whole frame together. "Bring it down to two just
              to see if they all fire" is a legitimate thing to do to a chart. */}
          {draw === "delta" ? (
            <span className="lt-lambda lt-mdelta" title="Δ max — the finish distance: every row's line sits this many window-points from its foot, and every bar caps there">
              <WhyPress id="mdelta" open={why === "mdelta"} onPress={pressWhy} className="lt-lambda__word" title="what Δ is, and how far it reaches">
                Δ
              </WhyPress>
              <input
                id="lt-mdelta-dial"
                type="number"
                min={1}
                max={50}
                step={1}
                value={maxDelta}
                onChange={(e) => turnMaxDelta(e.target.value)}
                aria-label="max delta — the finish distance in window points"
              />
            </span>
          ) : null}
          {draw === "curve" ? (
          <span className="lt-lambda" title="λ — the cost curve's steepness: c(p) = e^(λp), rising toward the cliff">
            <WhyPress id="lambda" open={why === "lambda"} onPress={pressWhy} className="lt-lambda__word" title="what λ is, and how far it reaches">
              λ
            </WhyPress>
            <input
              id="lt-lambda-dial"
              className="lt-lambda__dial"
              type="range"
              min={LAMBDA_MIN}
              max={LAMBDA_MAX}
              step="0.5"
              value={lambda}
              aria-label="λ — steepness of the cost curve"
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v)) turnLambda(Math.max(LAMBDA_MIN, Math.min(LAMBDA_MAX, v)));
              }}
            />
            <span className="lt-lambda__value">{lambda}</span>
          </span>
          ) : null}
          {/* p_now — where now sits in the window. IN DELTA, A MEASUREMENT OWNS THIS and the dial
              is not rendered at all — his catch: the hand dial's 61% drew the now line past the
              valve while the ledger held 4%. The figure is shown WITH ITS AGE, stale said in
              words (G-156's claim, still rendered — the stand-in just stopped being a hand).
              Everywhere else the dial stands: curve mode's frame, and a delta with no measurement
              on record at all. */}
          {frame && draw === "delta" && doorP !== null ? (
            <span className="lt-lambda lt-pnow">
              <label title="the newest measured window position — the delivery ledger's own figure; in the measured mode the hand dial never drives the line">
                now&nbsp;@
              </label>
              <span className="lt-lambda__value">{Math.round(doorP * 100)}%</span>
              <span className={doorPFresh ? "lt-pnow__dated" : "lt-pnow__stale"}>
                measured {doorPAt !== null ? humanAge(now - doorPAt) : "—"} ago
                {doorPFresh ? "" : " — stale, nothing fresher on record"}
              </span>
            </span>
          ) : frame ? (
            <span className="lt-lambda lt-pnow">
              <label htmlFor="lt-pnow-dial" title={doorPUsable ? "the door's own window position — the stand-in is locked" : "stand-in until the door ships res.window.p — where now sits between the cliff and the auto-compact boundary"}>
                now&nbsp;@
              </label>
              <input
                id="lt-pnow-dial"
                className="lt-lambda__dial"
                type="range"
                min={PNOW_MIN}
                max={PNOW_MAX}
                step="0.05"
                value={pNow}
                disabled={doorPUsable}
                aria-label="p_now — where now sits in the context window"
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) setPNowDial(Math.max(PNOW_MIN, Math.min(PNOW_MAX, v)));
                }}
              />
              <span className="lt-lambda__value">{dAxis ? `${Math.round(dAxis.np)}%` : `${Math.round(pNow * 100)}%`}</span>
              {/* A STALE READING SURFACES AS STALE — here the dial really is the stand-in, and
                  the dated figure is said beside it rather than rendered as now. */}
              {doorP !== null && !doorPUsable ? (
                <span className="lt-pnow__stale">
                  last measured {doorPAt !== null ? humanAge(now - doorPAt) : "—"} ago · {Math.round(doorP * 100)}% — stale, the dial stands in
                </span>
              ) : null}
            </span>
          ) : null}

          {/* THE CONVERGENCE SWITCH — three variations of the explainer row, built independently,
              on screen switchable so he converges by eye rather than from a description. It renders
              ONLY while more than one is registered, and it goes the moment he picks: a toggle with
              one position is a control that teaches nothing, and a variation left behind is dead
              code wearing a feature's name. */}
          {manyVariants ? (
            <span className="lt-windows lt-variants" role="group" aria-label="explainer row — which variation is on screen">
              {variantKeys.map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`lt-win${variant === k ? " lt-win--on" : ""}`}
                  aria-pressed={variant === k}
                  onClick={() => turnVariant(k)}
                >
                  {k}
                </button>
              ))}
            </span>
          ) : null}
        </div>

        {/* THE ROW, DIRECTLY UNDER THE RAIL AND CARETED AT THE CONTROL THAT OPENED IT. It is the
            head's last child rather than a child of the rail on purpose: the rail is right-aligned
            and dense, and a full-width line is the only place a sentence about reach gets a
            readable measure. The caret is what ties it to one control; the DOM order is what ties
            it to one control for a reader who never sees the caret. */}
        <div className="lt-why-slot" id="lt-why-slot">
        {why ? (
          <WhyRow
            id={why}
            caretX={caretX}
            onClose={closeWhy}
            facts={{
              slot: res.agent || agent,
              windowLabel: WINDOWS[windowIdx][0],
              paths,
              draw,
              maxDelta,
              lambda,
              doorP,
              doorPAt,
              doorPFresh,
              doorPUsable,
              now,
            }}
          />
        ) : null}
        </div>
      </div>

      {/* THE RULER — one axis for every lane below it. With a cliff to anchor the frame it reads
          PERCENT OF THE CONTEXT WINDOW (his third telling): 0% is the cliff, the auto-compact
          boundary is the far edge, and now sits between them at p_now — so the dotted line the
          page is about is the one AHEAD, not the one behind. Without a frame it falls back to
          named durations, because inventing a window with no anchor would be testifying. */}
      <div className="lt-ruler">
        <span className="lt-ruler__gutter">{shown.window ? "% of the window" : "age at entry"}</span>
        <span className="lt-ruler__track">
          {shown.ticks
            .slice()
            .reverse()
            .map((t) => (
              <span
                key={`${t.label}${t.now ? "·now" : ""}`}
                className={`lt-tick${t.now ? " lt-tick--now" : ""}${t.boundary ? " lt-tick--boundary" : ""}${t.hard ? " lt-tick--hard" : ""}`}
                style={{ left: `${t.pct}%` }}
              >
                {t.label}
              </span>
            ))}
        </span>
        <span className="lt-ruler__gutter lt-ruler__gutter--right">the raw facts</span>
      </div>

      {/* DELTA ASKED FOR, THE LINES MISSING — the real-percent axis needs the agent's own
          auto-compaction line, and drawing one without it would be testimony. Said, not papered. */}
      {draw === "delta" && !dAxis ? (
        <p className="lt-record lt-record--empty" role="note">
          The delta axis places the cliff at this agent&apos;s REAL auto-compaction line, and this answer carries no
          softPct/hardPct to place it with —{" "}
          {win === null
            ? "the door shipped no window record (an older hub answer)."
            : win.reachable === false
              ? "the compaction config could not be read."
              : win.absent
                ? "no compaction config exists on this machine."
                : "the config carries no softPct/hardPct."}{" "}
          What is drawn below is the normalized stand-in axis instead.
        </p>
      ) : null}

      {/* THE CLIFF — on the axis, because that is what it is: a moment, drawn where the moment
          falls. It sits between the ruler and the registers so the rule reads as descending from
          the axis through every lane below it, which is exactly what it does. */}
      <div className={`lt-cliff lt-cliff--${cliff.at !== null ? "marked" : cliff.told ? cliff.state : "untold"}`}>
        <div className="lt-cliff__line">
          <span className="lt-cliff__word">the cliff</span>
          <span className="lt-cliff__track">
            {cliffPct === null ? (
              <span className="lt-cliff__none">no rule to draw — nothing below this axis is greyed</span>
            ) : (
              <span className="lt-cliff__at" style={{ left: `${cliffPct}%` }}>
                <i className="lt-cliff__mark" />
                <b>{humanAge(cliff.agoMs)} ago</b>
              </span>
            )}
          </span>
          <span className="lt-cliff__record" title={CLIFF.record}>
            off {CLIFF.recordName}
          </span>
        </div>

        {/* THE FOURTH RECORD SHOWS ITS PATH UNDER THE SAME TOGGLE AS THE OTHER THREE. Three paths
            and a silent fourth would read as a record with no file behind it. */}
        {paths && res.sources && res.sources.compactions ? (
          <code className="lt-band__path">{res.sources.compactions.dir}</code>
        ) : null}

        {/* THE TOP SHOWS; THE LEGEND EXPLAINS — his ruling, 2026-12-26: "I don't like that it
            reads like an article… less explanation and more just showing." The doctrine sentences
            that lived here (mortal-greys, standing-crosses, the re-dial list) were already the
            bottom legend's, word for word, so the top keeps only the facts a glance wants. */}
        {cliff.at !== null ? (
          <p className="lt-cliff__reads">
            last compacted <b>{clockOf(cliff.at)}</b>
            {cliff.session ? (
              <>
                {" "}
                · session <code>{cliff.session}</code>
              </>
            ) : null}{" "}
            · {cliff.count} mark{cliff.count === 1 ? "" : "s"} retained
            {cliff.trackedSince ? (
              <>
                {" "}
                · back to <b>{cliff.trackedSince}</b>
              </>
            ) : null}
          </p>
        ) : null}

        {/* THE TWO ABSENCES, KEPT APART. A readable ledger with no mark can only say "none SINCE
            the oldest day still on disk" — the sweeper drops a day whole, so an agent that
            compacted three weeks ago reads exactly like one that never has. Saying "never" there
            would be the surface testifying, which is the thing it is not allowed to do. */}
        {cliff.told && cliff.at === null && cliff.state === "empty" ? (
          <p className="lt-cliff__reads" role="note">
            {cliff.trackedSince ? (
              <>
                No compaction mark for <code>{res.agent || agent}</code> in the retained window — which is NOT the same
                fact as never having compacted. The ledger drops a swept day whole, and what is still on disk begins at{" "}
                <b>{cliff.trackedSince}</b>; read this as <i>none since {cliff.trackedSince}</i>, because about anything
                older the record cannot speak.
              </>
            ) : (
              <>
                No compaction mark, and no ledger day on disk that could have carried one —{" "}
                <code>trackedSince</code> is null. So this surface cannot tell never-compacted from
                the-days-that-held-it-were-swept, and it is not going to pick one.
              </>
            )}
          </p>
        ) : null}

        {cliff.told && cliff.at === null && cliff.state !== "empty" ? (
          <p className={`lt-record lt-record--${cliff.state}`} role="note">
            {CLIFF[cliff.state]}
          </p>
        ) : null}

        {cliff.told ? null : (
          <p className="lt-record lt-record--untold" role="note">
            {CLIFF.untold}
          </p>
        )}

        {floorAfterCliff ? (
          <p className="lt-cliff__floor" role="note">
            The <b>since</b> floor ({WINDOWS[windowIdx][0]}) is newer than the cliff, so every row in this answer entered
            after it and none of them can be grey. That is the window, not the compaction — widen it to <b>all</b> to see
            what the compaction actually cost.
          </p>
        ) : null}

        {/* THE ARITHMETIC, BELOW THE AXIS. The census carries the headline figure; this is where
            there is room for the two numbers it came out of, which is the part that makes it
            checkable. Every field is read with `!== null` rather than for truthiness — the door
            reads them with `in` for exactly this reason, and a view that undid that would delete a
            compaction that genuinely freed nothing. */}
        {cliff.at !== null ? (
          <p className="lt-cliff__cost">
            What it cost in tokens:{" "}
            {cliff.cost === null ? (
              <>
                not on this row. The record CAN carry it — the compaction row has kept the counts its event declared since
                autobot G-119 — and this row has none, for one of two reasons the row itself cannot tell apart:{" "}
                <i>{cliff.costAbsent || "the row carries no counts and gives no reason for having none"}</i>. Stated rather
                than guessed: a number invented at this spot would be the one thing on this surface that nothing stands
                behind.
              </>
            ) : (
              <>
                <b>{tokens(cliff.cost.preTokens)}</b> before · <b>{tokens(cliff.cost.postTokens)}</b> after ·{" "}
                <b>{tokens(cliff.cost.freed)}</b> freed
                {cliff.cost.trigger ? (
                  <>
                    {" "}
                    · <b>{cliff.cost.trigger}</b>
                  </>
                ) : (
                  <> · no trigger named</>
                )}
              </>
            )}
          </p>
        ) : null}
      </div>

      {/* THE THREE REGISTERS — named by the planning room (2026-12-25), the mortal half renamed by
          his word 2026-12-26: it reads LOADED CONTEXT, because "context in the table below is
          showing everything that's loaded over time — the other ones are actually being tracked:
          skills, relevant concepts." That amendment un-struck the name the 2025-12-25 room had
          struck for the SET; it is sanctioned here as this register's head and the page's. The
          skills stay OUT of the mortal register in LOADED SKILLS, beside relevant concepts: a
          skill run is not a dialed concept — it is a procedure absorbed whole, with a run record
          that survives what its prose does not. */}
      <div className="lt-registers">
        <section className="lt-register lt-register--standing" aria-label="relevant concepts — the standing half">
          <h4 className="lt-register__head">
            <span className="lt-register__word">relevant concepts</span>
            <span className="lt-register__reads">
              the standing half — it stands for as long as its run is open, and it survives a compaction
              {cliff.at === null ? null : <b className="lt-register__crosses"> — the rule crosses this register and greys nothing in it</b>}
            </span>
          </h4>
          {held ? (
            <Band band={held} ruler={shown} now={now} paths={paths} openKey={openKey} onToggle={toggle} cliffPct={cliffPct} lambda={draw === "curve" ? lambda : null} agent={agent} />
          ) : null}
        </section>

        <section className="lt-register lt-register--skills" aria-label="loaded skills">
          <h4 className="lt-register__head">
            <span className="lt-register__word">loaded skills</span>
            <span className="lt-register__reads">
              procedures absorbed whole — an open run is still being walked; its record resumes a compaction, its prose does not
            </span>
          </h4>
          {skills ? (
            <Band band={skills} ruler={shown} now={now} paths={paths} openKey={openKey} onToggle={toggle} cliffPct={cliffPct} lambda={draw === "curve" ? lambda : null} agent={agent} />
          ) : null}
        </section>

        <section className="lt-register lt-register--mortal" aria-label="loaded context — the mortal half">
          <h4 className="lt-register__head">
            <span className="lt-register__word">loaded context</span>
            <span className="lt-register__reads">
              the mortal half — what was dialed as concept, living inside one conversation
            </span>
          </h4>
          {concepts ? (
            <Band
              band={concepts}
              ruler={shown}
              now={now}
              paths={paths}
              openKey={openKey}
              onToggle={toggle}
              cliffPct={cliffPct}
              lambda={draw === "curve" ? lambda : null}
              agent={agent}
              extra={
                counts.alsoHeld ? (
                  <span className="lt-band__note">
                    {counts.alsoHeld} row{counts.alsoHeld === 1 ? "" : "s"} the relevant concepts absorbed
                  </span>
                ) : null
              }
            />
          ) : null}
        </section>
      </div>

      {/* THE LEGEND AND THE BOUND. The legend is here because the geometry carries an argument and
          an argument nobody can read is decoration. The bound is here because the absence of a score
          is a DECISION he made, and a decision that leaves no trace on the surface it shaped gets
          re-litigated by the next person who thinks a traffic light would be nice. */}
      <div className="lt-foot">
        {/* HIDDEN AT REST, EXPANDABLE — his directive, 2026-12-26: "make the text under the legend
            expandable and hidden." The explanation is one press away instead of a standing wall. */}
        <details className="lt-foot__fold">
          <summary className="lt-foot__press">legend</summary>
          {/* THE LEGEND FOLLOWS THE MODE — his catch: it described the curve's lines whichever
              state was drawing. Each list says what is actually on screen, nothing else. */}
          {draw === "delta" ? (
            <ul className="lt-legend">
              <li>
                <span className="lt-key lt-key--held" /> the <b>T is the base</b> — the bar&apos;s foot, planted where the
                record entered the window (a re-dial or a boundary re-delivery <b>replants</b> it). The tip points at the
                cliff.
              </li>
              <li>
                a bar grows <b>only when the window grows</b> — <code>weight × gain</code>: weight 2 grows 2% per real 1%,
                under 1 grows slower. <b>No clock moves anything.</b> Without weight the heads align with <b>now</b>; a
                weighted bar runs ahead of it and <b>wears its own tint</b> — the bar is rot-distance, not position, and a
                head sitting ON its finish line is fully rotted whatever its weight. A <b>closed</b> run froze at its
                close: no growth, like a lost row.
              </li>
              <li>
                <span className="lt-key lt-key--cliff-dotted" /> the <b>dotted line</b> is the agent&apos;s own
                auto-compaction line, off its config — a bar can pass it. The quiet red line is the <b>hard valve</b>.
              </li>
              <li>
                <span className="lt-key lt-key--limit" /> every row&apos;s <b>finish line</b> sits {BASE_DELTA_PCT}{" "}
                window-points from its foot — the same distance for all; a weighted bar just arrives sooner
                ({BASE_DELTA_PCT} ÷ weight real points).
              </li>
              <li>
                a <b>lost</b> row froze at the cliff: a point at its foot, no growth, no finish line. A row whose record
                carries <b>no position</b> plants at the origin and says so — it is the one stand-in on this chart.
              </li>
            </ul>
          ) : (
            <ul className="lt-legend">
          <li>
            <span className="lt-key lt-key--held" /> a <b>held</b> span runs from the moment it entered to the{" "}
            <b>now edge</b> — it is still in the loop.
          </li>
          <li>
            <span className="lt-key lt-key--skill-open" /> an <b>open</b> skill run reaches the edge too: a procedure
            still being walked.
          </li>
          <li>
            <span className="lt-key lt-key--skill" /> a <b>closed</b> run stops at its last write, because that is where
            it stopped.
          </li>
          <li>
            <span className="lt-key lt-key--concept" /> a <b>dialed</b> concept is one instant, with a hairline back to
            its first touch where a re-dial refreshed it. It never reaches the edge — nothing is keeping it there.
          </li>
          <li>
            <span className="lt-key lt-key--cliff" /> the <b>cliff</b> is the last compaction, drawn at its own age.
            Mortal rows left of it are greyed: the record of them survives, the conversation that held them does not. A
            standing row crosses it and never greys.
          </li>
          <li>
            <span className="lt-key lt-key--curve" /> each row draws its <b>own cost curve</b> — <code>c(p) = e^(λp)</code>{" "}
            rising from the cliff rule to the now edge, corner to corner of the window; where the row&apos;s bar meets it is
            that row&apos;s injection. A record carrying a <b>weight</b> steepens its own reading — <code>min(1, w·S)</code> —
            and the one <b>λ</b> dial shapes every curve at once. No band draws a generic one.
          </li>
        </ul>
          )}
        </details>
        <details className="lt-foot__fold">
          <summary className="lt-foot__press">the bound</summary>
          <p className="lt-bound">
          No row carries a derived score. Position is the timestamp rendered and nothing on this surface takes colour from
          age — tone says which record a row came from, whether its run is open, and whether the door marked it{" "}
          <code>lost</code>, all three of which are facts the door shipped. The cliff is the one derived mark on any row,
          and it is derived in the door against the call ledger rather than here against a clock. The one curve drawn here
          is the window&apos;s own cost density — <code>c(p) = e^(λp)</code>, the equation the planning room landed — and
          it is a property of the axis, not a value any row wears. The door still returns <code>score: null</code>. Read
          at <b>{clockOf(now)}</b>, re-read every {REREAD_MS / 1000}s.
        </p>
        </details>
      </div>
    </div>
  );
}
