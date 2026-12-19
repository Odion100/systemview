import ReportsTile from "./ReportsTile";

// ─── D'S TILES ─────────────────────────────────────────────────────────────────────────────────
//
// ONE KIND, ON PURPOSE. D is not a dashboard that was taken apart — it is a second point of view on
// the reports and nothing else. B stands them up as one pile per project (the question: which repo
// is producing); this one is the INBOX, his brief for it verbatim: *"the reports are almost like an
// inbox… you should be able to mark them read without even opening the document. And then it would
// show what's like when it's about to be deleted and all types of stuff."*
//
// THE LIST IS HERE AND NOT AT THE BOTTOM OF THE COMPONENT'S OWN FILE, for the reason
// `tileRegistry.js` gives: a `registerTile()` call inside each component makes the inventory depend
// on what happened to be imported, which is the kind of answer you cannot grep for.
export const TILES = [{ kind: "reports", variant: "d", label: "D · the inbox", Component: ReportsTile }];

export { ReportsTile };
export default TILES;
