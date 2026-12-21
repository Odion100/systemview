import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import StartCards from "./StartCards";

// WHAT THIS PAGE CLAIMS. It is the SECOND plain option — kept beside the first rather than replacing
// it — and it claims three things the first one does not:
//
//   1. The cards are NAVIGATORS. Each says where it goes and nothing about what is inside it; that
//      is the whole difference between this and the dashboard he struck.
//   2. One card is a LIST — the projects, pickable here rather than on a page you must reach first.
//   3. You can search EVERY project with no project chosen, and a hit opens in ITS OWN repo.

var mockCodes = async () => ["systemview", "autobot", "buapi"];
var mockNames = async () => ({ hits: [], failed: [], searched: [], truncated: false });
var mockText = async () => ({ hits: [], failed: [], searched: [], truncated: false, total: 0 });
jest.mock("../../../utils/searchEverywhere", () => ({
  projectCodes: () => mockCodes(),
  searchEverywhere: (a) => ((a && a.names) ? mockNames(a) : mockText(a)),
}));
var mockOpened = [];
jest.mock("../../../atoms/Markdown/openRef", () => ({ openAddress: (a) => mockOpened.push(a) }));

const NOOP = () => {};
const mount = (over = {}) =>
  render(<StartCards door={{ submit: jest.fn(), ...(over.door || {}) }} onPickProject={over.onPickProject || NOOP} onNavigate={over.onNavigate || NOOP} />);
const settle = () => act(async () => { await Promise.resolve(); });

beforeEach(() => {
  mockOpened = [];
  mockCodes = async () => ["systemview", "autobot", "buapi"];
  mockNames = async () => ({ hits: [], failed: [], searched: [], truncated: false });
  mockText = async () => ({ hits: [], failed: [], searched: [], truncated: false, total: 0 });
});

describe("cards that navigate, and nothing that reports", () => {
  it("offers the three destinations by name, and asks for each one when pressed", async () => {
    const onNavigate = jest.fn();
    mount({ onNavigate });
    await settle();
    fireEvent.click(screen.getByText("Walk the files"));
    expect(onNavigate).toHaveBeenCalledWith("files");
    fireEvent.click(screen.getByText("Dashboard"));
    expect(onNavigate).toHaveBeenCalledWith("dash");
    fireEvent.click(screen.getByText("How we work"));
    expect(onNavigate).toHaveBeenCalledWith("how");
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

describe("the elongated card is the project list", () => {
  it("lists every project, and picking one hands back its code", async () => {
    const onPickProject = jest.fn();
    mount({ onPickProject });
    await waitFor(() => expect(screen.getByText("autobot")).toBeVisible());
    fireEvent.click(screen.getByText("autobot"));
    expect(onPickProject).toHaveBeenCalledWith("autobot");
  });

  it("filters the list without touching anything else", async () => {
    mount();
    await waitFor(() => expect(screen.getByText("autobot")).toBeVisible());
    fireEvent.change(screen.getByLabelText("Filter the projects"), { target: { value: "bu" } });
    expect(screen.getByText("buapi")).toBeVisible();
    expect(screen.queryByText("autobot")).toBeNull();
    // the destinations are not part of the list and must not be filtered away with it
    expect(screen.getByText("Dashboard")).toBeVisible();
  });

  // THE TWO ABSENCES ARE DIFFERENT SENTENCES. A list that never read is not a machine with no
  // projects, and a filter matching nothing is neither.
  it("tells a list that came back empty from a filter that matched nothing", async () => {
    mockCodes = async () => [];
    mount();
    await waitFor(() => expect(screen.getByText(/No projects came back/)).toBeVisible());
  });

  it("says which filter matched nothing, rather than showing a blank card", async () => {
    mount();
    await waitFor(() => expect(screen.getByText("autobot")).toBeVisible());
    fireEvent.change(screen.getByLabelText("Filter the projects"), { target: { value: "zzz" } });
    expect(screen.getByText(/None of the 3 is called that/)).toBeVisible();
  });
});

describe("searching every project, with no project chosen", () => {
  it("answers across repos and stamps each hit with where it came from", async () => {
    mockNames = async () => ({ hits: [{ path: "src/App.js", projectCode: "autobot" }], failed: [], searched: ["systemview", "autobot"], truncated: false });
    mockText = async () => ({ hits: [], failed: [], searched: ["systemview", "autobot"], truncated: false, total: 0 });
    mount();
    await settle();
    fireEvent.change(screen.getByLabelText(/Search every project/), { target: { value: "App" } });
    await waitFor(() => expect(screen.getByText(/1 by name/)).toBeVisible());
    // THE PATH IS SPLIT BY THE HIT MARKING — "src/" + <mark>App</mark> + ".js" — which is the
    // answer component doing its job, so the row is reached by its ACCESSIBLE NAME rather than by a
    // text node that no longer exists whole.
    // Matched by walking the row's own text, because `markTerm` splits the path across a <mark>
    // and neither a text node nor the accessible name survives whole.
    const row = screen.getAllByRole("button").find((b) => b.textContent.replace(/\s+/g, "") === "src/App.js");
    expect(row).toBeTruthy();
    fireEvent.click(row);
    // THE PROJECT COMES OFF THE HIT. This page has none of its own, which is exactly why it is safe.
    expect(mockOpened[0]).toMatchObject({ projectCode: "autobot", path: "src/App.js" });
  });

  it("REPLACES the cards while there is an answer, rather than stacking two pages", async () => {
    mockText = async () => ({ hits: [{ path: "api/index.js", projectCode: "systemview", matches: 1, line: 3, lines: [] }], failed: [], searched: ["systemview"], truncated: false, total: 1 });
    mount();
    await settle();
    expect(screen.getByText("Dashboard")).toBeVisible();
    fireEvent.change(screen.getByLabelText(/Search every project/), { target: { value: "index" } });
    await waitFor(() => expect(screen.queryByText("Dashboard")).toBeNull());
  });

  it("names a project it could not read instead of counting it as empty", async () => {
    mockText = async () => ({ hits: [], failed: [{ code: "buapi", error: "no folder" }], searched: ["systemview"], truncated: false, total: 0 });
    mount();
    await settle();
    fireEvent.change(screen.getByLabelText(/Search every project/), { target: { value: "nav" } });
    await waitFor(() => expect(screen.getByText(/could not read buapi/)).toBeVisible());
  });

  // AN ADDRESS IS NOT A SEARCH. Grepping twelve repositories for `/usr/lib` answers a question
  // nobody asked, so a path goes through the shared door instead.
  it("opens a typed path through the door and greps nothing", async () => {
    let asked = 0;
    mockText = async () => { asked += 1; return { hits: [], failed: [], searched: [], truncated: false, total: 0 }; };
    const submit = jest.fn();
    mount({ door: { submit } });
    await settle();
    const box = screen.getByLabelText(/Search every project/);
    fireEvent.change(box, { target: { value: "~/notes.txt" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(submit).toHaveBeenCalledWith("~/notes.txt");
    expect(asked).toBe(0);
  });
});
