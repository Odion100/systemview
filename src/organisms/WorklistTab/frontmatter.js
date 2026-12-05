// THE PER-DEFINITION WORKLIST KEYS — the four front-matter keys a skill or job may declare
// (RFC-084, the worklist facilitation spine: "the settings live in the job's/skill's own
// definition, with the config layer providing defaults underneath").
//
// WHY THIS IS DATA AND NOT JSX — the same shape as nudgeSettings.js, for the same reason: the
// component that renders the table can be mounted in jest, but the PARSE is the part that rots
// silently (a key renamed in a skill's front matter would just stop appearing, and the table would
// read as "undeclared" — a lie with no error). Keeping the key list and the parse here makes both
// assertable without a DOM.
//
// THE WINDOW PARSES, THE DEFINITION OWNS. No host door answers these keys yet — `requires:` /
// `optional:` are host-parsed for jobs, these four are not — so this surface reads them off the
// document text the doors already hand over (`listSkills` → s.text, `listJobs` → j.doc). When a
// host door lands, it replaces this parse, not the key list.

export const WORKLIST_KEYS = [
  {
    key: "loopContext",
    label: "loop context",
    help: "standing context composed into every turn while this runs — the web type carries the domain's affordances",
  },
  {
    key: "nudgeIdleMin",
    label: "quiet first",
    unit: "min",
    help: "this run's own idle clock — overrides the default above while this skill or job is running",
  },
  {
    key: "nudgeCooldownMin",
    label: "cooldown",
    unit: "min",
    help: "between nudges for this run — overrides the default above",
  },
  {
    key: "remindAtObjectives",
    label: "remind at objectives",
    help: "auto-reminder fired as the run reaches each objective, so a long procedure stays on track",
  },
];

/**
 * The front matter of a document, as flat `key: value` strings — or null when the document opens
 * with no `---` fence. Same fence-by-position rule AgentProfile's `aimOf` uses: an opening `---`
 * line to the next `\n---`, nothing clever.
 *
 * A key whose value is empty but is followed by an indented block (a YAML object — how
 * `loopContext` declares a domain + conditions) comes back as "(block)": declared, with structure
 * this table summarizes rather than reproduces.
 */
export function frontMatterOf(text) {
  const raw = String(text || "");
  if (!/^\s*---\s*\n/.test(raw)) return null;
  const nl = raw.indexOf("\n");
  const end = raw.indexOf("\n---", nl);
  if (end === -1) return null;
  const out = {};
  let lastKey = null;
  for (const line of raw.slice(nl + 1, end).split("\n")) {
    const m = /^([A-Za-z][\w-]*)\s*:\s*(.*)$/.exec(line);
    if (m) {
      out[m[1]] = m[2].trim();
      lastKey = m[1];
    } else if (lastKey && out[lastKey] === "" && /^\s+\S/.test(line)) {
      out[lastKey] = "(block)";
    }
  }
  return out;
}

/**
 * The four worklist keys read off one document. `values` holds every key — a declared one as the
 * string it declares ("(block)" for an indented object), an undeclared one as null, so the table
 * can draw "—" honestly instead of inventing a default. `declared` is whether ANY of the four is
 * present, which is what sorts the definitions that carry their own settings above the ones riding
 * the defaults.
 */
export function worklistKeysOf(text) {
  const fm = frontMatterOf(text) || {};
  const values = {};
  let declared = false;
  for (const { key } of WORKLIST_KEYS) {
    if (Object.prototype.hasOwnProperty.call(fm, key)) {
      declared = true;
      values[key] = fm[key] === "" ? "(block)" : fm[key];
    } else {
      values[key] = null;
    }
  }
  return { declared, values };
}

/**
 * The table's rows: the agent's skills, then the machine's jobs, each carrying its parsed keys and
 * the record it came from (so a click can open the real document). Definitions that declare their
 * own settings sort first within each kind — they are what this table exists to show; the rest
 * ride the defaults and say so by being all "—".
 */
export function settingsRows(skills, jobs) {
  const sk = (Array.isArray(skills) ? skills : []).map((s) => ({
    kind: "skill",
    name: s.name,
    where: s.where || "",
    ...worklistKeysOf(s.text),
    skill: s,
  }));
  const jb = (Array.isArray(jobs) ? jobs : []).map((j) => ({
    kind: "job",
    name: j.name && j.name !== j.id ? `${j.name} (${j.id})` : j.id,
    id: j.id,
    ...worklistKeysOf(j.doc),
    job: j,
  }));
  const settled = (rows) => [...rows.filter((r) => r.declared), ...rows.filter((r) => !r.declared)];
  return [...settled(sk), ...settled(jb)];
}
