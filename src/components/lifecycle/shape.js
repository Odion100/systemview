// WHAT A LIFECYCLE IS, AND WHAT SHAPE IT TURNED OUT TO BE.
//
// His distinction, 2026-12-17: *"What exists was created for a specific purpose. What I want is
// something generic, agnostic, where you can define the lifecycle as other details about it… But
// what if it's something that actually goes in a cycle? And I think that's maybe a matter of
// display."*
//
// So the declaration is a DIRECTED GRAPH and nothing more opinionated than that: states, and edges
// between them. Everything the five drawings needed is an annotation on one of those two — a lap
// count, a gate condition, a note, an exit flag, a trigger out to another lifecycle.
//
// AND THE SHAPE IS DERIVED, NEVER DECLARED. An author says what connects to what; whether that is a
// line, a cycle or a live split is arithmetic on the edges. Letting an author DECLARE "this is a
// cycle" would let the label disagree with the graph, and then a display would be choosing its
// layout from the wrong one of the two.
//
// The three shapes, which came out of drawing rather than arguing:
//
//   linear  no edge goes backwards, one current
//   cyclic  some edge returns to a state already passed — "how many times round" is now a question
//   split   more than one state is current AT ONCE — an arc with every objective live
//
// `split` is the one that breaks things, and that is the whole reason this module exists: once a
// thing is in two places at once, *where am I* stops being one answer, and every display that
// lights a single node is lying. A display therefore says which shapes it can draw and REFUSES the
// rest, naming what it cannot say.

/** The states, normalised. A bare string is a state with no annotations. */
export const readStates = (states = []) =>
  (Array.isArray(states) ? states : []).map((s) =>
    typeof s === "string" ? { id: s } : { ...s, id: String(s.id || "") },
  ).filter((s) => s.id);

/**
 * The edges, normalised. `kind` is the author's word for what the edge MEANS, and the only one
 * anything branches on is `exit` — the way off a cycle. The rest are for drawing.
 *   forward (default) · return (back to somewhere already visited) · branch · exit
 */
export const readEdges = (edges = []) =>
  (Array.isArray(edges) ? edges : [])
    .map((e) => ({ from: String(e.from || ""), to: String(e.to || ""), kind: e.kind || "forward", label: e.label || "" }))
    .filter((e) => e.from && e.to);

/** `at` is a SET. One current is the common case, not the only one. */
export const readAt = (at) => {
  if (at == null) return [];
  const list = Array.isArray(at) ? at : [at];
  return list.map((x) => String(x)).filter(Boolean);
};

/**
 * Edges that go BACKWARDS against the declared order of states. This is what makes a cycle a cycle,
 * and it is read off the graph rather than taken on the author's word.
 */
export const returningEdges = (states, edges) => {
  const order = new Map(states.map((s, i) => [s.id, i]));
  return edges.filter((e) => {
    const a = order.get(e.from);
    const b = order.get(e.to);
    return a != null && b != null && b <= a;
  });
};

/** linear | cyclic | split — derived, in that order of severity. */
export const shapeOf = ({ states = [], edges = [], at = [] } = {}) => {
  if (at.length > 1) return "split";
  if (returningEdges(states, edges).length) return "cyclic";
  return "linear";
};

/**
 * Can this display honestly draw this lifecycle?
 *
 * Returns `{ ok }` or `{ ok: false, shape, reason }` — and the reason is written to be SHOWN. A
 * display that cannot say something must say that it cannot, which is the same instinct as the
 * rest of this system: a refusal is surfaced, never forced past. The failure it prevents is
 * already in the codebase — today's line, handed a cycle, draws lap 3 identically to lap 1.
 */
export const REFUSALS = {
  cyclic: "this lifecycle returns on itself, and a line cannot say that — every lap would draw identically",
  split: "this lifecycle is in more than one state at once, and this display lights a single one",
};

export const canDraw = (accepts, lc) => {
  const shape = shapeOf(lc);
  if (accepts.includes(shape)) return { ok: true, shape };
  return { ok: false, shape, reason: REFUSALS[shape] || `this display does not draw a ${shape} lifecycle` };
};

/** A state's position in the walk, for colouring: done | at | ahead. */
export const standingOf = (lc, id) => {
  const at = readAt(lc.at);
  if (at.includes(id)) return "at";
  const order = lc.states.findIndex((s) => s.id === id);
  const firstCurrent = lc.states.findIndex((s) => at.includes(s.id));
  if (firstCurrent === -1) return "ahead";
  return order < firstCurrent ? "done" : "ahead";
};

/** The whole declaration, normalised once so every display reads the same thing. */
export const readLifecycle = (raw = {}) => {
  const states = readStates(raw.states);
  const edges = readEdges(raw.edges);
  const at = readAt(raw.at);
  return {
    name: raw.name || "",
    states,
    edges,
    at,
    laps: Array.isArray(raw.laps) ? raw.laps : [],
    triggers: Array.isArray(raw.triggers) ? raw.triggers : [],
    shape: shapeOf({ states, edges, at }),
  };
};
