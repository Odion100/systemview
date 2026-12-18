const test = require("node:test");
const assert = require("node:assert");
const { nearCodes, noFolder } = require("./projectMiss");

// The registry as it actually stands, so the cases are the ones an agent really hits.
const CODES = ["autobot", "systemview-test", "systemview-logtest", "systemlynx", "buAPI", "BUApp", "BUStudio", "work-manager"];

test("the measured miss: a code that is a PREFIX of real ones names them, shortest first", () => {
  assert.deepStrictEqual(nearCodes("systemview", CODES), ["systemview-test", "systemview-logtest"]);
  assert.strictEqual(
    noFolder("systemview", CODES),
    'no folder for "systemview" — did you mean "systemview-test" or "systemview-logtest"? project codes match exactly',
  );
});

test("a code that differs only by case is named — the agent typed its own slot", () => {
  assert.strictEqual(noFolder("buapi", CODES), 'no folder for "buapi" — did you mean "buAPI"? project codes match exactly');
  assert.strictEqual(noFolder("buapp", CODES), 'no folder for "buapp" — did you mean "BUApp"? project codes match exactly');
});

// THE RULE THAT STOPS THIS BEING A GUESS ENGINE. A miss with nothing near it says only what it
// knows, and inventing a suggestion here would be worse than the old wording, not better.
test("a genuine miss suggests NOTHING", () => {
  assert.deepStrictEqual(nearCodes("nowhere", CODES), []);
  assert.strictEqual(noFolder("nowhere", CODES), 'no folder for "nowhere"');
});

test("the refusal NAMES THE CODE even with no registry to compare against", () => {
  assert.strictEqual(noFolder("systemview", []), 'no folder for "systemview"');
  assert.strictEqual(noFolder("systemview"), 'no folder for "systemview"');
});

// An empty code is a different fault — the caller never passed one — and must not be dressed up as
// a typo with quotes around nothing.
test("no code at all keeps the old sentence", () => {
  assert.strictEqual(noFolder("", CODES), "no folder for this project");
  assert.strictEqual(noFolder(null, CODES), "no folder for this project");
});

test("a code the registry holds exactly is never offered back to itself", () => {
  assert.deepStrictEqual(nearCodes("autobot", CODES), []);
});

// Three is the cap, and it is said out loud rather than left to be discovered by a wall of names.
test("at most three are offered", () => {
  const many = ["a", "a-1", "a-2", "a-3", "a-4", "a-5"];
  assert.strictEqual(nearCodes("a", many).length, 3);
});
