import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ConceptViewSwitch, { readPick, VIEWS, NEEDS_AGENT } from "./ConceptViewSwitch";

// THE TOGGLE IS PERMANENT NOW, so what it owes changed with it. It is no longer "both variations
// are reachable while he converges" — it is "two readings of one set stay reachable, and neither is
// a worse version of the other." What is only true HERE: both readings are one press apart, the
// pick survives the window's own bundle swap, and a reading that throws on mount does not take the
// other one down with it.
//
// Both views are stubbed. Rendering the real ones here would be testing them twice and would make
// this suite red for reasons that have nothing to do with the toggle.
jest.mock("../ConceptOrrery/ConceptOrrery", () => () => <div data-testid="v-graph">orrery</div>);
jest.mock("../ConceptTable/ConceptTable", () => () => <div data-testid="v-table">table</div>);
jest.mock("../LoadedTenancy/LoadedTenancy", () => (p) => <div data-testid="v-cliff" data-agent={String(p.agent)} />);

beforeEach(() => {
  window.localStorage.clear();
});

test("THE THREE READINGS are one press apart — how it is connected, what each one holds, and when it fell off; he never has to know the others exist to find them", () => {
  render(<ConceptViewSwitch />);
  expect(screen.getByRole("button", { name: "Orrery" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Table" })).toBeInTheDocument();
  // THE CLIFF IS THE THIRD, added 2026-12-25 on his instruction — *"have another view where you
  // could see those charts that show when it's falling off a cliff."* It is a VIEW rather than a
  // pane in the drawer, because the drawer is the glance and an axis needs room.
  expect(screen.getByRole("button", { name: "Cliff" })).toBeInTheDocument();
  expect(VIEWS).toHaveLength(3);
});

test("THE CONSTELLATION IS GONE — his pick, and a deleted reading must not survive as a dead entry in the toggle", () => {
  render(<ConceptViewSwitch />);
  expect(screen.queryByRole("button", { name: /constellation/i })).toBeNull();
  expect(VIEWS.map(([k]) => k)).toEqual(["graph", "table", "cliff"]);
});

test("one reading renders at a time, and the pressed one is the one on screen", () => {
  render(<ConceptViewSwitch />);
  expect(screen.getByTestId("v-graph")).toBeInTheDocument();
  expect(screen.queryByTestId("v-table")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Table" }));
  expect(screen.getByTestId("v-table")).toBeInTheDocument();
  expect(screen.queryByTestId("v-graph")).toBeNull();
});

test("the pick SURVIVES A REMOUNT — the window self-swaps its own bundle, and a pick held only in state would be lost whenever a build lands", () => {
  const first = render(<ConceptViewSwitch />);
  fireEvent.click(screen.getByRole("button", { name: "Table" }));
  expect(window.localStorage.getItem("sv-concept-view")).toBe("table");
  first.unmount();

  render(<ConceptViewSwitch />);
  expect(screen.getByTestId("v-table")).toBeInTheDocument();
});

test("the pressed state is readable by a screen reader, not only by colour", () => {
  render(<ConceptViewSwitch />);
  expect(screen.getByRole("button", { name: "Orrery" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Table" })).toHaveAttribute("aria-pressed", "false");
});

test("A STALE STORED PICK FALLS BACK rather than rendering nothing — the old key held a deleted reading's name, and a surface that goes blank on it reads as a broken browser", () => {
  window.localStorage.setItem("sv-concept-view", "G1");
  expect(readPick()).toBe("graph");
  render(<ConceptViewSwitch />);
  expect(screen.getByTestId("v-graph")).toBeInTheDocument();
});

test("storage being off does not break the toggle — the in-memory pick still holds for the visit", () => {
  const getItem = jest.spyOn(window.Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("storage disabled");
  });
  const setItem = jest.spyOn(window.Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("storage disabled");
  });
  try {
    render(<ConceptViewSwitch />);
    expect(screen.getByTestId("v-graph")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Table" }));
    expect(screen.getByTestId("v-table")).toBeInTheDocument();
  } finally {
    getItem.mockRestore();
    setItem.mockRestore();
  }
});

// ── the cliff view (his instruction, 2026-12-25) ────────────────────────────────────────────────
//
// It is the one reading that is PER-AGENT, which the other two deliberately are not (RFC-097 d2 —
// the browser is over the whole set). So the only thing that can go wrong here and nowhere else is
// an agent-shaped hole: a chart asked for with nobody selected must say so rather than draw nothing
// and look like an agent who has loaded nothing.

test("THE CLIFF IS THE PICK OF THE THREE LOADED VARIATIONS — Ledger and Lifelines are not readings, they were candidates", () => {
  render(<ConceptViewSwitch agent="mine" />);
  expect(screen.queryByRole("button", { name: /ledger/i })).toBeNull();
  expect(screen.queryByRole("button", { name: /lifelines/i })).toBeNull();
});

test("WITH AN AGENT, THE CLIFF DRAWS AND THE AGENT RIDES THROUGH", () => {
  render(<ConceptViewSwitch agent="mine" />);
  fireEvent.click(screen.getByRole("button", { name: "Cliff" }));
  expect(screen.getByTestId("v-cliff").getAttribute("data-agent")).toBe("mine");
});

test("WITH NO AGENT, THE CLIFF SAYS SO RATHER THAN DRAWING AN EMPTY CHART — 'nobody is selected' is not 'this agent has loaded nothing'", () => {
  render(<ConceptViewSwitch />);
  fireEvent.click(screen.getByRole("button", { name: "Cliff" }));
  expect(screen.queryByTestId("v-cliff")).toBeNull();
  expect(screen.getByText(/No agent selected/)).toBeInTheDocument();
});

test("AND THE AGENT-SHAPED HOLE IS ONLY THE CLIFF'S — the other two readings render with no agent, because they are over the whole set", () => {
  render(<ConceptViewSwitch />);
  expect(screen.getByTestId("v-graph")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Table" }));
  expect(screen.getByTestId("v-table")).toBeInTheDocument();
  expect(NEEDS_AGENT.has("cliff")).toBe(true);
  expect(NEEDS_AGENT.has("table")).toBe(false);
  expect(NEEDS_AGENT.has("graph")).toBe(false);
});
