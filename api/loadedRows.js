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
//   ~/.autobot/worklists/run-<id>.json      — the runs, whose `source: "skill:<name>"` is an agent's
//                                             own CLAIM to have taken a skill up
//   ~/.autobot/logs/calls-*.jsonl           — the call ledger, which records the `Skill` INVOCATION
//                                             by name, per agent: the only record that is evidence
//   ~/.autobot/logs/calls-YYYY-MM-DD.jsonl  — the call ledger, whose `kind: "compaction"` rows are
//                                             the cliff: the moment a conversation lost what it held
//
// AND THE RUNS ARE NOT THE INSTRUMENT — THIS HEADER SAID THEY WERE, AND THAT WAS THE DEFECT §8 OF
// RFC-102 EXISTS TO CORRECT. The old wording read "the runs are the instrument: taking up a skill
// opens a run under `skill:<name>`, so the record already exists" — but a run's source is a string
// THE AGENT TYPED, so reading a skill as loaded because a run names it is believing testimony about
// the agent from the agent. An agent that writes `source: "skill:x"` without ever invoking x drew a
// row here saying it had loaded one.
//
// THE LEDGER IS THE INSTRUMENT and it was already being written: `ledger.cjs` classifies the Skill
// call and records the skill by name, per agent, with a timestamp, and its own comment says that is
// the only place the difference becomes visible. The runs still decide which rows EXIST — the rows
// come from the runs — and the ledger decides which of them count as LOADED. Both records, two
// different questions, and conflating them is what made the weaker one invisible.
//
// (The correction landed at the point of use in §8 and this opening header kept stating the
// superseded version for three weeks — found by RFC-102's blind pass, finding 12. A header that
// contradicts the code beneath it is read first and trusted most.)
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
// The FOURTH record, and slice 3's whole instrument. Same env seam autobot's own ledger reads
// (`ledger.cjs:20`), so a test can redirect it exactly the way the shell's does.
const LEDGER = () => process.env.AUTOBOT_LEDGER_DIR || path.join(os.homedir(), ".autobot", "logs");
const COMPACTION = () => process.env.AUTOBOT_COMPACTION || path.join(os.homedir(), ".autobot", "compaction.json");
const AGENTS_DIR = () => process.env.AUTOBOT_AGENTS_DIR || path.join(os.homedir(), ".autobot", "agents");

// ONE AGENT, HOWEVER IT IS SPELLED. A stored hold disagrees with ITSELF about casing: the writer
// puts `by: "buapp"` in lowercase while the same record's `session` carries the registry's real
// code (`session:BUApp:…`), which is also what the window passes. A case-sensitive `===` therefore
// answered ZERO for every capitalized slot — measured 2026-12-28 on BUApp, who reported five
// concepts held while the surface showed none, and on buAPI. It stood this long because every
// agent anybody routinely looks at (`autobot`, `systemlynx`, `systemview-test`) is already
// lowercase, so the comparison was only ever exercised where it could not fail.
//
// Normalizing at the READ rather than the write is deliberate: it repairs the rows already on disk,
// which a writer fix cannot reach.
const sameAgent = (a, b) => String(a == null ? "" : a).toLowerCase() === String(b == null ? "" : b).toLowerCase();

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

// The newest delivery that actually CARRIES a position. `p` is read with the same discipline as
// every position in this file: present-by-name and finite, where 0 is a real reading (the very
// start of a window) and null is "no reader was at that door".
function latestPositioned(deliveredAt) {
  if (!Array.isArray(deliveredAt)) return null;
  let best = null;
  for (const d of deliveredAt) {
    if (!d || typeof d !== "object") continue;
    if (d.p === null || d.p === undefined) continue;
    const p = Number(d.p);
    if (!Number.isFinite(p)) continue;
    const at = Number(d.at) || 0;
    if (!best || at >= best.at) best = { p, at, moment: String(d.moment || "") || null };
  }
  return best;
}

