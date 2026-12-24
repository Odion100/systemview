import { buildLifelines, buildScale, cliffCost, cliffState, dur, sourceState, tokens, FLOOR_MS } from "./lifelines";

// THE ARITHMETIC THIS SURFACE ADDS, AND NOTHING THE DOOR ALREADY GUARANTEES. `api/loadedRows.test.js`
// has already pinned the record reading — one group per concept, the refresh, the torn count, the
// three reachabilities, the absence of a score in the payload. What is only true HERE is the shape
// the rows are turned into: the span each row occupies on a shared duration axis, the scale that
// places twenty days beside ninety seconds without one of them vanishing, and the fact that skills
// and concepts land in ONE band because claim 3 says the skill row stands beside its concepts.

const MIN = 60000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const NOW = 1798150000000;

const payload = (over = {}) => ({
  agent: "systemview-test",
  now: NOW,
  held: [],
  touched: [],
  skills: [],
  counts: { held: 0, touched: 0, skills: 0, alsoHeld: 0, tornDialLines: 0 },
  sources: {
    holds: { file: "/h/concept-holds.json", reachable: true, absent: false },
    dials: { file: "/h/concept-usage.jsonl", reachable: true, absent: false, torn: 0 },
    runs: { dir: "/h/worklists", reachable: true, absent: false },
    compactions: { dir: "/h/logs", reachable: true, absent: false },
  },
  score: null,
  ...over,
});

// A compaction row as autobot G-119 now ships it: the event's two positions, their difference, and
// which side asked for the compaction.
const costed = (over = {}) => ({ preTokens: 164231, postTokens: 18044, freed: 146187, trigger: "manual", ...over });

const cliffAt = (at, over = {}) => ({
  at,
  session: "7225a2d7-0000",
  agent: "systemview-test",
  agoMs: at === null ? null : NOW - at,
  count: at === null ? 0 : 34,
  trackedSince: "2026-12-10",
  // The default row here is the ABSENT one — a compaction whose counts did not come, carrying the
  // door's own sentence about why. `cost: costed()` is the other half and is passed per test.
  cost: null,
  costAbsent: "this compaction row carries no token counts — it predates autobot G-119's fix, or its event arrived without them",
  ...over,
});

const held = (id, over = {}) => ({
  kind: "concept",
  id,
  scope: "system",
  address: `concept:${id}`,
  run: "rmy20ix5h00",
  by: "systemview-test",
  heldAt: NOW - 30 * MIN,
  heldForMs: 30 * MIN,
  ...over,
});

const touched = (id, over = {}) => ({
  kind: "concept",
  id,
  scope: "system",
  address: `concept:${id}`,
  by: "systemview-test",
  how: ["lookup", "traverse"],
  at: NOW - MIN,
  firstAt: NOW - 5 * MIN,
  dials: 2,
  ageMs: MIN,
  refreshed: true,
  ...over,
});

const skill = (name, over = {}) => ({
  kind: "skill",
  name,
  source: `skill:${name}`,
  run: `run-${name}`,
  by: "systemview-test",
  session: "session:systemview-test:abc",
  openedAt: NOW - 20 * MIN,
  updatedAt: NOW - 2 * MIN,
  ageMs: 20 * MIN,
  done: 2,
  total: 3,
  open: true,
  ...over,
});

