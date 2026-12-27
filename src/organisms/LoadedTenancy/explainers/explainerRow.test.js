import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react";
import LoadedTenancy from "../LoadedTenancy";

// THE WIRING, NOT THE PROSE.
//
// §G of this same RFC shipped INERT and green: a container query scoped to a class nothing
// rendered, a passing suite, and a report saying it was built. So these assertions are about the
// SEAM — that a press exists on each named control, that pressing it opens a row carrying that
// control's own id, and that `records` still does the job its word promises. The POPULATION is
// printed, not just the finding: a test that asserts "the since press exists" passes identically
// on a rail where it is the only one.
//
// The row's SENTENCES are deliberately not pinned. They are what he is converging on by eye, and a
// test that freezes the wording makes the three variations expensive to compare, which is the one
// thing this slice must not do.

let mockAgent;
jest.mock("../../../utils/hub", () => ({ getAgent: () => mockAgent }));

const NOW = 1798147076635;
const MIN = 60000;

const hubWith = (loadedRows) => ({
  loadedRows,
  staleness: jest.fn().mockResolvedValue({ file: "/h/staleness.json", reachable: true, absent: true }),
  concepts: jest.fn(),
  documentsRegistry: jest.fn(),
  remember: jest.fn(),
  forget: jest.fn(),
  hold: jest.fn(),
  drop: jest.fn(),
});

const ANSWER = {
  agent: "systemview-test",
  since: null,
  now: NOW,
  held: [],
  touched: [
    {
      kind: "concept",
      id: "run",
      scope: "system",
      address: "concept:system:run",
      by: "systemview-test",
      how: ["traverse"],
      at: NOW - 26 * MIN,
      firstAt: NOW - 26 * MIN,
      dials: 1,
      ageMs: 26 * MIN,
      refreshed: false,
    },
  ],
  skills: [],
  // A CLIFF, because without one there is no window FRAME and `now @` is not on the rail at all —
  // the control would be absent for a reason that has nothing to do with the press.
  cliff: {
    at: NOW - 30 * MIN,
    session: "7225a2d7-6b0c-4a1e-9d2f-1c3b5a7e9f04",
    agent: "systemview-test",
    agoMs: 30 * MIN,
    count: 34,
    trackedSince: "2026-12-10",
    cost: null,
    costAbsent: "no token counts on this row",
  },
  counts: { held: 0, touched: 1, skills: 0, alsoHeld: 0, tornDialLines: 0, lost: 0 },
  sources: {
    holds: { file: "/home/x/.autobot/context/concept-holds.json", reachable: true, absent: true },
    dials: { file: "/home/x/.autobot/context/concept-usage.jsonl", reachable: true, absent: false, torn: 0 },
    runs: { dir: "/home/x/.autobot/worklists", reachable: true, absent: false },
    compactions: { dir: "/home/x/.autobot/logs", reachable: true, absent: false },
  },
  score: null,
};

const mount = async () => {
  mockAgent = hubWith(jest.fn().mockResolvedValue(ANSWER));
  const r = render(<LoadedTenancy agent="systemview-test" />);
  await waitFor(() => expect(r.container.querySelector(".lt-ruler")).toBeTruthy());
  return r;
};

const presses = (c) => [...c.querySelectorAll("[data-control]")].map((e) => e.getAttribute("data-control"));
const pressOf = (c, id) => c.querySelector(`[data-control="${id}"]`);
const drawTo = (c, mode) => {
  const b = [...c.querySelectorAll(".lt-draw .lt-win")].find((e) => e.textContent.trim() === mode);
  expect(b).toBeTruthy();
  fireEvent.click(b);
};

beforeEach(() => {
  try {
    window.localStorage.clear();
  } catch {
    /* jsdom always has it; the component tolerates absence either way */
  }
});