function heldRows({ agent, now }) {
  const { rows, reachable, absent } = readHolds();
  const held = rows
    .filter((r) => r && typeof r === "object")
    .filter((r) => !agent || sameAgent(r.by, agent))
    .map((r) => ({
      // A HOLD IS EITHER SHAPE — a concept, or a PINNED PASSAGE (RFC-100 §2: a chunk-hold rides
      // the same ledger). A passage row carries `chunk: "corpus:<name>:<source>#<heading>"` and
      // NO id and NO scope, by the owner's own design (their reader fought the silent-drop battle
      // over exactly this — concepts.cjs `wellFormedHold`). Reading every row as a concept shipped
      // empties, and his window rendered a pinned passage as "(no id)" at address `concept::` —
      // measured 2026-12-26, the night G-155's foot pinned one. The heading is the name, the
      // corpus half is the scope, and the address is the chunk's own, never synthesized.
      ...(r.chunk
        ? {
            kind: "passage",
            id: String(r.label || String(r.chunk).split("#").pop() || ""),
            scope: String(r.chunk).split("#")[0],
            address: String(r.chunk),
          }
        : {
            kind: "concept",
            id: String(r.id || ""),
            scope: String(r.scope || ""),
            address: addressOf(String(r.scope || ""), String(r.id || "")),
          }),
      run: r.run || null,
      by: r.by || null,
      // RAW FACTS, NEVER A SCORE (`d1`/`c-no-score-before-data`): `heldAt` is the moment and
      // `heldForMs` is the arithmetic a reader would otherwise do in the window. Neither is a
      // judgment about whether the hold is stale — that curve has no data behind it yet.
      heldAt: Number(r.heldAt) || null,
      heldForMs: Number(r.heldAt) ? Math.max(0, now - Number(r.heldAt)) : null,
      // WEIGHT RIDES WHEN THE RECORD CARRIES ONE (RFC-100 §3: authored per reference, a rot-speed
      // multiplier) — AND THE RECORD CARRIES IT NESTED. The collector persists it at `as[].weight`
      // per via (conditionally, weight !== 1), and the row-level figure is DERIVED at read time as
      // the MAX across authors (concepts.cjs:1542 — "if one author says it rots fast, it rots
      // fast"). This door used to read a top-level `r.weight` the record never writes, which would
      // have answered null forever no matter what anybody authored — autobot's own G-155 correction
      // (eff5d72) named that exact shape as the un-ruled-out cause, and it was real, here. So:
      // mirror their derivation when ANY via authored a weight; honor a top-level figure if one
      // ever appears; otherwise null — "nobody weighted this" stays distinct from "weighted at 1".
      weight: (() => {
        const as = Array.isArray(r.as) ? r.as : [];
        const authoredOf = (x) => (x && Number.isFinite(x.weight) && x.weight > 0 ? x.weight : null);
        // NO FLOOR (autobot 23d538b, their ruling on my thread question): a sole author's 0.5 is a
        // pressed, proven value (RFC-100 c-weight-ripens-never-reorders) and the old max(1, …) seed
        // made it unreachable from any real row. A WEIGHTLESS author still asserts the default — so
        // 0.5 beside a bare author reads 1 (max stands), and a SOLE 0.5 finally reads 0.5.
        if (as.some((x) => authoredOf(x) !== null))
          return Math.max(...as.map((x) => authoredOf(x) ?? 1));
        const w = Number(r.weight);
        return Number.isFinite(w) && w > 0 ? w : null;
      })(),
      // THE ROW'S OWN POSITION — G-155/G-156's acceptance measured it already on disk: RFC-100
      // §1's delivery ledger rides every hold row as `deliveredAt: [{at, p, moment}]`, where `p`
      // is window position at that delivery and `moment: "boundary"` is the replant. The foot a
      // chart wants is the LATEST POSITIONED entry — where the hold last re-entered the window.
      // THE TRAP THE ACCEPTANCE NAMED AT SCALE: 97.7% of live entries carry `p: null` (the nudge
      // moment holds no usage reader), so this takes the newest NON-NULL and never coerces —
      // `|| 0` here would report "entered at the very start" for a hold nothing ever measured.
      pos: latestPositioned(r.deliveredAt),
      deliveries: Array.isArray(r.deliveredAt) ? r.deliveredAt.length : 0,
      // WHERE THE ROW CAME FROM — RFC-102 §F. Every row on one run reads the same `run` string, so
      // that column carries no information at all: nine rows, nine `skill:rfc-execution`. What
      // DIFFERS is the VIA — `claim` arrived from the procedure's own foot, `cliff-table` from the
      // document the run attached — and the collector has stored it on the hold as
      // `as: [{ via, relationship }]` since G-139 without anything ever reading it.
      //
      // IT SHIPS AS AN ARRAY AND NOT AS ONE VIA, because the plural is the fact: one concept
      // reached through two routes is ONE row (§D) and it has to be able to name both, or folding
      // the rows would lose exactly the information the fold is safe because of.
      //
      // The `relationship` sentence rides with each via — it is the thing the agent was actually
      // told, which §F2 draws in the expansion. Raw, never summarized: the door reports and the
      // surface decides what fits.
      as: (Array.isArray(r.as) ? r.as : [])
        .filter((x) => x && (x.via || x.relationship))
        .map((x) => ({
          via: x.via ? String(x.via) : null,
          relationship: x.relationship ? String(x.relationship) : null,
          // Per-via weight, as AUTHORED — the row-level figure above is the max across authors, so
          // the two disagree legitimately and a reader asking "who said it rots fast" needs this one.
          weight: Number.isFinite(x.weight) && x.weight > 0 ? x.weight : null,
        })),
    }))
    .sort((a, b) => (b.heldAt || 0) - (a.heldAt || 0));

  // ── ONE CONCEPT IS ONE ROW — RFC-102 §D, THE RUN AXIS ──────────────────────────────────────────
  //
  // THE STORE KEEPS PER-RUN ROWS AND THAT IS CORRECT: RFC-095 settled it ("per run, not flat — an
  // agent with two procedures open is working from two sets") because a hold has to clear when ITS
  // OWN run closes, and ownership is what the store is for. §D does not reverse that — it says
  // "ownership stays plural; the row and the delivery go singular", and ownership is the store while
  // the row is THIS DOOR and the delivery is the composer. So the fold lives here, where the thing
  // being produced is the row he reads, and the store's keying is untouched.
  //
  // MEASURED 2026-12-27 (G-161 §1): `stanza`, `run` and `rfc` each held by `skill:planning` AND
  // `skill:rfc-authoring` — three concepts, six rows, and `deliveries: 2` apiece. His reading, and
  // it is the fix: "shouldn't it replace the existing one and start it over on its timer? It's just
  // going to be injected again."
  //
  // WHAT THE FOLD KEEPS AND WHY EACH ONE:
  //   runs       — EVERY owner, so "released when the LAST run closes" is readable from the row:
  //                one run closing drops its store row, the folded row survives on the other, and
  //                the row vanishes only when the last owner goes. Nothing extra is needed for that
  //                claim; it falls out of folding a per-run store.
  //   heldAt     — the EARLIEST. The first acquaintance keeps its date (RFC-099
  //                `c-a-second-meeting-never-erases-the-first`), so "held 2h" is how long this
  //                agent has had the concept and not how long its newest run has.
  //   pos        — the LATEST positioned. This is the clock §D means by "restarts its clock": the
  //                rot reading runs from the last DELIVERY, so a second collection restarting it is
  //                exactly what folding on the newest position does. Two different clocks, which is
  //                why heldAt going the other way is not a contradiction.
  //   deliveries — the SUM, because the budget really was spent that many times. Folding it to 1
  //                would hide the cost the fold exists to stop paying.
  //   weight     — the MAX, mirroring the per-via rule one level down: if one author says it rots
  //                fast, it rots fast.
  // THE KEY CARRIES THE AGENT. This fold exists to merge ONE agent's per-run rows (G-161 §1: the
  // same concept held by two of its own procedures is one row on one timer). Keyed on the address
  // alone it also merged ACROSS agents on any unfiltered read — two agents holding one concept
  // became a single row with the earliest heldAt, the SUMMED deliveries, and whichever `by` landed
  // first, which is two agents' context reported as one. The address is the concept; the owner is
  // the agent; the row is the pair.
  const foldHeld = (list) => {
    const by = new Map();
    for (const r of list) {
      const key = `${String(r.by == null ? "" : r.by).toLowerCase()}\u0000${r.address}`;
      const seen = by.get(key);
      if (!seen) {
        by.set(key, { ...r, runs: r.run ? [r.run] : [] });
        continue;
      }
      if (r.run && !seen.runs.includes(r.run)) seen.runs.push(r.run);
      if (r.heldAt && (!seen.heldAt || r.heldAt < seen.heldAt)) {
        seen.heldAt = r.heldAt;
        seen.heldForMs = r.heldForMs;
      }
      if (r.pos && (!seen.pos || (r.pos.at || 0) > (seen.pos.at || 0))) seen.pos = r.pos;
      seen.deliveries = (seen.deliveries || 0) + (r.deliveries || 0);
      if (r.weight !== null && (seen.weight === null || r.weight > seen.weight)) seen.weight = r.weight;
      for (const a of r.as || []) if (!seen.as.some((x) => x.via === a.via && x.relationship === a.relationship)) seen.as.push(a);
      // `run` stays the NEWEST owner rather than becoming a joined string: the window wants a list
      // it can render as it likes, and a scalar that has quietly become prose is the field every
      // reader downstream gets wrong once.
      if ((r.heldAt || 0) > (seen.heldAt || 0)) seen.run = r.run;
    }
    return [...by.values()];
  };
  return { held: foldHeld(held), reachable, absent };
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

// ── TOKENS SINCE — the third of the three raw facts, and the one that had no record until tonight ─
//
// `c-the-rows-show-both-layers` was approved naming three: when it entered, TOKENS SINCE, whether a
// re-dial refreshed it. Two shipped. The third had no instrument anywhere — the dial log carried
// `{id, scope, ts, by, how}`, and 101 compaction rows plus every tool/mcp/session row in the ledger
// carried no token position either. Filed as autobot G-122; **resolved** (`535851c`), and a dial now
// carries `contextTokens`, the same quantity the `usage` event publishes under that name.
//
// WHAT IS DERIVED HERE AND WHAT IS NOT. A dial's `contextTokens` is a POSITION — where the
// conversation stood when the concept entered. "Tokens since" is a DISTANCE, so it needs a second
// position, and this door reads files rather than live sessions: the newest position recorded for
// that agent is the most recent reading available. So the answer is "tokens since this dial, as of
// the newest reading on record" — which is named in `tokensSinceAsOf` rather than implied, because a
// distance measured to an unstated endpoint is a number his eye would trust more than it deserves.
//
// READ WITH `Number.isFinite`, NEVER TRUTHINESS — autobot flagged this writing the fix and it is the
// same trap `cost` sprang on three surfaces earlier tonight: `Number(null)` is `0`, so an ABSENT
// position starts passing for "right at the very start of the conversation". A zero is a real
// reading (the first turn) and must stay distinguishable from no reading at all.
//
// AND THERE IS A KNOWN HOLE, stated here rather than left for a reader to find as a bug: a RELEASE
// dial carries no position. `releaseRun` runs from the worklist close path, which holds no usage
// reader, so a `how: "held"` row legitimately has none. That is unknown-position, not zero, and the
// absence rides the row with its own reason.
// WAS THIS DIAL WRITTEN BY AN ARMED WRITER? — the per-row discriminator for "the record predates
// the fix", and it exists because autobot MEASURED something I had reasoned past.
//
// `session` (G-121) and `contextTokens` (G-122) landed 35 minutes apart and **arm on the same shell
// restart**, so there is no window in which one exists without the other: measured on the live log,
// 90 rows, zero carrying either. Therefore a row carrying `session` and no position CANNOT be a
// pre-fix row — it is a post-arm row whose reader had nothing to give.
//
// WHY A PER-ROW TEST BEATS THE GLOBAL ONE IT REPLACES: the old test was "does ANY dial for this
// agent carry a position", which is correct now and wrong the moment the shell restarts, because the
// log is then MIXED — old rows with neither field beside new rows with both. Every old row would
// have been told the post-arm reason, or every new row the pre-arm one, depending which way the
// global test fell. The row's own shape cannot be wrong that way.
//
// AND WHY `session` IS THE PROBE RATHER THAN THE POSITION — autobot's framing, and it is stronger
// than "the session is unconditional": THE TWO FIELDS FAIL IN OPPOSITE DIRECTIONS, so only one of
// them can carry this question at all. A position is legitimately absent on a correctly-armed row
// (no reader, or a compaction reset), which makes "no position" ambiguous between armed and pre-fix
// FOREVER. The session is absent only when the row predates the arming. Picking the field whose
// absence has exactly ONE cause is what makes a per-row test possible rather than merely preferable.
//
// ── THE PREDICATES ARE DELIBERATELY OPPOSITE, AND THAT IS A DECISION, NOT AN OVERSIGHT ───────────
//
// One line apart, this reads the session by TRUTHINESS and `tokenPos` reads the position by `in`.
// Unifying them either way breaks one of them, so the reasoning is written on BOTH or the pair reads
// as a thing nobody thought about — which is the state a well-meaning tidy-up arrives in. (autobot
// found the identical asymmetry in their own reader and documented it there for the same reason;
// mine had the position side carrying its reasoning and the session side carrying none.)
//
//   POSITION → `in` + typeof, because ZERO IS A REAL READING. `Number(null)` is 0, so truthiness
//   would turn a missing reading into "right at the start of the conversation".
//   SESSION  → truthiness, because it is the STRICTER predicate here. `logDial` writes
//   `...(session ? { session } : {})` (`concepts.cjs:583`), so the writer never emits an empty one —
//   which means the two agree on every row it produced and diverge only on a TORN row carrying
//   `session: null`. There, `in` would read "armed" and tell a pre-fix row the post-arm reason,
//   which is precisely the mislabelling this whole discriminator exists to prevent.
const hasSession = (r) => !!(r && r.session);

const tokenPos = (r) => {
  // `in` FIRST, then the raw value's own type — never `Number(v)`. `Number(null)` is 0 and passes
  // `isFinite`, so a key present and null would read as "the very start of the conversation", which
  // is the precise failure autobot named when they shipped the field and the precise failure `cost`
  // sprang on three surfaces earlier tonight. Only a real number counts; everything else is absent.
  if (!r || !Object.prototype.hasOwnProperty.call(r, "contextTokens")) return null;
  const v = r.contextTokens;
  return typeof v === "number" && Number.isFinite(v) ? v : null;
};

function touchedConcepts({ agent, since, now }) {
  const { rows, reachable, absent, torn } = readDials();
  const seen = new Map();
  // The newest token position recorded for THIS agent, across every dial read — the endpoint every
  // distance below is measured to. Computed over the same filtered rows so it can never be another
  // agent's reading.
  let newestPos = null;
  let newestPosAt = null;
  for (const r of rows) {
    if (agent && !sameAgent(r && r.by, agent)) continue;
    const pos = tokenPos(r);
    const at = Number(r && r.ts) || 0;
    if (pos === null) continue;
    if (newestPosAt === null || at >= newestPosAt) {
      newestPos = pos;
      newestPosAt = at;
    }
  }
  for (const r of rows) {
    const by = String((r && r.by) || "");
    const at = Number(r && r.ts) || 0;
    if (agent && !sameAgent(by, agent)) continue;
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
      // The LATEST dial's position wins, because the row's age is measured from its latest touch —
      // the same rule `at` already follows, so the two facts cannot disagree about which dial they
      // are describing.
      const p = tokenPos(r);
      if (p !== null && at >= prev.at) prev.contextTokens = p;
      else if (p !== null && prev.contextTokens === null) prev.contextTokens = p;
      // AND WHETHER THAT LATEST DIAL WAS WRITTEN BY AN ARMED WRITER AT ALL — see `sessioned` below.
      if (at >= prev.at) prev.sessioned = hasSession(r);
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
        contextTokens: tokenPos(r),
        sessioned: hasSession(r),
      });
    }
  }
  const touched = [...seen.values()]
    .map((r) => ({
      ...r,
      ageMs: r.at ? Math.max(0, now - r.at) : null,
      refreshed: r.dials > 1,
      // THE DISTANCE, or null. The REASON for a null is derived one level up, in `loadedRows`,
      // because telling the three absences apart needs the compaction marks and those are read
      // there — see `whyNoPosition` for which three and why the distinction is not cosmetic.
      tokensSince:
        r.contextTokens !== null && newestPos !== null ? Math.max(0, newestPos - r.contextTokens) : null,
    }))
    .sort((a, b) => b.at - a.at);
  return { touched, reachable, absent, torn, newestPos, newestPosAt };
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

