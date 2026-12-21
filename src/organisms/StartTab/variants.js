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
