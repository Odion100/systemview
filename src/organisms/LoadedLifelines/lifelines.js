// THE LIFELINES — the pure half of RFC-097 slice 2's loaded rows (variation L).
//
// Everything in this file is arithmetic over what `Agent.loadedRows` already shipped. It derives
// POSITIONS and FORMATS DURATIONS and does nothing else: there is no judgment anywhere in here, by
// construction, because `d1`/`c-no-score-before-data` forbids one and a judgment hidden in a scale
// function is the hardest kind to find later.
//
// THE ONE THING WORTH ARGUING ABOUT IS THE SCALE. A loaded row's only honest age is a duration, and
// the live durations span four orders of magnitude at once — an arc-planning run opened twenty days
// ago sits beside a dial from ninety seconds ago. On a linear axis the twenty-day bar is the axis
// and everything else is a pixel at the right edge, so the surface would be true and unreadable.
// So the default axis is LOGARITHMIC WITH LABELLED TICKS, and `linear` is a toggle, not a secret:
// the ticks carry their own durations, so the reader is never asked to trust a shape. A length here
// is the same kind of statement as "4m ago" — it formats a fact. It never says the fact is bad.

export const FLOOR_MS = 1000;

const SEC = 1000;
const MIN = 60 * SEC;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

// The ticks a duration axis can carry. Only the ones inside the data's own range are drawn, plus
// the one just past it, so the axis never claims a range the rows do not reach.
const TICK_TABLE = [
  { age: SEC, label: "1s" },
  { age: 10 * SEC, label: "10s" },
  { age: MIN, label: "1m" },
  { age: 5 * MIN, label: "5m" },
  { age: 15 * MIN, label: "15m" },
  { age: HOUR, label: "1h" },
  { age: 6 * HOUR, label: "6h" },
  { age: DAY, label: "1d" },
  { age: 3 * DAY, label: "3d" },
  { age: 7 * DAY, label: "1w" },
  { age: 30 * DAY, label: "30d" },
  { age: 90 * DAY, label: "90d" },
  { age: 365 * DAY, label: "1y" },
];

