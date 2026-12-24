import React from "react";
import { render, fireEvent, waitFor, act } from "@testing-library/react";
import LoadedLifelines from "./LoadedLifelines";

// WHAT THIS SURFACE OWES HIM, and only what is true of THIS surface — the door's own suite at
// `api/loadedRows.test.js` already pins one-group-per-concept, the refresh, the torn count and the
// three independent reachabilities, so none of that is re-asserted here.
//
// What is checked here: both bands render together under the one surface word; a skill row stands
// in the touched band beside the concepts; the raw facts are on screen as numbers and not only as
// lengths; the three unhappy answers the door can give are three DIFFERENT renderings; nothing on
// screen ever judges a row; and the surface makes exactly one kind of call, to one door.

let mockAgent;
jest.mock("../../utils/hub", () => ({ getAgent: () => mockAgent }));

const MIN = 60000;
const DAY = 24 * 60 * MIN;
const NOW = 1798150000000;

const SOURCES = {
  holds: { file: "/home/.autobot/context/concept-holds.json", reachable: true, absent: false },
  dials: { file: "/home/.autobot/context/concept-usage.jsonl", reachable: true, absent: false, torn: 0 },
  runs: { dir: "/home/.autobot/worklists", reachable: true, absent: false },
};

const PAYLOAD = {
  agent: "systemview-test",
  since: null,
  now: NOW,
  held: [
    {
      kind: "concept",
      id: "claim",
      scope: "system",
      address: "concept:claim",
      run: "rmy20ix5h00",
      by: "systemview-test",
      heldAt: NOW - 30 * MIN,
      heldForMs: 30 * MIN,
    },
  ],
  touched: [
    {
      kind: "concept",
      id: "peer-session",
      scope: "agent:systemview-test",
      address: "concept:agent:systemview-test:peer-session",
      by: "systemview-test",
      how: ["traverse", "lookup"],
      at: NOW - MIN,
      firstAt: NOW - 5 * MIN,
      dials: 2,
      ageMs: MIN,
      refreshed: true,
    },
  ],
  skills: [
    {
      kind: "skill",
      name: "rfc-execution",
      source: "skill:rfc-execution",
      run: "rmy20ix5h00",
      by: "systemview-test",
      session: "session:systemview-test:abc",
      openedAt: NOW - 51 * MIN,
      updatedAt: NOW - 4 * MIN,
      ageMs: 51 * MIN,
      done: 3,
      total: 7,
      open: true,
    },
    {
      kind: "skill",
      name: "arc-planning",
      source: "skill:arc-planning",
      run: "rmx9eoigq02",
      by: "systemview-test",
      session: "session:systemview-test:abc",
      openedAt: NOW - 20 * DAY,
      updatedAt: NOW - 20 * DAY + 7 * MIN,
      ageMs: 20 * DAY,
      done: 3,
      total: 5,
      open: false,
    },
  ],
  counts: { held: 1, touched: 1, skills: 2, alsoHeld: 1, tornDialLines: 0 },
  sources: SOURCES,
  score: null,
};

const mount = async (payload = PAYLOAD, agent = "systemview-test") => {
  mockAgent = { loadedRows: jest.fn().mockResolvedValue(payload) };
  const r = render(<LoadedLifelines agent={agent} />);
  await waitFor(() => expect(r.container.querySelector(".ll-strip, .ll--msg")).toBeTruthy());
  return r;
};

const row = (container, name) =>
  [...container.querySelectorAll(".ll-row")].find((el) => el.querySelector(".ll-row__name").textContent === name);
const band = (container, id) => container.querySelector(`.ll-band--${id}`);

