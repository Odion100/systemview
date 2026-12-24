// THE LOADED ROWS, READ-ONLY — RFC-097 slice 2's data door, and the same contract
// `conceptRegistry.js` follows beside it and `documentsRegistry.js` one file over: the shell owns
// the records, the hub only ever ASKS. Nothing here writes, and RFC-097's own "what this does NOT
// add" makes that binding — all three of its surfaces are readers.
//
// WHAT A LOADED ROW IS: what the selected agent's context actually CONTAINS, in two groups under
// one surface word. `held` is the standing half — RFC-095's queryable held set, present in the
// agent's composed loop context for as long as its run is open. `touched` is the mortal half —
// what was dialed or absorbed and is now decaying in a conversation. The point of showing them
// together is that they are the same context with opposite failure modes.
//
// THREE RECORDS, THREE FILES, AND THEY ARE NOT INTERCHANGEABLE:
//   ~/.autobot/context/concept-holds.json   — the held set (autobot concepts.cjs, `heldSets`)
//   ~/.autobot/context/concept-usage.jsonl  — the dial log, one line per dial, O_APPEND
//   ~/.autobot/worklists/run-<id>.json      — the runs, whose `source: "skill:<name>"` IS the
//                                             record of a skill taken up
//
// THAT LAST ONE IS THE POINT OF THIS DOOR RATHER THAN A CONVENIENCE. RFC-097's Terms promised the
// touched group includes "a skill absorbed", and for a while the only record it named was the dial
// log — which carries concept dials ALONE. The term promised skills and no instrument stood behind
// it. The runs are the instrument: taking up a skill opens a run under `skill:<name>`, so the
// record already exists and nothing new has to be written for the claim to be true.
//
// READ UNCACHED EVERY TIME, for the reason the sibling doors give: the files are small, a stale copy
// is how a surface stops reflecting a live session with nobody able to work out why, and all three
// of these are written continuously while an agent works.
//
// EVERY SOURCE SAYS WHETHER IT WAS READABLE, SEPARATELY. "Nothing is held" and "I could not read
// the holds file" are different facts, and a surface that renders them identically is lying about
// one of them — the same distinction `conceptRegistry`'s `reachable` draws, except that here there
// are three records and they fail independently. An absent holds file is the COMMON case and is
// genuinely empty-not-broken: a hold rides a worklist, so a machine with no sourced run open has
// never written the file. That one is called out by name below rather than left to a reader.
const fs = require("fs");
const path = require("path");
const os = require("os");

const CONTEXT_DIR = () =>
  process.env.AUTOBOT_CONTEXT_DIR || path.join(os.homedir(), ".autobot", "context");
const HOLDS = () => process.env.AUTOBOT_HOLDS || path.join(CONTEXT_DIR(), "concept-holds.json");
const DIALS = () => process.env.AUTOBOT_DIALS || path.join(CONTEXT_DIR(), "concept-usage.jsonl");
const WORKLISTS = () =>
  process.env.AUTOBOT_WORKLISTS_DIR || path.join(os.homedir(), ".autobot", "worklists");

const addressOf = (scope, id) => (scope === "system" ? `concept:${id}` : `concept:${scope}:${id}`);

// ── held ───────────────────────────────────────────────────────────────────────────────────────
// The file is `{holds: [...]}` or a bare array; autobot's own reader accepts both, so this one does
// too rather than holding a second opinion about the shape of a file it does not own.
function readHolds() {
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(HOLDS(), "utf8"));
  } catch (e) {
    // ENOENT IS NOT A BREAKAGE HERE — a hold rides a worklist, so a store where nothing has ever
    // been held has no file at all. Any other error is a real unreadability.
    return { rows: [], reachable: e && e.code === "ENOENT", absent: !!(e && e.code === "ENOENT") };
  }
  const rows = Array.isArray(raw) ? raw : Array.isArray(raw && raw.holds) ? raw.holds : [];
  return { rows, reachable: true, absent: false };
}

function heldRows({ agent, now }) {
  const { rows, reachable, absent } = readHolds();
  const held = rows
    .filter((r) => r && typeof r === "object")
    .filter((r) => !agent || String(r.by || "") === agent)
    .map((r) => ({
      kind: "concept",
      id: String(r.id || ""),
      scope: String(r.scope || ""),
      address: addressOf(String(r.scope || ""), String(r.id || "")),
      run: r.run || null,
      by: r.by || null,
      // RAW FACTS, NEVER A SCORE (`d1`/`c-no-score-before-data`): `heldAt` is the moment and
      // `heldForMs` is the arithmetic a reader would otherwise do in the window. Neither is a
      // judgment about whether the hold is stale — that curve has no data behind it yet.
      heldAt: Number(r.heldAt) || null,
      heldForMs: Number(r.heldAt) ? Math.max(0, now - Number(r.heldAt)) : null,
    }))
    .sort((a, b) => (b.heldAt || 0) - (a.heldAt || 0));
  return { held, reachable, absent };
}

