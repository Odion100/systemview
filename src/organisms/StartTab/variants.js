// THE OVERVIEWS — what the `+` can land on, and nothing else.
//
// THE SWITCHER IS FOR THE TOP PAGE ONLY. His correction, 2026-12-21: *"You still go into one page
// when it comes to into the project. All of the other variations get the fuck away. I'm only
// talking about this top."* So this list holds candidates for the OVERVIEW — the page a tab opens
// at, before anything has been chosen — and nothing that is a destination.
//
// WHAT IS NOT IN HERE, AND WHY:
//
//   · THE PROJECT PAGE is one page. `c/StartC` is it, and it is reached by naming a project rather
//     than by choosing a variant. Three candidates each rebuilt it, which is the thing he struck —
//     and they were building it because MY brief told them to, not because anybody asked.
//   · THE FILE NAVIGATION is one page too. `b/StartB` is it — *"it already has keyboard navigation,
//     columns. It's perfect."*
//   · A SEPARATE SEARCH PAGE does not exist and never did. *"You seem to think that there's a
//     separate search page besides the project page. There never was. There's the project page
//     where you got searching, then they got the navigation through files."* Searching happens
//     INSIDE the project page; the answer renders there (see `searchAnswer.js`).
//
// IMPORTED HERE, NOT SELF-REGISTERED — the tile registry's rule, for its reason: a component that
// registers itself from its own module makes the inventory depend on what happened to be imported,
// and "what can the + open" stops being a question you can grep.

import StartHome from "./home/StartHome";
import StartCards from "./cards/StartCards";
import Plain from "./plain/StartPlain";
import StartE3 from "./e3/StartE3";

/**
 * One overview: its key, the label the switcher shows, and the component.
 *
 * The key is what gets REMEMBERED, so it must outlive reordering — an index would silently repoint
 * a saved pick the first time somebody inserted a variant above it.
 */
export const VARIANTS = [
  // THE QUIET ONE LEADS. *"I just want… mostly empty page because the background is nice anyway."*
  ["home", "Home · mostly blank, the background showing", StartHome],
  // THE SECOND PLAIN ONE, kept BESIDE the first rather than replacing it — *"you could keep the
  // current plain one and just have another."* Cards as navigators, one of them the elongated
  // project list, and a search that needs no project: *"you search on the high level without a
  // project as well."*
  ["cards", "Cards · navigators, and a project list", StartCards],
  ["plain", "Plain · the old door, as a page", Plain],
  // AND THE REST ARE KEPT RATHER THAN DELETED, on his word: *"just keep them shits, man. Make them
  // optional. Make them switchable."* He also said he does not want another dashboard — which is
  // why none of them is the default, and why the switcher exists instead of a decision.
  // THE ONE HE KEPT of the three — *"you could get rid of E1 and E2. I caught the last one, the
  // timeline."* All three had independently answered TIME; this is the one whose build of it he
  // wanted, and the other two are deleted rather than left standing as options nobody picks.
  ["e3", "Timeline · the machine, newest first", StartE3],
];

// A REMEMBERED PICK THAT NO LONGER EXISTS MUST DEGRADE TO A PAGE, NEVER TO A HOLE. Variants were
// deleted today while his localStorage still named one, and a blank centre pane reads as "the + is
// broken" rather than as "that version went away".
export const FALLBACK = "home";

export const variantFor = (key) => {
  const hit = VARIANTS.find(([k]) => k === key);
  return (hit || VARIANTS.find(([k]) => k === FALLBACK) || VARIANTS[0])[2];
};

export default VARIANTS;