describe("the loaded lifelines", () => {
  it("shows HELD BESIDE TOUCHED under the one surface word, each band saying its own nature in words", async () => {
    const { container, getByText } = await mount();
    expect(getByText("loaded")).toBeTruthy();
    const held = band(container, "held");
    const touched = band(container, "touched");
    expect(held.textContent).toContain("standing");
    expect(touched.textContent).toContain("mortal");
    // the opposite failure modes, stated rather than left to a colour
    expect(held.textContent).toContain("survives a compaction");
    expect(touched.textContent).toContain("deleted when that conversation compacts");
  });

  it("rows a SKILL IN THE TOUCHED BAND beside the concepts, with the same raw-fact age — claim 3", async () => {
    const { container } = await mount();
    const touched = band(container, "touched");
    expect(touched.querySelector('.ll-row--concept .ll-row__name').textContent).toBe("peer-session");
    const names = [...touched.querySelectorAll(".ll-row__name")].map((n) => n.textContent);
    expect(names).toContain("rfc-execution");
    expect(names).toContain("peer-session");
    // and the skill's age is in the same column, in the same units, as the concept's
    expect(row(container, "rfc-execution").querySelector(".ll-row__age b").textContent).toBe("51m");
    expect(row(container, "peer-session").querySelector(".ll-row__age b").textContent).toBe("1m");
    // the held band is NOT where a skill went
    expect(band(container, "held").querySelector(".ll-row--skill")).toBeNull();
  });

  it("puts the raw facts on screen as NUMBERS, not only as a length — the length locates a row, the text is the fact", async () => {
    const { container } = await mount();
    const held = row(container, "claim");
    expect(held.textContent).toContain("30m");
    expect(held.textContent).toContain("rmy20ix5h00");
    const t = row(container, "peer-session");
    expect(t.textContent).toContain("2 dials");
    expect(t.textContent).toContain("refreshed");
    expect(t.textContent).toContain("traverse");
    expect(t.textContent).toContain("lookup");
    const s = row(container, "rfc-execution");
    expect(s.textContent).toContain("3/7");
    expect(s.textContent).toContain("run open");
    expect(row(container, "arc-planning").textContent).toContain("run closed");
  });

  it("draws every row as a span on ONE shared ruler, with the ruler's ticks labelled in durations", async () => {
    const { container } = await mount();
    const ticks = [...container.querySelectorAll(".ll-axis__tick")].map((t) => t.textContent);
    expect(ticks.length).toBeGreaterThan(2);
    expect(ticks).toContain("1m");
    expect(container.querySelector(".ll-axis__now").textContent).toBe("now");
    // a twenty-day run and a one-minute dial are both placed, and the older one starts further left
    const spanOf = (name) => parseFloat(row(container, name).querySelector(".ll-lane__span").style.left);
    expect(spanOf("arc-planning")).toBeLessThan(spanOf("peer-session"));
    expect(spanOf("arc-planning")).toBeGreaterThanOrEqual(0);
  });

  it("names its scale and can be checked against a linear one — a shape nobody can verify is a shape nobody should trust", async () => {
    const { container, getByText } = await mount();
    expect(getByText("logarithmic axis")).toBeTruthy();
    const before = parseFloat(row(container, "peer-session").querySelector(".ll-lane__span").style.left);
    fireEvent.click(getByText("logarithmic axis"));
    expect(getByText("linear axis")).toBeTruthy();
    const after = parseFloat(row(container, "peer-session").querySelector(".ll-lane__span").style.left);
    // on a linear axis a one-minute row against a twenty-day span is pinned at the right edge
    expect(after).toBeGreaterThan(before);
    expect(after).toBeGreaterThan(99);
  });

  it("marks the REFRESH as a joint inside the span and leaves an unrefreshed row without one", async () => {
    const { container } = await mount();
    expect(row(container, "peer-session").querySelector(".ll-lane__mark")).toBeTruthy();
    expect(row(container, "claim").querySelector(".ll-lane__mark")).toBeNull();
  });

  it("runs an open lifeline to the edge and stops a closed one short, because `open` is a field and reach is how it reads", async () => {
    const { container } = await mount();
    expect(row(container, "rfc-execution").querySelector(".ll-lane__span--open")).toBeTruthy();
    expect(row(container, "arc-planning").querySelector(".ll-lane__span--open")).toBeNull();
    expect(row(container, "claim").querySelector(".ll-lane__span--open")).toBeTruthy();
  });

  it("opens a row to every field the door shipped for it, printing '—' where a field exists and is empty", async () => {
    const { container } = await mount();
    fireEvent.click(row(container, "claim").querySelector(".ll-row__head"));
    const detail = row(container, "claim").querySelector(".ll-row__detail");
    const keys = [...detail.querySelectorAll(".ll-raw__pair dt")].map((d) => d.textContent);
    expect(keys).toEqual(expect.arrayContaining(["id", "scope", "address", "run", "by", "heldAt", "heldForMs"]));
    expect(detail.textContent).toContain("rmy20ix5h00");
  });

  it("reports the counts the door shipped, including what the held set ABSORBED — a concept sits in one group, never both", async () => {
    const { container } = await mount();
    const strip = container.querySelector(".ll-strip").textContent;
    expect(strip).toContain("absorbed by the held set");
    expect(strip).toContain("systemview-test");
  });

  it("counts TORN DIAL LINES on the strip rather than hiding them — a log that omits is a log that lies", async () => {
    const { container } = await mount({
      ...PAYLOAD,
      counts: { ...PAYLOAD.counts, tornDialLines: 3 },
      sources: { ...SOURCES, dials: { ...SOURCES.dials, torn: 3 } },
    });
    expect(container.querySelector(".ll-strip__torn").textContent).toContain("3");
    expect(container.querySelector(".ll-lamp__torn").textContent).toContain("3 torn");
  });
});

