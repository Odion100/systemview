// THE LEDGER'S ARITHMETIC — everything that can be decided without a DOM, kept out of the
// component so it can be asserted directly.
//
// THE ONE RULE THIS FILE EXISTS TO ENFORCE: a function here may FORMAT a fact and may never JUDGE
// one. `fmtFor` turns 1602880 into "26m 42s"; nothing here turns 26m into "stale", "warm", a
// bucket, a band or a number between 0 and 1. RFC-097 `d1` forbids the judgment, not the
// arithmetic — the curve that would justify one needs data this surface is the first thing to
// produce. If a helper is ever added below that returns a WORD for a duration, that is the
// forbidden thing wearing a formatter's clothes.

// ── the two timestamps every loaded row has, whatever kind it is ───────────────────────────────
// A row's life has an ENTRY and a LAST WRITE, and the record names them differently per kind:
// a dialed concept entered at `firstAt` and was last reached at `at`; a skill's run opened at
// `openedAt` and was last written at `updatedAt`; a hold began at `heldAt` and is still being
// written by the fact that it is still held. Normalising them here is what lets held, concept and
// skill rows sit under one pair of columns without the surface lying about which field it read.
export const enteredAt = (row) => {
  if (!row) return null;
  if (row.kind === "skill") return row.openedAt || null;
  if (row.heldAt) return row.heldAt;
  return row.firstAt || row.at || null;
};

export const lastWriteAt = (row) => {
  if (!row) return null;
  if (row.kind === "skill") return row.updatedAt || null;
  if (row.heldAt) return null; // a hold has no second timestamp — it is one continuous fact
  return row.at || null;
};

// A row's identity, for keys and for expansion state. The door already mints an `address` for a
// concept and a `run` for a skill; neither is invented here.
export const rowKey = (row) =>
  row.kind === "skill" ? `skill/${row.run || row.name}` : `concept/${row.address || `${row.scope}/${row.id}`}`;

// ── the mortal group is ONE stream ─────────────────────────────────────────────────────────────
// RFC-097's claim is that a skill's row "stands BESIDE its concepts", so the concepts and the
// skills are merged into a single list ordered by when each ENTERED, rather than drawn as two
// lists that happen to be adjacent. A surface that shelves them separately answers a different
// question (what KIND of thing is it) than the one he asked (what is loaded, and how old is it).
export function touchedStream(payload) {
  const concepts = Array.isArray(payload && payload.touched) ? payload.touched : [];
  const skills = Array.isArray(payload && payload.skills) ? payload.skills : [];
  return [...concepts, ...skills].sort((a, b) => (enteredAt(b) || 0) - (enteredAt(a) || 0));
}

