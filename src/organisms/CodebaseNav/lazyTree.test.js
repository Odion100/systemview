import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CodebaseNav from "./CodebaseNav";
import { setHub } from "../../utils/hub";

// THE TREE LOADS A FOLDER AT A TIME. This is the behaviour the whole change exists for, and it is
// invisible from the outside until it is wrong: a tree that walks the entire repo on mount looks
// identical to one that does not, right up to the repo where the walk hits its cap and the tail —
// his CHANGED files, as it happened — silently stops existing.
//
// So what is asserted here is WHAT WAS ASKED OF THE HUB, not just what ended up on screen.

// A repo whose interesting file is two folders down, where a capped walk would never reach it.
const SHALLOW = {
  "": [
    { name: "src", path: "src", dir: true },
    { name: "README.md", path: "README.md", dir: false },
  ],
  src: [
    { name: "deep", path: "src/deep", dir: true },
    { name: "App.js", path: "src/App.js", dir: false },
  ],
  "src/deep": [{ name: "Tail.js", path: "src/deep/Tail.js", dir: false }],
};

let asked;
const makeHub = (over = {}) => ({
  SystemView: {
    listFiles: async (_p, { dir, shallow } = {}) => {
      const key = dir === "." || !dir ? "" : dir;
      if (shallow) {
        asked.shallow.push(key);
        return { ok: true, dir: key, shallow: true, entries: SHALLOW[key] || [], truncated: false };
      }
      asked.deep.push(key);
      return { ok: true, dir: key, files: [], truncated: false };
    },
    searchFiles: async (_p, opts) => {
      asked.search.push(opts);
      if (opts.names) return { ok: true, names: true, results: [{ path: "src/deep/Tail.js" }], truncated: false };
      // BY CONTENT: a file whose NAME has nothing to do with the term, which is the only case
      // that proves the text search reached the list at all.
      if (opts.byFile)
        return {
          ok: true,
          byFile: true,
          truncated: false,
          total: 1,
          // THE SHAPE THE HUB REALLY ANSWERS WITH — `lines` is the preview head, capped at five,
          // while `matches` counts every one. A mock that drops `lines` renders no preview and
          // every assertion about it fails for a reason that is about the mock.
          results: [
            {
              path: "src/App.js",
              matches: 7,
              line: 12,
              text: "the tail end",
              lines: [
                { line: 12, text: "the tail end" },
                { line: 20, text: "another tail" },
                { line: 31, text: "tail again" },
                { line: 44, text: "more tail" },
                { line: 58, text: "tail last" },
              ],
            },
          ],
        };
      return { ok: true, results: [] };
    },
    changedFiles: async () => ({ ok: true, files: [] }),
    gitState: async () => ({ ok: true, repo: true, branch: "main", log: [], staged: [], unstaged: [], untracked: [] }),
    readFile: async () => ({ ok: false, error: "no such file" }),
    ...over,
  },
});

const draw = (props = {}) =>
  render(
    <MemoryRouter>
      <CodebaseNav
        connectedServices={[{ projectCode: "p", serviceId: "S", root: "/repo" }]}
        projectCode="p"
        openFile={null}
        onOpenFile={() => {}}
        showHelp={false}
        {...props}
      />
    </MemoryRouter>,
  );

beforeEach(() => {
  // jsdom has no layout, so it has no scrollIntoView — the tree calls it whenever a row is revealed.
  window.HTMLElement.prototype.scrollIntoView = () => {};
  asked = { shallow: [], deep: [], search: [] };
  localStorage.clear();
  setHub(makeHub());
});

