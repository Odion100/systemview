const { flattenSteps, runSteps, runFullTest } = require("./fullTestRun");

// ONE CRASH-SAFE LOOP FOR BOTH CALLERS — board 1793400131924.
//
// The point of these specs is the DIVERGENCE they close: the hub's loop was crash-safe and the
// window's was not, so a rejected step continued the run from a document and aborted it in the test
// window. The load-bearing spec is "a rejected step does not abort the run" — that is the window's
// old bug, now gone because both sides run this one loop.
//
// A fake step mirrors the only surface the loop touches on Test.class: runTest(), plus the
// running/results/response_type fields the loop writes.
function step(opts = {}) {
  const s = { ran: false, running: undefined };
  s.runTest = async () => {
    s.ran = true;
    if (opts.reject) throw new Error(opts.reject);
  };
  return s;
}

test("flattenSteps flattens by run-ORDER, not a hardcoded section order", () => {
  const a = step();
  const b = step();
  const c = step();
  // order is DATA: extra runs before main because the list places it there
  expect(flattenSteps({ sections: { main: [a], extra: [b, c] }, order: ["extra", "main"] })).toEqual([b, c, a]);
});

test("flattenSteps is empty for a missing or orderless test", () => {
  expect(flattenSteps(null)).toEqual([]);
  expect(flattenSteps({ sections: { main: [step()] } })).toEqual([]); // no order → nothing runs
});

test("a rejected step does NOT abort the run — later steps still run (the window's old bug)", async () => {
  const first = step({ reject: "Plugin publishes no method clearMockEvents" });
  const second = step();
  const third = step();
  await runSteps([first, second, third]);
  expect(second.ran).toBe(true);
  expect(third.ran).toBe(true);
});

test("a rejected step is recorded as response_type=error, mirroring Test.class's own recorder", async () => {
  const s = step({ reject: "stale cached client" });
  await runSteps([s]);
  expect(s.response_type).toBe("error");
  expect(String(s.results)).toContain("stale cached client");
});

test("onStep fires before and after each step, and running is cleared at the end", async () => {
  const seen = [];
  const s = step();
  await runSteps([s], () => seen.push(s.running));
  expect(seen).toEqual([true, false]); // marked running, then cleared — what lets a scratchpad re-render
  expect(s.running).toBe(false);
});

test("onStep is optional — the hub passes none and the loop still runs every step", async () => {
  const a = step();
  const b = step();
  await expect(runSteps([a, b])).resolves.toBeUndefined();
  expect(a.ran && b.ran).toBe(true);
});

test("runFullTest flattens, runs, and returns the SAME test object it ran", async () => {
  const a = step();
  const b = step();
  const t = { sections: { main: [a, b] }, order: ["main"] };
  const out = await runFullTest(t);
  expect(out).toBe(t); // the hub hands in {sections, order} and reads failures back off it
  expect(a.ran && b.ran).toBe(true);
});

test("a rejected step's error reaches `errors` — the channel the row reader actually reads", async () => {
  // THE SILENT PASS THIS CLOSES (systemview G-80). `api/runTests.js failuresOf()` builds a row's
  // failures from `step.errors` and from nothing else. This loop recorded a resolution-phase throw
  // to `results` + `response_type` and left `errors` untouched, so a spec whose service could not
  // be reached produced a row with NO failures — and `passed` then read true off an assertion count
  // derived from what the spec DECLARES. Measured 2026-12-14 on BUApp's RFC-59: eight proof chips,
  // eight ticks, 0ms each, against specs that were never dialled, with the same line reporting the
  // service as unreachable.
  //
  // `runTest` already throws the right sentence. The defect was only ever that the recorder and the
  // reader were on different channels — the same disease as the tag grammar's matcher/emitter pairs.
  const s = step({ reject: 'Profiles.Users.signIn: this run holds no connection for service "Profiles"' });
  await runSteps([s]);
  expect(s.response_type).toBe("error");
  expect(Array.isArray(s.errors) && s.errors.length).toBeTruthy();
  expect(JSON.stringify(s.errors)).toContain("holds no connection");
});
