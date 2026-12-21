import React from "react";
import { render, screen, waitFor, fireEvent, act } from "@testing-library/react";
import StartE2, { agoSeconds, bandOf, editionRows, shelve } from "./StartE2";
import ServiceContext from "../../../ServiceContext";

// THE FRONT PAGE, OVER REAL ANSWER SHAPES.
//
// The sentences this page borrows are pinned next door in `c/intro.test.js` — it reuses that
// computation rather than re-deriving it, so what is worth asserting out here is only what this page
// can get wrong on its own:
//
//   · the ORDER, which is the whole design — newest commit first, and git's own relative date turned
//     into a rank without the page ever re-wording it;
//   · that all five decisions are reachable, by press AND by key, since the keys are the point;
//   · that the lead's rows open THEIR OWN address in the project they belong to;
//   · and that a read which FAILED says so and is banded as unread, never as dormant and never as
//     a clean tree.

var mockHost = {};
// `mock`-prefixed because babel-plugin-jest-hoist lifts the factory above every declaration and
// refuses any other name. Every verb REFUSES by default, which is the honest jsdom case. The project
// code is handed through, because a page that ranks twelve repositories has to be checked for asking
// about the right one.
jest.mock("../../../utils/hostFiles", () => ({
  hostFiles: (code) => ({
    readFile: async (a) => (mockHost.readFile ? mockHost.readFile({ ...a, code }) : Promise.reject(new Error("no hub in jsdom"))),
    gitState: async () => (mockHost.gitState ? mockHost.gitState(code) : Promise.reject(new Error("no hub in jsdom"))),
  }),
}));

const BOARD = ".systemview/boards/board.md";

const mount = (props = {}, service = {}) =>
  render(
    <ServiceContext.Provider value={{ SystemViewService: service }}>
      <StartE2 {...props} />
    </ServiceContext.Provider>,
  );

// The reads land after the first paint, so even a test that only presses a key has to let them
// settle — otherwise the page's own update arrives outside `act` and React says so. (It cannot be
// `act(async () => {})`: an EMPTY act body is a lint error, and the ratchet fails the build on a
// worse count than it inherited.)
const settle = () =>
  act(async () => {
    await Promise.resolve();
  });

// Three projects, three ages — within the hour, this week, and months back.
const service = (over = {}) => ({
  SystemView: {
    projectRoots: async () => ({
      systemview: "/Users/odion/Systemly/systemview",
      beta: "/Users/odion/beta",
      dormant: "/Users/odion/dormant",
    }),
  },
  Agent: {
    documentsRegistry: async () => [
      { id: "RFC-073", kind: "rfc", project: "systemview", path: "RFCs/RFC-073-the-write-door.md", at: 9, state: { done: false, claims: { total: 7, met: 3 } } },
      { id: "RFC-002", kind: "rfc", project: "systemview", path: "RFCs/RFC-002-done-with.md", at: 8, state: { done: true } },
      { id: "G-12", kind: "gap", project: "beta", path: "gaps/G-12-a-hole.md", at: 7, state: {} },
    ],
  },
  ...over,
});

const LOGS = {
  systemview: { subject: "The circles say which ones he reviewed and flagged", when: "11 minutes ago" },
  beta: { subject: "A beta thing nobody finished", when: "3 days ago" },
  dormant: { subject: "Older news from a quiet repository", when: "5 months ago" },
};

const gitFor = (code) => ({
  ok: true,
  repo: true,
  root: `/Users/odion/${code}`,
  branch: code === "beta" ? "wip" : "main",
  log: [LOGS[code]],
  changed: code === "systemview" ? [{ path: "src/sass/themes.scss", change: "modified" }] : [],
});

beforeEach(() => {
  mockHost = { gitState: async (code) => gitFor(code) };
});

// ── THE ORDER, AWAY FROM REACT ─────────────────────────────────────────────────────────────────

