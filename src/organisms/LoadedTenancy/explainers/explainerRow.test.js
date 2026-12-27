import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react";
import LoadedTenancy from "../LoadedTenancy";
import { EXPLAINERS } from "./index";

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

describe("a control whose reach can surprise says so on its own face", () => {
  it("THE POPULATION IS THE DIALS THAT WRITE THE ONE FILE — Δ in delta, λ in curve, and nothing else", async () => {
    const { container } = await mount();
    drawTo(container, "delta");
    // His correction, 2026-12-27: a row on `since` and a row on `records` do the same thing, and
    // neither was the ask. What is left is the two controls that write
    // ~/.autobot/context/staleness.json — the only reach on this rail that can surprise anybody.
    expect(presses(container).sort()).toEqual(["mdelta"]);
    drawTo(container, "curve");
    expect(presses(container).sort()).toEqual(["lambda"]);
  });

  it("`records` IS THE PATHS TOGGLE AND OPENS NO ROW", async () => {
    const { container } = await mount();
    const btn = [...container.querySelectorAll(".lt-win--wide")].find((b) => b.textContent.trim() === "records");
    expect(btn).toBeTruthy();
    expect(btn.getAttribute("data-control")).toBeNull();
    expect(container.querySelectorAll(".lt-band__path").length).toBe(0);
    fireEvent.click(btn);
    expect(container.querySelectorAll(".lt-band__path").length).toBeGreaterThanOrEqual(3);
    // The row stays shut — that is the whole of the correction, asserted rather than described.
    expect(container.querySelector(".lt-why-slot").firstElementChild).toBeNull();
    fireEvent.click(btn);
    expect(container.querySelectorAll(".lt-band__path").length).toBe(0);
  });

  it("`since` is a label again, not a button", async () => {
    const { container } = await mount();
    const word = container.querySelector(".lt-windows__word");
    expect(word).toBeTruthy();
    expect(word.tagName).toBe("SPAN");
  });

  it("no row is open until a dial is pressed", async () => {
    const { container } = await mount();
    expect(container.querySelector(".lt-why-slot").firstElementChild).toBeNull();
  });

  it("pressing Δ opens ITS row, in the slot under the head", async () => {
    const { container } = await mount();
    drawTo(container, "delta");
    fireEvent.click(pressOf(container, "mdelta"));
    const slot = container.querySelector(".lt-why-slot");
    const row = slot.firstElementChild;
    expect(row).toBeTruthy();
    expect(row.getAttribute("data-why")).toBe("mdelta");
    expect(container.querySelector(".lt-head").contains(row)).toBe(true);
    expect(pressOf(container, "mdelta").getAttribute("aria-expanded")).toBe("true");
  });

  it("the Δ row carries the fact the row exists for — one file, every shell", async () => {
    const { container } = await mount();
    drawTo(container, "delta");
    fireEvent.click(pressOf(container, "mdelta"));
    const row = container.querySelector(".lt-why-slot").firstElementChild;
    expect(row.getAttribute("data-reach")).toBe("system");
    expect(row.textContent).toMatch(/staleness\.json/);
  });

  it("a second press closes it", async () => {
    const { container } = await mount();
    drawTo(container, "delta");
    fireEvent.click(pressOf(container, "mdelta"));
    fireEvent.click(pressOf(container, "mdelta"));
    expect(container.querySelector(".lt-why-slot").firstElementChild).toBeNull();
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

  it("the switch carries one position per REGISTERED variation, read off the registry", async () => {
    const { container } = await mount();
    const sw = container.querySelector(".lt-variants");
    expect(sw).toBeTruthy();
    expect([...sw.querySelectorAll("button")].map((b) => b.textContent.trim())).toEqual(Object.keys(EXPLAINERS));
  });

  // EVERY VARIATION RUNS BEFORE HE LOOKS AT ANY OF THEM.
  describe("each registered variation opens and closes a row on the dial it is pressed on", () => {
    Object.keys(EXPLAINERS).forEach((key) => {
      it(`${key} — Δ in delta, λ in curve`, async () => {
        const { container } = await mount();
        fireEvent.click([...container.querySelectorAll(".lt-variants button")].find((b) => b.textContent.trim() === key));
        const slot = container.querySelector(".lt-why-slot");
        expect(slot).toBeTruthy();
        [["delta", "mdelta"], ["curve", "lambda"]].forEach(([mode, id]) => {
          drawTo(container, mode);
          fireEvent.click(pressOf(container, id));
          const row = slot.firstElementChild;
          expect(row).toBeTruthy();
          const said = row.getAttribute("data-why") || row.getAttribute("data-ctl") || row.getAttribute("data-control");
          expect(said).toBe(id);
          fireEvent.click(pressOf(container, id));
          expect(slot.firstElementChild).toBeNull();
        });
      });
    });
  });
});
