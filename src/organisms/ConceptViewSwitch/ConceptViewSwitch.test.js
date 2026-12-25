import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ConceptViewSwitch, { ConceptViewToggle, readPick, writePick, VIEWS, NEEDS_AGENT } from "./ConceptViewSwitch";

// WHAT THIS SUITE OWES MOVED AGAIN, so it is rewritten again rather than patched — and the reason is
// worth keeping, because the last rewrite is what made this one necessary. The previous contract was
// "ONE control, one press each way", and it was satisfied by a button that WORE THE PAGE TAB'S OWN
// CLASSES in a row of its own. Every assertion passed and the thing on screen was a tab.
//
// His correction 2026-12-25: *"I told you I didn't want tabs… now you have a tab there that's kind
// of switches between, it's designed like a tab. Why don't you just make that shit into a circle,
// wrap it, have the icon there. And put that shit in the same row as all the tabs… push it all the
// way to the right."*
//
// SO THE CASES NOW ASSERT THE MARKUP AS WELL AS THE BEHAVIOUR. A suite that only ever asked "how
// many buttons, and what do they do" could not see the defect he saw in one glance, and that is
// this file's own instance of the failure on my whiteboard: a green instrument answering cleanly
// about the wrong field.
//
// THE CASES ARE NAMED FOR WHAT THEY DEFEND, because the rung-4 adapter cites them BY NAME — a count
// stays green when the one case a claim rested on is deleted.
jest.mock("../ConceptOrrery/ConceptOrrery", () => () => <div data-testid="v-graph">orrery</div>);
jest.mock("../ConceptTable/ConceptTable", () => () => <div data-testid="v-table">table</div>);

beforeEach(() => {
  window.localStorage.clear();
});

test("YOU ARRIVE AT THE TABLE — with nothing stored, the table is what renders, because the landing is the whole ask and a default of the graph meant the table had to be asked for", () => {
  render(<ConceptViewSwitch pick={readPick()} />);
  expect(screen.getByTestId("v-table")).toBeInTheDocument();
  expect(screen.queryByTestId("v-graph")).toBeNull();
  expect(readPick()).toBe("table");
});

test("THE VIEW DRAWS NO CONTROL OF ITS OWN — the circle rides the page's tab row, so a control rendered here would be the second row he had removed", () => {
  const { container } = render(<ConceptViewSwitch pick="table" />);
  expect(screen.queryAllByRole("button")).toHaveLength(0);
  expect(container.querySelector(".ctx-page__views")).toBeNull();
});

test("THE CONTROL IS A CIRCLE, NOT A TAB — it must not wear `ctx-page__view`, which IS the tab, because wearing it is exactly how the last version passed every behavioural case and still rendered a tab", () => {
  const { container } = render(<ConceptViewToggle pick="table" onToggle={() => {}} />);
  const orb = container.querySelector(".ctx-page__orb");
  expect(orb).toBeInTheDocument();
  expect(orb.tagName).toBe("BUTTON");
  expect(orb.className).not.toContain("ctx-page__view ");
  expect(orb.className.split(/\s+/)).not.toContain("ctx-page__view");
  expect(orb.className.split(/\s+/)).not.toContain("ctx-page__view--on");
});

test("THE ICON GETS YOU THE GRAPH AND GETS YOU BACK — one press each way, reported as the NEXT pick so the page can store it", () => {
  const seen = [];
  const { rerender } = render(<ConceptViewToggle pick="table" onToggle={(n) => seen.push(n)} />);
  fireEvent.click(screen.getByRole("button"));
  rerender(<ConceptViewToggle pick="graph" onToggle={(n) => seen.push(n)} />);
  fireEvent.click(screen.getByRole("button"));
  expect(seen).toEqual(["graph", "table"]);
});

test("THE PICK DECIDES WHICH READING RENDERS — the page holds it, so the control and the view cannot disagree about which is up", () => {
  const { rerender } = render(<ConceptViewSwitch pick="graph" />);
  expect(screen.getByTestId("v-graph")).toBeInTheDocument();
  rerender(<ConceptViewSwitch pick="table" />);
  expect(screen.getByTestId("v-table")).toBeInTheDocument();
  expect(screen.queryByTestId("v-graph")).toBeNull();
});

test("THE CLIFF IS NOT A READING HERE ANY MORE — it is one agent's tenancy, which is not a property of the concept set, and a deleted reading must not survive as a dead entry", () => {
  expect(VIEWS.map(([k]) => k)).toEqual(["table", "graph"]);
  expect(VIEWS).toHaveLength(2);
});

test("NOTHING HERE IS PER-AGENT — the set is the set whoever is selected, and the cliff column was the one exception that swallowed that rule", () => {
  expect(NEEDS_AGENT.size).toBe(0);
  render(<ConceptViewSwitch pick="table" agent="mine" />);
  expect(screen.getAllByTestId("v-table").length).toBeGreaterThan(0);
  expect(screen.queryByText(/No agent selected/)).toBeNull();
});

test("the pick SURVIVES A REMOUNT — the window self-swaps its own bundle, and a pick held only in state would be lost whenever a build lands while he is reading", () => {
  writePick("graph");
  expect(window.localStorage.getItem("sv-concept-view")).toBe("graph");
  expect(readPick()).toBe("graph");
});

test("the control's state is readable by a screen reader, not only by the glyph", () => {
  const { rerender } = render(<ConceptViewToggle pick="table" onToggle={() => {}} />);
  expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
  rerender(<ConceptViewToggle pick="graph" onToggle={() => {}} />);
  expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true");
});

test("A PICK STORED BEFORE THIS CHANGE FALLS BACK TO THE TABLE — `cliff` named a reading that lives elsewhere now, and whoever last looked at it must get the landing rather than a blank frame", () => {
  window.localStorage.setItem("sv-concept-view", "cliff");
  expect(readPick()).toBe("table");
  render(<ConceptViewSwitch pick={readPick()} />);
  expect(screen.getByTestId("v-table")).toBeInTheDocument();
});

test("a stale pick from any earlier round falls back the same way", () => {
  window.localStorage.setItem("sv-concept-view", "G1");
  expect(readPick()).toBe("table");
});

test("storage being off does not break the control — the pick still reads and the press still reports", () => {
  const getItem = jest.spyOn(window.Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("storage disabled");
  });
  const setItem = jest.spyOn(window.Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("storage disabled");
  });
  try {
    expect(readPick()).toBe("table");
    expect(() => writePick("graph")).not.toThrow();
    const seen = [];
    render(<ConceptViewToggle pick="table" onToggle={(n) => seen.push(n)} />);
    fireEvent.click(screen.getByRole("button"));
    expect(seen).toEqual(["graph"]);
  } finally {
    getItem.mockRestore();
    setItem.mockRestore();
  }
});
