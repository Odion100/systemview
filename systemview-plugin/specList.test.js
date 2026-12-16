const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const { getSpecList } = require("./utils");

// THE SPEC LIST IS COMPARED, WHICH MAKES ITS SHAPE A CONTRACT.
//
// The window decides whether to republish its whole service array by comparing the spec list stored
// at registration against the one a save pushes. Two readers existed — this one returning
// {docs, tests} and SystemViewModule's own returning {docs, tests, actions} — so the two could
// never compare equal. The array was replaced on every push, every ServiceContext consumer got a
// new identity, and the saved-tests panel emptied and refetched for a save that changed no file
// list at all. His report: *"the saved test list just keeps refreshing… three times in a row."*

const specsDir = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "sv-specs-"));
  fs.mkdirSync(path.join(d, "docs"), { recursive: true });
  fs.mkdirSync(path.join(d, "tests"), { recursive: true });
  return d;
};

test("the spec list carries all three keys, so an absent one cannot read as a difference", () => {
  assert.deepStrictEqual(Object.keys(getSpecList(specsDir())).sort(), ["actions", "docs", "tests"]);
});

test("an absent actions/ reads as an empty list rather than throwing", () => {
  assert.deepStrictEqual(getSpecList(specsDir()).actions, []);
});

test("each list is sorted, so directory order cannot look like a change", () => {
  const d = specsDir();
  for (const n of ["z.json", "a.json", "m.json"]) fs.writeFileSync(path.join(d, "tests", n), "{}");
  assert.deepStrictEqual(getSpecList(d).tests, ["a.json", "m.json", "z.json"]);
});

// THE DEFECT ITSELF, written as the comparison the window actually makes.
test("two reads of an unchanged folder stringify identically", () => {
  const d = specsDir();
  fs.writeFileSync(path.join(d, "docs", "one.md"), "x");
  fs.writeFileSync(path.join(d, "tests", "t.json"), "{}");
  assert.strictEqual(JSON.stringify(getSpecList(d)), JSON.stringify(getSpecList(d)));
});

// AND THE CROSS-SIDE HALF: what the module pushes is what registration stored, because there is now
// one reader. Read off the source — the module must not carry a second local implementation.
test("SystemViewModule reads the shared list rather than keeping its own", () => {
  const src = fs.readFileSync(path.join(__dirname, "SystemViewModule.js"), "utf8");
  assert.match(src, /getSpecList: readSpecList/, "it should import the shared reader");
  assert.doesNotMatch(src, /docs: fs\.readdirSync/, "it should not read the spec folders itself");
});