describe("the duration axis", () => {
  it("places NOW at the right edge and the oldest row to its left, on a log scale that survives four orders of magnitude", () => {
    const s = buildScale([90 * 1000, 20 * DAY]);
    expect(s.pos(0)).toBe(1);
    expect(s.pos(90 * 1000)).toBeLessThan(1);
    expect(s.pos(20 * DAY)).toBeLessThan(s.pos(90 * 1000));
    // THE WHOLE REASON THE DEFAULT IS LOG: on a linear axis the ninety-second row would be pinned
    // inside a fraction of a percent of the right edge by the twenty-day one, which is true and
    // unreadable. It has to keep real room.
    expect(1 - s.pos(90 * 1000)).toBeGreaterThan(0.15);
    const lin = buildScale([90 * 1000, 20 * DAY], { mode: "linear" });
    expect(1 - lin.pos(90 * 1000)).toBeLessThan(0.01);
  });

  it("draws only the ticks inside its own range, so the ruler never claims a span the rows do not reach", () => {
    const small = buildScale([4 * MIN]);
    expect(small.ticks.map((t) => t.label)).toContain("1m");
    expect(small.ticks.map((t) => t.label)).not.toContain("1d");
    expect(buildScale([20 * DAY]).ticks.map((t) => t.label)).toContain("1w");
  });

  it("holds its shape with no rows at all — the lopsided day is the normal day and an empty band still gets a ruler", () => {
    const s = buildScale([]);
    expect(s.span).toBeGreaterThanOrEqual(FLOOR_MS * 10);
    expect(s.ticks.length).toBeGreaterThan(0);
    expect(s.pos(0)).toBe(1);
  });

  it("clamps rather than overflowing — nothing can be placed outside the lane by a bad timestamp", () => {
    const s = buildScale([MIN]);
    expect(s.pos(400 * DAY)).toBeGreaterThanOrEqual(0);
    expect(s.pos(-5)).toBe(1);
    expect(s.pos(NaN)).toBe(1);
  });
});

describe("the lifelines", () => {
  it("puts SKILLS IN THE TOUCHED BAND BESIDE THE CONCEPTS — claim 3's 'stands beside', not a third list", () => {
    const m = buildLifelines(payload({ touched: [touched("run")], skills: [skill("gap-processing")] }));
    expect(m.touched.map((r) => r.kind).sort()).toEqual(["concept", "skill"]);
    expect(m.held).toEqual([]);
    // and they are measured against the same ruler, which is what makes them comparable at all
    expect(m.ages).toEqual(expect.arrayContaining([5 * MIN, 20 * MIN]));
  });

  it("gives a refreshed row a JOINT at its latest dial and an unrefreshed one none — the refresh fact, drawn", () => {
    const a = buildLifelines(payload({ touched: [touched("run")] })).touched[0];
    expect(a.enteredAt).toBe(NOW - 5 * MIN);
    expect(a.markAt).toBe(NOW - MIN);
    expect(a.refreshed).toBe(true);

    const b = buildLifelines(payload({ touched: [touched("once", { firstAt: NOW - MIN, at: NOW - MIN, dials: 1, refreshed: false })] }))
      .touched[0];
    expect(b.markAt).toBeNull();
  });

  it("runs an OPEN lifeline to now and stops a CLOSED one at its last write — a closed run is not still being walked", () => {
    const m = buildLifelines(payload({ skills: [skill("open-one"), skill("shut-one", { open: false, run: "run-shut" })] }));
    const open = m.touched.find((r) => r.name === "open-one");
    const shut = m.touched.find((r) => r.name === "shut-one");
    expect(open.endsAt).toBe(NOW);
    expect(open.openEnded).toBe(true);
    expect(shut.endsAt).toBe(NOW - 2 * MIN);
    expect(shut.openEnded).toBe(false);
  });

  it("holds run open-ended too — a held concept is present for as long as its run is open", () => {
    const h = buildLifelines(payload({ held: [held("claim")] })).held[0];
    expect(h.openEnded).toBe(true);
    expect(h.endsAt).toBe(NOW);
    expect(h.enteredAt).toBe(NOW - 30 * MIN);
  });

  it("keeps a row whose record carries NO timestamp, marked undated and off the axis rather than parked at zero", () => {
    const m = buildLifelines(payload({ held: [held("timeless", { heldAt: null, heldForMs: null })] }));
    expect(m.held[0].undated).toBe(true);
    expect(m.held[0].enteredAt).toBeNull();
    expect(m.ages).toEqual([]);
  });

  it("filters the touched band by kind and reorders by entry or last write, without touching the held band", () => {
    const p = payload({
      held: [held("claim")],
      touched: [touched("run")],
      skills: [skill("s", { openedAt: NOW - HOUR, updatedAt: NOW - 10000 })],
    });
    expect(buildLifelines(p, { kinds: new Set(["skill"]) }).touched.map((r) => r.kind)).toEqual(["skill"]);
    expect(buildLifelines(p, { kinds: new Set(["concept"]) }).touched.map((r) => r.kind)).toEqual(["concept"]);
    expect(buildLifelines(p, { kinds: new Set(["concept"]) }).held.length).toBe(1);
    // by entry, the concept touched 5m ago is newer than the run opened an hour ago
    expect(buildLifelines(p, { sort: "entered" }).touched.map((r) => r.name)).toEqual(["run", "s"]);
    // by last write, the run was written 10s ago and the concept dialed a minute ago — the orders
    // genuinely differ, which is the only reason the toggle is worth having
    expect(buildLifelines(p, { sort: "latest" }).touched.map((r) => r.name)).toEqual(["s", "run"]);
  });

  it("prints the door's OWN arithmetic rather than recomputing it, so the surface cannot disagree with its data", () => {
    const h = buildLifelines(payload({ held: [held("claim", { heldForMs: 7 * MIN })] })).held[0];
    expect(h.facts.find((f) => f.label === "held for").value).toBe("7m");
    const t = buildLifelines(payload({ touched: [touched("run", { ageMs: 90 * 1000 })] })).touched[0];
    expect(t.facts.find((f) => f.label === "since latest").value).toBe("1m 30s");
  });

  it("carries NO field, fact or flag that judges a row — the bound, checked on the shape this folder produces", () => {
    const m = buildLifelines(payload({ held: [held("claim")], touched: [touched("run")], skills: [skill("s")] }));
    for (const row of [...m.held, ...m.touched]) {
      for (const k of Object.keys(row)) expect(k).not.toMatch(/stale|score|\bfresh\b|decay|health|warn/i);
      for (const f of row.facts) expect(`${f.label} ${f.value}`).not.toMatch(/stale|\bfresh\b|score|expired|healthy/i);
    }
  });
});

