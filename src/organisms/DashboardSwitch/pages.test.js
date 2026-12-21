import { loadPages, savePages, loadPick, addPage, removePage, movePage, DEFAULT_PAGES, REPORTS_PAGE, renamePage } from "./pages";

// A fake store, because the real one is a browser global and these claims are about what happens
// when it holds junk, holds nothing, or throws.
const store = (initial = {}) => {
  const m = { ...initial };
  return {
    getItem: (k) => (k in m ? m[k] : null),
    setItem: (k, v) => {
      m[k] = String(v);
    },
    _m: m,
  };
};
// THE PARSING CLAIMS ARE NOT ABOUT THE SEED, so they run in a store that has already been seeded —
// otherwise every one of them is also asserting where the Reports page lands, which is a different
// subject and would make a change to one break the other five.
const seeded = (initial = {}) => store({ "sv.dash.seeded.reports": "1", ...initial });

const broken = {
  getItem: () => {
    throw new Error("private mode");
  },
  setItem: () => {
    throw new Error("private mode");
  },
};

describe("reading a saved layout", () => {
  it("a fresh window gets the three stacks with the inbox second", () => {
    expect(loadPages(seeded()).map((p) => p.id)).toEqual(["ra", "reports", "rb", "rc"]);
    const ra = loadPages(seeded())[0];
    expect(ra.legacy).toBeUndefined();
    expect(ra.tiles.map((t) => `${t.kind}/${t.variant}`)).toEqual(["head/a", "owed/a", "standing/a"]);
  });

  // THE CANDIDATES ARE RETIRED, and his saved layout still names all three. Stripping the field
  // would leave three pages with no tiles on them, which is a worse answer than no page at all.
  it("drops a saved candidate page instead of emptying it", () => {
    const saved = JSON.stringify([
      { id: "a", label: "A · one track", legacy: "a", tiles: [] },
      { id: "rb", label: "B · the floor", tiles: [{ kind: "owed", variant: "b" }] },
    ]);
    const pages = loadPages(seeded({ "sv.dash.pages": saved }));
    expect(pages.map((p) => p.id)).toEqual(["rb"]);
  });

  // …but never at the cost of something he arranged. A legacy page carrying tiles never existed;
  // if one turns up it is kept as an ordinary page, because dropping his work is the one mistake
  // this migration must not make.
  it("keeps a legacy page that somehow has tiles on it", () => {
    const saved = JSON.stringify([{ id: "a", label: "A", legacy: "a", tiles: [{ kind: "head", variant: "c" }] }]);
    const pages = loadPages(seeded({ "sv.dash.pages": saved }));
    expect(pages).toEqual([{ id: "a", label: "A", tiles: [{ kind: "head", variant: "c" }] }]);
  });

  // A LAYOUT THAT CANNOT BE PARSED IS NOT A LAYOUT. Every one of these means "I do not know what
  // he arranged", and the honest answer to that is the default — never an empty strip, which is a
  // surface with no pages and no way back.
  it("falls back to the default on junk, on an empty list, and on a store that throws", () => {
    for (const bad of ["{{{", "null", "[]", '"a string"', "[1,2,3]", '[{"no":"id"}]']) {
      expect(loadPages(seeded({ "sv.dash.pages": bad }))).toEqual(DEFAULT_PAGES);
    }
    expect(loadPages(broken)).toEqual(DEFAULT_PAGES);
    expect(loadPages(undefined)).toEqual(DEFAULT_PAGES);
  });

  it("keeps the pages it can read and drops the entries it cannot", () => {
    const saved = JSON.stringify([{ id: "x", label: "Mine", tiles: [{ kind: "owed", variant: "c" }, null, { nope: 1 }] }, {}]);
    const pages = loadPages(seeded({ "sv.dash.pages": saved }));
    expect(pages).toHaveLength(1);
    expect(pages[0].tiles).toEqual([{ kind: "owed", variant: "c" }]);
  });

  it("saving never throws, even where it cannot save", () => {
    expect(() => savePages(DEFAULT_PAGES, broken)).not.toThrow();
    const s = seeded();
    savePages([{ id: "x", label: "X", tiles: [] }], s);
    expect(loadPages(s)[0].id).toBe("x");
  });

  it("the remembered page has to still exist, or you land on the first", () => {
    expect(loadPick(DEFAULT_PAGES, store({ "sv.dash.pick": "rb" }))).toBe("rb");
    // A RETIRED CANDIDATE IS "gone" NOW — the remembered pick survives the retirement by failing
    // this test and landing on the first page, rather than selecting a page that cannot render.
    expect(loadPick(DEFAULT_PAGES, store({ "sv.dash.pick": "b" }))).toBe("ra");
    expect(loadPick(DEFAULT_PAGES, store({ "sv.dash.pick": "gone" }))).toBe("ra");
    expect(loadPick(DEFAULT_PAGES, broken)).toBe("ra");
  });
});

