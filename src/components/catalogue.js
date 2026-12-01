// THE CATALOGUE — a live registry of every component the library knows, keyed by tag. A component
// joins it by BEING DEFINED: boundary.defineElement registers here as it defines the custom element,
// so the catalogue is never a hand-maintained array that drifts from what actually exists. Anybody
// registers — a seed module in this package, another app's own component, or a component an agent
// compiled on the fly and loaded into the page — and it appears the moment its definition runs.
//
// Each entry carries the MANIFEST (RFC-080's "declared once at registration"): the one source the
// gallery's controls, a ::component directive's attributes, and the build-and-place verb's arguments
// all read, so those three can never drift.

const entries = new Map(); // tag -> { tag, manifest }
const subs = new Set();

// Register (or re-register) a component. Called by the boundary on define; idempotent per tag.
export function registerComponent(tag, { manifest = {} } = {}) {
  entries.set(tag, { tag, manifest });
  const snapshot = catalogue();
  subs.forEach((fn) => fn(snapshot));
}

// The whole catalogue, newest-last — [{ tag, manifest }, …].
export function catalogue() {
  return [...entries.values()];
}

// Just the tags, for a consumer that only needs availability.
export function catalogueTags() {
  return [...entries.keys()];
}

// One entry (tag + manifest) or null.
export function getComponent(tag) {
  return entries.get(tag) || null;
}

// Watch the catalogue — fires with the full snapshot on every registration. Returns an unsubscribe.
// This is how the gallery picks up a component registered AFTER it rendered (an agent's live build).
export function subscribeCatalogue(fn) {
  subs.add(fn);
  return () => subs.delete(fn);
}
