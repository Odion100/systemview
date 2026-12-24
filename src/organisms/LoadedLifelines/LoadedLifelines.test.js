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
//
// AND THE CUT, which is this variation's cliff: one vertical line placed by the same `pos` that
// places the bars, carried down through every dated lane, with the rows behind it greyed. What is
// checked for it is the PICTURE (the line exists, it is positioned, the grey rows are behind it, a
// held span runs through it) and the three facts the door refuses to flatten (no-cut-in-window is
// not never-compacted; the token cost is three numbers and a trigger when the row has them and an
// absence WITH the door's own reason when it does not; an unreadable ledger is a fourth thing
// again).

let mockAgent;
jest.mock("../../utils/hub", () => ({ getAgent: () => mockAgent }));

const MIN = 60000;
const DAY = 24 * 60 * MIN;
const NOW = 1798150000000;

const SOURCES = {
  holds: { file: "/home/.autobot/context/concept-holds.json", reachable: true, absent: false },
  dials: { file: "/home/.autobot/context/concept-usage.jsonl", reachable: true, absent: false, torn: 0 },
  runs: { dir: "/home/.autobot/worklists", reachable: true, absent: false },
  compactions: { dir: "/home/.autobot/logs", reachable: true, absent: false },
};

// The cliff as the door ships it. `trackedSince` is always there so "no cut" can be read as "none
// since" rather than "never". THE COST IS NOW EITHER-OR: since autobot G-119 the durable compaction
// row keeps the event's token positions, so `cost` is an object when this row has them and null
// with `costAbsent` carrying the reason when it does not. The baseline here is the absent row —
// `COST` below is the other half, and the fixture that was missing while the surface asserted,
// unconditionally and falsely, that no row could have one.
const COST = { preTokens: 164231, postTokens: 18044, freed: 146187, trigger: "manual" };
const costly = (cost = COST) => ({ ...PAYLOAD, cliff: { ...CLIFF, cost, costAbsent: null } });

const CLIFF = {
  at: NOW - 14 * MIN,
  session: "7225a2d7-91b4-4f7e-9f02-aa1d55c0d311",
  agent: "systemview-test",
  agoMs: 14 * MIN,
  count: 34,
  trackedSince: "2026-12-10",
  cost: null,
  costAbsent: "this compaction row carries no token counts — it predates autobot G-119's fix, or its event arrived without them",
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
    // RE-DIALED SINCE THE COMPACTION, so its first touch is behind the cut and its latest write is
    // in front of it — and the door marks it NOT lost. The row that proves the mark is read off the
    // latest moment and not off the span.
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
      lost: false,
    },
    // dialed once, before the cut, never again — the row the compaction actually cost
    {
      kind: "concept",
      id: "worklist",
      scope: "system",
      address: "concept:worklist",
      by: "systemview-test",
      how: ["lookup"],
      at: NOW - 26 * MIN,
      firstAt: NOW - 26 * MIN,
      dials: 1,
      ageMs: 26 * MIN,
      refreshed: false,
      lost: true,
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
      // OPENED BEFORE THE CUT AND STILL OPEN. The run record resumes — `3/7` and `run open` are
      // still true — while the skill's prose was in the conversation the summary replaced.
      lost: true,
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
      lost: true,
    },
  ],
  cliff: CLIFF,
  counts: { held: 1, touched: 2, skills: 2, alsoHeld: 1, tornDialLines: 0, lost: 3 },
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