// ── THE CUT ────────────────────────────────────────────────────────────────────────────────────
// `c-the-cliff-greys-the-cost`, and the arithmetic half of it: the cliff is a MOMENT and in this
// variation a moment is a POSITION, so what has to be true here is that the cut lands on the same
// ruler the bars land on and that the ruler is stretched to reach it.
describe("the cut on the axis", () => {
  it("places the cliff with the SAME function that places the bars, so the line and the lengths agree", () => {
    const m = buildLifelines(payload({ touched: [touched("run")], cliff: cliffAt(NOW - 14 * MIN) }));
    expect(m.cliffAge).toBe(14 * MIN);
    // the cut sits left of a row dialed a minute ago and right of a row entered an hour ago
    expect(m.scale.pos(m.cliffAge)).toBeLessThan(m.scale.pos(MIN));
    expect(m.scale.pos(m.cliffAge)).toBeGreaterThan(m.scale.pos(HOUR));
  });

  it("STRETCHES THE RULER TO REACH THE CUT — a compaction older than every row must not clamp onto the frame's edge", () => {
    // Every row is minutes old and the compaction is twelve days back. Clamped, the line would land
    // at 0 and rows genuinely BEHIND it would draw in front of it — the one lie this picture can
    // tell. So the cliff's age travels in `ages` and the axis covers it.
    const m = buildLifelines(payload({ touched: [touched("run")], cliff: cliffAt(NOW - 12 * DAY) }));
    expect(m.ages).toEqual(expect.arrayContaining([12 * DAY]));
    expect(m.rowAges).not.toEqual(expect.arrayContaining([12 * DAY]));
    expect(m.scale.pos(m.cliffAge)).toBeGreaterThan(0);
    expect(m.scale.span).toBeGreaterThan(12 * DAY);
  });

  it("adds nothing to the ruler when there is no cut, so the rows keep the frame they had", () => {
    const none = buildLifelines(payload({ touched: [touched("run")], cliff: cliffAt(null) }));
    expect(none.cliffAge).toBeNull();
    expect(none.ages).toEqual(none.rowAges);
  });
});