// ── touched · concepts ─────────────────────────────────────────────────────────────────────────
// One JSON object per line, newest last, written with O_APPEND. A corrupt line is SKIPPED rather
// than ending the read — autobot's own `dials` does the same, and a telemetry log that refuses to
// be read because one line got torn is worse than a log missing one line.
function readDials() {
  let text;
  try {
    text = fs.readFileSync(DIALS(), "utf8");
  } catch (e) {
    return { rows: [], reachable: e && e.code === "ENOENT", absent: !!(e && e.code === "ENOENT"), torn: 0 };
  }
  const rows = [];
  let torn = 0;
  for (const line of text.split("\n")) {
    const s = line.trim();
    if (!s) continue;
    try {
      const o = JSON.parse(s);
      if (o && typeof o === "object") rows.push(o);
      else torn += 1;
    } catch {
      torn += 1;
    }
  }
  // TORN LINES ARE COUNTED AND REPORTED, not silently dropped: a log that omits is a log that lies,
  // and a surface saying "7 dials" over a file that held 9 is exactly that.
  return { rows, reachable: true, absent: false, torn };
}

function touchedConcepts({ agent, since, now }) {
  const { rows, reachable, absent, torn } = readDials();
  const seen = new Map();
  for (const r of rows) {
    const by = String((r && r.by) || "");
    const at = Number(r && r.ts) || 0;
    if (agent && by !== agent) continue;
    if (since && at < since) continue;
    const id = String((r && r.id) || "");
    const scope = String((r && r.scope) || "");
    if (!id) continue;
    const key = `${scope}/${id}`;
    const prev = seen.get(key);
    // A RE-DIAL REFRESHES THE ROW RATHER THAN ADDING ONE — "whether a re-dial refreshed it" is one
    // of the four raw facts the decision names, so the row carries its first touch, its latest, and
    // the count. Rendering one row per dial would turn a working session into a wall of duplicates.
    if (prev) {
      prev.at = Math.max(prev.at, at);
      prev.firstAt = Math.min(prev.firstAt, at);
      prev.dials += 1;
      if (!prev.how.includes(r.how)) prev.how.push(String(r.how || ""));
    } else {
      seen.set(key, {
        kind: "concept",
        id,
        scope,
        address: addressOf(scope, id),
        by: by || null,
        how: [String((r && r.how) || "")],
        at,
        firstAt: at,
        dials: 1,
      });
    }
  }
  const touched = [...seen.values()]
    .map((r) => ({ ...r, ageMs: r.at ? Math.max(0, now - r.at) : null, refreshed: r.dials > 1 }))
    .sort((a, b) => b.at - a.at);
  return { touched, reachable, absent, torn };
}

// ── touched · skills ───────────────────────────────────────────────────────────────────────────
// A RUN ID CARRIES ITS OWN OPEN TIME, and that is read rather than guessed: autobot mints it as
// `r${Date.now().toString(36)}${seq}` (worklist.cjs `newRunId`) and parses it back with its own
// `/^run-r([0-9a-z]+)[0-9a-z]{2}\.json$/`. So the open moment is exact — which matters because the
// alternatives are both wrong: `updatedAt` is the LAST write (a run opened this morning and touched
// a minute ago would read one minute old), and a file's birthtime is a filesystem fact that a copy,
// a restore or a sync destroys.
const RUN_FILE = /^run-r([0-9a-z]+)([0-9a-z]{2})\.json$/;

// AND THE DECODE IS LENGTH-CHECKED, which this door's own suite is why. Autobot's regex is greedy
// over a `+`, so a malformed name like `run-rzzzz.json` matches happily and `parseInt("zz", 36)`
// comes back 1295 — a perfectly finite number that is a date in 1970 and would render as a row
// fifty-six years old. The check is not an arbitrary floor: `Date.now().toString(36)` has been
// exactly 8 characters since 2004 and stays 8 until 2059, so a real run id's timestamp segment is 8
// characters by construction, and anything else is not an id this door should date.
const STAMP_LEN = 8;

