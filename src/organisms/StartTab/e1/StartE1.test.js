import React from "react";
import { render, screen, waitFor, fireEvent, act } from "@testing-library/react";
import StartE1, { agoSeconds, byLastTouch, hits, lastTouch } from "./StartE1";
import ServiceContext from "../../../ServiceContext";

// THE NEW TAB PAGE, OVER REAL ANSWER SHAPES.
//
// The sentences it borrows are already pinned next door in `c/intro.test.js` — this page reuses
// that computation rather than re-deriving it, so what is worth asserting out here is only what
// this page can get wrong on its own:
//
//   · that all FIVE decisions are on it and each one calls the right prop with the right argument;
//   · that it leads with the project he last committed to, across git's own relative words;
//   · that `+` ⏎ takes that project and `↓` ⏎ opens the file it has in flight, IN ITS OWN PROJECT;
//   · that the box filters the PAGE and hands to the search when the page has no answer;
//   · that a read which FAILED says so, instead of leaving a line that reads as "nothing here";
//   · and that the page never frames itself as lacking a project.

var mockCodes = [];
var mockHost = {};

// `mock`-prefixed because babel-plugin-jest-hoist lifts these factories above every declaration and
// refuses any other name. Every file verb REFUSES by default, which is the honest jsdom case.
jest.mock("../../../utils/searchEverywhere", () => ({
  projectCodes: async () => mockCodes,
}));

jest.mock("../../../utils/hostFiles", () => ({
  hostFiles: (code) => ({
    readFile: async (a) =>
      mockHost.readFile ? mockHost.readFile({ ...a, code }) : Promise.reject(new Error("no hub in jsdom")),
    gitState: async () => (mockHost.gitState ? mockHost.gitState(code) : Promise.reject(new Error("no hub in jsdom"))),
  }),
}));

const registry = (rows) => ({ Agent: { documentsRegistry: async () => rows } });

const mount = (props = {}, service = registry([])) =>
  render(
    <ServiceContext.Provider value={{ SystemViewService: service }}>
      <StartE1 {...props} />
    </ServiceContext.Provider>,
  );

// The reads land after the first paint, so even a test that only presses a key has to let them
// settle. (It cannot be `act(async () => {})` — an EMPTY act body is a lint error.)
const settle = () =>
  act(async () => {
    await Promise.resolve();
  });

const DOCS = [
  { id: "RFC-073", kind: "rfc", project: "systemview", path: "RFCs/RFC-073-the-write-door.md", at: 9, state: { claims: { total: 7, met: 3 } } },
  { id: "RFC-002", kind: "rfc", project: "systemview", path: "RFCs/RFC-002-finished.md", at: 8, state: { done: true } },
  { id: "G-12", kind: "gap", project: "beta", path: "gaps/G-12-a-hole.md", at: 7, state: {} },
];

// A machine of three projects: systemview touched two hours ago, beta four days, gamma last year.
const THREE = ["beta", "gamma", "systemview"];
const STANDINGS = {
  systemview: {
    ok: true,
    repo: true,
    branch: "main",
    changed: [{ path: "src/sass/themes.scss", change: "modified" }],
    log: [{ sha: "38c7173", subject: "the circles say which ones he reviewed", when: "2 hours ago" }],
  },
  beta: { ok: true, repo: true, branch: "wip", changed: [], log: [{ sha: "aaaa111", subject: "a thing", when: "4 days ago" }] },
  gamma: { ok: true, repo: true, branch: "main", changed: [], log: [{ sha: "bbbb222", subject: "older", when: "1 year ago" }] },
};

const opened = [];
const take = (e) => opened.push(e.detail);

beforeEach(() => {
  mockCodes = [];
  mockHost = {};
  opened.length = 0;
  window.addEventListener("sv:openFileInNav", take);
});

afterEach(() => window.removeEventListener("sv:openFileInNav", take));

// ── THE DERIVATIONS ────────────────────────────────────────────────────────────────────────────