// THE THREE FIELDS EVERY SKILL ROW GAINS — one definition, because two push sites build these rows
// and a field attached at one of them would make the panel's answer depend on which path a row took.
// `null` throughout when the ledger could not be read: `claimedOnly` must never read TRUE because
// nothing was readable, which would accuse every row at once.
// AND IT SHIPS THE INPUTS, NEVER THE VERDICT — `d1` / c-no-score-before-data, enforced by this door's
// own test, which caught the first version of these fields carrying a boolean named `stale`. The rule
// is the house doctrine: SURFACES READ STATE, THEY NEVER TESTIFY. So the row carries the two moments
// — when the copy was loaded, when the file was last written — and the window says what it sees. A
// duration between two recorded moments is a measurement and stays (`ageMs` already ships on the same
// rows for the same reason); a boolean verdict is a judgment and does not.
function loadFields(loads, name, now) {
  if (!loads) return { loadedAt: null, loadCalls: null, claimedOnly: null, behindMs: null, fileWrittenAt: null, loadAgeMs: null };
  const e = loads[name];
  if (!e || !e.at) {
    // THE CLAIM WITH NO EVIDENCE — a run under this skill, and the ledger never saw it load. This is
    // the state the door's old header made invisible, and it is not an accusation on its own: the
    // ledger retains 14 days, so a procedure loaded three weeks ago reads here exactly like one
    // never loaded. The surface shows the state; §8 is explicit that absence is NOT a trigger.
    return { loadedAt: null, loadCalls: 0, claimedOnly: true, behindMs: null, fileWrittenAt: null, loadAgeMs: null };
  }
  const mt = Number(e.mtime) || 0;
  return {
    loadedAt: e.at,
    loadCalls: e.calls,
    claimedOnly: false,
    loadAgeMs: Math.max(0, Number(now) - e.at),
    // THE FILE'S OWN MOMENT, shipped as itself: with both stamps on the row the window can say "the
    // file moved after this copy loaded" from what it reads, instead of being told.
    fileWrittenAt: mt || null,
    behindMs: mt ? Math.max(0, mt - e.at) : null,
  };
}

