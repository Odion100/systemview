import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import StartPage from "./StartPage";
import ServiceContext from "../../../ServiceContext";

// THE NEW TAB — ONE PAGE, AND WHAT IT CLAIMS.
//
// There are no variations left, so this file is the whole claim: the cards, the project's own page,
// the search answer, and the band that keeps the bar from moving between them. Its cases are the
// union of what the cards page and the project page each used to assert, plus the four things that
// only became claims when they became ONE page.
//
// THE ONE A UNIT TEST CANNOT MAKE is pixel alignment — jsdom has no layout, so `offsetTop` is 0 for
// everything. What IS checkable here is the STRUCTURE that alignment rests on: the band is present
// in both states and the bar is its immediate next sibling, so the same CSS height applies either
// way. The pixels are measured in the real window, not here.

var mockHost = {};
jest.mock("../../../utils/hostFiles", () => ({
  hostFiles: () => ({
    readFile: async (a) => (mockHost.readFile ? mockHost.readFile(a) : Promise.reject(new Error("no hub in jsdom"))),
    gitState: async () => (mockHost.gitState ? mockHost.gitState() : Promise.reject(new Error("no hub in jsdom"))),
    listFiles: async (a) => (mockHost.listFiles ? mockHost.listFiles(a) : Promise.reject(new Error("no hub in jsdom"))),
  }),
}));

var mockCodes = async () => ["systemview", "autobot", "buapi"];
var mockNames = async () => ({ hits: [], failed: [], searched: [], truncated: false });
var mockText = async () => ({ hits: [], failed: [], searched: [], truncated: false, total: 0 });
// THE CROSS-PROJECT PATH WALK. It must be in this mock or it is UNDEFINED — `jest.mock` replaces the
// whole module, so a verb added to the real one and not to the stub is a TypeError at the call site,
// which is how nine tests in this file went red at once.
var mockWalk = async () => ({ rows: [], searched: ["systemview", "autobot"], failed: [], truncated: false });
jest.mock("../../../utils/searchEverywhere", () => ({
  projectCodes: () => mockCodes(),
  searchEverywhere: (a) => (a && a.names ? mockNames(a) : mockText(a)),
  walkEverywhere: (a) => mockWalk(a),
}));

var mockOpened = [];
jest.mock("../../../atoms/Markdown/openRef", () => ({ openAddress: (a) => mockOpened.push(a) }));

const BOARD = ".systemview/boards/board.md";
// THE BAR IS NAMED FOR ITS SCOPE, so a matcher pinned to one name cannot find it in the other state.
const BAR = /(File|Project) search —/;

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

const mount = (props = {}, service = {}) =>
  render(
    <ServiceContext.Provider value={{ SystemViewService: service }}>
      <StartPage door={makeDoor()} {...props} door={props.door || makeDoor()} />
    </ServiceContext.Provider>,
  );

const settle = () => act(async () => { await Promise.resolve(); });

beforeEach(() => {
  mockHost = {};
  mockOpened = [];
  mockCodes = async () => ["systemview", "autobot", "buapi"];
  mockNames = async () => ({ hits: [], failed: [], searched: [], truncated: false });
  mockText = async () => ({ hits: [], failed: [], searched: [], truncated: false, total: 0 });
  mockWalk = async () => ({ rows: [], searched: ["systemview", "autobot"], failed: [], truncated: false });
});

// ═══ THE BAND — why picking a project is not a navigation ══════════════════════════════════════
//
// *"This is an empty space. Where if you clicked on a project, you would have this space on top…
// The transition now is only a little bit off because those bars are not aligned."*
describe("the band above the bar", () => {
  const bandOf = () => document.querySelector(".start-cards__band");

  it("is there with no project, and the bar is its very next sibling", async () => {
    mount();
    await settle();
    const band = bandOf();
    expect(band).toBeTruthy();
    expect(band.nextElementSibling).toBe(screen.getByPlaceholderText(BAR));
  });

  it("is there with a project too, still immediately above the bar — so the bar cannot move", async () => {
    mount({ projectCode: "systemview" });
    await settle();
    const band = bandOf();
    expect(band).toBeTruthy();
    expect(band.nextElementSibling).toBe(screen.getByPlaceholderText(BAR));
  });

  // HE CORRECTED A LABEL I INVENTED FOR IT. The band is an empty space, not a scope row reading
  // "all projects" — so the claim is that it says NOTHING when there is no project.
  it("is empty when there is no project — no label, no scope line, no project name", async () => {
    mount();
    await settle();
    expect(bandOf().textContent.trim()).toBe("");
  });

  it("holds the project's own header once there is one", async () => {
    mount({ projectCode: "systemview" });
    await waitFor(() => expect(bandOf().textContent).toMatch(/systemview/));
  });
});

