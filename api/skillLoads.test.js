const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

// RFC-102 §8 — WAS THE SKILL LOADED, OR ONLY CLAIMED?
//
// THIS DOOR'S OWN HEADER WAS THE DEFECT. It said the runs are the instrument — "the runs, whose
// `source: skill:<name>` IS the record of a skill taken up" — and that is TESTIMONY: an agent that
// writes the string without ever invoking the skill drew a row here saying it loaded one. The real
// instrument (autobot's call ledger, `kind: "skill"`, the skill recorded BY NAME) was already being
// written on every call and nothing read it.
//
// WHAT THESE PIN: the two facts drawn separately, the sharp staleness case told apart from the
// merely-old one, and — the one that matters most — an unreadable ledger reading as UNKNOWN rather
// than accusing every row at once.

const DAY = "2026-12-20";

// A scratch ledger and a scratch skills tree, pinned through the env the door reads. Built per test
// so one test's clock cannot leak into another's staleness.
// THE RUNS ARE PART OF THE FIXTURE, and leaving them out is how the first version of this file passed
// while asserting NOTHING. The door builds skill rows from the worklists store; with no run for this
// agent every `for (const r of rows)` below iterated zero times, so breaking the code on purpose
// produced no red. Caught by running the red proof rather than by reading the test — which is the
// whole reason to run one.
function fixture(rows, files, runs) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sv-skill-loads-"));
  const skills = path.join(dir, "skills");
  const worklists = path.join(dir, "worklists");
  fs.mkdirSync(skills, { recursive: true });
  fs.mkdirSync(worklists, { recursive: true });
  // THE RUN ID ENCODES ITS OWN BIRTH in base36 (`run-r<ms><2>`), and the door derives `openedAt` from
  // it — so a made-up id like `r1` yields null and the row falls outside the window unseen. That is
  // the second half of why the first version of this file asserted nothing.
  let n = 0;
  const realId = () => `r${(Date.now() + n++).toString(36)}ab`;
  for (const [, source] of Object.entries(runs || {})) {
    const id = realId();
    fs.writeFileSync(
      path.join(worklists, `run-${id}.json`),
      JSON.stringify({
        owner: `run:${id}`,
        source,
        session: "session:me:1",
        items: [{ text: "a step", state: "active" }],
        updatedAt: 9999,
      }),
    );
  }
  for (const [name, mtimeMs] of Object.entries(files || {})) {
    fs.mkdirSync(path.join(skills, name), { recursive: true });
    const f = path.join(skills, name, "SKILL.md");
    fs.writeFileSync(f, "body");
    fs.utimesSync(f, new Date(mtimeMs), new Date(mtimeMs));
  }
  fs.writeFileSync(path.join(dir, `calls-${DAY}.jsonl`), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  return { dir, skills, worklists };
}

// The reader is not exported on its own — it is reached the way a surface reaches it, through the
// door — so these drive `loadedRows` with the env pinned and read the skill rows back.
function rowsWith(rows, files, runs, agent = "me") {
  const { dir, skills, worklists } = fixture(rows, files, runs);
  const wasL = process.env.AUTOBOT_LEDGER_DIR;
  const wasS = process.env.AUTOBOT_SKILLS_DIR;
  const wasW = process.env.AUTOBOT_WORKLISTS_DIR;
  process.env.AUTOBOT_LEDGER_DIR = dir;
  process.env.AUTOBOT_SKILLS_DIR = skills;
  process.env.AUTOBOT_WORKLISTS_DIR = worklists;
  try {
    delete require.cache[require.resolve("./loadedRows.js")];
    const mod = require("./loadedRows.js");
    return mod.loadedRows({ agent }).skills || [];
  } finally {
    if (wasL === undefined) delete process.env.AUTOBOT_LEDGER_DIR; else process.env.AUTOBOT_LEDGER_DIR = wasL;
    if (wasS === undefined) delete process.env.AUTOBOT_SKILLS_DIR; else process.env.AUTOBOT_SKILLS_DIR = wasS;
    if (wasW === undefined) delete process.env.AUTOBOT_WORKLISTS_DIR; else process.env.AUTOBOT_WORKLISTS_DIR = wasW;
    delete require.cache[require.resolve("./loadedRows.js")];
  }
}