// ── THE UNHAPPY ANSWERS, WHICH MUST BE THREE DIFFERENT THINGS ──────────────────────────────────
describe("the three ways there is nothing to show", () => {
  it("NO DOOR ON THIS HUB — named, and nothing invented in its place", () => {
    mockAgent = null;
    const { container } = render(<LoadedLifelines agent="systemview-test" />);
    expect(container.querySelector(".ll--nodoor")).toBeTruthy();
    expect(container.textContent).toContain("Agent.loadedRows");
    expect(container.querySelector(".ll-strip")).toBeNull();
  });

  it("A RECORD UNREADABLE — the band that depends on it says nothing has been counted, and the other bands still render", async () => {
    const { container } = await mount({
      ...PAYLOAD,
      touched: [],
      skills: [],
      counts: { ...PAYLOAD.counts, touched: 0, skills: 0 },
      sources: { ...SOURCES, dials: { file: SOURCES.dials.file, reachable: false, absent: false, torn: 0 } },
    });
    const touched = band(container, "touched");
    expect(touched.querySelector(".ll-band__unreadable")).toBeTruthy();
    expect(touched.textContent).toContain("could not be read");
    expect(touched.textContent).toContain("not the same fact as an empty band");
    expect(touched.textContent).toContain("concept-usage.jsonl");
    expect(touched.querySelector(".ll-band__empty")).toBeNull();
    // THE OTHER TWO RECORDS ARE UNTOUCHED BY IT — three files fail independently
    expect(band(container, "held").querySelector(".ll-row")).toBeTruthy();
    expect(container.querySelector(".ll-lamp--unreadable").textContent).toContain("dials");
    expect(container.querySelectorAll(".ll-lamp--unreadable").length).toBe(1);
  });

  it("A RECORD READABLE AND EMPTY — the common case for the holds file, and it reads as a reading rather than a gap", async () => {
    const { container } = await mount({
      ...PAYLOAD,
      held: [],
      counts: { ...PAYLOAD.counts, held: 0, alsoHeld: 0 },
      sources: { ...SOURCES, holds: { file: SOURCES.holds.file, reachable: true, absent: true } },
    });
    const held = band(container, "held");
    expect(held.querySelector(".ll-band__empty")).toBeTruthy();
    expect(held.querySelector(".ll-band__unreadable")).toBeNull();
    expect(held.textContent).toContain("Readable, and empty");
    expect(held.textContent).toContain("A hold rides a worklist");
    expect(held.textContent).not.toContain("could not be read");
    expect(container.querySelector(".ll-lamp--empty").textContent).toContain("holds");
    // and the ruler and the populated band are undisturbed by the empty one
    expect(container.querySelectorAll(".ll-axis__tick").length).toBeGreaterThan(0);
    expect(band(container, "touched").querySelectorAll(".ll-row").length).toBe(3);
  });

  it("and the CALL ITSELF failing is a fourth thing again, not any of those three", async () => {
    mockAgent = { loadedRows: jest.fn().mockRejectedValue(new Error("hub is gone")) };
    const { container } = render(<LoadedLifelines agent="systemview-test" />);
    await waitFor(() => expect(container.querySelector(".ll--failed")).toBeTruthy());
    expect(container.textContent).toContain("hub is gone");
    expect(container.textContent).toContain("different fact from any one record being unreadable");
    expect(container.querySelector(".ll-band")).toBeNull();
  });

  it("and NO AGENT SELECTED says so instead of rendering an empty surface that looks broken", () => {
    mockAgent = { loadedRows: jest.fn() };
    const { container } = render(<LoadedLifelines agent={null} />);
    expect(container.querySelector(".ll--noagent")).toBeTruthy();
    expect(container.textContent).toContain("per-agent");
    expect(mockAgent.loadedRows).not.toHaveBeenCalled();
  });
});