function touchedSkills({ agent, since, now, loads = null }) {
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
    if (agent && !sameAgent(slot, agent)) continue;
    const openedAt = openedAtOf(name);
    if (since && (openedAt || 0) < since) continue;
    const items = Array.isArray(run && run.items) ? run.items : [];
    // G-159 — WHERE THE WINDOW STOOD at the run's open and close, when the record carries the
    // stamps. The fraction is DERIVED from raw tokens/window here, never read off a stored
    // percentage — the same units trap the G-157 door dodged (a rounded pct is a hundred times
    // apart from a fraction, and somebody always trusts it). Absent, torn or windowless stamps
    // answer null, because absent is not zero: a null foot renders as born-on-now, a zero foot
    // claims the empty window.
    const fracOf = (stamp) => {
      if (!stamp || typeof stamp !== "object") return null;
      if (stamp.tokens === null || stamp.tokens === undefined) return null;
      const t = Number(stamp.tokens);
      const w = Number(stamp.window);
      if (!Number.isFinite(t) || t < 0 || !(w > 0)) return null;
      return { p: Math.min(1, t / w), at: Number.isFinite(Number(stamp.at)) ? Number(stamp.at) : null };
    };
    const openPos = fracOf(run && run.openPos);
    const closePos = fracOf(run && run.closePos);
    skills.push({
      kind: "skill",
      name: source.slice("skill:".length),
      source,
      run: name.replace(/^run-|\.json$/g, ""),
      by: slot,
      session: session || null,
      // The birth position rides as `pos` — the same field a held row's ledger position wears, so
      // the chart's one foot-reader places both without a second path. The close rides beside it.
      pos: openPos ? { p: openPos.p, at: openPos.at } : null,
      closeP: closePos ? closePos.p : null,
      openedAt,
      updatedAt: Number(run && run.updatedAt) || null,
      ageMs: openedAt ? Math.max(0, now - openedAt) : null,
      // A RUN'S PROGRESS IS A RAW FACT ABOUT THE ABSORPTION, not a staleness score: a skill whose
      // run is still open is a procedure still being followed, which is a different kind of loaded
      // than one that closed an hour ago.
      done: items.filter((i) => i && i.state === "done").length,
      total: items.length,
      open: items.length > 0 && items.some((i) => i && i.state !== "done"),
      // ABANDONED IS NOT OPEN, and the door has to say so or the surface lies: `open` here is
      // only "not all done", so a run abandoned 22 days ago read "open — still being walked"
      // forever (measured on the owner's own window, 2026-12-26 — the only skill row his band
      // could show was exactly that). The declaration's own grammar is the chaser's: the status
      // text starts with the word.
      abandoned: !!(run && run.status && typeof run.status === "object" && /^\s*abandoned/i.test(String(run.status.text || ""))),
      // RFC-102 §8 — the EVIDENCE beside the testimony. See readSkillLoads: the run is the agent's
      // own typed claim that a procedure is being followed; these three say whether the skill was
      // ever actually loaded, how long ago, and whether its file has moved since.
      ...loadFields(loads, source.slice("skill:".length), now),
    });
  }
  // ── THE CLOSES SIDECAR — a pruned run's close still answers ────────────────────────────────────
  // Retention prunes a closed run's FILE while the chore sidecar (`.chore-closes.json`, shape
  // `{source: {slot: [closeMs…]}}`) keeps every close. Without this read a closed skill run
  // VANISHES from the band the day retention sweeps it — finished work rendering as work that never
  // happened, which is how the band answered with one 22-day-old abandoned row as its whole
  // history (his report, 2026-12-26: "why aren't the loaded skills showing properly").
  //
  // ONE CLOSE, ONE ROW. A close whose run file still exists is already a row above, so it is
  // matched and skipped: the all-done write IS the close, so a surviving closed run's `updatedAt`
  // sits within seconds of its sidecar entry. Matched per (source, slot) — a tolerance match
  // against the whole set would let one skill's close hide another's. The leftovers become rows
  // that say exactly what survives — the source, the slot, the moment — and nothing else: no
  // invented steps, no position, `pruned: true` so the surface can say why the row is thin.
  let closes = {};
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(WORKLISTS(), ".chore-closes.json"), "utf8"));
    if (raw && typeof raw === "object" && !Array.isArray(raw)) closes = raw;
  } catch {
    closes = {}; // no sidecar is no history, not an error — the files above still answer
  }
  const CLOSE_TOL = 90 * 1000;
  const closedAtOf = new Map(); // "source|slot" → [updatedAt of surviving closed runs]
  for (const s of skills) {
    if (s.open || s.abandoned || !s.updatedAt) continue;
    const k = `${s.source}|${s.by}`;
    if (!closedAtOf.has(k)) closedAtOf.set(k, []);
    closedAtOf.get(k).push(s.updatedAt);
  }
  for (const [source, bySlot] of Object.entries(closes)) {
    if (!source.startsWith("skill:")) continue;
    for (const [slot, times] of Object.entries(bySlot && typeof bySlot === "object" ? bySlot : {})) {
      if (agent && !sameAgent(slot, agent)) continue;
      const survivors = closedAtOf.get(`${source}|${slot}`) || [];
      for (const t of Array.isArray(times) ? times : []) {
        const ms = Number(t);
        if (!Number.isFinite(ms) || ms <= 0) continue;
        if (since && ms < since) continue;
        if (survivors.some((u) => Math.abs(u - ms) <= CLOSE_TOL)) continue;
        skills.push({
          kind: "skill",
          ...loadFields(loads, source.slice("skill:".length), now),
          name: source.slice("skill:".length),
          source,
          run: null,
          by: slot,
          session: null,
          pos: null,
          closeP: null,
          openedAt: null,
          updatedAt: ms,
          ageMs: null,
          done: 0,
          total: 0,
          open: false,
          abandoned: false,
          pruned: true,
          closedAt: ms,
        });
      }
    }
  }
  skills.sort((a, b) => (b.openedAt || b.closedAt || 0) - (a.openedAt || a.closedAt || 0));

  // ── ONE LIVE ROW PER SKILL, A SHORT GREYED TAIL, AND THE REST OFF THE PAGE — RFC-102 §E ────────
  //
  // THIS PANEL ANSWERS WHAT IS LOADED, WHICH IS A QUESTION ABOUT THE PRESENT. A row per historical
  // invocation answers a question nobody asked and buries the few live ones under hundreds of dead
  // ones: measured 2026-12-27, 240 rows, nearly all reading `lost`. His words — "they should be
  // updating their row, there shouldn't be multiple rows with the same skill. I'm not tracking
  // skill calls here" — and "don't fucking flood the page with old shit."
  //
  // HISTORY IS BOUNDED, NOT DELETED. A greyed row or two behind the live one reads as a procedure
  // that has been here before; a hundred of them is the same information with the page buried under
  // it. So the tail is capped per skill and the rest falls off — nothing archived, nothing
  // paginated, no control added to hide them, because a list nobody scrolls to the bottom of has
  // already failed at being readable at a glance.
  //
  // AND WHAT FELL OFF IS COUNTED, because a log that omits is a log that lies. The door reports
  // `dropped` per skill and in total; a surface that draws the rows without saying how many it is
  // not drawing would be the same silent truncation this fold exists to replace.
  //
  // THE LIVE ROW IS THE LATEST RUN, NOT THE OPEN ONE. An open run is usually the newest and will
  // usually win on its own, but picking "the open one" would make a skill whose run was abandoned
  // last week outrank the one walked this morning — which is exactly the row that was wrong on his
  // window (a 22-day-old abandoned run standing as a skill's whole history).
  const TAIL = 2;
  const perSkill = new Map();
  const kept = [];
  let dropped = 0;
  for (const s of skills) {
    const k = `${s.source}|${s.by}`;
    const n = perSkill.get(k) || 0;
    perSkill.set(k, n + 1);
    if (n === 0) kept.push({ ...s, live: true, behind: 0 });
    else if (n <= TAIL) kept.push({ ...s, live: false, behind: n });
    else dropped += 1;
  }
  // Per-skill drop counts ride on the LIVE row, so the surface can say "and 37 older runs" where
  // the reader is already looking rather than in a footer about the panel as a whole.
  const droppedOf = new Map();
  for (const [k, n] of perSkill) droppedOf.set(k, Math.max(0, n - 1 - TAIL));
  for (const row of kept) if (row.live) row.dropped = droppedOf.get(`${row.source}|${row.by}`) || 0;

  // `all` IS THE PRE-FOLD POPULATION, handed back so a census can be counted over what EXISTS
  // rather than over what is drawn. Without it the only countable set is `kept`, and any field
  // derived from `kept` silently becomes a statement about twelve rows instead of eight hundred.
  return { skills: kept, all: skills, reachable: true, absent: false, dropped };
}

