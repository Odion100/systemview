// THE LIFELINES — the pure half of RFC-097 slice 2's loaded rows (variation L).
//
// Everything in this file is arithmetic over what `Agent.loadedRows` already shipped. It derives
// POSITIONS and FORMATS DURATIONS and does nothing else: there is no judgment anywhere in here, by
// construction, because `d1`/`c-no-score-before-data` forbids one and a judgment hidden in a scale
// function is the hardest kind to find later.
//
// THE CUT IS THE ONE DERIVED MARK, AND IT IS NOT DERIVED HERE. `d1` permits exactly one mark beside
// the raw facts — the compaction cliff — and the hub derives it once, against the ledger, and ships
// `lost` per row. This file passes that through and places the cliff's MOMENT on the same axis as
// everything else; it never recomputes `lost` from `cliff.at`, because a second opinion on a derived
// fact is a surface that can disagree with its own door.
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

// A TOKEN COUNT, PRINTED AS ITSELF — grouped so six digits can be read at a glance, and never
// rounded to "164k", because the whole point of printing all three of them is that a reader can
// redo the subtraction and get the same answer the door did. ZERO IS A NUMBER HERE: `0` prints as
// "0" and only a genuinely missing field prints as "—", which is the same rule `Raw` follows.
export function tokens(n) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return "—";
  return String(Math.trunc(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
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

// `lost` HAS THREE VALUES HERE AND TWO AT THE DOOR. `true`/`false` are the door's own answer; `null`
// is "this payload carried no such field", which is a different fact from "not lost" and must not
// render as one — a window talking to a hub from before the cliff would otherwise state, by the
// absence of any grey, that a compaction cost nothing. Held rows never go through this: a hold is
// HOW a dial survives a compaction, so the field is absent from those rows on purpose.
const lostOf = (r) => (typeof r.lost === "boolean" ? r.lost : null);

const lostFact = (lost) =>
  factRow(
    "lost",
    lost === null ? "—" : lost ? "yes" : "no",
    lost === null
      ? "this payload carried no cliff mark for this row — unasked, not answered"
      : "whether this row's own moment falls before the agent's last compaction",
  );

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
  const lost = lostOf(r);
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
    // THE DIAL'S LATEST MOMENT IS WHAT THE CUT IS COMPARED AGAINST, and the door compared it: a row
    // re-dialed since the compaction is not lost even though its first touch predates it, which is
    // exactly why the lifeline keeps its joint and its grey independently.
    lost,
    facts: [
      factRow("first touch", clock(first), first ? `firstAt = ${first}` : "the record carries no firstAt"),
      factRow("latest", clock(last), last ? `at = ${last}` : null),
      factRow("since latest", dur(r.ageMs), "ageMs, measured from the latest dial"),
      factRow("dials", String(r.dials ?? "—"), "a re-dial refreshes this row rather than adding one"),
      factRow("refreshed", r.refreshed ? "yes" : "no", null),
      factRow("how", (Array.isArray(r.how) ? r.how : []).join(", ") || "—", "every way it was reached, not just the last"),
      lostFact(lost),
    ],
    raw: r,
  };
}

function skillLifeline(r, now) {
  const opened = Number(r.openedAt) || null;
  const updated = Number(r.updatedAt) || null;
  const open = !!r.open;
  const lost = lostOf(r);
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
    // A SKILL IS CUT ON ITS OPEN MOMENT, AND A STILL-OPEN RUN IS CUT TOO. The run RECORD is what
    // resumes — it is on disk and its steps are still there, which is why `open` and `done/total`
    // keep reading at full strength on a grey row — while the skill's PROSE was in the conversation
    // the summary replaced. The two facts are both true of the same row and neither cancels the
    // other, so the lane greys and the tags do not.
    lost,
    facts: [
      factRow("opened", clock(opened), opened ? `openedAt = ${opened}` : "the run id carried no mintable time"),
      factRow("last written", clock(updated), updated ? `updatedAt = ${updated}` : null),
      factRow("open for", dur(r.ageMs), "ageMs, measured from when the run opened"),
      factRow("steps", r.total ? `${r.done} of ${r.total} done` : "—", null),
      factRow("run", r.open ? "still being walked" : "closed", "a skill whose run is open is a procedure still being followed"),
      factRow("session", r.session || "—", null),
      lostFact(lost),
    ],
    raw: r,
  };
}

// `by` on a skill comes off the session field and on a concept off the dial — both travel, and both
// are printed, because the surface is read across agents as often as within one.
const withBy = (row, r) => (r.by ? { ...row, facts: [...row.facts, factRow("by", r.by, null)] } : row);

