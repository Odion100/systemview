import React from "react";
import { render, screen, waitFor, fireEvent, act } from "@testing-library/react";
import StartC from "./StartC";
import ServiceContext from "../../../ServiceContext";

// THE PAGE, OVER REAL ANSWER SHAPES. The sentences are pinned next door in intro.test.js; what is
// worth asserting out here is the three things a component can get wrong on its own: that a page
// with nothing behind it NAMES ITS EMPTINESS rather than drawing a quiet project, that every row
// it draws actually opens its own address through the shared door, and that typing dissolves the
// intro into what is being resolved to.

// THE FILES ARE THE HUB'S, so they are the one thing stubbed — `mock`-prefixed because
// babel-plugin-jest-hoist lifts the factory above every declaration and refuses any other name.
// Every verb REFUSES by default, which is the honest jsdom case and the one the cold page is for.
var mockHost = {};
jest.mock("../../../utils/hostFiles", () => ({
  hostFiles: () => ({
    readFile: async (a) => (mockHost.readFile ? mockHost.readFile(a) : Promise.reject(new Error("no hub in jsdom"))),
    gitState: async () => (mockHost.gitState ? mockHost.gitState() : Promise.reject(new Error("no hub in jsdom"))),
    listFiles: async (a) => (mockHost.listFiles ? mockHost.listFiles(a) : Promise.reject(new Error("no hub in jsdom"))),
  }),
}));

// THE TEXT HALF SPANS PROJECTS NOW — his correction, 2026-12-21, that a new tab had already chosen
// one. The stub keeps the same `mockHost.searchText` seam so every existing case reads unchanged;
// only the SHAPE moved, from one project's `{results}` to every project's `{hits}`.
jest.mock("../../../utils/searchEverywhere", () => ({
  searchEverywhere: async (a) => {
    if (!mockHost.searchText) throw new Error("no hub in jsdom");
    const r = await mockHost.searchText(a);
    return { hits: r.results || r.hits || [], truncated: !!r.truncated, total: r.total || 0, failed: r.failed || [] };
  },
  projectCodes: async () => [],
}));

const BOARD = ".systemview/boards/board.md";

const makeDoor = (over = {}) => ({
  open: true,
  setOpen: jest.fn(),
  path: "",
  setPath: jest.fn(),
  err: "",
  recents: [],
  submit: jest.fn(),
  found: [],
  sel: 0,
  setSel: jest.fn(),
  pick: jest.fn(),
  ...over,
});

const mount = (door, service = {}) =>
  render(
    <ServiceContext.Provider value={{ SystemViewService: service }}>
      <StartC projectCode="systemview" door={door} />
    </ServiceContext.Provider>,
  );

// THE READS LAND AFTER THE FIRST PAINT, so a test that only presses a key still has to let them
// settle — otherwise the page's own state update arrives outside `act` and React says so.
const settle = () => act(async () => {});

beforeEach(() => {
  mockHost = {};
});

describe("a page with nothing behind it", () => {
  it("says the hub answered for none of it, rather than drawing a quiet project", async () => {
    mount(makeDoor());
    await waitFor(() => expect(screen.getByText(/answering for none of it/)).toBeVisible());
    expect(screen.getByText(/not an empty project/)).toBeVisible();
    // the door is still the door — the one thing that works without a hub
    expect(screen.getByPlaceholderText(/Open, navigate or search/)).toBeVisible();
  });

  it("still names the project and reports the git failure instead of a branch", async () => {
    mount(makeDoor());
    await waitFor(() => expect(screen.getByText("systemview")).toBeVisible());
    expect(screen.getByText(/no hub in jsdom/)).toBeVisible();
  });

  // The door's listing effect is gated on `open`; a page that forgets this shows no listing at all.
  it("opens the shared door on mount", async () => {
    const door = makeDoor();
    mount(door);
    expect(door.setOpen).toHaveBeenCalledWith(true);
    await settle();
  });
});