// ═══ THE HEADER THAT GOES BACK ═════════════════════════════════════════════════════════════════
//
// *"You should be able to click on the entire header, not have to reach for the carrot."*
describe("the whole header is the way back", () => {
  it("goes back when the header is pressed — not only the caret", async () => {
    const onBack = jest.fn();
    mount({ projectCode: "systemview", onBack });
    const header = await screen.findByRole("button", { name: "Back to the new tab" });
    // THE PRESS TARGET IS THE HEADER, so what carries the handler is the wide element and not the
    // glyph. A caret-sized button passing this test would be the bug he reported.
    expect(header.className).toMatch(/start-back__zone/);
    fireEvent.click(header);
    expect(onBack).toHaveBeenCalled();
    await settle();
  });

  it("makes the caret a sign rather than a second control", async () => {
    mount({ projectCode: "systemview", onBack: jest.fn() });
    await screen.findByRole("button", { name: "Back to the new tab" });
    const caret = document.querySelector(".start-back__caret");
    expect(caret).toBeTruthy();
    expect(caret.getAttribute("aria-hidden")).toBe("true");
    // ONE control in the header, not two stacked on each other.
    expect(screen.getAllByRole("button", { name: "Back to the new tab" })).toHaveLength(1);
    await settle();
  });

  // A CARET THAT LEADS NOWHERE LIES — the page is also opened with nothing behind it.
  it("is a flat header, not a press, when there is nowhere behind the page", async () => {
    mount({ projectCode: "systemview" });
    await waitFor(() => expect(document.querySelector(".start-back__title").textContent).toBe("systemview"));
    expect(screen.queryByRole("button", { name: "Back to the new tab" })).toBeNull();
  });

  // THE ONE CONTROL IN THE HEADER THAT MUST NOT GO BACK. It is rendered as a CHILD, outside the
  // button — nesting it would be invalid markup and would inherit the press.
  it("still browses the root folder from inside the header, without going back", async () => {
    const onBack = jest.fn();
    const door = makeDoor();
    mockHost.gitState = async () => ({ ok: true, repo: true, root: "/Users/odion/Systemly/systemview", branch: "main", changed: [] });
    mount({ projectCode: "systemview", onBack, door }, {});
    const root = await screen.findByTitle("browse this folder");
    fireEvent.click(root);
    expect(door.setPath).toHaveBeenCalledWith("/Users/odion/Systemly/systemview/");
    expect(onBack).not.toHaveBeenCalled();
    await settle();
  });
});