// THE CUT TAKES A ROW'S CLAIM TO BE STILL LIVE, AND NEVER MOVES A RECORDED WRITE.
//
// A touched row is drawn reaching to NOW because that is what "still decaying in a conversation"
// looks like — and for a row behind the cut it is no longer true: the conversation ended at the
// compaction. So a lost row's lifeline is SHORN at the cut, and the shearing is allowed to touch
// exactly one thing: an end that was `now`, which is an assumption of liveness. A closed run's last
// written moment is a FACT on disk and stays where it is, even when it lands past the cut.
//
// What the two cases then look like is also right without any further rule. A concept's span is
// rounded, so it simply ENDS at the line — its life in that conversation is over. An open run's span
// is squared off (`openEnded`), so it reads as continuing past the line — which is exactly the
// truth: the run record survives and resumes, and only the skill's prose went with the summary.
// The `enteredAt` guard is for a payload that disagrees with itself — a row marked lost against a
// cut that PREDATES its entry. Shearing that one would end the lifeline before it began and draw it
// backwards, so it keeps its reach and the grey carries the claim alone. Inconsistent data gets
// rendered as the two facts it is, never as a span pointing the wrong way.
const shearAtCut = (row, cutAt, now) =>
  row.lost === true && cutAt && cutAt < now && row.endsAt === now && cutAt > (row.enteredAt || 0)
    ? { ...row, endsAt: cutAt, shorn: true, cutAt }
    : row;