describe("the front page over a project that answers", () => {
  const service = {
    Agent: {
      documentsRegistry: async () => [
        { id: "RFC-073", kind: "rfc", path: "RFCs/RFC-073-the-write-door.md", at: 9, state: { done: false, claims: { total: 7, met: 3 } } },
        { id: "RFC-002", kind: "rfc", path: "RFCs/RFC-002-done-with.md", at: 8, state: { done: true } },
      ],
    },
    SystemView: { projectRoots: async () => ({ systemview: "/Users/odion/Systemly/systemview" }) },
  };

  beforeEach(() => {
    mockHost.readFile = async ({ path }) => {
      if (path === "README.md") return { path, content: "# SystemView\n\nThe IDE he works in, and the npm package.\n" };
      if (path === BOARD) return { path, content: "<!--card 1 by=agent-->\na fact nobody scheduled\n" };
      throw new Error("no such file");
    };
    mockHost.gitState = async () => ({
      ok: true,
      repo: true,
      root: "/Users/odion/Systemly/systemview",
      branch: "main",
      ahead: 1,
      behind: 0,
      changed: [{ path: "src/sass/themes.scss", change: "modified" }],
      log: [{ sha: "abc", subject: "a commit", when: "an hour ago" }],
    });
    mockHost.listFiles = async () => ({ entries: [{ name: "src", dir: true }, { name: "package.json" }] });
  });

  it("leads with the project's own first paragraph, and the file it came out of is a press", async () => {
    const door = makeDoor();
    mount(door, service);
    await waitFor(() => expect(screen.getByText(/The IDE he works in/)).toBeVisible());
    fireEvent.click(screen.getByText("README.md"));
    expect(door.submit).toHaveBeenCalledWith("README.md");
  });

  it("states where he is standing", async () => {
    mount(makeDoor(), service);
    await waitFor(() => expect(screen.getByText("on main · 1 ahead · 1 file uncommitted")).toBeVisible());
  });

  it("draws the uncommitted file as a row that opens it", async () => {
    const door = makeDoor();
    mount(door, service);
    await waitFor(() => expect(screen.getByText("src/sass/themes.scss")).toBeVisible());
    fireEvent.click(screen.getByText("src/sass/themes.scss"));
    expect(door.submit).toHaveBeenCalledWith("src/sass/themes.scss");
  });

  it("lists the unfinished document with how far its claims got, and leaves the finished one out", async () => {
    const door = makeDoor();
    mount(door, service);
    await waitFor(() => expect(screen.getByText("RFC-073")).toBeVisible());
    expect(screen.getByText("3/7 claims")).toBeVisible();
    expect(screen.queryByText("RFC-002")).toBeNull();
    fireEvent.click(screen.getByText("the write door"));
    expect(door.submit).toHaveBeenCalledWith("RFCs/RFC-073-the-write-door.md");
  });

  it("counts the board as one row and opens the board file", async () => {
    const door = makeDoor();
    mount(door, service);
    await waitFor(() => expect(screen.getByText("1 card nobody has resolved")).toBeVisible());
    fireEvent.click(screen.getByText("1 card nobody has resolved"));
    expect(door.submit).toHaveBeenCalledWith(BOARD);
  });

  it("offers the root as something to walk — a folder descends, a file opens", async () => {
    const door = makeDoor();
    mount(door, service);
    await waitFor(() => expect(screen.getByText("src/")).toBeVisible());
    fireEvent.click(screen.getByText("src/"));
    expect(door.setPath).toHaveBeenCalledWith("src/");
    fireEvent.click(screen.getByText("package.json"));
    expect(door.submit).toHaveBeenCalledWith("package.json");
  });

  it("makes the folder on the masthead a browse rather than a caption", async () => {
    const door = makeDoor();
    mount(door, service);
    await waitFor(() => expect(screen.getByTitle("browse this folder")).toBeVisible());
    fireEvent.click(screen.getByTitle("browse this folder"));
    expect(door.setPath).toHaveBeenCalledWith("/Users/odion/Systemly/systemview/");
  });

  it("says so when the project keeps no readme, instead of inventing a summary", async () => {
    mockHost.readFile = async ({ path }) => {
      if (path === BOARD) return { path, content: "" };
      throw new Error("no such file");
    };
    mount(makeDoor(), service);
    await waitFor(() => expect(screen.getByText(/says nothing about itself/)).toBeVisible());
  });

  it("puts the recents it was handed on the page", async () => {
    const door = makeDoor({ recents: ["~/.autobot/presence.md"] });
    mount(door, service);
    await waitFor(() => expect(screen.getByText("~/.autobot/presence.md")).toBeVisible());
    fireEvent.click(screen.getByText("~/.autobot/presence.md"));
    expect(door.submit).toHaveBeenCalledWith("~/.autobot/presence.md");
  });
});