describe("git's own relative date, turned into a rank", () => {
  it("reads every unit git prints, and ranks by the first one", () => {
    expect(agoSeconds("42 seconds ago")).toBe(42);
    expect(agoSeconds("11 minutes ago")).toBe(660);
    expect(agoSeconds("3 hours ago")).toBe(10800);
    expect(agoSeconds("2 days ago")).toBe(172800);
    expect(agoSeconds("1 week ago")).toBe(604800);
    expect(agoSeconds("5 months ago")).toBe(13149000);
    // git's own compound form for anything past a year — the years are what order it
    expect(agoSeconds("2 years, 4 months ago")).toBe(63115200);
  });

  // THE ONE THAT MATTERS: git honours the locale, so a machine running in another language answers
  // in words this cannot read. An unreadable date is UNKNOWN — not new, and not old either.
  it("refuses to guess at words it cannot read, rather than ranking them as brand new", () => {
    expect(agoSeconds("vor 11 Minuten")).toBe(null);
    expect(agoSeconds("")).toBe(null);
    expect(agoSeconds(undefined)).toBe(null);
    expect(bandOf(agoSeconds("vor 11 Minuten"))).toBe("undated");
  });

  it("puts each age in its band", () => {
    expect(bandOf(0)).toBe("hour");
    expect(bandOf(3599)).toBe("hour");
    expect(bandOf(3601)).toBe("today");
    expect(bandOf(90000)).toBe("week");
    expect(bandOf(700000)).toBe("month");
    expect(bandOf(9000000)).toBe("older");
  });
});

describe("the edition's order", () => {
  const codes = ["beta", "dormant", "systemview"];
  const standings = { systemview: gitFor("systemview"), beta: gitFor("beta"), dormant: gitFor("dormant") };

  it("is newest commit first, whatever order the project list came in", () => {
    const rows = editionRows(codes, standings, { systemview: 1, beta: 1 }, {});
    expect(rows.map((r) => r.code)).toEqual(["systemview", "beta", "dormant"]);
    expect(rows[0].subject).toBe(LOGS.systemview.subject);
    // git's words are displayed, never re-worded from a timestamp git never sent
    expect(rows[0].when).toBe("11 minutes ago");
  });

  it("breaks a tie by code, so two rows of the same age never swap between renders", () => {
    const same = { a: { ...gitFor("beta") }, b: { ...gitFor("beta") } };
    expect(editionRows(["b", "a"], same, null, {}).map((r) => r.code)).toEqual(["a", "b"]);
  });

  // THE MEASURED-ZERO RULE, AS STRUCTURE. A repository git refused for is sorted into a band that
  // says so — if it fell into "before that" it would read as the oldest news on the page.
  it("bands a git read that FAILED as unread, never as dormant and never as clean", () => {
    const rows = editionRows(["broken", "systemview"], { broken: { ok: false, error: "not a git repository" }, systemview: gitFor("systemview") }, null, {});
    expect(rows.map((r) => r.band)).toEqual(["hour", "bad"]);
    expect(rows[1].why).toBe("not a git repository");
    expect(shelve(rows).map(([key]) => key)).toEqual(["hour", "bad"]);
  });

  it("separates a folder that is no repository from a repository with no commit on it", () => {
    const rows = editionRows(["plain", "fresh"], { plain: { ok: true, repo: false }, fresh: { ok: true, repo: true, log: [] } }, null, {});
    expect(rows.every((r) => r.band === "none")).toBe(true);
    expect(rows.map((r) => r.why).sort()).toEqual(["a repository with no commit on it yet", "this folder is not a git repository"]);
  });

  // `undefined` is "has not answered yet" and `null` is "the registry refused" — two different
  // silences, and a row must not report either as a measured zero.
  it("carries an uncounted project through as uncounted rather than as none", () => {
    const rows = editionRows(["systemview"], { systemview: gitFor("systemview") }, null, {});
    expect(rows[0].open).toBe(null);
    expect(editionRows(["systemview"], {}, null, {})[0].band).toBe("reading");
  });
});

// ── THE PAGE ───────────────────────────────────────────────────────────────────────────────────

describe("the page it is", () => {
  it("arrives as itself — a nameplate, a dateline and a rail, with no absence announced", async () => {
    mount({}, service());
    expect(screen.getByText("Where to")).toBeVisible();
    expect(screen.getByText(/read at/)).toBeVisible();
    // It offers five things and announces the lack of none of them.
    expect(screen.queryByText(/no project/i)).toBeNull();
    expect(screen.queryByText(/nothing has been chosen/i)).toBeNull();
    await settle();
  });

  it("leads with the sentence he wrote when he stopped, in the project he wrote it in", async () => {
    mount({}, service());
    await waitFor(() => expect(screen.getByText(LOGS.systemview.subject)).toBeVisible());
    expect(screen.getByText("11 minutes ago")).toBeVisible();
    expect(screen.getByText("on main · 1 file uncommitted")).toBeVisible();
    // and the bands beneath it are dates, not categories
    expect(screen.getByText("This week")).toBeVisible();
    expect(screen.getByText("Before that")).toBeVisible();
  });

  it("says in one line what it read, and counts only what came back", async () => {
    mount({}, service());
    await waitFor(() => expect(screen.getByText(/3 projects on this machine/)).toBeVisible());
    expect(screen.getByText(/the newest commit landed 11 minutes ago, in systemview/)).toBeVisible();
    expect(screen.getByText(/1 has work that is not committed/)).toBeVisible();
  });
});

