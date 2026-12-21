import { COLUMN_CAP, descend, focusAt, joinAt, level, levelLabel, placeRows, stepSel, visible } from "./columns";

// The arithmetic the column strip stands on. Each of these is a rule the page would break
// invisibly: a cap that clips a folder, a label that says "." to a human, a trail that keeps a
// column describing a selection that is gone.

describe("the places column", () => {
  it("offers the project, home and the machine root as rows, so nothing has to be typed first", () => {
    const rows = placeRows("systemview", []);
    expect(rows.map((r) => r.name)).toEqual(["systemview", "~ home", "/ machine"]);
    expect(rows.map((r) => r.place)).toEqual([
      { dir: ".", machine: false, projectCode: "systemview" },
      { dir: "~", machine: true },
      { dir: "/", machine: true },
    ]);
  });

  // EVERY PROJECT IS A PLACE. His correction, 2026-12-21: a new tab had already decided which
  // project he meant, so the one thing a column browser is for — walking into another repo —
  // could not be done from here at all.
  it("lists every other project after the one the tab is standing in", () => {
    const rows = placeRows("systemview", [], ["autobot", "buAPI", "systemview"]);
    expect(rows.map((r) => r.name)).toEqual(["systemview", "autobot", "buAPI", "~ home", "/ machine"]);
    // and each carries WHOSE tree it is, or the column would be listed against the wrong repo
    expect(rows[1].place).toEqual({ dir: ".", machine: false, projectCode: "autobot" });
  });

  it("does not repeat the surface's own project in the list below it", () => {
    const names = placeRows("autobot", [], ["autobot", "buAPI"]).map((r) => r.name);
    expect(names.filter((n) => n === "autobot")).toHaveLength(1);
  });

  it("names the project root by the project, because `.` tells a reader nothing", () => {
    expect(placeRows(undefined, [])[0].name).toBe("project root");
    expect(levelLabel(level(".", false), "systemview")).toBe("systemview");
    expect(levelLabel({ places: true }, "systemview")).toBe("Places");
  });

  // The ranking that orders every other column is alphabetical within kind, which puts `/ machine`
  // first — at the top of the one column that has to open on the project he is standing in.
  it("keeps its own order under a filter, because that order is an argument", () => {
    const lvl = { places: true, entries: placeRows("systemview", ["RFCs/one.md"]), sel: 0, err: "" };
    expect(visible(lvl, "").map((r) => r.name)).toEqual(["systemview", "~ home", "/ machine", "RFCs/one.md"]);
    expect(visible(lvl, "m").map((r) => r.name)).toEqual(["systemview", "~ home", "/ machine", "RFCs/one.md"].filter((n) => n.toLowerCase().includes("m")));
    expect(visible(lvl, "rfc").map((r) => r.name)).toEqual(["RFCs/one.md"]);
  });

  it("carries recents as leaves that re-open through the door — never as folders it guessed at", () => {
    const rows = placeRows("systemview", ["RFCs/RFC-001.md", "~/notes.txt"]);
    const recents = rows.slice(3);
    expect(recents.map((r) => r.raw)).toEqual(["RFCs/RFC-001.md", "~/notes.txt"]);
    expect(recents.every((r) => r.dir === false)).toBe(true);
  });
});

describe("addresses", () => {
  it("keep the form the door needs — project paths relative, machine paths absolute", () => {
    expect(joinAt(level(".", false), "src")).toBe("src");
    expect(joinAt(level("src/organisms", false), "StartTab")).toBe("src/organisms/StartTab");
    expect(joinAt(level("/", true), "usr")).toBe("/usr");
    expect(joinAt(level("~", true), "Systemly")).toBe("~/Systemly");
  });

  it("and a breadcrumb says the folder, not the whole path", () => {
    expect(levelLabel(level("src/organisms", false), "p")).toBe("organisms");
    expect(levelLabel(level("/", true), "p")).toBe("/");
    expect(levelLabel(level("~", true), "p")).toBe("~");
  });
});

describe("the trail", () => {
  const a = level("src", false);
  const b = level("src/organisms", false);
  const c = level("src/organisms/StartTab", false);

  it("drops the columns right of the one acted in, so no column describes a selection he left", () => {
    expect(descend([a, b, c], 0, level("api", false)).map((l) => l.dir)).toEqual(["src", "api"]);
    expect(focusAt([a, b, c], 1).map((l) => l.dir)).toEqual(["src", "src/organisms"]);
  });

  it("holds a column that is not fetched yet apart from an empty one", () => {
    expect(a.entries).toBe(null);
    expect(visible({ ...a, entries: [] }, "")).toEqual([]);
  });
});

describe("walking a column", () => {
  it("wraps at both ends", () => {
    expect(stepSel(3, 2, 1)).toBe(0);
    expect(stepSel(3, 0, -1)).toBe(2);
    expect(stepSel(0, 0, 1)).toBe(0);
  });

  it("filters the listing rather than replacing it — folders first, prefix before substring", () => {
    const lvl = { ...level("src", false), entries: [
      { name: "App.js", dir: false },
      { name: "organisms", dir: true },
      { name: "reorganise.md", dir: false },
    ] };
    expect(visible(lvl, "org").map((e) => e.name)).toEqual(["organisms", "reorganise.md"]);
    expect(visible(lvl, "").map((e) => e.name)).toEqual(["organisms", "App.js", "reorganise.md"]);
  });

  // A COLUMN IS NOT A HINT LIST. The popup's cap of 12 would have clipped `src/organisms` to a
  // third of itself and said nothing about it — in a browser that is a folder quietly lying.
  it("shows a whole folder, not a dozen of it", () => {
    const entries = Array.from({ length: 200 }, (_, i) => ({ name: `f${i}.js`, dir: false }));
    expect(visible({ ...level("x", false), entries }, "").length).toBe(200);
    expect(COLUMN_CAP).toBeGreaterThan(200);
  });
});
