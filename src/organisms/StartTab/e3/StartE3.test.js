import React from "react";
import { render, screen, waitFor, fireEvent, act } from "@testing-library/react";
import StartE3, { agoSeconds, bandOf, bandsOf, trailOf } from "./StartE3";
import ServiceContext from "../../../ServiceContext";

// THE NEW TAB PAGE, OVER REAL ANSWER SHAPES.
//
// The sentences this page borrows are already pinned next door in `c/intro.test.js` — it reuses
// that computation rather than re-deriving it — so what is worth asserting out here is only what
// this page can get wrong on its own:
//
//   · the ORDER, which is the page's whole argument: newest work first, in git's own words;
//   · that all five decisions are reachable, by pointer AND by the single key drawn on each;
//   · that the leading project opens out, and that every row inside it opens ITS OWN address in
//     ITS OWN project rather than in whatever project the window is wearing;
//   · and that a read which FAILED says so — a repo that did not answer must never be filed at the
//     cold end of a timeline as though its silence had been measured.

var mockHost = {};
// `mock`-prefixed because babel-plugin-jest-hoist lifts the factory above every declaration and
// refuses any other name. Every verb REFUSES by default, which is the honest jsdom case. The project
// code is handed through, because a page that spans twelve projects has to be checked for asking —
// and opening — in the RIGHT one.
jest.mock("../../../utils/hostFiles", () => ({
  hostFiles: (code) => ({
    readFile: async (a) =>
      mockHost.readFile ? mockHost.readFile({ ...a, code }) : Promise.reject(new Error("no hub in jsdom")),
    gitState: async () => (mockHost.gitState ? mockHost.gitState(code) : Promise.reject(new Error("no hub in jsdom"))),
  }),
}));

var mockOpened = [];
jest.mock("../../../atoms/Markdown/openRef", () => ({
  openAddress: (d) => {
    mockOpened.push(d);
    return d;
  },
}));

const BOARD = ".systemview/boards/board.md";
const WAYS_NAMES = ["Search every project", "Walk the files", "Dashboard", "How we work"];

const mount = (props = {}, service = {}) =>
  render(
    <ServiceContext.Provider value={{ SystemViewService: service }}>
      <StartE3 {...props} />
    </ServiceContext.Provider>,
  );

// The reads land after the first paint, so even a test that only presses a key has to let them
// settle — otherwise the page's own state update arrives outside `act` and React says so. (It cannot
// be `act(async () => {})`: an EMPTY act body is a lint error and the ratchet fails the build on a
// worse count than it inherited.)
const settle = () =>
  act(async () => {
    await Promise.resolve();
  });

// A hub that answers for three projects and one registry covering two of them.
const service = (over = {}) => ({
  SystemView: {
    projectRoots: async () => ({
      systemview: "/Users/odion/Systemly/systemview",
      autobot: "/Users/odion/autobot",
      beta: "/Users/odion/beta",
    }),
  },
  Agent: {
    documentsRegistry: async () => [
      {
        id: "RFC-073",
        kind: "rfc",
        project: "systemview",
        path: "RFCs/RFC-073-the-write-door.md",
        at: 9,
        state: { done: false, claims: { total: 7, met: 3 } },
      },
      { id: "RFC-002", kind: "rfc", project: "systemview", path: "RFCs/RFC-002-done-with.md", at: 8, state: { done: true } },
      { id: "G-12", kind: "gap", project: "beta", path: "gaps/G-12-a-hole.md", at: 7, state: {} },
    ],
  },
  ...over,
});

// systemview was touched minutes ago, autobot days ago, beta weeks ago — so the timeline has one
// project in each of three bands and a leader that is not alphabetically first.
const WHEN = { systemview: "14 minutes ago", autobot: "2 days ago", beta: "3 weeks ago" };
const SUBJECT = {
  systemview: "The circles say which ones he reviewed and flagged",
  autobot: "The shell stops eating the voice",
  beta: "First commit",
};

// An override may be a VALUE or a THUNK — a thunk because a read that THROWS is the path the page
// catches into a reason, and building a rejected promise up front would just be an unhandled one.
const standings = (over = {}) => async (code) => {
  const o = over[code];
  if (typeof o === "function") return o();
  if (o) return o;
  return {
    ok: true,
    repo: true,
    root: `/Users/odion/${code}`,
    branch: code === "beta" ? "wip" : "main",
    log: [{ sha: "abc1234", subject: SUBJECT[code], who: "odion", when: WHEN[code] }],
    changed: code === "systemview" ? [{ path: "src/sass/themes.scss", change: "modified" }] : [],
  };
};

beforeEach(() => {
  mockHost = {};
  mockOpened = [];
});

