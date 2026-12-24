import { buildLifelines, buildScale, dur, sourceState, FLOOR_MS } from "./lifelines";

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
  },
  score: null,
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
