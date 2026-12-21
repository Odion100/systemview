import React from "react";
import { render, screen, waitFor, fireEvent, act } from "@testing-library/react";
import StartD1 from "./StartD1";
import ServiceContext from "../../../ServiceContext";

// THE PAGE, OVER REAL ANSWER SHAPES. The sentences it derives are pinned next door in
// `c/intro.test.js` — this page reuses that computation rather than re-deriving it, so what is
// worth asserting out here is only what a component can get wrong on its own:
//
//   · the two STATES, and that one zooms into the other and back out again (the thing he said was
//     missed: *"you gotta be able to go back to No Project"*);
//   · that all four destinations are reachable from the no-project state;
//   · that every row opens ITS OWN address, in the project it belongs to and not in the tab's;
//   · and that a read which FAILED says so, instead of leaving a section that reads as "none".

var mockHost = {};
// `mock`-prefixed because babel-plugin-jest-hoist lifts the factory above every declaration and
// refuses any other name. Every verb REFUSES by default, which is the honest jsdom case and the one
// the cold page exists for. The project code is handed through, because a page that can pick a
// project has to be checked for asking about the RIGHT one.
jest.mock("../../../utils/hostFiles", () => ({
  hostFiles: (code) => ({
    readFile: async (a) => (mockHost.readFile ? mockHost.readFile({ ...a, code }) : Promise.reject(new Error("no hub in jsdom"))),
    gitState: async () => (mockHost.gitState ? mockHost.gitState(code) : Promise.reject(new Error("no hub in jsdom"))),
    listFiles: async (a) => (mockHost.listFiles ? mockHost.listFiles({ ...a, code }) : Promise.reject(new Error("no hub in jsdom"))),
  }),
}));

const BOARD = ".systemview/boards/board.md";

const makeDoor = (over = {}) => ({ err: "", recents: [], submit: jest.fn(), setPath: jest.fn(), ...over });

const mount = (props = {}, service = {}) =>
  render(
    <ServiceContext.Provider value={{ SystemViewService: service }}>
      <StartD1 {...props} />
    </ServiceContext.Provider>,
  );

// The reads land after the first paint, so even a test that only presses a key has to let them
// settle — otherwise the page's own state update arrives outside `act` and React says so.
// (It cannot be `act(async () => {})` — an EMPTY act body is a lint error, and the lint ratchet
// fails the build on a worse count than it inherited.)
const settle = () =>
  act(async () => {
    await Promise.resolve();
  });

// A hub that answers for two projects and one registry full of documents.
const service = (over = {}) => ({
  SystemView: { projectRoots: async () => ({ systemview: "/Users/odion/Systemly/systemview", beta: "/Users/odion/beta" }) },
  Agent: {
    documentsRegistry: async () => [
      { id: "RFC-073", kind: "rfc", project: "systemview", path: "RFCs/RFC-073-the-write-door.md", at: 9, state: { done: false, claims: { total: 7, met: 3 } } },
      { id: "RFC-002", kind: "rfc", project: "systemview", path: "RFCs/RFC-002-done-with.md", at: 8, state: { done: true } },
      { id: "G-12", kind: "gap", project: "beta", path: "gaps/G-12-a-hole.md", at: 7, state: {} },
    ],
  },
  ...over,
});

beforeEach(() => {
  mockHost = {};
});