describe("what the cut marks", () => {
  it("carries the door's OWN `lost` through and never recomputes it from the cliff", () => {
    // The door marked the skill and not the concept. If this file re-derived `lost` from
    // `cliff.at`, the concept — opened before the cut and re-dialed after it — would be marked here
    // and the surface would be disagreeing with its own data.
    const m = buildLifelines(
      payload({
        touched: [touched("run", { lost: false })],
        skills: [skill("gap-processing", { lost: true })],
        cliff: cliffAt(NOW - 3 * MIN),
      }),
    );
    expect(m.touched.find((r) => r.kind === "concept").lost).toBe(false);
    expect(m.touched.find((r) => r.kind === "skill").lost).toBe(true);
  });

  it("GREYS A SKILL WHOSE RUN IS STILL OPEN — the run record resumes, the skill's prose was in the summary", () => {
    const s = buildLifelines(
      payload({ skills: [skill("rfc-execution", { lost: true, open: true, done: 3, total: 7 })], cliff: cliffAt(NOW - 3 * MIN) }),
    ).touched[0];
    expect(s.lost).toBe(true);
    // and the record's own facts are untouched by it — the steps are still on disk
    expect(s.open).toBe(true);
    expect(s.done).toBe(3);
    expect(s.total).toBe(7);
    expect(s.openEnded).toBe(true);
  });

  it("gives a HELD ROW NO `lost` FIELD AT ALL — holding is how a dial survives a compaction", () => {
    // The door does not ship `lost` on a held record at all, and with a cut present the row still
    // must not grow one here.
    const m = buildLifelines(payload({ held: [held("claim")], touched: [touched("run", { lost: true })], cliff: cliffAt(NOW - 3 * MIN) }));
    // not false — ABSENT. A field whose only possible value is false invites the question it answers.
    expect("lost" in m.held[0]).toBe(false);
    expect(m.held[0].facts.map((f) => f.label)).not.toContain("lost");
    expect(m.touched[0].lost).toBe(true);
  });

  it("distinguishes NOT LOST from NOT REPORTED — a payload with no mark must not render as a payload that said no", () => {
    const silent = buildLifelines(payload({ touched: [touched("run")], skills: [skill("s")] }));
    expect(silent.touched.every((r) => r.lost === null)).toBe(true);
    expect(silent.touched[0].facts.find((f) => f.label === "lost").value).toBe("—");

    const answered = buildLifelines(payload({ touched: [touched("run", { lost: false })], cliff: cliffAt(NOW - 3 * MIN) }));
    expect(answered.touched[0].lost).toBe(false);
    expect(answered.touched[0].facts.find((f) => f.label === "lost").value).toBe("no");
  });
});

describe("the re-dial list", () => {
  it("filters to the rows the door MARKED, strictly — an unmarked row is not swept in by an absent field", () => {
    const p = payload({
      held: [held("claim")],
      touched: [touched("kept", { lost: false }), touched("gone", { lost: true })],
      skills: [skill("unmarked")],
      cliff: cliffAt(NOW - 3 * MIN),
    });
    const only = buildLifelines(p, { lostOnly: true });
    expect(only.touched.map((r) => r.name)).toEqual(["gone"]);
    // the held band is not a thing the cut filters, because the cut does not mark it
    expect(only.held.length).toBe(1);
    expect(buildLifelines(p).touched.length).toBe(3);
  });
});

