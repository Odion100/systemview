// RFC-097 slice 2 — the loaded rows' data door. The checks are about the four ways a reader of
// three independent records can be wrong in a way nothing downstream would notice: reporting an
// unreadable record as an empty one, showing a concept in both layers at once, deriving an age from
// the wrong timestamp, and smuggling in a staleness score the RFC forbade.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const load = () => {
  delete require.cache[require.resolve("./loadedRows")];
  return require("./loadedRows");
};

// A whole scratch world: a holds file, a dial log, a worklists directory. Pinned by env so the
// live store is never touched and never read — a test that falls through to ~/.autobot would pass
// or fail on whatever this machine happened to be doing.
const withWorld = ({ holds, dials, runs = {}, ledger, compaction, agents }, fn) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "loaded-rows-"));
  const ctx = path.join(dir, "context");
  const wl = path.join(dir, "worklists");
  const logs = path.join(dir, "logs");
  const agentsDir = path.join(dir, "agents");
  fs.mkdirSync(ctx);
  fs.mkdirSync(wl);
  // The window halves — the global thresholds file and the agent defs directory. Left undefined
  // they stay ABSENT in the scratch world, and the env is pinned regardless so no test ever reads
  // the live machine's compaction settings and passes on whatever this box is configured to do.
  if (compaction !== undefined)
    fs.writeFileSync(path.join(dir, "compaction.json"), typeof compaction === "string" ? compaction : JSON.stringify(compaction));
  if (agents !== undefined) {
    fs.mkdirSync(agentsDir);
    for (const [name, body] of Object.entries(agents))
      fs.writeFileSync(path.join(agentsDir, name), typeof body === "string" ? body : JSON.stringify(body));
  }
  // `ledger: undefined` leaves the directory ABSENT, which is a different world from an empty one
  // and is exactly what one of the checks below is about.
  if (ledger !== undefined) {
    fs.mkdirSync(logs);
    for (const [name, body] of Object.entries(ledger)) fs.writeFileSync(path.join(logs, name), body);
  }
  if (holds !== undefined) fs.writeFileSync(path.join(ctx, "concept-holds.json"), typeof holds === "string" ? holds : JSON.stringify(holds));
  if (dials !== undefined) fs.writeFileSync(path.join(ctx, "concept-usage.jsonl"), dials);
  for (const [name, body] of Object.entries(runs)) {
    fs.writeFileSync(path.join(wl, name), typeof body === "string" ? body : JSON.stringify(body));
  }
  const prev = {
    AUTOBOT_HOLDS: process.env.AUTOBOT_HOLDS,
    AUTOBOT_DIALS: process.env.AUTOBOT_DIALS,
    AUTOBOT_WORKLISTS_DIR: process.env.AUTOBOT_WORKLISTS_DIR,
    AUTOBOT_LEDGER_DIR: process.env.AUTOBOT_LEDGER_DIR,
    AUTOBOT_COMPACTION: process.env.AUTOBOT_COMPACTION,
    AUTOBOT_AGENTS_DIR: process.env.AUTOBOT_AGENTS_DIR,
  };
  process.env.AUTOBOT_HOLDS = path.join(ctx, "concept-holds.json");
  process.env.AUTOBOT_DIALS = path.join(ctx, "concept-usage.jsonl");
  process.env.AUTOBOT_WORKLISTS_DIR = wl;
  process.env.AUTOBOT_LEDGER_DIR = logs;
  process.env.AUTOBOT_COMPACTION = path.join(dir, "compaction.json");
  process.env.AUTOBOT_AGENTS_DIR = agentsDir;
  try {
    return fn(load());
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

const NOW = 1798150000000;
const MIN = 60000;

const DIALS = [
  JSON.stringify({ id: "run", scope: "system", ts: NOW - 5 * MIN, by: "systemview-test", how: "lookup" }),
  JSON.stringify({ id: "claim", scope: "system", ts: NOW - 4 * MIN, by: "systemview-test", how: "search" }),
  JSON.stringify({ id: "run", scope: "system", ts: NOW - 1 * MIN, by: "systemview-test", how: "traverse" }),
  JSON.stringify({ id: "client", scope: "project:systemlynx", ts: NOW - 2 * MIN, by: "systemlynx", how: "lookup" }),
  "{not json at all",
  "",
].join("\n");

const HOLDS = { holds: [{ id: "claim", scope: "system", run: "rmy20ix5h00", by: "systemview-test", heldAt: NOW - 30 * MIN }] };

// `r` + base36 ms + a two-char sequence, exactly as autobot's newRunId mints it.
const runName = (ms) => `run-r${ms.toString(36)}aa.json`;
const SKILL_RUN = runName(NOW - 20 * MIN);

const RUNS = {
  [SKILL_RUN]: {
    owner: "run:x",
    source: "skill:gap-processing",
    session: "session:systemview-test:abc-123",
    updatedAt: NOW - 2 * MIN,
    items: [{ state: "done" }, { state: "done" }, { state: "active" }],
  },
  [runName(NOW - 90 * MIN)]: {
    source: "assignment:something-else",
    session: "session:systemview-test:abc-123",
    items: [{ state: "pending" }],
  },
  [runName(NOW - 10 * MIN)]: {
    source: "skill:report-authoring",
    session: "session:systemlynx:def-456",
    items: [],
  },
  "session-systemview-test-abc-123.json": { owner: "session", items: [] },
};

test("HELD AND TOUCHED ARE THE SAME CONTEXT WITH OPPOSITE FAILURE MODES — so a concept sits in ONE group, never both, or the two layers read as additive", () => {
  withWorld({ holds: HOLDS, dials: DIALS, runs: RUNS }, ({ loadedRows }) => {
    const r = loadedRows({ agent: "systemview-test", now: NOW });
    assert.deepStrictEqual(r.held.map((x) => x.id), ["claim"]);
    // `claim` was dialed AND is held — it rows as held only, and the subtraction is reported
    assert.ok(!r.touched.some((x) => x.id === "claim"), "a held concept must not also row as touched");
    assert.strictEqual(r.counts.alsoHeld, 1, "the count says how many touched rows the held set absorbed");
    assert.deepStrictEqual(r.touched.map((x) => x.id), ["run"]);
  });
});

test("WEIGHT IS DERIVED FROM as[] — THE RECORD NESTS IT PER VIA, AND THE ROW FIGURE IS THE HEAVIEST AUTHORED CLAIM. The door used to read a top-level field the record never writes (autobot's G-155 correction named that exact null-forever shape, and it was real, here)", () => {
  const holds = {
    holds: [
      // The real shape: `as[].weight`, conditionally spread by the collector (weight !== 1).
      {
        id: "heavy", scope: "system", run: "r1", by: "systemview-test", heldAt: NOW - 30 * MIN,
        as: [
          { via: "gap:G-1", relationship: "r", weight: 3 },
          { via: "rfc:RFC-1", relationship: "r" }, // unweighted sibling defaults to 1 inside the max
        ],
      },
      // No via authored a weight → the record said nothing → null, never a synthesized 1.
      { id: "plain", scope: "system", run: "r1", by: "systemview-test", heldAt: NOW - 30 * MIN, as: [{ via: "gap:G-1", relationship: "r" }] },
      // A SOLE sub-unit author reaches the row — the max(1,…) floor would have eaten it, and every
      // weight this suite asserted used to sit above 1, which is exactly how a floor hides under green.
      { id: "slow", scope: "system", run: "r1", by: "systemview-test", heldAt: NOW - 30 * MIN, as: [{ via: "gap:G-1", relationship: "r", weight: 0.5 }] },
      // …but a WEIGHTLESS author asserts the default, so 0.5 beside one reads 1 — max across authors
      // stands ("if one author says it rots fast, it rots fast"), without a phantom author seeded in.
      { id: "slowAndBare", scope: "system", run: "r1", by: "systemview-test", heldAt: NOW - 30 * MIN, as: [{ via: "gap:G-1", relationship: "r", weight: 0.5 }, { via: "rfc:RFC-1", relationship: "r" }] },
      // A legacy top-level figure is still honored if one ever appears…
      { id: "legacy", scope: "system", run: "r1", by: "systemview-test", heldAt: NOW - 30 * MIN, weight: 2 },
      // …and torn/zero values at either level stay "said nothing".
      { id: "torn", scope: "system", run: "r1", by: "systemview-test", heldAt: NOW - 30 * MIN, weight: "fast", as: [{ via: "g", relationship: "r", weight: "slow" }] },
      { id: "zero", scope: "system", run: "r1", by: "systemview-test", heldAt: NOW - 30 * MIN, weight: 0, as: [{ via: "g", relationship: "r", weight: 0 }] },
    ],
  };
  withWorld({ holds, dials: "", runs: {} }, ({ loadedRows }) => {
    const r = loadedRows({ agent: "systemview-test", now: NOW });
    const by = Object.fromEntries(r.held.map((x) => [x.id, x.weight]));
    // Mirrors concepts.cjs post-23d538b — max across authors, NO floor; band is the parse's [0.1,10].
    assert.strictEqual(by.heavy, 3);
    assert.strictEqual(by.legacy, 2);
    assert.strictEqual(by.slow, 0.5, "a sole sub-unit author must reach the row — the floor ate this");
    assert.strictEqual(by.slowAndBare, 1, "a weightless author asserts the default; max stands");
    // Absent, torn and zero all ship NULL — the row said nothing usable, and null is "said
    // nothing", which the window renders as the identity rather than as a fact to print.
    assert.strictEqual(by.plain, null);
    assert.strictEqual(by.torn, null);
    assert.strictEqual(by.zero, null);
  });
});

test("a re-dial REFRESHES a row rather than adding one — and the row says it was refreshed, which is one of the four raw facts the decision names", () => {
  withWorld({ holds: HOLDS, dials: DIALS, runs: RUNS }, ({ loadedRows }) => {
    const row = loadedRows({ agent: "systemview-test", now: NOW }).touched.find((x) => x.id === "run");
    assert.strictEqual(row.dials, 2);
    assert.strictEqual(row.refreshed, true);
    assert.strictEqual(row.firstAt, NOW - 5 * MIN, "the first touch survives");
    assert.strictEqual(row.at, NOW - 1 * MIN, "and the latest is what the age is measured from");
    assert.strictEqual(row.ageMs, 1 * MIN);
    assert.deepStrictEqual(row.how.sort(), ["lookup", "traverse"], "HOW it was reached, both ways, not just the last");
    assert.strictEqual(row.address, "concept:run", "a system address has no scope segment");
  });
});

test("A SKILL ROWS BESIDE THE CONCEPTS, off the RUNS — the record RFC-097's Terms promised and the dial log could never carry", () => {
  withWorld({ holds: HOLDS, dials: DIALS, runs: RUNS }, ({ loadedRows }) => {
    const r = loadedRows({ agent: "systemview-test", now: NOW });
    assert.deepStrictEqual(r.skills.map((s) => s.name), ["gap-processing"], "only skill: sources, and only this agent's");
    const s = r.skills[0];
    assert.strictEqual(s.done, 2);
    assert.strictEqual(s.total, 3);
    assert.strictEqual(s.open, true, "a run still being walked is a procedure still being followed");
    assert.strictEqual(s.by, "systemview-test", "the agent comes off the session field, not off the owner");
  });
});

test("AN ABANDONED RUN SAYS SO — `open` alone called a 22-day-old abandoned run 'still being walked'", () => {
  const runs = {
    [runName(NOW - 5 * MIN)]: {
      source: "skill:left-where-it-stopped",
      session: "session:systemview-test:abc-123",
      items: [{ state: "done" }, { state: "pending" }],
      status: { ts: NOW - 4 * MIN, text: "abandoned — waiting on his word", tone: "note" },
    },
    [runName(NOW - 6 * MIN)]: {
      source: "skill:genuinely-walking",
      session: "session:systemview-test:abc-123",
      items: [{ state: "active" }],
      status: { ts: NOW - 4 * MIN, text: "not abandoned, just slow", tone: "note" },
    },
  };
  withWorld({ holds: HOLDS, dials: DIALS, runs }, ({ loadedRows }) => {
    const by = Object.fromEntries(loadedRows({ agent: "systemview-test", now: NOW }).skills.map((s) => [s.name, s]));
    assert.strictEqual(by["left-where-it-stopped"].abandoned, true, "the declaration's own grammar — the status STARTS with the word");
    assert.strictEqual(by["left-where-it-stopped"].open, true, "open stays the raw not-all-done fact; the surface chooses the honest word");
    assert.strictEqual(by["genuinely-walking"].abandoned, false, "a mention mid-sentence is not a declaration");
  });
});

// ── G-159 — a run is born and closed at a POSITION, and the door derives it raw ────────────────
test("A SKILL RUN'S BIRTH AND CLOSE POSITIONS ride the row, derived from raw tokens/window — the stored pct is never read", () => {
  const stamped = {
    [runName(NOW - 5 * MIN)]: {
      source: "skill:born-mid-window",
      session: "session:systemview-test:abc-123",
      items: [{ state: "done" }],
      // pct deliberately WRONG (a rounded integer, the units trap): a door that reads it ships 55
      // where the fraction is 0.55 — the same hundred-times-apart lie G-157's door dodged.
      openPos: { tokens: 110_000, window: 200_000, at: NOW - 5 * MIN, pct: 55 },
      closePos: { tokens: 160_000, window: 200_000, at: NOW - 1 * MIN, pct: 80 },
    },
  };
  withWorld({ holds: HOLDS, dials: DIALS, runs: stamped }, ({ loadedRows }) => {
    const s = loadedRows({ agent: "systemview-test", now: NOW }).skills[0];
    assert.ok(s.pos, "the birth position rides as pos — the same field a held row's ledger position wears");
    assert.ok(Math.abs(s.pos.p - 0.55) < 1e-9, "fraction DERIVED from tokens/window, never the rounded pct");
    assert.strictEqual(s.pos.at, NOW - 5 * MIN, "the stamp keeps its own clock");
    assert.ok(Math.abs(s.closeP - 0.8) < 1e-9, "the close position rides beside it — the length the bar keeps");
  });
});

test("AN UNSTAMPED RUN ANSWERS NULL POSITIONS — absent is not zero, and a torn or windowless stamp is an absence", () => {
  const runs = {
    [runName(NOW - 5 * MIN)]: {
      source: "skill:unstamped",
      session: "session:systemview-test:abc-123",
      items: [{ state: "active" }],
    },
    [runName(NOW - 6 * MIN)]: {
      source: "skill:windowless",
      session: "session:systemview-test:abc-123",
      items: [{ state: "active" }],
      openPos: { tokens: 50_000, window: 0, at: NOW },
    },
    [runName(NOW - 7 * MIN)]: {
      source: "skill:born-at-zero",
      session: "session:systemview-test:abc-123",
      items: [{ state: "active" }],
      openPos: { tokens: 0, window: 200_000, at: NOW },
    },
  };
  withWorld({ holds: HOLDS, dials: DIALS, runs }, ({ loadedRows }) => {
    const by = Object.fromEntries(loadedRows({ agent: "systemview-test", now: NOW }).skills.map((s) => [s.name, s]));
    assert.strictEqual(by.unstamped.pos, null, "no stamp, no position — the chart renders UNPLACED or born-on-now, never a foot at the empty window");
    assert.strictEqual(by.unstamped.closeP, null);
    assert.strictEqual(by.windowless.pos, null, "a windowless reading cannot place a fraction");
    assert.ok(by["born-at-zero"].pos && by["born-at-zero"].pos.p === 0, "zero tokens is a REAL reading — a run genuinely born at the empty window says 0, not null");
  });
});

test("THE OPEN TIME IS READ OFF THE RUN ID, not off updatedAt — a run opened this morning and touched a minute ago must not read one minute old", () => {
  withWorld({ holds: HOLDS, dials: DIALS, runs: RUNS }, ({ loadedRows, openedAtOf }) => {
    const s = loadedRows({ agent: "systemview-test", now: NOW }).skills[0];
    assert.strictEqual(s.openedAt, NOW - 20 * MIN);
    assert.strictEqual(s.updatedAt, NOW - 2 * MIN, "both facts travel; the age uses the right one");
    assert.strictEqual(s.ageMs, 20 * MIN);
    // the parse is autobot's own id grammar, and a file that is not a run answers null rather than NaN
    assert.strictEqual(openedAtOf("session-systemview-test-abc-123.json"), null);
    assert.strictEqual(openedAtOf("run-rzzzz.json"), null, "a malformed id is not a date");
  });
});

test("AN UNREADABLE RECORD IS NOT AN EMPTY ONE, PER RECORD — three files fail independently, and a surface that cannot say which one it lost is lying about the others", () => {
  withWorld({ holds: "{{{ not json", dials: DIALS, runs: RUNS }, ({ loadedRows }) => {
    const r = loadedRows({ agent: "systemview-test", now: NOW });
    assert.strictEqual(r.sources.holds.reachable, false, "junk in the holds file is UNREADABLE");
    assert.strictEqual(r.sources.holds.absent, false, "and it is not the same as absent");
    assert.strictEqual(r.sources.dials.reachable, true, "the other two records are untouched by it");
    assert.strictEqual(r.sources.runs.reachable, true);
    // and the held subtraction cannot run, so `claim` correctly rows as touched again
    assert.ok(r.touched.some((x) => x.id === "claim"));
  });
});

test("AN ABSENT HOLDS FILE IS THE COMMON CASE AND IS GENUINELY EMPTY — a hold rides a worklist, so a store where nothing was ever held has no file at all", () => {
  withWorld({ dials: DIALS, runs: RUNS }, ({ loadedRows }) => {
    const r = loadedRows({ agent: "systemview-test", now: NOW });
    assert.strictEqual(r.sources.holds.reachable, true, "absent is READABLE-and-empty, not broken");
    assert.strictEqual(r.sources.holds.absent, true, "and it says so, so a surface can word it honestly");
    assert.deepStrictEqual(r.held, []);
  });
});

test("a torn line in the dial log is SKIPPED AND COUNTED — a log that omits is a log that lies, and '2 rows' over a file that held 3 is exactly that", () => {
  withWorld({ holds: HOLDS, dials: DIALS, runs: RUNS }, ({ loadedRows }) => {
    const r = loadedRows({ agent: "systemview-test", now: NOW });
    assert.strictEqual(r.counts.tornDialLines, 1);
    assert.strictEqual(r.sources.dials.torn, 1);
  });
});

test("NO DERIVED STALENESS SCORE REACHES THE WINDOW — `d1` and c-no-score-before-data; the inputs render as themselves until data exists to calibrate a curve", () => {
  withWorld({ holds: HOLDS, dials: DIALS, runs: RUNS }, ({ loadedRows }) => {
    const r = loadedRows({ agent: "systemview-test", now: NOW });
    assert.strictEqual(r.score, null);
    const everything = [...r.held, ...r.touched, ...r.skills];
    for (const row of everything) {
      for (const k of Object.keys(row)) {
        assert.ok(
          !/stale|score|freshness|decay/i.test(k),
          `a row carried a derived judgment field: ${k} — the surfaces read state, they never testify`,
        );
      }
    }
  });
});

test("narrowing by agent and by `since` changes which rows are COMPARED, and an unselected agent's context never leaks into the answer", () => {
  withWorld({ holds: HOLDS, dials: DIALS, runs: RUNS }, ({ loadedRows }) => {
    const all = loadedRows({ now: NOW });
    assert.ok(all.touched.some((x) => x.id === "client"), "no agent asked for = every agent");
    assert.strictEqual(all.skills.length, 2, "both agents' skill runs");

    const mine = loadedRows({ agent: "systemview-test", now: NOW });
    assert.ok(!mine.touched.some((x) => x.id === "client"), "another agent's dial is not mine");

    const recent = loadedRows({ agent: "systemview-test", since: NOW - 3 * MIN, now: NOW });
    assert.deepStrictEqual(recent.touched.map((x) => x.id), ["run"], "the floor drops the older dial");
    assert.strictEqual(recent.skills.length, 0, "and the skill run opened 20 minutes ago falls below it");
    assert.strictEqual(recent.since, NOW - 3 * MIN);
  });
});

test("a missing worklists directory is an empty answer, never a throw — a hub running where no shell has ever lived behaves exactly as it does today", () => {
  const prev = process.env.AUTOBOT_WORKLISTS_DIR;
  process.env.AUTOBOT_WORKLISTS_DIR = path.join(os.tmpdir(), "no-such-worklists-dir-ever");
  try {
    const { loadedRows } = load();
    assert.doesNotThrow(() => loadedRows({ now: NOW }));
    const r = loadedRows({ now: NOW });
    assert.deepStrictEqual(r.skills, []);
    assert.strictEqual(r.sources.runs.absent, true);
  } finally {
    if (prev === undefined) delete process.env.AUTOBOT_WORKLISTS_DIR;
    else process.env.AUTOBOT_WORKLISTS_DIR = prev;
  }
});

// ── RFC-097 slice 3 · THE CLIFF ────────────────────────────────────────────────────────────────
// The one derived mark `d1` allows, and the claim is `c-the-cliff-greys-the-cost`. These checks
// are about the ways a cliff can be wrong while every row still renders: greying the layer that
// survives, reading "never compacted" and "swept out of the window" as one fact, inventing a token
// cost the record does not carry, and letting another agent's compaction grey this agent's rows.

const ledgerRow = (ts, agent, session = "s1") =>
  JSON.stringify({ ts, agent, project: agent, session, kind: "compaction", name: "after", ok: true });

// A day file that looks like a real one: tens of thousands of rows of other kinds around the few
// compactions, so the prefilter is exercised rather than assumed.
const dayFile = (rows) =>
  [JSON.stringify({ ts: NOW - 99 * MIN, agent: "systemview-test", kind: "tool", name: "Bash", ok: true }), ...rows].join("\n") + "\n";

test("THE CLIFF IS THE AGENT'S LAST COMPACTION, read off the ledger — the record I once reported as missing because I looked in the settings file", () => {
  withWorld(
    {
      holds: HOLDS,
      dials: DIALS,
      runs: RUNS,
      ledger: {
        "calls-2026-12-23.jsonl": dayFile([ledgerRow(NOW - 50 * MIN, "systemview-test")]),
        "calls-2026-12-24.jsonl": dayFile([ledgerRow(NOW - 3 * MIN, "systemview-test")]),
      },
    },
    (m) => {
      const r = m.loadedRows({ agent: "systemview-test", now: NOW });
      assert.equal(r.cliff.at, NOW - 3 * MIN, "the LAST mark, not the first one found");
      assert.equal(r.cliff.count, 2);
      assert.equal(r.cliff.agoMs, 3 * MIN);
      assert.equal(r.cliff.session, "s1");
      assert.equal(r.sources.compactions.reachable, true);
      assert.equal(r.sources.compactions.absent, false);
    }
  );
});

test("A TOUCHED ROW OLDER THAN THE CLIFF IS LOST AND A NEWER ONE IS NOT — the grey is the compaction's cost, and the count says it out loud", () => {
  withWorld(
    { holds: HOLDS, dials: DIALS, runs: RUNS, ledger: { "calls-2026-12-24.jsonl": dayFile([ledgerRow(NOW - 3 * MIN, "systemview-test")]) } },
    (m) => {
      const r = m.loadedRows({ agent: "systemview-test", now: NOW });
      const run = r.touched.find((x) => x.id === "run");
      // `run` was re-dialed at NOW-1min, which is AFTER the cliff — the refresh is what saved it,
      // and reading its FIRST touch instead would have greyed a row that is genuinely live.
      assert.equal(run.lost, false, "a re-dial after the cliff keeps the row live");
      assert.equal(run.refreshed, true);
      assert.ok(r.counts.lost >= 1, "the skill run opened 20min before the cliff is lost");
      assert.equal(
        r.counts.lost,
        r.touched.filter((x) => x.lost).length + r.skills.filter((x) => x.lost).length,
        "the count is the rows, never a second opinion about them"
      );
    }
  );
});

test("A HELD ROW CARRIES NO `lost` FIELD AT ALL — holding is HOW a dial survives a compaction, so a field that could only ever be false would invite the question it answers", () => {
  withWorld(
    { holds: HOLDS, dials: DIALS, runs: RUNS, ledger: { "calls-2026-12-24.jsonl": dayFile([ledgerRow(NOW - 1000, "systemview-test")]) } },
    (m) => {
      const r = m.loadedRows({ agent: "systemview-test", now: NOW });
      assert.equal(r.held.length, 1);
      assert.ok(!("lost" in r.held[0]), "the held group is not marked by the cliff");
      // and the held concept was dialed 30 minutes before a cliff 1 second ago — so it WOULD have
      // greyed if the mark had been applied to the wrong layer.
      assert.ok(r.held[0].heldAt < r.cliff.at);
    }
  );
});

test("A SKILL GREYS ON ITS OPEN MOMENT EVEN WHILE ITS RUN IS OPEN — the run record is what resumes, the skill's prose is what the summary replaced", () => {
  withWorld(
    { holds: HOLDS, dials: DIALS, runs: RUNS, ledger: { "calls-2026-12-24.jsonl": dayFile([ledgerRow(NOW - 3 * MIN, "systemview-test")]) } },
    (m) => {
      const r = m.loadedRows({ agent: "systemview-test", now: NOW });
      const s = r.skills.find((x) => x.name === "gap-processing");
      assert.equal(s.lost, true, "opened 20 minutes before the cliff");
      // The list did NOT go with it, and the row still says so — which is what makes the grey a
      // re-read instruction rather than a write-off.
      assert.equal(typeof s.open, "boolean");
      assert.equal(typeof s.total, "number");
    }
  );
});

test("NO CLIFF MEANS NOTHING IS LOST, AND THE RETAINED WINDOW IS WHAT TELLS 'never compacted' FROM 'swept' — 14-day retention makes those read identically otherwise", () => {
  withWorld(
    { holds: HOLDS, dials: DIALS, runs: RUNS, ledger: { "calls-2026-12-10.jsonl": dayFile([]), "calls-2026-12-24.jsonl": dayFile([]) } },
    (m) => {
      const r = m.loadedRows({ agent: "systemview-test", now: NOW });
      assert.equal(r.cliff.at, null);
      assert.equal(r.cliff.count, 0);
      assert.equal(r.counts.lost, 0, "no cliff greys nothing — never a blanket grey");
      assert.ok(r.touched.every((x) => x.lost === false));
      assert.equal(r.cliff.trackedSince, "2026-12-10", "the oldest day still on disk, so 'none' is readable as 'none since'");
      assert.equal(r.sources.compactions.reachable, true, "an empty ledger is READABLE and empty");
    }
  );
});

test("AN ABSENT LOG DIRECTORY IS NOT AN UNREADABLE ONE, and it reports no tracked-since rather than a date it cannot support", () => {
  withWorld({ holds: HOLDS, dials: DIALS, runs: RUNS }, (m) => {
    const r = m.loadedRows({ agent: "systemview-test", now: NOW });
    assert.equal(r.sources.compactions.absent, true);
    assert.equal(r.sources.compactions.reachable, true, "ENOENT is empty-not-broken, as with the holds file");
    assert.equal(r.cliff.trackedSince, null);
    assert.equal(r.counts.lost, 0);
  });
});

test("ANOTHER AGENT'S COMPACTION NEVER GREYS THIS AGENT'S ROWS — the ledger holds every agent's marks in one file", () => {
  withWorld(
    {
      holds: HOLDS,
      dials: DIALS,
      runs: RUNS,
      ledger: { "calls-2026-12-24.jsonl": dayFile([ledgerRow(NOW - 1000, "systemlynx", "other"), ledgerRow(NOW - 40 * MIN, "systemview-test")]) },
    },
    (m) => {
      const mine = m.loadedRows({ agent: "systemview-test", now: NOW });
      assert.equal(mine.cliff.at, NOW - 40 * MIN, "systemlynx's mark one second ago is not mine");
      assert.equal(mine.cliff.agent, "systemview-test");
      assert.equal(mine.cliff.count, 1);
      // and asked across every agent, the latest mark of any of them is the answer — which is what a
      // surface wants before a selection exists, and is honest because `agent` says whose it was.
      const all = m.loadedRows({ now: NOW });
      assert.equal(all.cliff.at, NOW - 1000);
      assert.equal(all.cliff.agent, "systemlynx");
    }
  );
});

test("THE COST IS `null` WITH A REASON, NEVER AN ABSENT KEY — the event declares preTokens/postTokens and the durable row discards them (autobot G-119)", () => {
  withWorld(
    { holds: HOLDS, dials: DIALS, runs: RUNS, ledger: { "calls-2026-12-24.jsonl": dayFile([ledgerRow(NOW - 3 * MIN, "systemview-test")]) } },
    (m) => {
      const r = m.loadedRows({ agent: "systemview-test", now: NOW });
      assert.ok("cost" in r.cliff, "a missing key reads as 'this door does not do that'");
      assert.equal(r.cliff.cost, null);
      assert.match(r.cliff.costAbsent, /G-119/, "the absence names where it is filed, so a reader can follow it");
      // AND STILL NO DERIVED SCORE — the cliff is the ONE derived mark `d1` permits.
      assert.equal(r.score, null);
    }
  );
});

test("A TORN LINE IN THE LEDGER COSTS ONE MARK, NOT THE WHOLE RECORD — and a day file that cannot be read costs that day only", () => {
  withWorld(
    {
      holds: HOLDS,
      dials: DIALS,
      runs: RUNS,
      ledger: {
        "calls-2026-12-23.jsonl": '{"kind":"compaction","agent":"systemview-test","ts":' + (NOW - 70 * MIN) + "}\n" + '{"kind":"compaction" TORN\n',
        "calls-2026-12-24.jsonl": dayFile([ledgerRow(NOW - 3 * MIN, "systemview-test")]),
      },
    },
    (m) => {
      const r = m.loadedRows({ agent: "systemview-test", now: NOW });
      assert.equal(r.cliff.count, 2, "two parseable marks survive the torn third");
      assert.equal(r.cliff.at, NOW - 3 * MIN);
    }
  );
});

test("THE DOOR STAYS A READER — adding a fourth record added no write, and the ledger is only ever read", () => {
  withWorld(
    { holds: HOLDS, dials: DIALS, runs: RUNS, ledger: { "calls-2026-12-24.jsonl": dayFile([ledgerRow(NOW - 3 * MIN, "systemview-test")]) } },
    (m) => {
      const before = fs.readFileSync(path.join(process.env.AUTOBOT_LEDGER_DIR, "calls-2026-12-24.jsonl"), "utf8");
      m.loadedRows({ agent: "systemview-test", now: NOW });
      m.loadedRows({ now: NOW });
      assert.equal(fs.readFileSync(path.join(process.env.AUTOBOT_LEDGER_DIR, "calls-2026-12-24.jsonl"), "utf8"), before);
      assert.deepEqual(fs.readdirSync(process.env.AUTOBOT_LEDGER_DIR).sort(), ["calls-2026-12-24.jsonl"]);
    }
  );
});

// ── G-119 RESOLVED · the cliff can price itself ────────────────────────────────────────────────
// Filed from this surface and fixed the same day, so the compaction row now carries `trigger`,
// `preTokens` and `postTokens` — spread CONDITIONALLY, which is the part that needs guarding: the
// absence of the keys is meaningful, so a reader must not turn it into zeros and must not turn a
// genuine zero into an absence.

const pricedRow = (ts, agent, pre, post, trigger = "manual") =>
  JSON.stringify({ ts, agent, project: agent, session: "s1", kind: "compaction", name: "after", ok: true, trigger, preTokens: pre, postTokens: post });

test("THE CLIFF REPORTS WHAT THE COMPACTION COST, and `freed` sits BESIDE its two inputs rather than replacing them so a reader can redo the subtraction", () => {
  withWorld(
    { holds: HOLDS, dials: DIALS, runs: RUNS, ledger: { "calls-2026-12-24.jsonl": dayFile([pricedRow(NOW - 3 * MIN, "systemview-test", 164231, 18044)]) } },
    (m) => {
      const r = m.loadedRows({ agent: "systemview-test", now: NOW });
      assert.deepEqual(r.cliff.cost, { preTokens: 164231, postTokens: 18044, freed: 146187, trigger: "manual" });
      assert.equal(r.cliff.costAbsent, null, "nothing is absent, so nothing claims to be");
    }
  );
});

test("A ROW THAT PREDATES THE FIX SAYS SO SPECIFICALLY — 'this row does not carry it' is a different and more useful fact than 'the record cannot'", () => {
  withWorld(
    { holds: HOLDS, dials: DIALS, runs: RUNS, ledger: { "calls-2026-12-24.jsonl": dayFile([ledgerRow(NOW - 3 * MIN, "systemview-test")]) } },
    (m) => {
      const r = m.loadedRows({ agent: "systemview-test", now: NOW });
      assert.equal(r.cliff.cost, null);
      assert.match(r.cliff.costAbsent, /predates autobot G-119's fix/);
      assert.match(r.cliff.costAbsent, /or its event arrived without them/, "both honest reasons, because the row cannot distinguish them");
    }
  );
});

test("A GENUINE ZERO IS A NUMBER, NOT AN ABSENCE — read with `in` rather than truthiness, or a compaction that freed nothing reads as unrecorded", () => {
  withWorld(
    { holds: HOLDS, dials: DIALS, runs: RUNS, ledger: { "calls-2026-12-24.jsonl": dayFile([pricedRow(NOW - 3 * MIN, "systemview-test", 0, 0, "auto")]) } },
    (m) => {
      const r = m.loadedRows({ agent: "systemview-test", now: NOW });
      assert.deepEqual(r.cliff.cost, { preTokens: 0, postTokens: 0, freed: 0, trigger: "auto" });
      assert.equal(r.cliff.costAbsent, null);
    }
  );
});

test("THE NEWEST MARK'S PRICE IS THE ONE REPORTED, even when an older priced row sits behind an unpriced newer one — the cliff is a moment, and its cost is that moment's", () => {
  withWorld(
    {
      holds: HOLDS,
      dials: DIALS,
      runs: RUNS,
      ledger: {
        "calls-2026-12-23.jsonl": dayFile([pricedRow(NOW - 50 * MIN, "systemview-test", 900000, 9000)]),
        "calls-2026-12-24.jsonl": dayFile([ledgerRow(NOW - 3 * MIN, "systemview-test")]),
      },
    },
    (m) => {
      const r = m.loadedRows({ agent: "systemview-test", now: NOW });
      assert.equal(r.cliff.at, NOW - 3 * MIN);
      assert.equal(r.cliff.cost, null, "the newest cliff is unpriced, so the cliff is unpriced");
      assert.ok(r.cliff.costAbsent, "and it says why rather than borrowing the older row's number");
    }
  );
});

// ── TOKENS SINCE — the third raw fact, and every fixture below carries the field ─────────────────
//
// THESE EXIST BECAUSE THE GREEN WITHOUT THEM MEANT NOTHING. 24 checks passed over this door while no
// fixture carried `contextTokens` at all — the same shape that let `cliff.cost` ship as a live
// `[object Object]` through 198 green tests earlier tonight, because no fixture had a cost. A
// consumer suite says nothing whatever about a field it has never seen.
//
// The field arrived with autobot G-122 (`535851c`): a dial now carries `contextTokens`, the position
// the conversation stood at when the concept entered. A DISTANCE needs two positions, so this door
// measures to the newest position on record for that agent — and the cases that matter are the ones
// where one end is missing, because that is where a zero starts standing in for an absence.

const dial = (o) => JSON.stringify(o);

test("TOKENS SINCE IS A DISTANCE MEASURED TO A NAMED ENDPOINT — a number with an unstated endpoint is one his eye would trust more than it deserves", () => {
  const dials = [
    dial({ id: "early", scope: "system", ts: 1000, by: "mine", how: "search", contextTokens: 12000 }),
    dial({ id: "late", scope: "system", ts: 2000, by: "mine", how: "search", contextTokens: 90000 }),
  ].join("\n") + "\n";
  withWorld({ dials }, (m) => {
    const r = m.loadedRows({ agent: "mine", now: 5000 });
    const by = Object.fromEntries(r.touched.map((t) => [t.id, t]));
    assert.equal(by.early.tokensSince, 78000, "90000 - 12000, measured to the newest reading on record");
    assert.equal(by.late.tokensSince, 0, "the newest row is AT the endpoint — a real zero, not an absence");
    assert.equal(by.early.tokensSinceAbsent, null);
    assert.deepEqual(r.tokensSinceAsOf, {
      position: 90000,
      at: 2000,
      source: "the newest token position on record for this agent",
    });
  });
});

test("A POSITION OF ZERO IS A REAL READING AND AN ABSENT ONE IS NOT — `Number(null)` is 0, which is exactly how an absence starts passing for `right at the start of the conversation`", () => {
  const dials = [
    dial({ id: "first-turn", scope: "system", ts: 1000, by: "mine", how: "search", contextTokens: 0 }),
    dial({ id: "later", scope: "system", ts: 2000, by: "mine", how: "search", contextTokens: 50000 }),
  ].join("\n") + "\n";
  withWorld({ dials }, (m) => {
    const by = Object.fromEntries(m.loadedRows({ agent: "mine", now: 5000 }).touched.map((t) => [t.id, t]));
    assert.equal(by["first-turn"].contextTokens, 0, "zero is READ, not discarded as falsy");
    assert.equal(by["first-turn"].tokensSince, 50000, "the whole conversation has gone past it");
    assert.equal(by["first-turn"].tokensSinceAbsent, null, "a zero reading owes no excuse");
  });
});

test("A KEY PRESENT AND NULL IS ABSENT, NOT ZERO — a release dial writes from the worklist close path, which holds no usage reader, and that hole is G-122's own known one", () => {
  const dials = [
    // ARMED rows: `session` rides every post-restart write unconditionally, so these two carry one.
    // A release dial is armed-with-no-reader, which is the whole point of the case.
    dial({ id: "released", scope: "system", ts: 1000, by: "mine", how: "held", session: "s1", contextTokens: null }),
    dial({ id: "dialed", scope: "system", ts: 2000, by: "mine", how: "search", session: "s1", contextTokens: 7000 }),
  ].join("\n") + "\n";
  withWorld({ dials }, (m) => {
    const by = Object.fromEntries(m.loadedRows({ agent: "mine", now: 5000 }).touched.map((t) => [t.id, t]));
    assert.equal(by.released.contextTokens, null, "NOT 0 — the trap `cost` sprang on three surfaces");
    assert.equal(by.released.tokensSince, null);
    assert.match(by.released.tokensSinceAbsent, /no usage reader|had not read yet/, "the permanent kind — armed, and the reader had nothing to give");
    assert.doesNotMatch(by.released.tokensSinceAbsent, /predates the fix/, "it carries a session, so it cannot be a pre-fix row");
    assert.equal(by.dialed.tokensSince, 0, "the row that DOES carry one is unaffected by the row that does not");
  });
});

test("A ROW WITH NEITHER FIELD IS A PRE-FIX ROW, READ OFF ITS OWN SHAPE — autobot measured that `session` and `contextTokens` arm on the SAME restart, so neither-means-pre-fix and session-without-position cannot be", () => {
  const dials = dial({ id: "old", scope: "system", ts: 1000, by: "mine", how: "search" }) + "\n";
  withWorld({ dials }, (m) => {
    const r = m.loadedRows({ agent: "mine", now: 5000 });
    assert.equal(r.tokensSinceAsOf, null, "no endpoint, said once at the top");
    assert.equal(r.touched[0].tokensSince, null);
    assert.match(r.touched[0].tokensSinceAbsent, /predates the fix/);
    assert.equal(r.touched[0].ageMs, 4000, "the two facts that DO have records are unaffected");
    assert.equal(r.touched[0].refreshed, false);
  });
});

test("THE ENDPOINT IS PER AGENT — another agent's reading leaking in would make one conversation's distance measured against a different conversation's position", () => {
  const dials = [
    dial({ id: "mine-only", scope: "system", ts: 1000, by: "mine", how: "search", contextTokens: 5000 }),
    dial({ id: "theirs", scope: "system", ts: 9000, by: "somebody-else", how: "search", contextTokens: 999999 }),
  ].join("\n") + "\n";
  withWorld({ dials }, (m) => {
    const r = m.loadedRows({ agent: "mine", now: 20000 });
    assert.equal(r.tokensSinceAsOf.position, 5000, "the other agent's 999999 is not an endpoint for this one");
    assert.equal(r.touched[0].tokensSince, 0);
  });
});

test("A RE-DIAL MOVES THE POSITION WITH THE ROW — the age is measured from the LATEST touch, so the position must describe the same dial the age does or the two facts disagree", () => {
  const dials = [
    dial({ id: "gap", scope: "system", ts: 1000, by: "mine", how: "search", contextTokens: 1000 }),
    dial({ id: "gap", scope: "system", ts: 3000, by: "mine", how: "traverse", contextTokens: 40000 }),
    dial({ id: "other", scope: "system", ts: 4000, by: "mine", how: "search", contextTokens: 60000 }),
  ].join("\n") + "\n";
  withWorld({ dials }, (m) => {
    const by = Object.fromEntries(m.loadedRows({ agent: "mine", now: 9000 }).touched.map((t) => [t.id, t]));
    assert.equal(by.gap.refreshed, true);
    assert.equal(by.gap.contextTokens, 40000, "the re-dial's position, matching `at`");
    assert.equal(by.gap.tokensSince, 20000, "60000 - 40000, and NOT 59000 from the first dial");
  });
});

// ── THE THIRD ABSENCE: A COMPACTION RESETS THE POSITION AND IT SELF-HEALS ────────────────────────
//
// autobot's correction, verified against their source rather than taken: `sessions.cjs:3187`, the
// `compact_boundary` branch, does `s.lastCtxSnapshot = cm.postTokens ?? cm.post_tokens ?? null`
// with its own comment reading "null means no snapshot yet". So a session reporting a finite
// position for an hour reverts to null the instant it compacts, and any dial landing before the
// next assistant message carries none.
//
// WHY IT NEEDS ITS OWN FIXTURE RATHER THAN RIDING THE PRE-ARM ONE: I built the pre-arm world as a
// left-edge artefact, and this is not that. It recurs, and it recurs at EXACTLY the moment the
// cliff greys the rows — so the rows a returning agent is about to re-dial are the ones whose
// distance went missing. A reader told "this predates the fix" about a row from twenty minutes ago
// would reasonably conclude the surface is broken. It is not; the next turn restores it.
//
// The record cannot tell this apart from the permanent kind — both write an absent position — so
// the only separator is TIME against the compaction mark, which is why the door derives the reason
// where it reads the cliff and not where it reads the dials.
const LEDGER_DAY = (agent, ts) =>
  JSON.stringify({ ts, agent, project: agent, session: "s1", kind: "compaction", name: "after", ok: true }) + "\n";

test("A DIAL INSIDE THE COMPACTION WINDOW SAYS `transient`, NOT `predates the fix` — same absence, different debt, and only this one heals itself", () => {
  const dials = [
    // positioned, BEFORE the compaction — this one is greyed and keeps its distance
    dial({ id: "before", scope: "system", ts: 1000, by: "mine", how: "search", session: "s1", contextTokens: 10000 }),
    // UNpositioned, AFTER the compaction — the reset window. ARMED (it has a session), which is what
    // stops it reading as a pre-fix row: the two fields ship together, so a session with no position
    // can only be a reader that had nothing to give.
    dial({ id: "inside", scope: "system", ts: 3000, by: "mine", how: "search", session: "s1" }),
    // positioned again — the self-heal, and the endpoint everything measures to
    dial({ id: "healed", scope: "system", ts: 4000, by: "mine", how: "search", session: "s1", contextTokens: 2500 }),
  ].join("\n") + "\n";
  withWorld({ dials, ledger: { "calls-2026-12-25.jsonl": LEDGER_DAY("mine", 2000) } }, (m) => {
    const r = m.loadedRows({ agent: "mine", now: 9000 });
    const by = Object.fromEntries(r.touched.map((t) => [t.id, t]));

    assert.equal(by.inside.tokensSince, null, "no position, so no distance");
    assert.match(by.inside.tokensSinceAbsent, /transient/, "named as the healing kind");
    assert.match(by.inside.tokensSinceAbsent, /greyed the rows/, "and tied to the boundary the reader can SEE on the same surface");
    assert.equal(by.inside.lost, false, "a dial AFTER the compaction was not lost to it — the grey and the reset are complementary, never the same row");

    // the row from before the boundary is the mirror: greyed, and its distance intact
    assert.equal(by.before.lost, true);
    assert.equal(by.before.tokensSinceAbsent, null, "greyed is not the same as unpositioned");
    assert.equal(by.before.tokensSince, 0, "its position is ABOVE the post-compaction endpoint, so the distance floors at 0 rather than going negative");
  });
});

test("THE SAME UNPOSITIONED DIAL BEFORE ANY COMPACTION IS THE PERMANENT KIND — the two reasons are chosen by TIME against the mark, so a surface cannot be told the wrong one", () => {
  const dials = [
    dial({ id: "unpositioned-early", scope: "system", ts: 1000, by: "mine", how: "held", session: "s1" }),
    dial({ id: "positioned-late", scope: "system", ts: 4000, by: "mine", how: "search", session: "s1", contextTokens: 7000 }),
  ].join("\n") + "\n";
  // the compaction is AFTER both dials, so neither is in a reset window
  withWorld({ dials, ledger: { "calls-2026-12-25.jsonl": LEDGER_DAY("mine", 5000) } }, (m) => {
    const by = Object.fromEntries(m.loadedRows({ agent: "mine", now: 9000 }).touched.map((t) => [t.id, t]));
    assert.match(by["unpositioned-early"].tokensSinceAbsent, /no usage reader|had not read yet/);
    assert.doesNotMatch(by["unpositioned-early"].tokensSinceAbsent, /transient/, "before the mark is not inside the window");
  });
});

test("A SKILL ROW OWES NO EXPLANATION FOR A FIELD IT DOES NOT HAVE — a reason attached to an absent key is a surface answering a question nobody asked", () => {
  const dials = dial({ id: "c", scope: "system", ts: 1000, by: "mine", how: "search", contextTokens: 10 }) + "\n";
  withWorld({
    dials,
    // THE FILENAME IS THE CLOCK and `session` is what names the agent — a run id is
    // `r` + base36 ms + a two-char sequence, and the slot is `session.split(":")[1]`. My first
    // attempt wrote `r1.json` with a `by:` field and produced NO skill row at all; the
    // `skills.length >= 1` line below is what caught it instead of the test passing vacuously on an
    // empty array, which is the whole reason that assertion is there.
    runs: {
      [`run-r${(1_000_000_000_000).toString(36)}aa.json`]: {
        source: "skill:planning",
        session: "session:mine:s1",
        items: [{ state: "done" }],
        updatedAt: 1_000_000_000_100,
      },
    },
  }, (m) => {
    const r = m.loadedRows({ agent: "mine", now: 9000 });
    assert.ok(r.skills.length >= 1, "a skill row exists to check");
    assert.equal("tokensSince" in r.skills[0], false);
    assert.equal("tokensSinceAbsent" in r.skills[0], false, "no key, so no reason — and `mark` must not add one");
  });
});

test("THE MIXED LOG IS THE CASE THE GLOBAL TEST GOT WRONG — after the restart, old rows and new rows sit in one file and each must be told its OWN reason", () => {
  // This is the world the shell restart creates and the one a global "does any dial carry a position"
  // test cannot serve: it falls one way or the other and mis-labels half the file.
  const dials = [
    dial({ id: "ancient", scope: "system", ts: 1000, by: "mine", how: "search" }),                       // neither field — pre-fix
    dial({ id: "armed-no-reader", scope: "system", ts: 2000, by: "mine", how: "held", session: "s1" }),  // armed, nothing to give
    dial({ id: "armed-positioned", scope: "system", ts: 3000, by: "mine", how: "search", session: "s1", contextTokens: 4000 }),
  ].join("\n") + "\n";
  withWorld({ dials }, (m) => {
    const by = Object.fromEntries(m.loadedRows({ agent: "mine", now: 9000 }).touched.map((t) => [t.id, t]));
    assert.match(by.ancient.tokensSinceAbsent, /predates the fix/);
    assert.match(by["armed-no-reader"].tokensSinceAbsent, /no usage reader|had not read yet/);
    assert.doesNotMatch(by["armed-no-reader"].tokensSinceAbsent, /predates the fix/, "THE WHOLE POINT: a position exists elsewhere in this file, and that fact says nothing about THIS row");
    assert.equal(by["armed-positioned"].tokensSince, 0);
    assert.equal(by["armed-positioned"].tokensSinceAbsent, null);
  });
});

test("THE TWO PREDICATES ARE OPPOSITE ON PURPOSE — a torn row carrying `session: null` reads UNARMED, while a position of 0 reads as a real reading, and unifying them either way breaks one", () => {
  // The divergence case, which the writer never produces (`logDial` spreads the session only when
  // truthy) and a torn line can. `in` would call this row armed and hand it the post-arm reason,
  // which is the exact mislabelling the discriminator exists to prevent.
  const dials = [
    dial({ id: "torn", scope: "system", ts: 1000, by: "mine", how: "search", session: null }),
    dial({ id: "genuine-zero", scope: "system", ts: 2000, by: "mine", how: "search", session: "s1", contextTokens: 0 }),
    dial({ id: "later", scope: "system", ts: 3000, by: "mine", how: "search", session: "s1", contextTokens: 8000 }),
  ].join("\n") + "\n";
  withWorld({ dials }, (m) => {
    const by = Object.fromEntries(m.loadedRows({ agent: "mine", now: 9000 }).touched.map((t) => [t.id, t]));
    // SESSION read by truthiness — the stricter side
    assert.match(by.torn.tokensSinceAbsent, /predates the fix/, "an empty session is not an armed write");
    // POSITION read by `in` + typeof — the other direction, and 0 survives it
    assert.equal(by["genuine-zero"].contextTokens, 0);
    assert.equal(by["genuine-zero"].tokensSince, 8000, "the whole conversation has gone past a first-turn dial");
    assert.equal(by["genuine-zero"].tokensSinceAbsent, null, "a zero reading owes no excuse");
  });
});

// ── THE WINDOW — his axis, 2026-12-26: thresholds are CONFIG and real, position is not yet ──────
// The chart's percent becomes REAL percent of the agent's window, and THE CLIFF is that agent's
// auto-compaction line — so the door ships softPct/hardPct off the files that actually hold them,
// and `p` stays null because nothing durable records the live fill (a number there would be
// testimony, the one thing this family of doors never gives).
test("window: the global thresholds are read, and p is null because nothing durable records it", () => {
  withWorld({ compaction: { on: true, softPct: 50, hardPct: 60 } }, (m) => {
    const w = m.loadedRows({ agent: "mine", now: 9000 }).window;
    assert.equal(w.softPct, 50);
    assert.equal(w.hardPct, 60);
    assert.equal(w.p, null, "the live fill is unmeasured — a dial stands in at the surface until a record exists");
    assert.equal(w.override, "none");
    assert.equal(w.reachable, true);
    assert.equal(w.absent, false);
  });
});

test("window: the agent's def.compaction overrides the globals — read at def level, never top-level", () => {
  withWorld(
    {
      compaction: { softPct: 50, hardPct: 60 },
      // The trap note wyce measured: the file is {id, def:{…}} — a top-level compaction key must
      // NOT be honoured, or every real agent file reads as having no override.
      agents: { "mine.json": { id: "mine", compaction: { softPct: 10 }, def: { compaction: { softPct: 40, hardPct: 55 } } } },
    },
    (m) => {
      const w = m.loadedRows({ agent: "mine", now: 9000 }).window;
      assert.equal(w.softPct, 40, "def.compaction wins over the global");
      assert.equal(w.hardPct, 55);
      assert.equal(w.override, "applied");
    },
  );
});

test("window: absent config is absent, junk config is unreadable, and neither invents a threshold", () => {
  withWorld({}, (m) => {
    const w = m.windowOf({ agent: "mine" });
    assert.equal(w.absent, true);
    assert.equal(w.softPct, null);
    assert.equal(w.hardPct, null);
  });
  withWorld({ compaction: "{not json" }, (m) => {
    const w = m.windowOf({ agent: "mine" });
    assert.equal(w.reachable, false, "unreadable is a different fact from absent");
    assert.equal(w.softPct, null);
  });
});

test("window: an unreadable agent override is SAID while the global stands — never silently papered over", () => {
  withWorld({ compaction: { softPct: 50, hardPct: 60 }, agents: { "mine.json": "{torn" } }, (m) => {
    const w = m.windowOf({ agent: "mine" });
    assert.equal(w.override, "unreadable");
    assert.equal(w.softPct, 50, "the global stands, labelled as possibly contradicted");
  });
});

// ── A HOLD IS EITHER SHAPE — a concept, or a PINNED PASSAGE (RFC-100 §2) ───────────────────────
// Measured in his window 2026-12-26: a passage pinned by a gap's foot rendered "(no id)" at the
// synthesized address `concept::`, because this door read every hold as a concept. The passage row
// shape is the OWNER's design (chunk, label, how:"passage" — no id, no scope, deliberately), and
// their own reader was once bitten the same way (concepts.cjs wellFormedHold's comment).
test("a pinned passage ships as itself — heading for a name, corpus half for a scope, the chunk's own address — never as an empty concept", () => {
  const holds = {
    holds: [
      { id: "claim", scope: "system", run: "r1", by: "mine", heldAt: NOW - 10 * MIN },
      {
        chunk: "corpus:how-we-work:claims.md#What a claim is",
        address: "corpus:how-we-work:claims.md#What a claim is",
        label: "What a claim is",
        via: "gap:G-155",
        how: "passage",
        relationship: "the sentence the pin carries",
        run: "r1",
        by: "mine",
        heldAt: NOW - 5 * MIN,
      },
    ],
  };
  withWorld({ holds, dials: "", runs: {} }, ({ loadedRows }) => {
    const r = loadedRows({ agent: "mine", now: NOW });
    assert.strictEqual(r.held.length, 2, "the passage is a row, not a dropped one");
    const p = r.held.find((x) => x.kind === "passage");
    assert.strictEqual(p.id, "What a claim is");
    assert.strictEqual(p.scope, "corpus:how-we-work:claims.md");
    assert.strictEqual(p.address, "corpus:how-we-work:claims.md#What a claim is");
    assert.strictEqual(p.heldForMs, 5 * MIN);
    // and the concept row beside it is untouched by the branching
    const c = r.held.find((x) => x.kind === "concept");
    assert.strictEqual(c.address, "concept:claim");
  });
});

// ── THE POSITION IS ALREADY ON DISK — G-155/G-156's acceptance, read rather than re-derived ─────
// RFC-100 §1's delivery ledger rides every hold row as `deliveredAt: [{at, p, moment}]`. The trap
// the acceptance measured at scale: 97.7% of live entries carry `p: null` (the nudge moment holds
// no usage reader), so the read takes the newest NON-NULL and never coerces — `|| 0` would report
// an empty window for a nearly-full agent. Zero stays a REAL reading: the very start of a window.
test("a held row ships its latest POSITIONED delivery, and the window derives now from the newest across the rows — per agent, absent when nothing places it", () => {
  const holds = {
    holds: [
      {
        id: "a", scope: "system", run: "r1", by: "mine", heldAt: NOW - 60 * MIN,
        deliveredAt: [
          { at: NOW - 50 * MIN, p: 0.21, moment: "collection" },
          { at: NOW - 30 * MIN, p: null, moment: "nudge" },
          { at: NOW - 20 * MIN, p: 0.44, moment: "boundary" },
          { at: NOW - 5 * MIN, p: null, moment: "nudge" }, // newest, and honestly unpositioned
        ],
      },
      { id: "b", scope: "system", run: "r1", by: "mine", heldAt: NOW - 40 * MIN, deliveredAt: [{ at: NOW - 40 * MIN, p: 0, moment: "collection" }] },
      { id: "c", scope: "system", run: "r1", by: "mine", heldAt: NOW - 10 * MIN },
      { id: "d", scope: "system", run: "r9", by: "other", heldAt: NOW - 1 * MIN, deliveredAt: [{ at: NOW - 1 * MIN, p: 0.9, moment: "collection" }] },
    ],
  };
  withWorld({ holds, compaction: { softPct: 50, hardPct: 60 } }, (m) => {
    const r = m.loadedRows({ agent: "mine", now: NOW });
    const by = Object.fromEntries(r.held.map((x) => [x.id, x]));
    assert.deepStrictEqual(by.a.pos, { p: 0.44, at: NOW - 20 * MIN, moment: "boundary" }, "newest NON-NULL wins — the nudge nulls are skipped, not coerced");
    assert.strictEqual(by.a.deliveries, 4);
    assert.deepStrictEqual(by.b.pos, { p: 0, at: NOW - 40 * MIN, moment: "collection" }, "zero is a real reading — the start of a window");
    assert.strictEqual(by.c.pos, null, "no ledger is ABSENT, not zero");
    // the window's now: the newest positioned delivery across THIS agent's rows — never another's
    assert.strictEqual(r.window.p, 0.44);
    assert.strictEqual(r.window.pAt, NOW - 20 * MIN);
    assert.strictEqual(r.window.pMoment, "boundary");
    // no agent selected → held rows span everybody, and a position of nobody's window is refused
    assert.strictEqual(m.loadedRows({ now: NOW }).window.p, null);
  });
});

test("THE WINDOW FILE WINS WHEN NEWER — G-157: the usage figure is derived from tokens/window (never the rounded pct), the ledger answers when the file is older, absent or torn, and zero tokens is a real reading", () => {
  const holds = {
    holds: [
      { id: "a", scope: "system", run: "r1", by: "mine", heldAt: NOW - 60 * MIN, deliveredAt: [{ at: NOW - 53 * MIN, p: 0.04, moment: "boundary" }] },
    ],
  };
  // The live symptom this derives from: the ledger said 4% at 53 minutes old while the session
  // stood at 43% — and the ledger alone is NON-MONOTONE, because a closing run deletes its rows'
  // deliveries. The file is the one record that survives every run close.
  const file = (body) => ({ "mine.window.json": body });
  withWorld(
    { holds, compaction: { softPct: 50, hardPct: 60 }, agents: file({ tokens: 430000, window: 1000000, at: NOW - 1 * MIN, pct: 43 }) },
    (m) => {
      const w = m.loadedRows({ agent: "mine", now: NOW }).window;
      assert.strictEqual(w.p, 0.43, "fraction DERIVED from tokens/window — pct is a rounded integer and is never read");
      assert.strictEqual(w.pAt, NOW - 1 * MIN);
      assert.strictEqual(w.pMoment, "usage");
    },
  );
  // An OLDER file loses to a newer positioned delivery — whichever reading is newest wins.
  withWorld(
    { holds, compaction: { softPct: 50, hardPct: 60 }, agents: file({ tokens: 430000, window: 1000000, at: NOW - 90 * MIN }) },
    (m) => {
      const w = m.loadedRows({ agent: "mine", now: NOW }).window;
      assert.strictEqual(w.p, 0.04);
      assert.strictEqual(w.pMoment, "boundary");
    },
  );
  // Torn, windowless, or token-less files said nothing — the ledger answers, nothing is invented.
  withWorld({ holds, compaction: { softPct: 50, hardPct: 60 }, agents: file("{{torn") }, (m) => {
    assert.strictEqual(m.loadedRows({ agent: "mine", now: NOW }).window.pMoment, "boundary");
  });
  withWorld({ holds, compaction: { softPct: 50, hardPct: 60 }, agents: file({ pct: 43, at: NOW - 1 * MIN }) }, (m) => {
    assert.strictEqual(m.loadedRows({ agent: "mine", now: NOW }).window.pMoment, "boundary", "a pct with no tokens/window is NOT a reading — the integer is never trusted");
  });
  // Zero tokens is a REAL reading — a fresh window reads 0, never absent.
  withWorld(
    { holds: { holds: [] }, compaction: { softPct: 50, hardPct: 60 }, agents: file({ tokens: 0, window: 1000000, at: NOW - 1 * MIN }) },
    (m) => {
      const w = m.loadedRows({ agent: "mine", now: NOW }).window;
      assert.strictEqual(w.p, 0);
      assert.strictEqual(w.pMoment, "usage");
    },
  );
});

// ── THE CLOSES SIDECAR — a pruned run's close still answers ──────────────────────────────────────
// Retention prunes a closed run's file; `.chore-closes.json` keeps the close. Without the sidecar
// read, finished work vanished from the band the day retention swept it — his report ("why aren't
// the loaded skills showing properly") was a band whose only row was a 22-day-old abandoned run.

test("A CLOSED RUN WHOSE FILE WAS PRUNED STILL HAS A ROW — the sidecar's close, honestly thin: nothing invented, pruned said", () => {
  const closedAt = NOW - 25 * MIN;
  withWorld({
    runs: {
      ".chore-closes.json": JSON.stringify({
        "skill:planning": { mine: [closedAt] },
        "job:not-a-skill": { mine: [closedAt] }, // the band is skills — a job's close is not its row
        "skill:planning-elsewhere": { theirs: [closedAt] }, // another slot's history is not this agent's
      }),
    },
  }, (m) => {
    const rows = m.loadedRows({ agent: "mine", now: NOW }).skills;
    assert.equal(rows.length, 1, JSON.stringify(rows));
    const row = rows[0];
    assert.equal(row.pruned, true);
    assert.equal(row.name, "planning");
    assert.equal(row.by, "mine");
    assert.equal(row.closedAt, closedAt);
    assert.equal(row.open, false);
    assert.equal(row.abandoned, false);
    assert.equal(row.pos, null, "a pruned row must not invent a foot");
    assert.equal(row.closeP, null, "nor a close position — the sidecar does not carry one");
    assert.equal(row.total, 0, "no steps invented");
    assert.equal(row.run, null, "no run id survives the prune, and none is minted");
  });
});

test("ONE CLOSE, ONE ROW — a surviving file's close is matched by updatedAt per (source, slot), and another skill's close at the same moment is NOT hidden by it", () => {
  const closeMs = NOW - 20 * MIN;
  withWorld({
    runs: {
      [runName(NOW - 30 * MIN)]: { source: "skill:planning", session: "session:mine:s1", items: [{ state: "done" }], updatedAt: closeMs },
      ".chore-closes.json": JSON.stringify({
        "skill:planning": { mine: [closeMs + 30_000] }, // within tolerance of the surviving file's close
        "skill:elsewhere": { mine: [closeMs + 30_000] }, // same moment, different source — must still row
      }),
    },
  }, (m) => {
    const rows = m.loadedRows({ agent: "mine", now: NOW }).skills;
    assert.equal(rows.filter((s) => s.source === "skill:planning").length, 1, "the surviving file's close grew a twin row");
    const other = rows.filter((s) => s.source === "skill:elsewhere");
    assert.equal(other.length, 1, "a tolerance match against the wrong source hid another skill's close");
    assert.equal(other[0].pruned, true);
  });
});

test("a torn sidecar is no history, not an error — the files still answer and nothing throws", () => {
  withWorld({
    runs: {
      [runName(NOW - 20 * MIN)]: { source: "skill:planning", session: "session:mine:s1", items: [{ state: "active" }], updatedAt: NOW - MIN },
      ".chore-closes.json": "{torn json",
    },
  }, (m) => {
    const rows = m.loadedRows({ agent: "mine", now: NOW }).skills;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].pruned, undefined);
  });
});

