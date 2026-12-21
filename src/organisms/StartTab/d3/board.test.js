import {
  DOORS,
  PLACES_RECENTS,
  boardFor,
  boardSig,
  changedNote,
  firstFull,
  noProjectBoard,
  openNote,
  placesNote,
  pressSaid,
  projectBoard,
  rowAt,
  stepCol,
  stepRow,
} from "./board";

// THE ARITHMETIC, PINNED. What the component can get wrong on its own is asserted next door; what
// is worth asserting here is the part that is a LIST and an INDEX — where the cursor goes, what a
// column promises when it is empty, and that every row carries an address rather than a number.

describe("walking the board", () => {
  const cols = [
    { id: "a", rows: [{ key: 1 }, { key: 2 }, { key: 3 }], note: "" },
    { id: "b", rows: [], note: "nothing here" },
    { id: "c", rows: [{ key: 4 }], note: "" },
  ];

  it("wraps top to bottom down a column, the way every sibling variant does", () => {
    expect(stepRow(3, 2, 1)).toBe(0);
    expect(stepRow(3, 0, -1)).toBe(2);
    expect(stepRow(0, 0, 1)).toBe(0);
  });

  // An empty column is DRAWN — its note is the whole point — but landing on it would strand the
  // walk: nothing selected, Enter does nothing, and no obvious way back.
  it("skips a column with nothing in it rather than stranding the cursor there", () => {
    expect(stepCol(cols, 0, 1)).toBe(2);
    expect(stepCol(cols, 2, 1)).toBe(0);
    expect(stepCol(cols, 0, -1)).toBe(2);
    expect(stepCol([{ rows: [] }], 0, 1)).toBe(0);
  });

  it("clamps the row when the column it lands in is shorter", () => {
    expect(rowAt(cols, 2, 2)).toEqual({ key: 4 });
    expect(rowAt(cols, 1, 0)).toBeNull();
    expect(rowAt(cols, 9, 0)).toBeNull();
  });

  it("sends the cursor home to the first column that has rows", () => {
    expect(firstFull([{ rows: [] }, { rows: [{ key: 1 }] }])).toBe(1);
    expect(firstFull([{ rows: [] }])).toBe(0);
  });

  it("changes its signature when a column changes LENGTH, and not when it merely re-renders", () => {
    expect(boardSig(cols)).toBe(boardSig(cols.map((c) => ({ ...c, rows: [...c.rows] }))));
    expect(boardSig(cols)).not.toBe(boardSig([...cols.slice(0, 2), { id: "c", rows: [] }]));
  });
});

// THE PRESS LINE IS THE PAGE'S ONE PROMISE, so it is derived from the same descriptor the handler
// reads. A row whose footer sentence and whose effect were written in two places is a row that
// eventually promises the wrong thing.
describe("what ⏎ will do, in words", () => {
  it("names the address for a row that opens one", () => {
    expect(pressSaid({ act: { do: "open", path: "RFCs/RFC-073.md" } })).toBe("⏎ opens RFCs/RFC-073.md");
    expect(pressSaid({ act: { do: "browse", path: "/Users/odion/x/" } })).toBe("⏎ lists /Users/odion/x/");
  });

  it("names each of the four doors, including the two that belong to no project", () => {
    expect(pressSaid({ act: { do: "search" } })).toMatch(/hands this tab to the search/);
    expect(pressSaid({ act: { do: "go", where: "files" } })).toMatch(/file navigator/);
    expect(pressSaid({ act: { do: "go", where: "dash" } })).toMatch(/Dashboard/);
    expect(pressSaid({ act: { do: "go", where: "how" } })).toMatch(/one handbook/);
  });

  it("says which way a project row goes, in both directions", () => {
    expect(pressSaid({ act: { do: "project", code: "beta" } })).toBe("⏎ makes beta this tab's project");
    expect(pressSaid({ act: { do: "project", code: "" } })).toMatch(/lets go of the project/);
  });

  it("says the cursor is nowhere rather than printing an empty line", () => {
    expect(pressSaid(null)).toMatch(/nothing is selected/);
  });
});

// ABSENCE STATED BEATS A CLEAN-LOOKING ZERO — four different reasons a column can be empty, and only
// one of them means "nothing to pick up".
describe("a column with nothing in it says WHY", () => {
  it("tells an unanswered tree from a clean one", () => {
    expect(changedNote(null)).toMatch(/did not answer/);
    expect(changedNote({ ok: false, error: "git did not run" })).toBe("git did not run");
    expect(changedNote({ ok: true, repo: false })).toMatch(/not a git repository/);
    expect(changedNote({ ok: true, repo: true, changed: [] })).toMatch(/nothing uncommitted/);
  });

  it("does not let a silent registry and an empty board cover for each other", () => {
    expect(openNote(null, null)).toMatch(/silence, not a finished project/);
    expect(openNote(null, [])).toMatch(/registry did not answer/);
    expect(openNote([], null)).toMatch(/board could not be read/);
    expect(openNote([], [])).toMatch(/every registered document is finished/);
  });

  it("tells a hub that never answered from a machine with no projects", () => {
    expect(placesNote(null)).toMatch(/did not answer/);
    expect(placesNote([])).toMatch(/knows no projects yet/);
  });
});

