import fs from "fs";
import path from "path";
import { termCeiling, clampTermHeight, TREE_FLOOR, TERM_FLOOR } from "./termCeiling";

// HIS REPORT, 2026-12-17: "I can't have terminal expanded and code expanded at the same time. If I
// expand terminal, code cannot be seen. It just takes up the space."
//
// Measured in the hovering chat before the fix: a 400px terminal inside a 392px column left the
// file tree at height 0 and still overflowed by 237px. Two things allowed it — the tree was the
// only shrinkable child of the column, and the drag accepted any number at all.

describe("the terminal can never be dragged past what the column holds", () => {
  // The numbers are the measured ones: a 392px scroller, the shell sitting 213px down it, a tree
  // of 137px at rest and a 5px grip.
  const REAL = { scrollerH: 392, above: 213, treeH: 137, gripH: 5 };

  it("stops where the file tree would be crushed below its floor", () => {
    const ceiling = termCeiling(REAL);
    // the tree may give up everything above its floor, and not one pixel more
    expect(ceiling).toBe(392 - (213 - (137 - TREE_FLOOR)) - 5);
    expect(clampTermHeight(400, ceiling)).toBe(ceiling);
    expect(ceiling).toBeLessThan(400);
  });

  it("leaves the tree its floor — the thing that made code disappear", () => {
    const ceiling = termCeiling(REAL);
    // what remains above the shell once the terminal has taken the ceiling
    const above = REAL.scrollerH - ceiling - REAL.gripH;
    const chrome = REAL.above - REAL.treeH; // services, the code header, the git bar
    expect(above - chrome).toBeGreaterThanOrEqual(TREE_FLOOR);
  });

  it("never clamps the shell below its own floor, however little is left", () => {
    expect(clampTermHeight(10, termCeiling({ scrollerH: 120, above: 110, treeH: 0, gripH: 5 }))).toBe(TERM_FLOOR);
    expect(termCeiling({ scrollerH: 100, above: 300, treeH: 0, gripH: 5 })).toBe(TERM_FLOOR);
  });

  it("still lets a smaller drag through untouched", () => {
    expect(clampTermHeight(150, termCeiling(REAL))).toBe(150);
  });

  it("refuses to clamp at all when the column cannot be measured", () => {
    expect(termCeiling({ scrollerH: NaN, above: 10 })).toBe(Infinity);
    expect(clampTermHeight(999, Infinity)).toBe(999);
  });
});

// THE OTHER HALF IS CSS, and the floor lives in two files that cannot import each other — so the
// drift is pinned here rather than left to be discovered by the tree vanishing again.
describe("the stylesheet agrees with the arithmetic", () => {
  const read = (p) => fs.readFileSync(path.join(__dirname, p), "utf8");

  it("gives the file tree the same floor the clamp assumes", () => {
    const chat = read("../AgentChat/styles.scss");
    const block = chat.match(/\.codebase-nav__tree \{[^}]*\}/);
    expect(block).toBeTruthy();
    expect(block[0]).toContain(`min-height: ${TREE_FLOOR}px`);
  });

  it("keeps the terminal's grip out of the shrink — a 0px handle cannot be grabbed", () => {
    const own = read("./styles.scss");
    const grip = own.match(/&__term-grip \{[\s\S]*?\n  \}/);
    expect(grip).toBeTruthy();
    expect(grip[0]).toMatch(/flex: none/);
  });
});