// RFC-102 §F — THE VIA SHIPS, because the `run` column answers nothing.
//
// Measured on one live run: nine rows, nine `skill:rfc-execution`. What differs is the VIA, which
// the collector has written onto every hold as `as: [{ via, relationship }]` since G-139 with
// nothing on either side reading it. The door's job is to report it RAW — the array, the sentence
// each via wrote, and the weight that via authored — and leave what fits to the surface.
test("A HELD ROW SHIPS ITS VIAS — the route it came by, the sentence each route wrote, and the weight that route authored, as an ARRAY because one concept reached twice is one row that has to name both", () => {
  const holds = {
    holds: [
      {
        id: "rfc", scope: "system", run: "skill:rfc-execution", by: "systemview-test", heldAt: NOW - 30 * MIN,
        as: [
          { via: "rfc:RFC-102", relationship: "what this document is", weight: 2 },
          { via: "skill:rfc-execution", relationship: "the document being executed" },
        ],
      },
      // A hold with no `as` at all is the older shape and must answer an EMPTY LIST, never undefined:
      // the surface decides between "no via recorded" and "a via I can name", and it cannot do that
      // against a field that sometimes is not there.
      { id: "bare", scope: "system", run: "skill:rfc-execution", by: "systemview-test", heldAt: NOW - 30 * MIN },
      // Junk entries are dropped rather than shipped as nulls with nothing in them.
      { id: "junk", scope: "system", run: "r1", by: "systemview-test", heldAt: NOW - 30 * MIN, as: [{}, null, { via: "gap:G-1" }, { relationship: "no via, still a sentence" }] },
    ],
  };
  withWorld({ holds, dials: "", runs: {} }, ({ loadedRows }) => {
    const r = loadedRows({ agent: "systemview-test", now: NOW });
    const by = Object.fromEntries(r.held.map((x) => [x.id, x]));
    assert.equal(r.held.length, 3, "the population is the three holds, so a dropped row cannot hide");

    assert.deepEqual(by.rfc.as, [
      { via: "rfc:RFC-102", relationship: "what this document is", weight: 2 },
      { via: "skill:rfc-execution", relationship: "the document being executed", weight: null },
    ]);
    // The ROW weight is still the max across authors; the per-via figure is what each one claimed.
    assert.equal(by.rfc.weight, 2);

    assert.deepEqual(by.bare.as, [], "an older hold answers an empty list, never undefined");

    // Two survive: a via with no sentence, and a sentence with no via. An entry with neither is not
    // a route and not a statement, so it is nothing.
    assert.deepEqual(by.junk.as, [
      { via: "gap:G-1", relationship: null, weight: null },
      { via: null, relationship: "no via, still a sentence", weight: null },
    ]);
  });
});