// ═══ THE CARDS — and the two kinds of them ═════════════════════════════════════════════════════
describe("cards that navigate, and nothing that reports", () => {
  it("offers all four destinations and asks for each when pressed", async () => {
    const onNavigate = jest.fn();
    mount({ onNavigate });
    await settle();
    for (const [label, where] of [["Walk the files", "files"], ["Timeline", "timeline"], ["Dashboard", "dash"], ["How we work", "how"]]) {
      fireEvent.click(screen.getByText(label));
      expect(onNavigate).toHaveBeenCalledWith(where);
    }
  });

  // HIS DISTINCTION: *"Dashboard and how we work cards need to be distinct from the [cards] which
  // walk files and timeline, because those cards stay within this new tab. Those are the ones [that]
  // pop out a page when you navigate."*
  it("says of every card whether it stays in this tab or opens its own", async () => {
    mount();
    await settle();
    const says = (label) => screen.getByText(label).closest("button").textContent;
    expect(says("Walk the files")).toMatch(/stays in this tab/);
    expect(says("Timeline")).toMatch(/stays in this tab/);
    expect(says("Dashboard")).toMatch(/opens its own tab/);
    expect(says("How we work")).toMatch(/opens its own tab/);
  });

  it("keeps the two that leave in a group of their own, apart from the two that do not", async () => {
    mount();
    await settle();
    const outs = document.querySelector(".start-cards__outs");
    expect(outs).toBeTruthy();
    expect(outs.textContent).toMatch(/Dashboard/);
    expect(outs.textContent).toMatch(/How we work/);
    expect(outs.textContent).not.toMatch(/Walk the files/);
    expect(outs.textContent).not.toMatch(/Timeline/);
  });

  // A CARD SAYS WHERE IT GOES, NOT WHAT IS IN IT. The moment one carries a branch, a count or a
  // commit subject it has become the dashboard he said he did not want.
  it("says nothing about the state of anything", async () => {
    mount();
    await settle();
    const text = document.body.textContent;
    expect(text).not.toMatch(/\bbranch\b/i);
    expect(text).not.toMatch(/uncommitted|ahead of|behind by/i);
  });
});

// ═══ THE TWO SEARCHES, NAMED APART ═════════════════════════════════════════════════════════════
//
// *"The main one should just be called file search… so that it won't be trying to mean the same
// thing as project search."*
describe("the searches say which one they are", () => {
  it("calls the bar file search and the card project search", async () => {
    mount();
    await settle();
    expect(screen.getByPlaceholderText(/^File search/)).toBeVisible();
    expect(screen.getByText("Project search")).toBeVisible();
  });

  // THE NAME HAS TO HAVE SOMETHING BEHIND IT. Naming a project used to change the band, the page and
  // the label and leave the QUESTION unchanged — every repo on the machine, under a banner reading
  // one project's name. Two names for one scope is worse than one name.
  it("becomes project search, by name, once a project is chosen", async () => {
    mount({ projectCode: "systemview" });
    await waitFor(() => expect(screen.getByPlaceholderText(/^Project search — a name or text in systemview/)).toBeVisible());
  });

  it("asks only that project once one is named", async () => {
    const asked = [];
    mockNames = async (a) => { asked.push(a); return { hits: [], failed: [], searched: ["systemview"], truncated: false }; };
    mockText = async (a) => { asked.push(a); return { hits: [], failed: [], searched: ["systemview"], truncated: false, total: 0 }; };
    mount({ projectCode: "systemview", door: makeDoor({ path: "useEffect" }) });
    await waitFor(() => expect(asked.length).toBeGreaterThan(1));
    expect(asked.every((a) => a.project === "systemview")).toBe(true);
  });

  it("asks every project when none is named", async () => {
    const asked = [];
    mockNames = async (a) => { asked.push(a); return { hits: [], failed: [], searched: [], truncated: false }; };
    mockText = async (a) => { asked.push(a); return { hits: [], failed: [], searched: [], truncated: false, total: 0 }; };
    mount({ door: makeDoor({ path: "useEffect" }) });
    await waitFor(() => expect(asked.length).toBeGreaterThan(1));
    expect(asked.every((a) => !a.project)).toBe(true);
  });

  it("does not promise one project in the box it types into", async () => {
    mount();
    await settle();
    expect(screen.getByPlaceholderText(BAR).placeholder).not.toMatch(/this project/);
  });
});

describe("the project-search card", () => {
  it("lists every project, and picking one hands back its code", async () => {
    const onPickProject = jest.fn();
    mount({ onPickProject });
    await waitFor(() => expect(screen.getByText("autobot")).toBeVisible());
    fireEvent.click(screen.getByText("autobot"));
    expect(onPickProject).toHaveBeenCalledWith("autobot");
  });

  it("searches the list without touching anything else", async () => {
    mount();
    await waitFor(() => expect(screen.getByText("autobot")).toBeVisible());
    fireEvent.change(screen.getByLabelText("Search the projects by name"), { target: { value: "bu" } });
    expect(screen.getByText("buapi")).toBeVisible();
    expect(screen.queryByText("autobot")).toBeNull();
    expect(screen.getByText("Walk the files")).toBeVisible();
  });

  it("tells a list that came back empty from a filter that matched nothing", async () => {
    mockCodes = async () => [];
    mount();
    await waitFor(() => expect(screen.getByText(/No projects came back/)).toBeVisible());
  });

  it("says which filter matched nothing, rather than showing a blank card", async () => {
    mount();
    await waitFor(() => expect(screen.getByText("autobot")).toBeVisible());
    fireEvent.change(screen.getByLabelText("Search the projects by name"), { target: { value: "zzz" } });
    expect(screen.getByText(/None of the 3 is called that/)).toBeVisible();
  });
});