// EVERY TEST BELOW ASSERTS IT GOT ROWS FIRST. The vacuous-pass trap is not fixed by adding runs — it
// is fixed by refusing to conclude anything from an empty list.
const nonEmpty = (rows, why) => {
  assert.ok(rows.length > 0, `the fixture produced NO rows, so nothing below was checked (${why})`);
  return rows;
};

// THE LEDGER'S OWN GRAMMAR, pinned here because the prefilter in the door depends on it: a row is a
// load only when `kind` is exactly "skill" AND it names something. A `?` name is the classifier
// saying it could not read the skill out of the call, which is not evidence of a load.
test("only `kind:skill` rows with a real name, for THIS agent, count as loads", () => {
  const rows = rowsWith(
    [
      { ts: 5000, agent: "me", kind: "skill", name: "mine", ok: true },
      { ts: 4900, agent: "other", kind: "skill", name: "theirs", ok: true },
      { ts: 4950, agent: "me", kind: "skill", name: "?", ok: true },
      { ts: 4960, agent: "me", kind: "tool", name: "Bash", ok: true },
      { ts: 4970, agent: "me", kind: "mcp", name: "worklist.set", ok: true },
    ],
    { mine: 1000 },
    { r1: "skill:mine", r2: "skill:theirs", r3: "skill:Bash" },
  );
  nonEmpty(rows, "no run under any skill");
  assert.ok(rows.some((r) => r.name === "mine"), "the agent's own skill draws a row");
  // Nothing is asserted about WHICH rows exist — that depends on the live worklists store. What is
  // asserted is that no row can carry a load from another agent, a nameless call, or a non-skill.
  // THE ROWS COME FROM THE RUNS, so a run sourced `skill:Bash` legitimately draws a row called Bash —
  // my first assertion here had the layering backwards and the test said so. What the LEDGER decides
  // is not which rows exist, it is which of them count as LOADED: a tool call, another agent's load
  // and a nameless classification must all leave their row reading claimed-only.
  for (const r of rows) {
    if (["theirs", "Bash"].includes(r.name)) {
      assert.strictEqual(r.claimedOnly, true, `${r.name} has a run but no load of its own in this agent's ledger`);
      assert.strictEqual(r.loadedAt, null, "…so it carries no load moment");
    }
  }
  const mine = rows.find((r) => r.name === "mine");
  assert.strictEqual(mine.claimedOnly, false, "and the one the ledger really saw reads loaded");
  assert.strictEqual(mine.loadedAt, 5000, "…at the moment the ledger recorded");
});

// THE FIELD CONTRACT, which is the part a surface actually depends on. Driven through a run that is
// guaranteed to exist by asking about a skill the live store has rows for would make this test depend
// on the machine; instead every row returned is checked against the invariants.
test("every skill row carries the three §8 fields, and their absences are distinguishable", () => {
  const rows = rowsWith(
    [{ ts: 5000, agent: "me", kind: "skill", name: "anything", ok: true }],
    { anything: 1000 },
    { ra: "skill:anything", rb: "skill:never-loaded" },
  );
  nonEmpty(rows, "no run under any skill");
  assert.ok(rows.some((r) => r.claimedOnly === false), "the loaded one reads loaded");
  assert.ok(rows.some((r) => r.claimedOnly === true), "and the one the ledger never saw reads claimed-only — the state the old header made invisible");
  for (const r of rows) {
    assert.ok("claimedOnly" in r, "the row says whether it was only claimed");
    assert.ok("loadedAt" in r, "…and when it was loaded");
    assert.ok("behindMs" in r, "…and how far behind the file it is");
    assert.ok(!Object.keys(r).some((k) => /stale|score|freshness|decay/i.test(k)), "and NO derived judgment field — the door ships inputs, the window says what it sees (d1)");
    if (r.claimedOnly === true) {
      assert.strictEqual(r.loadedAt, null, "a claimed-only row has no load moment");
      assert.strictEqual(r.behindMs, null, "…and no staleness, because there is nothing to measure from");
      assert.strictEqual(r.fileWrittenAt, null, "…and no file moment to compare against");
    }
    if (r.claimedOnly === false) {
      assert.ok(Number(r.loadedAt) > 0, "a loaded row carries the moment");
      assert.ok(Number(r.loadCalls) > 0, "…and how many times");
    }
  }
});