// RFC-102 §E — ONE LIVE ROW PER SKILL, A SHORT GREYED TAIL, AND WHAT FELL OFF SAID OUT LOUD.
//
// Measured on the live records 2026-12-27: 240 skill rows, nearly all reading `lost`. His words —
// "there shouldn't be multiple rows with the same skill, I'm not tracking skill calls here" — and
// "don't fucking flood the page with old shit." The panel answers what is LOADED, a question about
// the present; a row per historical invocation answers a different question and buries the live
// ones.
test("A SKILL HAS ONE LIVE ROW AND A SHORT GREYED TAIL — the older runs fall off the page entirely, and the number that fell off is reported rather than silently truncated", () => {
  // Twelve runs of one skill and two of another, newest first by id. The id's first 8 chars are the
  // open moment in base 36, which is how the door dates a run — so the fixture builds real names
  // rather than asserting against whatever order a directory listing happens to give.
  const runAt = (ms, tag) => `run-r${ms.toString(36)}${tag}.json`;
  const body = (source, i) => ({
    source,
    session: `session:systemview-test:s${i}`,
    items: [{ text: "one", state: "done" }],
    updatedAt: NOW,
  });
  const runs = {};
  for (let i = 0; i < 12; i += 1) runs[runAt(NOW - i * 60 * MIN, "aa")] = body("skill:rfc-execution", i);
  for (let i = 0; i < 2; i += 1) runs[runAt(NOW - i * 60 * MIN, "bb")] = body("skill:planning", i);

  withWorld({ holds: { holds: [] }, dials: "", runs }, ({ loadedRows }) => {
    const r = loadedRows({ agent: "systemview-test", now: NOW });
    const rows = r.skills.filter((x) => x.kind === "skill");

    // THE POPULATION FIRST — 14 runs on disk, so the fold is visible as a fold and not as a
    // fixture that only ever had five rows in it.
    assert.equal(Object.keys(runs).length, 14, "the fixture really does carry fourteen runs");

    const rfc = rows.filter((x) => x.name === "rfc-execution");
    const plan = rows.filter((x) => x.name === "planning");
    // One live + a tail of two, for the skill with twelve runs behind it.
    assert.equal(rfc.length, 3, "twelve runs of one skill draw three rows");
    assert.deepEqual(rfc.map((x) => x.behind), [0, 1, 2]);
    assert.equal(rfc.filter((x) => x.live).length, 1, "exactly one live row");
    // The LIVE row is the LATEST run — not whichever the directory listed first.
    assert.equal(rfc[0].openedAt, NOW, "the live row is the newest run");
    assert.ok(rfc[1].openedAt < rfc[0].openedAt && rfc[2].openedAt < rfc[1].openedAt, "the tail is in age order behind it");

    // A skill with fewer runs than the cap is untouched and drops nothing.
    assert.equal(plan.length, 2);
    assert.equal(plan[0].dropped, 0, "nothing fell off a skill that fits");

    // WHAT FELL OFF IS COUNTED, on the live row and in the census. 12 − 1 − 2 = 9.
    assert.equal(rfc[0].dropped, 9, "the live row carries its own skill's drop count");
    assert.equal(r.counts.skillRunsDropped, 9, "and the census says it for the panel as a whole");

    // And the count the surface draws agrees with the rows under it, which is the thing a fold
    // breaks first: a census counting the pre-fold set would read 14 over 5 drawn rows.
    assert.equal(r.counts.skills, rows.length);
  });
});

