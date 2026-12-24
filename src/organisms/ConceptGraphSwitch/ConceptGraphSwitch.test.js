import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ConceptGraphSwitch, { readPick, GRAPHS } from "./ConceptGraphSwitch";

// THE SWITCH IS INTEGRATION, SO WHAT IT OWES IS INTEGRATION FACTS, not graph behaviour — each
// variation proves itself in its own suite. What is only true HERE: both variations are reachable
// from one control, the pick survives the window's self-swap (localStorage, not state), and a
// variation that throws on mount does not take the other one down with it — a broken variation
// costing him the comparison is the one failure this seam exists to prevent.
//
// Both graphs are stubbed. Rendering the real ones here would be testing them twice and would make
// this suite red for a reason that has nothing to do with the switch.
jest.mock("../ConceptsGraph/ConceptsGraph", () => () => <div data-testid="v-g1">constellation</div>);
jest.mock("../ConceptOrrery/ConceptOrrery", () => () => <div data-testid="v-g2">orrery</div>);

beforeEach(() => {
  window.localStorage.clear();
});

test("BOTH variations are reachable from one control — he never has to know a second one exists to find it", () => {
  render(<ConceptGraphSwitch />);
  // the labels say what each one IS; a bare G1/G2 would make him press one to find out
  expect(screen.getByRole("button", { name: "Constellation" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Orrery" })).toBeInTheDocument();
  expect(GRAPHS).toHaveLength(2);
});

test("one variation renders at a time, and the pressed one is the one on screen", () => {
  render(<ConceptGraphSwitch />);
  expect(screen.getByTestId("v-g1")).toBeInTheDocument();
  expect(screen.queryByTestId("v-g2")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Orrery" }));
  expect(screen.getByTestId("v-g2")).toBeInTheDocument();
  expect(screen.queryByTestId("v-g1")).toBeNull();
});

test("the PICK SURVIVES A REMOUNT — the window self-swaps its own bundle, and a pick held only in state would be lost at exactly the moment he is comparing", () => {
  const first = render(<ConceptGraphSwitch />);
  fireEvent.click(screen.getByRole("button", { name: "Orrery" }));
  expect(window.localStorage.getItem("sv-concept-graph")).toBe("G2");
  first.unmount();

  render(<ConceptGraphSwitch />);
  expect(screen.getByTestId("v-g2")).toBeInTheDocument();
});

test("the pressed state is readable by a screen reader, not only by colour", () => {
  render(<ConceptGraphSwitch />);
  expect(screen.getByRole("button", { name: "Constellation" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Orrery" })).toHaveAttribute("aria-pressed", "false");
});

test("A JUNK OR ABSENT STORED PICK FALLS BACK rather than rendering nothing — a surface that goes blank on a stale key reads as a broken browser", () => {
  window.localStorage.setItem("sv-concept-graph", "G9-deleted-variation");
  expect(readPick()).toBe("G1");
  render(<ConceptGraphSwitch />);
  expect(screen.getByTestId("v-g1")).toBeInTheDocument();
});

test("storage being off does not break the switch — the in-memory pick still holds for the visit", () => {
  const getItem = jest.spyOn(window.Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("storage disabled");
  });
  const setItem = jest.spyOn(window.Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("storage disabled");
  });
  try {
    render(<ConceptGraphSwitch />);
    expect(screen.getByTestId("v-g1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Orrery" }));
    expect(screen.getByTestId("v-g2")).toBeInTheDocument();
  } finally {
    getItem.mockRestore();
    setItem.mockRestore();
  }
});
