// WHAT A LANE IS — one row of the ledger, and the one place the door's three row shapes are made
// comparable without any of them being flattened.
//
// THE GEOMETRY IS THE ARGUMENT. The brief's whole point is that held and touched are the same
// context with OPPOSITE failure modes: one costs attention and survives, the other is cheap and
// dies. So the thing the eye reads first is not a colour and not a number — it is whether a row's
// span REACHES THE NOW EDGE:
//
//   held          enters at `heldAt`, runs to now, flush to the edge. Still present. Survives.
//   skill, open   opened at `openedAt`, still being walked, flush to the edge. A procedure in hand.
//   skill, closed opened at `openedAt`, stops dead at `updatedAt`. It ended where it stops.
//   touched       one instant at `at`, with a hairline back to `firstAt` if a re-dial refreshed it.
//                 It never reaches the edge, because nothing is keeping it there.
//
// Every one of those is a raw fact the door shipped (`open`, `heldAt`, `updatedAt`, `refreshed`).
// None of them is an age threshold. A twenty-day-old held row is flush to the edge and a four-minute
// touched row is not, because that is what the records say — which is exactly the comparison the
// surface exists to make, and exactly the comparison a staleness score would destroy.
//
// AND THE FOURTH FACT, SLICE 3's: `lost`. A touched row the door marked `lost` is one that entered
// before this agent's last compaction — the conversation that held it was replaced by a summary of
// itself. It is a boolean the DOOR ships, computed against the compaction ledger, and this module
// copies it onto the lane and computes nothing: the moment this file compared an age to the cliff
// itself, tone would be varying with age again by the back door. A held row has no `lost` field to
// copy, which is the asymmetry and not an omission.

import { humanAge } from "./ruler";

const clamp0 = (n) => (Number.isFinite(n) ? Math.max(0, n) : null);

// ONE CONCEPT, ONE LANE — merging what an older door shipped per run. The merge rules mirror the
// door's exactly (earliest acquaintance, newest position, summed deliveries, heaviest weight,
// every route) so the two paths cannot disagree about one row; keeping them in step is the price
// of having the rule in two places, and the alternative is a surface that draws a collision.
const foldHolds = (rows) => {
  const by = new Map();
  for (const r of rows || []) {
    if (!r || typeof r !== "object") continue;
    const key = r.address || `${r.scope}/${r.id}`;
    const seen = by.get(key);
    const runs = Array.isArray(r.runs) && r.runs.length ? r.runs : r.run ? [r.run] : [];
    if (!seen) {
      // THE DOOR'S OWN RECORD, UNTOUCHED, when there is nothing to merge — which is the ordinary
      // case, since the door folds already. Two guards in this folder exist to catch a surface
      // quietly reshaping the record it was handed ("the detail prints the row object's own keys"),
      // and they caught this fold adding `runs` and `as` to rows that needed neither. A merge
      // genuinely has to produce a new shape; a singleton does not, so it is passed through.
      by.set(key, r);
      continue;
    }
    // From here a merge is really happening, so the row becomes a new object rather than mutating
    // the door's — the caller's array is not ours to write into.
    if (!Object.prototype.hasOwnProperty.call(seen, "__merged")) {
      const base = { ...seen, runs: Array.isArray(seen.runs) && seen.runs.length ? [...seen.runs] : seen.run ? [seen.run] : [], as: [...(seen.as || [])], __merged: true };
      by.set(key, base);
    }
    const merged = by.get(key);
    for (const x of runs) if (!merged.runs.includes(x)) merged.runs.push(x);
    for (const a of r.as || []) if (!merged.as.some((y) => y.via === a.via && y.relationship === a.relationship)) merged.as.push(a);
    if (Number.isFinite(r.heldAt) && r.heldAt && (!merged.heldAt || r.heldAt < merged.heldAt)) {
      merged.heldAt = r.heldAt;
      merged.heldForMs = r.heldForMs;
    }
    if (r.pos && (!merged.pos || (r.pos.at || 0) > (merged.pos.at || 0))) merged.pos = r.pos;
    merged.deliveries = (Number(merged.deliveries) || 0) + (Number(r.deliveries) || 0);
    if (Number.isFinite(r.weight) && r.weight > 0 && !(Number(merged.weight) >= r.weight)) merged.weight = r.weight;
  }
  // `__merged` is bookkeeping for this function and never leaves it — a flag in the record would be
  // exactly the quiet reshaping the guards above are about.
  return [...by.values()].map((r) => {
    if (!r.__merged) return r;
    const { __merged, ...rest } = r;
    return rest;
  });
};

