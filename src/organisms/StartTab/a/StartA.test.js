// WHAT THIS PAGE CLAIMS, MOUNTED. The claims are about the ARGUMENT, not the layout:
//
//   1. ONE keystroke asks BOTH questions — names and contents — and both answers are on screen at
//      once, labelled, with enough of each hit's line to recognise it.
//   2. A content hit opens AT ITS LINE. Landing at the top of a 2000-line file you searched the
//      inside of is the failure this variant exists to avoid.
//   3. A name hit opens through the SHARED DOOR, so there is no second answer to "resolve and open".
//   4. A half that FAILS does not erase the half that worked, and says so — "nothing contains that
//      text" must never be printed about a grep that died.
//   5. Navigation is what an untyped box shows, not a mode you switch into — and an untyped box
//      searches nothing.
//   6. The keyboard walks the sections as ONE list, because that is the whole speed claim.
import React, { useState } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import StartA, { rankNames, scopeSaid } from "./StartA";
import { browseSplit, browseMatch, browseJoin } from "../../CenterTabs/browse";

// THE SEARCH IS THE HUB'S, so it is the one thing stubbed. `mock`-prefixed because
// babel-plugin-jest-hoist lifts the factory above every other declaration in this file.
//
// IT MOCKS `searchEverywhere`, NOT `hostFiles`, and that is the shape of the correction: this page
// used to ask ONE project, gated on having resolved one. His words, 2026-12-21: *"who said you
// even want to choose a project."* It now fans across every project the hub knows, so the answers
// carry a `projectCode` each and the stub returns `hits`, not `results`.
var mockNames = async () => ({ hits: [], truncated: false, failed: [] });
var mockText = async () => ({ hits: [], truncated: false, total: 0, failed: [] });
jest.mock("../../../utils/searchEverywhere", () => ({
  searchEverywhere: (a) => ((a && a.names) ? mockNames(a) : mockText(a)),
}));
jest.mock("../../../utils/hostFiles", () => ({ hostFiles: () => ({}) }));

const NOOP = () => {};

// THE DOOR, AS THE REAL ONE BEHAVES — the parts this page actually leans on: `path` is the single
// source of truth, the directory part of it lists, the basename fragment filters, and `pick`
// descends a folder or opens a file. Built from the door's OWN pure helpers rather than re-guessed,
// so a page that only works against a hand-waved door would fail here.
function Harness({ projectCode = "sv", tree = {}, recents = [], submit = NOOP, err = "" }) {
  const [path, setPath] = useState("");
  const { dir, frag } = browseSplit(path);
  const found = dir == null ? [] : browseMatch(tree[dir] || [], frag);
  const door = {
    open: true,
    setOpen: NOOP,
    path,
    setPath,
    err,
    recents,
    submit,
    found,
    sel: 0,
    setSel: NOOP,
    pick: (e) => {
      const joined = browseJoin(browseSplit(path).dir, e.name);
      if (e.dir) setPath(`${joined}/`);
      else submit(joined);
    },
  };
  return <StartA projectCode={projectCode} door={door} />;
}

const box = () => screen.getByLabelText(/search file names and file contents/i);
const type = (v) => fireEvent.change(box(), { target: { value: v } });

// A ROW BY WHAT IT READS AS. The matched run is wrapped in its own element, so a row's ACCESSIBLE
// name has spaces where the mark starts and ends ("api/ searchHits .js") — reading `textContent` is
// what a human sees, which is the thing being asserted about.
const row = (re) => screen.getAllByRole("button").find((b) => re.test(b.textContent));
const findRow = async (re) => {
  await waitFor(() => expect(row(re)).toBeTruthy());
  return row(re);
};

const HIT = {
  path: "src/organisms/CenterTabs/browse.js",
  matches: 3,
  line: 12,
  text: "  const b = browseSplit(input);",
  lines: [
    { line: 12, text: "  const b = browseSplit(input);" },
    { line: 30, text: "export function browseMatch(entries, frag) {" },
  ],
};

