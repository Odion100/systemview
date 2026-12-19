import ReportsTile from "./ReportsTile";

// ─── F'S TILES ─────────────────────────────────────────────────────────────────────────────────
//
// One kind, one tile. F is not a dashboard taken apart — it is a second opinion about ONE of the
// kinds, built to disagree with the countdown reading of a report pile: the clock starts at first
// READ, so the pile that needs a person is the unopened one and the pile that is running out is
// the retention mechanic doing its job. `ReportsTile.js` carries the argument in full.
//
// THE LIST IS DECLARED HERE AND REGISTERS NOTHING, the rule `tileRegistry.js` states: an
// `addVariant` call at the bottom of each component's own file makes the inventory depend on what
// happened to be imported, which is the kind of answer you cannot grep for. The surface's own
// index calls `addVariant` over this list.
export const TILES = [{ kind: "reports", variant: "f", label: "F · the reading queue", Component: ReportsTile }];

export { ReportsTile };
export default TILES;