describe("the codebase tree loads a folder at a time", () => {
  it("reads the ROOT and nothing else on mount — a folder nobody opened is never walked", async () => {
    draw();
    await screen.findByText("src");
    expect(screen.getByText("README.md")).toBeInTheDocument();
    // The thing that must NOT have happened: src (or anything under it) being read unasked.
    expect(asked.shallow).toEqual([""]);
    expect(screen.queryByText("App.js")).not.toBeInTheDocument();
  });

  it("opening a folder fetches it ONCE — closing and reopening does not ask again", async () => {
    draw();
    fireEvent.click(await screen.findByText("src"));
    await screen.findByText("App.js");
    expect(asked.shallow).toEqual(["", "src"]);
    fireEvent.click(screen.getByText("src")); // closed
    fireEvent.click(screen.getByText("src")); // open again
    await screen.findByText("App.js");
    expect(asked.shallow.filter((d) => d === "src")).toHaveLength(1);
  });

  it("REVEALING a deep file loads the folders on the way down — this is how a changed file in the tail becomes reachable", async () => {
    draw({ reveal: { kind: "file", projectCode: "p", path: "src/deep/Tail.js" } });
    // Nothing was loaded under src at mount; the reveal is what pulls both levels in.
    expect(await screen.findByText("Tail.js")).toBeInTheDocument();
    expect(asked.shallow).toEqual(expect.arrayContaining(["", "src", "src/deep"]));
  });

  it("a QUERY goes to disk by name — the answer is not limited to the folders already open", async () => {
    draw();
    await screen.findByText("src");
    fireEvent.change(screen.getByPlaceholderText("filter files…"), { target: { value: "tail" } });
    // src/deep was never opened, so a local filter could not possibly find this row.
    expect(await screen.findByText("src/deep/Tail.js")).toBeInTheDocument();
    await waitFor(() => expect(asked.search.length).toBeGreaterThan(0));
    expect(asked.search[0]).toMatchObject({ query: "tail", names: true });
    expect(asked.shallow).toEqual([""]);
  });

  it("says where a filtered list came from, instead of letting it read as the whole repo", async () => {
    draw();
    await screen.findByText("src");
    fireEvent.change(screen.getByPlaceholderText("filter files…"), { target: { value: "tail" } });
    expect(await screen.findByText(/from disk/)).toBeInTheDocument();
  });

  it("names the folder that hit the cap — not the repo", async () => {
    setHub(
      makeHub({
        listFiles: async (_p, { dir, shallow } = {}) => {
          const key = dir === "." || !dir ? "" : dir;
          if (!shallow) return { ok: true, dir: key, files: [], truncated: false };
          return { ok: true, dir: key, shallow: true, entries: SHALLOW[key] || [], truncated: key === "src" };
        },
      }),
    );
    draw();
    fireEvent.click(await screen.findByText("src"));
    expect(await screen.findByText(/over 4000/)).toHaveTextContent("src");
  });
});

// ─── SEARCHING THE TEXT, NOT THE NAMES ─────────────────────────────────────────────────────────
//
// His ask: *"I don't really need a file filter. I need to be able to search text in the files and
// then have it filtered to the files that have the text… something in the row that shows the
// number of matches."* The thing that can silently fail here is the MERGE — a text hit whose
// filename does not contain the term has to survive the name filter, and the count has to reach
// the row rather than being dropped on the way.

describe("searching file contents", () => {
  it("asks the hub by content, folded to files", async () => {
    draw();
    await screen.findByText("src");
    fireEvent.change(screen.getByPlaceholderText("filter files…"), { target: { value: "tail" } });
    await waitFor(() => expect(asked.search.some((o) => o.byFile)).toBe(true));
    const call = asked.search.find((o) => o.byFile);
    expect(call.query).toBe("tail");
    expect(call.names).toBeFalsy();
  });

  it("a file whose NAME does not match still shows, because its text does", async () => {
    draw();
    await screen.findByText("src");
    fireEvent.change(screen.getByPlaceholderText("filter files…"), { target: { value: "tail" } });
    // "src/App.js" contains neither "tail" in its name nor anything a name filter would keep
    expect(await screen.findByText("src/App.js")).toBeInTheDocument();
  });

  it("the row carries its match count", async () => {
    draw();
    await screen.findByText("src");
    fireEvent.change(screen.getByPlaceholderText("filter files…"), { target: { value: "tail" } });
    const row = await screen.findByText("src/App.js");
    const hits = row.closest("button").querySelector(".codebase-nav__hits");
    expect(hits).not.toBeNull();
    expect(hits.textContent).toBe("7");
  });

  // A NAME MATCH HAS NO COUNT TO GIVE, and a 0 beside it would read as "searched, found none" —
  // the opposite of what happened.
  it("a name-only match carries no count", async () => {
    draw();
    await screen.findByText("src");
    fireEvent.change(screen.getByPlaceholderText("filter files…"), { target: { value: "tail" } });
    const row = await screen.findByText("src/deep/Tail.js");
    expect(row.closest("button").querySelector(".codebase-nav__hits")).toBeNull();
  });

  // AN EXTENSION QUERY IS A SHAPE OF NAME. Grepping for the literal text "*.md" answers a question
  // nobody asked, and on a big repo it is a real walk spent on nothing.
  it("does not grep for an extension query", async () => {
    draw();
    await screen.findByText("src");
    fireEvent.change(screen.getByPlaceholderText("filter files…"), { target: { value: "*.md" } });
    await waitFor(() => expect(asked.search.some((o) => o.names)).toBe(true));
    expect(asked.search.some((o) => o.byFile)).toBe(false);
  });
});

