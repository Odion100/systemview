import ReportsTile from "./ReportsTile";

// ─── E'S TILES ─────────────────────────────────────────────────────────────────────────────────
//
// One kind, one variant. E is a point of view about reports and nothing else: the pile drawn along
// the first read, which is the one event that moves a report and the only one a reader causes
// himself.
//
// THE LIST IS DECLARED HERE AND REGISTERS NOTHING, the rule `tileRegistry.js` states — a
// `registerTile()` call at the foot of each component file would make the inventory depend on what
// happened to be imported, and "what can I put on a page" would stop being a question you can grep.
// The surface's own index calls `addVariant` over this.
export const TILES = [{ kind: "reports", variant: "e", label: "E · the reading pile", Component: ReportsTile }];

export { ReportsTile };
export default TILES;