describe("adding and closing", () => {
  it("adding lands you on the new page — finding it yourself is the same action twice", () => {
    const { pages, pick } = addPage(DEFAULT_PAGES);
    expect(pages).toHaveLength(DEFAULT_PAGES.length + 1);
    expect(pick).toBe(pages[pages.length - 1].id);
    expect(pages[pages.length - 1].tiles).toEqual([]);
  });

  // THE ID IS DERIVED FROM WHAT IS TAKEN, not from the count — add, add, close the middle, add,
  // and a count-based id would mint one that already exists and two pages would be one page.
  it("never mints an id that is already taken", () => {
    let pages = addPage(addPage(DEFAULT_PAGES).pages).pages;
    const first = pages[DEFAULT_PAGES.length].id;
    pages = removePage(pages, first, "ra").pages;
    const next = addPage(pages).pages.map((p) => p.id);
    expect(new Set(next).size).toBe(next.length);
  });

  // A SURFACE WITH NO PAGES HAS NOTHING TO DRAW AND NO WAY BACK, and the refusal lives here
  // rather than in the renderer — a rule enforced only where it is painted is one refactor from
  // being gone.
  it("refuses to close the last page, and says why", () => {
    const one = [{ id: "only", label: "Only", tiles: [] }];
    const out = removePage(one, "only", "only");
    expect(out.pages).toEqual(one);
    expect(out.refused).toMatch(/last page/);
  });

  it("closing the page you are on lands you on its neighbour, not back at the start", () => {
    expect(removePage(DEFAULT_PAGES, "rc", "rc").pick).toBe("rb");
    expect(removePage(DEFAULT_PAGES, "rb", "rb").pick).toBe("reports");
    // leftmost has no left neighbour, so it falls to the new first
    expect(removePage(DEFAULT_PAGES, "ra", "ra").pick).toBe("reports");
  });

  it("closing a page you are not on leaves you where you are", () => {
    expect(removePage(DEFAULT_PAGES, "ra", "rc").pick).toBe("rc");
  });

  it("closing a page that is not there changes nothing", () => {
    expect(removePage(DEFAULT_PAGES, "ghost", "ra").pages).toEqual(DEFAULT_PAGES);
  });
});

describe("reordering", () => {
  it("moves a page to sit where another one is", () => {
    expect(movePage(DEFAULT_PAGES, "rc", "ra").map((p) => p.id)).toEqual(["rc", "ra", "reports", "rb"]);
    expect(movePage(DEFAULT_PAGES, "ra", "rc").map((p) => p.id)).toEqual(["reports", "rb", "ra", "rc"]);
  });

  it("dropping past the end sends it last, and a no-op is a no-op", () => {
    expect(movePage(DEFAULT_PAGES, "ra", null).map((p) => p.id).pop()).toBe("ra");
    expect(movePage(DEFAULT_PAGES, "ra", "ra")).toEqual(DEFAULT_PAGES);
    expect(movePage(DEFAULT_PAGES, "ghost", "ra")).toEqual(DEFAULT_PAGES);
  });
});