// ── THE BOUNDS ─────────────────────────────────────────────────────────────────────────────────
describe("the bounds this surface is held to", () => {
  it("NEVER SHOWS A DERIVED STALENESS SCORE — no judgment word reaches any row, in any band, opened or closed", async () => {
    const { container } = await mount();
    fireEvent.click(row(container, "peer-session").querySelector(".ll-row__head"));
    fireEvent.click(row(container, "arc-planning").querySelector(".ll-row__head"));
    // The BANDS are where a row would be judged. (The footer is checked separately below, because
    // it states the position in so many words and the word is in the statement.)
    const rows = container.querySelector(".ll-bands").textContent;
    // Word boundaries on purpose: `refreshed` is a FIELD THE DOOR SHIPS and has to print, while
    // `fresh` as a verdict must never appear. The two are one letter apart and only one is banned.
    expect(rows).not.toMatch(/\b(stale|staleness|fresh|expired|healthy|score|overdue|aging|old)\b/i);
    // (the rendered text has no spaces between cells, so this is a substring check)
    expect(rows).toContain("refreshed");

    // NOR IS ONE SMUGGLED IN AS A COLOUR. Every inline style this surface writes is a POSITION —
    // `left` and `width`, which are the duration — and a colour ramp standing in for a score would
    // have to arrive as an inline colour, because the stylesheet has no hex in it at all.
    for (const el of container.querySelectorAll(".ll-bands [style]")) {
      const style = el.getAttribute("style");
      expect(style).not.toMatch(/color|background|opacity|filter/i);
      expect(style).toMatch(/^(left|width):/);
    }
    // and the absence is a STATED POSITION rather than an oversight
    expect(container.querySelector(".ll-foot").textContent).toContain("no staleness score");
  });

  it("IS READ-ONLY — one door, called with nothing but the agent, and no control that could write", async () => {
    const { container } = await mount();
    expect(mockAgent.loadedRows).toHaveBeenCalledWith({ agent: "systemview-test" });
    const labels = [...container.querySelectorAll("button")].map((b) => b.textContent.toLowerCase());
    expect(labels.length).toBeGreaterThan(0);
    for (const l of labels) expect(l).not.toMatch(/hold |drop|save|delete|remove|write|edit/);
    expect(container.textContent).toContain("read-only");
  });

  it("and the folder itself reaches no second path — the source carries one hub call and it is the door", () => {
    // A source read, for the reason themeTokens.test.js gives about silent failures: a second data
    // path added later would pass every behavioural test above while breaking the bound outright.
    const fs = require("fs");
    const path = require("path");
    const files = fs.readdirSync(__dirname).filter((f) => f.endsWith(".js") && !f.endsWith(".test.js"));
    const src = files.map((f) => fs.readFileSync(path.join(__dirname, f), "utf8")).join("\n");
    const code = src
      .split("\n")
      .filter((l) => !l.trim().startsWith("//"))
      .join("\n");
    expect([...code.matchAll(/hub\.([a-zA-Z]+)\(/g)].map((m) => m[1])).toEqual(["loadedRows"]);
    expect(code).not.toMatch(/\bfetch\(|axios|XMLHttpRequest|getHub\b/);
  });

  it("RE-READS the door, so a hold that is dropped leaves the band with no other write — claim 2", async () => {
    const timers = [];
    const spy = jest.spyOn(global, "setInterval").mockImplementation((fn, ms) => {
      timers.push({ fn, ms });
      return timers.length;
    });
    try {
      const dropped = { ...PAYLOAD, held: [], counts: { ...PAYLOAD.counts, held: 0 } };
      mockAgent = { loadedRows: jest.fn().mockResolvedValueOnce(PAYLOAD).mockResolvedValue(dropped) };
      const { container } = render(<LoadedLifelines agent="systemview-test" />);
      await waitFor(() => expect(band(container, "held").querySelectorAll(".ll-row").length).toBe(1));

      const reread = timers.find((t) => t.ms > 1000);
      expect(reread).toBeTruthy();
      await act(async () => {
        reread.fn();
      });

      expect(mockAgent.loadedRows.mock.calls.length).toBe(2);
      // THE ROW LEAVES THE BAND AND NOTHING ELSE MOVES — the mortal band is untouched by it
      expect(band(container, "held").querySelectorAll(".ll-row").length).toBe(0);
      expect(band(container, "touched").querySelectorAll(".ll-row").length).toBe(3);
    } finally {
      spy.mockRestore();
    }
  });

  it("DOES NOT BUILD THE COMPACTION CLIFF — nothing here greys a row or mentions one", async () => {
    const { container } = await mount();
    expect(container.querySelector("[class*='cliff'], [class*='greyed'], [class*='grayed']")).toBeNull();
    expect(container.innerHTML).not.toMatch(/cliff/i);
  });

  it("re-asks the door when the selected agent changes, instead of re-labelling the rows it already had", async () => {
    const { rerender } = await mount();
    expect(mockAgent.loadedRows).toHaveBeenCalledWith({ agent: "systemview-test" });
    rerender(<LoadedLifelines agent="systemlynx" />);
    await waitFor(() => expect(mockAgent.loadedRows).toHaveBeenCalledWith({ agent: "systemlynx" }));
  });
});