// ── the cliff · compaction marks ───────────────────────────────────────────────────────────────
// RFC-097 slice 3, and the one DERIVED mark `d1` permits beside the raw facts: a compaction greys
// every touched-not-held row at that moment, because that is the moment the conversation holding
// them was replaced by a summary of itself. The grey rows are what the compaction COST, and they
// are the returning agent's own re-dial list rendered as state.
//
// WHERE THE RECORD IS, AND THE WRONG PLACE I LOOKED FIRST. `~/.autobot/compaction.json` is SETTINGS
// — `{on, softPct, hardPct, …}` — and finding no events in it is what made me report this slice
// blocked on an absence. The record is the call LEDGER, one row per compaction per agent per
// session, written by `ledger.cjs:106`.
//
// RETENTION IS 14 DAYS, SO "NO COMPACTION" HAS TWO MEANINGS AND THIS DOOR REFUSES TO FLATTEN THEM.
// A swept day is gone, so an agent that last compacted three weeks ago reads exactly like one that
// has never compacted. `trackedSince` — the oldest ledger day still on disk — is what lets a reader
// tell those apart, and it rides the answer for that reason alone. The ledger's own sweeper takes
// the same position (`"dropping a whole day is honest in a way that truncating a file is not"`).
const LEDGER_FILE = /^calls-(\d{4}-\d{2}-\d{2})\.jsonl$/;

// ── RFC-102 §8 · WAS THE SKILL LOADED, OR ONLY CLAIMED? ───────────────────────────────────────────
//
// THIS DOOR'S OWN HEADER WAS THE DEFECT. It says the runs are the instrument — *the runs, whose
// `source: "skill:<name>"` IS the record of a skill taken up* — and that sentence is testimony, not
// evidence: an agent that writes `source: "skill:rfc-execution"` without ever invoking the skill
// draws a row here saying it loaded one.
//
// THE REAL INSTRUMENT WAS ALREADY BEING WRITTEN AND NOTHING READ IT. autobot's `ledger.cjs`
// classifies the `Skill` tool call and records the skill BY NAME, per agent, with a timestamp — and
// its own comment says *a skill that never fires looks exactly like a skill that was never needed;
// this is the only place the difference becomes visible*. Two files in one system, opposite answers
// about where the truth lives. This reads the one that is evidence.
//
// TWO FACTS, DRAWN SEPARATELY. A run under `skill:<name>` says a PROCEDURE IS BEING FOLLOWED; a
// ledger row says a skill was LOADED. Conflated, the weaker one becomes invisible — so each row now
// carries both, and `claimedOnly` is the case where a run claims a procedure the ledger never saw.
//
// AND THE SHARP CASE IS STALENESS, NOT ABSENCE: `behindMs` is how long after the load the skill's
// FILE was written. That is the reading that separates *followed from a copy that has since been
// countermanded* from *followed from a copy that is merely old* — three states where the panel
// previously had one. `null`, never 0, when either end is unknown: "not behind" and "cannot tell"
// are different answers.
const SKILL_DIRS = () => [
  process.env.AUTOBOT_SKILLS_DIR || path.join(os.homedir(), ".claude", "skills"),
];

function readSkillLoads({ agent }) {
  let names;
  try {
    names = fs.readdirSync(LEDGER()).filter((n) => LEDGER_FILE.test(n)).sort();
  } catch (e) {
    return { loads: {}, reachable: !!(e && e.code === "ENOENT"), absent: !!(e && e.code === "ENOENT") };
  }
  const loads = {};
  for (const name of names) {
    let text;
    try {
      text = fs.readFileSync(path.join(LEDGER(), name), "utf8");
    } catch {
      continue; // one unreadable day is not an unreadable ledger
    }
    for (const line of text.split("\n")) {
      const t = line.trim();
      if (!t) continue;
      // The same cheap prefilter readCompactions uses, and for the same measured reason: these files
      // carry tens of thousands of rows and a polled surface pays the parse on every tick.
      if (t.indexOf('"kind":"skill"') === -1) continue;
      let o;
      try { o = JSON.parse(t); } catch { continue; }
      if (!o || o.kind !== "skill" || !o.name || o.name === "?") continue;
      if (agent && !sameAgent(o.agent, agent)) continue;
      const at = Number(o.ts) || 0;
      const e = loads[o.name] || { at: 0, calls: 0 };
      e.calls += 1;
      if (at > e.at) e.at = at;
      loads[o.name] = e;
    }
  }
  // THE FILE'S OWN CLOCK, read once per skill the ledger actually saw rather than per row. Absent
  // rather than 0 when the file cannot be found — a skill resolving somewhere this hub cannot see is
  // "cannot tell", and writing 0 would make every such row read as freshly loaded.
  for (const [name, e] of Object.entries(loads)) {
    e.mtime = null;
    for (const dir of SKILL_DIRS()) {
      try {
        e.mtime = Math.floor(fs.statSync(path.join(dir, name, "SKILL.md")).mtimeMs);
        break;
      } catch {}
    }
  }
  return { loads, reachable: true, absent: false };
}