// RFC-102 §D (the RUN axis) — ONE CONCEPT IS ONE ROW, OWNED BY EVERY RUN THAT COLLECTED IT.
//
// The store keeps per-run rows and that stays: RFC-095 settled it, and a hold has to clear when its
// OWN run closes. §D says "ownership stays plural; the row and the delivery go singular" — so this
// is about the ROW this door produces, not about the store's keying.
//
// Measured 2026-12-27 (G-161 §1): `stanza`, `run` and `rfc` each held by skill:planning AND
// skill:rfc-authoring — three concepts, six rows, deliveries: 2 apiece.
test("TWO RUNS HOLDING ONE CONCEPT ARE ONE ROW OWNED BY BOTH — the first acquaintance keeps its date, the ROT clock takes the newest delivery, and the deliveries SUM because the budget really was spent twice", () => {
  const holds = {
    holds: [
      {
        id: "rfc", scope: "system", run: "skill:planning", by: "systemview-test", heldAt: NOW - 90 * MIN,
        as: [{ via: "rfc:RFC-102", relationship: "what the document is" }],
        deliveredAt: [{ at: NOW - 80 * MIN, p: 0.1, moment: "collection" }],
      },
      {
        id: "rfc", scope: "system", run: "skill:rfc-authoring", by: "systemview-test", heldAt: NOW - 30 * MIN,
        as: [{ via: "skill:rfc-authoring", relationship: "what the procedure executes", weight: 2 }],
        deliveredAt: [{ at: NOW - 10 * MIN, p: 0.4, moment: "dial" }],
      },
      // A control that must NOT fold into it — same id, different scope is a different concept.
      { id: "rfc", scope: "project:x", run: "skill:planning", by: "systemview-test", heldAt: NOW - 20 * MIN },
    ],
  };
  withWorld({ holds, dials: "", runs: {} }, ({ loadedRows }) => {
    const r = loadedRows({ agent: "systemview-test", now: NOW });
    assert.equal(r.held.length, 2, "three store rows fold to two concepts, and the scope control did not merge");

    const row = r.held.find((x) => x.address === "concept:rfc");
    assert.ok(row, `the system-scoped row is missing: ${JSON.stringify(r.held.map((x) => x.address))}`);

    // EVERY OWNER NAMED — which is what makes "released when the LAST run closes" readable: one run
    // closing takes its store row, this row survives on the other, and it goes when the last does.
    assert.deepEqual(row.runs.sort(), ["skill:planning", "skill:rfc-authoring"]);

    // THE FIRST ACQUAINTANCE KEEPS ITS DATE (RFC-099 c-a-second-meeting-never-erases-the-first).
    assert.equal(row.heldAt, NOW - 90 * MIN, "the fold took the newer run's date and lost the first meeting");

    // THE ROT CLOCK IS THE OTHER WAY — the newest positioned delivery, which is the clock §D means
    // by "restarts its clock". Two different clocks, and that is why they move in opposite directions.
    assert.equal(row.pos.at, NOW - 10 * MIN);
    assert.equal(row.pos.p, 0.4);

    // THE COST IS NOT HIDDEN. Folding deliveries to 1 would conceal the double spend the fold exists
    // to stop paying, which would make this change unmeasurable from the outside.
    assert.equal(row.deliveries, 2);

    // One author said it rots fast, so it rots fast — the same rule as the per-via derivation.
    assert.equal(row.weight, 2);

    // BOTH SENTENCES SURVIVE, one per route, so the fold loses nothing a reader was owed.
    assert.equal(row.as.length, 2);
    assert.deepEqual(row.as.map((a) => a.via).sort(), ["rfc:RFC-102", "skill:rfc-authoring"]);
  });
});

