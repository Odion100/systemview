import React from "react";
import { render, fireEvent, waitFor, within } from "@testing-library/react";
import LoadedLedger from "./LoadedLedger";

// WHAT THIS SURFACE OWES HIM, as distinct from what the door already guarantees.
//
// `api/loadedRows.test.js` already proves the DATA: one group per concept, a re-dial refreshing
// rather than duplicating, the open time read off the run id, an unreadable record reported per
// record, and no staleness key in the answer. None of that is re-checked here. These assertions are
// about the four ways THE WINDOW could be wrong over a correct answer:
//
//   · drawing the two groups as two kinds of thing instead of one context with opposite failure
//     modes — and shelving the skills away from the concepts they stand beside
//   · rendering "unknown" as "empty", which is the surface testifying to something it never read
//   · smuggling in a derived staleness mark the record does not carry
//   · touching anything. It reads one door and there is no second call to make.

let mockAgent;
jest.mock("../../utils/hub", () => ({ getAgent: () => mockAgent }));

const NOW = 1798150000000;
const MIN = 60000;

const held = (over = {}) => ({
  kind: "concept",
  id: "claim",
  scope: "system",
  address: "concept:claim",
  run: "rmy20ix5h00",
  by: "systemview-test",
  heldAt: NOW - 30 * MIN,
  heldForMs: 30 * MIN,
  ...over,
});

const touched = (over = {}) => ({
  kind: "concept",
  id: "peer-session",
  scope: "agent:systemview-test",
  address: "concept:agent:systemview-test:peer-session",
  by: "systemview-test",
  how: ["traverse"],
  at: NOW - 26 * MIN,
  firstAt: NOW - 26 * MIN,
  dials: 1,
  ageMs: 26 * MIN,
  refreshed: false,
  ...over,
});

const skill = (over = {}) => ({
  kind: "skill",
  name: "gap-processing",
  source: "skill:gap-processing",
  run: "rmy21nfwx08",
  by: "systemview-test",
  session: "session:systemview-test:7225a2d7",
  openedAt: NOW - 20 * MIN,
  updatedAt: NOW - 11 * MIN,
  ageMs: 20 * MIN,
  done: 6,
  total: 6,
  open: false,
  ...over,
});

const SOURCES = {
  holds: { file: "/home/.autobot/context/concept-holds.json", reachable: true, absent: false },
  dials: { file: "/home/.autobot/context/concept-usage.jsonl", reachable: true, absent: false, torn: 0 },
  runs: { dir: "/home/.autobot/worklists", reachable: true, absent: false },
};

const answer = (over = {}) => ({
  agent: "systemview-test",
  since: null,
  now: NOW,
  held: [held()],
  touched: [touched(), touched({ id: "run", scope: "system", address: "concept:run", how: ["lookup", "traverse"], firstAt: NOW - 50 * MIN, at: NOW - 2 * MIN, dials: 3, ageMs: 2 * MIN, refreshed: true })],
  skills: [skill(), skill({ name: "rfc-execution", run: "rmy20ix5h00", openedAt: NOW - 60 * MIN, updatedAt: NOW - 1 * MIN, done: 3, total: 7, open: true })],
  counts: { held: 1, touched: 2, skills: 2, alsoHeld: 0, tornDialLines: 0 },
  sources: SOURCES,
  score: null,
  ...over,
});

// The mock carries the hub's OTHER verbs too, so "it only reads the one door" is a check and not a
// hope — a surface that reached for `concepts` or invented a write would light one of these up.
const hub = (loadedRows) => ({
  loadedRows: jest.fn(loadedRows),
  concepts: jest.fn(),
  documentsRegistry: jest.fn(),
  board: jest.fn(),
});

const mount = async (payload = answer(), props = { agent: "systemview-test" }) => {
  mockAgent = hub(() => Promise.resolve(payload));
  const r = render(<LoadedLedger {...props} />);
  await waitFor(() => expect(r.container.querySelector(".ldgr__cols")).toBeTruthy());
  return r;
};

const rows = (container, group) => [...container.querySelectorAll(`[data-group="${group}"] [data-row]`)];
const group = (container, name) => container.querySelector(`[data-group="${name}"]`);