// ── THE CUT — `c-the-cliff-greys-the-cost` IN THIS VARIATION'S OWN IDIOM ───────────────────────
describe("the cut", () => {
  const cutLeft = (container) => parseFloat(container.querySelector(".ll-axis__cut").style.left);
  const spanLeft = (container, name) => parseFloat(row(container, name).querySelector(".ll-lane__span").style.left);
  const spanWidth = (container, name) => parseFloat(row(container, name).querySelector(".ll-lane__span").style.width);

  it("DRAWS THE COMPACTION AS ONE LINE ON THE SHARED RULER, carried down through every dated lane", async () => {
    const { container } = await mount();
    // labelled once, on the ruler, because it is one moment shared by every lane
    expect(container.querySelector(".ll-axis__cut").textContent).toContain("the cut");
    // and drawn in every lane, so "this row is behind it" is a position and not a legend
    const lanes = container.querySelectorAll(".ll-lane__cut");
    expect(lanes.length).toBe(container.querySelectorAll(".ll-row").length);
    for (const l of lanes) expect(parseFloat(l.style.left)).toBeCloseTo(cutLeft(container), 6);
  });

  it("places the cut BETWEEN the rows it separates — the grey ones start left of it, the lit ones land right", async () => {
    const { container } = await mount();
    const at = cutLeft(container);
    // 26m and 51m and 20d ago, all behind a 14m cut
    expect(spanLeft(container, "worklist")).toBeLessThan(at);
    expect(spanLeft(container, "rfc-execution")).toBeLessThan(at);
    expect(spanLeft(container, "arc-planning")).toBeLessThan(at);
    // dialed a minute ago, in front of it
    expect(spanLeft(container, "peer-session")).toBeGreaterThan(at);
  });

  it("GREYS THE TOUCHED-NOT-HELD ROWS BEHIND IT and leaves a re-dialed row lit", async () => {
    const { container } = await mount();
    expect(row(container, "worklist").className).toContain("ll-row--lost");
    expect(row(container, "rfc-execution").className).toContain("ll-row--lost");
    expect(row(container, "arc-planning").className).toContain("ll-row--lost");
    // re-dialed SINCE the compaction: its first touch is behind the cut and it is not lost, because
    // the door marks the row off its latest moment and not off its span
    expect(row(container, "peer-session").className).not.toContain("ll-row--lost");
    expect(row(container, "peer-session").getAttribute("data-lost")).toBe("false");
    // and the grey says it in words as well, for a reader who arrives at one row
    expect(row(container, "worklist").textContent).toContain("before the cut");
    expect(row(container, "peer-session").textContent).not.toContain("before the cut");
  });

  it("A HELD ROW CROSSES THE CUT AND STAYS LIT — the asymmetry is the feature, not a missing case", async () => {
    const { container } = await mount();
    const claim = row(container, "claim");
    // the hold entered 30m ago, well behind a 14m cut, and its span still runs to the frame's edge
    expect(claim.className).not.toContain("ll-row--lost");
    expect(claim.hasAttribute("data-lost")).toBe(false);
    expect(claim.textContent).not.toContain("before the cut");
    expect(claim.querySelector(".ll-lane__span--open")).toBeTruthy();
    expect(spanLeft(container, "claim")).toBeLessThan(cutLeft(container));
    expect(spanLeft(container, "claim") + spanWidth(container, "claim")).toBeGreaterThan(cutLeft(container));
    // the line IS drawn across it, which is the only way a reader can see it crossed
    expect(claim.querySelector(".ll-lane__cut")).toBeTruthy();
    // and the band already says why in words
    expect(band(container, "held").textContent).toContain("survives a compaction");
  });

  it("SHEARS A GREY ROW'S SPAN AT THE CUT rather than drawing it as still live", async () => {
    const { container } = await mount();
    const at = cutLeft(container);
    // a concept's life in that conversation ENDED there — it no longer reaches `now`
    expect(spanLeft(container, "worklist") + spanWidth(container, "worklist")).toBeCloseTo(at, 6);
    expect(row(container, "worklist").querySelector(".ll-lane__span").getAttribute("title")).toContain("compacted");
    // and the shorn edge never claims the cut was a write
    expect(row(container, "worklist").querySelector(".ll-lane__span").getAttribute("title")).not.toContain("last written");
    // a run that CLOSED before the cut keeps its own recorded last write — the cut moves no fact
    expect(spanLeft(container, "arc-planning") + spanWidth(container, "arc-planning")).toBeLessThan(at);
  });

  it("GREYS A SKILL ON ITS OPEN MOMENT EVEN WHILE THE RUN IS OPEN — the record resumes, the prose does not", async () => {
    const { container } = await mount();
    const s = row(container, "rfc-execution");
    expect(s.className).toContain("ll-row--lost");
    // the run's own facts stay exactly as true as they were — the steps are on disk
    expect(s.textContent).toContain("3/7");
    expect(s.textContent).toContain("run open");
    // and the squared-off right edge says the record continues past the line
    expect(s.querySelector(".ll-lane__span--open")).toBeTruthy();
    expect(s.querySelector(".ll-lane__span").getAttribute("title")).toContain("the run record continues past here");
  });

  it("states what the cut COST as the door's own count, and names the session that did the compacting", async () => {
    const { container } = await mount();
    const cliff = container.querySelector(".ll-cliff").textContent;
    expect(cliff).toContain("14m");
    expect(cliff).toContain("3 rows");
    expect(cliff).toContain("re-dial list");
    expect(container.querySelector(".ll-cliff").innerHTML).toContain("7225a2d7-91b4-4f7e-9f02-aa1d55c0d311");
    expect(cliff).toContain("34 marks");
  });

  it("STATES THE TOKEN COST AS ABSENT, IN THE DOOR'S OWN WORDS — the absence names two causes the row cannot tell apart", async () => {
    // The absence is no longer "the record cannot carry this". It is "THIS row does not", for one of
    // two reasons, and `costAbsent` says both — so it is printed rather than paraphrased, because a
    // paraphrase would have to pick one of them.
    const { container } = await mount();
    const cliff = container.querySelector(".ll-cliff").textContent;
    expect(cliff).toContain("not recorded");
    expect(cliff).toContain("it predates autobot G-119's fix, or its event arrived without them");
    expect(container.querySelector(".ll-cliff__absent")).toBeTruthy();
    expect(container.querySelector(".ll-cliff__cost")).toBeNull();
  });

  it("PRINTS THE THREE COUNTS WHEN THE ROW HAS THEM, freed beside its own two inputs so the subtraction can be redone", async () => {
    // The defect this replaces: there was no cost-present branch at all, so a row that DID carry the
    // counts was rendered under the sentence "what it cost in tokens is not recorded" — the surface
    // testifying against its own record, in the one place this slice exists to prevent it.
    const { container } = await mount(costly());
    const cliff = container.querySelector(".ll-cliff").textContent;
    expect(container.querySelector(".ll-cliff__cost")).toBeTruthy();
    // all three, because `freed` replacing its inputs would throw away the only thing that makes it
    // checkable against the record
    expect(cliff).toContain("164,231");
    expect(cliff).toContain("18,044");
    expect(cliff).toContain("146,187");
    // and the false sentence is gone from the bar entirely
    expect(cliff).not.toContain("not recorded");
    expect(container.querySelector(".ll-cliff__absent")).toBeNull();
  });

  it("prints a row that DISAGREES WITH ITS OWN SUBTRACTION as both facts, correcting neither", async () => {
    // `freed` is the door's number and so are its two inputs. Printing the subtraction in its place
    // would be a second opinion on a door's answer — the move this folder refuses everywhere else —
    // and the disagreement is exactly what a reader redoing the arithmetic is there to find.
    const { container } = await mount(costly({ ...COST, freed: 999 }));
    expect(container.querySelector(".ll-cliff__cost").textContent).toContain("999 freed");
    const said = container.querySelector(".ll-cliff__disagree").textContent;
    expect(said).toContain("146,187");
    expect(said).toContain("as the row has them");
    // and it is not dressed as a failure of this surface's — no red, no verdict
    expect(container.querySelector(".ll-cliff--unreadable")).toBeNull();
  });

  it("KEEPS THE TRIGGER as its own fact — asked for and forced cost the same tokens and are not the same event", async () => {
    const manual = await mount(costly());
    expect(manual.container.querySelector(".ll-cliff__trigger").textContent).toContain("manual");
    expect(manual.container.querySelector(".ll-cliff__trigger").textContent).toMatch(/asked for/);

    const auto = await mount(costly({ ...COST, trigger: "auto" }));
    expect(auto.container.querySelector(".ll-cliff__trigger").textContent).toContain("auto");
    expect(auto.container.querySelector(".ll-cliff__trigger").textContent).toMatch(/valve/);
    // the numbers are identical in both and the fact above them is not
    expect(auto.container.querySelector(".ll-cliff__cost").textContent).toBe(
      manual.container.querySelector(".ll-cliff__cost").textContent,
    );
  });

  it("A GENUINE ZERO RENDERS AS A NUMBER — a compaction that freed nothing is an answer, not an absence", async () => {
    const { container } = await mount(costly({ preTokens: 0, postTokens: 0, freed: 0, trigger: "auto" }));
    const cliff = container.querySelector(".ll-cliff").textContent;
    expect(container.querySelector(".ll-cliff__cost")).toBeTruthy();
    expect(container.querySelector(".ll-cliff__cost").textContent).toMatch(/0 tokens before, 0 after/);
    expect(cliff).toContain("0 freed");
    // the thing a truthiness test anywhere on this path would have done instead
    expect(cliff).not.toContain("not recorded");
    expect(container.querySelector(".ll-cliff__absent")).toBeNull();
    // and the trigger survives a zero-cost row, because it is a different fact about the same event
    expect(container.querySelector(".ll-cliff__trigger").textContent).toContain("auto");
  });

  it("falls back only for a door that sends NEITHER field, and says that is what happened", async () => {
    const { container } = await mount({ ...PAYLOAD, cliff: { ...CLIFF, cost: null, costAbsent: null } });
    const cliff = container.querySelector(".ll-cliff").textContent;
    expect(cliff).toContain("not recorded");
    expect(cliff).toContain("says nothing about why");
    expect(cliff).toContain("older than the fields");
  });

  it("re-reads the cliff, so a compaction LANDING BETWEEN POLLS moves the line and greys the rows", async () => {
    const timers = [];
    const spy = jest.spyOn(global, "setInterval").mockImplementation((fn, ms) => {
      timers.push({ fn, ms });
      return timers.length;
    });
    try {
      // The pre-compaction answer: same rows, same timestamps, no cut. Only the cliff differs — so a
      // signature built from the rows alone would hold this picture on screen through the one moment
      // the surface exists for.
      const before = {
        ...PAYLOAD,
        cliff: { ...CLIFF, at: null, agoMs: null, session: null, count: 0 },
        touched: PAYLOAD.touched.map((r) => ({ ...r, lost: false })),
        skills: PAYLOAD.skills.map((r) => ({ ...r, lost: false })),
        counts: { ...PAYLOAD.counts, lost: 0 },
      };
      mockAgent = { loadedRows: jest.fn().mockResolvedValueOnce(before).mockResolvedValue(PAYLOAD) };
      const { container } = render(<LoadedLifelines agent="systemview-test" />);
      await waitFor(() => expect(container.querySelector(".ll-cliff")).toBeTruthy());
      expect(container.querySelector(".ll-axis__cut")).toBeNull();
      expect(container.querySelectorAll(".ll-row--lost").length).toBe(0);

      const reread = timers.find((t) => t.ms > 1000);
      await act(async () => {
        reread.fn();
      });

      expect(container.querySelector(".ll-axis__cut")).toBeTruthy();
      expect(container.querySelectorAll(".ll-row--lost").length).toBe(3);
    } finally {
      spy.mockRestore();
    }
  });

  it("ISOLATES THE RE-DIAL LIST WITHOUT MOVING IT — same band, same ruler, the lit rows withheld", async () => {
    const { container, getByText } = await mount();
    expect(band(container, "touched").querySelectorAll(".ll-row").length).toBe(4);
    fireEvent.click(getByText("behind the cut"));
    const rows = [...band(container, "touched").querySelectorAll(".ll-row")];
    expect(rows.length).toBe(3);
    for (const r of rows) expect(r.className).toContain("ll-row--lost");
    expect(row(container, "peer-session")).toBeUndefined();
    // the ruler and the line are untouched by it, and the held band is not filtered at all
    expect(container.querySelector(".ll-axis__cut")).toBeTruthy();
    expect(band(container, "held").querySelectorAll(".ll-row").length).toBe(1);
    fireEvent.click(getByText("behind the cut"));
    expect(band(container, "touched").querySelectorAll(".ll-row").length).toBe(4);
  });

  it("offers no re-dial filter when there is no cut — a filter for a line nobody drew would imply one", async () => {
    const { container } = await mount({
      ...PAYLOAD,
      touched: PAYLOAD.touched.map((r) => ({ ...r, lost: false })),
      skills: PAYLOAD.skills.map((r) => ({ ...r, lost: false })),
      counts: { ...PAYLOAD.counts, lost: 0 },
      cliff: { ...CLIFF, at: null, agoMs: null, session: null, count: 0 },
    });
    const labels = [...container.querySelectorAll("button")].map((b) => b.textContent);
    expect(labels).not.toContain("behind the cut");
  });

  it("draws no cut in an UNDATED lane — a row the surface just said has no place on the axis is not given one", async () => {
    const { container } = await mount({
      ...PAYLOAD,
      held: [{ ...PAYLOAD.held[0], id: "timeless", heldAt: null, heldForMs: null }],
    });
    const timeless = row(container, "timeless");
    expect(timeless.querySelector(".ll-lane__undated")).toBeTruthy();
    expect(timeless.querySelector(".ll-lane__cut")).toBeNull();
    // and the dated lanes still have theirs
    expect(row(container, "peer-session").querySelector(".ll-lane__cut")).toBeTruthy();
  });

  it("keeps the cut inside the frame when the compaction is older than every row on screen", async () => {
    // Clamped onto the left edge, the line would draw in FRONT of rows that are genuinely behind it
    // — the one lie this picture could tell. The ruler stretches to reach it instead.
    const { container } = await mount({
      ...PAYLOAD,
      held: [],
      skills: [],
      // nothing on screen predates a twelve-day-old cut, which is itself the single most useful
      // reading here — and it is only visible if the line is placed truthfully
      touched: PAYLOAD.touched.map((r) => ({ ...r, lost: false })),
      counts: { ...PAYLOAD.counts, held: 0, skills: 0, lost: 0 },
      cliff: { ...CLIFF, at: NOW - 12 * DAY, agoMs: 12 * DAY },
    });
    expect(cutLeft(container)).toBeGreaterThan(0);
    expect(cutLeft(container)).toBeLessThan(spanLeft(container, "worklist"));
    expect(container.querySelectorAll(".ll-row--lost").length).toBe(0);
  });
});