function openedAtOf(name) {
  const m = RUN_FILE.exec(name);
  if (!m || m[1].length !== STAMP_LEN) return null;
  const ms = parseInt(m[1], 36);
  return Number.isFinite(ms) && ms > 0 ? ms : null;
}

function touchedSkills({ agent, since, now }) {
  let names;
  try {
    names = fs.readdirSync(WORKLISTS());
  } catch (e) {
    return { skills: [], reachable: e && e.code === "ENOENT", absent: !!(e && e.code === "ENOENT") };
  }
  const skills = [];
  for (const name of names) {
    if (!RUN_FILE.test(name)) continue;
    let run;
    try {
      run = JSON.parse(fs.readFileSync(path.join(WORKLISTS(), name), "utf8"));
    } catch {
      continue; // one unreadable run is not an unreadable record
    }
    const source = String((run && run.source) || "");
    if (!source.startsWith("skill:")) continue;
    // The owner is `session:<slot>:<id>` or `run:<id>`; the SESSION field is what names the agent.
    const session = String((run && run.session) || "");
    const slot = session.split(":")[1] || null;
    if (agent && slot !== agent) continue;
    const openedAt = openedAtOf(name);
    if (since && (openedAt || 0) < since) continue;
    const items = Array.isArray(run && run.items) ? run.items : [];
    skills.push({
      kind: "skill",
      name: source.slice("skill:".length),
      source,
      run: name.replace(/^run-|\.json$/g, ""),
      by: slot,
      session: session || null,
      openedAt,
      updatedAt: Number(run && run.updatedAt) || null,
      ageMs: openedAt ? Math.max(0, now - openedAt) : null,
      // A RUN'S PROGRESS IS A RAW FACT ABOUT THE ABSORPTION, not a staleness score: a skill whose
      // run is still open is a procedure still being followed, which is a different kind of loaded
      // than one that closed an hour ago.
      done: items.filter((i) => i && i.state === "done").length,
      total: items.length,
      open: items.length > 0 && items.some((i) => i && i.state !== "done"),
    });
  }
  skills.sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0));
  return { skills, reachable: true, absent: false };
}

/**
 * The selected agent's loaded context — `{ agent, since }`, both optional.
 *
 * `agent` is a SLOT (`systemview-test`), matched against the `by` the records carry; omitting it
 * answers across every agent, which is what a surface wants before a selection exists.
 * `since` is an ms floor on the touched groups, for a surface that wants this session rather than
 * all history.
 *
 * `sources` rides the answer because three records fail independently, and a surface that cannot
 * say WHICH one it could not read will report an empty group as a quiet fact.
 */
function loadedRows({ agent, since, now = Date.now() } = {}) {
  const slot = String(agent || "").trim() || null;
  const floor = Number(since) || 0;

  const h = heldRows({ agent: slot, now });
  const c = touchedConcepts({ agent: slot, since: floor, now });
  const s = touchedSkills({ agent: slot, since: floor, now });

  // THE HELD SET IS SUBTRACTED FROM TOUCHED, because a concept is in one group or the other and
  // never both: holding is how a dial survives a compaction, so a row appearing twice would make
  // the two layers read as additive when the whole point is that they are alternatives.
  const heldKeys = new Set(h.held.map((r) => `${r.scope}/${r.id}`));
  const touched = c.touched.filter((r) => !heldKeys.has(`${r.scope}/${r.id}`));

  return {
    agent: slot,
    since: floor || null,
    now,
    held: h.held,
    touched,
    skills: s.skills,
    counts: {
      held: h.held.length,
      touched: touched.length,
      skills: s.skills.length,
      alsoHeld: c.touched.length - touched.length,
      tornDialLines: c.torn,
    },
    sources: {
      holds: { file: HOLDS(), reachable: h.reachable, absent: h.absent },
      dials: { file: DIALS(), reachable: c.reachable, absent: c.absent, torn: c.torn },
      runs: { dir: WORKLISTS(), reachable: s.reachable, absent: s.absent },
    },
    // NO DERIVED STALENESS SCORE — `d1` and `c-no-score-before-data`. The row carries when it
    // entered, how long ago that was, and whether a re-dial refreshed it. A number his eye would
    // trust needs a curve, and the curve needs the data this very surface is the first to produce.
    score: null,
  };
}

module.exports = { loadedRows, openedAtOf, RUN_FILE, files: { HOLDS, DIALS, WORKLISTS } };