describe("git's own relative words, turned back into a number", () => {
  it("reads every unit git prints, singular and plural", () => {
    expect(agoSeconds("30 seconds ago")).toBe(30);
    expect(agoSeconds("1 minute ago")).toBe(60);
    expect(agoSeconds("2 hours ago")).toBe(7200);
    expect(agoSeconds("4 days ago")).toBe(345600);
    expect(agoSeconds("3 weeks ago")).toBe(1814400);
    expect(agoSeconds("5 months ago")).toBe(13149000);
    expect(agoSeconds("1 year ago")).toBe(31557600);
  });

  it("takes the leading unit of git's compound form, and declines anything else", () => {
    expect(agoSeconds("2 years, 3 months ago")).toBe(63115200);
    expect(agoSeconds("in the future")).toBe(null);
    expect(agoSeconds("")).toBe(null);
    expect(agoSeconds(undefined)).toBe(null);
  });
});

describe("when he was last standing in a repository", () => {
  it("reads the top of the log, and carries its words as well as its number", () => {
    const t = lastTouch(STANDINGS.systemview);
    expect(t.rank).toBe(0);
    expect(t.secs).toBe(7200);
    expect(t.said).toBe("last commit 2 hours ago");
    expect(t.subject).toBe("the circles say which ones he reviewed");
  });

  it("keeps the four ways there is no answer apart, and marks the one that FAILED", () => {
    expect(lastTouch(null)).toEqual(expect.objectContaining({ rank: 3, failed: true }));
    expect(lastTouch({ ok: false, error: "no such folder" })).toEqual(
      expect.objectContaining({ rank: 3, failed: true, said: "no such folder" }),
    );
    expect(lastTouch({ ok: true, repo: false })).toEqual(expect.objectContaining({ rank: 2, said: "not a git repository" }));
    expect(lastTouch({ ok: true, repo: true, log: [] })).toEqual(expect.objectContaining({ rank: 1, said: "no commits here yet" }));
    // and none of the four claims a position in the order by inventing a number
    [null, { ok: false }, { ok: true, repo: false }, { ok: true, repo: true, log: [] }].forEach((g) =>
      expect(lastTouch(g).secs).toBeUndefined(),
    );
  });
});

describe("the machine, in the order he last touched it", () => {
  it("puts the most recent commit first and sorts every failure to the end, still listed", () => {
    const order = byLastTouch(["old", "fresh", "broken", "bare"], {
      old: STANDINGS.gamma,
      fresh: STANDINGS.systemview,
      broken: { ok: false, error: "git did not run" },
      bare: { ok: true, repo: true, log: [] },
    });
    expect(order.map((p) => p.code)).toEqual(["fresh", "old", "bare", "broken"]);
    expect(order).toHaveLength(4);
  });

  it("holds a repository that has not answered yet at the end rather than dropping it", () => {
    const order = byLastTouch(["a", "b"], { a: STANDINGS.systemview });
    expect(order.map((p) => p.code)).toEqual(["a", "b"]);
    expect(order[1].touch.reading).toBe(true);
  });
});

describe("the filter", () => {
  it("matches any part of a line and lets an empty query through", () => {
    expect(hits("", "anything")).toBe(true);
    expect(hits("THEM", "src/sass/themes.scss")).toBe(true);
    expect(hits("dash", "dash", "Dashboard", "every arc, RFC, gap and report")).toBe(true);
    expect(hits("zzz", "src/sass/themes.scss", "modified")).toBe(false);
  });
});

// ── THE PAGE ───────────────────────────────────────────────────────────────────────────────────

describe("the five decisions", () => {
  beforeEach(() => {
    mockCodes = THREE;
    mockHost.gitState = async (code) => STANDINGS[code];
  });

  it("offers all four project-less surfaces, and each one asks for itself", async () => {
    const onNavigate = jest.fn();
    mount({ onNavigate }, registry(DOCS));
    await settle();

    for (const [name, where] of [
      ["Search every project", "search"],
      ["Walk the files", "files"],
      ["Dashboard", "dash"],
      ["How we work", "how"],
    ]) {
      fireEvent.click(screen.getByText(name));
      expect(onNavigate).toHaveBeenCalledWith(where);
    }
    expect(onNavigate).toHaveBeenCalledTimes(4);
  });

  it("draws those four even when every read on the page fails, because they need none of them", async () => {
    mockCodes = [];
    const onNavigate = jest.fn();
    mount({ onNavigate }, {});
    await settle();

    expect(screen.getByText("Dashboard")).toBeVisible();
    expect(screen.getByText("How we work")).toBeVisible();
    fireEvent.click(screen.getByText("Search every project"));
    expect(onNavigate).toHaveBeenCalledWith("search");
  });

  it("names a project, and pressing it makes the tab about that one", async () => {
    const onPickProject = jest.fn();
    mount({ onPickProject }, registry(DOCS));
    await waitFor(() => expect(screen.getByText("gamma")).toBeVisible());

    fireEvent.click(screen.getByText("gamma"));
    expect(onPickProject).toHaveBeenCalledWith("gamma");
  });
});