// A DURATION, PRINTED AS ITSELF. Two units at most — "20d 4h", "4m 12s" — because the third unit is
// never the thing anybody reads and it pushes the row's other facts off the line.
export function dur(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(Number(ms))) return "—";
  const total = Math.max(0, Math.floor(Number(ms)));
  const s = Math.floor(total / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rs = s % 60;
  if (m < 60) return rs ? `${m}m ${rs}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  if (h < 24) return rm ? `${h}h ${rm}m` : `${h}h`;
  const d = Math.floor(h / 24);
  const rh = h % 24;
  if (d < 365) return rh ? `${d}d ${rh}h` : `${d}d`;
  const y = Math.floor(d / 365);
  const rd = d % 365;
  return rd ? `${y}y ${rd}d` : `${y}y`;
}

// The wall clock, for the expansion and for every title attribute. The epoch travels too — a
// reader comparing this surface against the record on disk needs the number that is IN the record,
// not a locale rendering of it.
export function clock(ms) {
  const t = Number(ms);
  if (!t || Number.isNaN(t)) return "—";
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

// ── the axis ───────────────────────────────────────────────────────────────────────────────────
// `pos(age)` returns 0..1 along the lane, where 1 is NOW (the right edge) and 0 is the oldest tick.
export function buildScale(ages, { mode = "log", floor = FLOOR_MS } = {}) {
  const real = (ages || []).map((a) => Number(a)).filter((a) => Number.isFinite(a) && a >= 0);
  const peak = real.length ? Math.max(...real) : 0;
  // The span is stretched to the next tick past the oldest row, so the oldest bar never starts
  // exactly on the frame's edge and the tick that bounds it is actually drawn.
  const past = TICK_TABLE.find((t) => t.age > peak);
  const span = Math.max(floor * 10, past ? past.age : peak || floor * 10);

  const logSpan = Math.log10(span / floor);
  const pos = (age) => {
    const a = Number(age);
    if (!Number.isFinite(a)) return 1;
    const clamped = Math.min(span, Math.max(0, a));
    if (mode === "linear") return 1 - clamped / span;
    if (clamped <= floor) return 1;
    return 1 - Math.log10(clamped / floor) / logSpan;
  };

  const ticks = TICK_TABLE.filter((t) => t.age <= span).map((t) => ({ ...t, at: pos(t.age) }));
  return { mode, span, floor, peak, pos, ticks };
}

// ── the rows ───────────────────────────────────────────────────────────────────────────────────
// One normalized shape for three record shapes, so the lane renderer has no idea which record a row
// came from and cannot accidentally treat one better than another.
//
//   enteredAt  — when it joined this context (heldAt / firstAt / openedAt)
//   markAt     — the latest write the record carries (the latest dial, the run's updatedAt)
//   endsAt     — where the lifeline stops: `now` for anything still live, the last write for a run
//                that has closed, because a closed run is not still being walked
//   openEnded  — whether the lifeline continues past the frame
//
// A row whose record carries NO timestamp is still a row. It is marked `undated` and rendered off
// the axis rather than dropped or parked at zero: inventing a position for a missing fact is the
// same lie as inventing the fact.
const factRow = (label, value, title) => ({ label, value, title: title || null });

function heldLifeline(r, now) {
  const entered = Number(r.heldAt) || null;
  return {
    key: `held:${r.address || r.id}:${r.run || ""}`,
    group: "held",
    kind: "concept",
    name: r.id || "(unnamed)",
    sub: r.scope || "",
    address: r.address || "",
    enteredAt: entered,
    markAt: null,
    endsAt: now,
    openEnded: true,
    undated: !entered,
    ageMs: entered ? Math.max(0, now - entered) : null,
    // `heldForMs` is the door's own arithmetic. It is printed as the door gave it rather than
    // recomputed here, so the surface can never disagree with its own data.
    facts: [
      factRow("entered", clock(entered), entered ? `heldAt = ${entered}` : "the record carries no heldAt"),
      factRow("held for", dur(r.heldForMs), "heldForMs, as the door computed it"),
      factRow("run", r.run || "—", "the run this hold rides — a hold is present while its run is open"),
    ],
    raw: r,
  };
}

function touchedConceptLifeline(r, now) {
  const first = Number(r.firstAt) || null;
  const last = Number(r.at) || null;
  return {
    key: `touched:${r.address || r.id}`,
    group: "touched",
    kind: "concept",
    name: r.id || "(unnamed)",
    sub: r.scope || "",
    address: r.address || "",
    enteredAt: first,
    // THE REFRESH, DRAWN. `firstAt` is the first touch and `at` is the latest, so when a re-dial
    // refreshed the row the two differ and the lifeline has a visible joint at the latest dial.
    // That joint IS `refreshed` — the fact the decision names, rendered rather than asserted.
    markAt: last && first && last !== first ? last : null,
    endsAt: now,
    openEnded: false,
    undated: !first && !last,
    ageMs: Number.isFinite(Number(r.ageMs)) ? Number(r.ageMs) : last ? Math.max(0, now - last) : null,
    how: Array.isArray(r.how) ? r.how : [],
    dials: Number(r.dials) || 0,
    refreshed: !!r.refreshed,
    facts: [
      factRow("first touch", clock(first), first ? `firstAt = ${first}` : "the record carries no firstAt"),
      factRow("latest", clock(last), last ? `at = ${last}` : null),
      factRow("since latest", dur(r.ageMs), "ageMs, measured from the latest dial"),
      factRow("dials", String(r.dials ?? "—"), "a re-dial refreshes this row rather than adding one"),
      factRow("refreshed", r.refreshed ? "yes" : "no", null),
      factRow("how", (Array.isArray(r.how) ? r.how : []).join(", ") || "—", "every way it was reached, not just the last"),
    ],
    raw: r,
  };
}

function skillLifeline(r, now) {
  const opened = Number(r.openedAt) || null;
  const updated = Number(r.updatedAt) || null;
  const open = !!r.open;
  return {
    key: `skill:${r.run || r.name}`,
    group: "touched",
    kind: "skill",
    name: r.name || "(unnamed)",
    sub: r.source || "",
    address: r.run ? `run ${r.run}` : "",
    enteredAt: opened,
    markAt: open && updated && opened && updated !== opened ? updated : null,
    // A CLOSED RUN IS NOT STILL BEING WALKED, so its lifeline stops at its last write instead of
    // running to the right edge. `open` is a fact the door ships; the lane shows it as reach.
    endsAt: open ? now : updated || opened || now,
    openEnded: open,
    undated: !opened && !updated,
    ageMs: Number.isFinite(Number(r.ageMs)) ? Number(r.ageMs) : opened ? Math.max(0, now - opened) : null,
    open,
    done: Number(r.done) || 0,
    total: Number(r.total) || 0,
    facts: [
      factRow("opened", clock(opened), opened ? `openedAt = ${opened}` : "the run id carried no mintable time"),
      factRow("last written", clock(updated), updated ? `updatedAt = ${updated}` : null),
      factRow("open for", dur(r.ageMs), "ageMs, measured from when the run opened"),
      factRow("steps", r.total ? `${r.done} of ${r.total} done` : "—", null),
      factRow("run", r.open ? "still being walked" : "closed", "a skill whose run is open is a procedure still being followed"),
      factRow("session", r.session || "—", null),
    ],
    raw: r,
  };
}

// `by` on a skill comes off the session field and on a concept off the dial — both travel, and both
// are printed, because the surface is read across agents as often as within one.
const withBy = (row, r) => (r.by ? { ...row, facts: [...row.facts, factRow("by", r.by, null)] } : row);

export function buildLifelines(payload, { sort = "entered", kinds = null } = {}) {
  const p = payload || {};
  const now = Number(p.now) || Date.now();
  const held = (p.held || []).map((r) => withBy(heldLifeline(r, now), r));
  const concepts = (p.touched || []).map((r) => withBy(touchedConceptLifeline(r, now), r));
  const skills = (p.skills || []).map((r) => withBy(skillLifeline(r, now), r));

  // CLAIM 3 IS WHY THESE ARE ONE LIST. "A touched row for that skill stands BESIDE its concepts
  // with the same raw-fact age" — so the skill rows are not a third band off to the side; they are
  // in the mortal band with the concepts, on the same axis, distinguished by a kind marker. Which
  // is also the honest answer to the live data being lopsided: the band that has twelve skill runs
  // and one dialed concept reads as one populated band, not as two lies about each other.
  let touched = [...concepts, ...skills];
  if (kinds && kinds.size) touched = touched.filter((r) => kinds.has(r.kind));

  const key = sort === "latest" ? (r) => r.markAt || r.endsAt || r.enteredAt || 0 : (r) => r.enteredAt || r.markAt || 0;
  const order = (a, b) => (b.undated ? -1 : 0) - (a.undated ? -1 : 0) || key(b) - key(a);
  touched.sort(order);
  const heldSorted = [...held].sort(order);

  // THE AGES TRAVEL, THE SCALE IS BUILT FROM THEM. Both bands share one ruler — a hold and a skill
  // run are only comparable if they are measured against the same thing — and the ages are handed
  // out separately so the axis mode can change without re-walking a single row.
  const ages = [...heldSorted, ...touched].map((r) => (r.enteredAt ? now - r.enteredAt : null)).filter((a) => a !== null);

  return { now, held: heldSorted, touched, ages, scale: buildScale(ages), counts: p.counts || {}, sources: p.sources || {} };
}

// ── what a record has to say for itself ────────────────────────────────────────────────────────
// THREE RECORDS, THREE INDEPENDENT ANSWERS, and the whole reason this function exists is that two
// of them must never render as each other. `reachable:false` is "I could not read it"; `absent:true`
// with `reachable:true` is "I read it and it is empty". A band that shows a spinner-shaped nothing
// for both is lying about one of them, and for the holds file it is lying about the common case —
// a hold rides a worklist, so a machine with no sourced run open never wrote the file at all.
export function sourceState(src) {
  if (!src) return { state: "unknown", word: "not reported", note: "the door did not report on this record." };
  if (src.reachable === false)
    return {
      state: "unreadable",
      word: "unreadable",
      note: "the record exists and could not be parsed. Nothing below it has been counted, so nothing below it should be believed.",
    };
  if (src.absent)
    return {
      state: "empty",
      word: "readable, empty",
      note: "the record is not there to read, which here means genuinely nothing — not a failure.",
    };
  return { state: "ok", word: "read", note: "" };
}

export const sourcePath = (src) => (src && (src.file || src.dir)) || "";
