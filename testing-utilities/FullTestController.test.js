const test = require("node:test");
const assert = require("node:assert");
const FullTestController = require("./FullTestController");

// THE GUARD THE 56-HUB-DEATH FIX NEVER HAD.
//
// `runFullTest` wraps every test's `runTest()` in a `.catch` for one reason, written in blood in
// the file above: a test whose method resolution throws (the live case was
// `Basketball.Plugin.clearMockEvents: "Plugin" publishes no method`, a stale cached client) became
// an UNHANDLED REJECTION and Node killed the hub mid-run — 56 boots in one log, test sweeps
// truncated at exit 0 (gaps/SYSTEMVIEW_HUB_DROPS). The fix was proven by hand in a three-test run
// and then shipped with nothing watching it: remove the `.catch` and every suite stays green while
// the hub-killer walks back in. These cases are that watch — they drive the real runner, so they
// go red the instant the catch is gone.
//
// The step objects are minimal on purpose: `runFullTest` asks nothing of a step but a `runTest()`
// method, and the recorder writes `results`/`response_type` onto the step it was handed. Faking the
// step is faking nothing that matters — it IS the contract the real Test.class satisfies.

test("runFullTest: a rejecting test does not take the runner down, and every later test still runs", async () => {
  const ran = [];
  const ok = (name) => ({ name, async runTest() { ran.push(name); } });
  const rejecting = {
    name: "boom",
    async runTest() {
      ran.push("boom");
      // the shape that killed the hub: a resolution-phase throw, escaping before Test.class's recorder
      throw new Error('"Plugin" publishes no method clearMockEvents');
    },
  };
  const a = ok("a");
  const b = ok("b");
  const full = { sections: { main: [a, rejecting, b] }, order: ["main"] };

  // The whole point: this RESOLVES. Before the catch it rejected, and the rejection killed Node.
  const result = await new FullTestController().runFullTest(full);

  assert.deepStrictEqual(ran, ["a", "boom", "b"], "the run continues past the rejection to the last test");
  assert.strictEqual(rejecting.response_type, "error", "the rejected test records response_type=error");
  assert.ok(rejecting.results instanceof Error, "the rejected test keeps the thrown error in results");
  assert.strictEqual(result, full, "runFullTest returns the test object it ran");
});

test("runFullTest: the run-order is data — sections run where the order places them, not in a fixed sequence", async () => {
  const ran = [];
  const step = (name) => ({ name, async runTest() { ran.push(name); } });
  const full = {
    sections: {
      Before: [step("before")],
      Main: [step("main")],
      After: [step("after")],
    },
    // deliberately NOT Before→Main→After: the list decides
    order: ["Main", "Before", "After"],
  };

  await new FullTestController().runFullTest(full);

  assert.deepStrictEqual(ran, ["main", "before", "after"], "the flattened run follows the order list, not a hardcoded phase order");
});

test("runFullTest: a section named in the order but absent from sections contributes nothing (no throw)", async () => {
  const ran = [];
  const full = {
    sections: { Main: [{ async runTest() { ran.push("main"); } }] },
    order: ["Before", "Main", "After"], // Before/After have no entries
  };

  await new FullTestController().runFullTest(full);

  assert.deepStrictEqual(ran, ["main"], "missing sections flatten to nothing without error");
});