describe("the cliff's own five answers", () => {
  it("are five different things and never collapse into each other", () => {
    expect(cliffState(cliffAt(NOW - MIN), { reachable: true }).state).toBe("cut");
    expect(cliffState(cliffAt(null), { reachable: true }).state).toBe("none");
    expect(cliffState(cliffAt(null, { trackedSince: null }), { reachable: true }).state).toBe("untracked");
    expect(cliffState(cliffAt(null), { reachable: false }).state).toBe("unreadable");
    expect(cliffState(null, { reachable: true }).state).toBe("unknown");

    const words = [
      cliffState(cliffAt(NOW - MIN), { reachable: true }),
      cliffState(cliffAt(null), { reachable: true }),
      cliffState(cliffAt(null, { trackedSince: null }), { reachable: true }),
      cliffState(cliffAt(null), { reachable: false }),
      cliffState(null, undefined),
    ].map((s) => s.word);
    expect(new Set(words).size).toBe(5);
  });

  it("will not read an UNREADABLE ledger as 'no compaction' — the ungreyed rows mean nothing there", () => {
    const s = cliffState(cliffAt(null), { dir: "/h/logs", reachable: false });
    expect(s.state).toBe("unreadable");
    expect(s.note).toMatch(/not unmarked for a reason|could not be read/);
  });

  it("holds the 14-day retention open: NONE means none SINCE a date, and the date is what makes it readable", () => {
    const s = cliffState(cliffAt(null, { trackedSince: "2026-12-10" }), { reachable: true });
    expect(s.state).toBe("none");
    expect(s.note).toMatch(/not the same statement as never/i);
    // and with no day on disk at all it is not even that — there is no window to have compacted in
    expect(cliffState(cliffAt(null, { trackedSince: null }), { reachable: true }).state).toBe("untracked");
  });
});


// ── WHAT THE COMPACTION COST ───────────────────────────────────────────────────────────────────
// The door used to ship `cost: null` always and the surface said so unconditionally, which is how a
// green suite hid a false sentence: no fixture here HAD a cost, so nothing could notice there was no
// branch for one. Autobot G-119 shipped the counts; these fixtures are the ones that were missing.
describe("what the compaction cost", () => {
  it("reads the three counts and the trigger as RECORDED, keeping freed beside its own two inputs", () => {
    const k = cliffCost(cliffAt(NOW - MIN, { cost: costed(), costAbsent: null }));
    expect(k.state).toBe("recorded");
    expect(k.pre).toBe(164231);
    expect(k.post).toBe(18044);
    expect(k.freed).toBe(146187);
    // the subtraction is checkable because all three travel — this is the property the view keeps
    expect(k.pre - k.post).toBe(k.freed);
    expect(k.adds).toBe(true);
    expect(k.trigger).toBe("manual");
    expect(k.triggerKnown).toBe(true);
  });

  it("A GENUINE ZERO IS A NUMBER — a compaction that freed nothing is an answer, never an absence", () => {
    // The door reads these fields with `in` for exactly this reason. Anything on this path testing
    // truthiness would turn the real answer "0" into the false sentence "not recorded".
    const k = cliffCost(cliffAt(NOW - MIN, { cost: { preTokens: 0, postTokens: 0, freed: 0, trigger: "auto" }, costAbsent: null }));
    expect(k.state).toBe("recorded");
    expect(k.pre).toBe(0);
    expect(k.post).toBe(0);
    expect(k.freed).toBe(0);
    expect(k.trigger).toBe("auto");
    expect(tokens(k.freed)).toBe("0");
  });

  it("keeps the TRIGGER as its own fact, and carries a word it does not recognise through rather than dropping it", () => {
    expect(cliffCost(cliffAt(NOW, { cost: costed({ trigger: "auto" }) })).trigger).toBe("auto");
    const odd = cliffCost(cliffAt(NOW, { cost: costed({ trigger: "forced-by-hook" }) }));
    expect(odd.trigger).toBe("forced-by-hook");
    expect(odd.triggerKnown).toBe(false);
    // and a row with the counts and no trigger is recorded WITHOUT inventing one
    const none = cliffCost(cliffAt(NOW, { cost: { preTokens: 10, postTokens: 4, freed: 6 } }));
    expect(none.state).toBe("recorded");
    expect(none.trigger).toBeNull();
  });

  it("reports a row that disagrees with its OWN subtraction instead of correcting it", () => {
    const k = cliffCost(cliffAt(NOW, { cost: costed({ freed: 999 }) }));
    expect(k.state).toBe("recorded");
    expect(k.freed).toBe(999);
    expect(k.adds).toBe(false);
    // the inputs are untouched — this file does not hold a second opinion on a door's answer
    expect(k.pre).toBe(164231);
    expect(k.post).toBe(18044);
    // and with a field missing there is nothing to check, which is not the same as checking false
    expect(cliffCost(cliffAt(NOW, { cost: { preTokens: 10, postTokens: 4 } })).adds).toBeNull();
  });

  it("states ABSENT WITH THE DOOR'S OWN REASON — the absence is now a property of the row, not of the record", () => {
    const k = cliffCost(cliffAt(NOW - MIN));
    expect(k.state).toBe("absent");
    expect(k.reason).toContain("predates autobot G-119's fix");
    expect(k.reason).toContain("arrived without them");
    expect(k.pre).toBeNull();
    expect(k.freed).toBeNull();
  });

  it("separates SILENT from absent — a door that sends neither field said nothing, and did not say why", () => {
    const k = cliffCost(cliffAt(NOW - MIN, { cost: null, costAbsent: null }));
    expect(k.state).toBe("silent");
    expect(k.reason).toBeNull();
    // ...and a cliff that never came at all reads the same way rather than throwing
    expect(cliffCost(null).state).toBe("silent");
    expect(cliffCost(undefined).state).toBe("silent");
  });

  it("is a question the five cliff STATES do not answer — the cost travels beside the state, not inside it", () => {
    // `cliffState` says whether a cut is drawn; it has never read the cost and must not start.
    expect(cliffState(cliffAt(NOW - MIN, { cost: costed() }), { reachable: true }).state).toBe("cut");
    expect(cliffState(cliffAt(NOW - MIN, { cost: null }), { reachable: true }).state).toBe("cut");
  });
});