// ── THE DERIVATIONS THIS PAGE ADDS ─────────────────────────────────────────────────────────────
//
// Git writes the only summary of his work that is never stale and it writes it as `%ar` — a phrase,
// not a number. Drawing it is free; ORDERING by it is the part that can be wrong, and the whole
// arrangement rests on it.

describe("git's own relative stamp, parsed back into an order", () => {
  it("reads every unit git emits", () => {
    expect(agoSeconds("14 minutes ago")).toBe(840);
    expect(agoSeconds("2 hours ago")).toBe(7200);
    expect(agoSeconds("3 days ago")).toBe(259200);
    expect(agoSeconds("2 weeks ago")).toBe(1209600);
    expect(agoSeconds("5 months ago")).toBe(12960000);
    expect(agoSeconds("1 year ago")).toBe(31536000);
    expect(agoSeconds("just now")).toBe(0);
    // git compounds the long ones; the leading term decides, which is all a band needs
    expect(agoSeconds("2 years, 3 months ago")).toBe(63072000);
  });

  // THE ONE LIE THIS ARRANGEMENT COULD TELL. A stamp that does not parse must not become 0 — that
  // sorts an unreadable answer to the very top of a page whose entire claim is "this is the thing
  // you touched last".
  it("refuses a stamp it cannot read, rather than calling it now", () => {
    expect(agoSeconds("")).toBe(null);
    expect(agoSeconds(undefined)).toBe(null);
    expect(agoSeconds("sometime")).toBe(null);
    expect(agoSeconds("3 fortnights ago")).toBe(null);
    expect(agoSeconds("in 3 days")).toBe(null);
  });

  it("bands by how cold, in words", () => {
    expect(bandOf(0)).toBe("Within the hour");
    expect(bandOf(3599)).toBe("Within the hour");
    expect(bandOf(3600)).toBe("Earlier today");
    expect(bandOf(90000)).toBe("This week");
    expect(bandOf(700000)).toBe("This month");
    expect(bandOf(9e9)).toBe("Before that");
    expect(bandOf(null)).toBe("");
  });
});

describe("the timeline's four piles", () => {
  const log = (when) => [{ sha: "a", subject: "s", who: "o", when }];

  it("orders by when he last touched it, newest first", () => {
    const t = trailOf(["a", "b", "c"], {
      a: { ok: true, repo: true, log: log("3 days ago") },
      b: { ok: true, repo: true, log: log("10 minutes ago") },
      c: { ok: true, repo: true, log: log("2 weeks ago") },
    });
    expect(t.dated.map((r) => r.code)).toEqual(["b", "a", "c"]);
    expect(bandsOf(t.dated).map((g) => g.name)).toEqual(["Within the hour", "This week", "This month"]);
  });

  // NOT READ YET, READ-AND-UNDATED, AND READ-AND-DIED ARE THREE DIFFERENT FACTS, and only the
  // middle one is a project with nothing to say.
  it("keeps a pending read, an undated repo and a failed read apart", () => {
    const t = trailOf(["pending", "fresh", "dead"], {
      fresh: { ok: true, repo: true, log: [] },
      dead: { ok: false, error: "not a folder any more" },
    });
    expect(t.reading).toEqual(["pending"]);
    expect(t.undated.map((r) => r.code)).toEqual(["fresh"]);
    expect(t.failed).toEqual([{ code: "dead", why: "not a folder any more" }]);
    expect(t.dated).toEqual([]);
  });

  it("never draws a band with nothing under it", () => {
    const t = trailOf(["a"], { a: { ok: true, repo: true, log: log("2 days ago") } });
    expect(bandsOf(t.dated).map((g) => g.name)).toEqual(["This week"]);
  });
});

// ── THE PAGE ───────────────────────────────────────────────────────────────────────────────────

