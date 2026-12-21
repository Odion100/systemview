import React from "react";
import { render, screen, waitFor, fireEvent, act } from "@testing-library/react";
import StartD3 from "./StartD3";
import ServiceContext from "../../../ServiceContext";

// THE PAGE, OVER REAL ANSWER SHAPES. The arithmetic is pinned next door in board.test.js; what is
// worth asserting out here is what a component can get wrong on its own: that the tab OPENS on the
// four doors and each one reaches the right place, that picking a project turns the same board into
// that project's front page and ⌫ comes back, that the whole thing walks with no mouse at all, and
// that a page with nothing behind it NAMES its emptiness instead of drawing a quiet project.

// THE FILES ARE THE HUB'S, so they are the one thing stubbed — `mock`-prefixed because
// babel-plugin-jest-hoist lifts the factory above every declaration and refuses any other name.
// Every verb REFUSES by default, which is the honest jsdom case and the one the cold page is for.
var mockHost = {};
jest.mock("../../../utils/hostFiles", () => ({
  hostFiles: (code) => ({
    readFile: async (a) => (mockHost.readFile ? mockHost.readFile({ ...a, code }) : Promise.reject(new Error("no hub in jsdom"))),
    gitState: async () => (mockHost.gitState ? mockHost.gitState(code) : Promise.reject(new Error("no hub in jsdom"))),
    listFiles: async (a) => (mockHost.listFiles ? mockHost.listFiles({ ...a, code }) : Promise.reject(new Error("no hub in jsdom"))),
  }),
}));

const BOARD = ".systemview/boards/board.md";

const makeDoor = (over = {}) => ({
  setOpen: jest.fn(),
  setPath: jest.fn(),
  submit: jest.fn(),
  recents: [],
  err: "",
  ...over,
});

const service = {
  Agent: {
    documentsRegistry: async ({ projectCode }) =>
      projectCode === "systemview"
        ? [
            { id: "RFC-073", kind: "rfc", path: "RFCs/RFC-073-the-write-door.md", at: 9, state: { done: false, claims: { total: 7, met: 3 } } },
            { id: "RFC-002", kind: "rfc", path: "RFCs/RFC-002-done-with.md", at: 8, state: { done: true } },
          ]
        : [],
  },
  SystemView: { projectRoots: async () => ({ systemview: "/Users/odion/Systemly/systemview", beta: "/Users/odion/beta" }) },
};

const mount = (props = {}, svc = service) =>
  render(
    <ServiceContext.Provider value={{ SystemViewService: svc }}>
      <StartD3 {...props} />
    </ServiceContext.Provider>,
  );

// The reads land after the first paint, so a test that only presses a key still has to let them
// settle — otherwise the page's own state update arrives outside `act` and React says so.
const settle = () => act(async () => { await Promise.resolve(); });
const boardEl = () => screen.getByRole("listbox");
const press = (key, opts) => fireEvent.keyDown(boardEl(), { key, ...opts });
// The rows are `role="option"` — B's reasoning, kept: a hundred tab stops through a listing is the
// opposite of navigable, and the cursor rides `aria-activedescendant` instead. So a row is found by
// its ROLE and its accessible name, which is also exactly how a screen reader finds it.
const rowOf = (name) => screen.getByRole("option", { name });

const answersFor = () => {
  mockHost.readFile = async ({ path, code }) => {
    if (path === "README.md" && code === "systemview") return { path, content: "# SystemView\n\nThe IDE he works in.\n" };
    if (path === BOARD) return { path, content: "<!--card 1 by=agent-->\na fact nobody scheduled\n" };
    throw new Error("no such file");
  };
  mockHost.gitState = async (code) => ({
    ok: true,
    repo: true,
    root: `/Users/odion/${code}`,
    branch: "main",
    ahead: 1,
    changed: [{ path: "src/sass/themes.scss", change: "modified" }],
  });
  mockHost.listFiles = async () => ({ entries: [{ name: "src", dir: true }] });
};

beforeEach(() => {
  mockHost = {};
});

