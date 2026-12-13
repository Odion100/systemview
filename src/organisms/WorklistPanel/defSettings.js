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
// WHAT A DEFINITION MAY CARRY of the worklist keys — read for the table, not all editable here.
export const WORK_KEYS = [
  { key: "loopContext", label: "loop context" },
  { key: "nudgeIdleMin", label: "quiet first", unit: "min" },
  { key: "nudgeCooldownMin", label: "cooldown", unit: "min" },
  { key: "nudgeCtxCeilingPct", label: "never above", unit: "%" },
  { key: "nudgeOff", label: "never nudged" },
  { key: "hooks", label: "arms hooks" },
  { key: "remindAtObjectives", label: "remind at objectives" },
];

// THE HOOKS A RUN ARMS (the Stellar-mode plan, d-run-armed-hooks) — a comma list in the
// definition's own front matter. Opening the run arms them, closing disarms; nobody's carry list
// is touched. This is the reading half; the write goes through patchFrontMatter("hooks", …).
export function hooksOf(text) {
  const raw = frontMatterOf(text).hooks;
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

// MILESTONES — the skill's fixed posts, declared in its own front matter and validated at the
// worklist door (a run whose list misses one is refused). READ here, never edited: they are the
// skill's design, arbitrary to it — but the settings surface shows the rest of this front matter
// and a surface that silently omits one field reads as complete (his question: "am I supposed to
// see something about milestones here?"). Shown read-only, because hooks aim at them.
export function milestonesOf(text) {
  const raw = frontMatterOf(text).milestones;
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

// THE NUDGE SETTINGS, PER SKILL — the whole point of the surface: apply the nudge cadence per
// skill, each setting OVERRIDING the chaser's default for that skill's runs. Only the cadence keys
// the harness honors per definition (runConfig.cjs) are here, each mapped to the chaser field it
// overrides (`defaultKey`) so the surface shows the fallback the skill USES when it sets nothing —
// a skill is never blank, it reads its default.
//
// loopContext and remindAtObjectives are deliberately NOT here. Loop context is not a checkbox: it
// is built WITH a skill as it runs and is on for that skill — a property authored in the skill,
// not a knob flicked in a settings grid. Both are worklist CONCEPTS, not a nudge cadence number.
export const PER_SKILL_NUDGE = [
  {
    key: "nudgeIdleMin",
    label: "quiet first",
    unit: "min",
    defaultKey: "idleMin",
    min: 1,
    max: 1440,
    help: "how long this skill's run sits quiet before the first nudge — empty uses the chaser default",
  },
  {
    key: "nudgeCooldownMin",
    label: "cooldown",
    unit: "min",
    defaultKey: "cooldownMin",
    min: 1,
    max: 1440,
    help: "minutes between nudges for this skill's runs — empty uses the chaser default",
  },
  // THE CONTEXT CEILING, PER SKILL — the knob that was missing, and the reason this surface needed
  // more than two. The chaser's default ceiling suppresses a nudge past (say) 65% fill, which is
  // right for ordinary work; but a skill whose whole job is to RUN near-full and finish —
  // context-maintenance, whose last item triggers the compaction — must be nudged ABOVE it. Set it
  // to 100 to say "nudge this skill's runs to the end regardless of fill".
  {
    key: "nudgeCtxCeilingPct",
    label: "never above",
    unit: "%",
    defaultKey: "ctxCeilingPct",
    min: 1,
    max: 100,
    help: "context fill past which this skill's runs stop being nudged — empty uses the chaser default. Set 100 for a skill that must be driven to completion even when the session is nearly full (context-maintenance, whose last item triggers the compaction)",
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

const FENCE = /^(﻿)?---\r?\n([\s\S]*?)\r?\n---/;

// ── THE LOOP CONTEXT SECTION — the procedure's own standing text (his design 2026-12-12) ──
//
// A skill/job whose document carries `## Loop context` rides that text in the agent's loop every
// turn its run is open; the harness reads the section with the SAME line rule as here
// (runConfig.cjs loopNoteOf), so the two cannot disagree about where a section ends. The section
// EXISTING is the declaration — which is why clearing the text removes the heading too, never
// leaving an empty section that would read as "declared, blank".

/** The section's body, trimmed — null when the document has no `## Loop context`. */
export function loopContextOf(text) {
  const lines = String(text || "").split(/\r?\n/);
  const start = lines.findIndex((l) => /^##\s+Loop context\s*$/i.test(l));
  if (start < 0) return null;
  const out = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s/.test(lines[i])) break;
    out.push(lines[i]);
  }
  const body = out.join("\n").trim();
  return body || null;
}

/**
 * Set, replace or remove the `## Loop context` section in the document's own text. An empty body
 * removes heading and all; a new section lands at the END of the document (after the procedure it
 * annotates, where a reader meets it last and the diff is smallest).
 */
export function patchLoopContext(text, body) {
  const s = String(text || "");
  const clean = String(body || "").trim();
  const lines = s.split(/\r?\n/);
  const start = lines.findIndex((l) => /^##\s+Loop context\s*$/i.test(l));
  if (start < 0) {
    if (!clean) return s;
    const sep = s.endsWith("\n") ? "" : "\n";
    return `${s}${sep}\n## Loop context\n\n${clean}\n`;
  }
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s/.test(lines[i])) {
      end = i;
      break;
    }
  }
  const replacement = clean ? ["## Loop context", "", clean, ""] : [];
  const out = [...lines.slice(0, start), ...replacement, ...lines.slice(end)];
  return out.join("\n");
}

/**
 * Set, change or clear ONE front-matter key IN the document's own text, returning the new text —
 * the surface edits the definition's front matter in place, so the document stays the single
 * source of truth (RFC-084: the settings live in the definition, the surface WORKS them).
 *
 * A null/undefined/""/false value REMOVES the key (back to UNSET, deferring to the config layer) —
 * never writes `key:` with an empty value, which `frontMatterOf` would read as a set-to-empty. A
 * `true` value writes the bare word, which is what `boolOf` in the harness matches. An existing key
 * is replaced in place; a new one is appended before the closing fence; a document with no front
 * matter grows one only when a value is being SET (clearing a key on a fence-less doc is a no-op).
 */
export function patchFrontMatter(text, key, value) {
  const s = String(text || "");
  const unset = value === null || value === undefined || value === "" || value === false;
  const line = unset ? null : `${key}: ${value === true ? "true" : String(value).trim()}`;
  const m = FENCE.exec(s);
  if (!m) {
    if (unset) return s;
    const clean = s.replace(/^﻿/, "");
    return `---\n${line}\n---\n\n${clean}`;
  }
  const bom = m[1] || "";
  const keyRe = new RegExp(`^${key}\\s*:`);
  const out = [];
  let found = false;
  for (const l of m[2].split("\n")) {
    if (keyRe.test(l.trim())) {
      found = true;
      if (!unset) out.push(line); // replace; drop entirely when clearing
      continue;
    }
    out.push(l);
  }
  if (!found && !unset) out.push(line);
  const body = out.join("\n");
  // Function replacement so a `$` in a value can never be read as a backreference.
  return s.replace(FENCE, () => `${bom}---\n${body}\n---`);
}
