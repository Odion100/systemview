import { introLede, whereLine, changedRows, docTitle, docNote, waitingDocs, boardOpen, rootChips, rootChipsCut } from "./intro";

// THE SENTENCES ARE THE PRODUCT. A render test can say a section drew; only these can say the lede
// stopped at a word, that a failed git answer did not read as a clean tree, and that a retired
// document stayed out of "not finished". Each case here is a way the page could lie quietly.

describe("the lede — the project's own first paragraph", () => {
  it("skips the heading and takes the prose under it", () => {
    expect(introLede("# SystemView\n\nThe IDE he works in, and the npm package.\n\nThree layers.")).toBe(
      "The IDE he works in, and the npm package.",
    );
  });

  it("walks past a badge row, a fenced block and a blockquote rather than quoting one", () => {
    const text = [
      "# Thing",
      "",
      "![build](https://img.shields.io/x) ![cov](https://img.shields.io/y)",
      "",
      "> a pull quote",
      "",
      "```sh",
      "yarn install",
      "```",
      "",
      "What the thing actually is.",
    ].join("\n");
    expect(introLede(text)).toBe("What the thing actually is.");
  });

  it("joins a wrapped paragraph into one line and stops at the blank after it", () => {
    expect(introLede("one line\nand its wrap\n\nthe next paragraph")).toBe("one line and its wrap");
  });

  it("stops where prose runs into a list, rather than swallowing the bullets", () => {
    expect(introLede("the prose\n- a bullet\n- another")).toBe("the prose");
  });

  it("cuts on a word boundary with an ellipsis, never mid-word", () => {
    const out = introLede(`${"alpha ".repeat(40)}omega`, 40);
    expect(out.endsWith("…")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(41);
    expect(out).not.toMatch(/alph…$/);
  });

  it("is empty for a file that is nothing but headings — which is what makes the honest line render", () => {
    expect(introLede("# Only\n\n## Headings")).toBe("");
    expect(introLede("")).toBe("");
    expect(introLede(undefined)).toBe("");
  });
});

describe("where you are", () => {
  it("names the branch, the drift and the uncommitted count", () => {
    expect(whereLine({ ok: true, repo: true, branch: "main", ahead: 2, behind: 0, changed: [{ path: "a" }] })).toBe(
      "on main · 2 ahead · 1 file uncommitted",
    );
  });

  it("says nothing is uncommitted rather than leaving the clause out", () => {
    expect(whereLine({ ok: true, repo: true, branch: "main", changed: [] })).toBe("on main · nothing uncommitted");
  });

  // THE ONE THAT MATTERS: a failure must never render as a clean tree.
  it("reports a failed answer as the failure it is", () => {
    expect(whereLine({ ok: false, error: "no such folder" })).toBe("no such folder");
    expect(whereLine(null)).toBe("the hub did not answer for this folder");
  });

  it("says a folder is not a repo instead of inventing a branch", () => {
    expect(whereLine({ ok: true, repo: false })).toBe("this folder is not a git repository");
  });
});

describe("what you are in the middle of", () => {
  const git = {
    ok: true,
    repo: true,
    changed: [
      { path: "a.js", change: "modified", staged: true },
      { path: "a.js", change: "modified", staged: false }, // staged then edited again — ONE thing to open
      { path: "b.js", change: "untracked" },
      { path: "c.js", status: "deleted" }, // the other key name the hub uses for the same word
    ],
  };

  it("dedupes a path that is both staged and unstaged, and keeps the count honest", () => {
    const { rows, total } = changedRows(git);
    expect(rows.map((r) => r.path)).toEqual(["a.js", "b.js", "c.js"]);
    expect(total).toBe(3);
  });

  it("reads the change word under either key, so the letter is never a silent default", () => {
    expect(changedRows(git).rows.map((r) => r.mark)).toEqual(["M", "?", "D"]);
  });

  it("caps the list but reports the true total, so 'and more' is a fact", () => {
    const many = { ok: true, repo: true, changed: Array.from({ length: 12 }, (_, i) => ({ path: `f${i}`, change: "modified" })) };
    const { rows, total } = changedRows(many, 4);
    expect(rows).toHaveLength(4);
    expect(total).toBe(12);
  });

  it("is empty — not guessed — when git did not answer", () => {
    expect(changedRows({ ok: false, error: "x" })).toEqual({ rows: [], total: 0 });
    expect(changedRows(null)).toEqual({ rows: [], total: 0 });
  });
});

describe("a document's name and its one line of why", () => {
  it("takes words off the filename, with the id's own prefix stripped", () => {
    expect(docTitle("RFCs/RFC-073-the-write-door.md")).toBe("the write door");
    expect(docTitle("gaps/G-47-the-plugin-s-logs-grow-forever.md")).toBe("the plugin s logs grow forever");
    expect(docTitle(".systemview/report.systemview.a-night-of-it.md")).toBe("a night of it");
  });

  it("prefers the claims walked, because that is the number that says how far it got", () => {
    expect(docNote({ state: { claims: { total: 7, met: 3 } }, openedAt: 1 })).toBe("3/7 claims");
  });

  it("falls back to the parse's own complaint, then to never-opened, then to nothing", () => {
    expect(docNote({ state: { invalid: "no glance" }, openedAt: 1 })).toBe("no glance");
    expect(docNote({ state: {} })).toBe("never opened");
    expect(docNote({ state: {}, openedAt: 1 })).toBe("");
    expect(docNote({ state: {}, openedAt: 1, stale: true })).toBe("changed since it was parsed");
  });
});

describe("what is not finished", () => {
  const rows = [
    { id: "RFC-1", kind: "rfc", path: "RFCs/RFC-1-a.md", at: 3, state: { done: false } },
    { id: "RFC-2", kind: "rfc", path: "RFCs/RFC-2-b.md", at: 9, state: { done: true } }, // finished
    { id: "G-3", kind: "gap", path: "gaps/G-3-c.md", at: 7, state: { done: false } },
    { id: "R-4", kind: "report", path: "reports/r.md", at: 8, state: { done: false, retired: true } }, // retired
    { id: "R-5", kind: "report", path: "reports/s.md", at: 6, state: { done: false }, missing: true }, // pointer leads nowhere
  ];

  it("keeps only what is genuinely open — done, retired and missing are all out", () => {
    expect(waitingDocs(rows).rows.map((r) => r.id)).toEqual(["G-3", "RFC-1"]);
  });

  it("puts the most recently stamped first, because that is the one in play", () => {
    expect(waitingDocs(rows).rows[0].id).toBe("G-3");
  });

  it("carries a kind the stylesheet has a colour for, whatever the registry said", () => {
    const [row] = waitingDocs([{ id: "X", kind: "something-new", path: "x.md", at: 1, state: {} }]).rows;
    expect(row.kind).toBe("report");
  });

  it("falls back to the id when the filename renders no words", () => {
    const [row] = waitingDocs([{ id: "RFC-9", kind: "rfc", path: "RFCs/RFC-9.md", at: 1, state: {} }]).rows;
    expect(row.title).toBe("RFC-9");
  });

  it("answers empty for a registry that was never read", () => {
    expect(waitingDocs(null)).toEqual({ rows: [], total: 0 });
  });
});

describe("the board, counted as one row", () => {
  it("counts a card with no account as open, and a resolved one as closed", () => {
    const cards = [
      { ts: 1 },
      { ts: 2, status: { state: "resolved" } },
      { ts: 3, status: { state: "blocked" } },
      { ts: 4, status: { state: null } },
    ];
    expect(boardOpen(cards)).toBe(3);
  });

  it("is zero for a project with no board at all", () => {
    expect(boardOpen(null)).toBe(0);
    expect(boardOpen([])).toBe(0);
  });
});

describe("the root, as something to walk", () => {
  const entries = [
    { name: "zebra.js" },
    { name: ".systemview", dir: true },
    { name: "src", dir: true },
    { name: "README.md" },
    { name: "api", dir: true },
  ];

  // HIS REPORT, 2026-12-22: *"it doesn't show the files. They only show a few files and it shows all
  // the folders on the root… I'm looking for my ENV file and I had to search for it… I really
  // expected it to be something I found easily on the root."* The old rule demoted every dotted name
  // behind every file; measured against his own repos, `.env` sat at index 28 in autobot, 48 in
  // buAPI and 50 in BUApp, against a cap of 18 — and systemview-test showed 18 folders and no files
  // at all. These three tests are that report.
  it("puts folders first and sorts inside each group, dotted FILES in their natural place", () => {
    expect(rootChips(entries).map((e) => e.name)).toEqual(["api", "src", ".systemview", "README.md", "zebra.js"]);
  });

  it("a root .env is near the top of the files, not behind every one of them", () => {
    const withEnv = [...entries, { name: ".env" }, { name: ".gitignore" }];
    const names = rootChips(withEnv).map((e) => e.name);
    expect(names.indexOf(".env")).toBeLessThan(names.indexOf("README.md"));
    // and still after the folders — it is a file, and the folders are the walk
    expect(names.indexOf(".env")).toBeGreaterThan(names.indexOf("src"));
  });

  it("a dotted FOLDER still goes last among the folders — machine state is not what you scan a root for", () => {
    const names = rootChips(entries).map((e) => e.name);
    expect(names.indexOf(".systemview")).toBeGreaterThan(names.indexOf("src"));
    expect(names.indexOf(".systemview")).toBeLessThan(names.indexOf("README.md"));
  });

  it("caps high enough that a real root fits whole — the widest on his machine is 53", () => {
    expect(rootChips(Array.from({ length: 53 }, (_, i) => ({ name: `f${i}` })))).toHaveLength(53);
    expect(rootChips(Array.from({ length: 40 }, (_, i) => ({ name: `f${i}` })), 6)).toHaveLength(6);
  });

  // A LIST THAT JUST STOPS READS AS A LIST THAT IS COMPLETE.
  it("says how many the cap left out, and says none when it did not bite", () => {
    expect(rootChipsCut(Array.from({ length: 40 }, (_, i) => ({ name: `f${i}` })), 6)).toBe(34);
    expect(rootChipsCut(entries)).toBe(0);
    expect(rootChipsCut(null)).toBe(0);
  });

  it("answers empty for a listing that never arrived", () => {
    expect(rootChips(null)).toEqual([]);
  });
});