beforeEach(() => {
  mockNames = async () => ({ hits: [], truncated: false });
  mockText = async () => ({ hits: [], truncated: false, total: 0 });
});

it("asks both questions on one keystroke, and shows both answers with the hit's own line", async () => {
  mockNames = async () => ({ hits: [{ path: "src/organisms/CenterTabs/browse.js" }], truncated: false });
  mockText = async () => ({ hits: [HIT], truncated: false, total: 1 });
  render(<Harness />);
  type("browse");

  expect(await screen.findByText(/files by name/i)).toBeInTheDocument();
  expect(screen.getByText(/files containing it/i)).toBeInTheDocument();
  // the line, recognisable: its number and enough of its text
  expect(row(/^12.*browseSplit\(input\);$/)).toBeTruthy();
  expect(row(/3 matches/)).toBeTruthy();
});

it("opens a content hit AT ITS LINE — the one opener, carrying the line the row is showing", async () => {
  mockText = async () => ({ hits: [HIT], truncated: false, total: 1 });
  const seen = [];
  const listener = (e) => seen.push(e.detail);
  window.addEventListener("sv:openFileInNav", listener);
  render(<Harness />);
  type("browse");
  fireEvent.click(await findRow(/^30.*browseMatch/));
  window.removeEventListener("sv:openFileInNav", listener);

  expect(seen).toHaveLength(1);
  expect(seen[0].path).toBe(HIT.path);
  expect(seen[0].projectCode).toBe("sv");
  expect(seen[0].lines).toEqual([30, 30]);
});

// THIS TEST USED TO ASSERT THE OPPOSITE, and the reversal is the whole point of the cross-project
// change. A name hit rode the shared `submit`, which was right while every answer came from the
// surface's own project: there was nothing to resolve differently.
//
// Once the search spans every project, `submit` is the WRONG opener for most rows — it resolves a
// typed address against the surface's project, so `src/App.js` found in another repo would open
// THIS repo's `src/App.js`, or nothing, with no sign the address had been read in the wrong place.
// Silently opening a different file than the one he clicked is the worst answer available here.
//
// So the project comes off the HIT, through `openAddress` — which is the same one opener `submit`
// itself ends in. Still one answer about opening; it is now told WHERE.
it("opens a NAME hit in ITS OWN project, not the surface's", async () => {
  mockNames = async () => ({
    hits: [{ path: "api/searchHits.js", projectCode: "elsewhere" }],
    truncated: false,
  });
  const opened = [];
  const seen = [];
  const listener = (e) => seen.push(e.detail);
  window.addEventListener("sv:openFileInNav", listener);
  render(<Harness projectCode="sv" submit={(p) => opened.push(p)} />);
  type("searchHits");
  fireEvent.click(await findRow(/^api\/searchHits\.js$/));
  window.removeEventListener("sv:openFileInNav", listener);

  expect(opened).toEqual([]); // NOT the shared submit — it would resolve against "sv"
  expect(seen).toEqual([{ projectCode: "elsewhere", path: "api/searchHits.js" }]);
});

it("falls back to the surface's project for a hit that names none", async () => {
  mockNames = async () => ({ hits: [{ path: "api/searchHits.js" }], truncated: false });
  const seen = [];
  const listener = (e) => seen.push(e.detail);
  window.addEventListener("sv:openFileInNav", listener);
  render(<Harness projectCode="sv" />);
  type("searchHits");
  fireEvent.click(await findRow(/^api\/searchHits\.js$/));
  window.removeEventListener("sv:openFileInNav", listener);
  expect(seen).toEqual([{ projectCode: "sv", path: "api/searchHits.js" }]);
});

