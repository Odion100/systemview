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
//
// AND, FOR THE CLIFF (slice 3), the four ways a compaction mark can be flattened:
//
//   · "no mark in the retained window" rendered as "never compacted" — 14-day retention makes those
//     two the same silence unless `trackedSince` is printed
//   · an unreadable ledger rendered as a calm one, which it is, because every row's `lost` is false
//   · the cost mis-rendered — the counts the row carries since autobot G-119 printed as an object,
//     a genuine zero among them read as an absence, the trigger dropped, or the absence left
//     unexplained when the row says which absence it is
//   · the grey spreading to a held row, or a held row growing a `lost` field it must not have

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

// A TOUCHED ROW CARRIES `lost`; A HELD ROW DOES NOT, and the fixtures are built that way on purpose
// — the asymmetry is the door's and several assertions below depend on the held factory never
// growing the key.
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
  lost: false,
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
  lost: false,
  ...over,
});

const SOURCES = {
  holds: { file: "/home/.autobot/context/concept-holds.json", reachable: true, absent: false },
  dials: { file: "/home/.autobot/context/concept-usage.jsonl", reachable: true, absent: false, torn: 0 },
  runs: { dir: "/home/.autobot/worklists", reachable: true, absent: false },
  compactions: { dir: "/home/.autobot/logs/calls", reachable: true, absent: false },
};

// THE CLIFF AS THE DOOR SHIPS IT — a mark 45 minutes back, which in the default answer below falls
// between `peer-session` (entered 26m) and `concept:run` (entered 50m). That placement is the point
// of the fixture: one row below the rule is grey, the other below it is NOT, because a re-dial
// reached it two minutes ago.
const CLIFF = (over = {}) => ({
  at: NOW - 45 * MIN,
  session: "7225a2d7-9c41-4f0e-b0a2-1d3f6a2b5c77",
  agent: "systemview-test",
  agoMs: 45 * MIN,
  count: 3,
  trackedSince: "2026-12-10",
  cost: null,
  costAbsent:
    "this compaction row carries no token counts — it predates autobot G-119's fix, or its event arrived without them",
  ...over,
});

// WHAT THE ROW CARRIES SINCE autobot G-119 — the shape that was missing from every fixture here, and
// the reason a green suite sat on top of a `[object Object]`. `cost` is an OBJECT, and `costAbsent`
// is null whenever it is present: the two are the two halves of one answer, never both at once.
const COST = (over = {}) => ({ preTokens: 164231, postTokens: 18044, freed: 146187, trigger: "manual", ...over });

const costly = (over = {}) => CLIFF({ cost: COST(over), costAbsent: null });

const answer = (over = {}) => ({
  agent: "systemview-test",
  since: null,
  now: NOW,
  held: [held()],
  touched: [touched(), touched({ id: "run", scope: "system", address: "concept:run", how: ["lookup", "traverse"], firstAt: NOW - 50 * MIN, at: NOW - 2 * MIN, dials: 3, ageMs: 2 * MIN, refreshed: true, lost: false })],
  skills: [skill(), skill({ name: "rfc-execution", run: "rmy20ix5h00", openedAt: NOW - 60 * MIN, updatedAt: NOW - 1 * MIN, done: 3, total: 7, open: true, lost: true })],
  cliff: CLIFF(),
  counts: { held: 1, touched: 2, skills: 2, alsoHeld: 0, tornDialLines: 0, lost: 1 },
  sources: SOURCES,
  score: null,
  ...over,
});

// THE SAME ANSWER WITH NOTHING MARKED — what the door really returns when there is no mark to
// compare a row against: `lost: false` on every mortal row, across the board, and `counts.lost: 0`.
// Spelling it out matters, because "nothing is grey" is the state three of the cliff's four readings
// share and the surface has to tell them apart WITHOUT the rows helping it.
const unmarked = (over = {}) =>
  answer({
    touched: answer().touched.map((r) => ({ ...r, lost: false })),
    skills: answer().skills.map((r) => ({ ...r, lost: false })),
    counts: { held: 1, touched: 2, skills: 2, alsoHeld: 0, tornDialLines: 0, lost: 0 },
    ...over,
  });

