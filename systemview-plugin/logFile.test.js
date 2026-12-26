const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

// THE LOG FILE AT SIZE — the three fixes buAPI's night bought, each pinned to the failure it ends.
//
// Measured 2026-12-26: Basketball's log reached 682.6MB — past Node's ~512MiB string ceiling — and
// the service went SILENT: readFileSync threw, `catch { return [] }` answered "no entries", and
// rotation, which opened with the same readFileSync, died of the same throw first. Four correct
// empty reads over a file that held the rows, and no bound able to run at exactly the size that
// made the bound necessary. These tests pin the repaired contract:
//   1. a torn line is skipped alone — never grounds to answer nothing
//   2. a read that gives up SAYS so — one synthetic entry, never a clean empty
//   3. the tail is read as bytes — a partial first line is dropped, the rest answers
//   4. rotation bounds by SIZE before age, without ever holding the whole file as a string

const makeApp = () => {
  const modules = {};
  const listeners = {};
  const app = {
    module(name, Mod) {
      const inst = typeof Mod === "function" ? new Mod() : { ...Mod };
      inst.emit = () => {};
      modules[name] = inst;
      return inst;
    },
    before: () => {},
    after: () => {},
    on(evt, fn) {
      (listeners[evt] = listeners[evt] || []).push(fn);
    },
    loadService: () => {},
    useModule: (name) => modules[name],
    useService: () => ({}),
    getModules: () => modules,
    fire(evt, payload) {
      (listeners[evt] || []).forEach((fn) => fn.call(app, payload));
    },
  };
  return { app, modules };
};

const mount = (config = {}) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sv-logfile-"));
  const h = makeApp();
  const plugin = require("./index")({
    projectCode: "testproj",
    serviceId: "Svc",
    root,
    useSystemViewUI: false,
    writeManifest: false,
    ...config,
  });
  plugin(h.app, {});
  h.app.fire("ready", { connectionData: {}, modules: {}, routing: {}, services: {} });
  // The plugin resolves its own folder; find the file rather than assuming the layout.
  const hit = (dir) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, f.name);
      if (f.isDirectory()) {
        const r = hit(p);
        if (r) return r;
      } else if (f.name.endsWith(".logs")) return p;
    }
    return null;
  };
  const sv = h.modules.SystemView;
  sv.log("seed", { n: 0 }); // guarantees the file exists so hit() can find it
  return { sv, root, logFile: hit(root) };
};

const line = (scope, extra = {}) =>
  JSON.stringify({
    timestamp: new Date().toISOString(),
    projectCode: "testproj",
    serviceId: "Svc",
    module: "M",
    moduleMethod: "M",
    traceId: "internal",
    level: "log",
    scope,
    ...extra,
  }) + "\n";

test("a torn line is skipped alone — the read answers everything that parses, never empty", () => {
  const { sv, logFile } = mount();
  fs.appendFileSync(logFile, line("a"));
  fs.appendFileSync(logFile, '{"this is not json\n');
  fs.appendFileSync(logFile, line("b"));
  const got = sv.getLog({ limit: 10 });
  const scopes = got.map((e) => e.scope);
  assert.ok(scopes.includes("a") && scopes.includes("b"), `both good rows answer: ${scopes}`);
  assert.ok(!scopes.includes(undefined), "no unparsed ghost rows");
});

test("a read that gives up SAYS so — one synthetic error entry naming the failure, never a clean empty", () => {
  const { sv, logFile } = mount();
  // Make the path unreadable as a FILE: a directory opens but refuses read() with EISDIR.
  fs.rmSync(logFile);
  fs.mkdirSync(logFile);
  const got = sv.getLog({ limit: 5 });
  assert.strictEqual(got.length, 1, "exactly one synthetic entry");
  assert.strictEqual(got[0].scope, "log-read-failed");
  assert.strictEqual(got[0].level, "error");
  assert.ok(got[0].log && got[0].log.error, "the failure is named in the entry");
});

test("the tail is read as bytes — a first partial line is dropped and the newest rows still answer", () => {
  const { sv, logFile } = mount();
  // Build a file larger than the smallest read budget (1MB at small limits) so the tail read
  // starts mid-line: ~1.2MB of ~2KB lines.
  const pad = "x".repeat(2048);
  let blob = "";
  for (let i = 0; i < 600; i += 1) blob += line(`row-${i}`, { pad });
  fs.appendFileSync(logFile, blob);
  const got = sv.getLog({ limit: 5 });
  assert.strictEqual(got.length, 5);
  assert.strictEqual(got[got.length - 1].scope, "row-599", "the newest row is the last answered");
  for (const e of got) assert.ok(e.scope.startsWith("row-"), "every answered row parsed whole");
});

test("rotation bounds by SIZE before age — truncatedBytes reported, the file halved, the newest rows kept", () => {
  const { sv, logFile } = mount({ maxLogBytes: 8 * 1024 * 1024 }); // the floor
  const pad = "y".repeat(4096);
  const chunk = [];
  for (let i = 0; i < 100; i += 1) chunk.push(line(`bulk-${i}`, { pad }));
  const blob = chunk.join("");
  while (fs.statSync(logFile).size <= 9 * 1024 * 1024) fs.appendFileSync(logFile, blob);
  fs.appendFileSync(logFile, line("the-newest"));
  const before = fs.statSync(logFile).size;
  const result = sv.pruneLog();
  const after = fs.statSync(logFile).size;
  assert.ok(result.truncatedBytes > 0, "the size pass reports what it dropped, in bytes");
  assert.ok(after < before && after <= 5 * 1024 * 1024, `the file came down: ${before} -> ${after}`);
  const got = sv.getLog({ limit: 1 });
  assert.strictEqual(got[0].scope, "the-newest", "the newest record survived the truncation");
});