function readCompactions({ agent }) {
  let names;
  try {
    names = fs.readdirSync(LEDGER()).filter((n) => LEDGER_FILE.test(n)).sort();
  } catch (e) {
    return { marks: [], reachable: !!(e && e.code === "ENOENT"), absent: !!(e && e.code === "ENOENT"), trackedSince: null };
  }
  // AN EMPTY LOG DIRECTORY IS READABLE AND EMPTY, not unreadable — the same distinction the three
  // records above draw, and the one a surface most often gets wrong.
  const trackedSince = names.length ? LEDGER_FILE.exec(names[0])[1] : null;
  const marks = [];
  for (const name of names) {
    let text;
    try {
      text = fs.readFileSync(path.join(LEDGER(), name), "utf8");
    } catch {
      continue; // one unreadable day is not an unreadable ledger
    }
    for (const line of text.split("\n")) {
      const t = line.trim();
      if (!t) continue;
      // CHEAP PREFILTER BEFORE THE PARSE. These files hold tens of thousands of rows (33674 tool
      // rows against 99 compactions in one retained window), and parsing every one of them to find
      // under a hundred is the kind of cost a polled surface pays on every tick.
      if (t.indexOf('"kind":"compaction"') === -1) continue;
      let o;
      try {
        o = JSON.parse(t);
      } catch {
        continue;
      }
      if (!o || o.kind !== "compaction") continue;
      if (agent && !sameAgent(o.agent, agent)) continue;
      marks.push({
        at: Number(o.ts) || 0,
        agent: o.agent || null,
        project: o.project || null,
        session: o.session || null,
        // G-119 RESOLVED — autobot now spreads these CONDITIONALLY, so their absence on a row is
        // meaningful rather than a gap: a row written before the fix has no keys at all, and a
        // compaction whose event carried nothing writes no nulls. Reading them with `in` rather
        // than a truthiness check keeps a genuine 0 from reading as "not recorded".
        trigger: o.trigger || null,
        preTokens: "preTokens" in o ? Number(o.preTokens) : null,
        postTokens: "postTokens" in o ? Number(o.postTokens) : null,
      });
    }
  }
  marks.sort((a, b) => a.at - b.at);
  return { marks, reachable: true, absent: false, trackedSince };
}

// WHAT THE CLIFF CAN AND CANNOT SAY, stated here because the limitation is structural and a reader
// of the surface would otherwise assume precision the records cannot give:
//
//   IT CAN say when this AGENT last compacted, exactly — the row carries `ts` and `session`.
//   IT CANNOT attribute a dialed concept to a session. The dial log is `{id, scope, ts, by, how}`
//     and carries no session, so an agent running two sessions at once would have rows from one
//     greyed by the other's compaction. The answer carries the mark's own `session` so a reader can
//     see which conversation it came from, and that is the whole of the honesty available here.
//   IT CANNOT say what the compaction COST in tokens. The event declares `preTokens`/`postTokens`,
//     autobot's live feed reads them, and the durable row discards them — filed as autobot G-119.
//     `cost` is therefore `null` WITH a reason rather than absent, because a missing key reads as
//     "this door does not do that" and the truth is "the record does not carry it".
function cliffOf({ agent, now }) {
  const { marks, reachable, absent, trackedSince } = readCompactions({ agent });
  const last = marks.length ? marks[marks.length - 1] : null;
  return {
    cliff: {
      at: last ? last.at : null,
      session: last ? last.session : null,
      agent: last ? last.agent : null,
      agoMs: last ? Math.max(0, now - last.at) : null,
      count: marks.length,
      // The retained window, so "none" is readable as "none SINCE this date" rather than "never".
      trackedSince,
      // WHAT THE COMPACTION COST, now that the record can say it. autobot G-119 was filed from this
      // very surface and resolved the same day, so the row carries `trigger`, `preTokens` and
      // `postTokens` — and the cliff stops being a moment with an unanswerable price.
      //
      // `freed` IS ARITHMETIC AND IS LABELLED AS SUCH by living beside its two inputs rather than
      // replacing them: a reader who distrusts the subtraction can do it themselves, which is the
      // same bargain `heldForMs` makes beside `heldAt`.
      cost:
        last && Number.isFinite(last.preTokens) && Number.isFinite(last.postTokens)
          ? { preTokens: last.preTokens, postTokens: last.postTokens, freed: last.preTokens - last.postTokens, trigger: last.trigger }
          : null,
      // AND THE ABSENCE IS NOW A DIFFERENT ABSENCE, which is why this string changed rather than
      // being deleted. It no longer means "the record cannot carry this"; it means THIS row does
      // not, and there are two honest reasons — the row predates G-119's fix (autobot's electron/
      // is cached in the running shell, so rows only gain the fields after a restart), or the event
      // genuinely arrived without them. A surface saying "unavailable" where the real answer is
      // "not yet, on this row" would be stale rather than wrong, which is worse.
      costAbsent:
        last && !Number.isFinite(last.postTokens)
          ? "this compaction row carries no token counts — it predates autobot G-119's fix, or its event arrived without them"
          : null,
    },
    reachable,
    absent,
  };
}

