// THE CONCEPT REGISTRY, READ-ONLY — RFC-097's data door, and the same contract
// `documentsRegistry.js` follows one file over: the shell owns `~/.autobot/context/concepts.json`
// (its indexer writes every row, its gate decides what may enter), and the hub only ever ASKS.
// Nothing here writes, and RFC-097's own "what this does NOT add" makes that binding: both of its
// surfaces are readers.
//
// WHY A DOOR AT ALL, when the shell already holds the file: the window is a browser. It cannot
// read a path. Without this, three subagents building three variations of the concepts browser
// each invent their own way to reach the data — which is the failure that produced three
// variations of one card and no agreement about what they were even drawing.
//
// Read UNCACHED every time, for the reason the documents registry gives: the file is small, a
// stale copy is how an edited registry stops taking effect with nobody able to work out why, and
// the gate writes to it continuously now that it is armed.
//
// NO FILE, UNREADABLE FILE, OR JUNK IS AN EMPTY ANSWER, NEVER A THROWN ONE — a hub running where
// no shell has ever lived must behave exactly as it does today. But empty says WHICH kind of empty
// it is (`reachable`), because "nothing is registered" and "I could not read the registry" are
// different facts and a browser that renders them identically is lying about one of them.
const fs = require("fs");
const path = require("path");
const os = require("os");

const FILE = () =>
  process.env.AUTOBOT_CONCEPTS ||
  path.join(process.env.AUTOBOT_CONTEXT_DIR || path.join(os.homedir(), ".autobot", "context"), "concepts.json");

function read() {
  try {
    const raw = JSON.parse(fs.readFileSync(FILE(), "utf8"));
    const rows = Array.isArray(raw) ? raw : Array.isArray(raw && raw.concepts) ? raw.concepts : [];
    return { rows, reachable: true };
  } catch {
    return { rows: [], reachable: false };
  }
}

// THE WHOLE FIELD SET TRAVELS, and that is the point of this door rather than a convenience.
// Measured on the live store the day this was written: a concept record carries thirteen fields
// and the document cards render four, so `scope`, `aliases`, `uses`, `at`, `home` and
// `observations` were defined by the grammar and visible nowhere. A reader that trims to what
// today's card happens to draw would make the same omission permanent and invisible.
const FIELDS = [
  "id",
  "scope",
  // THE CITIZEN — RFC-097 c-the-table-splits-by-citizen. The store holds three kinds of record
  // under one roof (RFC-099): definitions (kind "concept", or silence — the old rows wrote none),
  // memories (kind "memory", dated things somebody learned), and chunk records (kind "chunk",
  // minted the moment an edge is authored on a passage). A door that dropped `kind` made every
  // memory read as a definition — measured on the live store the day this was added: 56 of 129
  // rows were memories and the table counted "129 concepts".
  "kind",
  "by",
  "pointer",
  "label",
  "body",
  "why",
  "docs",
  "from",
  "uses",
  "aliases",
  "relations",
  "observations",
  "at",
  "home",
];

const list = (v) => (Array.isArray(v) ? v : v === null || v === undefined || v === "" ? [] : [v]);

// A RELATION CARRIES FOUR ATTRIBUTES OF ITS OWN — `verb`, `to`, `relationship`, and its own `why`.
// Zero of the eighty live relations carried a `why` when this was written, because nothing had
// ever rendered one; a door that dropped the field would have kept it that way for good. The
// target is also split out as `scope`/`id`, because "every edge is walkable" is a claim and a
// consumer should not each write its own address parser to honour it.
const ADDRESS = /^concept:(?:(system|project:[A-Za-z0-9._-]+|agent:[A-Za-z0-9._-]+):)?([a-z0-9][\w-]*)$/;

function edge(r, homeScope) {
  const to = String((r && r.to) || "").trim();
  const m = ADDRESS.exec(to);
  return {
    verb: String((r && r.verb) || "").trim(),
    to,
    relationship: String((r && r.relationship) || "").trim(),
    why: String((r && r.why) || "").trim(),
    // An address with no scope resolves IN THE CONCEPT'S OWN SCOPE — the grammar's rule, applied
    // here once so no consumer re-derives it and gets it subtly different.
    target: m ? { scope: m[1] || homeScope, id: m[2] } : null,
    // A `to=` that is not a concept address is a REFUSAL the renderer already surfaces visibly.
    // The door reports it rather than hiding it: documentation dressed as an edge is the failure
    // the edge discipline exists to kill, and silence would teach it.
    refused: !m,
  };
}

function shape(row) {
  const out = {};
  for (const k of FIELDS) out[k] = row && Object.prototype.hasOwnProperty.call(row, k) ? row[k] : null;
  out.docs = list(out.docs);
  out.from = list(out.from);
  out.uses = list(out.uses);
  out.aliases = list(out.aliases);
  out.observations = list(out.observations);
  out.relations = list(out.relations).map((r) => edge(r, out.scope));
  return out;
}

/**
 * The registry, optionally narrowed — `{ scope, id }`, both optional.
 *
 * `scopes` rides the answer because the browser's tree IS the scope ladder, and counting them in
 * the window means every consumer counts them its own way. `fields` rides it too so a surface can
 * say which fields exist and are EMPTY — the difference between "this concept has no aliases" and
 * "this surface does not show aliases", which is exactly the distinction that went missing.
 */
function conceptRegistry({ scope, id } = {}) {
  const { rows, reachable } = read();
  let out = rows.map(shape);
  const s = String(scope || "").trim();
  if (s) out = out.filter((r) => r.scope === s);
  const want = String(id || "").trim();
  if (want) out = out.filter((r) => r.id === want);

  // Scope order is the LADDER, not alphabetical: system first, then projects, then agents — the
  // order the resolver walks, so a tree drawn from it reads the way a lookup resolves.
  const rank = (x) => (x === "system" ? 0 : x.startsWith("project:") ? 1 : 2);
  const scopes = [...new Set(rows.map((r) => String((r && r.scope) || "")).filter(Boolean))]
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .map((name) => ({ name, concepts: rows.filter((r) => r.scope === name).length }));

  return {
    reachable,
    total: rows.length,
    returned: out.length,
    scopes,
    fields: FIELDS,
    concepts: out,
    file: FILE(),
  };
}

module.exports = { conceptRegistry, file: FILE, FIELDS };