describe("the five decisions", () => {
  it("offers the four project-wide doors as presses", async () => {
    const onNavigate = jest.fn();
    mount({ onNavigate }, service());
    await settle();

    fireEvent.click(screen.getByText("Search"));
    fireEvent.click(screen.getByText("Files"));
    fireEvent.click(screen.getByText("Dashboard"));
    fireEvent.click(screen.getByText("How we work"));
    expect(onNavigate.mock.calls.map(([w]) => w)).toEqual(["search", "files", "dash", "how"]);
  });

  it("and the same four as keys, which are printed on the page rather than hidden", async () => {
    const onNavigate = jest.fn();
    mount({ onNavigate }, service());
    await settle();
    const page = screen.getByText("Where to");

    fireEvent.keyDown(page, { key: "/" });
    fireEvent.keyDown(page, { key: "f" });
    fireEvent.keyDown(page, { key: "D" });
    fireEvent.keyDown(page, { key: "?" });
    expect(onNavigate.mock.calls.map(([w]) => w)).toEqual(["search", "files", "dash", "how"]);
    // a chord belongs to the application, never to this page
    fireEvent.keyDown(page, { key: "d", metaKey: true });
    expect(onNavigate).toHaveBeenCalledTimes(4);
  });

  it("stands in a project when its row is pressed", async () => {
    const onPickProject = jest.fn();
    mount({ onPickProject }, service());
    await waitFor(() => expect(screen.getByText("dormant")).toBeVisible());

    fireEvent.click(screen.getByText("dormant"));
    expect(onPickProject).toHaveBeenCalledWith("dormant");
    fireEvent.click(screen.getByText("systemview"));
    expect(onPickProject).toHaveBeenCalledWith("systemview");
  });

  it("and by number, by cursor, and by ⏎ — because he works by keyboard", async () => {
    const onPickProject = jest.fn();
    mount({ onPickProject }, service());
    await waitFor(() => expect(screen.getByText("dormant")).toBeVisible());
    const page = screen.getByText("Where to");

    fireEvent.keyDown(page, { key: "2" });
    expect(onPickProject).toHaveBeenLastCalledWith("beta");

    // the cursor starts on the lead, so one step down is the second row
    fireEvent.keyDown(page, { key: "ArrowDown" });
    fireEvent.keyDown(page, { key: "Enter" });
    expect(onPickProject).toHaveBeenLastCalledWith("beta");

    fireEvent.keyDown(page, { key: "j" });
    fireEvent.keyDown(page, { key: "Enter" });
    expect(onPickProject).toHaveBeenLastCalledWith("dormant");

    // and it does not walk off the end
    fireEvent.keyDown(page, { key: "ArrowDown" });
    fireEvent.keyDown(page, { key: "Enter" });
    expect(onPickProject).toHaveBeenLastCalledWith("dormant");
  });
});

