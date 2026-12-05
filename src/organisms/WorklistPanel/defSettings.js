// THE PER-DEFINITION WORKLIST SETTINGS — read out of a skill's or job's own front matter.
//
// RFC-084 §the-worklist-facilitation-spine: the settings live in the job's/skill's OWN definition,
// with the config layer providing defaults underneath — a long automation run sets its own cadence
// instead of being nagged on the chat's default idle clock, and its loop context and objective
// reminders ride the same block. This module is the reading half: given the document text the host
// already hands over (`skills(agentId)` sends `text`, `jobs.list` sends `doc`), it answers what
// that definition set, and nothing else.
//
// WHY A MODULE AND NOT A PARSE INLINE IN THE RENDER: the same lesson nudgeSettings.js carries — a
// rule left in JSX is a rule nothing can check, and the panel that renders this table cannot assert
// what "a key the front matter never set" looks like. Here, `null` means UNSET — the definition is
// deferring to the config layer — and the table says "—" for it rather than inventing a default
// the harness never promised.

// The four keys, in the order the table shows them. Labels match the chaser's own vocabulary
// (nudgeSettings FIELDS) where they override it, so the two surfaces read as one system.
export const WORK_KEYS = [
  {
    key: "loopContext",
    label: "loop context",
    help: "the standing context this run keeps loop-resident — a property of the skill being run, not a global",
  },
  {
    key: "nudgeIdleMin",
    label: "quiet first",
    unit: "min",
    help: "this run's own idle clock — overrides the chaser's idleMin while this definition's run is open",
  },
  {
    key: "nudgeCooldownMin",
    label: "cooldown",
    unit: "min",
    help: "between nudges for this definition's runs — overrides the chaser's cooldownMin",
  },
  {
    key: "remindAtObjectives",
    label: "remind at objectives",
    help: "re-state the objective as the run reaches it, so a long procedure is not carried on memory",
  },
];

/**
 * The front-matter block as a flat { key: value } of strings — the leading `---` fence to the next
 * `---` line, top-level `key: value` pairs only. Indented lines (a nested structure) belong to
 * their parent and are deliberately not flattened: a table cell showing a YAML fragment would be
 * noise pretending to be a setting. No front matter answers {}.
 */
export function frontMatterOf(text) {
  const s = String(text || "").replace(/^﻿/, "");
  const lines = s.split(/\r?\n/);
  if (!lines.length || lines[0].trim() !== "---") return {};
  const out = {};
  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trim() === "---") return out;
    const m = /^([A-Za-z][\w-]*)\s*:\s*(.*)$/.exec(line);
    if (m) out[m[1]] = m[2].trim();
  }
  // An unclosed fence is not front matter — it is a document that happens to start with a rule.
  return {};
}

/**
 * What this definition set of the four worklist keys. Each value is the raw string the author
 * wrote (trimmed, quotes stripped) or null for UNSET — never a default, because the default is the
 * config layer's to provide and this table's job is to show what the DEFINITION says.
 */
export function workSettingsOf(text) {
  const fm = frontMatterOf(text);
  const values = {};
  let any = false;
  for (const { key } of WORK_KEYS) {
    const raw = fm[key];
    if (raw === undefined || raw === "") {
      values[key] = null;
    } else {
      values[key] = raw.replace(/^["']|["']$/g, "");
      any = true;
    }
  }
  return { values, any };
}