// ═══ THE PROJECT'S OWN PAGE — nothing lost ═════════════════════════════════════════════════════
//
// *"Nothing is supposed to be lost."* Every section the project page had is still drawn.
describe("the project's own page, once a project is named", () => {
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
    mount({ projectCode: "systemview", door }, service);
    await waitFor(() => expect(screen.getByText(/The IDE he works in/)).toBeVisible());
    fireEvent.click(screen.getByText("README.md"));
    expect(door.submit).toHaveBeenCalledWith("README.md");
  });

  it("states where he is standing, on the header's own line", async () => {
    mount({ projectCode: "systemview" }, service);
    await waitFor(() => expect(screen.getByText("on main · 1 ahead · 1 file uncommitted")).toBeVisible());
  });

  it("draws the uncommitted file as a row that opens it", async () => {
    const door = makeDoor();
    mount({ projectCode: "systemview", door }, service);
    await waitFor(() => expect(screen.getByText("src/sass/themes.scss")).toBeVisible());
    fireEvent.click(screen.getByText("src/sass/themes.scss"));
    expect(door.submit).toHaveBeenCalledWith("src/sass/themes.scss");
  });

  it("lists the unfinished document with how far its claims got, and leaves the finished one out", async () => {
    const door = makeDoor();
    mount({ projectCode: "systemview", door }, service);
    await waitFor(() => expect(screen.getByText("RFC-073")).toBeVisible());
    expect(screen.getByText("3/7 claims")).toBeVisible();
    expect(screen.queryByText("RFC-002")).toBeNull();
    fireEvent.click(screen.getByText("the write door"));
    expect(door.submit).toHaveBeenCalledWith("RFCs/RFC-073-the-write-door.md");
  });

  it("counts the board as one row and opens the board file", async () => {
    const door = makeDoor();
    mount({ projectCode: "systemview", door }, service);
    await waitFor(() => expect(screen.getByText("1 card nobody has resolved")).toBeVisible());
    fireEvent.click(screen.getByText("1 card nobody has resolved"));
    expect(door.submit).toHaveBeenCalledWith(BOARD);
  });

  it("offers the root as something to walk — a folder descends, a file opens", async () => {
    const door = makeDoor();
    mount({ projectCode: "systemview", door }, service);
    await waitFor(() => expect(screen.getByText("src/")).toBeVisible());
    fireEvent.click(screen.getByText("src/"));
    expect(door.setPath).toHaveBeenCalledWith("src/");
    fireEvent.click(screen.getByText("package.json"));
    expect(door.submit).toHaveBeenCalledWith("package.json");
  });

  it("says so when the project keeps no readme, instead of inventing a summary", async () => {
    mockHost.readFile = async ({ path }) => {
      if (path === BOARD) return { path, content: "" };
      throw new Error("no such file");
    };
    mount({ projectCode: "systemview" }, service);
    await waitFor(() => expect(screen.getByText(/says nothing about itself/)).toBeVisible());
  });

  it("puts the recents it was handed on the page", async () => {
    const door = makeDoor({ recents: ["~/.autobot/presence.md"] });
    mount({ projectCode: "systemview", door }, service);
    await waitFor(() => expect(screen.getByText("~/.autobot/presence.md")).toBeVisible());
    fireEvent.click(screen.getByText("~/.autobot/presence.md"));
    expect(door.submit).toHaveBeenCalledWith("~/.autobot/presence.md");
  });

  // THE CARDS ARE NOT THE PROJECT'S EMPTY STATE. Picking a project swaps what is UNDER the bar for
  // the project's own material — and loses none of it.
  it("replaces the cards with the project's own page rather than scoping them", async () => {
    mount({ projectCode: "systemview" }, service);
    await waitFor(() => expect(screen.getByText(/The IDE he works in/)).toBeVisible());
    expect(screen.queryByText("Project search")).toBeNull();
    expect(screen.queryByText("Walk the files")).toBeNull();
  });
});

