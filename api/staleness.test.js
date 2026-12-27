// RFC-100 slice 7 — the λ dial's one home. The checks are about the four ways a shared-file door
// can be wrong in a way the dial would never show: erasing the scheduler's keys on write (the merge
// IS the contract), clamping an out-of-range λ silently instead of refusing, writing over a file it
// could not read, and reporting an absent file as an unreadable one (they are different worlds and
// the window says different things about each).
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

// The module reads SV_STALENESS_FILE at require time, so every world re-requires it. NEVER the
// live file: a test writing ~/.autobot/context/staleness.json would turn the scheduler's λ under a
// running system — the recorded trap this env override exists to avoid.
const withWorld = (seed, fn) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "staleness-"));
  const file = path.join(dir, "staleness.json");
  if (seed !== undefined) fs.writeFileSync(file, typeof seed === "string" ? seed : JSON.stringify(seed));
  const prev = process.env.SV_STALENESS_FILE;
  process.env.SV_STALENESS_FILE = file;
  delete require.cache[require.resolve("./staleness")];
  try {
    return fn(require("./staleness"), file);
  } finally {
    if (prev === undefined) delete process.env.SV_STALENESS_FILE;
    else process.env.SV_STALENESS_FILE = prev;
    delete require.cache[require.resolve("./staleness")];
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

test("a bare read on an absent file says absent — reachable, not an error, not an invented default", () => {
  withWorld(undefined, ({ staleness }) => {
    const r = staleness();
    assert.equal(r.reachable, true);
    assert.equal(r.absent, true);
    assert.equal(r.lambda, undefined); // no file carries no λ — the window's default is the window's
  });
});

test("a bare read hands back the file's own keys — the scheduler's beside the dial's", () => {
  withWorld({ lambda: 2.5, reabsorbBar: 0.75 }, ({ staleness }) => {
    const r = staleness();
    assert.equal(r.lambda, 2.5);
    assert.equal(r.reabsorbBar, 0.75);
    assert.equal(r.absent, false);
  });
});

test("THE MERGE IS THE CONTRACT — a λ write touches lambda and nothing else", () => {
  withWorld({ lambda: 3, reabsorbBar: 0.75, someFutureKey: "kept" }, ({ staleness }, file) => {
    const r = staleness({ lambda: -2 });
    assert.equal(r.lambda, -2);
    assert.equal(r.reabsorbBar, 0.75);
    const onDisk = JSON.parse(fs.readFileSync(file, "utf8"));
    assert.deepEqual(onDisk, { lambda: -2, reabsorbBar: 0.75, someFutureKey: "kept" });
  });
});

test("a write to an absent file creates it holding only λ — absence was a fact, not a blocker", () => {
  withWorld(undefined, ({ staleness }, file) => {
    const r = staleness({ lambda: 4 });
    assert.equal(r.lambda, 4);
    assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), { lambda: 4 });
  });
});

test("out-of-range and non-numeric λ are REFUSED with the bounds said — never clamped silently", () => {
  withWorld({ lambda: 1 }, ({ staleness }, file) => {
    for (const bad of [7, -6.5, "steep", null, NaN]) {
      const r = staleness({ lambda: bad });
      assert.ok(r.refused, `expected refusal for ${JSON.stringify(bad)}`);
      assert.match(r.refused, /-6/);
      assert.match(r.refused, /6/);
    }
    // and the file never moved — a refusal that writes is a clamp wearing a refusal's words
    assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), { lambda: 1 });
  });
});

test("the dial's own edges are writable — ±6 are values, not refusals", () => {
  withWorld({}, ({ staleness }) => {
    assert.equal(staleness({ lambda: 6 }).lambda, 6);
    assert.equal(staleness({ lambda: -6 }).lambda, -6);
  });
});

test("an unreadable file REFUSES the write — merging over what you could not read erases the scheduler's keys", () => {
  withWorld("{ torn json", ({ staleness }, file) => {
    const read = staleness();
    assert.equal(read.reachable, false);
    const r = staleness({ lambda: 2 });
    assert.ok(r.refused);
    assert.match(r.refused, /could not be read/);
    assert.equal(fs.readFileSync(file, "utf8"), "{ torn json"); // untouched
  });
});

test("a file holding a non-object is unreadable, not empty — an array of λs is nobody's contract", () => {
  withWorld("[1,2,3]", ({ staleness }) => {
    const r = staleness();
    assert.equal(r.reachable, false);
    assert.equal(r.absent, false);
  });
});

// ── Δ — HIS FIRE DISTANCE JOINS THE DOOR (2026-12-26: "I should be able to control what the delta is") ──
// The knob was localStorage-only and the shell graded on nothing; these pins are what make the dial
// and the fire evaluator read one number.