test("...and when ONE of the two runs closes, the row is still standing — it goes only when the last owner does", () => {
  // Closing a run is `releaseRun` removing THAT run's store rows. Simulated here as the file the
  // door would then read, because the door's claim is about what survives in the row, not about who
  // did the removing — and a test that re-implemented releaseRun would be asserting its own copy.
  const after = (rows) => {
    let out;
    withWorld({ holds: { holds: rows }, dials: "", runs: {} }, ({ loadedRows }) => {
      out = loadedRows({ agent: "systemview-test", now: NOW });
    });
    return out.held;
  };
  const planning = { id: "rfc", scope: "system", run: "skill:planning", by: "systemview-test", heldAt: NOW - 90 * MIN };
  const authoring = { id: "rfc", scope: "system", run: "skill:rfc-authoring", by: "systemview-test", heldAt: NOW - 30 * MIN };

  assert.equal(after([planning, authoring]).length, 1, "both open: one row");
  const one = after([planning]);
  assert.equal(one.length, 1, "one closed: the row is STILL STANDING");
  assert.deepEqual(one[0].runs, ["skill:planning"], "and it names only the owner that is left");
  assert.equal(after([]).length, 0, "the last one closed: the row is gone, not greyed");
});

// RFC-102 §E — THE TOUCHED BAND IS THE TAIL, AND A TAIL IS SHORT.
//
// The two bands already are the shape §E asks for: `touchedLive` excludes everything currently
// held, so the held band is what is STANDING and this one is only ever concepts dialed and let go.
// There is no live-or-not judgment to make about a dial. Measured 2026-12-27: 143 rows drawn.
test("THE TOUCHED BAND KEEPS THE NEWEST TWELVE AND SAYS HOW MANY IT DROPPED — the census counts the rows DRAWN, so it can never disagree with the band under it", () => {
  // Twenty dials, newest first by `at`, so "kept the newest" is checkable rather than assumed.
  const dials = Array.from({ length: 20 }, (_, i) =>
    JSON.stringify({ id: `c${String(i).padStart(2, "0")}`, scope: "system", by: "systemview-test", at: NOW - i * MIN, how: "traverse" }),
  ).join("\n");

  withWorld({ holds: { holds: [] }, dials, runs: {} }, ({ loadedRows }) => {
    const r = loadedRows({ agent: "systemview-test", now: NOW });
    // THE POPULATION, so a cap cannot pass by the fixture having been thin.
    assert.equal(dials.split("\n").length, 20, "the fixture really does carry twenty dials");

    assert.equal(r.touched.length, 12, "the band is capped");
    assert.equal(r.counts.touched, 12, "the census counts the rows DRAWN, not the pre-cap set");
    assert.equal(r.counts.touchedDropped, 8, "and says how many it did not draw");

    // THE NEWEST, not an arbitrary twelve — c00 is the most recent and c11 the twelfth.
    assert.equal(r.touched[0].id, "c00");
    assert.equal(r.touched[11].id, "c11");
    assert.ok(!r.touched.some((x) => x.id === "c12"), "a row past the cap was drawn anyway");
  });
});

