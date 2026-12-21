import React from "react";
import { render, screen, waitFor, fireEvent, act } from "@testing-library/react";
import StartD2, { WAYS, standingLine, projectOrder } from "./StartD2";
import ServiceContext from "../../../ServiceContext";

// WHAT THIS PAGE HAS TO DO, IN HIS TERMS. The claims here are his ruling, one test each: there is a
// No Project state and it is a real display; the four ways in are all four reachable and two of them
// are project-less surfaces; a project opens IN PLACE and rises; you can get back; and nothing on
// the page ever reports a zero it did not measure.
//
// THE DERIVATIONS ARE NOT RE-TESTED HERE. Every sentence inside an open project comes out of
// `c/intro.js`, which has its own suite next door; what is worth asserting out here is the three
// things a component can get wrong on its own — which state it is in, that each row opens ITS OWN
// project's address, and that an unread answer never comes out looking like a measured one.

// mock-prefixed because babel-plugin-jest-hoist lifts these factories above every declaration and
// refuses any other name.
var mockGit = {};
var mockFiles = {};
var mockDocs = {};
var mockRoots = null;
var mockRootsErr = "";
var mockOpened = [];

jest.mock("../../../utils/hostFiles", () => ({
  hostFiles: (code) => ({
    gitState: async () => {
      if (!(code in mockGit)) throw new Error(`no hub in jsdom (${code})`);
      const g = mockGit[code];
      if (g instanceof Error) throw g;
      return g;
    },
    readFile: async ({ path }) => {
      const f = (mockFiles[code] || {})[path];
      if (f == null) throw new Error("no such file");
      return { path, content: f };
    },
    listFiles: async () => {
      const e = mockFiles[`${code}:root`];
      if (!e) throw new Error("could not list that folder");
      return { entries: e };
    },
  }),
}));

jest.mock("../../../atoms/Markdown/openRef", () => ({
  openAddress: (d) => {
    mockOpened.push(d);
    return d;
  },
}));

const BOARD = ".systemview/boards/board.md";

const service = () => ({
  SystemView: {
    projectRoots: async () => {
      if (mockRootsErr) throw new Error(mockRootsErr);
      return mockRoots || {};
    },
  },
  Agent: { documentsRegistry: async ({ projectCode }) => (projectCode in mockDocs ? mockDocs[projectCode] : null) },
});

const makeDoor = (over = {}) => ({ recents: [], err: "", submit: jest.fn(), ...over });

const mount = (props = {}) =>
  render(
    <ServiceContext.Provider value={{ SystemViewService: service() }}>
      <StartD2 door={makeDoor()} {...props} />
    </ServiceContext.Provider>,
  );

// The reads land after the first paint, so even a test that only presses a key has to let them
// settle or React reports a state update outside `act`.
const settle = () =>
  act(async () => {
    await Promise.resolve();
  });

beforeEach(() => {
  mockGit = {};
  mockFiles = {};
  mockDocs = {};
  mockRoots = null;
  mockRootsErr = "";
  mockOpened = [];
});

// ── THE PURE HALVES ────────────────────────────────────────────────────────────────────────────

describe("standingLine", () => {
  it("keeps not-read-yet, failed and answered apart", () => {
    expect(standingLine(undefined)).toBe("reading…");
    expect(standingLine({ reading: true })).toBe("reading…");
    expect(standingLine({ error: "git did not run here" })).toBe("git did not run here");
    expect(standingLine({ git: { ok: true, repo: true, branch: "main", changed: [] } })).toBe("on main · nothing uncommitted");
  });

  // The one that matters: a failed read must never borrow the clean-tree sentence.
  it("never reports a clean tree for a read that failed", () => {
    expect(standingLine({ error: "ENOENT" })).not.toMatch(/uncommitted/);
  });
});

