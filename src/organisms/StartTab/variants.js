// WHAT THE `+` OPENS — the inventory, in one place.
//
// His design, 2026-12-21: the `+` used to raise a type-a-path popup, and *"all it does is it opens
// a text and you don't even really have no ability to really search, to navigate through the file
// system."* So the `+` opens a TAB instead — a page that is blank the way a browser's new tab is
// blank: *"that's not blank, but that's for actually resolving into whatever you're searching for
// or navigating to."* An intro, a search over the whole project, and file navigation, on a surface
// big enough to hold all three.
//
// THREE VERSIONS, ON A SWITCHER — the same shape the dashboard's pages and the tiles already use,
// because the answer to "which of these reads best" is his eye and not an argument. A variant is a
// FOLDER with its own component; this file is the only place that knows the set exists.
//
// IMPORTED HERE, NOT SELF-REGISTERED — the tile registry's rule and the reason is the same one:
// a component that registers itself from its own module makes the inventory depend on what
// happened to be imported, and "what can the + open" stops being a question you can grep.

import Plain from "./plain/StartPlain";
import StartA from "./a/StartA";
import StartB from "./b/StartB";
import StartC from "./c/StartC";
import StartE1 from "./e1/StartE1";
import StartE2 from "./e2/StartE2";
import StartE3 from "./e3/StartE3";
import StartD1 from "./d1/StartD1";
import StartD2 from "./d2/StartD2";
import StartD3 from "./d3/StartD3";

/**
 * One variant: its key, the label the switcher shows, and the component.
 *
 * The key is what gets REMEMBERED, so it must outlive reordering — an index would silently
 * repoint his saved pick the first time somebody inserted a variant above it.
 */
export const VARIANTS = [
  ["plain", "Plain · the old door, as a page", Plain],
  ["a", "A · search first", StartA],
  ["b", "B · columns you can walk", StartB],
  ["c", "C · the project's front page", StartC],
  // THE FRONT PAGES — three readings of the state the `+` actually lands on. His ruling,
  // 2026-12-21: C's default display is the one worth keeping and A's results are the ones worth
  // keeping, so the page becomes a marriage — and the half nobody had built is the NO-PROJECT
  // state, which is not an empty screen but the product's front door: project search, file
  // navigation, the Dashboard and How we work, which are precisely the other project-less tabs
  // (`tabPc` answers "" for `dash`, `how` and `start`, and for nothing else).
  // THE FRONT DOORS — three readings of the page the `+` lands on. All three were asked the same
  // question independently and all three answered TIME: pressing `+` is resuming, not browsing, so
  // the machine is ordered by when something last happened in each repository rather than by name.
  // Three builds of that premise, which is what makes them worth comparing.
  ["e1", "E1 · pick up where you left off", StartE1],
  ["e2", "E2 · an edition", StartE2],
  ["e3", "E3 · a timeline you walk", StartE3],
  ["d1", "D1 · two zoom levels", StartD1],
  ["d2", "D2 · a shelf of every project", StartD2],
  ["d3", "D3 · a board you walk", StartD3],
];

// A REMEMBERED PICK THAT NO LONGER EXISTS MUST DEGRADE TO A PAGE, NEVER TO A HOLE. A variant can
// be deleted while his localStorage still names it, and a blank centre pane reads as "the + is
// broken" rather than as "that version went away".
export const FALLBACK = "plain";

export const variantFor = (key) => {
  const hit = VARIANTS.find(([k]) => k === key);
  return (hit || VARIANTS.find(([k]) => k === FALLBACK) || VARIANTS[0])[2];
};

export default VARIANTS;