describe("what he left", () => {
  beforeEach(() => {
    mockCodes = THREE;
    mockHost.gitState = async (code) => STANDINGS[code];
  });

  it("leads with the repository he committed to most recently, with where it stands and what it said", async () => {
    mount({}, registry(DOCS));
    await waitFor(() => expect(screen.getByText("You were last in")).toBeVisible());
    await waitFor(() => expect(screen.getByText("systemview")).toBeVisible());

    expect(screen.getByText("on main · 1 file uncommitted")).toBeVisible();
    expect(screen.getByText("“the circles say which ones he reviewed”")).toBeVisible();
    // the other two are the rest of the machine, in the same order, and systemview is not repeated
    expect(screen.getAllByText("systemview")).toHaveLength(1);
    const rest = screen.getAllByTitle(/^make this tab about /).map((b) => b.getAttribute("title"));
    expect(rest).toEqual(["make this tab about systemview", "make this tab about beta", "make this tab about gamma"]);
  });

  it("takes that project on ⏎ alone — the cursor starts there, so + then ⏎ is the whole gesture", async () => {
    const onPickProject = jest.fn();
    mount({ onPickProject }, registry(DOCS));
    await waitFor(() => expect(screen.getByTitle("make this tab about systemview")).toBeVisible());

    fireEvent.keyDown(screen.getByLabelText("Filter this page"), { key: "Enter" });
    expect(onPickProject).toHaveBeenCalledWith("systemview");
  });

  it("opens the file it has in flight one step down, in ITS OWN project and not the page's", async () => {
    mount({}, registry(DOCS));
    await waitFor(() => expect(screen.getByTitle("open src/sass/themes.scss in systemview")).toBeVisible());

    const field = screen.getByLabelText("Filter this page");
    fireEvent.keyDown(field, { key: "ArrowDown" });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(opened).toEqual([{ projectCode: "systemview", path: "src/sass/themes.scss", machine: undefined }]);
  });

  it("lists what is still open in it, and leaves out what the registry calls finished", async () => {
    mount({}, registry(DOCS));
    await waitFor(() => expect(screen.getByText("RFC-073")).toBeVisible());

    expect(screen.getByText("3/7 claims")).toBeVisible();
    // RFC-002 is done and beta's G-12 belongs to another repository — neither is the lead's business
    expect(screen.queryByText("RFC-002")).toBeNull();
    expect(screen.queryByText("G-12")).toBeNull();

    fireEvent.click(screen.getByText("the write door"));
    expect(opened).toEqual([
      { projectCode: "systemview", path: "RFCs/RFC-073-the-write-door.md", machine: undefined },
    ]);
  });

  it("opens the board as one line, carrying what the board format calls unresolved", async () => {
    mockHost.readFile = async ({ path }) =>
      path === ".systemview/boards/board.md"
        ? { content: "## a card\n\n## another\n\n<resolved by=\"him\"/>\n" }
        : Promise.reject(new Error("no such file"));
    mount({}, registry(DOCS));

    await waitFor(() => expect(screen.getByText("the board")).toBeVisible());
    fireEvent.click(screen.getByText("the board"));
    expect(opened).toEqual([{ projectCode: "systemview", path: ".systemview/boards/board.md", machine: undefined }]);
  });
});