describe("a project with nothing behind it", () => {
  it("says the hub answered for none of it, rather than drawing a quiet project", async () => {
    mount({ projectCode: "systemview" });
    await waitFor(() => expect(screen.getByText(/answering for none of it/)).toBeVisible());
    expect(screen.getByText(/not an empty project/)).toBeVisible();
    expect(screen.getByPlaceholderText(BAR)).toBeVisible();
  });

  // THE COLD SENTENCE IS THE PROJECT'S, so a tab with no project must never show it — that would be
  // the page reporting a failure to read something it never asked about.
  it("never shows the cold sentence when no project was ever named", async () => {
    mount();
    await settle();
    expect(screen.queryByText(/answering for none of it/)).toBeNull();
    expect(screen.getByText("Project search")).toBeVisible();
  });

  it("opens the shared door on mount", async () => {
    const door = makeDoor();
    mount({ door });
    expect(door.setOpen).toHaveBeenCalledWith(true);
    await settle();
  });
});

// ═══ TYPING — the page resolving into what is being looked for ═════════════════════════════════
describe("typing", () => {
  it("drops the cards entirely the moment there is a query", async () => {
    mount({ door: makeDoor({ path: "src/or" }) });
    await waitFor(() => expect(screen.getByText(/containing it/)).toBeVisible());
    expect(screen.queryByText("Project search")).toBeNull();
  });

  it("drops the project's intro too, for the same reason", async () => {
    mockHost.gitState = async () => ({ ok: true, repo: true, branch: "main", changed: [] });
    mockHost.readFile = async ({ path }) => {
      if (path === "README.md") return { path, content: "the project, in a sentence" };
      throw new Error("no such file");
    };
    mount({ projectCode: "systemview", door: makeDoor({ path: "src/or" }) });
    await waitFor(() => expect(screen.getByText(/containing it/)).toBeVisible());
    expect(screen.queryByText("the project, in a sentence")).toBeNull();
  });

  // THE DOOR KEEPS THE SECTION WHENEVER IT RESOLVED SOMETHING — with a project, or on an absolute
  // address with none. Only the gap it cannot answer falls through to the cross-project walk.
  it("draws the door's own path matches, and pressing one picks it", async () => {
    const door = makeDoor({ path: "/Users/odion/x/", found: [{ name: "organisms", dir: true }, { name: "App.js" }] });
    mount({ door });
    await waitFor(() => expect(screen.getByText("organisms/")).toBeVisible());
    fireEvent.click(screen.getByText("App.js"));
    expect(door.pick).toHaveBeenCalledWith({ name: "App.js" });
  });

  it("answers across repos and stamps each hit with where it came from", async () => {
    mockNames = async () => ({ hits: [{ path: "src/App.js", projectCode: "autobot" }], failed: [], searched: ["systemview", "autobot"], truncated: false });
    mount({ door: makeDoor({ path: "App" }) });
    // MATCHED BY WALKING THE ROW'S OWN textContent, never by a text query. `markTerm` splits the path
    // across `<mark>` spans — `src/` + `App` + `.js` — so no single text node reads "src/App.js" and
    // `getByText(/App\.js/)` cannot see it. The marking is the feature; the matcher has to allow for it.
    // AND THE NAME SPAN, not the button's own textContent — the type glyph renders INSIDE the button,
    // so the button reads "JSsrc/App.js". The glyph is `aria-hidden`, which is right for a screen
    // reader and invisible to `textContent`, which is what makes this the second near-miss in one test.
    const rowOf = () =>
      screen.getAllByRole("button").find((b) => {
        const name = b.querySelector(".start-a__name");
        return name && name.textContent.trim() === "src/App.js";
      });
    await waitFor(() => expect(rowOf()).toBeTruthy());
    const row = rowOf();
    fireEvent.click(row);
    expect(mockOpened[0]).toEqual({ projectCode: "autobot", path: "src/App.js" });
  });

  it("counts the answer the search page's own way", async () => {
    mockText = async () => ({
      hits: [{ path: "src/organisms/StartTab/StartSwitch.js", matches: 3, line: 12, text: "the inventory", projectCode: "systemview" }],
      failed: [],
      searched: ["systemview"],
      truncated: false,
      total: 1,
    });
    mount({ door: makeDoor({ path: "inventory" }) });
    await waitFor(() => expect(screen.getAllByText(/StartSwitch\.js/).length).toBeGreaterThan(0));
    expect(screen.getByText("3 matches")).toBeVisible();
    // Matched on the leading COUNT so it cannot be satisfied by the "Files by name" section heading.
    expect(screen.getByText((t) => /^\d+ by name/.test(t))).toBeVisible();
  });

  it("says nothing matched rather than leaving the section blank", async () => {
    mount({ door: makeDoor({ path: "zzzqqq" }) });
    await waitFor(() => expect(screen.getByText(/is called/)).toBeVisible());
  });

  it("NAMES a project it could not read, instead of folding it into 'nothing matched'", async () => {
    mockText = async () => ({ hits: [], failed: [{ code: "beta", error: "no folder" }], searched: ["systemview"], truncated: false, total: 0 });
    mount({ door: makeDoor({ path: "zzzqqq" }) });
    await waitFor(() => expect(screen.getByText(/could not read beta/)).toBeVisible());
  });

  it("names WHICH half died, rather than reporting nothing found", async () => {
    mockNames = async () => { throw new Error("grep did not run"); };
    mockText = async () => { throw new Error("grep did not run"); };
    mount({ door: makeDoor({ path: "anything" }) });
    await waitFor(() => expect(screen.getAllByText(/grep did not run/).length).toBeGreaterThan(0));
  });

  it("does not grep anything for a machine address", async () => {
    const grep = jest.fn(async () => ({ hits: [], failed: [], searched: [], truncated: false, total: 0 }));
    mockText = grep;
    mockNames = grep;
    mount({ door: makeDoor({ path: "/Users/odion/Systemly" }) });
    await act(() => new Promise((r) => setTimeout(r, 300)));
    expect(grep).not.toHaveBeenCalled();
    expect(screen.getByText(/the list above is the navigation for it/)).toBeVisible();
  });

  it("waits for three characters before it searches at all", async () => {
    const grep = jest.fn(async () => ({ hits: [], failed: [], searched: [], truncated: false, total: 0 }));
    mockText = grep;
    mockNames = grep;
    mount({ door: makeDoor({ path: "ab" }) });
    await act(() => new Promise((r) => setTimeout(r, 300)));
    expect(grep).not.toHaveBeenCalled();
    expect(screen.getByText(/three characters/)).toBeVisible();
  });
});

