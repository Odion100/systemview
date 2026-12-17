import fs from "fs";
import path from "path";
import {
  splitTermHeight, isSplitColumn, readTermHeight, writeTermHeight,
  TERM_FLOOR, TREE_FLOOR, SIGNAL,
} from "./termHeight";

// HIS REPORT, 2026-12-17, in two rounds. First: "if I expand terminal, code cannot be seen."
// Then, after the floor went in: "even when the terminal is de-expanded there's a bunch of space
// that looks like a terminal… that space belongs to the code," and "there's a resizing thing under
// code and I drag it and there's no resizing — they're supposed to split the space."
//
// Measured before the fix, in the hovering panel: dragging that seam DOWN 160px moved the tree's
// cap from none to 297px and left the tree at 137px — a ceiling nothing was touching.

describe("the seam moves the one number a fixed column has", () => {
  it("pulled DOWN, gives the room to the code", () => {
    // sign -1: the seam is the shell's top edge, so down means a shorter shell
    expect(splitTermHeight({ current: 220, delta: 60, sign: -1 })).toBe(160);
  });

  it("pulled UP, gives it back to the shell", () => {
    expect(splitTermHeight({ current: 220, delta: -60, sign: -1 })).toBe(280);
  });

  it("the shell's own bottom edge runs the other way", () => {
    expect(splitTermHeight({ current: 220, delta: 60, sign: 1 })).toBe(280);
  });

  it("never takes the shell below its floor, from either handle", () => {
    expect(splitTermHeight({ current: 100, delta: 500, sign: -1 })).toBe(TERM_FLOOR);
    expect(splitTermHeight({ current: 100, delta: -500, sign: 1 })).toBe(TERM_FLOOR);
  });

  it("stops where the file tree would be crushed below its floor", () => {
    // the tree is 137 and may give up 47 of it; the shell is 90 and may reach 137
    expect(splitTermHeight({ current: 90, delta: 400, sign: 1, room: 137 - TREE_FLOOR })).toBe(137);
  });

  it("is unbounded when the column cannot say how much room there is", () => {
    expect(splitTermHeight({ current: 220, delta: 400, sign: 1 })).toBe(620);
  });
});

describe("which meaning the seam takes is read off the column, not assumed", () => {
  const col = (display) => ({ _d: display });
  const realGCS = global.getComputedStyle;
  beforeAll(() => { global.getComputedStyle = (el) => ({ display: el._d }); });
  afterAll(() => { global.getComputedStyle = realGCS; });

  it("a fixed-height flex column is a split — the seam moves the shell", () => {
    expect(isSplitColumn(col("flex"))).toBe(true);
  });

  it("the side navigator's block column is not — its cap keeps the older meaning", () => {
    expect(isSplitColumn(col("block"))).toBe(false);
  });

  it("no column at all is never a split", () => {
    expect(isSplitColumn(null)).toBe(false);
  });
});

describe("both grips write the same number, so they cannot disagree", () => {
  it("round-trips through storage and announces the change", () => {
    const heard = [];
    const l = (e) => heard.push(e.detail);
    window.addEventListener(SIGNAL, l);
    writeTermHeight("pc", 180);
    expect(readTermHeight("pc")).toBe(180);
    writeTermHeight("pc", null);
    expect(readTermHeight("pc")).toBe(null);
    window.removeEventListener(SIGNAL, l);
    expect(heard).toEqual([{ projectCode: "pc", height: 180 }, { projectCode: "pc", height: null }]);
  });
});

// The other half is CSS, in files that cannot import this one.
describe("the stylesheet agrees with the arithmetic", () => {
  const read = (p) => fs.readFileSync(path.join(__dirname, p), "utf8");
  const chatBlock = (sel) => read("../AgentChat/styles.scss").match(new RegExp(`${sel} \\{[^}]*\\}`));

  it("gives the file tree the remainder and the same floor the split assumes", () => {
    const b = chatBlock("\\.codebase-nav__tree");
    expect(b).toBeTruthy();
    expect(b[0]).toContain("flex: 1 1 auto");
    expect(b[0]).toContain(`min-height: ${TREE_FLOOR}px`);
  });

  it("never GROWS into leftover space — the empty terminal he reported", () => {
    const b = chatBlock("\\.sv-term");
    expect(b).toBeTruthy();
    expect(b[0]).toContain("flex: 0 1 auto");
  });

  it("makes services a pane in its own right, not the column's shrink donor", () => {
    // measured before this: 26px tall against 126px of rows, overflow visible — 104px CLIPPED
    const b = chatBlock("\\.cbnav-pane--services");
    expect(b).toBeTruthy();
    expect(b[0]).toContain("flex: none");
  });

  it("gives every pane in the column a scrollbar, so none is clipped in silence", () => {
    const b = chatBlock("\\.cbnav-pane__body");
    expect(b).toBeTruthy();
    expect(b[0]).toContain("overflow-y: auto");
  });

  it("keeps the services pane addressable from the stylesheet at all", () => {
    const nav = fs.readFileSync(path.join(__dirname, "CodebaseNav.js"), "utf8");
    expect(nav).toMatch(/name="services"[^>]*className="cbnav-pane--services"/);
  });

  it("keeps the shell's grip out of the shrink — a 0px handle cannot be grabbed", () => {
    const grip = read("./styles.scss").match(/&__term-grip \{[\s\S]*?\n  \}/);
    expect(grip).toBeTruthy();
    expect(grip[0]).toMatch(/flex: none/);
  });
});