describe("a read that did not happen says so", () => {
  it("never draws a repository whose git died as a repository with nothing in it", async () => {
    mockCodes = ["systemview", "broken"];
    mockHost.gitState = async (code) =>
      code === "broken" ? Promise.reject(new Error("not a folder on this machine")) : STANDINGS.systemview;
    mount({}, registry(DOCS));

    await waitFor(() => expect(screen.getByText("not a folder on this machine")).toBeVisible());
    // and it is still a line he can press — a repository that would not read is not a repository gone
    expect(screen.getByTitle("make this tab about broken")).toBeVisible();
    expect(screen.queryByText("on main · nothing uncommitted")).toBeNull();
  });

  it("says the registry never answered, rather than showing a repository with nothing open", async () => {
    mockCodes = ["systemview"];
    mockHost.gitState = async () => STANDINGS.systemview;
    mount({}, { Agent: { documentsRegistry: async () => Promise.reject(new Error("the shell is not up")) } });

    await waitFor(() => expect(screen.getByText(/the document registry did not answer/i)).toBeVisible());
    expect(screen.getByText(/the shell is not up/)).toBeVisible();
  });

  it("will not call an empty project list a machine with no projects", async () => {
    mockCodes = [];
    mount({}, registry([]));
    await settle();
    expect(screen.getByText(/cannot tell which/i)).toBeVisible();
  });

  it("separates a tree that is genuinely clean from one that did not read", async () => {
    mockCodes = ["beta"];
    mockHost.gitState = async () => STANDINGS.beta;
    // the registry ANSWERED, and answered none — which is a different sentence from never answering
    mount({}, registry([]));
    await waitFor(() => expect(screen.getByText(/Nothing uncommitted in beta/)).toBeVisible());
    expect(screen.getByText(/the registry answered, and answered none/i)).toBeVisible();
  });
});

describe("the box filters this page and hands over when it cannot answer", () => {
  beforeEach(() => {
    mockCodes = THREE;
    mockHost.gitState = async (code) => STANDINGS[code];
  });

  it("narrows every register at once, by project, by path and by destination", async () => {
    mount({}, registry(DOCS));
    await waitFor(() => expect(screen.getByText("gamma")).toBeVisible());

    fireEvent.change(screen.getByLabelText("Filter this page"), { target: { value: "gamma" } });
    expect(screen.getByText("gamma")).toBeVisible();
    expect(screen.queryByText("beta")).toBeNull();
    expect(screen.queryByText("Dashboard")).toBeNull();

    fireEvent.change(screen.getByLabelText("Filter this page"), { target: { value: "handbook" } });
    expect(screen.getByText("How we work")).toBeVisible();
    expect(screen.queryByText("gamma")).toBeNull();
  });

  it("⏎ on a filter nothing answers goes to the search that reads the machine", async () => {
    const onNavigate = jest.fn();
    const onPickProject = jest.fn();
    mount({ onNavigate, onPickProject }, registry(DOCS));
    await waitFor(() => expect(screen.getByText("gamma")).toBeVisible());

    const field = screen.getByLabelText("Filter this page");
    fireEvent.change(field, { target: { value: "nothing answers to this" } });
    expect(screen.getByText(/Press ⏎ to search every project/)).toBeVisible();

    fireEvent.keyDown(field, { key: "Enter" });
    expect(onNavigate).toHaveBeenCalledWith("search");
    expect(onPickProject).not.toHaveBeenCalled();
  });

  it("⏎ takes the first line that survived the filter", async () => {
    const onPickProject = jest.fn();
    mount({ onPickProject }, registry(DOCS));
    await waitFor(() => expect(screen.getByText("gamma")).toBeVisible());

    const field = screen.getByLabelText("Filter this page");
    fireEvent.change(field, { target: { value: "gamma" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onPickProject).toHaveBeenCalledWith("gamma");
  });

  it("esc clears the filter and puts the cursor back on the resume", async () => {
    const onPickProject = jest.fn();
    mount({ onPickProject }, registry(DOCS));
    await waitFor(() => expect(screen.getByText("gamma")).toBeVisible());

    const field = screen.getByLabelText("Filter this page");
    fireEvent.change(field, { target: { value: "gamma" } });
    fireEvent.keyDown(field, { key: "Escape" });
    expect(field).toHaveValue("");
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onPickProject).toHaveBeenCalledWith("systemview");
  });
});

describe("the page is a destination, not an absence", () => {
  it("says what it offers and never remarks on a project not being chosen", async () => {
    mockCodes = THREE;
    mockHost.gitState = async (code) => STANDINGS[code];
    mount({}, registry(DOCS));
    await waitFor(() => expect(screen.getByText("systemview")).toBeVisible());

    expect(screen.getByText("Pick up where you left off")).toBeVisible();
    // THE FRAMING IS THE CLAIM. This page is not the project-less version of another page, so none
    // of the words that would say so may appear on it — in a head, a title, a sentence or a hint.
    for (const banned of [/no project/i, /nothing has been chosen/i, /empty/i, /not been told/i, /\bstate\b/i]) {
      expect(screen.queryAllByText(banned)).toEqual([]);
    }
  });
});