export function buildLifelines(payload, { sort = "entered", kinds = null, lostOnly = false } = {}) {
  const p = payload || {};
  const now = Number(p.now) || Date.now();
  const cliff = p.cliff || null;
  const cutAt = cliff && Number(cliff.at) ? Number(cliff.at) : null;
  const cliffAge = cutAt ? Math.max(0, Number.isFinite(Number(cliff.agoMs)) ? Number(cliff.agoMs) : now - cutAt) : null;

  const held = (p.held || []).map((r) => withBy(heldLifeline(r, now), r));
  const concepts = (p.touched || []).map((r) => shearAtCut(withBy(touchedConceptLifeline(r, now), r), cutAt, now));
  const skills = (p.skills || []).map((r) => shearAtCut(withBy(skillLifeline(r, now), r), cutAt, now));

  // CLAIM 3 IS WHY THESE ARE ONE LIST. "A touched row for that skill stands BESIDE its concepts
  // with the same raw-fact age" — so the skill rows are not a third band off to the side; they are
  // in the mortal band with the concepts, on the same axis, distinguished by a kind marker. Which
  // is also the honest answer to the live data being lopsided: the band that has twelve skill runs
  // and one dialed concept reads as one populated band, not as two lies about each other.
  let touched = [...concepts, ...skills];
  if (kinds && kinds.size) touched = touched.filter((r) => kinds.has(r.kind));
  // THE RE-DIAL LIST IS A FILTER, NOT A FIFTH BAND. `c-the-cliff-greys-the-cost` ends "and the grey
  // rows read as the re-dial list" — so the rows behind the cut can be isolated without being moved
  // anywhere: same band, same ruler, same rows, the lit ones simply withheld. Moving them to a list
  // of their own would make them a different KIND of thing from the rows beside them, when the only
  // thing that differs is which side of one line they are on. Strictly `true`, so a row the door
  // never marked is not swept in by an absent field.
  if (lostOnly) touched = touched.filter((r) => r.lost === true);

  const key = sort === "latest" ? (r) => r.markAt || r.endsAt || r.enteredAt || 0 : (r) => r.enteredAt || r.markAt || 0;
  const order = (a, b) => (b.undated ? -1 : 0) - (a.undated ? -1 : 0) || key(b) - key(a);
  touched.sort(order);
  const heldSorted = [...held].sort(order);

  // THE AGES TRAVEL, THE SCALE IS BUILT FROM THEM. Both bands share one ruler — a hold and a skill
  // run are only comparable if they are measured against the same thing — and the ages are handed
  // out separately so the axis mode can change without re-walking a single row.
  const rowAges = [...heldSorted, ...touched].map((r) => (r.enteredAt ? now - r.enteredAt : null)).filter((a) => a !== null);

  // AND THE CUT'S OWN AGE TRAVELS WITH THEM, because the ruler has to REACH the moment it draws. A
  // compaction older than every row on screen would otherwise clamp onto the frame's left edge, and
  // a clamped cut is the one lie this rendering could tell: rows genuinely to the LEFT of it would
  // be drawn to its right, which inverts the only thing the line is there to say. Stretching the
  // axis costs the rows some width on a lopsided day; drawing the cut in the wrong place costs the
  // reader the fact.
  const ages = cliffAge === null ? rowAges : [...rowAges, cliffAge];

  return {
    now,
    held: heldSorted,
    touched,
    ages,
    rowAges,
    cliff,
    cliffAge,
    scale: buildScale(ages),
    counts: p.counts || {},
    sources: p.sources || {},
  };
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

// ── what the cliff has to say for itself ───────────────────────────────────────────────────────
// FIVE ANSWERS, FIVE WORDS, AND THE REASON IS THE SAME AS `sourceState`'S. "No cut drawn" has four
// distinct causes and they are not each other:
//
//   cut        — the agent compacted at a known moment, and it is placed on the axis.
//   none       — the ledger was read and holds no compaction for this agent IN THE RETAINED WINDOW.
//                NOT "never compacted": the ledger keeps fourteen days and sweeps a day whole, so
//                an agent that last compacted three weeks ago reads exactly like one that never
//                has. `trackedSince` is the only thing that separates them and it is therefore
//                said out loud, every time, rather than held back as a detail.
//   untracked  — the ledger is readable and has no day on disk at all. There is no window for a
//                compaction to have happened inside, so "none" would be a reading of nothing.
//   unreadable — the ledger could not be read. No row below is marked, so no row below is unmarked
//                FOR A REASON, and the ungreyed rows mean nothing here.
//   unknown    — the payload carried no `cliff` at all. The question was not asked, which is not
//                the same as having been answered no.
export function cliffState(cliff, src) {
  if (src && src.reachable === false)
    return {
      state: "unreadable",
      word: "unreadable",
      note: "the compaction ledger could not be read, so no row below has been marked — and no row below is unmarked for a reason.",
    };
  if (!cliff)
    return {
      state: "unknown",
      word: "not reported",
      note: "this payload carried no compaction mark at all. Nothing below is greyed because nothing below was asked.",
    };
  if (Number(cliff.at))
    return { state: "cut", word: "cut", note: "the agent's last compaction, placed on the axis at its own moment." };
  if (!cliff.trackedSince)
    return {
      state: "untracked",
      word: "no window",
      note: "the ledger is readable and holds no day, so there is no retained window for a compaction to have happened inside.",
    };
  return {
    state: "none",
    word: "none since",
    note: "no compaction inside the retained window — which is not the same statement as never.",
  };
}


// ── what the compaction cost ───────────────────────────────────────────────────────────────────
// THREE ANSWERS, AND THE MIDDLE ONE IS NEW. Until autobot G-119 landed there were only two states
// worth having — no cost, and a reason why — and the surface said so unconditionally. The durable
// compaction row now keeps the event's own token positions, so "not recorded" is no longer a
// property of the RECORD; it is a property of THIS ROW, and the three cases are:
//
//   recorded — the row carries the positions. Three numbers travel, never one: `freed` is given
//              BESIDE `pre` and `post` rather than instead of them, so the subtraction is on screen
//              and a reader can redo it. If the row's own `freed` disagrees with `pre - post`, both
//              facts are printed and neither is corrected here — arithmetic done over a door's
//              answer is a second opinion, and this file is not allowed one.
//   absent   — the row carries no positions and SAYS WHY, in `costAbsent`. That sentence is the
//              door's and is printed verbatim: it names two causes this row cannot tell apart (it
//              predates the fix, or its event arrived without them) and a paraphrase would quietly
//              pick one.
//   silent   — neither field came. The door that answered is older than the fields themselves, so
//              there is nothing to print but the fact that nothing was said.
//
// EVERY FIELD IS READ WITH `in`, exactly as the door reads them. `{preTokens: 0, postTokens: 0,
// freed: 0}` is a real answer about a compaction that freed nothing, and a truthiness test anywhere
// on this path would render that answer as an absence — the one failure this whole bar exists to
// prevent.
export function cliffCost(cliff) {
  const c = cliff || {};
  const cost = c.cost;
  const reason = typeof c.costAbsent === "string" && c.costAbsent.trim() ? c.costAbsent.trim() : null;

  if (cost && typeof cost === "object") {
    const num = (k) => (k in cost && Number.isFinite(Number(cost[k])) ? Number(cost[k]) : null);
    const pre = num("preTokens");
    const post = num("postTokens");
    const freed = num("freed");
    if (pre !== null || post !== null || freed !== null) {
      // THE TRIGGER IS A SECOND FACT ABOUT THE SAME EVENT and not a decoration on the numbers: a
      // compaction he asked for and one the valve forced cost the same tokens and mean opposite
      // things. "manual" and "auto" are the door's two words and get said in full; anything else it
      // ships is carried through verbatim rather than dropped, because a word this file does not
      // recognise is still a word the record holds.
      const word = typeof cost.trigger === "string" && cost.trigger.trim() ? cost.trigger.trim() : null;
      const trigger = "trigger" in cost ? word : null;
      return {
        state: "recorded",
        pre,
        post,
        freed,
        trigger,
        triggerKnown: trigger === "manual" || trigger === "auto",
        // null = not checkable (a field is missing), true/false = the row's own arithmetic agreeing
        // or not. Reported, never applied.
        adds: pre !== null && post !== null && freed !== null ? pre - post === freed : null,
        reason,
      };
    }
  }

  const empty = { pre: null, post: null, freed: null, trigger: null, triggerKnown: false, adds: null };
  return reason ? { state: "absent", ...empty, reason } : { state: "silent", ...empty, reason: null };
}
