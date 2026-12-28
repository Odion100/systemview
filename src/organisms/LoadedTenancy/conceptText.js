// THE TEXT A HELD ROW'S CONCEPT ACTUALLY CARRIES — RFC-102 §F2, and it is a JOIN rather than a new
// door.
//
// WHAT THE TWO DOORS EACH HOLD, measured against the running hub 2026-12-27 rather than read off the
// source. `Agent.loadedRows` ships the rows and each via's `relationship` sentence
// (`as[].relationship`, since slice 2) and ZERO body/text/prose fields — the word `body` does not
// appear in its payload. `Agent.concepts({})` ships `body`, `why`, `label`, `docs`, `relations` and
// `observations` for all 257 concepts, and this page ALREADY calls it for the concept views. So the
// surface has everything; nothing joins it.
//
// THE LADDER WALK IS THE WHOLE RISK, AND AN EXACT-MATCH JOIN WOULD HAVE SHIPPED LOOKING CORRECT.
// A held row's address is sometimes the full `concept:<scope>:<id>` and sometimes the bare
// `concept:<id>`; the concept set is always keyed with the scope. Measured on the live rows: exact
// address matching joins 2 OF 10. The other 8 are bare ids that each resolve to exactly one `system`
// concept with a real body. A join written the obvious way answers for a fifth of the rows, draws
// nothing for the rest, and reads as "those concepts have no body" — an absence the reader cannot
// tell from a bug.
//
// WHY THE RESOLUTION IS REPORTED AND NOT JUST PERFORMED. `resolvedBy` says which route found it —
// `address`, `ladder`, or null — because a surface that silently falls back cannot be measured, and
// the day the short form stops being written this module should be seen to stop using the fallback
// rather than quietly keeping it alive.

// The ladder, nearest rung first. A bare id is resolved by walking it: an agent's own concept wins
// over the project's, which wins over the system's — the same order the store's own lookup uses, so
// a row and a dial cannot disagree about which concept a bare name means.
const rungOrder = (scope, agent, project) => {
  if (scope === `agent:${agent}`) return 0;
  if (scope === `project:${project}`) return 1;
  if (scope === "system") return 2;
  if (String(scope || "").startsWith("agent:")) return 3; // another agent's — last, and only if alone
  if (String(scope || "").startsWith("project:")) return 4;
  return 5;
};

/**
 * Build the lookup once per answer from the concepts door.
 * @param rows the `concepts` array off `Agent.concepts({})`
 */
export function indexConcepts(rows) {
  const byAddress = new Map();
  const byId = new Map();
  for (const c of rows || []) {
    if (!c || !c.id) continue;
    const scope = c.scope || "";
    byAddress.set(`concept:${scope}:${c.id}`, c);
    const list = byId.get(c.id) || [];
    list.push(c);
    byId.set(c.id, list);
  }
  return { byAddress, byId, size: byAddress.size };
}

/**
 * The text for one row, or null when the set does not hold it.
 *
 * ABSENT IS A REAL ANSWER AND IT IS NULL — never an empty body, because "this concept has no body"
 * and "the door has not answered yet" must not draw the same. The caller decides what to say; this
 * refuses to invent a difference it cannot see.
 */
export function textFor(index, row, { agent = "", project = "" } = {}) {
  if (!index || !row) return null;
  const address = String(row.address || "");
  // THE VIAS COME OFF THE ROW, not off the concept — the relationship sentence is what THIS run's
  // collection wrote about the concept, so it belongs to the hold and differs per route. A concept's
  // own `uses` sentences are a different thing and are deliberately not mixed in here.
  const vias = (row.as || [])
    .filter((a) => a && a.relationship)
    .map((a) => ({ via: a.via || "", relationship: String(a.relationship) }));

  let concept = index.byAddress.get(address) || null;
  let resolvedBy = concept ? "address" : null;

  if (!concept && address.startsWith("concept:")) {
    const rest = address.slice("concept:".length);
    // A BARE ID HAS NO COLON LEFT IN IT. Anything still carrying one named a scope that the set does
    // not hold, and walking the ladder for it would resolve a DIFFERENT concept under a name the row
    // did not ask for — the quiet wrong answer this module exists to avoid.
    if (rest && !rest.includes(":")) {
      const cands = (index.byId.get(rest) || [])
        .slice()
        .sort((a, b) => rungOrder(a.scope, agent, project) - rungOrder(b.scope, agent, project));
      if (cands.length) {
        concept = cands[0];
        resolvedBy = "ladder";
      }
    }
  }

  if (!concept && !vias.length) return null;
  return {
    address,
    resolvedBy,
    // The scope the body actually came from, which is the thing a reader needs when the row's own
    // address did not carry one.
    scope: concept ? concept.scope || "" : null,
    label: concept ? concept.label || "" : "",
    body: concept && concept.body ? String(concept.body) : "",
    why: concept && concept.why ? String(concept.why) : "",
    vias,
  };
}

// HOW MUCH FITS BEFORE THE SECOND EXPANSION IS OWED. A body clipped at a line count with no way to
// reach the rest is the same failure the row's own expansion fixes, one level down — so the surface
// asks this rather than guessing, and the threshold lives beside the resolver so one number answers
// for all three presentations.
export const LONG_AT = 320;
export const isLong = (text) => String(text || "").length > LONG_AT;