describe("state one — nothing has been chosen", () => {
  const cols = noProjectBoard({ projects: ["alpha", "beta"], recents: ["~/x.md"] });

  it("opens on FOUR doors, not two", () => {
    expect(cols[0].head).toBe("Four doors");
    expect(cols[0].rows.map((r) => r.label)).toEqual(["Project search", "File navigation", "Dashboard", "How we work"]);
  });

  it("asks for the dashboard and the handbook BY NAME, carrying no project with them", () => {
    const go = cols[0].rows.filter((r) => r.act.do === "go").map((r) => r.act);
    expect(go).toEqual([{ do: "go", where: "files" }, { do: "go", where: "dash" }, { do: "go", where: "how" }]);
    expect(JSON.stringify(go)).not.toMatch(/projectCode|pc/);
  });

  it("offers no way back to a project it never had", () => {
    expect(cols[0].rows.find((r) => r.label === "No project")).toBeUndefined();
  });

  it("makes every project a row that becomes this tab's project", () => {
    expect(cols[1].rows.map((r) => r.act)).toEqual([
      { do: "project", code: "alpha" },
      { do: "project", code: "beta" },
    ]);
    expect(cols[1].count).toBe("2");
  });

  it("carries a note on every column that could come back empty", () => {
    const empty = noProjectBoard({ projects: null, recents: [] });
    empty.slice(1).forEach((c) => {
      expect(c.rows).toHaveLength(0);
      expect(c.note.length).toBeGreaterThan(10);
    });
  });
});

describe("state two — a project is chosen", () => {
  const page = {
    lede: "The IDE he works in.",
    from: "README.md",
    root: "/Users/odion/Systemly/systemview",
    git: { ok: true, repo: true, branch: "main", changed: [{ path: "src/a.js", change: "modified" }] },
    docs: [{ id: "RFC-073", kind: "rfc", path: "RFCs/RFC-073-the-write-door.md", at: 9, state: { claims: { total: 7, met: 3 } } }],
    entries: [{ name: "src", dir: true }],
    cards: [{ status: { state: "open" } }],
  };
  const cols = projectBoard({ code: "systemview", page, recents: ["~/x.md"] });

  it("keeps the doors in column one and adds the way back OUT of the project", () => {
    expect(cols[0].head).toBe("Doors");
    expect(cols[0].rows.map((r) => r.label)).toEqual([
      "Project search",
      "File navigation",
      "Dashboard",
      "How we work",
      "Let go of the project",
    ]);
    expect(cols[0].rows[4].act).toEqual({ do: "project", code: "" });
  });

  it("turns c/intro's own computation into rows, each one carrying its address", () => {
    expect(cols[1].rows[0]).toMatchObject({ lead: "M", label: "src/a.js", act: { do: "open", path: "src/a.js" } });
    expect(cols[2].rows[0]).toMatchObject({ lead: "board", act: { do: "open", path: ".systemview/boards/board.md" } });
    expect(cols[2].rows[1]).toMatchObject({ lead: "RFC-073", label: "the write door", meta: "3/7 claims" });
    expect(cols[3].rows[0]).toMatchObject({ label: "README.md", act: { do: "open", path: "README.md" } });
    expect(cols[3].rows[1].act).toEqual({ do: "browse", path: "/Users/odion/Systemly/systemview/" });
  });

  it("has no row anywhere that is a number rather than a door", () => {
    cols.forEach((c) => c.rows.forEach((r) => expect(r.act && r.act.do).toBeTruthy()));
  });

  it("states the emptiness of every column when the hub answered for none of it", () => {
    const blank = projectBoard({ code: "systemview", page: { git: null, docs: null, cards: null, entries: null }, recents: [] });
    expect(blank[1].note).toMatch(/did not answer/);
    expect(blank[2].note).toMatch(/silence, not a finished project/);
    expect(blank[3].note).toMatch(/did not answer/);
  });

  it("holds the places column to a length he can see the bottom of", () => {
    const many = projectBoard({ code: "x", page: {}, recents: ["a", "b", "c", "d", "e", "f", "g"] });
    expect(many[3].rows).toHaveLength(PLACES_RECENTS);
  });
});

describe("the board for whichever state the tab is in", () => {
  it("is the fork with no project and the front page with one", () => {
    expect(boardFor({ code: "", page: {}, projects: [], recents: [] })[0].head).toBe("Four doors");
    expect(boardFor({ code: "systemview", page: {}, projects: [], recents: [] })[0].head).toBe("Doors");
  });

  it("writes each door's label, line and press sentence from ONE table", () => {
    const row = boardFor({ code: "", page: {}, projects: [], recents: [] })[0].rows[2];
    expect(row.label).toBe(DOORS.dash.label);
    expect(row.meta).toBe(DOORS.dash.meta);
    expect(pressSaid(row)).toContain(DOORS.dash.said);
  });
});