describe("a control on the rail explains itself", () => {
  it("every named control on the rail carries a press — and the POPULATION is these four in delta", async () => {
    const { container } = await mount();
    drawTo(container, "delta");
    // Four, not five: λ is only offered in curve, which the next case checks. Asserting the whole
    // set rather than four individual truthy lookups is what makes this fail if one goes missing.
    expect(presses(container).sort()).toEqual(["mdelta", "pnow", "records", "since"]);
  });

  it("λ's press appears in curve, where λ itself is", async () => {
    const { container } = await mount();
    drawTo(container, "curve");
    expect(presses(container).sort()).toEqual(["lambda", "pnow", "records", "since"]);
  });

  it("no row is open until something is pressed", async () => {
    const { container } = await mount();
    expect(container.querySelector("#lt-why")).toBeNull();
    expect(container.querySelector(".lt-band__path")).toBeNull();
  });

  it("pressing a control opens THAT control's row, under the head", async () => {
    const { container } = await mount();
    drawTo(container, "delta");
    fireEvent.click(pressOf(container, "mdelta"));
    const row = container.querySelector("#lt-why");
    expect(row).toBeTruthy();
    expect(row.getAttribute("data-why")).toBe("mdelta");
    // In the head, after the rail — the DOM order is what ties the row to its control for a reader
    // who never sees the caret.
    expect(container.querySelector(".lt-head").contains(row)).toBe(true);
    expect(pressOf(container, "mdelta").getAttribute("aria-expanded")).toBe("true");
  });

  it("the Δ row carries the fact the row exists for — one file, every shell", async () => {
    const { container } = await mount();
    drawTo(container, "delta");
    fireEvent.click(pressOf(container, "mdelta"));
    const row = container.querySelector("#lt-why");
    // Not the wording — the two facts. Reach, and the file it is reached through.
    expect(row.getAttribute("data-reach")).toBe("system");
    expect(row.textContent).toMatch(/staleness\.json/);
  });

  it("RECORDS KEEPS ITS JOB — the one press both opens the row and reveals the files", async () => {
    const { container } = await mount();
    expect(container.querySelector(".lt-band__path")).toBeNull();
    fireEvent.click(pressOf(container, "records"));
    expect(container.querySelector("#lt-why").getAttribute("data-why")).toBe("records");
    // THE SET, not the first one. `querySelector` hands back whichever path happens to be first in
    // the document, which is a different band's — a reading that passes while pointing at the wrong
    // thing. Four records, four paths, and the one this band was drawn from must be among them.
    const paths = [...container.querySelectorAll(".lt-band__path")].map((e) => e.textContent);
    expect(paths.length).toBeGreaterThanOrEqual(3);
    expect(paths.join(" ")).toContain("concept-usage.jsonl");
  });

  it("a second press on the same name closes it, and takes the paths with it", async () => {
    const { container } = await mount();
    fireEvent.click(pressOf(container, "records"));
    fireEvent.click(pressOf(container, "records"));
    expect(container.querySelector("#lt-why")).toBeNull();
    expect(container.querySelector(".lt-band__path")).toBeNull();
  });

  it("one row at a time — a second control replaces the first rather than stacking", async () => {
    const { container } = await mount();
    drawTo(container, "delta");
    fireEvent.click(pressOf(container, "records"));
    fireEvent.click(pressOf(container, "since"));
    expect(container.querySelectorAll("#lt-why").length).toBe(1);
    expect(container.querySelector("#lt-why").getAttribute("data-why")).toBe("since");
    // records' other half goes with it — the paths were records' answer, not the rail's state.
    expect(container.querySelector(".lt-band__path")).toBeNull();
  });

  it("asking a control calls no door and moves no value", async () => {
    const { container } = await mount();
    drawTo(container, "delta");
    const before = container.querySelector("#lt-mdelta-dial").value;
    mockAgent.loadedRows.mockClear();
    mockAgent.staleness.mockClear();
    presses(container).forEach((id) => fireEvent.click(pressOf(container, id)));
    expect(mockAgent.loadedRows).not.toHaveBeenCalled();
    expect(mockAgent.staleness).not.toHaveBeenCalled();
    expect(container.querySelector("#lt-mdelta-dial").value).toBe(before);
  });

  it("with one variation registered there is no switch — a toggle with one position teaches nothing", async () => {
    const { container } = await mount();
    expect(container.querySelector(".lt-variants")).toBeNull();
  });
});