// ═══ THE BASELINE'S KEYBOARD, CARRIED OVER RATHER THAN REINVENTED ══════════════════════════════
describe("the keyboard", () => {
  const found = [{ name: "a.js" }, { name: "b.js" }, { name: "c.js" }];
  const box = () => screen.getByPlaceholderText(BAR);

  it("wraps on the arrows", async () => {
    const door = makeDoor({ path: "x", found, sel: 2 });
    mount({ door });
    fireEvent.keyDown(box(), { key: "ArrowDown" });
    expect(door.setSel).toHaveBeenCalledWith(0);
    fireEvent.keyDown(box(), { key: "ArrowUp" });
    expect(door.setSel).toHaveBeenCalledWith(1);
    await settle();
  });

  it("completes a file on Tab without opening it", async () => {
    const door = makeDoor({ path: "src/b", found: [{ name: "b.js" }], sel: 0 });
    mount({ door });
    fireEvent.keyDown(box(), { key: "Tab" });
    expect(door.setPath).toHaveBeenCalledWith("src/b.js");
    expect(door.submit).not.toHaveBeenCalled();
    await settle();
  });

  it("commits on Enter — the selected match, or the raw address when nothing matched", async () => {
    const door = makeDoor({ path: "x", found, sel: 1 });
    mount({ door });
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(door.pick).toHaveBeenCalledWith({ name: "b.js" });
    await settle();

    const bare = makeDoor({ path: "/etc/hosts" });
    mount({ door: bare });
    fireEvent.keyDown(screen.getAllByPlaceholderText(BAR)[1], { key: "Enter" });
    expect(bare.submit).toHaveBeenCalledWith("/etc/hosts");
    await settle();
  });
});