describe("NO PROJECT — the state the + actually opens in", () => {
  it("names the state, and lists every project with what it left unfinished", async () => {
    mockHost.gitState = async (code) => ({
      ok: true,
      repo: true,
      branch: code === "beta" ? "wip" : "main",
      changed: code === "beta" ? [] : [{ path: "src/sass/themes.scss", change: "modified" }],
    });
    mount({ door: makeDoor() }, service());

    expect(screen.getByText("New tab")).toBeVisible();
    await waitFor(() => expect(screen.getByText("systemview")).toBeVisible());
    expect(screen.getByText("beta")).toBeVisible();
    // the standing line, per project, and the registry's count of what is open in each
    await waitFor(() => expect(screen.getByText("on main · 1 file uncommitted")).toBeVisible());
    expect(screen.getByText("on wip · nothing uncommitted")).toBeVisible();
    // one each: systemview's RFC-073 (RFC-002 is done and does not count) and beta's G-12
    expect(screen.getAllByText("1 unfinished")).toHaveLength(2);
  });

  it("zooms into a project when its row is pressed, and back out again", async () => {
    mockHost.gitState = async () => ({ ok: true, repo: true, branch: "main", changed: [] });
    mount({ door: makeDoor() }, service());

    await waitFor(() => expect(screen.getByText("beta")).toBeVisible());
    fireEvent.click(screen.getByText("beta"));
    // the masthead is now the project's, and the gap registered against IT is on the page
    await waitFor(() => expect(screen.getByText("G-12")).toBeVisible());
    expect(screen.queryByText("New tab")).toBeNull();

    fireEvent.click(screen.getByText("‹ every project"));
    await waitFor(() => expect(screen.getByText("New tab")).toBeVisible());
    await settle();
  });

  it("carries the two project-less surfaces as rows", async () => {
    const onNavigate = jest.fn();
    mount({ door: makeDoor(), onNavigate }, service());
    await settle();

    expect(screen.getByText("Project-less, like this tab")).toBeVisible();
    fireEvent.click(screen.getByText("Dashboard"));
    expect(onNavigate).toHaveBeenCalledWith("dash");
    fireEvent.click(screen.getByText("How we work"));
    expect(onNavigate).toHaveBeenCalledWith("how");
  });

  it("hands typing straight over, and opens the results page empty on ⏎", async () => {
    const onSearch = jest.fn();
    mount({ door: makeDoor(), onSearch }, service());
    const box = screen.getByLabelText(/Search every project/);

    fireEvent.change(box, { target: { value: "lazyTree" } });
    expect(onSearch).toHaveBeenCalledWith("lazyTree");

    fireEvent.change(box, { target: { value: "" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onSearch).toHaveBeenCalledWith("");
    await settle();
  });

  it("says the project list did not come back, rather than showing a machine with no projects", async () => {
    mount({ door: makeDoor() }, { SystemView: { projectRoots: async () => { throw new Error("the hub is not connected yet"); } } });
    await waitFor(() => expect(screen.getByText(/The project list did not come back/)).toBeVisible());
    expect(screen.getByText(/not a machine with\s+no projects on it/)).toBeVisible();
  });

  it("refuses to call a project's unfinished work zero when the registry never answered", async () => {
    mockHost.gitState = async () => ({ ok: true, repo: true, branch: "main", changed: [] });
    mount({ door: makeDoor() }, service({ Agent: {} }));
    await waitFor(() => expect(screen.getByText(/The document registry did not answer/)).toBeVisible());
    expect(screen.getByText(/none of them is claiming nothing is/)).toBeVisible();
    // and no row invents a count
    expect(screen.queryByText("nothing unfinished")).toBeNull();
  });
});

describe("WITH A PROJECT — the front page, zoomed in", () => {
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
      changed: [{ path: "src/sass/themes.scss", change: "modified" }],
    });
    mockHost.listFiles = async () => ({ entries: [{ name: "src", dir: true }, { name: "package.json" }] });
  });

  it("leads with the project's own first paragraph, and the file it came from is a press", async () => {
    const door = makeDoor();
    mount({ projectCode: "systemview", door }, service());
    await waitFor(() => expect(screen.getByText(/The IDE he works in/)).toBeVisible());
    fireEvent.click(screen.getByText("README.md"));
    expect(door.submit).toHaveBeenCalledWith("README.md");
  });

  it("states where he is standing", async () => {
    mount({ projectCode: "systemview", door: makeDoor() }, service());
    await waitFor(() => expect(screen.getByText("on main · 1 ahead · 1 file uncommitted")).toBeVisible());
  });

  it("puts the board, the unfinished document and the file in flight in ONE ledger, each opening its own address", async () => {
    const door = makeDoor();
    mount({ projectCode: "systemview", door }, service());
    await waitFor(() => expect(screen.getByText("Open here")).toBeVisible());

    await waitFor(() => expect(screen.getByText("1 card nobody has resolved")).toBeVisible());
    fireEvent.click(screen.getByText("1 card nobody has resolved"));
    expect(door.submit).toHaveBeenCalledWith(BOARD);

    expect(screen.getByText("RFC-073")).toBeVisible();
    expect(screen.getByText("3/7 claims")).toBeVisible();
    expect(screen.queryByText("RFC-002")).toBeNull(); // finished, and the other project's gap is not here
    expect(screen.queryByText("G-12")).toBeNull();
    fireEvent.click(screen.getByText("the write door"));
    expect(door.submit).toHaveBeenCalledWith("RFCs/RFC-073-the-write-door.md");

    fireEvent.click(screen.getByText("src/sass/themes.scss"));
    expect(door.submit).toHaveBeenCalledWith("src/sass/themes.scss");
  });

  // A FOLDER IS WALKED *HERE*, NOT SOMEWHERE ELSE. This asserted the press handed off to the
  // separate file-navigation page — and it passed an address that page never received, so the old
  // behaviour threw you onto another surface AND dropped the path. His ruling: *"I didn't say that
  // that one routed to that one."* This page has its own search and navigation; a folder goes in
  // its own box, which is what `./` already meant here.
  it("offers the root as something to walk — a folder goes in THIS page's box, a file opens", async () => {
    const door = makeDoor();
    const onNavigate = jest.fn();
    mount({ projectCode: "systemview", door, onNavigate }, service());
    await waitFor(() => expect(screen.getByText("src/")).toBeVisible());
    fireEvent.click(screen.getByText("src/"));
    expect(door.setPath).toHaveBeenCalledWith("src/");
    expect(onNavigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("package.json"));
    expect(door.submit).toHaveBeenCalledWith("package.json");
  });

  it("reports a git read that FAILED as a failure, never as a clean tree", async () => {
    mockHost.gitState = async () => ({ ok: false, error: "git did not run here" });
    mount({ projectCode: "systemview", door: makeDoor() }, service());
    await waitFor(() => expect(screen.getByText(/No file in flight is listed here/)).toBeVisible());
    expect(screen.getByText(/That is not a clean tree/)).toBeVisible();
  });

  it("says so when the project keeps no readme, instead of inventing a summary", async () => {
    mockHost.readFile = async ({ path }) => {
      if (path === BOARD) return { path, content: "" };
      throw new Error("no such file");
    };
    mount({ projectCode: "systemview", door: makeDoor() }, service());
    await waitFor(() => expect(screen.getByText(/says nothing about itself/)).toBeVisible());
  });

  it("says the hub answered for none of it, rather than drawing a quiet project", async () => {
    mockHost = {}; // every verb refuses, and the registry with it
    mount({ projectCode: "systemview", door: makeDoor() }, {});
    await waitFor(() => expect(screen.getByText(/answering for none of it/)).toBeVisible());
    expect(screen.getByText(/not an empty project/)).toBeVisible();
    // the box is the one thing that still works without a hub
    expect(screen.getByLabelText(/Search every project/)).toBeVisible();
  });

  // A project PICKED ON THIS PAGE is not the tab's project, and the shared door resolves against the
  // TAB — so a row under a foreign project has to open through the opener that says which project
  // it means, or it would quietly open this repo's file of that name, or none.
  it("opens a foreign project's address in THAT project, not in the tab's", async () => {
    const door = makeDoor();
    const seen = [];
    const listen = (e) => seen.push(e.detail);
    window.addEventListener("sv:openFileInNav", listen);
    try {
      mount({ projectCode: "systemview", door }, service());
      await waitFor(() => expect(screen.getByText("‹ every project")).toBeVisible());
      fireEvent.click(screen.getByText("‹ every project"));
      await waitFor(() => expect(screen.getByText("beta")).toBeVisible());
      fireEvent.click(screen.getByText("beta"));
      await waitFor(() => expect(screen.getByText("a hole")).toBeVisible());
      fireEvent.click(screen.getByText("a hole"));
      expect(door.submit).not.toHaveBeenCalled();
      expect(seen).toContainEqual(expect.objectContaining({ projectCode: "beta", path: "gaps/G-12-a-hole.md" }));
    } finally {
      window.removeEventListener("sv:openFileInNav", listen);
    }
  });

  it("keeps the two project-less surfaces reachable from inside a project", async () => {
    const onNavigate = jest.fn();
    mount({ projectCode: "systemview", door: makeDoor(), onNavigate }, service());
    await waitFor(() => expect(screen.getByText("Across every project")).toBeVisible());
    fireEvent.click(screen.getByText("Dashboard"));
    expect(onNavigate).toHaveBeenCalledWith("dash");
  });

  it("puts the recents it was handed on the page", async () => {
    const door = makeDoor({ recents: ["~/.autobot/presence.md"] });
    mount({ projectCode: "systemview", door }, service());
    await waitFor(() => expect(screen.getByText("~/.autobot/presence.md")).toBeVisible());
    fireEvent.click(screen.getByText("~/.autobot/presence.md"));
    expect(door.submit).toHaveBeenCalledWith("~/.autobot/presence.md");
  });
});

describe("standalone — no props at all", () => {
  it("renders the no-project state and refuses quietly instead of throwing", async () => {
    render(<StartD1 />);
    expect(screen.getByText("New tab")).toBeVisible();
    await waitFor(() => expect(screen.getByText(/has no hub to ask for the project list/)).toBeVisible());
    // pressing a door with no handler wired must not take the page down
    fireEvent.click(screen.getByText("Dashboard"));
    expect(screen.getByText("New tab")).toBeVisible();
    await settle();
  });
});