describe("projectOrder", () => {
  const codes = ["autobot", "fleetview", "systemview"];

  it("is alphabetical with nothing chosen, and lifts the chosen row to the top", () => {
    expect(projectOrder(codes, "", "")).toEqual(codes);
    expect(projectOrder(codes, "systemview", "")).toEqual(["systemview", "autobot", "fleetview"]);
  });

  it("narrows in place when filtered, keeping the order", () => {
    expect(projectOrder(codes, "", "view")).toEqual(["fleetview", "systemview"]);
  });

  // "come in with a project right away" cannot depend on a second read having succeeded.
  it("still shows a chosen project the list never mentioned", () => {
    expect(projectOrder([], "manager", "")).toEqual(["manager"]);
    expect(projectOrder(codes, "manager", "")).toEqual(["manager", ...codes]);
  });

  it("leaves a chosen project out when the filter genuinely excludes it", () => {
    expect(projectOrder(codes, "manager", "view")).toEqual(["fleetview", "systemview"]);
  });
});

// ── NO PROJECT: THE STATE HIS RULING SAID WAS MISSING ──────────────────────────────────────────

describe("the no-project state", () => {
  it("is a display, not an absence — it names the place and counts the machine", async () => {
    mockRoots = { autobot: "/a", systemview: "/s" };
    mount();
    expect(screen.getByRole("heading", { name: "No project" })).toBeVisible();
    await waitFor(() => expect(screen.getByText("2 projects on this machine")).toBeVisible());
  });

  it("offers all four ways in, and says what is behind each", async () => {
    mockRoots = {};
    mount();
    for (const w of WAYS) expect(screen.getByText(w.name)).toBeVisible();
    expect(screen.getByText("Dashboard")).toBeVisible();
    expect(screen.getByText("How we work")).toBeVisible();
    expect(screen.getByText(/none of these needs a project/)).toBeVisible();
    await settle();
  });

  it("asks the shell for the three ways that LEAVE, by the names the tab strip uses", async () => {
    mockRoots = {};
    const onNavigate = jest.fn();
    mount({ onNavigate });
    fireEvent.click(screen.getByText("File navigation"));
    fireEvent.click(screen.getByText("Dashboard"));
    fireEvent.click(screen.getByText("How we work"));
    expect(onNavigate.mock.calls.map(([w]) => w)).toEqual(["files", "dash", "how"]);
    await settle();
  });

  // The search door is the one that goes nowhere: it is already this page.
  it("never asks the shell to navigate for the search door — it takes the box back", async () => {
    mockRoots = {};
    const onNavigate = jest.fn();
    mount({ onNavigate });
    fireEvent.click(screen.getByText("Project search"));
    expect(onNavigate).not.toHaveBeenCalled();
    expect(screen.getByPlaceholderText(/Search every project/)).toHaveFocus();
    await settle();
  });

  it("hands typing over to the search page rather than answering it", async () => {
    mockRoots = {};
    const onSearch = jest.fn();
    mount({ onSearch });
    fireEvent.change(screen.getByPlaceholderText(/Search every project/), { target: { value: "lazyTree" } });
    expect(onSearch).toHaveBeenCalledWith("lazyTree");
    await settle();
  });

  it("shows where you were, and opens those through the door that resolves typed strings", async () => {
    mockRoots = {};
    const door = makeDoor({ recents: ["~/notes.txt"] });
    render(
      <ServiceContext.Provider value={{ SystemViewService: service() }}>
        <StartD2 door={door} />
      </ServiceContext.Provider>,
    );
    fireEvent.click(screen.getByText("~/notes.txt"));
    expect(door.submit).toHaveBeenCalledWith("~/notes.txt");
    await settle();
  });

  it("renders standalone, with no door and no callbacks at all", async () => {
    render(
      <ServiceContext.Provider value={{ SystemViewService: {} }}>
        <StartD2 />
      </ServiceContext.Provider>,
    );
    expect(screen.getByRole("heading", { name: "No project" })).toBeVisible();
    await waitFor(() => expect(screen.getByText(/the hub is not connected to this window/)).toBeVisible());
  });
});

// ── THE SHELF ──────────────────────────────────────────────────────────────────────────────────