// THE ONE THAT MATTERS MOST. `claimedOnly: true` is an accusation about an agent; an unreadable
// ledger is a fact about this hub. Conflating them would accuse every row at once on the strength of
// a missing directory — and the row would read as "the agent never loaded it" when the truth is "I
// could not look".
test("an unreadable ledger reads as UNKNOWN, never as 'claimed only'", () => {
  // The worklists store is pinned so there ARE rows to judge — without it this test passed while
  // asserting nothing, which is exactly how the defect it guards would have shipped.
  const { worklists } = fixture([{ ts: 1, agent: "me", kind: "skill", name: "x", ok: true }], {}, { rz: "skill:x" });
  const wasL = process.env.AUTOBOT_LEDGER_DIR;
  const wasW = process.env.AUTOBOT_WORKLISTS_DIR;
  process.env.AUTOBOT_LEDGER_DIR = path.join(os.tmpdir(), "sv-no-such-ledger-dir-ever-12345");
  process.env.AUTOBOT_WORKLISTS_DIR = worklists;
  try {
    delete require.cache[require.resolve("./loadedRows.js")];
    const mod = require("./loadedRows.js");
    const rows = nonEmpty(mod.loadedRows({ agent: "me" }).skills || [], "no run to judge");
    for (const r of rows) {
      assert.notStrictEqual(r.claimedOnly, true, "a missing ledger must not accuse a row");
      assert.strictEqual(r.claimedOnly, null, "it is UNKNOWN, and the row says so");
      assert.strictEqual(r.fileWrittenAt, null, "…and no file moment either");
    }
  } finally {
    if (wasL === undefined) delete process.env.AUTOBOT_LEDGER_DIR; else process.env.AUTOBOT_LEDGER_DIR = wasL;
    if (wasW === undefined) delete process.env.AUTOBOT_WORKLISTS_DIR; else process.env.AUTOBOT_WORKLISTS_DIR = wasW;
    delete require.cache[require.resolve("./loadedRows.js")];
  }
});

// STALENESS IS MEASURED FROM THE LATEST LOAD, not the first — an agent that reloaded a skill after it
// moved is not behind, and measuring from the earliest load would keep calling it behind forever.
test("the staleness measurement uses the LATEST load", () => {
  const rows = rowsWith(
    [
      { ts: 4000, agent: "me", kind: "skill", name: "reloaded", ok: true },
      { ts: 9500, agent: "me", kind: "skill", name: "reloaded", ok: true },
    ],
    { reloaded: 9000 }, // file written between the two loads
    { rr: "skill:reloaded" },
  );
  const seen = nonEmpty(rows.filter((r) => r.name === "reloaded"), "no run under the reloaded skill");
  for (const r of seen) {
    assert.strictEqual(r.claimedOnly, false, "the ledger saw it");
    assert.ok(Number(r.loadedAt) > Number(r.fileWrittenAt), "the reload cleared it — the latest load is after the file's own moment");
    assert.strictEqual(r.behindMs, 0, "…so nothing is behind");
    assert.strictEqual(r.loadCalls, 2, "…and both loads are counted");
  }
});
