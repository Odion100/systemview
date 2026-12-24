import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import LoadedSwitch, { readPick, VARIANTS } from "./LoadedSwitch";

// INTEGRATION FACTS ONLY — each variation proves itself in its own suite (121 assertions across the
// three). What is true only HERE: all three are reachable from one control, they all receive the
// SAME agent so the comparison is about the surface rather than about the data, the pick survives
// the window's bundle swap, and a stale key falls back instead of blanking the section.
jest.mock("../LoadedLedger/LoadedLedger", () => ({ agent }) => <div data-testid="v-ledger">{String(agent)}</div>);
jest.mock("../LoadedLifelines/LoadedLifelines", () => ({ agent }) => <div data-testid="v-lifelines">{String(agent)}</div>);
jest.mock("../LoadedTenancy/LoadedTenancy", () => ({ agent }) => <div data-testid="v-tenancy">{String(agent)}</div>);

beforeEach(() => window.localStorage.clear());

test("all THREE variations are reachable from one control, labelled by what they do rather than by an ordinal", () => {
  render(<LoadedSwitch agent="systemview-test" />);
  for (const name of ["Ledger", "Lifelines", "Tenancy"]) {
    expect(screen.getByRole("button", { name })).toBeInTheDocument();
  }
  expect(VARIANTS).toHaveLength(3);
});

test("EVERY VARIATION GETS THE SAME AGENT — if one looks better because it had better data, the convergence is measuring the wrong thing", () => {
  render(<LoadedSwitch agent="systemview-test" />);
  expect(screen.getByTestId("v-ledger").textContent).toBe("systemview-test");
  fireEvent.click(screen.getByRole("button", { name: "Lifelines" }));
  expect(screen.getByTestId("v-lifelines").textContent).toBe("systemview-test");
  fireEvent.click(screen.getByRole("button", { name: "Tenancy" }));
  expect(screen.getByTestId("v-tenancy").textContent).toBe("systemview-test");
});

test("one at a time, and the pressed one is the one on screen", () => {
  render(<LoadedSwitch agent="a" />);
  expect(screen.queryByTestId("v-lifelines")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Lifelines" }));
  expect(screen.queryByTestId("v-ledger")).toBeNull();
  expect(screen.getByRole("button", { name: "Lifelines" })).toHaveAttribute("aria-pressed", "true");
});

test("the pick survives a remount — the window self-swaps its bundle, and a pick held only in state would be lost mid-comparison", () => {
  const first = render(<LoadedSwitch agent="a" />);
  fireEvent.click(screen.getByRole("button", { name: "Tenancy" }));
  expect(window.localStorage.getItem("sv-loaded-variant")).toBe("tenancy");
  first.unmount();
  render(<LoadedSwitch agent="a" />);
  expect(screen.getByTestId("v-tenancy")).toBeInTheDocument();
});

test("a stale or junk stored pick FALLS BACK rather than blanking the section — a deleted variation's name must not take the whole thing down", () => {
  window.localStorage.setItem("sv-loaded-variant", "a-variation-that-lost");
  expect(readPick()).toBe("ledger");
  render(<LoadedSwitch agent="a" />);
  expect(screen.getByTestId("v-ledger")).toBeInTheDocument();
});

test("a null agent still renders — the profile mounts this before a selection exists, and each variation owns its own empty state", () => {
  render(<LoadedSwitch />);
  expect(screen.getByTestId("v-ledger").textContent).toBe("null");
});
