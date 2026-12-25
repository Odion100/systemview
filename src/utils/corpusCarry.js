// WHICH CORPORA AN AGENT CARRIES — ONE DEFINITION, because two surfaces ask it and a second copy
// of a membership rule drifts silently. The same reason `skillCarry.js` exists: the Agents tab
// (TemplateStudioB) asks it to offer a PIN, and the Context tab (AgentProfile) asks it to report
// what is feeding the agent, and those two must never disagree about who carries what.
//
// THE RULE, and both halves matter: a corpus reaches an agent either by its own AUDIENCE (`agents`
// is "everyone", or a list of slots naming this one) or by an explicit PIN on the definition
// (`def.corpora`). Showing only the pin reads "carries none" for almost every agent, which was a
// real misreading of a real surface — the audience is how most corpora actually arrive.

/**
 * The slot a corpus audience is matched against. A definition's projectCode is the slot when it has
 * one (corpora are audienced by project, not by agent id); the id is the fallback.
 */
export const corpusSlotOf = (def = {}) =>
  String((def && (def.projectCode || def.id)) || "");

/** Does this corpus's own audience reach that slot? */
export const audienceCarries = (corpus, slot) =>
  !!corpus &&
  (corpus.agents === "everyone" ||
    (Array.isArray(corpus.agents) && !!slot && corpus.agents.includes(slot)));

/**
 * The corpora an agent actually carries: audience ∪ pin. Each row keeps the WHOLE corpus object
 * (counts, staleness, kind) and gains `via` — "audience" or "pin" — because how a corpus arrives is
 * a different fact from whether it does, and a reader of either surface needs both.
 *
 * A pinned name the store does not know comes back as `{ name, via: "pin", unknown: true }` rather
 * than being dropped: a pin pointing at nothing is exactly the thing worth seeing, and silently
 * omitting it would read as "the pin is fine".
 */
export const carriedCorpora = (corpora, def = {}) => {
  const list = Array.isArray(corpora) ? corpora.filter((c) => c && c.name) : [];
  const slot = corpusSlotOf(def);
  const pins = Array.isArray(def && def.corpora) ? def.corpora.filter(Boolean).map(String) : [];
  const out = [];
  const seen = new Set();
  for (const c of list) {
    const byAudience = audienceCarries(c, slot);
    const byPin = pins.includes(c.name);
    if (!byAudience && !byPin) continue;
    seen.add(c.name);
    out.push({ ...c, via: byAudience ? "audience" : "pin" });
  }
  for (const name of pins) {
    if (seen.has(name)) continue;
    seen.add(name);
    out.push({ name, via: "pin", unknown: true });
  }
  return out;
};