// ═══ PATHS, WITH NO PROJECT NAMED ══════════════════════════════════════════════════════════════
//
// His question: *"why doesn't all the searches return paths as well? You got file by name, file by
// container. I only see paths come up sometimes when I was in a project."* The Paths section was the
// door's listing, and the door resolves against ONE root — so with no project it was silently empty.
describe("paths when no project has been chosen", () => {
  it("lists paths from every project, each saying which repo it is in", async () => {
    mockWalk = async () => ({
      rows: [
        { projectCode: "autobot", name: "organisms", isDir: true, at: "src", path: "src/organisms" },
        { projectCode: "systemview", name: "App.js", isDir: false, at: "src", path: "src/App.js" },
      ],
      searched: ["systemview", "autobot"],
      failed: [],
      truncated: false,
    });
    mount({ door: makeDoor({ path: "src/" }) });
    await waitFor(() => expect(screen.getByText("src/organisms/")).toBeVisible());
    expect(screen.getByText("autobot")).toBeVisible();
    expect(screen.getByText("systemview")).toBeVisible();
  });

  // A FOLDER FROM ANOTHER REPO RESOLVES THE TAB TO IT and walks in — the decision recorded in
  // `walkEverywhere`, and the same move the project-search card makes, so the page has ONE answer
  // about what naming a project means.
  it("resolves the tab to a folder's own project and walks into it", async () => {
    mockWalk = async () => ({
      rows: [{ projectCode: "autobot", name: "organisms", isDir: true, at: "src", path: "src/organisms" }],
      searched: ["autobot"],
      failed: [],
      truncated: false,
    });
    const onPickProject = jest.fn();
    const door = makeDoor({ path: "src/" });
    mount({ door, onPickProject });
    await waitFor(() => expect(screen.getByText("src/organisms/")).toBeVisible());
    fireEvent.click(screen.getByText("src/organisms/"));
    expect(onPickProject).toHaveBeenCalledWith("autobot");
    expect(door.setPath).toHaveBeenCalledWith("src/organisms/");
  });

  it("opens a file row in its own project rather than against this tab", async () => {
    mockWalk = async () => ({
      rows: [{ projectCode: "autobot", name: "App.js", isDir: false, at: "src", path: "src/App.js" }],
      searched: ["autobot"],
      failed: [],
      truncated: false,
    });
    mount({ door: makeDoor({ path: "src/App" }) });
    await waitFor(() => expect(screen.getByText("src/App.js")).toBeVisible());
    fireEvent.click(screen.getByText("src/App.js"));
    expect(mockOpened[0]).toEqual({ projectCode: "autobot", path: "src/App.js" });
  });

  // ONCE A PROJECT IS NAMED the door is the authority again — two listings of one folder would be
  // two answers about what is in it.
  it("hands the section back to the door once a project is named", async () => {
    mockWalk = async () => ({
      rows: [{ projectCode: "autobot", name: "nope.js", isDir: false, at: "src", path: "src/nope.js" }],
      searched: ["autobot"],
      failed: [],
      truncated: false,
    });
    mount({ projectCode: "systemview", door: makeDoor({ path: "src/", found: [{ name: "App.js" }] }) });
    await waitFor(() => expect(screen.getByText("App.js")).toBeVisible());
    expect(screen.queryByText("src/nope.js")).toBeNull();
  });
});

