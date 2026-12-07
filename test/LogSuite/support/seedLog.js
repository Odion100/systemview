// test/LogSuite/support/seedLog.js — a SEEDING facilitator for the log-rotation spec.
//
// Mounted onto LogSuite's Plugin module via the plugin's `module` option (the same door
// Plugin.createMockUsers rides). It does ONE thing a user cannot do through any front door: write a
// log record with a BACKDATED timestamp, so the rotation claim (c-w-plugin-log-rotation, buAPI
// RFC-048 §4.9) has an aged line to be dropped. It makes NO pass/fail judgment — it seeds and
// reports what it wrote; the subject under test is SystemView.pruneLog, called in the spec's Main,
// and the assertions live there. A red in the seed step is about this file; a red in Main is about
// pruneLog. That separation is the whole point of keeping the facilitator dumb.
//
// The log path is handed in from LogSuite/index.js, computed the same way the plugin computes its
// LOG_FILE (root=cwd, dir=.systemview, serviceId=LogSuite) — one source for the path, next to the
// plugin config that determines it.
const fs = require("fs");

const line = (rec) => JSON.stringify(rec) + "\n";
const isoDaysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();

module.exports = function makeSeedLog(LOG_FILE) {
  // Clear the file, then write one aged record and one fresh one. Returns the ages it used and the
  // count, so the Before step asserts the seeding happened before Main trusts the prune.
  function seedAgedLog({ agedDays = 30, freshDays = 1 } = {}) {
    try {
      fs.writeFileSync(
        LOG_FILE,
        line({ timestamp: isoDaysAgo(agedDays), level: "log", scope: "seed-aged" }) +
          line({ timestamp: isoDaysAgo(freshDays), level: "log", scope: "seed-fresh" }),
      );
      return { seeded: 2, agedDays, freshDays, logFile: LOG_FILE };
    } catch (err) {
      return { seeded: 0, error: String((err && err.message) || err) };
    }
  }
  return { seedAgedLog };
};
