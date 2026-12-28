// WHERE A NEW PROJECT IS TOLD REPORTS GO.
//
// His catch, 2026-12-28, with heat and correctly: agents were still putting reports in
// `.systemview/`. They were not making a mistake — the initializer seeded the example report there
// AND the template it wrote told them to keep doing it, appending to `.systemview/reports.index.json`.
// Both were retired when the `<report>` leaf became what registers a document. Measured against the
// live registry the same day: 122 of 146 registered reports sit in `reports/` and 9 are left in
// `.systemview/`.
//
// `.systemview/` itself is NOT the problem and is not going anywhere — it holds chats, boards,
// service manifests, service logs and stats, code-comments, history and runs. It simply is not
// where a report goes.
//
// This pins the TEMPLATE because the template is what propagates: the seeded file is one document
// an agent deletes, and the instructions in it are what every later report copies.

const test = require("node:test");
const assert = require("node:assert");
const { reportTemplate } = require("./initProject.js");

test("the scaffolded report teaches the leaf, and carries one itself", () => {
  const out = reportTemplate("demo-code", "Svc");

  // THE POPULATION FIRST — this really is the report template and not some other string.
  assert.ok(out.includes("Example report"), "the template under test is the report one");
  assert.ok(out.length > 400, "and it is the whole document, not a stub");

  // IT CARRIES THE LEAF IT TEACHES. A seeded example that does not register itself is an example
  // of nothing: the Stage tab would open empty on a fresh project.
  assert.match(out, /<report\s+id="[^"]+"\s+by="demo-code"\s+as="[a-z]+"\s+retain="[^"]+"\s*\/>/,
    "the example registers itself by a <report> leaf naming this project");

  // AND IT SENDS THE READER TO `reports/`.
  assert.ok(out.includes("reports/"), "it names the folder reports actually live in");
  assert.ok(out.includes("retain"), "and explains the window, because expiring is what a report is for");
});

test("the scaffolded report no longer teaches the retired index", () => {
  const out = reportTemplate("demo-code", "Svc");

  // THE TWO RETIRED INSTRUCTIONS, each named so a regression fails by name rather than by a count.
  assert.ok(!out.includes("reports.index.json"),
    "no agent is told to append to the retired reports index");
  assert.ok(!/\.systemview\/report\./.test(out),
    "no agent is told to write a report into .systemview/");
  assert.ok(!/It lives in `?\.systemview/.test(out),
    "and the document does not claim reports live in .systemview/");
});
