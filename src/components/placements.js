// SLOT PERSISTENCE (RFC-080 slice 4). A placement is a SAVED layout, not a one-shot: re-point a
// slot — the side chat becomes a different chat — and it stays that way until it is changed again
// (c-placement-persists). The binding is stored here, keyed by slot, so the arrangement a user set
// is the one that comes back after a reload.
//
// WHAT PERSISTS IS A NAME + SERIALIZABLE PROPS, never a live object. A transport, a history array, a
// function cannot survive localStorage and must not — they are re-supplied at restore time (see
// restoreSlot in place.js). This mirrors the boundary's own split: string/JSON props are the
// binding, rich live props are handed in fresh each mount. The store follows the window's other
// layout state (sv.tabs, sv.codeFile): a localStorage key read on load, written on change.

const KEY = "sv.placements";

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch (_e) {
    return {};
  }
}

function writeAll(map) {
  try {
    localStorage.setItem(KEY, JSON.stringify(map));
  } catch (_e) {
    // storage full or unavailable — a placement that cannot persist is a session-only placement,
    // not a crash. The live mount still happened; only the memory of it is lost.
  }
}

// Keep only what survives a JSON round-trip — strings, numbers, booleans, plain objects/arrays.
// Functions and undefined drop out (JSON does this); a live transport handed in as a prop is
// therefore never written, which is the point: the binding is a recipe, not the dish.
function serializable(props = {}) {
  try {
    return JSON.parse(JSON.stringify(props));
  } catch (_e) {
    return {};
  }
}

// Record (or re-point) a slot's binding. Returns the stored binding.
export function savePlacement(slot, { component, props } = {}) {
  if (!slot) throw new Error("savePlacement: no slot named");
  if (!component) throw new Error("savePlacement: no component named");
  const map = readAll();
  map[slot] = { component, props: serializable(props) };
  writeAll(map);
  return map[slot];
}

// The binding a slot currently holds, or null if nothing has been placed there.
export function loadPlacement(slot) {
  return readAll()[slot] || null;
}

// Forget a slot — the arrangement is cleared, so nothing is restored there on the next load.
export function clearPlacement(slot) {
  const map = readAll();
  if (slot in map) {
    delete map[slot];
    writeAll(map);
  }
}

// Every slot binding — for a restore pass that re-places all remembered slots on load.
export function allPlacements() {
  return readAll();
}