// ── THE FOUR WAYS THERE IS NO CUT, WHICH ARE NOT EACH OTHER ────────────────────────────────────
describe("the ways there is no cut", () => {
  const cliffText = (container) => container.querySelector(".ll-cliff").textContent;

  it("NONE IN THE RETAINED WINDOW is not NEVER COMPACTED, and the retention date is what says so", async () => {
    const { container } = await mount({
      ...PAYLOAD,
      touched: PAYLOAD.touched.map((r) => ({ ...r, lost: false })),
      skills: PAYLOAD.skills.map((r) => ({ ...r, lost: false })),
      counts: { ...PAYLOAD.counts, lost: 0 },
      cliff: { ...CLIFF, at: null, agoMs: null, session: null, count: 0 },
    });
    expect(container.querySelector(".ll-cliff--none")).toBeTruthy();
    expect(container.querySelector(".ll-axis__cut")).toBeNull();
    expect(container.querySelectorAll(".ll-lane__cut").length).toBe(0);
    expect(container.querySelectorAll(".ll-row--lost").length).toBe(0);
    // THE FACT THAT MUST NOT BE FLATTENED: the ledger keeps days and sweeps them whole
    expect(cliffText(container)).toContain("2026-12-10");
    expect(cliffText(container)).toContain("none since 2026-12-10");
    expect(cliffText(container)).toMatch(/never compacted/);
    expect(cliffText(container)).toContain("nothing at all about before it");
  });

  it("NO LEDGER DAY AT ALL is not NONE — there is no window for a compaction to have happened inside", async () => {
    const { container } = await mount({
      ...PAYLOAD,
      touched: [],
      skills: [],
      counts: { ...PAYLOAD.counts, touched: 0, skills: 0, lost: 0 },
      cliff: { ...CLIFF, at: null, agoMs: null, session: null, count: 0, trackedSince: null },
    });
    expect(container.querySelector(".ll-cliff--untracked")).toBeTruthy();
    expect(container.querySelector(".ll-cliff--none")).toBeNull();
    expect(cliffText(container)).toContain("no retained window");
    expect(cliffText(container)).toContain("absence of record, not an absence of compactions");
  });

  it("AN UNREADABLE LEDGER is a fourth thing again — no row is marked, so no row is unmarked for a reason", async () => {
    const { container } = await mount({
      ...PAYLOAD,
      touched: PAYLOAD.touched.map((r) => ({ ...r, lost: false })),
      skills: PAYLOAD.skills.map((r) => ({ ...r, lost: false })),
      counts: { ...PAYLOAD.counts, lost: 0 },
      cliff: { ...CLIFF, at: null, agoMs: null, session: null, count: 0, trackedSince: null },
      sources: { ...SOURCES, compactions: { dir: SOURCES.compactions.dir, reachable: false, absent: false } },
    });
    expect(container.querySelector(".ll-cliff--unreadable")).toBeTruthy();
    expect(container.querySelector(".ll-cliff--untracked")).toBeNull();
    expect(cliffText(container)).toContain("could not be read");
    expect(cliffText(container)).toContain("no row below is unmarked for a reason");
    expect(cliffText(container)).toContain("/home/.autobot/logs");
    // THE FOURTH RECORD HAS ITS OWN LAMP, and it is the only one lit red — four files fail
    // independently and the other three are untouched by this one
    expect(container.querySelector(".ll-lamp--unreadable").textContent).toContain("compactions");
    expect(container.querySelectorAll(".ll-lamp--unreadable").length).toBe(1);
    expect(band(container, "touched").querySelectorAll(".ll-row").length).toBe(4);
  });

  it("A DOOR THAT SHIPPED NO CLIFF says the question was not asked, rather than answering it no", async () => {
    const payload = { ...PAYLOAD, counts: { ...PAYLOAD.counts, lost: undefined } };
    delete payload.cliff;
    const { container } = await mount({
      ...payload,
      touched: PAYLOAD.touched.map((r) => {
        const { lost, ...rest } = r; // eslint-disable-line no-unused-vars
        return rest;
      }),
      skills: PAYLOAD.skills.map((r) => {
        const { lost, ...rest } = r; // eslint-disable-line no-unused-vars
        return rest;
      }),
      sources: { holds: SOURCES.holds, dials: SOURCES.dials, runs: SOURCES.runs },
    });
    expect(container.querySelector(".ll-cliff--unknown")).toBeTruthy();
    expect(cliffText(container)).toContain("no compaction mark at all");
    expect(cliffText(container)).toContain("the question was not asked");
    expect(container.querySelectorAll(".ll-row--lost").length).toBe(0);
    // NOT REPORTED IS NOT NOT-LOST: the row's own field prints as a dash rather than as "no"
    fireEvent.click(row(container, "worklist").querySelector(".ll-row__head"));
    const facts = [...row(container, "worklist").querySelectorAll(".ll-fact")].map((f) => f.textContent);
    expect(facts).toContain("lost—");
    expect(row(container, "worklist").hasAttribute("data-lost")).toBe(false);
    expect(container.querySelector(".ll-lamp--unknown").textContent).toContain("compactions");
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
    expect(band(container, "touched").querySelectorAll(".ll-row").length).toBe(4);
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
      expect(band(container, "touched").querySelectorAll(".ll-row").length).toBe(4);
    } finally {
      spy.mockRestore();
    }
  });

  it("re-asks the door when the selected agent changes, instead of re-labelling the rows it already had", async () => {
    const { rerender } = await mount();
    expect(mockAgent.loadedRows).toHaveBeenCalledWith({ agent: "systemview-test" });
    rerender(<LoadedLifelines agent="systemlynx" />);
    await waitFor(() => expect(mockAgent.loadedRows).toHaveBeenCalledWith({ agent: "systemlynx" }));
  });
});
