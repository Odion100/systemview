const { runFullTest } = require("../src/shared/fullTestRun");

// THE HUB'S HALF OF THE ONE TEST ENGINE (board 1793400131924). The run loop lives in
// src/shared/fullTestRun.js — CommonJS under src/ so the window reaches the SAME loop over webpack —
// which is what makes a spec run from a document behave identically to the same spec run in the test
// window: crash-safe, one result shape. Before, this file carried its own crash-safe loop and the
// window carried a separate loop with no catch, so one rejected step continued the run here and
// aborted it there.
//
// This controller is now the thin hub-shaped wrapper: `runFullTest(test)` — the signature
// api/runTests.js and cli/runTests.js call (`runOne({ sections, order })`). `saveTests` is
// window-only (it needs connected browser services) and lives in
// src/organisms/TestPanel/components/FullTestController.js alone; it never belonged on the hub path.
module.exports = function FullTestController({ FullTest } = {}) {
  this.runFullTest = (test = FullTest) => runFullTest(test);
};