describe("token counts print as themselves", () => {
  it("groups the digits, keeps a genuine zero, and prints a missing field as the same dash the rows use", () => {
    expect(tokens(164231)).toBe("164,231");
    expect(tokens(18044)).toBe("18,044");
    expect(tokens(0)).toBe("0");
    expect(tokens(999)).toBe("999");
    expect(tokens(1000)).toBe("1,000");
    expect(tokens(null)).toBe("—");
    expect(tokens(undefined)).toBe("—");
    // never rounded into a word — the whole point of the three numbers is that they add up
    expect(tokens(146187)).not.toMatch(/k/i);
  });
});

describe("durations print as themselves", () => {
  it("never rounds a fact into a word", () => {
    expect(dur(0)).toBe("0s");
    expect(dur(45 * 1000)).toBe("45s");
    expect(dur(4 * MIN + 12000)).toBe("4m 12s");
    expect(dur(3 * HOUR)).toBe("3h");
    expect(dur(20 * DAY + 4 * HOUR)).toBe("20d 4h");
    expect(dur(null)).toBe("—");
    expect(dur(undefined)).toBe("—");
  });
});

describe("a record's three answers", () => {
  it("are three different things and never collapse into each other", () => {
    expect(sourceState({ reachable: false, absent: false }).state).toBe("unreadable");
    expect(sourceState({ reachable: true, absent: true }).state).toBe("empty");
    expect(sourceState({ reachable: true, absent: false }).state).toBe("ok");
    expect(sourceState(undefined).state).toBe("unknown");
    // four states, four distinct words — a surface that cannot say which record it lost is lying
    // about the other two
    const words = [{ reachable: false }, { reachable: true, absent: true }, { reachable: true, absent: false }, undefined].map(
      (s) => sourceState(s).word,
    );
    expect(new Set(words).size).toBe(4);
  });
});