// ── WHAT A HELD ROW SAYS BESIDE ITS AGE — RFC-102 §F ─────────────────────────────────────────────
//
// WEIGHT, AND "NOBODY WEIGHTED THIS" AS A DIFFERENT ANSWER FROM 1. Weight is the one number that
// explains why two rows of the same age drift at different rates, so without it on the row the
// drift is unreadable from the surface built to show it. The door ships `null` when no author wrote
// one — distinct from a weight of 1 on purpose — and a row must not draw a figure nobody authored.
const weightFact = (r) => {
  const w = Number(r.weight);
  if (!Number.isFinite(w) || w <= 0) return "no weight authored";
  return w === 1 ? "weight 1" : `weight ${w}`;
};

// WHERE IT CAME FROM, WHICH IS NOT WHICH RUN. Every row on one run reads the same `run` string —
// nine rows, nine `skill:rfc-execution` — so that column answers nothing. The VIA is what differs:
// a concept arrives from the procedure's own foot or from the document the run attached, and both
// have been stored on the hold since G-139 with nothing reading them.
//
// A ROW REACHED BY TWO VIAS NAMES BOTH. That plural is what makes §D's fold safe: one concept
// collected by two routes folds to one row and still answers where it came from, so the fold stops
// the double delivery without losing anything.
const originFact = (r) => {
  const vias = (Array.isArray(r.as) ? r.as : []).map((x) => x && x.via).filter(Boolean);
  if (!vias.length) return null;
  const seen = [...new Set(vias)];
  // The run's own procedure is named as that rather than echoed as a string the row already carries.
  const named = seen.map((v) => (v === r.run ? "this run's own procedure" : v));
  return `from ${named.join(" and ")}`;
};

// EVERY RUN HOLDING IT, because the row is now one per concept and the owners are plural (RFC-102
// §D: ownership stays plural, the row goes singular). Saying "run X" on a row two runs own would
// name one owner and hide the other — and the plural is also what makes "released when the LAST run
// closes" readable from the row, since a closing run drops off the list and the row stands until
// the list is empty.
const runsFact = (r) => {
  const runs = Array.isArray(r.runs) && r.runs.length ? r.runs : r.run ? [r.run] : [];
  if (!runs.length) return "no run on the hold";
  if (runs.length === 1) return `run ${runs[0]}`;
  return `held by ${runs.length} runs: ${runs.join(", ")}`;
};

// A MARK AT NOW IS EITHER FRESHLY HELD OR A STAND-IN, AND THE TWO READ IDENTICALLY. G-159's rule is
// right — a row with no measured position plants at now, because the alternative is lying at the
// origin — and G-161 §3 measured the consequence: the rows most likely to look freshly-held are
// exactly the ones that were never delivered at all, which is the inverse of the truth. The chain
// is budget overflow → delivered by ADDRESS, not by body → nothing measures a position → draws at
// now. So the row discloses which of the two it is instead of leaving it to be inferred from its
// neighbours.
const standingInFact = (r) => {
  if (r.pos) return null;
  const n = Number(r.deliveries) || 0;
  if (!n) return "never delivered — shown by address only, so nothing has measured it";
  return `delivered ${n}×, never at a measured moment — this mark stands in`;
};

