// THE PROFILE MODEL — the pure half of TemplateStudioC (variant C of the templates surface).
//
// His reframe is the spec: "instead of thinking of templates, think of PROFILES… create new
// profiles based on all profiles. But you could edit it right there… neat little expands… mapped
// out nicely." A profile is an agent's shape with the identity blanked; this module owns the two
// things that must be RIGHT rather than pretty: what the editors are allowed to touch, and how an
// edit travels back as the WHOLE record so everything the editors do not own survives a save.

export const PERIODS = ["daily", "weekly", "monthly"];

// The modes the SDK actually has — a select is built from this, never typed.
export const PERMISSION_MODES = ["default", "acceptEdits", "plan", "bypassPermissions"];

// The editable working copy, lifted OFF the record — never the record itself. Lists are copied a
// level deep so a checkbox cannot reach back and mutate the loaded record behind the dirty check.
export const draftOf = (rec) => {
  const def = (rec && rec.def) || {};
  return {
    description: def.description || "",
    prompt: def.prompt || "",
    corpora: Array.isArray(def.corpora) ? [...def.corpora] : [],
    hooks: Array.isArray(def.hooks) ? [...def.hooks] : [],
    chores: Array.isArray(def.chores)
      ? def.chores.map((c) => (typeof c === "string" ? { what: c, period: "daily" } : { ...c }))
      : [],
    subscriptions: Array.isArray(def.subscriptions) ? def.subscriptions.map((s) => ({ ...s })) : [],
    permissionMode: (rec && rec.permissionMode) || "default",
  };
};

// THE ROUND TRIP. Load the record, replace ONLY the fields these editors own, hand the whole
// thing back — a def field this surface never heard of (and the record's own top-level extras)
// must come out of a save byte-identical. Two deliberate rules:
//   - an empty list on a field the record never had stays ABSENT: a save must not invent keys;
//   - a chore with nothing in `what` is an abandoned row, not a chore — it is dropped here, once,
//     rather than policed in the editor.
export const mergeDraft = (rec, draft) => {
  const was = (rec && rec.def) || {};
  const def = { ...was };
  def.description = draft.description;
  def.prompt = draft.prompt;
  const lists = {
    corpora: draft.corpora,
    hooks: draft.hooks,
    chores: draft.chores.filter((c) => String(c.what || "").trim()),
    subscriptions: draft.subscriptions,
  };
  Object.entries(lists).forEach(([key, list]) => {
    if (list.length || key in was) def[key] = list;
  });
  return { ...rec, def, permissionMode: draft.permissionMode };
};

// The role document's one-line summary: its first heading (or first line), plus how much of it
// there is — enough to know what you are expanding before you expand it.
export const docTitle = (prompt) => {
  const lines = String(prompt || "").split("\n").map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return "";
  const h = lines.find((l) => l.startsWith("#"));
  const t = (h || lines[0]).replace(/^#+\s*/, "");
  return t.length > 64 ? `${t.slice(0, 63).trimEnd()}…` : t;
};

// A word has a letter in it — "#" and "—" are typography, not size.
export const wordsOf = (prompt) =>
  String(prompt || "").split(/\s+/).filter((w) => /\w/.test(w)).length;

// "2 daily · 1 weekly" — counted in PERIODS order so the phrase is stable.
export const choreSummary = (chores = []) => {
  const by = {};
  chores.forEach((c) => {
    const p = (c && c.period) || "daily";
    by[p] = (by[p] || 0) + 1;
  });
  return PERIODS.filter((p) => by[p]).map((p) => `${by[p]} ${p}`).join(" · ");
};

// A subscription's `what` is an address — "note:<slug>@<scope>". Parsed for reading, with the
// raw address kept beside it: the slug is a truncated sentence and reads as one.
export const subParse = (what) => {
  const raw = String(what || "");
  const m = raw.match(/^([a-z]+):(.*)$/);
  const kind = m ? m[1] : "";
  const rest = m ? m[2] : raw;
  const at = rest.lastIndexOf("@");
  const slug = at === -1 ? rest : rest.slice(0, at);
  const scope = at === -1 ? "" : rest.slice(at + 1);
  return { kind, scope, raw, label: slug.replace(/-/g, " ") };
};

// When a carried subscription runs out — days are the honest unit at this distance.
export const subExpiry = (until, now = Date.now()) => {
  const ts = until && until.untilTs;
  if (!ts) return "";
  const days = Math.round((ts - now) / 86400000);
  if (days < 0) return `expired ${-days}d ago`;
  if (days === 0) return "expires today";
  return `expires in ${days}d`;
};

// The genome: one honest count per facet, off the draft — what the rail strip and the shape chips
// both render, so the two can never disagree. Absent says "none", never 0-chips.
export const shapeOf = (d) => [
  { key: "doc", label: "role document", n: d.prompt ? 1 : 0, sum: d.prompt ? `${docTitle(d.prompt)} — ${wordsOf(d.prompt)} words` : "none written" },
  { key: "corpora", label: "corpora", n: d.corpora.length, sum: d.corpora.length ? d.corpora.join(", ") : "none carried" },
  { key: "hooks", label: "hooks", n: d.hooks.length, sum: d.hooks.length ? d.hooks.join(", ") : "none carried" },
  { key: "chores", label: "chores", n: d.chores.length, sum: d.chores.length ? choreSummary(d.chores) : "none standing" },
  { key: "subs", label: "subscriptions", n: d.subscriptions.length, sum: d.subscriptions.length ? `${d.subscriptions.length} carried` : "none carried" },
];