test("...and a band that fits drops nothing and says zero rather than staying silent", () => {
  const dials = Array.from({ length: 3 }, (_, i) =>
    JSON.stringify({ id: `k${i}`, scope: "system", by: "systemview-test", at: NOW - i * MIN, how: "traverse" }),
  ).join("\n");
  withWorld({ holds: { holds: [] }, dials, runs: {} }, ({ loadedRows }) => {
    const r = loadedRows({ agent: "systemview-test", now: NOW });
    assert.equal(r.touched.length, 3);
    assert.equal(r.counts.touchedDropped, 0, "zero is a real answer and prints as one");
  });
});

test("...and a HELD concept is not in the tail at all, so the cap can never push a standing row off the page", () => {
  // The tail is history by construction — `touchedLive` excludes anything held. If that stopped
  // being true, a cap of twelve could silently drop a concept the agent is standing on, which is
  // the one failure this bound must not be able to cause.
  const dials = Array.from({ length: 15 }, (_, i) =>
    JSON.stringify({ id: `h${String(i).padStart(2, "0")}`, scope: "system", by: "systemview-test", at: NOW - i * MIN, how: "traverse" }),
  ).join("\n");
  const holds = { holds: [{ id: "h14", scope: "system", run: "skill:rfc-execution", by: "systemview-test", heldAt: NOW - 60 * MIN }] };
  withWorld({ holds, dials, runs: {} }, ({ loadedRows }) => {
    const r = loadedRows({ agent: "systemview-test", now: NOW });
    // h14 is the OLDEST dial — past the cap — and is held, so it must appear in `held` and nowhere
    // in `touched`, rather than being dropped by the tail's slice.
    assert.ok(r.held.some((x) => x.id === "h14"), "the held row vanished");
    assert.ok(!r.touched.some((x) => x.id === "h14"), "a held concept was also drawn as history");
    assert.equal(r.counts.alsoHeld, 1, "and the census names it as held-and-dialed");
  });
});