describe("typing — the document resolving into what is being looked for", () => {
  beforeEach(() => {
    mockHost.gitState = async () => ({ ok: true, repo: true, branch: "main", changed: [] });
    mockHost.readFile = async ({ path }) => {
      if (path === "README.md") return { path, content: "the project, in a sentence" };
      throw new Error("no such file");
    };
  });

  it("drops the intro entirely the moment there is a query", async () => {
    mount(makeDoor({ path: "src/or" }));
    await waitFor(() => expect(screen.getByText(/containing it/)).toBeVisible());
    expect(screen.queryByText("the project, in a sentence")).toBeNull();
  });

  it("draws the door's own path matches, and pressing one picks it", async () => {
    const door = makeDoor({ path: "src/", found: [{ name: "organisms", dir: true }, { name: "App.js" }] });
    mount(door);
    await waitFor(() => expect(screen.getByText("organisms/")).toBeVisible());
    fireEvent.click(screen.getByText("App.js"));
    expect(door.pick).toHaveBeenCalledWith({ name: "App.js" });
  });

  // THE ANSWER IS THE SEARCH PAGE'S OWN NOW, so what lands here is its grammar: a match count per
  // file and the query marked inside the row. The old assertion checked `door.submit`, which
  // resolved against THIS TAB'S project — correct while the search was one repo wide and wrong the
  // moment it spanned every one. Rows open through `openAddress` with the hit's own project.
  it("searches with the search page's own answer, counted its way", async () => {
    mockHost.searchText = async () => ({
      results: [{ path: "src/organisms/StartTab/variants.js", matches: 3, line: 12, text: "the inventory" }],
      truncated: false,
      total: 1,
    });
    mount(makeDoor({ path: "inventory" }));
    await waitFor(() => expect(screen.getAllByText(/variants\.js/).length).toBeGreaterThan(0));
    expect(screen.getByText("3 matches")).toBeVisible();
    // and the counts line the other page was praised for — "0 by name · 5 containing it". Matched
    // on the leading COUNT so it cannot be satisfied by the "Files by name" section heading, which
    // is the kind of near-miss that makes a test pass without seeing the thing it names.
    expect(screen.getByText((t) => /^\d+ by name/.test(t))).toBeVisible();
  });

  it("says nothing matched rather than leaving the section blank", async () => {
    mockHost.searchText = async () => ({ results: [], truncated: false, total: 0 });
    mount(makeDoor({ path: "zzzqqq" }));
    await waitFor(() => expect(screen.getByText(/is called/)).toBeVisible());
  });

  // A FAILED HALF NO LONGER TAKES THE WHOLE ANSWER DOWN, which is the property this page gained by
  // using the search page's module: each half owns its failure and says which one died, so a dead
  // grep can never print "nothing contains that" about his repos.
  it("names WHICH half died, rather than reporting nothing found", async () => {
    mockHost.searchText = async () => {
      throw new Error("grep did not run");
    };
    mount(makeDoor({ path: "anything" }));
    // BOTH halves died here, and both say so by name — which is the point: the page reports which
    // question failed rather than collapsing two failures into one empty answer.
    await waitFor(() => expect(screen.getAllByText(/grep did not run/).length).toBe(2));
    expect(screen.getByText(/contents:/)).toBeVisible();
    expect(screen.getByText(/names:/)).toBeVisible();
    expect(screen.queryByText(/no file in any project contains that/)).not.toBeInTheDocument();
  });

  // Content search is project-scoped; an absolute address is somebody navigating the machine, and
  // grepping the project for `/Users/...` would be an answer to a question nobody asked.
  it("does not grep the project for a machine address", async () => {
    const searched = jest.fn(async () => ({ results: [], total: 0 }));
    mockHost.searchText = searched;
    mount(makeDoor({ path: "/Users/odion/Systemly" }));
    await act(() => new Promise((r) => setTimeout(r, 300)));
    expect(searched).not.toHaveBeenCalled();
    expect(screen.getByText(/the list above is the navigation for it/)).toBeVisible();
  });

  it("waits for three characters before it searches at all", async () => {
    const searched = jest.fn(async () => ({ results: [], total: 0 }));
    mockHost.searchText = searched;
    mount(makeDoor({ path: "ab" }));
    await act(() => new Promise((r) => setTimeout(r, 300)));
    expect(searched).not.toHaveBeenCalled();
    expect(screen.getByText(/three characters/)).toBeVisible();
  });
});

