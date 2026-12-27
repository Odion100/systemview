// THE ONE HOME FILE'S DOOR — RFC-100 §3 / slice 7: λ has one home, `~/.autobot/context/staleness.json`,
// shared with autobot's scheduler. The window's dial WRITES through here and reads from here, so
// "the curve the user sees and the grading the scheduler does cannot disagree" stops depending on
// anybody remembering to copy a value.
//
// THE WRITE MERGES, AND THE MERGE IS THE CONTRACT. λ is the dial's; `reabsorbBar` is the
// scheduler's. A write from this door touches `lambda` and NOTHING else — read-modify-write on
// the current file, so the scheduler's key survives every turn of the knob and a future third key
// survives both of them. Written atomically (tmp + rename) because the scheduler reads this file
// on its own clock and a torn read of half a JSON object is a worse outcome than a stale one.
//
// REFUSALS ARE LOUD. An out-of-range or non-numeric λ is refused with the bounds in the message —
// never clamped silently, because a silent clamp is the window and the file agreeing on a number
// the user never chose.

const fs = require("fs");
const os = require("os");
const path = require("path");

// Overridable for the suite ONLY — an unpinned test writing the LIVE file would turn the
// scheduler's λ under a running system, which is the recorded trap (a test once wrote his store).
const FILE = process.env.SV_STALENESS_FILE || path.join(os.homedir(), ".autobot", "context", "staleness.json");

// The dial's own range — the curve bends both ways (negative λ is fast-early-then-flat, 0 the
// linear limit, positive flat-then-dive). Kept in step with the window's dial by the api suite.
const LAMBDA_MIN = -6;
const LAMBDA_MAX = 6;

// Δ — his fire distance (2026-12-26: "I should be able to control what the delta is"). The band is
// the dial's own (`clampBaseDelta`, delta.js: 1..50) — retyped here the way λ's bounds are, kept in
// step by the api suite. Window-percent points a held row drifts past its foot before it fires.
const DELTA_MIN = 1;
const DELTA_MAX = 50;

// THE WINDOW — RFC-101 §3.5, the store's own clock, in DAYS. How long a record may go unreached
// before the sweep takes it. Retyped from autobot's `staleness.cjs` (WINDOW_MIN/WINDOW_MAX) exactly
// as λ's and Δ's bounds are, and pinned in step by the api suite — that pinning is not ceremony: λ
// was drawn at −6 by this side while the scheduler graded it at 0 for a day, because one end clamped
// a range the other allowed.
//
// ZERO IS A VALUE HERE, NOT A REFUSAL, and it is the one bound worth stating twice: it means NO
// CLOCK. "I can stop this" is the half of control that matters most, so the floor is 0 rather than 1
// — a minimum of one would make the off position unreachable from the dial that owns it.
const WINDOW_MIN = 0;
const WINDOW_MAX = 365;

const readFile = () => {
  try {
    const raw = fs.readFileSync(FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return { reachable: true, absent: false, data: parsed };
    return { reachable: false, absent: false, data: {} }; // a file holding a non-object is unreadable, not empty
  } catch (e) {
    if (e && e.code === "ENOENT") return { reachable: true, absent: true, data: {} };
    return { reachable: false, absent: false, data: {} };
  }
};

/**
 * Read — or merge-write λ into — the shared staleness file.
 *
 * No arguments: the current state, with reachability said rather than implied.
 * `{ lambda }`: validate, merge into the current file touching ONLY `lambda`, write atomically,
 * and answer with the state the file now holds.
 */
function staleness({ lambda, maxDelta, window } = {}) {
  if (lambda === undefined && maxDelta === undefined && window === undefined) {
    const r = readFile();
    return { ...r.data, file: FILE, reachable: r.reachable, absent: r.absent };
  }
  // A NUMBER, not a thing Number() can be talked into. `Number(null)` is 0 — finite, in range —
  // so coercion would turn "no value" into the one λ nobody chose, the same absent-is-not-zero
  // fault the window's readLambda already paid for. Strings stay refused for the same reason.
  if (lambda !== undefined) {
    const v = typeof lambda === "number" ? lambda : NaN;
    if (!Number.isFinite(v) || v < LAMBDA_MIN || v > LAMBDA_MAX) {
      return { refused: `λ must be a number in [${LAMBDA_MIN}, ${LAMBDA_MAX}] — got ${JSON.stringify(lambda)}`, file: FILE };
    }
  }
  if (maxDelta !== undefined) {
    const d = typeof maxDelta === "number" ? maxDelta : NaN;
    if (!Number.isFinite(d) || d < DELTA_MIN || d > DELTA_MAX) {
      return { refused: `Δ must be a number in [${DELTA_MIN}, ${DELTA_MAX}] — got ${JSON.stringify(maxDelta)}`, file: FILE };
    }
  }
  if (window !== undefined) {
    // A WHOLE NUMBER OF DAYS. Same no-coercion rule as λ above and for the sharper reason: this field
    // DELETES, so a `Number(null)` turning "no value" into 0 would read as him switching the clock
    // OFF, and a stray "30" string refusing is better than a clock nobody set.
    const w = typeof window === "number" ? window : NaN;
    if (!Number.isFinite(w) || w < WINDOW_MIN || w > WINDOW_MAX || !Number.isInteger(w)) {
      return { refused: `the window must be a whole number of days in [${WINDOW_MIN}, ${WINDOW_MAX}] — got ${JSON.stringify(window)}; ${WINDOW_MIN} means no clock`, file: FILE };
    }
  }
  const r = readFile();
  if (!r.reachable) {
    // Merging over a file we could not read would silently erase the scheduler's keys — the one
    // thing the merge contract exists to prevent. Refuse instead; the dial keeps its drawn value.
    return { refused: "the staleness file exists but could not be read — writing over it would erase the scheduler's keys", file: FILE };
  }
  const next = {
    ...r.data,
    ...(lambda !== undefined ? { lambda } : {}),
    ...(maxDelta !== undefined ? { maxDelta } : {}),
    ...(window !== undefined ? { window } : {}),
  };
  const tmp = `${FILE}.tmp-${process.pid}`;
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`);
  fs.renameSync(tmp, FILE);
  return { ...next, file: FILE, reachable: true, absent: false };
}

module.exports = { staleness, FILE, LAMBDA_MIN, LAMBDA_MAX, DELTA_MIN, DELTA_MAX, WINDOW_MIN, WINDOW_MAX };