describe("what is open in the lead, as addresses", () => {
  beforeEach(() => {
    mockHost.readFile = async ({ path, code }) => {
      if (path === "README.md" && code === "systemview") return { path, content: "# SystemView\n\nThe IDE he works in, and the npm package.\n" };
      if (path === BOARD && code === "systemview") return { path, content: "<!--card 1 by=agent-->\na fact nobody scheduled\n" };
      throw new Error("no such file");
    };
  });

  it("quotes the project's own first paragraph, and the file it came from is a press", async () => {
    const seen = [];
    const listen = (e) => seen.push(e.detail);
    window.addEventListener("sv:openFileInNav", listen);
    try {
      mount({}, service());
      await waitFor(() => expect(screen.getByText(/The IDE he works in/)).toBeVisible());
      fireEvent.click(screen.getByText("README.md"));
      expect(seen).toContainEqual(expect.objectContaining({ projectCode: "systemview", path: "README.md" }));
    } finally {
      window.removeEventListener("sv:openFileInNav", listen);
    }
  });

  it("puts the board, the unfinished document and the file in flight in one ledger, each opening its own address", async () => {
    const seen = [];
    const listen = (e) => seen.push(e.detail);
    window.addEventListener("sv:openFileInNav", listen);
    try {
      mount({}, service());
      await waitFor(() => expect(screen.getByText("Open in systemview")).toBeVisible());
      await waitFor(() => expect(screen.getByText("1 card nobody has resolved")).toBeVisible());

      expect(screen.getByText("RFC-073")).toBeVisible();
      expect(screen.getByText("3/7 claims")).toBeVisible();
      expect(screen.queryByText("RFC-002")).toBeNull(); // finished
      expect(screen.queryByText("a hole")).toBeNull(); // another project's gap

      fireEvent.click(screen.getByText("the write door"));
      fireEvent.click(screen.getByText("src/sass/themes.scss"));
      fireEvent.click(screen.getByText("1 card nobody has resolved"));
      expect(seen.map((d) => `${d.projectCode}:${d.path}`)).toEqual([
        "systemview:RFCs/RFC-073-the-write-door.md",
        "systemview:src/sass/themes.scss",
        `systemview:${BOARD}`,
      ]);
    } finally {
      window.removeEventListener("sv:openFileInNav", listen);
    }
  });

  it("says the project keeps no readme instead of inventing a summary", async () => {
    mockHost.readFile = async ({ path }) => {
      if (path === BOARD) return { path, content: "" };
      throw new Error("no such file");
    };
    mount({}, service());
    await waitFor(() => expect(screen.getByText(/says nothing about itself/)).toBeVisible());
  });

  it("does not count a board it could not read", async () => {
    mockHost.readFile = async ({ path }) => {
      if (path === "README.md") return { path, content: "A project.\n" };
      throw new Error("ENOENT: no such file");
    };
    mount({}, service());
    await waitFor(() => expect(screen.getByText(/No board was read at/)).toBeVisible());
    expect(screen.getByText(/so no card is counted above/)).toBeVisible();
  });
});

describe("a read that failed says so", () => {
  it("names the project list as not having come back, rather than drawing a machine with no projects", async () => {
    mount({}, { SystemView: { projectRoots: async () => { throw new Error("the hub is not connected yet"); } } });
    await waitFor(() => expect(screen.getByText(/The project list did not come back/)).toBeVisible());
    expect(screen.getByText(/not a machine with no\s+projects on it/)).toBeVisible();
    // the four that need no project are still there
    expect(screen.getByText("Dashboard")).toBeVisible();
  });

  it("refuses to call a project's unfinished work zero when the registry never answered", async () => {
    mount({}, service({ Agent: {} }));
    await waitFor(() => expect(screen.getByText(/The document registry did not answer/)).toBeVisible());
    expect(screen.getByText(/none of them is claiming nothing is/)).toBeVisible();
    expect(screen.queryByText(/unfinished documents/)).toBeNull();
    expect(screen.getByText(/That is not a project\s+with nothing unfinished in it/)).toBeVisible();
  });

  it("bands a repository git refused for as unread, and says it is not a quiet one", async () => {
    mockHost.gitState = async (code) => {
      if (code === "dormant") throw new Error("not a git repository");
      return gitFor(code);
    };
    mount({}, service());
    await waitFor(() => expect(screen.getByText("Git did not answer for these")).toBeVisible());
    expect(screen.getByText(/They are\s+not quiet repositories/)).toBeVisible();
    expect(screen.getByText("not a git repository")).toBeVisible();
    // and it did not land in a time band pretending to be the oldest news
    expect(screen.queryByText("Before that")).toBeNull();
  });
});

describe("standalone — no props and no hub", () => {
  it("renders, and a press with nothing wired behind it refuses quietly", async () => {
    render(<StartE2 />);
    expect(screen.getByText("Where to")).toBeVisible();
    await waitFor(() => expect(screen.getByText(/has no hub to ask for the project list/)).toBeVisible());
    fireEvent.click(screen.getByText("Dashboard"));
    fireEvent.keyDown(screen.getByText("Where to"), { key: "Enter" });
    expect(screen.getByText("Where to")).toBeVisible();
    await settle();
  });
});