describe("the state he said was missing — the tab opens having chosen nothing", () => {
  it("opens on the four doors, the dashboard and the handbook among them", async () => {
    mount();
    expect(screen.getAllByText(/New tab|Let go of the project/).length).toBeGreaterThan(0);
    expect(screen.getByText("Four doors")).toBeVisible();
    ["Project search", "File navigation", "Dashboard", "How we work"].forEach((d) =>
      expect(screen.getByText(d)).toBeVisible(),
    );
    await settle();
  });

  it("asks the shell for each door BY NAME", async () => {
    const onNavigate = jest.fn();
    const onSearch = jest.fn();
    mount({ onNavigate, onSearch });
    fireEvent.click(screen.getByText("File navigation"));
    fireEvent.click(screen.getByText("Dashboard"));
    fireEvent.click(screen.getByText("How we work"));
    expect(onNavigate.mock.calls).toEqual([["files"], ["dash"], ["how"]]);
    fireEvent.click(screen.getByText("Project search"));
    expect(onSearch).toHaveBeenCalledWith("");
    await settle();
  });

  it("lists every project the hub knows as a row you can come in through", async () => {
    mount();
    await waitFor(() => expect(screen.getByText("beta")).toBeVisible());
    expect(screen.getByText("systemview")).toBeVisible();
  });

  it("says the hub never answered for the project list, rather than drawing a machine with none", async () => {
    mount({}, {});
    await waitFor(() => expect(screen.getByText(/did not answer for the project list/)).toBeVisible());
    // and the doors still work without a hub — they are the half that needs nobody
    expect(screen.getByText("Dashboard")).toBeVisible();
  });

  it("renders and walks standalone, with no door and no handlers at all", async () => {
    render(
      <ServiceContext.Provider value={{ SystemViewService: {} }}>
        <StartD3 />
      </ServiceContext.Provider>,
    );
    press("ArrowDown");
    expect(screen.getByText(/⏎ opens the file navigator/)).toBeVisible();
    press("Enter");
    await settle();
  });
});

describe("coming in with a project, and getting back out", () => {
  beforeEach(answersFor);

  it("turns the same board into that project's front page when a project row is pressed", async () => {
    mount();
    await waitFor(() => expect(screen.getByText("beta")).toBeVisible());
    fireEvent.click(screen.getByText("beta"));
    await waitFor(() => expect(screen.getByRole("heading", { name: "beta" })).toBeVisible());
    expect(screen.getByText("Doors")).toBeVisible();
    expect(screen.getAllByText(/New tab|Let go of the project/).length).toBeGreaterThan(0);
  });

  it("comes back to the four doors — by the row and by ⌫", async () => {
    mount({ projectCode: "systemview" });
    await waitFor(() => expect(screen.getByText("Let go of the project")).toBeVisible());
    fireEvent.click(screen.getByText("Let go of the project"));
    await waitFor(() => expect(screen.getByText("Four doors")).toBeVisible());

    fireEvent.click(screen.getByText("systemview"));
    await waitFor(() => expect(screen.getByText("Doors")).toBeVisible());
    press("Backspace");
    await waitFor(() => expect(screen.getByText("Four doors")).toBeVisible());
    await settle();
  });

  // The shared door resolves against the SHELL's project. Once he picks another from the fork, the
  // same relative path names a different file — so a picked project opens through `openAddress`.
  it("does not open a picked project's file against the shell's project", async () => {
    const seen = [];
    const spy = (e) => seen.push(e.detail);
    window.addEventListener("sv:openFileInNav", spy);
    const door = makeDoor();
    mount({ projectCode: "systemview", door });
    await waitFor(() => expect(screen.getByText("src/sass/themes.scss")).toBeVisible());

    // standing in the shell's own project, the shared door is the right opener
    fireEvent.click(screen.getByText("src/sass/themes.scss"));
    expect(door.submit).toHaveBeenCalledWith("src/sass/themes.scss");

    press("Backspace");
    await waitFor(() => expect(screen.getByText("Four doors")).toBeVisible());
    fireEvent.click(screen.getByText("beta"));
    await waitFor(() => expect(screen.getByText("src/sass/themes.scss")).toBeVisible());
    fireEvent.click(screen.getByText("src/sass/themes.scss"));
    expect(seen).toContainEqual(expect.objectContaining({ projectCode: "beta", path: "src/sass/themes.scss" }));
    window.removeEventListener("sv:openFileInNav", spy);
    await settle();
  });
});

describe("the project's front page — c/intro's own computation, as a board", () => {
  beforeEach(answersFor);

  it("states where he is standing and leads with the project's own first paragraph", async () => {
    mount({ projectCode: "systemview" });
    await waitFor(() => expect(screen.getByText("on main · 1 ahead · 1 file uncommitted")).toBeVisible());
    expect(screen.getByText("The IDE he works in.")).toBeVisible();
    expect(screen.getByText("README.md")).toBeVisible();
  });

  it("draws what is in flight, what is not finished, and the board as one row", async () => {
    const door = makeDoor();
    mount({ projectCode: "systemview", door });
    await waitFor(() => expect(screen.getByText("RFC-073")).toBeVisible());
    expect(screen.getByText("3/7 claims")).toBeVisible();
    expect(screen.queryByText("RFC-002")).toBeNull();
    fireEvent.click(screen.getByText("1 card nobody has resolved"));
    expect(door.submit).toHaveBeenCalledWith(BOARD);
  });

  it("makes the project root a browse rather than a caption", async () => {
    const door = makeDoor();
    mount({ projectCode: "systemview", door });
    await waitFor(() => expect(screen.getByText("/Users/odion/systemview")).toBeVisible());
    fireEvent.click(screen.getByText("/Users/odion/systemview"));
    expect(door.setPath).toHaveBeenCalledWith("/Users/odion/systemview/");
  });

  it("puts the recents it was handed on the page", async () => {
    const door = makeDoor({ recents: ["~/.autobot/presence.md"] });
    mount({ projectCode: "systemview", door });
    await waitFor(() => expect(screen.getByText("~/.autobot/presence.md")).toBeVisible());
    fireEvent.click(screen.getByText("~/.autobot/presence.md"));
    expect(door.submit).toHaveBeenCalledWith("~/.autobot/presence.md");
  });

  it("opens the shared door on mount — the listing effect is gated on it", async () => {
    const door = makeDoor();
    mount({ projectCode: "systemview", door });
    expect(door.setOpen).toHaveBeenCalledWith(true);
    await settle();
  });
});