describe("the baseline's keyboard, carried over rather than reinvented", () => {
  const found = [{ name: "a.js" }, { name: "b.js" }, { name: "c.js" }];
  const box = () => screen.getByPlaceholderText(/Open, navigate or search/);

  it("wraps on the arrows", async () => {
    const door = makeDoor({ path: "x", found, sel: 2 });
    mount(door);
    fireEvent.keyDown(box(), { key: "ArrowDown" });
    expect(door.setSel).toHaveBeenCalledWith(0);
    fireEvent.keyDown(box(), { key: "ArrowUp" });
    expect(door.setSel).toHaveBeenCalledWith(1);
    await settle();
  });

  it("completes a file on Tab without opening it, and descends a directory", async () => {
    const door = makeDoor({ path: "src/b", found: [{ name: "b.js" }], sel: 0 });
    mount(door);
    fireEvent.keyDown(box(), { key: "Tab" });
    expect(door.setPath).toHaveBeenCalledWith("src/b.js");
    expect(door.submit).not.toHaveBeenCalled();

    const dirDoor = makeDoor({ path: "src/o", found: [{ name: "organisms", dir: true }], sel: 0 });
    mount(dirDoor);
    fireEvent.keyDown(screen.getAllByPlaceholderText(/Open, navigate or search/)[1], { key: "Tab" });
    expect(dirDoor.pick).toHaveBeenCalledWith({ name: "organisms", dir: true });
    await settle();
  });

  it("commits on Enter — the selected match, or the raw address when nothing matched", async () => {
    const door = makeDoor({ path: "x", found, sel: 1 });
    mount(door);
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(door.pick).toHaveBeenCalledWith({ name: "b.js" });

    const bare = makeDoor({ path: "/etc/hosts" });
    mount(bare);
    fireEvent.keyDown(screen.getAllByPlaceholderText(/Open, navigate or search/)[1], { key: "Enter" });
    expect(bare.submit).toHaveBeenCalledWith("/etc/hosts");
    await settle();
  });
});

// THE TEXT HALF SPANS EVERY PROJECT, AND THE SENTENCES AROUND IT STILL SAID "THIS PROJECT" — the
// front page above is legitimately about the repo he is standing in; the search below it is not.
describe("the text half says what it actually searched", () => {
  it("NAMES a project it could not read, instead of folding it into 'nothing matched'", async () => {
    mockHost.searchText = async () => ({ results: [], truncated: false, total: 0, failed: [{ code: "beta", error: "no folder" }] });
    mount(makeDoor({ path: "zzzqqq" }));
    await waitFor(() => expect(screen.getByText(/could not read beta/)).toBeVisible());
  });

  it("does not claim the emptiness belongs to this project when it asked every one", async () => {
    mockHost.searchText = async () => ({ results: [], truncated: false, total: 0, failed: [] });
    mount(makeDoor({ path: "zzzqqq" }));
    await waitFor(() => expect(screen.getByText(/is called/)).toBeVisible());
  });

  it("does not promise one project in the box it types into", async () => {
    mount(makeDoor());
    expect(screen.getByPlaceholderText(/Open, navigate or search/).placeholder).not.toMatch(/this project/);
    await settle();
  });
});

// THE WAY BACK, AGAINST THE PROJECT NAME. He said it three times, and the third time named the
// reason I had missed it: *"now I see you have some dumb shit above it that I didn't see, that's
// why I was confused."* The control existed — as a row of its own above the masthead, which is not
// where anybody looks. You arrive by pressing a project's NAME, so the way out belongs on that line.
describe("the caret beside the project", () => {
  it("sits on the same line as the name, and goes back when pressed", async () => {
    const onBack = jest.fn();
    render(
      <ServiceContext.Provider value={{ SystemViewService: {} }}>
        <StartC projectCode="systemview" door={makeDoor()} onBack={onBack} />
      </ServiceContext.Provider>,
    );
    // THE HEADING, not any mention of the code — the cold-page sentence names the project too.
    const title = await screen.findByRole("heading", { name: "systemview" });
    const back = screen.getByLabelText("Back to the new tab");
    // ON THE SAME LINE — a block button above the title is how this got missed in the first place.
    expect(back.parentElement).toBe(title.parentElement);
    fireEvent.click(back);
    expect(onBack).toHaveBeenCalled();
    await settle();
  });

  // A CARET THAT LEADS NOWHERE LIES. The page is also opened directly, with no overview behind it.
  it("is absent when there is nowhere behind this page", async () => {
    render(
      <ServiceContext.Provider value={{ SystemViewService: {} }}>
        <StartC projectCode="systemview" door={makeDoor()} />
      </ServiceContext.Provider>,
    );
    await screen.findByRole("heading", { name: "systemview" });
    expect(screen.queryByLabelText("Back to the new tab")).toBeNull();
    await settle();
  });
});