it("keeps the half that worked when the other half dies, and says which one died", async () => {
  mockNames = async () => ({ hits: [{ path: "api/searchHits.js" }], truncated: false });
  mockText = async () => {
    throw new Error("git grep did not run");
  };
  render(<Harness />);
  type("searchHits");

  expect(await findRow(/^api\/searchHits\.js$/)).toBeTruthy();
  expect(screen.getByText(/contents: git grep did not run/i)).toBeInTheDocument();
  // and it must NOT claim the repo contains nothing
  expect(screen.queryByText(/or contains it/i)).not.toBeInTheDocument();
});

it("is the navigator when nothing is typed — the project root and what he opened before, and no search", async () => {
  let asked = 0;
  mockNames = async () => {
    asked += 1;
    return { hits: [], truncated: false, failed: [] };
  };
  render(<Harness tree={{ ".": [{ name: "api", dir: true }, { name: "README.md" }] }} recents={["~/notes.md"]} />);

  expect(await screen.findByText(/project root/i)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "api/" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "~/notes.md" })).toBeInTheDocument();
  expect(box()).toHaveValue(""); // the root address it listed is not text he typed
  expect(asked).toBe(0);
});

it("descends a folder through the door, and the box becomes the address", async () => {
  render(<Harness tree={{ ".": [{ name: "api", dir: true }], api: [{ name: "index.js" }] }} />);
  fireEvent.click(await screen.findByRole("button", { name: "api/" }));
  expect(box()).toHaveValue("api/");
  expect(await screen.findByRole("button", { name: "index.js" })).toBeInTheDocument();
});

it("walks the sections as one list, so the third answer is three keys away", async () => {
  mockNames = async () => ({ hits: [{ path: "api/searchHits.js" }], truncated: false });
  mockText = async () => ({ hits: [HIT], truncated: false, total: 1 });
  const seen = [];
  const listener = (e) => seen.push(e.detail);
  window.addEventListener("sv:openFileInNav", listener);
  render(<Harness />);
  type("browse");
  await findRow(/3 matches/);

  // name row → file row → its first line, then open it
  fireEvent.keyDown(box(), { key: "ArrowDown" });
  fireEvent.keyDown(box(), { key: "ArrowDown" });
  fireEvent.keyDown(box(), { key: "Enter" });
  window.removeEventListener("sv:openFileInNav", listener);

  expect(seen).toHaveLength(1);
  expect(seen[0].lines).toEqual([12, 12]);
});

it("Tab completes a folder entry without opening it", async () => {
  const opened = [];
  render(<Harness tree={{ ".": [{ name: "api", dir: true }] }} submit={(p) => opened.push(p)} />);
  await screen.findByRole("button", { name: "api/" });
  fireEvent.keyDown(box(), { key: "Tab" });
  expect(box()).toHaveValue("api/");
  expect(opened).toEqual([]);
});

it("says a path could not be resolved, because the door's refusal is the answer", async () => {
  render(<Harness err="nothing at that path" />);
  expect(await screen.findByText("nothing at that path")).toBeInTheDocument();
});

// PURE, and the one piece of judgement this page adds to the hub's answers: a name search is about
// the BASENAME. `git`-walk order is the disk's order, and ranking by it buries the file called
// `browse.js` under every file whose path merely says "browse".
describe("ranking the name hits", () => {
  it("puts the file CALLED that above the files whose path merely contains it", () => {
    const rows = [
      { path: "src/browse/other.js" },
      { path: "src/organisms/CenterTabs/browse.js" },
      { path: "src/browsers.js" },
    ];
    expect(rankNames(rows, "browse").map((r) => r.path)).toEqual([
      "src/organisms/CenterTabs/browse.js",
      "src/browsers.js",
      "src/browse/other.js",
    ]);
  });

  it("is stable on a tie, so the row he is reaching for does not move under the cursor", () => {
    const rows = [{ path: "b/x.js" }, { path: "a/x.js" }];
    expect(rankNames(rows, "x").map((r) => r.path)).toEqual(["a/x.js", "b/x.js"]);
    expect(rankNames([...rows].reverse(), "x").map((r) => r.path)).toEqual(["a/x.js", "b/x.js"]);
  });
});

