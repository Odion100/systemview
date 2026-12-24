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
const withWorld = ({ holds, dials, runs = {} }, fn) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "loaded-rows-"));
  const ctx = path.join(dir, "context");
  const wl = path.join(dir, "worklists");
  fs.mkdirSync(ctx);
  fs.mkdirSync(wl);
  if (holds !== undefined) fs.writeFileSync(path.join(ctx, "concept-holds.json"), typeof holds === "string" ? holds : JSON.stringify(holds));
  if (dials !== undefined) fs.writeFileSync(path.join(ctx, "concept-usage.jsonl"), dials);
  for (const [name, body] of Object.entries(runs)) {
    fs.writeFileSync(path.join(wl, name), typeof body === "string" ? body : JSON.stringify(body));
  }
  const prev = {
    AUTOBOT_HOLDS: process.env.AUTOBOT_HOLDS,
    AUTOBOT_DIALS: process.env.AUTOBOT_DIALS,
    AUTOBOT_WORKLISTS_DIR: process.env.AUTOBOT_WORKLISTS_DIR,
  };
  process.env.AUTOBOT_HOLDS = path.join(ctx, "concept-holds.json");
  process.env.AUTOBOT_DIALS = path.join(ctx, "concept-usage.jsonl");
  process.env.AUTOBOT_WORKLISTS_DIR = wl;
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
