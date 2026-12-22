import { searchOptions, TEMPLATES } from "./menuOptions";
import { searchEverywhere } from "../../utils/searchEverywhere";

jest.mock("../../utils/searchEverywhere", () => ({ searchEverywhere: jest.fn() }));

// HIS ASK: the code search we shipped on the side panel and the new tab's page, reachable from the
// right-click menu in a document — *"a file search option to click… similar in size to the right
// click menu. I can interact with it and choose a file."*
//
// The DRAWER itself cannot be mounted here (Markdown.js imports react-markdown, which is ESM and
// excluded from the transform), so what is asserted below is the pair of pure halves either side of
// it: what the search layer's answer becomes as rows, and what a picked row writes into the
// document. The drawer's live typing is proven by looking at it — tools/measure-doc-search.mjs.
const answer = (over = {}) => ({ hits: [], failed: [], searched: [], dropped: 0, truncated: false, total: 0, ...over });

describe("searchOptions — the search layer's answer, as drawer rows", () => {
  beforeEach(() => searchEverywhere.mockReset());

  it("asks nothing at all for an empty query — a drawer that just opened has not been asked anything", async () => {
    expect(await searchOptions("   ")).toEqual({ options: [], failed: [] });
    expect(searchEverywhere).not.toHaveBeenCalled();
  });

  it("asks for CONTENT folded by file, because the row he is choosing is a file", async () => {
    searchEverywhere.mockResolvedValue(answer());
    await searchOptions("closeTab");
    expect(searchEverywhere).toHaveBeenCalledWith(expect.objectContaining({ query: "closeTab", byFile: true }));
  });

  // EVERY ROW NAMES ITS PROJECT. The search spans every repo on the machine, so a bare path is
  // ambiguous the moment two of them hold a src/index.js.
  it("every row names its project, and the value carries it through the press", async () => {
    searchEverywhere.mockResolvedValue(
      answer({
        hits: [
          { path: "src/pages/SystemView/tabsStore.js", projectCode: "systemview-test", matches: 3 },
          { path: "index.js", projectCode: "autobot", matches: 1 },
        ],
      })
    );
    const { options } = await searchOptions("closeTab");
    expect(options.map((o) => o.value)).toEqual([
      "systemview-test|src/pages/SystemView/tabsStore.js",
      "autobot|index.js",
    ]);
    expect(options[0].kind).toBe("systemview-test · 3");
    // one match needs no count beside it — the number is only information when it is more than one
    expect(options[1].kind).toBe("autobot");
  });

  it("splits the path so the FILENAME survives a narrow menu", async () => {
    searchEverywhere.mockResolvedValue(answer({ hits: [{ path: "src/organisms/Dashboard/tiles/d/ReportsTile.js", projectCode: "systemview-test", matches: 1 }] }));
    const [row] = (await searchOptions("inbox")).options;
    expect(row.dir).toBe("src/organisms/Dashboard/tiles/d/");
    expect(row.base).toBe("ReportsTile.js");
    expect(row.label).toBe("src/organisms/Dashboard/tiles/d/ReportsTile.js");
  });

  it("a file at the root has no directory half, rather than an empty-looking one", async () => {
    searchEverywhere.mockResolvedValue(answer({ hits: [{ path: "package.json", projectCode: "autobot", matches: 2 }] }));
    const [row] = (await searchOptions("version")).options;
    expect(row.dir).toBe("");
    expect(row.base).toBe("package.json");
  });

  // THE DOCUMENT'S OWN PROJECT LEADS — measured, not assumed: right-clicking a systemview document
  // and searching `closeTab` put four autobot files above the first systemview one, because the
  // search answers project by project.
  it("puts the document's own project first and drops nothing", async () => {
    searchEverywhere.mockResolvedValue(
      answer({
        hits: [
          { path: "electron/main.cjs", projectCode: "autobot", matches: 6 },
          { path: "src/a.js", projectCode: "systemview-test", matches: 2 },
          { path: "tests/tabs.js", projectCode: "autobot", matches: 3 },
          { path: "src/b.js", projectCode: "systemview-test", matches: 1 },
        ],
      })
    );
    const { options } = await searchOptions("closeTab", { prefer: "systemview-test" });
    expect(options.map((o) => o.value)).toEqual([
      "systemview-test|src/a.js",
      "systemview-test|src/b.js",
      "autobot|electron/main.cjs",
      "autobot|tests/tabs.js",
    ]);
  });

  it("without a project to prefer, the search's own order stands", async () => {
    searchEverywhere.mockResolvedValue(
      answer({ hits: [{ path: "z.js", projectCode: "b", matches: 1 }, { path: "a.js", projectCode: "a", matches: 1 }] })
    );
    const { options } = await searchOptions("x");
    expect(options.map((o) => o.value)).toEqual(["b|z.js", "a|a.js"]);
  });

  // A PROJECT THAT COULD NOT BE SEARCHED IS NOT A PROJECT WITH NO MATCHES. The search layer keeps
  // them apart; a drawer that folded them together would be the one surface in the chain lying.
  it("carries `failed` through instead of reporting a clean nothing", async () => {
    searchEverywhere.mockResolvedValue(answer({ failed: [{ code: "ghost-repo", error: "folder is gone" }] }));
    const { options, failed } = await searchOptions("anything");
    expect(options).toEqual([]);
    expect(failed).toEqual([{ code: "ghost-repo", error: "folder is gone" }]);
  });

  it("a thrown search is a failure with a reason, never an empty list", async () => {
    searchEverywhere.mockRejectedValue(new Error("the hub is not connected yet"));
    const { options, failed } = await searchOptions("anything");
    expect(options).toEqual([]);
    expect(failed[0].error).toMatch(/not connected/);
  });
});

describe("what a picked row writes", () => {
  // The project is written EVERY time, not only when it differs from the document's own. `::file`
  // reads `attrs.project || scope.projectCode`, so a path picked out of another repo and inserted
  // bare would resolve against whatever document is open — which renders as "not found" and reads
  // as a broken file rather than a lost project.
  it("names the project on the block, always", () => {
    expect(TEMPLATES.search("autobot|electron/main.cjs")).toBe("::file[electron/main.cjs]{project=autobot}");
  });

  it("splits on the FIRST separator, so a path is never truncated by one of its own characters", () => {
    expect(TEMPLATES.search("proj|src/a|b.js")).toBe("::file[src/a|b.js]{project=proj}");
  });

  it("a value with no project still writes a file block rather than nothing", () => {
    expect(TEMPLATES.search("loose/path.js")).toBe("::file[loose/path.js]");
  });
});

// THAT THE OFFER IS ON THE MENU AT ALL is not asserted here — `INSERTS` lives inside
// Markdown.js, which cannot be mounted. It is proven by looking: tools/measure-doc-search.mjs
// right-clicks a real document, presses the item and reads the rows that come back.