// A SEARCH THAT SPANS EVERY PROJECT MUST NOT SPEAK AS IF IT ASKED ONE — four sentences left behind
// by the project-less correction, and the store already names the class (note 3j9j, five measured
// instances): the surface describes WHAT IT GOT instead of WHAT IT ASKED.
describe("the page says what it actually searched", () => {
  afterEach(() => {
    mockNames = async () => ({ hits: [], truncated: false, failed: [] });
    mockText = async () => ({ hits: [], truncated: false, total: 0, failed: [] });
  });

  // THE WORST OF THE FOUR, AND IT IS NOT COSMETIC. The floor tab carries no project, which is the
  // whole point of it — and the status line short-circuited on that, so the one tab his correction
  // was about never showed a count, an error, or a project it could not read, while the search
  // behind it ran across every repo.
  it("ANSWERS on a project-less tab — the counts reach the status line with no project resolved", async () => {
    mockNames = async () => ({ hits: [{ path: "src/App.js", projectCode: "alpha" }], truncated: false, failed: [] });
    mockText = async () => ({
      hits: [{ path: "src/App.js", line: 4, text: "const nav = 1", projectCode: "alpha" }],
      truncated: false,
      total: 1,
      failed: [],
    });
    render(<Harness projectCode="" />);
    fireEvent.change(screen.getByLabelText(/Search file names/i), { target: { value: "nav" } });
    await waitFor(() => expect(screen.getByText(/1 by name/)).toBeInTheDocument());
  });

  // A PROJECT WHOSE READ DIED HAS NOT BEEN SEARCHED. `searchEverywhere` hands it back by name and
  // the page wrote it into state under a comment saying it was named. Nothing drew it.
  it("NAMES a project it could not read, rather than folding it into the count", async () => {
    mockText = async () => ({ hits: [], truncated: false, total: 0, failed: [{ code: "beta", error: "no folder" }] });
    render(<Harness projectCode="alpha" />);
    fireEvent.change(screen.getByLabelText(/Search file names/i), { target: { value: "nav" } });
    await waitFor(() => expect(screen.getByText(/beta/)).toBeInTheDocument());
  });

  // AND IT MUST NOT SAY "NOTHING" OVER ONE. Nine clean repos with no match plus three unread ones
  // is not an answer of nothing — it is nine answers and three silences.
  it("never reports a clean nothing while a project went unread", async () => {
    mockText = async () => ({ hits: [], truncated: false, total: 0, failed: [{ code: "beta", error: "no folder" }] });
    render(<Harness projectCode="alpha" />);
    fireEvent.change(screen.getByLabelText(/Search file names/i), { target: { value: "zzz" } });
    await waitFor(() => expect(screen.getByText(/beta/)).toBeInTheDocument());
    expect(screen.queryByText(/^Nothing in/)).not.toBeInTheDocument();
  });

  // THE PLACEHOLDER IS A PROMISE ABOUT SCOPE, and it promised one repo.
  it("does not promise one project in the box it types into", () => {
    render(<Harness projectCode="alpha" />);
    expect(screen.getByLabelText(/Search file names/i).placeholder).not.toMatch(/alpha/);
  });
});

// THE SENTENCE AN EMPTY ANSWER IS WRAPPED IN — pure, so it can be read without mounting a page.
describe("scopeSaid — what the empty answer was empty OF", () => {
  it("counts the projects it actually read, rather than naming the surface's own", () => {
    expect(scopeSaid({ searched: 12 })).toMatch(/12 projects/);
  });
  it("does not invent a scope when the fan-out read nothing at all", () => {
    expect(scopeSaid({ searched: 0 })).toBe("in any project that could be read");
    expect(scopeSaid(null)).toBe("in any project that could be read");
  });
  it("says one project as one, not as '1 projects'", () => {
    expect(scopeSaid({ searched: 1 })).not.toMatch(/1 projects/);
  });
});
