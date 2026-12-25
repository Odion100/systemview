import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ConceptViewSwitch, { readPick, VIEWS, NEEDS_AGENT } from "./ConceptViewSwitch";

// WHAT THIS SUITE OWES CHANGED WITH THE DESIGN, so it is rewritten rather than patched. It used to
// assert THREE readings one press apart with the graph as the landing. His instruction 2026-12-25:
// *"When you go to the concepts, you arrive at the table. It's not a tab. And then there's an icon
// that allows you to see it as a graph. That's it."*
//
// So the contract is now: you ARRIVE at the table, the graph is one icon away and back, the cliff is
// not here at all, and a pick stored before this change does not strand anybody on a blank surface.
//
// THE CASES ARE NAMED FOR WHAT THEY DEFEND, not numbered, because the rung-4 adapter asserts them by
// NAME — a count stays green when the one case a claim rested on is deleted.
//
// Both views are stubbed. Rendering the real ones here would test them twice and make this suite red
// for reasons that have nothing to do with the control.
jest.mock("../ConceptOrrery/ConceptOrrery", () => () => <div data-testid="v-graph">orrery</div>);
jest.mock("../ConceptTable/ConceptTable", () => () => <div data-testid="v-table">table</div>);

beforeEach(() => {
  window.localStorage.clear();
});

test("YOU ARRIVE AT THE TABLE — with nothing stored, the table is what renders, because the landing is the whole ask and a default of the graph meant the table had to be asked for", () => {
  render(<ConceptViewSwitch />);
  expect(screen.getByTestId("v-table")).toBeInTheDocument();
  expect(screen.queryByTestId("v-graph")).toBeNull();
  expect(readPick()).toBe("table");
});

test("THERE IS NO TAB BAR — one control, not a row of them; a pair of buttons with one lit is a tab bar in different clothes", () => {
  render(<ConceptViewSwitch />);
  expect(screen.getAllByRole("button")).toHaveLength(1);
  expect(screen.queryByRole("button", { name: "Table" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Orrery" })).toBeNull();
});

test("THE ICON GETS YOU THE GRAPH AND GETS YOU BACK — one press each way, so the graph is reachable without the reader knowing a second reading exists", () => {
  render(<ConceptViewSwitch />);
  const icon = screen.getAllByRole("button")[0];

  fireEvent.click(icon);
  expect(screen.getByTestId("v-graph")).toBeInTheDocument();
  expect(screen.queryByTestId("v-table")).toBeNull();

  fireEvent.click(screen.getAllByRole("button")[0]);
  expect(screen.getByTestId("v-table")).toBeInTheDocument();
  expect(screen.queryByTestId("v-graph")).toBeNull();
});

test("THE CLIFF IS NOT A READING HERE ANY MORE — it is one agent's tenancy, which is not a property of the concept set, and a deleted reading must not survive as a dead entry", () => {
  render(<ConceptViewSwitch />);
  expect(screen.queryByRole("button", { name: /cliff/i })).toBeNull();
  expect(VIEWS.map(([k]) => k)).toEqual(["table", "graph"]);
  expect(VIEWS).toHaveLength(2);
});

test("NOTHING HERE IS PER-AGENT — the set is the set whoever is selected, and the cliff column was the one exception that swallowed that rule", () => {
  render(<ConceptViewSwitch />);
  expect(NEEDS_AGENT.size).toBe(0);
  // Handed an agent anyway — a stale caller must not re-scope anything or render an agent-shaped hole.
  render(<ConceptViewSwitch agent="mine" />);
  expect(screen.getAllByTestId("v-table").length).toBeGreaterThan(0);
  expect(screen.queryByText(/No agent selected/)).toBeNull();
});

test("the pick SURVIVES A REMOUNT — the window self-swaps its own bundle, and a pick held only in state would be lost whenever a build lands while he is reading", () => {
  const first = render(<ConceptViewSwitch />);
  fireEvent.click(screen.getAllByRole("button")[0]);
  expect(window.localStorage.getItem("sv-concept-view")).toBe("graph");
  first.unmount();

  render(<ConceptViewSwitch />);
  expect(screen.getByTestId("v-graph")).toBeInTheDocument();
});

test("the control's state is readable by a screen reader, not only by the glyph", () => {
  render(<ConceptViewSwitch />);
  expect(screen.getAllByRole("button")[0]).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(screen.getAllByRole("button")[0]);
  expect(screen.getAllByRole("button")[0]).toHaveAttribute("aria-pressed", "true");
});

test("A PICK STORED BEFORE THIS CHANGE FALLS BACK TO THE TABLE — `cliff` named a reading that lives elsewhere now, and whoever last looked at it must get the landing rather than a blank frame", () => {
  window.localStorage.setItem("sv-concept-view", "cliff");
  expect(readPick()).toBe("table");
  render(<ConceptViewSwitch />);
  expect(screen.getByTestId("v-table")).toBeInTheDocument();
});

test("a stale pick from any earlier round falls back the same way", () => {
  window.localStorage.setItem("sv-concept-view", "G1");
  expect(readPick()).toBe("table");
});

test("storage being off does not break the control — the in-memory pick still holds for the visit", () => {
  const getItem = jest.spyOn(window.Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("storage disabled");
  });
  const setItem = jest.spyOn(window.Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("storage disabled");
  });
  try {
    render(<ConceptViewSwitch />);
    expect(screen.getByTestId("v-table")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button")[0]);
    expect(screen.getByTestId("v-graph")).toBeInTheDocument();
  } finally {
    getItem.mockRestore();
    setItem.mockRestore();
  }
});