// *"You should be able to click into the page and rename it, the tab."* A page is a dashboard ABOUT
// something, so `Page 2` is a name that says nothing anybody could use.
describe("renaming a page", () => {
  const PAGES = [
    { id: "p1", label: "A · one track", tiles: [] },
    { id: "p2", label: "Page 2", tiles: [] },
  ];

  it("renames the one named and leaves the rest alone", () => {
    const out = renamePage(PAGES, "p2", "Everything across ARC-004");
    expect(out.map((p) => p.label)).toEqual(["A · one track", "Everything across ARC-004"]);
    expect(out[1].tiles).toBe(PAGES[1].tiles);
  });

  it("an empty or blank name is REFUSED — a tab with no label cannot be pressed on purpose", () => {
    expect(renamePage(PAGES, "p2", "")).toBe(PAGES);
    expect(renamePage(PAGES, "p2", "   ")).toBe(PAGES);
  });

  it("trims, caps the length, and answers the same array when nothing moved", () => {
    expect(renamePage(PAGES, "p2", "  spaced  ")[1].label).toBe("spaced");
    expect(renamePage(PAGES, "p2", "x".repeat(200))[1].label).toHaveLength(60);
    expect(renamePage(PAGES, "p2", "Page 2")).toBe(PAGES);
  });

  it("an id that is not there changes nothing", () => {
    expect(renamePage(PAGES, "nope", "x")).toBe(PAGES);
  });
});

// ═══ THE INBOX GETS A PAGE, SECOND ═════════════════════════════════════════════════════════════
//
// *"Have it as my second tab in the dashboard."* His layout is already saved, so changing the
// default reaches a fresh window and nobody else — this is the migration that reaches his.
describe("seeding the Reports page into a layout that predates it", () => {
  it("puts it second, leaving the first page where it was", () => {
    const saved = JSON.stringify([
      { id: "ra", label: "A", tiles: [{ kind: "head", variant: "a" }] },
      { id: "rb", label: "B", tiles: [{ kind: "owed", variant: "b" }] },
    ]);
    const pages = loadPages(store({ "sv.dash.pages": saved }));
    expect(pages.map((p) => p.id)).toEqual(["ra", "reports", "rb"]);
    expect(pages[1]).toEqual(REPORTS_PAGE);
  });

  // ONCE. A page put back on every load is a page he cannot close, and a surface that undoes him
  // reads as broken rather than as opinionated.
  it("does not put it back after it has been seeded once", () => {
    const s = store({ "sv.dash.pages": JSON.stringify([{ id: "ra", label: "A", tiles: [] }]) });
    expect(loadPages(s).map((p) => p.id)).toEqual(["ra", "reports"]);
    // he closes it
    savePages([{ id: "ra", label: "A", tiles: [] }], s);
    expect(loadPages(s).map((p) => p.id)).toEqual(["ra"]);
  });

  it("leaves a layout alone that already has one", () => {
    const saved = JSON.stringify([{ id: "reports", label: "Mail", tiles: [] }, { id: "ra", label: "A", tiles: [] }]);
    const pages = loadPages(store({ "sv.dash.pages": saved }));
    expect(pages.map((p) => p.id)).toEqual(["reports", "ra"]);
  });

  // NO MEMORY MEANS NO SEED. In private mode the flag cannot be written, so seeding would happen on
  // every single load — the un-closable page, arrived at from the other direction.
  it("does not seed where it cannot remember having seeded", () => {
    const noMemory = {
      getItem: (k) => (k === "sv.dash.pages" ? JSON.stringify([{ id: "ra", label: "A", tiles: [] }]) : null),
      setItem: () => {
        throw new Error("private mode");
      },
    };
    expect(loadPages(noMemory).map((p) => p.id)).toEqual(["ra"]);
  });
});