// ── durations, printed to the second ───────────────────────────────────────────────────────────
// Two units, never one and never three: "26m 42s" and "20d 1h" both read at a glance, where
// "1602882ms" reads as nothing and "26 minutes" has thrown away the part that is still moving.
export function fmtFor(ms) {
  // A MISSING TIMESTAMP IS NOT A ZERO ONE. `Number(null)` is 0 and 0 formats happily as "0s", which
  // would print a row the record could not date as one that entered this instant — the single most
  // confident wrong thing this surface could say.
  if (ms === null || ms === undefined || ms === "") return null;
  const n = Number(ms);
  if (!Number.isFinite(n) || n < 0) return null;
  const s = Math.floor(n / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
}

// ── a token count, grouped ─────────────────────────────────────────────────────────────────────
// A FORMATTER, like `fmtFor` above: it groups digits and says nothing about whether the number is
// big. Two decisions worth stating:
//
//   A GENUINE ZERO IS A NUMBER. A compaction that freed nothing is a real answer, so the only thing
//   that produces `null` here is a field the record does not have — never a field whose value is 0.
//   `Number(null)` is 0, which is why the absence is tested before the conversion and never after.
//
//   THE GROUPING IS DONE BY HAND, not by the host locale. These three counts are printed beside one
//   another to be compared and re-subtracted, so the separator has to be the same one every time
//   and the same one the test read.
export function fmtTokens(n) {
  if (n === null || n === undefined || n === "") return null;
  const v = Number(n);
  if (!Number.isFinite(v)) return null;
  const [int, frac] = Math.abs(v).toString().split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${v < 0 ? "-" : ""}${grouped}${frac ? `.${frac}` : ""}`;
}

export function fmtStamp(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return null;
  const d = new Date(n);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

// ── what a record's three states ARE ───────────────────────────────────────────────────────────
// `reachable` and `absent` are two booleans carrying THREE facts, and the door is explicit that
// the three records fail independently. Collapsing them to "empty" in the window would undo the
// only thing the door went to the trouble of telling us: an absent holds file genuinely means
// nothing is held, while an unreachable one means this group's contents are UNKNOWN — and an
// unknown group rendered as an empty one is the surface testifying to something it never read.
export const PRESENT = "present";
export const ABSENT = "absent";
export const UNREADABLE = "unreadable";

export function recordState(src) {
  if (!src) return UNREADABLE;
  if (src.reachable === false) return UNREADABLE;
  if (src.absent) return ABSENT;
  return PRESENT;
}

// ── the expansion: the door's own record, field by field ───────────────────────────────────────
// The expanded row prints the fields the door SHIPPED, under the names the door gave them, with a
// null rendered as "—" rather than dropped. Two reasons, and the second is the real one: a field
// that exists and is empty must not look like a field the surface declined to show (the lesson
// `ConceptsGraph` already learned about `fields`), and a surface that renders the record's own keys
// has nowhere for an invented metric to hide — there is no key called `staleness` in the answer, so
// there is no row for one here.
const MS_FIELDS = new Set(["heldAt", "at", "firstAt", "openedAt", "updatedAt"]);
const FOR_FIELDS = new Set(["heldForMs", "ageMs"]);

export function fields(row) {
  if (!row || typeof row !== "object") return [];
  return Object.keys(row)
    .filter((k) => k !== "kind")
    .map((k) => {
      const v = row[k];
      let shown;
      if (v === null || v === undefined || v === "") shown = "—";
      else if (Array.isArray(v)) shown = v.length ? v.join(", ") : "—";
      else if (typeof v === "boolean") shown = v ? "true" : "false";
      else if (MS_FIELDS.has(k)) shown = `${v} · ${fmtStamp(v) || "—"}`;
      else if (FOR_FIELDS.has(k)) shown = `${v} · ${fmtFor(v) || "—"}`;
      else shown = String(v);
      return { name: k, value: shown };
    });
}

// ── "entered since" ────────────────────────────────────────────────────────────────────────────
// The door's own `since` parameter, offered as three choices and no more. It is named for what it
// actually filters — the moment a row ENTERED — because the door floors the skills on `openedAt`,
// which means a run opened last week and still being walked drops out of a narrow window. That is
// the door's behaviour, and the label says so rather than the surface pretending otherwise.
export const WINDOWS = [
  { id: "all", label: "all", ms: 0 },
  { id: "day", label: "24h", ms: 24 * 60 * 60 * 1000 },
  { id: "hour", label: "1h", ms: 60 * 60 * 1000 },
];

// ── THE CLIFF ──────────────────────────────────────────────────────────────────────────────────
// RFC-097 slice 3, and the ONE derived mark `d1` permits beside the raw facts. Everything below is
// still formatting rather than judgment: the grey comes off the door's own `lost` field and is
// never recomputed here, and nothing here turns a duration into a word. What these helpers decide
// is WHERE A RULE IS DRAWN and WHICH OF FOUR THINGS "no cliff" means.

// FOUR READINGS, BECAUSE "no compaction" IS THREE DIFFERENT FACTS AND ONE NON-FACT.
//   marked      — this agent compacted, at a moment the ledger carries.
//   none-since  — the ledger is readable, holds days, and has no mark for this agent. NOT "never":
//                 retention is 14 days, so a compaction older than `trackedSince` left no row to
//                 read. The date is the whole of what distinguishes them.
//   untracked   — there is no retained day at all, so there is no window to have no mark inside.
//                 This says nothing whatever about whether the agent has compacted.
//   unknown     — the record could not be read, or the door shipped no cliff. Every row's `lost`
//                 is then false, and FALSE MUST NOT READ AS "nothing was lost".
export const CLIFF_MARKED = "marked";
export const CLIFF_NONE_SINCE = "none-since";
export const CLIFF_UNTRACKED = "untracked";
export const CLIFF_UNKNOWN = "unknown";

export function cliffState(payload) {
  const cliff = payload && payload.cliff;
  const src = payload && payload.sources && payload.sources.compactions;
  // A door that ships no cliff and a record that could not be read are the same thing to a reader,
  // and the dangerous one is the second: an unreadable ledger produces `lost: false` on every row,
  // which is indistinguishable from a clean conversation unless the surface says so out loud.
  if (!cliff || recordState(src) === UNREADABLE) return CLIFF_UNKNOWN;
  if (cliff.at) return CLIFF_MARKED;
  return cliff.trackedSince ? CLIFF_NONE_SINCE : CLIFF_UNTRACKED;
}

// WHAT THE COMPACTION COST, WHICH THE ROW NOW CARRIES. Until autobot G-119 the durable compaction
// row threw its token counts away and the cliff's `cost` was an absence with a filing. It is now an
// OBJECT — `{ preTokens, postTokens, freed, trigger }` — and `costAbsent` is null whenever it is
// there. So the absence is a different absence: it no longer means "the record cannot carry this",
// it means THIS ROW does not, for one of two reasons the row itself cannot tell apart (it predates
// the fix, or its event arrived without the counts). The door says which in its own words when it
// can, and THREE READINGS fall out of that — the third being a door that sends neither field, which
// is the only case left with nothing to print but our own sentence.
export const COST_PRESENT = "present";
export const COST_FILED = "filed";
export const COST_UNEXPLAINED = "unexplained";

// PRESENCE IS THE OBJECT'S, NEVER A FIELD'S VALUE. `cost.freed && …` would read a compaction that
// freed nothing as a compaction that reported nothing, which is the one mistake the door went to
// the trouble of avoiding by reading its own fields with `in`.
export function cliffCostState(cliff) {
  const cost = cliff && cliff.cost;
  if (cost && typeof cost === "object") return COST_PRESENT;
  return cliff && cliff.costAbsent ? COST_FILED : COST_UNEXPLAINED;
}

// WHERE THE RULE FALLS IN THE MORTAL STREAM. The stream is ordered by when each row ENTERED, so the
// cliff has a true position in that order: the first row that entered before it. The rule is placed
// on the stream's own clock and the grey is placed by the door's own flag — two different facts,
// and they can legitimately disagree per row. A concept whose `firstAt` predates the cliff but
// whose last dial came AFTER it is below the rule and is not grey, because a re-dial is the one way
// a touched row crosses a compaction. That row is the claim's "re-dial list" already answered, so it
// is counted here rather than left to look like an inconsistency.
//
// A cliff older than every row puts the rule at the BOTTOM (index === length), which is the honest
// drawing of "everything in this window entered after it" — including when the `since` floor is what
// made that true.
export function cliffCut(stream, at) {
  const rows = Array.isArray(stream) ? stream : [];
  if (!at) return { index: -1, below: 0, lost: 0, rescued: 0 };
  let index = rows.findIndex((r) => (enteredAt(r) || 0) < at);
  if (index === -1) index = rows.length;
  const below = rows.slice(index);
  const lost = below.filter((r) => r.lost === true).length;
  return { index, below: below.length, lost, rescued: below.length - lost };
}