function heldLane(r, now) {
  const start = Number.isFinite(r.heldForMs) && r.heldForMs !== null
    ? clamp0(r.heldForMs)
    : Number.isFinite(r.heldAt) && r.heldAt
      ? clamp0(now - r.heldAt)
      : null;
  return {
    // THE CONCEPT IS THE IDENTITY, because the door folds per-run store rows into one row per
    // concept now (RFC-102 §D). The run used to be part of the key for a real reason — a per-run
    // set collides on scope+id the moment two runs hold one concept, and duplicate React keys are
    // not cosmetic: measured in his window 2026-12-26, the standing band carried 53 lanes for 25
    // holds, the leftovers frozen at whatever λ the dial held when their duplicate appeared ("why
    // aren't all the curves being affected by the top bar?" — that). The fold removes the collision
    // at its source, so the address is the key and a concept can no longer appear twice.
    key: `held/${r.address || `${r.scope}/${r.id}`}`,
    group: "held",
    name: r.id || "(no id)",
    sub: r.scope || "(no scope)",
    startAge: start,
    endAge: 0,
    reachesNow: true,
    hasSpan: start !== null && start > 0,
    // THE ENTRY MOMENT CAN BE MISSING and that is a fact, not a zero. A hold written without
    // `heldAt` has no age, and rendering it as "0s" would invent the most alarming possible value.
    undated: start === null,
    facts: [
      start === null ? "no entry moment recorded" : `held ${humanAge(start)}`,
      weightFact(r),
      originFact(r),
      runsFact(r),
      standingInFact(r),
    ].filter(Boolean),
    row: r,
  };
}

function conceptLane(r, now) {
  const last = Number.isFinite(r.ageMs) && r.ageMs !== null ? clamp0(r.ageMs) : clamp0(now - r.at);
  const first = Number.isFinite(r.firstAt) && r.firstAt ? clamp0(now - r.firstAt) : last;
  return {
    key: `touched/${r.scope}/${r.id}`,
    group: "concept",
    name: r.id || "(no id)",
    sub: r.scope || "(no scope)",
    startAge: first === null ? last : Math.max(first, last || 0),
    endAge: last,
    reachesNow: false,
    // A span only where a re-dial actually made one. A single dial is a POINT, and drawing it as a
    // bar of arbitrary width would be the surface inventing duration the record does not have.
    hasSpan: !!r.refreshed && first !== null && last !== null && first > last,
    undated: last === null,
    lost: !!r.lost,
    facts: [
      last === null ? "no moment recorded" : `${humanAge(last)} ago`,
      `${r.dials} dial${r.dials === 1 ? "" : "s"}`,
      r.refreshed ? `re-dialed · first ${humanAge(first)} ago` : null,
      (r.how || []).filter(Boolean).join(" + ") || null,
    ].filter(Boolean),
    row: r,
  };
}