describe("the shelf", () => {
  it("draws every project and fills each one's standing in as it answers", async () => {
    mockRoots = { autobot: "/a", systemview: "/s" };
    mockGit = {
      autobot: { ok: true, repo: true, branch: "main", changed: [] },
      systemview: { ok: true, repo: true, branch: "d2-front-page", changed: [{ path: "src/App.js", change: "modified" }] },
    };
    mount();
    await waitFor(() => expect(screen.getByText("on main · nothing uncommitted")).toBeVisible());
    expect(screen.getByText("on d2-front-page · 1 file uncommitted")).toBeVisible();
  });

  it("says a project's read failed instead of drawing it as a clean tree", async () => {
    mockRoots = { gone: "/gone" };
    mockGit = { gone: new Error("ENOENT: that folder is not there any more") };
    mount();
    await waitFor(() => expect(screen.getByText(/ENOENT: that folder is not there any more/)).toBeVisible());
    expect(screen.queryByText(/nothing uncommitted/)).toBeNull();
  });

  // A dropped call must never be reported as "you have no projects".
  it("names a failed project list rather than claiming the machine is empty", async () => {
    mockRootsErr = "the hub refused";
    mount();
    await waitFor(() => expect(screen.getByText(/The hub did not answer for the list of projects/)).toBeVisible());
    expect(screen.getByText(/Nothing on this page is a claim that you have none/)).toBeVisible();
  });

  it("says the machine really is empty differently, when the list answered", async () => {
    mockRoots = {};
    mount();
    await waitFor(() => expect(screen.getByText(/it knows no projects on this machine/)).toBeVisible());
  });
});

// ── A PROJECT, OPENED IN PLACE ─────────────────────────────────────────────────────────────────

describe("opening a project", () => {
  beforeEach(() => {
    mockRoots = { autobot: "/a", systemview: "/Users/odion/Systemly/systemview" };
    mockGit = {
      autobot: { ok: true, repo: true, branch: "main", changed: [] },
      systemview: { ok: true, repo: true, branch: "main", changed: [{ path: "src/sass/themes.scss", change: "modified" }] },
    };
    mockFiles = {
      systemview: {
        "README.md": "# SystemView\n\nThe IDE he works in, and the npm package.\n",
        [BOARD]: "<!--card 1 by=agent-->\na fact nobody scheduled\n",
      },
      "systemview:root": [{ name: "src", dir: true }, { name: "package.json" }],
    };
    mockDocs = {
      systemview: [
        { id: "RFC-073", kind: "rfc", path: "RFCs/RFC-073-the-write-door.md", at: 9, state: { done: false, claims: { total: 7, met: 3 } } },
        { id: "RFC-002", kind: "rfc", path: "RFCs/RFC-002-finished.md", at: 8, state: { done: true } },
      ],
    };
  });

  it("unfolds the front page under the row, and lifts that row to the top", async () => {
    mount();
    await waitFor(() => expect(screen.getByText("on main · 1 file uncommitted")).toBeVisible());
    fireEvent.click(screen.getByText("systemview"));
    await waitFor(() => expect(screen.getByText(/The IDE he works in/)).toBeVisible());

    // the project's own facts, through intro.js
    expect(screen.getByText("src/sass/themes.scss")).toBeVisible();
    expect(screen.getByText("the write door")).toBeVisible();
    expect(screen.getByText("3/7 claims")).toBeVisible();
    expect(screen.getByText("1 card nobody has resolved")).toBeVisible();
    expect(screen.getByText("src/")).toBeVisible();
    // a finished document is not waiting on anybody
    expect(screen.queryByText("finished")).toBeNull();

    // THE LIFT: the chosen project is now the first row of the shelf.
    const codes = screen.getAllByText(/^(autobot|systemview)$/).map((n) => n.textContent);
    expect(codes[0]).toBe("systemview");
  });

  it("comes in with a project already open when the tab carries one", async () => {
    mount({ projectCode: "systemview" });
    expect(screen.getByRole("heading", { name: "systemview" })).toBeVisible();
    await waitFor(() => expect(screen.getByText(/The IDE he works in/)).toBeVisible());
    expect(screen.getByText("/Users/odion/Systemly/systemview")).toBeVisible();
  });

  it("goes back to No Project, which is a state and not a thing it falls out of", async () => {
    mount({ projectCode: "systemview" });
    await waitFor(() => expect(screen.getByText(/The IDE he works in/)).toBeVisible());
    fireEvent.click(screen.getByText(/all projects/));
    expect(screen.getByRole("heading", { name: "No project" })).toBeVisible();
    await waitFor(() => expect(screen.queryByText(/The IDE he works in/)).toBeNull());
  });

  // The shelf spans the machine, so a row's address belongs to ITS project — never to the page's.
  it("opens every row against the project the row is in", async () => {
    mount({ projectCode: "autobot" });
    await settle();
    fireEvent.click(screen.getByText("systemview"));
    await waitFor(() => expect(screen.getByText("src/sass/themes.scss")).toBeVisible());
    fireEvent.click(screen.getByText("src/sass/themes.scss"));
    expect(mockOpened).toContainEqual({ projectCode: "systemview", path: "src/sass/themes.scss", machine: undefined });
  });
});