// THE CENSUS'S `lost` IS ABOUT THE WORLD, NOT ABOUT THE PAGE.
//
// Found by re-reading the cliff-table concept, not by a failing test: the grey on this surface
// exists to make visible what the last compaction cost, and both bands now BOUND what they draw. A
// count taken over the drawn rows reports a fraction of the cost as the cost. Measured 2026-12-27
// before the fix: `lost` shipped 205 while 131 dropped touched rows and 665 dropped skill rows were
// never examined. Same shape as the `alsoHeld` bug this cap introduced an hour earlier, one field
// over — which is the reason this guard exists rather than a comment.
test("`lost` COUNTS THE WHOLE POPULATION even though the bands draw a bounded tail — the drawn counts stay drawn, and the cost stays the cost", () => {
  // 20 dials, ALL of them older than the cliff, so every one is lost. The band draws 12.
  const dials = Array.from({ length: 20 }, (_, i) =>
    JSON.stringify({ id: `d${String(i).padStart(2, "0")}`, scope: "system", by: "systemview-test", at: NOW - (120 + i) * MIN, how: "traverse" }),
  ).join("\n");
  // 10 runs of one skill, all opened before the cliff: the fold draws 3.
  const runAt = (ms) => `run-r${ms.toString(36)}zz.json`;
  const runs = {};
  for (let i = 0; i < 10; i += 1)
    runs[runAt(NOW - (200 + i) * MIN)] = {
      source: "skill:rfc-execution",
      session: `session:systemview-test:s${i}`,
      items: [{ text: "one", state: "done" }],
      updatedAt: NOW - (150 + i) * MIN,
    };
  // A compaction 60 minutes ago is the edge everything above entered before. Built with THIS SUITE'S
  // OWN helpers rather than a hand-written row: my first attempt used `at:` where the ledger writes
  // `ts:`, which read back as `cliff.at: 0` — a cliff at the epoch, so nothing was lost and the
  // assertion failed for a reason that had nothing to do with the door. The guard caught my fixture.
  const ledger = { "calls-2026-12-27.jsonl": dayFile([ledgerRow(NOW - 60 * MIN, "systemview-test")]) };

  withWorld({ holds: { holds: [] }, dials, runs, ledger }, ({ loadedRows }) => {
    const r = loadedRows({ agent: "systemview-test", now: NOW });
    assert.ok(r.cliff && r.cliff.at, `the fixture needs a cliff for anything to be lost: ${JSON.stringify(r.cliff)}`);

    // THE DRAWN COUNTS STAY DRAWN — the census must never disagree with the bands under it.
    assert.equal(r.counts.touched, r.touched.length);
    assert.equal(r.counts.skills, r.skills.length);
    assert.equal(r.counts.touched, 12, "the touched band is still bounded");

    // AND THE COST IS THE COST. 20 dials + 10 skill runs, every one before the cliff.
    const drawnLost = r.touched.filter((x) => x.lost).length + r.skills.filter((x) => x.lost).length;
    assert.ok(r.counts.lost > drawnLost, `lost (${r.counts.lost}) must exceed what is drawn (${drawnLost}) or it is counting the slice`);
    assert.equal(r.counts.lost, 30, "every dial and every run entered before the cliff");
  });
});