function skillLane(r, now) {
  const opened = Number.isFinite(r.ageMs) && r.ageMs !== null ? clamp0(r.ageMs) : null;
  const written = Number.isFinite(r.updatedAt) && r.updatedAt ? clamp0(now - r.updatedAt) : null;
  // An open run's right end IS now; a closed one's is its last write, never past its own opening.
  const end = r.open ? 0 : written === null ? opened : Math.min(written, opened === null ? written : opened);
  return {
    // A PRUNED ROW HAS NO RUN ID — keying it `skill/null` would collide every pruned row into one
    // React identity (the frozen-row trap, note 55h0); the close moment is the identity that survives.
    key: `skill/${r.run || `${r.source}@${r.closedAt || "?"}`}`,
    group: "skill",
    name: r.name || "(unnamed skill)",
    sub: r.run ? `run ${r.run}` : "(no run id)",
    startAge: opened,
    endAge: end,
    reachesNow: !!r.open,
    hasSpan: opened !== null && end !== null && opened > end,
    undated: opened === null,
    open: !!r.open,
    // A RUN CAN BE OPEN AND LOST AT ONCE, and the lane says both without resolving them into one
    // word: `reachesNow` stays true because the run record is still being walked, and `lost` is
    // true because the skill's prose was in the conversation the summary replaced. The grey span
    // flush to the now edge IS that sentence.
    lost: !!r.lost,
    // RFC-102 §E — THE LIVE ROW AND THE GREYED TAIL BEHIND IT. The panel answers what is loaded,
    // which is a question about the present: one live row per skill, a couple of greyed ones behind
    // it reading as "this procedure has been here before", and the rest off the page. `behind` is
    // the distance from the live row, so 0 IS live and the surface needs no second flag to test.
    behind: Number(r.behind) || 0,
    faded: Number(r.behind) > 0,
    facts: [
      // WHAT FELL OFF, SAID WHERE HE IS LOOKING. The fold is a truncation, and a truncation nobody
      // declares reads as "this is all of them" — so the live row carries its own skill's count
      // rather than leaving it to a footer about the panel as a whole.
      Number(r.dropped) > 0 ? `${r.dropped} older ${r.dropped === 1 ? "run" : "runs"} not shown` : null,
      // ABANDONED BEFORE OPEN — a declared-abandoned run is "not all done" forever, and calling
      // it "still being walked" is the lie the owner caught on his own band (a 22-day-old
      // abandoned run wearing the open label). The honest word first; open only when nothing
      // was declared.
      r.abandoned ? "abandoned — left where it stopped" : r.open ? "open — still being walked" : "closed",
      // A PRUNED RUN'S ROW IS THIN AND SAYS WHY — retention retired the record and the closes
      // sidecar kept the moment; inventing "0/0 steps" for it would read as an empty procedure.
      r.pruned ? "the record was retired — only the close survives" : r.total ? `${r.done}/${r.total} steps` : "no steps",
      opened === null ? (r.pruned ? null : "run id carries no open moment") : `opened ${humanAge(opened)} ago`,
      written === null ? null : `last written ${humanAge(written)} ago`,
      // ── RFC-102 §8 · LOADED, OR ONLY CLAIMED ──
      //
      // EVERY FACT ABOVE THIS LINE COMES OFF THE RUN, which is the agent's own typed string — so the
      // whole row was testimony that a procedure had been taken up. These two come off the LEDGER,
      // which records the `Skill` tool call by name. Two facts, drawn separately, because conflated
      // the weaker one is invisible: an agent that writes `source: "skill:x"` without ever invoking
      // x used to draw a row here saying it loaded one.
      //
      // THE SHARP CASE FIRST. "behind the file" means the skill's FILE was written AFTER the copy
      // was loaded — the procedure moved under the agent, which is the case that costs a wrong
      // instruction rather than a vague one. It leads because it is the one worth acting on.
      // THE WINDOW DERIVES THIS, because the DOOR must not (`d1` / c-no-score-before-data: surfaces read
      // state, they never testify, and the door's own test rejects a field named `stale`). Both
      // moments ride the row — when the copy was loaded, when the file was last written — and the
      // comparison happens here, where saying what you see is the job.
      Number(r.fileWrittenAt) > 0 && Number(r.loadedAt) > 0 && Number(r.fileWrittenAt) > Number(r.loadedAt)
        ? `the file moved ${humanAge(Number(r.fileWrittenAt) - Number(r.loadedAt))} after this copy loaded — reload it`
        : null,
      // THEN WHETHER IT WAS LOADED AT ALL. `claimedOnly` is deliberately NOT an accusation: the
      // ledger retains 14 days, so a procedure loaded three weeks ago reads identically to one never
      // loaded, and §8 is explicit that absence is not a trigger. The row says what the records can
      // support and no more.
      r.claimedOnly === true ? "claimed by a run; no load in the ledger's window" : null,
      r.claimedOnly === false && Number(r.loadAgeMs) >= 0 ? `skill loaded ${humanAge(r.loadAgeMs)} ago${Number(r.loadCalls) > 1 ? ` · ${r.loadCalls} loads` : ""}` : null,
      // AND WHEN THE LEDGER ITSELF COULD NOT BE READ, said rather than left blank — a missing fact
      // and an unreadable instrument look the same on a row, and only one of them is about the agent.
      r.claimedOnly === null ? "the call ledger could not be read — loaded-or-claimed is unknown" : null,
    ].filter(Boolean),
    row: r,
  };
}