// ── ABSENCE STATED, SECTION BY SECTION ─────────────────────────────────────────────────────────

describe("a project that cannot answer", () => {
  it("says the hub answered for none of it, rather than drawing a quiet project", async () => {
    mockRoots = { ghost: "/ghost" };
    mockGit = { ghost: new Error("no hub in jsdom") };
    mount({ projectCode: "ghost" });
    await waitFor(() => expect(screen.getByText(/answering for none of it/)).toBeVisible());
    expect(screen.getByText(/not an empty project/)).toBeVisible();
  });

  // The failure this page exists to avoid: a section with no rows reading as "this project has none".
  it("names each refused read instead of leaving a section looking like a measured zero", async () => {
    mockRoots = { quiet: "/quiet" };
    mockGit = { quiet: { ok: true, repo: true, branch: "main", changed: [] } };
    mockFiles = { "quiet:root": [{ name: "src", dir: true }] };
    mockDocs = {}; // the registry refuses for this project
    mount({ projectCode: "quiet" });
    await waitFor(() => expect(screen.getByText(/the documents registry did not answer for this project/)).toBeVisible());
    expect(screen.getByText(/there is no board here to read/)).toBeVisible();
    expect(screen.getByText(/This project says nothing about itself/)).toBeVisible();
    // and the one real zero it DID measure is said as a measured one
    expect(screen.getByText(/nothing here is waiting to be committed/)).toBeVisible();
  });

  it("says a project is owed nothing only when both halves actually answered", async () => {
    mockRoots = { done: "/done" };
    mockGit = { done: { ok: true, repo: true, branch: "main", changed: [] } };
    // THE STATE IS THE FIRST WORD OF THE ACCOUNT, not an attribute on the stamp — `boardFormat`'s
    // own rule, and getting it wrong here is what first made this test claim an open card.
    mockFiles = {
      done: { [BOARD]: "<!--card 1 by=agent-->\nall done\n<!--status by=agent ts=1-->\nresolved — he can delete it\n" },
      "done:root": [{ name: "src", dir: true }],
    };
    mockDocs = { done: [] };
    mount({ projectCode: "done" });
    await waitFor(() => expect(screen.getByText(/this project is owed nothing/)).toBeVisible());
  });
});

// ── ONE CURSOR OVER THE WHOLE PAGE ─────────────────────────────────────────────────────────────

describe("the keyboard", () => {
  it("walks the ways in and then the projects, from the box", async () => {
    mockRoots = { autobot: "/a" };
    mockGit = { autobot: { ok: true, repo: true, branch: "main", changed: [] } };
    const onNavigate = jest.fn();
    mount({ onNavigate });
    const box = screen.getByPlaceholderText(/Search every project/);
    fireEvent.keyDown(box, { key: "ArrowDown" }); // way 2 — file navigation
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onNavigate).toHaveBeenCalledWith("files");
    await settle();
  });

  it("reaches past the ways to a project, and Escape closes it again", async () => {
    mockRoots = { autobot: "/a" };
    mockGit = { autobot: { ok: true, repo: true, branch: "main", changed: [] } };
    mockFiles = { "autobot:root": [{ name: "electron", dir: true }] };
    mount();
    await waitFor(() => expect(screen.getByText("on main · nothing uncommitted")).toBeVisible());
    const box = screen.getByPlaceholderText(/Search every project/);
    for (let i = 0; i < WAYS.length; i += 1) fireEvent.keyDown(box, { key: "ArrowDown" });
    fireEvent.keyDown(box, { key: "Enter" });
    await waitFor(() => expect(screen.getByRole("heading", { name: "autobot" })).toBeVisible());
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.getByRole("heading", { name: "No project" })).toBeVisible();
    await settle();
  });
});