// ── THE AGENT IS MATCHED CASE-INSENSITIVELY, AND A ROW IS PER AGENT ────────────────────────────
//
// Measured 2026-12-28, reported from the OUTSIDE first: BUApp said it held five concepts and the
// window showed none. A stored hold disagrees with itself about casing — the writer puts
// `by: "buapp"` while the same record's `session` carries `session:BUApp:…`, which is also the code
// the window passes — so a case-sensitive `===` answered zero for every capitalized slot. It stood
// because every agent anybody routinely looks at is already lowercase, so the comparison was only
// exercised where it could not fail. Proved against the live store: agent "BUApp" → 0 held rows,
// agent "buapp" → 7.
//
// The second half is the fold key: keyed on the address alone, an unfiltered read merged two
// AGENTS' rows for one concept into a single row with the earliest heldAt, the summed deliveries
// and whichever `by` landed first.
const HOLD = (id, by, run) => ({
  id,
  scope: "system",
  run,
  by,
  session: `session:${by === "buapp" ? "BUApp" : by}:s-${by}`,
  via: ["v"],
  as: [{ via: "v", relationship: "r" }],
  at: NOW - 60_000,
});

test("a capitalized agent slot finds its own holds", () => {
  const holds = {
    holds: [HOLD("claim", "buapp", "assignment:a"), HOLD("gap", "buapp", "assignment:a"), HOLD("claim", "systemview-test", "skill:rfc-execution")],
    drops: [],
  };
  withWorld({ holds, dials: "", runs: {} }, ({ loadedRows }) => {
    // THE POPULATION FIRST, so a pass cannot be a fixture that never had the rows in it.
    const all = loadedRows({ now: NOW }).held;
    assert.equal(all.length, 3, "the fixture really does carry three distinct agent+concept holds");

    // THE REGISTERED CODE is what the window passes — capitals and all.
    const registered = loadedRows({ agent: "BUApp", now: NOW }).held;
    assert.equal(registered.length, 2, "BUApp (as registered) must find its own two holds");
    assert.ok(registered.every((r) => String(r.by).toLowerCase() === "buapp"), "and only its own");

    // One agent, one answer, however it is spelled.
    assert.equal(loadedRows({ agent: "buapp", now: NOW }).held.length, 2, "both spellings of one agent agree");
    assert.equal(loadedRows({ agent: "systemview-test", now: NOW }).held.length, 1, "the other agent is unaffected");
  });
});

test("one concept held by two agents stays two rows", () => {
  const holds = {
    holds: [HOLD("claim", "buapp", "assignment:a"), HOLD("claim", "systemview-test", "skill:rfc-execution")],
    drops: [],
  };
  withWorld({ holds, dials: "", runs: {} }, ({ loadedRows }) => {
    const claims = loadedRows({ now: NOW }).held.filter((r) => r.id === "claim");
    assert.equal(claims.length, 2, "two agents holding one concept are two rows, never one merged row");
    const owners = claims.map((r) => String(r.by).toLowerCase()).sort();
    assert.deepEqual(owners, ["buapp", "systemview-test"], "and each row keeps its own owner");
  });
});
