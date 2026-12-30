// THE CONSOLE RUNTIME, proven where it can be — in a vm standing in for the page world.
//
// What this file covers is everything the runtime DECIDES: how use() resolves a name against the
// hub's registry and refuses in words, the echo rows its wraps push onto the current run, the
// credentialed shape of the transport, the G-31 race, and the cache with its fresh escape. What it
// deliberately does not cover: the real injection (window.systemlynx arriving a beat late), real
// cookies riding a real partition, and real services answering — that is the live half, proven
// through AutobotShell.Console.run once the shell serves it.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const RUNTIME = fs.readFileSync(path.join(__dirname, "console-runtime.js"), "utf8");

// One page world per test: a vm sandbox with the few globals the runtime reads, and recorders on
// every seam — what fetch was asked, what createClient was handed, what loadService was asked for.
function page({ entries = {}, loads = {}, fetchImpl, hub } = {}) {
  const seen = { fetches: [], loadServiceCalls: [], transports: [] };
  const hubUrl = (hub || "http://localhost:3000") + "/systemview/api";
  const hubService = {
    SystemView: {
      // the hub's own registry door — entries keyed by projectCode, like findProject answers
      getServices: async (project) => entries[project] || [],
    },
  };
  const sandbox = {
    window: { __SV_CONSOLE_LOAD_TIMEOUT: 150, __svConsole: { currentEcho: [] }, ...(hub ? { __SV_HUB: hub } : {}) },
    location: { origin: "http://localhost:3000" },
    setTimeout,
    clearTimeout,
    console,
    FormData: class { append() {} },
    fetch: fetchImpl || (async () => { throw new Error("no fetch stubbed for this test"); }),
  };
  sandbox.window.systemlynx = {
    createClient: (transport) => {
      seen.transports.push(transport);
      return {
        loadService: async (url, options) => {
          seen.loadServiceCalls.push({ url, options });
          if (url === hubUrl) return hubService;
          if (loads[url] === "hang") return new Promise(() => {});
          if (loads[url]) return loads[url];
          throw new Error("nothing serves " + url);
        },
      };
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(RUNTIME, sandbox);
  return { sandbox, seen };
}

const entry = (serviceId, serviceUrl) => ({ serviceId, system: { connectionData: { serviceUrl } } });

test("use() resolves a connected project through the hub's registry and loads its one service", async () => {
  const svc = { Users: { async exists() { return false; } } };
  const { sandbox, seen } = page({
    entries: { buAPI: [entry("Profiles", "http://localhost:4000/profiles/api")] },
    loads: { "http://localhost:4000/profiles/api": svc },
  });
  const loaded = await sandbox.window.use("buAPI");
  assert.ok(loaded.Users);
  assert.equal(seen.loadServiceCalls.at(-1).url, "http://localhost:4000/profiles/api");
});

test("an unknown project is refused with the registry named as the list", async () => {
  const { sandbox } = page({ entries: {} });
  await assert.rejects(() => sandbox.window.use("nope"), /not a connected project on the hub/);
});

test("a project hosting several services refuses until one is named — and project.Service names it", async () => {
  const svc = { Games: {} };
  const { sandbox } = page({
    entries: { buAPI: [entry("Profiles", "http://x/p"), entry("Basketball", "http://localhost:4001/bball/api")] },
    loads: { "http://localhost:4001/bball/api": svc },
  });
  await assert.rejects(() => sandbox.window.use("buAPI"), /hosts 2 services — name one: buAPI\.Profiles, buAPI\.Basketball/);
  const loaded = await sandbox.window.use("buAPI.Basketball");
  assert.ok(loaded.Games);
});

test("a registry entry with no serviceUrl is a stated refusal, not an undefined fetch", async () => {
  const { sandbox } = page({ entries: { ghost: [{ serviceId: "S", system: {} }] } });
  await assert.rejects(() => sandbox.window.use("ghost"), /carries no serviceUrl/);
});

test("the echo: a wrapped call lands on the CURRENT run's echo with args and duration — and a throw is echoed too", async () => {
  const svc = {
    Users: {
      async exists(q) { return { found: false, asked: q }; },
      async boom() { throw new Error("busted"); },
    },
  };
  const { sandbox } = page({
    entries: { buAPI: [entry("Profiles", "http://x/api")] },
    loads: { "http://x/api": svc },
  });
  const loaded = await sandbox.window.use("buAPI");
  const echo = sandbox.window.__svConsole.currentEcho;

  const answer = await loaded.Users.exists({ email: "x@y.z" });
  assert.equal(answer.found, false);
  assert.equal(echo.length, 1);
  assert.deepEqual(
    { service: echo[0].service, module: echo[0].module, method: echo[0].method, args: echo[0].args },
    { service: "buAPI", module: "Users", method: "exists", args: [{ email: "x@y.z" }] },
  );
  assert.equal(typeof echo[0].ms, "number");

  await assert.rejects(() => loaded.Users.boom(), /busted/);
  assert.equal(echo.length, 2);
  assert.match(echo[1].threw, /busted/);
});

test("the cache: a second use() does not reload — and fresh evicts, loading with forceReload", async () => {
  const svc = { M: {} };
  const { sandbox, seen } = page({
    entries: { p: [entry("S", "http://x/api")] },
    loads: { "http://x/api": svc },
  });
  await sandbox.window.use("p");
  const loadsAfterFirst = seen.loadServiceCalls.length;
  await sandbox.window.use("p");
  assert.equal(seen.loadServiceCalls.length, loadsAfterFirst); // cached — no second wire trip
  await sandbox.window.use("p", { fresh: true });
  assert.equal(seen.loadServiceCalls.length, loadsAfterFirst + 1);
  assert.deepEqual(seen.loadServiceCalls.at(-1).options, { forceReload: true });
});

test("G-31: a loadService that hangs is refused in words within the timeout, never a hang", async () => {
  const { sandbox } = page({ entries: { p: [entry("S", "http://dead/api")] }, loads: { "http://dead/api": "hang" } });
  await assert.rejects(() => sandbox.window.use("p"), /did not answer within 150ms.*G-31/s);
});

test("the transport carries credentials on every request and throws the error body on 400+", async () => {
  const fetches = [];
  const fetchImpl = async (url, init) => {
    fetches.push({ url, init });
    if (url.includes("bad")) return { status: 422, text: async () => JSON.stringify({ status: 422, message: "no such user" }) };
    return { status: 200, text: async () => JSON.stringify({ fine: true }) };
  };
  const { sandbox, seen } = page({ entries: { p: [entry("S", "http://x/api")] }, loads: { "http://x/api": { M: {} } }, fetchImpl });
  await sandbox.window.use("p"); // forces createClient — the transport is what it was handed
  const transport = seen.transports[0];

  const okAnswer = await transport.request({ url: "http://x/good", method: "post", body: { __arguments: [{ a: 1 }] } });
  assert.deepEqual(okAnswer, { fine: true });
  assert.equal(fetches[0].init.credentials, "include"); // G-168 inverted into the default
  assert.equal(fetches[0].init.method, "POST");
  assert.ok(String(fetches[0].init.body).includes("__arguments")); // the envelope, never a bare body

  await assert.rejects(
    () => transport.request({ url: "http://x/bad", method: "post", body: {} }),
    (e) => e && e.message === "no such user",
  );
});

test("at a foreign origin, __SV_HUB aims resolution at the hub rather than the page's own origin", async () => {
  // The slice-4 case: the shell evaluated this runtime into another app's context and said where
  // the hub lives first. location.origin stays the app's; the registry lookup must go to the hub.
  const svc = { M: {} };
  const { sandbox, seen } = page({
    hub: "http://the-hub:3999", // distinct from location.origin, so inheritance would visibly miss
    entries: { p: [entry("S", "http://x/api")] },
    loads: { "http://x/api": svc },
  });
  await sandbox.window.use("p");
  assert.equal(seen.loadServiceCalls[0].url, "http://the-hub:3999/systemview/api");
});

test("evaluating the runtime twice is idempotent — the first use survives", async () => {
  const { sandbox } = page({ entries: {} });
  const first = sandbox.window.use;
  vm.runInContext(RUNTIME, sandbox);
  assert.equal(sandbox.window.use, first);
});