describe("the page the + opens", () => {
  it("names itself, and says what he was last doing in git's own words", async () => {
    mockHost.gitState = standings();
    mount({}, service());

    expect(screen.getByText("Timeline")).toBeVisible();
    await waitFor(() => expect(screen.getByText("You were last in systemview, 14 minutes ago.")).toBeVisible());
    // his own last sentence in each repo, per row
    expect(screen.getByText(SUBJECT.systemview)).toBeVisible();
    expect(screen.getByText(SUBJECT.autobot)).toBeVisible();
    expect(screen.getByText(SUBJECT.beta)).toBeVisible();
  });

  // THE ARRANGEMENT IS THE ANSWER. Alphabetically this would be autobot, beta, systemview; by when
  // he touched them it is systemview, autobot, beta — which is the page's whole argument.
  it("lays the projects out as a chronology, not as a list of names", async () => {
    mockHost.gitState = standings();
    mount({}, service());

    await waitFor(() => expect(screen.getByText("This week")).toBeVisible());
    const heads = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(heads).toEqual(["Within the hour", "This week", "This month"]);
    // in DOCUMENT order, which on this page is time order
    expect(screen.getAllByText(/^(systemview|autobot|beta)$/).map((n) => n.textContent)).toEqual([
      "systemview",
      "autobot",
      "beta",
    ]);
  });

  it("offers all five decisions and renders none of what follows them", async () => {
    mockHost.gitState = standings();
    const onNavigate = jest.fn();
    const onPickProject = jest.fn();
    mount({ onNavigate, onPickProject }, service());
    await settle();

    fireEvent.click(screen.getByRole("button", { name: /Search every project/ }));
    fireEvent.click(screen.getByRole("button", { name: /Walk the files/ }));
    fireEvent.click(screen.getByRole("button", { name: /Dashboard/ }));
    fireEvent.click(screen.getByRole("button", { name: /How we work/ }));
    expect(onNavigate.mock.calls.map(([w]) => w)).toEqual(["search", "files", "dash", "how"]);

    await waitFor(() => expect(screen.getByText("autobot")).toBeVisible());
    fireEvent.click(screen.getByText("autobot"));
    expect(onPickProject).toHaveBeenCalledWith("autobot");
  });

  // HE WORKS BY KEYBOARD. Every decision on this page carries a single key and the key is drawn on
  // it, so nothing here is a shortcut you had to already know.
  it("answers the single key printed on every row", async () => {
    mockHost.gitState = standings();
    const onNavigate = jest.fn();
    const onPickProject = jest.fn();
    mount({ onNavigate, onPickProject }, service());
    await waitFor(() => expect(screen.getByText("beta")).toBeVisible());

    ["/", "f", "d", "h"].forEach((key) => fireEvent.keyDown(window, { key }));
    expect(onNavigate.mock.calls.map(([w]) => w)).toEqual(["search", "files", "dash", "how"]);

    // 1, 2, 3 walk DOWN THE TIMELINE — not down the project list
    fireEvent.keyDown(window, { key: "1" });
    fireEvent.keyDown(window, { key: "3" });
    expect(onPickProject.mock.calls.map(([c]) => c)).toEqual(["systemview", "beta"]);

    // nothing past the last row, and nothing with a modifier held — that is the shell's territory
    fireEvent.keyDown(window, { key: "9" });
    fireEvent.keyDown(window, { key: "d", metaKey: true });
    expect(onPickProject).toHaveBeenCalledTimes(2);
    expect(onNavigate).toHaveBeenCalledTimes(4);
  });

  it("draws the key beside what it presses", async () => {
    mockHost.gitState = standings();
    mount({}, service());
    await waitFor(() => expect(screen.getByText("systemview")).toBeVisible());

    expect(screen.getByRole("button", { name: /Dashboard/ })).toHaveAttribute("aria-keyshortcuts", "d");
    // the cap is aria-hidden, so the row's own name is the code, the stamp and his commit subject
    expect(screen.getByRole("button", { name: /^systemview 14 minutes ago/ })).toHaveAttribute("aria-keyshortcuts", "1");
  });
});

describe("the project that leads, opened out", () => {
  it("shows what it is in the middle of, and opens each of those in THAT project", async () => {
    mockHost.gitState = standings();
    mockHost.readFile = async ({ path, code }) => {
      if (path === BOARD && code === "systemview") {
        return { content: '<!--card 1 by="odion"-->\nthe caret drawer\n<!--card 2 by="odion"-->\nthe rings\n' };
      }
      throw new Error("no such file");
    };
    mount({}, service());

    // the standing line, the file still in flight, the document still unfinished, the board
    await waitFor(() => expect(screen.getByText("on main · 1 file uncommitted")).toBeVisible());
    expect(screen.getByText("src/sass/themes.scss")).toBeVisible();
    expect(screen.getByText("RFC-073")).toBeVisible();
    expect(screen.getByText("3/7 claims")).toBeVisible();
    await waitFor(() => expect(screen.getByText("2 open cards")).toBeVisible());

    // AN ADDRESS OPENS IN THE PROJECT IT BELONGS TO — the leader's, not the window's
    fireEvent.click(screen.getByText("src/sass/themes.scss"));
    fireEvent.click(screen.getByText("RFC-073"));
    expect(mockOpened).toEqual([
      { projectCode: "systemview", path: "src/sass/themes.scss" },
      { projectCode: "systemview", path: "RFCs/RFC-073-the-write-door.md" },
    ]);
  });

  // ONE PROJECT OPENS OUT, NOT TWELVE — the second-most-likely answer does not need to argue with
  // the first, and eleven speculative board reads would make the `+` slower than what it replaced.
  it("leaves every other project as one line", async () => {
    mockHost.gitState = standings();
    mockHost.readFile = async () => ({ content: '<!--card 1 by="odion"-->\nx\n' });
    mount({}, service());

    await waitFor(() => expect(screen.getByText("on main · 1 file uncommitted")).toBeVisible());
    expect(screen.queryByText("on wip · nothing uncommitted")).toBe(null);
    expect(screen.queryByText("G-12")).toBe(null);
  });

  it("says a board that did not read, rather than drawing no cards", async () => {
    mockHost.gitState = standings();
    mockHost.readFile = async () => {
      throw new Error("the folder is gone");
    };
    mount({}, service());

    await waitFor(() => expect(screen.getByText(/The board did not read — the folder is gone/)).toBeVisible());
  });
});

