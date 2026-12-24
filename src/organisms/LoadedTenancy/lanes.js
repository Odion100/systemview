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

import { humanAge } from "./ruler";

const clamp0 = (n) => (Number.isFinite(n) ? Math.max(0, n) : null);

function heldLane(r, now) {
  const start = Number.isFinite(r.heldForMs) && r.heldForMs !== null
    ? clamp0(r.heldForMs)
    : Number.isFinite(r.heldAt) && r.heldAt
      ? clamp0(now - r.heldAt)
      : null;
  return {
    key: `held/${r.scope}/${r.id}`,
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
      r.run ? `run ${r.run}` : "no run on the hold",
    ],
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
    key: `skill/${r.run}`,
    group: "skill",
    name: r.name || "(unnamed skill)",
    sub: r.run ? `run ${r.run}` : "(no run id)",
    startAge: opened,
    endAge: end,
    reachesNow: !!r.open,
    hasSpan: opened !== null && end !== null && opened > end,
    undated: opened === null,
    open: !!r.open,
    facts: [
      r.open ? "open — still being walked" : "closed",
      r.total ? `${r.done}/${r.total} steps` : "no steps",
      opened === null ? "run id carries no open moment" : `opened ${humanAge(opened)} ago`,
      written === null ? null : `last written ${humanAge(written)} ago`,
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
      lanes: (res.held || []).map((r) => heldLane(r, now)),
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