// ── the window — thresholds are CONFIG, position is a MEASUREMENT nothing durable records yet ────
//
// His axis (2026-12-26): the chart's percent is REAL percent of the agent's context window, and THE
// CLIFF is that agent's auto-compaction line. The thresholds genuinely exist on disk —
// `~/.autobot/compaction.json` globally (`softPct`/`hardPct`), overridden per agent at
// `def.compaction` on `~/.autobot/agents/<slot>.json` (read at `def.compaction`, NEVER top-level —
// note wyce: the file is `{id, name, def:{…}}`, and a top-level read answers "nobody has one" for
// every agent). The soft line is where compaction is SUPPOSED to fire; the hard line is the forced
// valve — the gap between them is exactly his "sometimes the compaction goes past it".
//
// `p` — where now sits in the window — stays null HERE ON PURPOSE: the live fill lives in autobot's
// session memory (`lastCtxSnapshot`) and nothing durable records it, so a number in this field would
// be testimony. The surface's dial stands in and locks the day this ships one.
function windowOf({ agent }) {
  const out = { p: null, softPct: null, hardPct: null, reachable: true, absent: false, override: "none" };
  try {
    if (!fs.existsSync(COMPACTION())) out.absent = true;
    else {
      const g = JSON.parse(fs.readFileSync(COMPACTION(), "utf8"));
      // `typeof` and not truthiness — a threshold of 0 would be a real (if absurd) config, and
      // `Number(undefined)` is NaN while `Number(null)` is 0, the usual trap.
      if (typeof g.softPct === "number" && Number.isFinite(g.softPct)) out.softPct = g.softPct;
      if (typeof g.hardPct === "number" && Number.isFinite(g.hardPct)) out.hardPct = g.hardPct;
    }
  } catch {
    out.reachable = false;
  }
  if (agent) {
    try {
      const f = path.join(AGENTS_DIR(), `${agent}.json`);
      if (fs.existsSync(f)) {
        const a = JSON.parse(fs.readFileSync(f, "utf8"));
        const c = a && a.def && a.def.compaction;
        if (c && typeof c.softPct === "number" && Number.isFinite(c.softPct)) {
          out.softPct = c.softPct;
          out.override = "applied";
        }
        if (c && typeof c.hardPct === "number" && Number.isFinite(c.hardPct)) {
          out.hardPct = c.hardPct;
          out.override = "applied";
        }
      }
    } catch {
      // An unreadable override is SAID, because the global standing in for it silently is the
      // surface reporting a line the agent's own file may contradict.
      out.override = "unreadable";
    }
  }
  return out;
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
  // RFC-102 §8 — read ONCE and handed down, rather than per row: the ledger is tens of thousands of
  // lines and this surface is polled.
  const skillLoads = readSkillLoads({ agent: slot });
  // ABSENT IS NOT EMPTY HERE, and this door's siblings draw that line the other way for a reason that
  // does not hold for §8. For the compaction marks, a missing log directory honestly means "nothing
  // has ever compacted on this machine". For a LOAD it means no such thing: the absence of the
  // instrument is not evidence about the agent, and treating `{}` as a real reading would mark every
  // row `claimedOnly: true` — accusing every procedure at once on the strength of a missing folder.
  // So both absent AND unreadable hand down null, which the row renders as "unknown".
  // Caught by its own test the moment that test stopped passing vacuously.
  const s = touchedSkills({
    agent: slot,
    since: floor,
    now,
    loads: skillLoads.reachable && !skillLoads.absent ? skillLoads.loads : null,
  });
  const k = cliffOf({ agent: slot, now });

  // THE HELD SET IS SUBTRACTED FROM TOUCHED, because a concept is in one group or the other and
  // never both: holding is how a dial survives a compaction, so a row appearing twice would make
  // the two layers read as additive when the whole point is that they are alternatives.
  const heldKeys = new Set(h.held.map((r) => `${r.scope}/${r.id}`));
  const touchedLive = c.touched.filter((r) => !heldKeys.has(`${r.scope}/${r.id}`));

  // THE CLIFF MARKS THE TOUCHED ROWS AND NEVER THE HELD ONES, and that asymmetry IS the feature
  // rather than an omission: holding is precisely how a dial survives a compaction, so a `lost`
  // field on a held row could only ever be false and would invite the question it answers. A held
  // row has no such field, deliberately.
  //
  // A SKILL IS LOST THE SAME WAY ITS CONCEPTS ARE, even when its run is still open — the run RECORD
  // survives (that is what makes a procedure resumable) while the skill's BODY was prose in a
  // conversation that no longer exists. `context-retrieval` says exactly this to a returning agent:
  // reread the skills you were using, off disk, because the summary is a paraphrase of them. So the
  // row greys on its open moment and its `open`/`done`/`total` keep saying the list is still there.
  const edge = k.cliff.at;

  // ── WHY A ROW HAS NO DISTANCE — THREE ABSENCES, NOT ONE, AND ONLY ONE IS TRANSIENT ──────────────
  //
  // A null position has three causes upstream and they are NOT the same debt. autobot named all
  // three off their own source when they corrected their G-122 proof, and the third is the one that
  // matters most on THIS surface:
  //
  //   1. NO POSITIONED DIAL ANYWHERE — the record predates the fix arming. The whole left edge.
  //   2. NO READER, OR A READER THAT HAS NOT READ — `context.cjs:1235` hands `() => null` to an
  //      identity with no reader, `sessions.cjs:3932` answers null before a session's first usage
  //      snapshot, and a release dial writes from the worklist close path which holds no reader at
  //      all. Permanent for that row.
  //   3. A COMPACTION RESET IT, AND IT SELF-HEALS. `sessions.cjs:3187`, the `compact_boundary`
  //      branch: `s.lastCtxSnapshot = cm.postTokens ?? cm.post_tokens ?? null`, the code's own
  //      comment saying "null means no snapshot yet". So a session reporting a finite position for
  //      an hour reverts to null the instant it compacts, and any dial before the next assistant
  //      message carries none.
  //
  // WHY THIS SURFACE CANNOT LUMP THE THIRD IN WITH THE OTHERS: case 3 happens at exactly the moment
  // the cliff greys the rows. The grey IS the re-dial list, so the rows a returning agent is about
  // to act on are precisely the ones whose distance went missing — and a reader told "this predates
  // the fix" about a row from twenty minutes ago would reasonably conclude the surface is broken.
  // It is not: the position is transiently unknown and the next turn restores it.
  //
  // AND THE RECORD CANNOT TELL 2 FROM 3 BY ITSELF — both write an absent position. What separates
  // them is TIME, and this door already reads the compaction marks: a dial at or after the agent's
  // latest compaction is inside the reset window. That is why this is derived here and not upstairs.
  const whyNoPosition = (at, sessioned) => {
    // CASE 1, now read off the ROW rather than off the whole log — see `hasSession`.
    if (!sessioned)
      return "this dial predates the fix: it carries neither a session nor a token position, and autobot ships both on the same shell restart — so a row with neither was written by the pre-restart writer";
    if (edge && (at || 0) >= edge)
      return "transient: a compaction resets the session's token snapshot to null and the next assistant message restores it, so this dial landed inside that window — the position is unknown rather than missing, and it is the same boundary that greyed the rows below";
    return "this dial carries no token position: a release writes from the worklist close path, which holds no usage reader, or the reader had not read yet when it was written";
  };

  const mark = (r, at) => ({
    ...r,
    lost: edge ? (at || 0) < edge : false,
    // Only touched CONCEPT rows carry a position at all, so only they owe a reason. A skill row has
    // no `tokensSince` key and must not grow an explanation for a field it does not have.
    ...(Object.prototype.hasOwnProperty.call(r, "tokensSince")
      ? { tokensSinceAbsent: r.tokensSince === null ? whyNoPosition(at, r.sessioned) : null }
      : {}),
  });
  // ── THE TOUCHED BAND IS THE TAIL, AND A TAIL IS SHORT — RFC-102 §E ─────────────────────────────
  //
  // THE TWO BANDS ALREADY ARE THE SHAPE §E ASKS FOR. `touchedLive` excludes everything currently
  // held, so the held band is what is STANDING and this one is only ever concepts that were dialed
  // and let go. That makes it the greyed tail by construction, and the rule reduces to one thing:
  // keep the newest, declare what fell off. There is no live-or-not judgment to make about a dial —
  // which is the question that looked open from the claim's wording and dissolves on reading what
  // the bands hold.
  //
  // MEASURED 2026-12-27 off the restarted door: 143 rows. His words are "don't fucking flood the
  // page with old shit" and "readable at a glance", and 143 is past glanceable by an order of
  // magnitude.
  //
  // THE CAP IS A NUMBER AND SOMEBODY HAS TO CHOOSE IT. Twelve: enough that a working session's
  // concepts are all there, few enough to read without scrolling past the band to reach the one
  // below. It is not tunable and there is no control to press — a control to un-hide them is the
  // thing §E rules out, and `since` already widens the whole read deliberately.
  //
  // SAFE TO SLICE because `c.touched` is sorted by `at` descending where it is built, so the cap
  // takes the NEWEST and not an arbitrary twelve. A cap over an unsorted list would be a different
  // feature wearing this one's name.
  const TOUCHED_TAIL = 12;
  const touchedDropped = Math.max(0, touchedLive.length - TOUCHED_TAIL);
  // MARKED FIRST, SLICED SECOND. The cliff mark is what makes a row `lost`, and the census below
  // counts the lost ones — so marking after the slice would make that count a statement about the
  // twelve rows drawn instead of the whole population. Same shape as the `alsoHeld` bug this cap
  // introduced an hour earlier, one field over, and I did not check for it the first time.
  const touchedAll = touchedLive.map((r) => mark(r, r.at));
  const touched = touchedAll.slice(0, TOUCHED_TAIL);
  const skills = s.skills.map((r) => mark(r, r.openedAt));
  const skillsAll = (s.all || s.skills).map((r) => mark(r, r.openedAt));

  return {
    agent: slot,
    since: floor || null,
    now,
    held: h.held,
    touched,
    skills,
    cliff: k.cliff,
    counts: {
      held: h.held.length,
      touched: touched.length,
      skills: skills.length,
      // HOW MANY DIALED CONCEPTS ARE ALSO HELD — derived from the HELD FILTER and not from the
      // drawn length. It used to read `c.touched.length - touched.length`, which was the same
      // number right up until the tail above started capping the band: with 15 dials, one of them
      // held and 12 drawn, it answered 3. A census field computed off a length that something else
      // later started trimming is the quietest kind of wrong — nothing throws and the number stays
      // plausible. Caught by the guard asserting a held concept is not in the tail at all.
      alsoHeld: c.touched.length - touchedLive.length,
      tornDialLines: c.torn,
      // WHAT THE COMPACTION COST, AS A COUNT — the number the grey is there to make visible, said
      // out loud so a reader does not have to count rows to get it. Zero is a real answer and prints
      // as one; the ZERO CASE is also the honest answer for an agent with no cliff at all, which is
      // why `cliff.at` is what distinguishes them and not this number.
      // COUNTED OVER THE WHOLE POPULATION, NEVER OVER THE ROWS DRAWN. This is the number the grey
      // exists to make visible — what the last compaction cost — and both bands now bound what they
      // draw, so counting the drawn rows would report a fraction of the cost as the cost. Measured
      // 2026-12-27 before the fix: it shipped 205 while 131 dropped touched rows and 665 dropped
      // skill rows were not examined at all. `counts.touched` and `counts.skills` stay the DRAWN
      // numbers, deliberately, so the census cannot disagree with the bands under it; `lost` is the
      // one field that is about the world rather than about the page, and it says so here.
      lost: touchedAll.filter((r) => r.lost).length + skillsAll.filter((r) => r.lost).length,
      // WHAT THE SKILLS FOLD LEFT OFF THE PAGE — RFC-102 §E. The panel draws one live row per skill
      // with a short greyed tail; everything older falls off, and this is the number that stops the
      // fall-off being a silent truncation. A page that quietly showed 12 of 240 would read as
      // "twelve runs" to the only person who could tell it was wrong.
      skillRunsDropped: s.dropped || 0,
      // AND WHAT THE TOUCHED TAIL LEFT OFF — the same bargain, for the same reason: a band that
      // quietly drew 12 of 143 would read as "twelve concepts" to the only person who could tell it
      // was wrong. `counts.touched` stays the number of rows DRAWN so the census cannot disagree
      // with the band under it, and this is the number that says the census is a slice.
      touchedDropped,
    },
    // THE ENDPOINT EVERY `tokensSince` IS MEASURED TO, named rather than implied. A distance with an
    // unstated endpoint is a number his eye would trust more than it deserves, and this door reads
    // FILES: the newest position on record is the most recent reading available to it, not a live
    // one. `null` here is why every row's `tokensSince` is null too, and the rows carry their own
    // reason so a surface never has to reach up here to explain itself.
    tokensSinceAsOf:
      c.newestPos === null
        ? null
        : { position: c.newestPos, at: c.newestPosAt, source: "the newest token position on record for this agent" },
    // THE WINDOW — the agent's own auto-compaction thresholds (config, real) and the position
    // G-156's acceptance measured on disk: the delivery ledger's own `p`, derived here because
    // this door already opens that file. The newest POSITIONED delivery across the agent's held
    // rows — never `|| 0`, because 97.7% of live entries are honestly null (the nudge moment
    // holds no usage reader) and a coerced null reads as an empty window on a nearly-full one.
    // `pAt`/`pMoment` ship beside it from the first line: the figure is only as fresh as the
    // agent's last positioned delivery, and a reader that cannot judge that is the hand dial
    // back again, invisible this time. An agent holding nothing ships no `p` at all — absent,
    // not zero, said rather than smoothed.
    window: (() => {
      const w = windowOf({ agent: slot });
      let newest = null;
      // Per AGENT only — with no slot the held rows span every agent, and "the newest reading
      // across everybody" is a position of nobody's window.
      for (const row of slot ? h.held : []) if (row.pos && (newest === null || row.pos.at >= newest.at)) newest = row.pos;
      // THE WINDOW FILE — G-157's writer: `<slot>.window.json` beside the agent definition,
      // overwritten on every usage event, `{tokens, window, at}`. Whichever reading is NEWER wins —
      // the file while a session is speaking, the ledger when only deliveries exist — because the
      // ledger alone is NON-MONOTONE: a closing run deletes its rows' deliveries, so the figure
      // regressed 24% → 4% at the exact moment work finished (measured 2026-12-26, his window).
      // THE UNITS TRAP, autobot's own catch: the file's `pct` is a ROUNDED INTEGER while `p` is a
      // fraction — a hundred times apart in this very code path — so the fraction is DERIVED from
      // tokens/window and `pct` is never read. Zero tokens is a REAL reading (a fresh window);
      // an absent, torn, or windowless file says nothing and the ledger answers, absence absent.
      if (slot) {
        try {
          const raw = JSON.parse(fs.readFileSync(path.join(AGENTS_DIR(), `${slot}.window.json`), "utf8"));
          const has = (v) => v !== null && v !== undefined && Number.isFinite(Number(v));
          const t = raw && has(raw.tokens) ? Number(raw.tokens) : null;
          const win = raw && has(raw.window) ? Number(raw.window) : null;
          const at = raw && has(raw.at) ? Number(raw.at) : null;
          if (t !== null && t >= 0 && win !== null && win > 0 && at !== null && (newest === null || at >= newest.at))
            // THE RAW COUNTS RIDE ALONG, not only the fraction derived from them (RFC-102 §B). The
            // rail draws tokens where the λ dial used to sit, and a surface cannot un-derive a
            // fraction back into a count — `p` alone cannot say 40,817 of 200,000. Carried only on
            // the usage reading, because the ledger's positioned deliveries genuinely have no token
            // figure behind them: absent stays absent rather than being invented from p.
            newest = { p: Math.min(1, t / win), at, moment: "usage", tokens: t, window: win };
        } catch {
          /* no file, or a torn one — the record said nothing; the ledger answers */
        }
      }
      if (newest) {
        w.p = newest.p;
        w.pAt = newest.at;
        w.pMoment = newest.moment;
        w.pTokens = newest.tokens !== undefined ? newest.tokens : null;
        w.pWindow = newest.window !== undefined ? newest.window : null;
        w.pSource =
          newest.moment === "usage"
            ? "the agent's own window file — stamped on every usage event (G-157), fraction derived from tokens/window"
            : "the agent's own delivery ledger — the newest positioned delivery on its held rows";
      }
      return w;
    })(),
    sources: {
      holds: { file: HOLDS(), reachable: h.reachable, absent: h.absent },
      dials: { file: DIALS(), reachable: c.reachable, absent: c.absent, torn: c.torn },
      runs: { dir: WORKLISTS(), reachable: s.reachable, absent: s.absent },
      compactions: { dir: LEDGER(), reachable: k.reachable, absent: k.absent },
    },
    // NO DERIVED STALENESS SCORE — `d1` and `c-no-score-before-data`. The row carries when it
    // entered, how long ago that was, and whether a re-dial refreshed it. A number his eye would
    // trust needs a curve, and the curve needs the data this very surface is the first to produce.
    score: null,
  };
}

module.exports = {
  loadedRows,
  openedAtOf,
  readCompactions,
  cliffOf,
  windowOf,
  RUN_FILE,
  LEDGER_FILE,
  files: { HOLDS, DIALS, WORKLISTS, LEDGER, COMPACTION, AGENTS_DIR },
};