/**
 * The three bands, each with its lanes and the record it was read from — and the largest age across
 * all of them, which is the only thing the ruler needs to know.
 */
export function buildBands(res) {
  if (!res) return { bands: [], maxAge: 0 };
  const now = Number(res.now) || Date.now();
  const bands = [
    {
      id: "held",
      // FOLDED HERE TOO, AND NOT ONLY AT THE DOOR (RFC-102 §D). The door returns one row per
      // concept with `runs` plural — but a window is served by whatever hub is running, and this
      // repo's hub is a plain node process with no reloader, so a bundle can legitimately meet an
      // api/ half it predates. Unfolded rows share an address, the address is the React key, and
      // duplicate keys are not cosmetic: measured in his window 2026-12-26, the standing band drew
      // 53 lanes for 25 holds with the leftovers frozen at an earlier λ. Folding at the surface
      // makes that impossible whatever answers the door.
      lanes: foldHolds(res.held || []).map((r) => heldLane(r, now)),
      source: (res.sources && res.sources.holds) || null,
      count: res.counts ? res.counts.held : (res.held || []).length,
    },
    {
      id: "concepts",
      lanes: (res.touched || []).map((r) => conceptLane(r, now)),
      source: (res.sources && res.sources.dials) || null,
      count: res.counts ? res.counts.touched : (res.touched || []).length,
    },
    {
      id: "skills",
      lanes: (res.skills || []).map((r) => skillLane(r, now)),
      source: (res.sources && res.sources.runs) || null,
      count: res.counts ? res.counts.skills : (res.skills || []).length,
    },
  ];
  let maxAge = 0;
  for (const b of bands) for (const l of b.lanes) if (Number.isFinite(l.startAge)) maxAge = Math.max(maxAge, l.startAge);
  return { bands, maxAge };
}

/**
 * WHICH OF THE FOUR THINGS A RECORD IS SAYING. They are not interchangeable and the brief is blunt
 * about it: `reachable:false` means the file could not be read and nothing below it should be
 * believed; `absent:true` with `reachable:true` means readable-and-empty, which for the holds file
 * is the COMMON case and genuinely means nothing is held. "Present but holding nothing for this
 * agent" is a fourth, and it is the one that looks like the others and is not.
 */
export function recordState(source, laneCount) {
  if (!source) return "unknown";
  // UNREADABLE WINS OVER EVERYTHING, rows or no rows: it is a statement about whether anything here
  // can be trusted, and a partial read is not a better answer than none.
  if (source.reachable === false) return "unreadable";
  // A record that produced rows is speaking, whatever its flags say. `absent` arriving beside rows
  // is self-contradictory data, and the rows are the half that is checkable.
  if (laneCount) return "ok";
  if (source.absent) return "absent";
  return "empty";
}

/**
 * THE CLIFF, NORMALISED FOR THE LEDGER — the door's `cliff` object plus the one thing the ledger
 * needs that it does not ship: which of the four things the COMPACTION RECORD is saying. The call
 * ledger is a fourth record and it fails independently of the three the bands read, so it gets the
 * same treatment they do rather than being assumed readable.
 *
 * THE TWO ABSENCES THIS KEEPS APART, and they are the reason this function exists at all:
 *
 *   `at: null` WITH a `trackedSince`  — no mark in the RETAINED WINDOW. The ledger drops a swept
 *                                       day whole, so a compaction older than `trackedSince` reads
 *                                       exactly like one that never happened. "None since that
 *                                       date" is the whole of what can be said.
 *   `at: null` WITH no `trackedSince` — no ledger day on disk at all. Nothing can be said either
 *                                       way, which is a different sentence and must read as one.
 *
 * `told: false` is a third thing again: the ANSWER carried no cliff. An older hub, or a door that
 * does not do this — and a surface that renders that as "no compaction" is testifying.
 */
