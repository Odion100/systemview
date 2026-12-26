import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react";
import LoadedContextRail from "./LoadedContextRail";

// THE RAIL IS A STANDING SWITCHER, NOT A CONVERGENCE — no option ever asks to be settled, the
// pick persists, and the default is the page he already liked. These tests pin the switching
// contract; each presentation's own suite pins its content.

let mockAgent;
jest.mock("../../utils/hub", () => ({ getAgent: () => mockAgent }));

const EMPTY = {
  agent: "a",
  since: null,
  now: 1798147076635,
  held: [],
  touched: [],
  skills: [],
  counts: { held: 0, touched: 0, skills: 0, alsoHeld: 0, tornDialLines: 0, lost: 0 },
  sources: {
    holds: { file: "/h", reachable: true, absent: true },
    dials: { file: "/d", reachable: true, absent: false, torn: 0 },
    runs: { dir: "/r", reachable: true, absent: false },
    compactions: { dir: "/l", reachable: true, absent: false },
  },
  score: null,
};

const mount = async () => {
  mockAgent = { loadedRows: jest.fn().mockResolvedValue(EMPTY) };
  const r = render(<LoadedContextRail agent="a" />);
  await waitFor(() => expect(r.container.querySelector(".lcr__rail")).toBeTruthy());
  return r;
};

afterEach(() => window.localStorage.clear());

it("offers the three presentations and defaults to the ledger — the page he already liked", async () => {
  const { container } = await mount();
  const tabs = [...container.querySelectorAll(".lcr__tab")].map((t) => t.textContent);
  expect(tabs).toEqual(["ledger", "rows", "clocks"]);
  expect(container.querySelector(".lcr__tab--on").textContent).toBe("ledger");
  expect(container.querySelector(".lt")).toBeTruthy(); // the tenancy ledger mounted
});

it("flipping persists, and a fresh mount comes back on the same pick", async () => {
  const first = await mount();
  fireEvent.click([...first.container.querySelectorAll(".lcr__tab")].find((t) => t.textContent === "clocks"));
  await waitFor(() => expect(first.container.querySelector(".lc-registers, .lc")).toBeTruthy());
  first.unmount();
  const second = await mount();
  expect(second.container.querySelector(".lcr__tab--on").textContent).toBe("clocks");
});

it("a torn stored value lands on the default rather than a blank page", async () => {
  window.localStorage.setItem("sv-loaded-context-view", "{not json");
  const { container } = await mount();
  expect(container.querySelector(".lcr__tab--on").textContent).toBe("ledger");
});