// ── A READ THAT FAILED SAYS SO ─────────────────────────────────────────────────────────────────
//
// A project whose git read died is not a project with a clean tree, and a registry that never
// answered is not a project with nothing open. This is the section that is the point of the page
// rather than a nicety: a timeline that files silence as coldness is a surface lying with a
// straight face.

describe("nothing here draws an absence it never measured", () => {
  it("gives a project whose git died its own place, with its reason, off the timeline", async () => {
    mockHost.gitState = standings({
      beta: () => {
        throw new Error("not a git repository");
      },
    });
    mount({}, service());

    await waitFor(() => expect(screen.getByText("Did not answer")).toBeVisible());
    expect(screen.getByText("not a git repository")).toBeVisible();
    expect(screen.getByText(/They are not projects you have not touched/)).toBeVisible();
    // and it is NOT sitting at the cold end of the chronology
    const heads = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(heads).not.toContain("Before that");
    expect(heads).toEqual(["Within the hour", "This week", "Did not answer"]);
  });

  it("says the project list did not come back, and keeps the four ways in", async () => {
    mockHost.gitState = standings();
    mount(
      {},
      service({
        SystemView: {
          projectRoots: async () => {
            throw new Error("the hub is not connected yet");
          },
        },
      }),
    );

    await waitFor(() => expect(screen.getByText(/the hub is not connected yet/)).toBeVisible());
    expect(screen.getByText("The project list did not come back.")).toBeVisible();
    expect(screen.getByText(/That is the hub not answering, not a machine with no projects on it/)).toBeVisible();
    expect(screen.getByRole("button", { name: /Dashboard/ })).toBeVisible();
  });

  it("says the registry did not answer, instead of a project with nothing unfinished", async () => {
    mockHost.gitState = standings();
    mount(
      {},
      service({
        Agent: {
          documentsRegistry: async () => {
            throw new Error("the registry is cold");
          },
        },
      }),
    );

    await waitFor(() => expect(screen.getByText(/The document registry did not answer — the registry is cold/)).toBeVisible());
    expect(screen.getByText(/nothing below is claiming that nothing is/)).toBeVisible();
    expect(screen.queryByText("RFC-073")).toBe(null);
  });

  it("tells a hub that knows no projects from a hub that never answered", async () => {
    mount({}, service({ SystemView: { projectRoots: async () => ({}) } }));

    await waitFor(() => expect(screen.getByText("The hub knows no projects on this machine yet.")).toBeVisible());
    expect(screen.getByText(/Search and the file walk above still reach this machine/)).toBeVisible();
  });

  // A WINDOW WITH NO HUB AT ALL still has to be a page, and the four ways in are the part of it that
  // never depended on a read.
  it("is still the page with no hub behind it", async () => {
    mount({}, {});

    await waitFor(() => expect(screen.getByText(/this window has no hub to ask for the project list/)).toBeVisible());
    expect(screen.getByText("Timeline")).toBeVisible();
    WAYS_NAMES.forEach((name) => expect(screen.getByRole("button", { name: new RegExp(name) })).toBeVisible());
  });
});

// A WAY BACK, WHICH THIS PAGE HAD NONE OF. His instruction, 2026-12-21: *"the timeline card needs a
// carrot to be able to go back into it, just remember that."* It is the shared BackHeader, so the
// WHOLE header is the press rather than the glyph — *"you should be able to click on the entire
// header, not have to reach for the carrot."*
describe("the way back out of the timeline", () => {
  it("makes the whole header the press, and goes back when it is pressed", async () => {
    const onBack = jest.fn();
    mount({ onBack });
    const header = await screen.findByRole("button", { name: "Back to the new tab" });
    expect(header.className).toMatch(/start-back__zone/);
    fireEvent.click(header);
    expect(onBack).toHaveBeenCalled();
  });

  // A CARET THAT LEADS NOWHERE LIES — this page renders standalone too.
  it("is a flat header when there is nowhere behind it", async () => {
    mount();
    await screen.findByText("Timeline");
    expect(screen.queryByRole("button", { name: "Back to the new tab" })).toBeNull();
  });
});