describe("the loaded ledger", () => {
  it("draws held BESIDE touched, each row reading as loaded with its raw-fact age", async () => {
    const { container } = await mount();
    const h = group(container, "held");
    const t = group(container, "touched");
    expect(h).toBeTruthy();
    expect(t).toBeTruthy();

    // The standing row says when it entered and how long it has stood, in facts and not in words
    // about how that feels.
    const hr = rows(container, "held");
    expect(hr).toHaveLength(1);
    expect(hr[0].textContent).toContain("concept:claim");
    expect(hr[0].textContent).toContain("held since");
    expect(hr[0].textContent).toMatch(/30m \d+s ago/);
    expect(hr[0].textContent).toContain("rmy20ix5h00"); // the run it rides

    // The mortal rows say the same two things plus the one the standing half cannot have: whether
    // a re-dial refreshed them.
    const refreshed = rows(container, "touched").find((el) => el.textContent.includes("concept:run"));
    expect(refreshed.textContent).toContain("3 · refreshed");
    expect(refreshed.textContent).toMatch(/50m \d+s ago/); // entered, which is firstAt
    expect(refreshed.textContent).toMatch(/2m \d+s ago/); // last reached, which is `at`
    const first = rows(container, "touched").find((el) => el.textContent.includes("peer-session"));
    expect(first.textContent).toContain("1 · first touch");
  });

  it("says what each half IS — the same context with opposite failure modes, which is the reason for putting them together", async () => {
    const { container } = await mount();
    expect(group(container, "held").textContent).toContain("survives a compaction");
    expect(group(container, "touched").textContent).toContain("deleted when that conversation compacts");
  });

  it("stands a skill IN the touched stream beside the concepts, ordered by when each entered — not shelved in a group of its own", async () => {
    const { container } = await mount();
    // One stream, interleaved: skill(-20m), concept(-26m), concept(-50m), skill(-60m).
    expect(rows(container, "touched").map((el) => el.getAttribute("data-kind"))).toEqual(["skill", "concept", "concept", "skill"]);
    // And there is no third group to hide them in.
    expect(container.querySelectorAll("[data-group]")).toHaveLength(2);
    expect(container.querySelector('[data-group="skills"]')).toBeNull();
  });

  it("gives a skill row the same raw facts as a concept row — when it entered, when it was last written, and what the run has walked", async () => {
    const { container } = await mount();
    const open = rows(container, "touched").find((el) => el.textContent.includes("rfc-execution"));
    expect(open.textContent).toContain("opened");
    expect(open.textContent).toContain("1h 0m ago");
    expect(open.textContent).toContain("last written");
    expect(open.textContent).toMatch(/1m \d+s ago/);
    expect(open.textContent).toContain("3/7"); // steps walked, a fact about the absorption
    expect(open.textContent).toContain("run open");
    // A closed run says nothing about being open, rather than saying "closed" in the same slot.
    const closed = rows(container, "touched").find((el) => el.textContent.includes("gap-processing"));
    expect(closed.querySelector(".ldgr-row__open-run")).toBeNull();
  });

  it("never shows a derived staleness score — not a word, not a grade, not a class keyed to age", async () => {
    const { container } = await mount();
    const text = container.textContent;
    [/\bstale\b/i, /\bfresh\b/i, /\bdecayed\b/i, /\bscore\b/i, /\bwarm\b/i, /\bcold\b/i, /\bexpired\b/i].forEach((re) => {
      expect(text).not.toMatch(re);
    });
    // And no row carries a class or attribute that buckets it by age — the only row modifiers are
    // its GROUP and whether it is open.
    rows(container, "touched")
      .concat(rows(container, "held"))
      .forEach((el) => {
        [...el.classList].forEach((c) => expect(c).toMatch(/^ldgr-row(--held|--touched|--open)?$/));
        expect(el.getAttribute("data-staleness")).toBeNull();
      });
  });

  it("opens a row into the door's OWN record — every field it shipped, under the door's names, with nulls printed rather than dropped", async () => {
    const { container, getAllByRole } = await mount();
    const row = rows(container, "touched").find((el) => el.textContent.includes("gap-processing"));
    fireEvent.click(within(row).getByRole("button"));
    const printed = [...row.querySelectorAll("[data-field]")].map((el) => el.getAttribute("data-field"));
    // The expansion is generated FROM the record's keys, so these are the door's names and there is
    // nowhere for an invented metric to sit.
    ["name", "source", "run", "by", "session", "openedAt", "updatedAt", "ageMs", "done", "total", "open"].forEach((k) => {
      expect(printed).toContain(k);
    });
    expect(printed).not.toContain("kind"); // drawn as the chip instead
    expect(printed.some((k) => /stale|score/i.test(k))).toBe(false);
    expect(getAllByRole("button", { expanded: true })).toHaveLength(1);
  });

  it("prints a null field as '—' rather than dropping it, so a field that exists and is empty is not a field the surface declined to show", async () => {
    const { container } = await mount(
      answer({ held: [held({ run: null, heldAt: null, heldForMs: null })], counts: { held: 1, touched: 0, skills: 0 } , touched: [], skills: [] }),
    );
    const row = rows(container, "held")[0];
    fireEvent.click(within(row).getByRole("button"));
    const pair = row.querySelector('[data-field="run"]');
    expect(pair.textContent).toContain("—");
    expect(row.querySelector('[data-field="heldAt"]').textContent).toContain("—");
  });

  it("renders the door's counts rather than recounting its own rows — a surface that counts twice can disagree with its own data", async () => {
    // The door narrows by agent and by `since`; if the window recounted, a disagreement between the
    // two would be invisible. The counts shown are the answer's.
    const { container } = await mount(answer({ counts: { held: 1, touched: 9, skills: 2, alsoHeld: 4, tornDialLines: 0 } }));
    expect(container.querySelector(".ldgr__counts").textContent).toContain("9");
    // And the merged column writes its split out from the same counts, so one number over two
    // records cannot read as a disagreement with the head.
    expect(group(container, "touched").querySelector(".ldgr-grp__split").textContent).toContain("9 dialed as concept");
    expect(group(container, "touched").querySelector(".ldgr-grp__title").textContent).toContain("11");
    expect(container.querySelector('[data-note="also-held"]').textContent).toContain("4");
    expect(container.querySelector('[data-note="also-held"]').textContent).toContain("never both");
  });

  it("counts torn dial lines on the surface instead of hiding them — a log that omits is a log that lies", async () => {
    const { container } = await mount(
      answer({ counts: { held: 1, touched: 2, skills: 2, alsoHeld: 0, tornDialLines: 3 }, sources: { ...SOURCES, dials: { ...SOURCES.dials, torn: 3 } } }),
    );
    expect(container.querySelector('[data-note="torn"]').textContent).toContain("3");
    expect(container.querySelector('[data-source="dials"]').textContent).toContain("3 torn lines");
  });

  // ── the three unhappy answers, which must never render as each other ─────────────────────────
  it("no door on this hub is its own answer — not an empty context", async () => {
    mockAgent = { concepts: jest.fn() }; // a hub without the door
    const { container } = render(<LoadedLedger agent="systemview-test" />);
    await waitFor(() => expect(container.querySelector(".ldgr--nodoor")).toBeTruthy());
    expect(container.textContent).toContain("Agent.loadedRows");
    expect(container.querySelector(".ldgr__cols")).toBeNull();
    expect(container.querySelector(".ldgr-empty")).toBeNull();
  });

  it("an UNREADABLE record says the group is unknown, with its path, and is drawn as a failure", async () => {
    const { container } = await mount(
      answer({
        held: [],
        counts: { held: 0, touched: 2, skills: 2 },
        sources: { ...SOURCES, holds: { file: "/home/.autobot/context/concept-holds.json", reachable: false, absent: false } },
      }),
    );
    const empty = group(container, "held").querySelector(".ldgr-empty");
    expect(empty.getAttribute("data-empty")).toBe("unreadable");
    expect(empty.textContent).toContain("could not be read");
    expect(empty.textContent).toContain("not empty");
    expect(empty.textContent).toContain("concept-holds.json");
    expect(container.querySelector('[data-source="holds"]').getAttribute("data-state")).toBe("unreadable");
  });

  it("a READABLE-AND-ABSENT record is an ordinary answer and says why — the live store's own common case", async () => {
    // Measured on the real records: `held: []` with `absent: true`. A hold rides a worklist, so a
    // machine with no sourced run open never wrote the file, and that genuinely means nothing is
    // held. It must not look like the unreadable case above.
    const { container } = await mount(
      answer({ held: [], counts: { held: 0, touched: 2, skills: 2 }, sources: { ...SOURCES, holds: { file: "/home/.autobot/context/concept-holds.json", reachable: true, absent: true } } }),
    );
    const empty = group(container, "held").querySelector(".ldgr-empty");
    expect(empty.getAttribute("data-empty")).toBe("absent");
    expect(empty.textContent).toContain("a hold rides a worklist");
    expect(empty.textContent).not.toContain("could not be read");
    expect(container.querySelector('[data-source="holds"]').getAttribute("data-state")).toBe("absent");
    // The column keeps its place: "nothing is held" is the finding, so the group is still drawn.
    expect(group(container, "held")).toBeTruthy();
    expect(rows(container, "touched").length).toBeGreaterThan(0);
  });

  it("a record READ AND EMPTY is a third thing again — the file is there, the lines are not this selection's", async () => {
    const { container } = await mount(answer({ held: [], counts: { held: 0, touched: 2, skills: 2 } }));
    const empty = group(container, "held").querySelector(".ldgr-empty");
    expect(empty.getAttribute("data-empty")).toBe("present");
    expect(empty.textContent).toContain("read and holds nothing");
  });

  it("the mortal column can be HALF blind — one of its two records unreadable means rows are missing, not absent", async () => {
    // The touched column is fed by the dial log AND the runs, which fail independently. A column
    // that just looked short would hide that half of it was never read.
    const { container } = await mount(
      answer({ touched: [], counts: { held: 1, touched: 0, skills: 2 }, sources: { ...SOURCES, dials: { file: "/d.jsonl", reachable: false, absent: false, torn: 0 } } }),
    );
    const blind = container.querySelector('[data-note="half-blind"]');
    expect(blind.textContent).toContain("the dial log");
    expect(blind.textContent).toContain("missing, not absent");
    expect(rows(container, "touched")).toHaveLength(2); // the skills still render
  });

  it("a read that throws is not an empty context either", async () => {
    mockAgent = hub(() => Promise.reject(new Error("EACCES, the hub said")));
    const { container } = render(<LoadedLedger agent="systemview-test" />);
    await waitFor(() => expect(container.querySelector(".ldgr--failed")).toBeTruthy());
    expect(container.textContent).toContain("EACCES, the hub said");
    expect(container.querySelector(".ldgr-empty")).toBeNull();
  });

  // ── the read-only bound ──────────────────────────────────────────────────────────────────────
  it("reads one door and nothing else — no write path exists from this surface", async () => {
    const { container, getAllByRole } = await mount();
    getAllByRole("button").forEach((b) => fireEvent.click(b)); // press everything on the surface
    await waitFor(() => expect(mockAgent.loadedRows).toHaveBeenCalled());
    expect(mockAgent.concepts).not.toHaveBeenCalled();
    expect(mockAgent.documentsRegistry).not.toHaveBeenCalled();
    expect(mockAgent.board).not.toHaveBeenCalled();
    mockAgent.loadedRows.mock.calls.forEach(([arg]) => {
      // The only arguments the door takes, and the only ones this surface sends.
      expect(Object.keys(arg).sort()).toEqual(["agent", "since"]);
    });
    expect(container.querySelector("input")).toBeNull(); // nothing to type into, nothing to submit
  });

  it("a hold appearing or dropping moves its row on the next read, with no other write", async () => {
    const withHold = answer();
    const withoutHold = answer({ held: [], counts: { held: 0, touched: 2, skills: 2 }, sources: { ...SOURCES, holds: { ...SOURCES.holds, absent: true } } });
    let current = withHold;
    mockAgent = hub(() => Promise.resolve(current));
    const { container, getByText } = render(<LoadedLedger agent="systemview-test" />);
    await waitFor(() => expect(rows(container, "held")).toHaveLength(1));

    current = withoutHold; // the agent dropped it; nothing in the window did
    fireEvent.click(getByText("re-read"));
    await waitFor(() => expect(rows(container, "held")).toHaveLength(0));
    expect(group(container, "held").querySelector("[data-empty]").getAttribute("data-empty")).toBe("absent");

    current = withHold; // and back, the same way
    fireEvent.click(getByText("re-read"));
    await waitFor(() => expect(rows(container, "held")).toHaveLength(1));
    expect(mockAgent.concepts).not.toHaveBeenCalled();
  });

  it("narrows by the door's own `since`, labelled for what it actually floors", async () => {
    const { container, getByText } = await mount();
    expect(container.querySelector(".ldgr__ctl").textContent).toContain("entered since");
    fireEvent.click(getByText("1h"));
    await waitFor(() => expect(mockAgent.loadedRows.mock.calls.length).toBeGreaterThan(1));
    const last = mockAgent.loadedRows.mock.calls[mockAgent.loadedRows.mock.calls.length - 1][0];
    expect(last.since).toBeGreaterThan(0);
    expect(last.agent).toBe("systemview-test");
  });

  it("with no agent selected it says so and reads every agent, rather than drawing an empty surface", async () => {
    const { container } = await mount(answer({ agent: null }), { agent: null });
    expect(container.querySelector('[data-note="no-selection"]').textContent).toContain("every agent");
    expect(container.querySelector(".ldgr__slot").textContent).toBe("every agent");
    expect(mockAgent.loadedRows.mock.calls[0][0].agent).toBeUndefined();
    expect(rows(container, "touched").length).toBeGreaterThan(0);
  });

  it("names the one fact the claim asks for that no record carries, instead of computing one", async () => {
    const { container } = await mount();
    expect(container.querySelector(".ldgr__gap").textContent).toContain("Tokens-since is not in any of the three records");
  });

  it("puts all three records on the surface with their own paths, because they fail independently", async () => {
    const { container } = await mount();
    expect([...container.querySelectorAll("[data-source]")].map((el) => el.getAttribute("data-source"))).toEqual(["holds", "dials", "runs"]);
    expect(container.querySelector('[data-source="runs"]').textContent).toContain("/home/.autobot/worklists");
  });
});
