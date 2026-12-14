// ONE TEST RUN LOOP FOR BOTH CALLERS — board 1793400131924.
//
// The hub (api/runTests, cli/runTests) and the window (TestPanel, TestStory) both flatten a
// `{sections, order}` test into a sequential step list and run the steps in order. They had
// DIVERGED into two loops with two behaviours, which is why running a spec from a document behaved
// differently from running it in the test window:
//
//   - the hub's loop was CRASH-SAFE — a rejected step is caught, recorded as
//     `response_type = "error"`, and the run CONTINUES. That is the fix born from 56 silent hub
//     respawns in one log (gaps/SYSTEMVIEW_HUB_DROPS…): a resolution-phase throw (missing
//     module/method, a stale cached client) escapes before Test.class's own recorder, became an
//     unhandled rejection, and Node killed the hub mid-sweep.
//   - the window's loop was NOT — `await step.runTest()` with no catch, so one rejected step threw
//     out of the whole run and left every later step unrun, with nothing recorded.
//
// Same spec, two results depending on where it ran. This is the one loop both sides now call, so the
// crash-safety and the result shape are identical from a document and in the test window.
//
// WHY HERE, IN CommonJS, UNDER src/ — the docHash/serviceClient pattern. The window reaches this
// over webpack and the hub reaches it over node's require, and a single copy is the only way the two
// cannot drift again. `src/shared/` is shipped in package.json `files`, so the hub's
// `require("../src/shared/fullTestRun")` resolves in the published package too.

// Flatten `{sections, order}` into the sequential step list. The order is DATA — a named section
// runs wherever the list places it; there is no hardcoded `[...Before, ...Main, ...Events, ...After]`.
function flattenSteps(test) {
  const { sections = {}, order = [] } = test || {};
  return order.reduce((all, name) => all.concat(sections[name] || []), []);
}

// Run a flat step list in order, crash-safe, with an optional per-step hook.
//
// `onStep` (optional) is called before and after each step so a window can re-render its scratchpad
// live as each step runs; the hub passes nothing and the `running` flag is a harmless transient.
//
// A REJECTED STEP MUST NOT ABORT THE RUN. On an ordinary failure Test.class records its own state;
// but a resolution-phase throw escapes before that recorder, so it is mirrored here
// (`results` + `response_type = "error"`) and the loop moves on. A crash records nothing; a recorded
// error records everything the row needs.
async function runSteps(flat, onStep) {
  for (let i = 0; i < flat.length; i += 1) {
    const step = flat[i];
    step.running = true;
    if (onStep) onStep();
    try {
      await step.runTest();
    } catch (error) {
      try {
        step.results = error;
        step.response_type = "error";
        // AND IN THE CHANNEL THE ROW READER ACTUALLY READS — `api/runTests.js failuresOf()` builds a
        // row's failures from `step.errors` and from nothing else. Recording a resolution-phase
        // throw to `results`/`response_type` alone left `errors` empty, so a spec that threw before
        // it ever reached its service produced a row with NO failures — and `passed` then read true,
        // because the assertion count beside it is derived from what the spec DECLARES rather than
        // from what ran.
        //
        // Measured 2026-12-14 on BUApp's RFC-59 (systemview G-80): eight cross-project proof chips,
        // eight ticks, 0ms each, 1ms total — every one of them a `Test.class getConnection` miss
        // that threw `holds no connection for service "Profiles"` into this catch and vanished. The
        // recorder and the reader were on different channels; that is the whole defect, and it is
        // the same shape as every matcher/emitter pair that reported an absence as a success.
        //
        // No `phase` here on purpose: `failuresOf` stamps the section name over it.
        const message = String((error && error.message) || error || "a step threw with no message");
        if (!Array.isArray(step.errors)) step.errors = [];
        step.errors.push({ message });
      } catch {
        /* a frozen step cannot record — but the run must still continue */
      }
    }
    step.running = false;
    if (onStep) onStep();
  }
}

// Flatten + run in one call — the shape both controllers' `runFullTest` delegates to. Returns the
// test it ran, so a caller that handed in a `{sections, order}` gets the mutated object back.
async function runFullTest(test, onStep) {
  await runSteps(flattenSteps(test), onStep);
  return test;
}

module.exports = { flattenSteps, runSteps, runFullTest };