describe("a page with nothing behind it", () => {
  it("says the hub answered for none of it, rather than drawing a quiet project", async () => {
    mount({ projectCode: "systemview" }, {});
    await waitFor(() => expect(screen.getByText(/answering for none of it/)).toBeVisible());
    expect(screen.getByText(/not an empty project/)).toBeVisible();
  });

  it("gives every empty column its own sentence instead of a clean-looking zero", async () => {
    mount({ projectCode: "systemview" }, {});
    await waitFor(() => expect(screen.getByText(/unanswered, not clean/)).toBeVisible());
    expect(screen.getByText(/silence, not a finished project/)).toBeVisible();
    expect(screen.getByText(/did not answer for this project's folder/)).toBeVisible();
  });

  // The refusal is printed TWICE on purpose — once as where he is standing, once as the reason the
  // files-in-flight column is empty — because those are two different questions with one answer.
  it("reports the git failure instead of a branch", async () => {
    mount({ projectCode: "systemview" }, {});
    await waitFor(() => expect(screen.getAllByText("no hub in jsdom")[0]).toBeVisible());
    expect(screen.queryByText(/^on /)).toBeNull();
  });
});

// THE KEYBOARD IS THIS VERSION'S WHOLE ARGUMENT, so it is asserted as a WALK rather than as a set of
// handlers: from the tab opening to a document being opened, with no mouse event anywhere.
describe("walking the whole page without a mouse", () => {
  beforeEach(answersFor);

  it("holds focus on the board so the first key lands without a click", async () => {
    mount();
    expect(boardEl()).toHaveFocus();
    await settle();
  });

  it("walks a column with ↑ ↓, wraps, and says what ⏎ will do at every step", async () => {
    mount();
    expect(screen.getByText(/hands this tab to the search/)).toBeVisible();
    press("ArrowDown");
    expect(screen.getByText("⏎ opens the file navigator")).toBeVisible();
    press("ArrowDown");
    expect(screen.getByText(/⏎ opens the Dashboard/)).toBeVisible();
    press("ArrowUp");
    press("ArrowUp");
    expect(screen.getByText(/hands this tab to the search/)).toBeVisible();
    press("ArrowUp");
    expect(screen.getByText(/⏎ opens How we work/)).toBeVisible();
    await settle();
  });

  it("changes column with ← →, and the selection is legible as a single row", async () => {
    mount();
    await waitFor(() => expect(screen.getByText("beta")).toBeVisible());
    press("ArrowRight");
    expect(rowOf(/^beta/)).toHaveClass("is-on");
    expect(screen.getAllByRole("option", { selected: true })).toHaveLength(1);
    expect(boardEl()).toHaveAttribute("aria-activedescendant", rowOf(/^beta/).id);
    press("ArrowLeft");
    expect(rowOf(/^Project search/)).toHaveClass("is-on");
    await settle();
  });

  it("reaches an unfinished document from the opening keystroke and opens it", async () => {
    const door = makeDoor();
    mount({ projectCode: "systemview", door });
    await waitFor(() => expect(screen.getByText("the write door")).toBeVisible());
    press("ArrowRight"); // in the middle of
    press("ArrowRight"); // not finished
    press("End"); // the last row of it — the document
    expect(screen.getByText("⏎ opens RFCs/RFC-073-the-write-door.md")).toBeVisible();
    press("Enter");
    expect(door.submit).toHaveBeenCalledWith("RFCs/RFC-073-the-write-door.md");
    await settle();
  });

  it("hands the tab over on the first character typed, with that character", async () => {
    const onSearch = jest.fn();
    mount({ onSearch });
    press("l");
    expect(onSearch).toHaveBeenCalledWith("l");
    press("v", { metaKey: true });
    expect(onSearch).toHaveBeenCalledTimes(1);
    await settle();
  });

  it("leaves Tab alone — a keyboard page you cannot leave by keyboard is a trap", async () => {
    mount();
    const e = fireEvent.keyDown(boardEl(), { key: "Tab" });
    expect(e).toBe(true); // not prevented
    await settle();
  });

  it("skips a column with nothing in it rather than stranding the cursor on its note", async () => {
    // no recents, so "Where you were" is a note and nothing else
    mount();
    await waitFor(() => expect(screen.getByText("beta")).toBeVisible());
    press("ArrowRight");
    press("ArrowRight");
    expect(rowOf(/^Project search/)).toHaveClass("is-on");
    await settle();
  });
});