export function cliffMark(res) {
  const c = (res && res.cliff) || null;
  const source = (res && res.sources && res.sources.compactions) || null;
  const now = (res && Number(res.now)) || Date.now();
  const at = c && Number.isFinite(Number(c.at)) && Number(c.at) > 0 ? Number(c.at) : null;
  // `Number(null)` IS ZERO AND ZERO IS A REAL ELAPSED TIME, so null has to be excluded by name
  // before the number is taken — otherwise a door that shipped no elapsed time reads as "just now",
  // which is the single most wrong answer available about a compaction.
  const agoTold = c && c.agoMs !== null && c.agoMs !== undefined;
  const ago = agoTold && Number.isFinite(Number(c.agoMs)) ? clamp0(Number(c.agoMs)) : null;
  return {
    told: !!c,
    at,
    // The door ships the elapsed time; `now - at` is the fallback and not the source, because the
    // two can only disagree if the answer is old, and then the door's number is the truer one.
    agoMs: at === null ? null : ago === null ? clamp0(now - at) : ago,
    session: (c && c.session) || null,
    by: (c && c.agent) || null,
    count: c && Number.isFinite(Number(c.count)) ? Number(c.count) : 0,
    trackedSince: (c && c.trackedSince) || null,
    // THE TOKEN COST, NORMALISED THE SAME WAY ITS ABSENCE ALREADY WAS. Since autobot G-119 the
    // durable compaction row keeps the counts the event declared, so `cost` is an OBJECT — three
    // token figures and a trigger — and `costAbsent` is the door's own words for why a row that has
    // none has none. Exactly one of the two is ever set.
    cost: costOf(c),
    costAbsent: (c && c.costAbsent) || null,
    // A mark present IS the record speaking, whatever the flags say — the same precedence the three
    // bands use, for the same reason: the mark is the checkable half.
    state: recordState(source, at ? 1 : 0),
  };
}

/**
 * THE COST, COPIED AND NOT COMPUTED — the same discipline `lost` is held to in this file, for the
 * same reason. `freed` is `preTokens − postTokens` and this deliberately does NOT recompute it: the
 * door ships the number the record stands behind, and a difference recalculated here would paper
 * over a record that disagrees with itself instead of letting a reader see it.
 *
 * EVERY FIELD IS READ BY NAME AND A GENUINE ZERO SURVIVES. `{preTokens: 0, postTokens: 0, freed: 0}`
 * is a real answer — a compaction that freed nothing — so the test is "did the door say this field"
 * and never "is it truthy". A field the door did not ship comes back null, which is a different
 * thing from zero and reads as one.
 */
function costOf(c) {
  const cost = c && c.cost;
  if (!cost || typeof cost !== "object") return null;
  const num = (k) => {
    // `Number(null)` IS ZERO, so null and undefined are excluded by name before the number is
    // taken — otherwise a field the door omitted reads as a compaction that cost nothing.
    if (!(k in cost) || cost[k] === null || cost[k] === undefined) return null;
    const n = Number(cost[k]);
    return Number.isFinite(n) ? n : null;
  };
  return {
    preTokens: num("preTokens"),
    postTokens: num("postTokens"),
    freed: num("freed"),
    // "manual" and "auto" are a genuinely different fact about the same event — one he asked for,
    // one the valve forced — so an unrecognised word is dropped rather than rendered as either.
    trigger: cost.trigger === "manual" || cost.trigger === "auto" ? cost.trigger : null,
  };
}