test("a Δ write merges maxDelta and nothing else — the scheduler's and the dial's keys both survive", () => {
  withWorld({ lambda: 2.5, reabsorbBar: 0.6 }, ({ staleness }, file) => {
    const r = staleness({ maxDelta: 6 });
    assert.equal(r.maxDelta, 6);
    const disk = JSON.parse(fs.readFileSync(file, "utf8"));
    assert.deepEqual(disk, { lambda: 2.5, reabsorbBar: 0.6, maxDelta: 6 });
  });
});

test("a λ write leaves Δ standing — three owners, no write erases another's field", () => {
  withWorld({ maxDelta: 11, reabsorbBar: 0.6 }, ({ staleness }, file) => {
    staleness({ lambda: 1 });
    assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), { maxDelta: 11, reabsorbBar: 0.6, lambda: 1 });
  });
});

test("out-of-range and non-numeric Δ are REFUSED with the bounds said — never clamped silently", () => {
  withWorld({ maxDelta: 25 }, ({ staleness }, file) => {
    for (const bad of [0, 51, -3, "6", null, NaN]) {
      const r = staleness({ maxDelta: bad });
      assert.ok(r.refused, `Δ=${JSON.stringify(bad)} was not refused`);
      assert.match(r.refused, /\[1, 50\]/);
    }
    assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), { maxDelta: 25 }); // untouched
  });
});

test("the dial's own edges are writable — 1 and 50 are values, not refusals, and both ride one call with λ", () => {
  withWorld(undefined, ({ staleness }, file) => {
    assert.equal(staleness({ maxDelta: 1 }).maxDelta, 1);
    assert.equal(staleness({ maxDelta: 50 }).maxDelta, 50);
    const both = staleness({ lambda: -6, maxDelta: 2 });
    assert.equal(both.lambda, -6);
    assert.equal(both.maxDelta, 2);
    assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), { maxDelta: 2, lambda: -6 });
  });
});

// ── RFC-101 §3.5 — THE WINDOW IS THE FOURTH OWNER, AND ZERO IS A VALUE ─────────────────────────────

test("a window write merges and nothing else moves — four owners now, and no write erases another's", () => {
  withWorld({ lambda: 2, maxDelta: 11, reabsorbBar: 0.6 }, ({ staleness }, file) => {
    staleness({ window: 30 });
    assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), { lambda: 2, maxDelta: 11, reabsorbBar: 0.6, window: 30 });
    // And the reverse direction: turning another dial must leave the window standing. This is the
    // assertion that catches a reader gaining a field the merge never learned about — silent, and it
    // reads exactly like a dial that did not save.
    staleness({ lambda: -1 });
    assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).window, 30, "turning λ erased the window");
  });
});

test("ZERO IS A VALUE AND IT MEANS NO CLOCK — his off switch is reachable from the dial that owns it", () => {
  withWorld({ window: 45 }, ({ staleness }, file) => {
    const r = staleness({ window: 0 });
    assert.ok(!r.refused, `zero was refused: ${r.refused || ""}`);
    assert.equal(r.window, 0);
    assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).window, 0, "the off position did not reach the file the sweep reads");
  });
});

test("a non-integer, out-of-range or non-numeric window is REFUSED with the bounds said", () => {
  withWorld({ window: 30 }, ({ staleness }, file) => {
    // 30.5 is in the list on purpose: the field is WHOLE DAYS, and a fractional day accepted here
    // would be rounded on the other side of the repo line — the window drawing one number while the
    // sweep uses another, which is the exact drift λ already paid for.
    for (const bad of [-1, 366, 30.5, "30", null, NaN, true]) {
      const r = staleness({ window: bad });
      assert.ok(r.refused, `window=${JSON.stringify(bad)} was not refused`);
      assert.match(r.refused, /\[0, 365\]/);
    }
    assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), { window: 30 }); // untouched
  });
});

test("the window's bounds are the SCHEDULER'S — pinned by name at this end of the repo line", () => {
  // The other end retypes these in autobot's `electron/agents/staleness.cjs` (WINDOW_MIN/WINDOW_MAX)
  // and pins them in `tests/staleness.js`. Neither side imports the other — the door reaches that
  // repo as prose — so widening one alone re-opens the drift that drew λ at −6 while the scheduler
  // graded it at 0 for a day. Asserted by name so the number cannot move here unnoticed.
  const { WINDOW_MIN, WINDOW_MAX } = require("./staleness");
  assert.equal(WINDOW_MIN, 0, "the window's floor is no longer zero — the off position has gone");
  assert.equal(WINDOW_MAX, 365, "the window's ceiling no longer matches the scheduler's");
  withWorld(undefined, ({ staleness }) => {
    assert.equal(staleness({ window: WINDOW_MIN }).window, WINDOW_MIN, "the floor is not writable");
    assert.equal(staleness({ window: WINDOW_MAX }).window, WINDOW_MAX, "the ceiling is not writable");
  });
});