const noMark = (over = {}) => CLIFF({ at: null, session: null, agent: null, agoMs: null, count: 0, ...over });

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
    // BOTH HALVES READ AS LOADED — one surface word over the two groups, which is his ruling: a row
    // says "this was loaded, and how old it is", and held/touched is the record's split underneath.
    // Without the word asserted, the title's "reading as loaded" is a promise nothing keeps.
    expect(container.querySelector(".ldgr__word").textContent).toBe("loaded");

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
    // its GROUP, whether it is open, and the cliff's own binary mark.
    rows(container, "touched")
      .concat(rows(container, "held"))
      .forEach((el) => {
        [...el.classList].forEach((c) => expect(c).toMatch(/^ldgr-row(--held|--touched|--open|--lost)?$/));
        expect(el.getAttribute("data-staleness")).toBeNull();
      });
  });

  it("draws two rows of very different ages identically when they are on the same side of the rule — the cliff is keyed to a moment, never to a duration", async () => {
    // The one derived mark `d1` permits is binary and positional. If the grey were an age ramp in
    // disguise, a row that entered 26 minutes ago and one that entered 20 minutes ago would differ.
    const { container } = await mount();
    const young = rows(container, "touched").find((el) => el.textContent.includes("gap-processing"));
    const older = rows(container, "touched").find((el) => el.textContent.includes("peer-session"));
    expect([...young.classList].sort()).toEqual([...older.classList].sort());
    expect(young.getAttribute("data-lost")).toBe(older.getAttribute("data-lost"));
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
    expect(container.querySelector(".ldgr__gap").textContent).toContain("Tokens-since is not in any of the four records");
  });

  it("puts all four records on the surface with their own paths, because they fail independently", async () => {
    const { container } = await mount();
    expect([...container.querySelectorAll("[data-source]")].map((el) => el.getAttribute("data-source"))).toEqual([
      "holds",
      "dials",
      "runs",
      "compactions",
    ]);
    expect(container.querySelector('[data-source="runs"]').textContent).toContain("/home/.autobot/worklists");
    expect(container.querySelector('[data-source="compactions"]').textContent).toContain("/home/.autobot/logs/calls");
  });

  // ── THE CLIFF ────────────────────────────────────────────────────────────────────────────────
  // `c-the-cliff-greys-the-cost`: when an agent's session compacts, every touched-not-held row greys
  // at that moment — what the compaction cost, visible, and the grey rows read as the re-dial list.
  describe("the cliff", () => {
    const rule = (container) => container.querySelector('[data-rule="cliff"]');
    const band = (container) => container.querySelector("[data-cliff]");

    it("rules off the mortal column where the compaction happened, and greys what was below it", async () => {
      const { container } = await mount();
      expect(band(container).getAttribute("data-cliff")).toBe("marked");
      expect(rule(container)).toBeTruthy();

      // The rule has a POSITION in the stream: the rows above it entered after the mark, the rows
      // below it entered before. It is a line OF the ledger, which is why it is a list item.
      const items = [...container.querySelectorAll('[data-group="touched"] .ldgr-rows > *')];
      const at = items.findIndex((el) => el.getAttribute("data-rule") === "cliff");
      expect(at).toBe(2);
      expect(items.slice(0, at).every((el) => el.getAttribute("data-below-cliff") === null)).toBe(true);
      expect(items.slice(at + 1).every((el) => el.getAttribute("data-below-cliff") === "true")).toBe(true);
      expect(rule(container).textContent).toContain("2 rows below entered before this line");
      expect(rule(container).textContent).toMatch(/45m \d+s ago/);

      // And the grey itself, said in a colour AND in a word — the door's own field name.
      const lost = rows(container, "touched").filter((el) => el.getAttribute("data-lost") === "true");
      expect(lost).toHaveLength(1);
      expect(lost[0].textContent).toContain("rfc-execution");
      expect(lost[0].className).toContain("ldgr-row--lost");
      expect(lost[0].querySelector(".ldgr-row__lost").textContent).toBe("lost");
    });

    // THE SECOND HALF OF `c-the-cliff-greys-the-cost`, and the half a tone can never carry: the grey
    // rows READ AS THE RE-DIAL LIST. Dimming says a row is different; it does not say what to do
    // about it, and it does not say which rows are on the list. Both of those are assertions.
    it("THE GREY ROWS READ AS THE RE-DIAL LIST rather than merely being dimmed — the surface names what they are, the list is exactly the door's marked rows, and each entry says how it was lost", async () => {
      const { container } = await mount();
      // Said in words, where he reads it. "What the compaction cost" is the backward-looking half;
      // "the re-dial list" is the forward-looking one, and the claim promises both.
      expect(band(container).textContent).toContain("what the compaction cost");
      expect(band(container).textContent).toContain("they are the re-dial list");

      // AND THE LIST IS EXACT. Every row carrying the word is a row the door MARKED, and no row it
      // did not mark carries it — a list that swept in an ungreyed row would send him re-dialing
      // something he still has, which is worse than no list.
      const named = rows(container, "touched").filter((el) => el.querySelector(".ldgr-row__lost"));
      expect(named.map((el) => el.getAttribute("data-lost"))).toEqual(["true"]);
      expect(named[0].textContent).toContain("rfc-execution");
      expect(named[0].querySelector(".ldgr-row__lost").textContent).toBe("lost");
      // Each entry says HOW it came to be on the list, and a skill and a concept are lost in
      // different ways — the run record survives a compaction, the dial does not.
      expect(named[0].querySelector(".ldgr-row__lost").getAttribute("title")).toContain("the run record survives");
      // and the headline figure is the door's own count of exactly this list, never a recount
      expect(container.querySelector('[data-count="lost"]').textContent).toContain("1");

      // The concept half of the same list, so the per-kind sentence is proven on both kinds.
      const { container: c2 } = await mount(
        answer({
          touched: [touched({ lost: true })],
          skills: [],
          counts: { held: 1, touched: 1, skills: 0, alsoHeld: 0, tornDialLines: 0, lost: 1 },
        }),
      );
      const concept = rows(c2, "touched").find((el) => el.querySelector(".ldgr-row__lost"));
      expect(concept.getAttribute("data-kind")).toBe("concept");
      expect(concept.querySelector(".ldgr-row__lost").getAttribute("title")).toContain(
        "replaced by a summary of itself",
      );
    });

    it("counts what the compaction cost in rows, and a row with no token counts says WHICH absence that is in the record's own words", async () => {
      const { container } = await mount();
      // The headline count is the door's own, not a recount.
      expect(container.querySelector('[data-count="lost"]').textContent).toContain("1");
      expect(band(container).textContent).toContain("what the compaction cost");
      // `cost` is null WITH a reason — and the reason is no longer "the record cannot carry this",
      // it is "this row does not", for one of two causes the row cannot tell apart. Printed, not
      // paraphrased.
      const cost = container.querySelector("[data-cliff-cost]");
      expect(cost.getAttribute("data-cliff-cost")).toBe("absent");
      expect(cost.getAttribute("data-cost-why")).toBe("filed");
      expect(cost.textContent).toContain(
        "this compaction row carries no token counts — it predates autobot G-119's fix, or its event arrived without them",
      );
      // And with none to print, nothing anywhere invents a token number to stand in for them.
      expect(container.textContent).not.toMatch(/\d[\d,]*\s*tokens/i);
      expect(cost.querySelector("[data-fact]")).toBeNull();
    });

    it("prints the cost the row now carries as three real numbers and a trigger — never as the object it is", async () => {
      // THE DEFECT THIS FIXTURE EXISTS TO CATCH: `cost` became an object when autobot G-119 landed,
      // and a surface that strings it renders `[object Object]` on his screen.
      const { container } = await mount(answer({ cliff: costly() }));
      const cost = container.querySelector("[data-cliff-cost]");
      expect(cost.getAttribute("data-cliff-cost")).toBe("present");
      expect(cost.getAttribute("data-cost-why")).toBeNull();
      expect(container.textContent).not.toContain("[object Object]");

      // THE SUBTRACTION STAYS ON SCREEN: `freed` is given BESIDE both the numbers it came from, so a
      // reader can redo 164,231 − 18,044 instead of trusting the difference. Showing only the
      // difference would be the thing this assertion forbids.
      const num = (mark) => cost.querySelector(`[data-fact="${mark}"]`).textContent;
      expect(num("pre")).toContain("164,231");
      expect(num("pre")).toContain("before");
      expect(num("post")).toContain("18,044");
      expect(num("post")).toContain("after");
      expect(num("freed")).toContain("146,187");
      expect(num("freed")).toContain("freed");

      // The trigger is a different fact about the same moment and is not dropped: a compaction he
      // asked for is not a compaction the valve forced, at identical cost.
      expect(num("trigger")).toContain("manual");
      expect(num("trigger")).toContain("he asked for it");

      // The absence copy belongs to the absence, and must not trail a row that has the counts.
      expect(cost.textContent).not.toContain("no token counts");
      expect(cost.textContent).not.toContain("no reason was given");
    });

    it("says `auto` for a compaction the valve forced, because that is a different fact about the same tokens", async () => {
      const { container } = await mount(answer({ cliff: costly({ trigger: "auto" }) }));
      const trigger = container.querySelector('[data-cliff-cost] [data-fact="trigger"]');
      expect(trigger.textContent).toContain("auto");
      expect(trigger.textContent).toContain("the valve forced it");
      expect(trigger.textContent).not.toContain("he asked for it");
      // ...and the band no longer claims the surface has no token figure to show.
      expect(band(container).textContent).not.toContain("nothing on this surface stands in for");
      expect(band(container).textContent).toContain("neither count is derived from the other");
    });

    it("A GENUINE ZERO IS A NUMBER — a compaction that freed nothing reads as 0 and never as an absence", async () => {
      // `{preTokens: 0, postTokens: 0, freed: 0}` is a real answer the door reports with `in` rather
      // than truthiness, and the view must not undo that with `cost.freed && …`.
      const { container } = await mount(
        answer({ cliff: costly({ preTokens: 0, postTokens: 0, freed: 0 }) }),
      );
      const cost = container.querySelector("[data-cliff-cost]");
      expect(cost.getAttribute("data-cliff-cost")).toBe("present");
      expect(cost.getAttribute("data-cost-why")).toBeNull();
      ["pre", "post", "freed"].forEach((mark) => {
        const f = cost.querySelector(`[data-fact="${mark}"]`);
        expect(f).toBeTruthy();
        expect(f.textContent).toContain("0");
        expect(f.textContent).not.toContain("—");
      });
      // And none of the three absences is printed over the top of a real zero.
      expect(cost.querySelector(".ldgr-cliff__dash")).toBeNull();
      expect(cost.textContent).not.toContain("no token counts");
      expect(cost.textContent).not.toContain("no reason was given");
    });

    it("a door that sends neither field still gets our own sentence — the one case the row leaves with nothing to print", async () => {
      const { container } = await mount(answer({ cliff: CLIFF({ cost: null, costAbsent: null }) }));
      const cost = container.querySelector("[data-cliff-cost]");
      expect(cost.getAttribute("data-cliff-cost")).toBe("absent");
      expect(cost.getAttribute("data-cost-why")).toBe("unexplained");
      expect(cost.textContent).toContain("the record does not carry one, and no reason was given for that either");
    });

    it("shows which conversation compacted and how far back the ledger can even see", async () => {
      const { container } = await mount();
      const b = band(container);
      expect(b.textContent).toContain("7225a2d7-9c41-4f0e-b0a2-1d3f6a2b5c77");
      expect(b.textContent).toContain("systemview-test"); // whose mark it is
      expect(b.textContent).toContain("2026-12-10"); // the retained window
      expect(b.textContent).toContain("3"); // marks in that window
    });

    it("a row below the rule that is NOT grey says why — a re-dial after the compaction is the one way a mortal row crosses it", async () => {
      // `concept:run` entered 50m ago, before the mark, and was reached again 2m ago. The door says
      // `lost: false` and the stream's ordering puts it below the line; both facts are true and the
      // row carries both rather than the surface picking one.
      const { container } = await mount();
      const crossed = rows(container, "touched").find((el) => el.textContent.includes("concept:run"));
      expect(crossed.getAttribute("data-below-cliff")).toBe("true");
      expect(crossed.getAttribute("data-lost")).toBe("false");
      expect(crossed.querySelector(".ldgr-row__rescued").textContent).toContain("re-dialed since");
      expect(crossed.className).not.toContain("ldgr-row--lost");
    });

    it("greys a skill on its open moment even while its run is still open, and says why both are true", async () => {
      const { container } = await mount();
      const open = rows(container, "touched").find((el) => el.textContent.includes("rfc-execution"));
      expect(open.getAttribute("data-lost")).toBe("true");
      expect(open.querySelector(".ldgr-row__open-run")).toBeTruthy(); // the run is still open
      expect(open.textContent).toContain("3/7"); // and its steps still say the list is there
      // A grey row with "run open" on it reads as a contradiction until the surface says it is not.
      const note = container.querySelector('[data-cliff-note="open-skill"]');
      expect(note.textContent).toContain("even while its run is still open");
      expect(note.textContent).toContain("the run record is what resumes");
    });

    it("never greys a held row, and a held row carries no `lost` field to grey it by", async () => {
      // The asymmetry IS the feature: holding is HOW a dial survives a compaction, so a `lost` field
      // on a held row could only ever be false and would invite the question it answers.
      const { container } = await mount();
      rows(container, "held").forEach((el) => {
        expect(el.getAttribute("data-lost")).toBeNull();
        expect(el.className).not.toContain("ldgr-row--lost");
      });
      // And the proof is in the record itself — the expansion prints the door's keys, and there is
      // no such key on a held row to print.
      const row = rows(container, "held")[0];
      fireEvent.click(within(row).getByRole("button"));
      expect([...row.querySelectorAll("[data-field]")].map((el) => el.getAttribute("data-field"))).not.toContain("lost");
      // A reader is entitled to ask why no rule crosses this column, so the column answers.
      expect(group(container, "held").querySelector('[data-note="no-cliff-here"]').textContent).toContain("no");
      expect(group(container, "held").querySelector('[data-note="no-cliff-here"]').textContent).toContain("how");
      // ...while a touched row's record DOES carry it, under the door's own name.
      const t = rows(container, "touched")[0];
      fireEvent.click(within(t).getByRole("button"));
      expect([...t.querySelectorAll("[data-field]")].map((el) => el.getAttribute("data-field"))).toContain("lost");
    });

    it("NO MARK IN THE RETAINED WINDOW IS NOT 'never compacted' — the date the ledger reaches back to is what tells them apart", async () => {
      // 14-day retention: a swept day is gone, so an agent that compacted three weeks ago reads
      // exactly like one that never has. The surface must refuse to flatten that.
      const { container } = await mount(unmarked({ cliff: noMark() }));
      const b = band(container);
      expect(b.getAttribute("data-cliff")).toBe("none-since");
      expect(b.textContent).toContain("2026-12-10");
      expect(b.textContent).toContain("not");
      expect(b.textContent).toContain("never compacted");
      expect(b.textContent).toContain("retention");
      // No mark means no rule and no grey — never a blanket grey, and never a blanket survival.
      expect(rule(container)).toBeNull();
      expect(container.querySelectorAll(".ldgr-row--lost")).toHaveLength(0);
      expect(container.querySelector('[data-count="lost"]').textContent).toContain("0");
    });

    it("no retained day at all says nothing whatever about whether the agent compacted", async () => {
      const { container } = await mount(
        unmarked({
          cliff: noMark({ trackedSince: null }),
          sources: { ...SOURCES, compactions: { dir: "/home/.autobot/logs/calls", reachable: true, absent: true } },
        }),
      );
      const b = band(container);
      expect(b.getAttribute("data-cliff")).toBe("untracked");
      expect(b.textContent).toContain("No ledger day is retained at all");
      expect(b.textContent).toContain("never been written"); // readable, and not there
      expect(b.textContent).toContain("nothing");
      expect(rule(container)).toBeNull();
      // An absent ledger is an ordinary answer, so it is NOT drawn as the failure below.
      expect(b.className).not.toContain("ldgr-cliff--unknown");
      expect(container.querySelector('[data-source="compactions"]').getAttribute("data-state")).toBe("absent");
    });

    it("AN UNREADABLE LEDGER IS NOT A CALM ONE — with no mark to compare against, every row reads `lost: false` and the band is what breaks that silence", async () => {
      // This is the cliff's version of the mistake the three groups already refuse: rendering
      // "unknown" as an answer. The door cannot mark anything, so nothing is grey — and nothing
      // being grey is exactly what must not read as "nothing was lost".
      const { container } = await mount(
        unmarked({
          cliff: noMark({ trackedSince: null }),
          sources: { ...SOURCES, compactions: { dir: "/home/.autobot/logs/calls", reachable: false, absent: false } },
        }),
      );
      const b = band(container);
      expect(b.getAttribute("data-cliff")).toBe("unknown");
      expect(b.textContent).toContain("could not be read");
      expect(b.textContent).toContain("unknown");
      expect(b.textContent).toContain("/home/.autobot/logs/calls");
      expect(rule(container)).toBeNull();
      // And the count refuses to print a zero it cannot stand behind.
      const n = container.querySelector('[data-count="lost"]');
      expect(n.textContent).toContain("—");
      expect(n.textContent).not.toContain("0");
      expect(container.querySelector('[data-source="compactions"]').getAttribute("data-state")).toBe("unreadable");
    });

    it("a door that ships no cliff at all is the same unknown, not a clean conversation", async () => {
      // The hub is a separate process and can be older than the window. A missing `cliff` key must
      // not render as "this agent has not compacted".
      const { container } = await mount(unmarked({ cliff: undefined, sources: { ...SOURCES, compactions: undefined } }));
      expect(band(container).getAttribute("data-cliff")).toBe("unknown");
      expect(container.querySelector('[data-count="lost"]').textContent).toContain("—");
      expect(rule(container)).toBeNull();
    });

    it("a cliff older than every row in the window rules off at the BOTTOM rather than pretending there is nothing to draw", async () => {
      // Narrowing to "1h" can put the mark out of reach of every row. The honest drawing is the line
      // below the last row, which says the mark is there and caught nothing in THIS window.
      const { container } = await mount(unmarked({ cliff: CLIFF({ at: NOW - 90 * MIN, agoMs: 90 * MIN }) }));
      const items = [...container.querySelectorAll('[data-group="touched"] .ldgr-rows > *')];
      expect(items[items.length - 1].getAttribute("data-rule")).toBe("cliff");
      expect(rule(container).textContent).toContain("every row in this window entered after it");
      expect(band(container).textContent).toContain("nothing in this window is grey");
      expect(container.querySelectorAll(".ldgr-row--lost")).toHaveLength(0);
    });

    it("with no agent selected the grey crosses agents, and the band says so rather than letting the rows imply otherwise", async () => {
      const { container } = await mount(
        answer({ agent: null, cliff: CLIFF({ agent: "systemlynx" }) }),
        { agent: null },
      );
      const note = container.querySelector('[data-cliff-note="every-agent"]');
      expect(note.textContent).toContain("any");
      expect(note.textContent).toContain("need not match");
      expect(band(container).textContent).toContain("systemlynx"); // whose mark it actually was
    });

    it("the cliff moves on the next read with no other write — a compaction is something that happened to the agent, not something this surface does", async () => {
      const before = unmarked({ cliff: noMark() });
      const after = answer();
      let current = before;
      mockAgent = hub(() => Promise.resolve(current));
      const { container, getByText } = render(<LoadedLedger agent="systemview-test" />);
      await waitFor(() => expect(container.querySelector("[data-cliff]")).toBeTruthy());
      expect(container.querySelector("[data-cliff]").getAttribute("data-cliff")).toBe("none-since");

      current = after; // the agent's session compacted; nothing in the window did anything
      fireEvent.click(getByText("re-read"));
      await waitFor(() => expect(container.querySelector("[data-cliff]").getAttribute("data-cliff")).toBe("marked"));
      expect(container.querySelectorAll(".ldgr-row--lost")).toHaveLength(1);
      expect(mockAgent.concepts).not.toHaveBeenCalled();
      expect(mockAgent.board).not.toHaveBeenCalled();
    });
  });
});
