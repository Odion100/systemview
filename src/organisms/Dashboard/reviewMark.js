// HIS OWN MARK ON A ROW — "have I reviewed this", kept per reader and written nowhere near the
// document.
//
// WHAT HE ASKED FOR: *"I need the ability to use the dashboard to just track my progress and
// reviewing things… I just need something that I can check and uncheck. Maybe just a click, or
// click both — toggle, multiple states. And also makes it easier to see visually the difference
// between them. And it maintains them."* Then, on the shape: *"instead of words, use a circular
// button at the end of the row — the end of the row is where the state, approved, built, is. Put a
// circular button at the end, with different symbols."*
//
// IT IS NOT A FACT ABOUT THE DOCUMENT, which is the whole reason it lives here and not in the
// markdown. `threadSeen.js` settled this already and its reasoning is the same one: *"three people
// reading the same plan have three different answers, and writing yours into the file would make
// everyone else's wrong AND dirty the file for every member every time you opened it."* So:
// localStorage, keyed by the document.
//
// AND IT IS A SECOND AXIS, NEVER A SUBSTITUTE FOR THE FIRST. The row already says where the WORK
// stands (`approved`, `built`, `resolved`) — that is the document's own truth and this cannot move
// it. This says where HE stands on having looked at it. Two different questions, and the day they
// are drawn as one thing the page starts lying about one of them.

/**
 * THE STATES, in cycle order. `""` is the resting state and is never stored — an unmarked row is
 * the absence of a key, so a fresh window and a window he has cleared read identically.
 *
 * THE SYMBOLS ARE SHAPES, NOT WORDS (his correction). `⚑` is deliberately NOT among them: the page
 * already spends it on "to press", and one glyph meaning two things on one screen is how a legend
 * starts being wrong.
 */
export const STATES = [
  { id: "", symbol: "○", word: "not looked at", hint: "Click to mark it reviewed" },
  { id: "seen", symbol: "✓", word: "reviewed", hint: "You have been through this one" },
  { id: "flag", symbol: "!", word: "needs you", hint: "You flagged this to come back to" },
];

export const stateOf = (id) => STATES.find((s) => s.id === (id || "")) || STATES[0];

/** Forward on a click, BACK on a shift-click — his "click both". Wraps either way. */
export const nextState = (id, back = false) => {
  const i = STATES.findIndex((s) => s.id === (id || ""));
  const at = i < 0 ? 0 : i;
  return STATES[(at + (back ? -1 : 1) + STATES.length) % STATES.length].id;
};

// KEYED BY PROJECT AND PATH, never by the row's display id. An id is `G-12` in one project and
// `G-12` in another; the path is what makes a document one document.
export const markKey = (project, path) => `sv.dash.review.${project || "?"}.${path || "?"}`;

export const readMark = (store, project, path) => {
  try {
    return String((store && store.getItem(markKey(project, path))) || "");
  } catch {
    return "";
  }
};

export const writeMark = (store, project, path, id) => {
  try {
    if (!store) return;
    // THE RESTING STATE IS AN ABSENCE. Storing `""` would leave a key per row he ever clicked past,
    // so a page he has walked twice carries a hundred entries that all mean "nothing".
    if (!id) store.removeItem(markKey(project, path));
    else store.setItem(markKey(project, path), id);
  } catch {
    // A reader that cannot remember shows everything unmarked, which is wrong in the harmless
    // direction — never a crash on a page whose job is to say where things stand.
  }
};

/**
 * Every mark currently held, for a list of rows — read once per render rather than once per row, so
 * a page of two hundred documents makes one pass over the store instead of two hundred.
 */
export const marksFor = (store, rows = []) => {
  const out = {};
  (rows || []).forEach((r) => {
    const id = readMark(store, r && r.project, r && r.path);
    if (id) out[markKey(r.project, r.path)] = id;
  });
  return out;
};