// ═══ OPENED WITH A QUESTION ALREADY IN IT ══════════════════════════════════════════════════════
//
// The file pane's project button opens a NEW TAB onto project search, carrying the term you were
// hunting inside the file: *"don't forget whatever is already in the file search, so you switch
// easily from a file search to a codebase search."* Retyping it is the whole friction.
describe("a tab seeded by the file pane", () => {
  it("types the term in for you, once", async () => {
    const door = makeDoor();
    mount({ projectCode: "systemview", door, seedQuery: "useEffect" });
    await waitFor(() => expect(door.setPath).toHaveBeenCalledWith("useEffect"));
    expect(door.setPath.mock.calls.filter((c) => c[0] === "useEffect")).toHaveLength(1);
  });

  // AN INITIAL VALUE, NOT A BINDING. Once the tab is open the box is yours — a seed re-applied on
  // render would make it impossible to clear.
  it("does not re-type it when the box is cleared", async () => {
    const door = makeDoor();
    const { rerender } = render(
      <ServiceContext.Provider value={{ SystemViewService: {} }}>
        <StartPage projectCode="systemview" door={door} seedQuery="useEffect" />
      </ServiceContext.Provider>,
    );
    await waitFor(() => expect(door.setPath).toHaveBeenCalledWith("useEffect"));
    door.setPath.mockClear();
    rerender(
      <ServiceContext.Provider value={{ SystemViewService: {} }}>
        <StartPage projectCode="systemview" door={{ ...door, path: "" }} seedQuery="useEffect" />
      </ServiceContext.Provider>,
    );
    await settle();
    expect(door.setPath).not.toHaveBeenCalled();
  });

  it("opens with nothing typed when nothing seeded it", async () => {
    const door = makeDoor();
    mount({ door });
    await settle();
    expect(door.setPath).not.toHaveBeenCalled();
  });
});

// ═══ THE QUERY MODES — his *"why should they diverge from each other?"* ═══════════════════════
//
// 2026-12-22: *"that section is missing advanced search filters. Once you start typing and
// searching, while you don't have options for matching, for case sensitivity, does the side panel
// have all that stuff too? Why should they diverge from each other?"*
//
// `askEverywhere` has taken these three flags since it was written and sends them to the SERVER,
// where they are what `git grep` is told — only the controls were missing. So what these assert is
// the whole of the gap: that the controls exist, and that pressing one reaches the search rather
// than filtering what came back.
describe("the query modes the side panel has", () => {
  const modes = () => screen.queryAllByRole("button").filter((b) => ["Aa", ".*", "word"].includes(b.textContent));

  it("are not offered before anything has been searched — a control that cannot act is one that lies", async () => {
    mount({ projectCode: "systemview", door: makeDoor({ path: "" }) });
    await settle();
    expect(modes()).toHaveLength(0);
  });

  it("are all three, once an answer is on screen", async () => {
    mockText = async () => ({ hits: [{ path: "a.js", projectCode: "systemview", matches: 2 }], failed: [], searched: ["systemview"], total: 2 });
    mount({ projectCode: "systemview", door: makeDoor({ path: "closeTab" }) });
    await settle();
    await waitFor(() => expect(modes().map((b) => b.textContent)).toEqual(["Aa", ".*", "word"]));
  });

  it("a press reaches the SEARCH — the flag goes to the door, not to a filter over the answer", async () => {
    const seen = [];
    mockText = async (a) => {
      seen.push(a);
      return { hits: [{ path: "a.js", projectCode: "systemview", matches: 2 }], failed: [], searched: ["systemview"], total: 2 };
    };
    mount({ projectCode: "systemview", door: makeDoor({ path: "closeTab" }) });
    await settle();
    await waitFor(() => expect(modes()).toHaveLength(3));
    seen.length = 0;
    await act(async () => {
      fireEvent.click(modes()[0]); // Aa — match case
    });
    await waitFor(() => expect(seen.some((a) => a && a.matchCase === true)).toBe(true));
  });

  it("each one is its own switch, and the press shows on the control", async () => {
    mockText = async () => ({ hits: [{ path: "a.js", projectCode: "systemview", matches: 2 }], failed: [], searched: ["systemview"], total: 2 });
    mount({ projectCode: "systemview", door: makeDoor({ path: "closeTab" }) });
    await settle();
    await waitFor(() => expect(modes()).toHaveLength(3));
    await act(async () => {
      fireEvent.click(modes()[2]); // word
    });
    await waitFor(() => expect(modes()[2].getAttribute("aria-pressed")).toBe("true"));
    expect(modes()[0].getAttribute("aria-pressed")).toBe("false");
  });
});