// ─── OPENING OUT OF A SEARCH CARRIES THE SEARCH ────────────────────────────────────────────────
//
// His: *"if you search something and it's in the file, when you click on that file in the panel,
// that file should pop up in the tabs with the selections on those searched areas."* The pane
// marks whatever `term` is, so the whole of it is whether the nav sends the term along — and the
// thing worth pinning is that it sends it ONLY for a row the text search actually found.

describe("opening a file out of a search", () => {
  const openedWith = () => {
    const seen = [];
    return [seen, (d) => seen.push(d)];
  };

  it("a text hit opens with the term, so the pane can mark it", async () => {
    const [seen, onOpenFile] = openedWith();
    draw({ onOpenFile });
    await screen.findByText("src");
    fireEvent.change(screen.getByPlaceholderText("filter files…"), { target: { value: "tail" } });
    const row = await screen.findByText("src/App.js");
    fireEvent.click(row.closest("button"));
    expect(seen).toHaveLength(1);
    expect(seen[0].path).toBe("src/App.js");
    expect(seen[0].find).toBe("tail");
  });

  // A NAME MATCH IS NOT A TEXT MATCH. Marking a file for a word it does not contain would send you
  // to a pane that highlights nothing and looks broken.
  it("a name-only match opens with NO term", async () => {
    const [seen, onOpenFile] = openedWith();
    draw({ onOpenFile });
    await screen.findByText("src");
    fireEvent.change(screen.getByPlaceholderText("filter files…"), { target: { value: "tail" } });
    const row = await screen.findByText("src/deep/Tail.js");
    fireEvent.click(row.closest("button"));
    expect(seen).toHaveLength(1);
    expect(seen[0].find).toBeUndefined();
  });

  it("a preview line opens the file ON that line, with the term", async () => {
    const [seen, onOpenFile] = openedWith();
    draw({ onOpenFile });
    await screen.findByText("src");
    fireEvent.change(screen.getByPlaceholderText("filter files…"), { target: { value: "tail" } });
    await screen.findByText("src/App.js");
    const line = document.querySelector(".codebase-nav__hitline");
    expect(line).not.toBeNull();
    fireEvent.click(line);
    expect(seen).toHaveLength(1);
    expect(seen[0].lines).toEqual([12, 12]);
    expect(seen[0].find).toBe("tail");
  });

  it("the preview shows the matching line, with the term marked inside it", async () => {
    draw();
    await screen.findByText("src");
    fireEvent.change(screen.getByPlaceholderText("filter files…"), { target: { value: "tail" } });
    await screen.findByText("src/App.js");
    const line = document.querySelector(".codebase-nav__hitline");
    expect(line.querySelector(".codebase-nav__hitline-n").textContent).toBe("12");
    expect(line.textContent).toContain("the tail end");
    expect(line.querySelector(".codebase-nav__hitmark").textContent).toBe("tail");
  });

  // FIVE LINES UNDER A ROW THAT COUNTS SEVEN HAS TO SAY SO, or the preview reads as all of them.
  // Seven matches, five shown, so the row owes the reader the other two.
  it("says how many it is not showing", async () => {
    draw();
    await screen.findByText("src");
    fireEvent.change(screen.getByPlaceholderText("filter files…"), { target: { value: "tail" } });
    await screen.findByText("src/App.js");
    expect(document.querySelector(".codebase-nav__hitmore").textContent).toContain("2 more");
  });
});
