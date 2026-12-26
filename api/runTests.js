// RUNNING TESTS, AS A HUB CAPABILITY — the second half of the correction `api/probe.js` makes.
//
// The hub used to `require("../cli/runTests")` and call it in a "collect" mode. That is the CLI
// being the implementation with the hub as its caller, which is backwards: the CLI resolves services
// by making an HTTP call to the hub it is already inside, carries a cwd-relative cookie jar, logs to
// a terminal and answers with an exit code. None of that is orchestration — all of it is a
// terminal's assumptions, and under the hub they are silently wrong.
//
// What IS orchestration — transforming saved specs, resolving `{ use }` references, running the
// phases, evaluating — already lives in `testing-utilities/`, outside both faces. This file is the
// hub's own composition of it, and it answers with what a terminal never could: where each test
// lives, which services answered and which never replied, per-test timings, and the failing
// evaluations themselves rather than a printed transcript.
const { createClient } = require("systemlynx");
const { initializeSavedTests } = require("../testing-utilities/transformTests");
const { claimsOf } = require("../testing-utilities/stepClaims");
const { serviceClient, degradedService } = require("./serviceClient");

const FullTestController = require("../testing-utilities/FullTestController");
const { matchNamespace } = require("../cli/utils/matchNamespace");
const { headersFor } = require("./probe");

const Client = createClient();
const { runFullTest } = new FullTestController();

// THE CLIENT THE RUNNER USES CHECKS ITSELF AGAINST THE REGISTRY (api/serviceClient.js).
// `testing-utilities/` is shared with the BROWSER, which builds a client per page load and so
// never had this problem — which is exactly why the same saved test passed in the window and
// failed through the hub. The verification therefore belongs on the client the HUB hands in, and
// every hub test path inherits it: collecting the specs, resolving actions, and the connection
// each test opens to execute.
//
// PER RUN, not per process, so what it repaired is reported with the run that repaired it.
function verifiedClientFor(rebuilds, mismatched = []) {
  const c = Object.create(Client);
  c.createService = (cd) => {
    try {
      return serviceClient(Client, cd, {
        onRebuild: ({ serviceUrl, was, now }) => {
          // SAID OUT LOUD. A silent self-heal is how this hid for a week: the run would simply start
          // passing, and nobody would learn the hub had been answering with a stale surface.
          const recovered = was.filter((m) => !now.includes(m));
          if (recovered.length) rebuilds.push({ serviceUrl, recovered });
        },
      });
    } catch (e) {
      // A REGISTRY MISMATCH DOES NOT END THE RUN — it ends the specs that touch that service, and
      // says so on each of them. Measured by using the door: one stale method reference took 27
      // unrelated proofs down with it and answered with a single error string. Anything else still
      // throws: a mismatch is a FACT about the record, while an unreachable socket or a bad url is
      // the caller's problem and the collector already names those.
      if (!e || !e.registryMismatch) throw e;
      if (!mismatched.some((m) => m.at === cd.serviceUrl))
        mismatched.push({ serviceId: cd.serviceId || null, at: cd.serviceUrl, methods: e.registryMismatch });
      return degradedService(cd, e);
    }
  };
  return c;
}

const idOf = (s) => s.serviceId || (s.system && s.system.connectionData && s.system.connectionData.serviceId);
const nsOf = (t) => {
  const n = (t && t.namespace) || {};
  return [n.serviceId, n.moduleName, n.methodName].filter(Boolean).join(".");
};

// PROJECT-WIDE HEADERS, computed from the target project's own `.systemview/` and nowhere else.
// `extraHeaders` reaches every step flat, so this merges the headers for each of the project's
// service origins — the same shape `connect --save-session -g` makes deliberate on the CLI, and
// bounded to one project because the caller named one.
function headersOf(services, extra = {}) {
  const merged = {};
  for (const s of services) Object.assign(merged, headersFor(s.root, s.system.connectionData.serviceUrl));
  return { ...merged, ...extra };
}

// A project's services can share one specs folder, so `getTests` returns the whole folder from every
// service. Keep only the specs belonging to THIS service, or a shared spec runs once per sibling.
async function collectTests(services, client) {
  const lists = [];
  const unreachable = [];
  for (const service of services) {
    try {
      const svc = client.createService(service.system.connectionData);
      const list = (await svc.Plugin.getTests()) || [];
      lists.push(list.filter((t) => t && t.namespace && t.namespace.serviceId === idOf(service)));
    } catch {
      // A service that cannot be asked is NAMED, not silently counted as "no tests" — the difference
      // between "nothing to run" and "half your suite never got asked" is the whole answer.
      unreachable.push({ serviceId: idOf(service), at: service.system.connectionData.serviceUrl });
      lists.push([]);
    }
  }
  return { lists, unreachable };
}

// a `{ use }` reference carries the service that stores it, so only the services a test
// actually names are asked, and they are asked at once.
async function actionsOfService(service, client) {
  const out = {};
  try {
    const svc = client.createService(service.system.connectionData);
    if (!svc.Plugin || !svc.Plugin.getActions) return out;
    const id = idOf(service);
    for (const a of (await svc.Plugin.getActions()) || []) {
      if (!a || !a.name) continue;
      out[`${id}.${a.name}`] = a;
      if (!out[a.name]) out[a.name] = a;
    }
  } catch {
    /* an older plugin has no actions — not a failure */
  }
  return out;
}

async function actionMapFor(services, lists, client) {
  const wanted = new Set();
  (lists || []).flat().forEach((t) =>
    Object.values((t && t.sections) || {}).forEach((v) => {
      if (v && v.use) wanted.add(String(v.use));
    }),
  );
  if (!wanted.size) return {};
  const needed = new Set();
  wanted.forEach((ref) => {
    const dot = ref.indexOf(".");
    if (dot > 0) needed.add(ref.slice(0, dot));
  });
  const bare = [...wanted].some((r) => !r.includes("."));
  const chosen = services.filter((s) => bare || needed.has(idOf(s)));
  return Object.assign({}, ...(await Promise.all(chosen.map((s) => actionsOfService(s, client)))));
}

// ERRORS LIVE ON THE STEP, not on its evaluations. I wrote this reading `evaluations[].error` and the
// run came back `failed: 0` against a suite with a KNOWN deliberate failure — a green that would have
// been believed. The runner attaches `errors` to each step; that is the only thing to count.
const countErrors = (steps) => (steps || []).reduce((n, s) => n + ((s && s.errors ? s.errors.length : 0)), 0);


// DEAD WIRE, NAMED — not failed. When the registry itself says a service never answered
// (`unreachable`, above), a test whose every failure is connection noise did not RUN: it died
// dialing a socket the run already knew was dead. Counting that as "failed" buried four chat tests
// in standing red for weeks — a real regression would have been invisible inside it (the gap file
// gaps/CHAT_SUITE_ASSERTS_A_RETIRED_GATE_AND_SPRAYS_LIVE_ROOMS.md carries the chain). Two gates,
// both required: the registry must NAME an unreachable service, and every failure on the row must
// read as the wire, not the work — either the raw connect-error shapes or the dead service's own
// address. One real assertion failure on the row keeps the whole row failed.
// `\bconnect\b` AND NOT A BARE `connect`. The alternative is here for node's own
// "connect ECONNREFUSED 127.0.0.1:4300" wording, where `connect` is a word — and as a loose
// substring it also matched `getConnection`, `__setConnection` and `__connectionData`, which are
// three of the forty method names the "publishes no method" error helpfully ENUMERATES. So a
// service that answered and merely lacks a method was classified as a service that never answered,
// and `failed` stopped counting it — the summary then read "4 tests" above eight failing rows.
//
// Measured 2026-12-14 the moment cross-project proofs started executing (systemview G-80): the
// richer the error got, the more certain this guess became. Every real case the bare form caught is
// already caught by a more specific token on this same line, so the boundary costs nothing.
const WIRE_NOISE = /AggregateError|ECONNREFUSED|ECONNRESET|ENOTFOUND|EHOSTUNREACH|ETIMEDOUT|socket hang up|Network Error|\bconnect\b/i;
// WHOSE SERVICE THIS SPEC ASKS, against the list of services that did not answer. This is a FACT
// about the run, where the message sniffing below is a guess about a string — and the guess is the
// one that was missing the case that matters.
//
// MEASURED, and it is the whole reason this function exists: a call that never connects does not
// leave a socket error in the step's failures. The step records no result, every evaluation then
// compares against `undefined`, and what surfaces is
// `{ name: "typeError", expected: "boolean", received: "undefined" }` — an ASSERTION-shaped failure
// with no `message` at all. So `isDeadWire` read `""`, matched nothing, and twenty-one proofs
// against a dead service reported as twenty-one regressions. The address never appears because the
// thing that would have mentioned it never got to speak.
//
// A BLOCK SPANNING SEVERAL SERVICES is classified by the service its namespace names, which is its
// first step. That is deliberately narrow: if anything in the block could have run, the row is a
// failure, because a partial outage is not an excuse for the half that worked.
const servesUnreachable = (spec, unreachable) => {
  const want = String(((spec && spec.namespace) || {}).serviceId || "");
  if (!want) return false;
  return (unreachable || []).some((u) => String((u && u.serviceId) || "") === want);
};

function isDeadWire(failures, unreachable, spec) {
  if (!(unreachable || []).length) return false;
  // THE STRUCTURAL ANSWER FIRST, AND BEFORE THE FAILURES GUARD. A spec whose own service did not
  // answer is a dead wire whether or not it produced failures — and the no-failures case is the one
  // that mattered: `!failures.length` used to return false here, so a spec that ran NOTHING against
  // a service that was down came back neither failed nor dead, which left it green.
  //
  // Measured 2026-12-13, reported by buAPI off BUApp's RFC-59: nine proof chips, nine ticks, 1ms
  // total, 0ms each, against a service the very same line reported as "did not answer". A reader
  // and the bar cannot tell that from a document whose proofs run.
  if (servesUnreachable(spec, unreachable)) return true;
  if (!(failures || []).length) return false;
  const addrs = unreachable.map((u) => String(u.at || "").replace(/^https?:\/\//, "")).filter(Boolean);
  return failures.every((f) => {
    const msg = String((f && f.message) || "");
    return WIRE_NOISE.test(msg) || addrs.some((a) => a && msg.includes(a));
  });
}

// The failing comparison itself, not a rendered transcript — an agent can act on the values.
function failuresOf(sections, order) {
  const out = [];
  for (const name of order || [])
    for (const step of sections[name] || [])
      for (const err of (step && step.errors) || [])
        out.push({
          phase: name,
          step: (step && step.title) || null,
          ...(typeof err === "string" ? { message: err } : err),
        });
  return out;
}

// ── THE PER-TEST DEADLINE ───────────────────────────────────────────────────────────────────
//
// A method that HANGS used to hang the whole run with nothing said, and the row it eventually
// produced was worse than silence: with nothing returned, every evaluation reads `undefined` and
// the failures print as "expected boolean, got undefined" — which reads like a broken assertion
// instead of "the fixture never answered" (measured on Api.chatDeliveryRules and
// Api.chatPluginRoom, whose fixture services were not up). The runner already distinguishes "did
// not answer" for SERVICES through `unreachable`; this is the same honesty for one step.
//
// THE RACE IS ALL THERE IS, and its limit is worth stating: a promise cannot be cancelled, so the
// hung call is still out there after its row is written. What the deadline buys is that the RUN
// continues and SAYS what happened — the orphan dies when its socket does.
const DEADLINE = Symbol("deadline");

// A minute, because a real integration step against a live service can be slow and a deadline that
// fires on a working test is worse than no deadline at all. `SV_TEST_TIMEOUT_MS` moves it for a
// whole run; a spec's own `timeoutMs` moves it for one test.
const DEFAULT_TIMEOUT_MS = Number(process.env.SV_TEST_TIMEOUT_MS) > 0 ? Number(process.env.SV_TEST_TIMEOUT_MS) : 60000;

function withDeadline(work, ms) {
  let timer = null;
  const done = Promise.resolve(work).then(
    (v) => { clearTimeout(timer); return v; },
    (e) => { clearTimeout(timer); throw e; },
  );
  // A REJECTION STILL REJECTS: a test that THROWS is a different failure from one that hangs, and
  // this must not convert the first into the second.
  return Promise.race([
    done,
    // NOT UNREF'D, and that is the whole correctness of it: an unref'd timer lets the loop empty
    // before the deadline fires, so the race never resolves and the caller waits forever on the
    // thing meant to rescue it — measured the first time these claims ran, 8 of 14 cancelled with
    // "promise resolution is still pending but the event loop has already resolved". Cleared on
    // settle, so it holds the loop for at most one deadline.
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(DEADLINE), ms);
    }),
  ]);
}

/** The deadline for one spec: its own `timeoutMs` when it names a usable one, the run's otherwise. */
const limitFor = (spec, fallback = DEFAULT_TIMEOUT_MS) => {
  const n = Number(spec && spec.timeoutMs);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const saysMs = (ms) => (ms >= 1000 && ms % 1000 === 0 ? `${ms / 1000}s` : `${ms}ms`);

/**
 * THE ONLY FAILURE A TIMED-OUT ROW CARRIES. The evaluations are deliberately NOT reported: nothing
 * answered, so every comparison on the step is against `undefined`, and printing them is what made
 * a hang look like a broken assertion. One sentence that names the real cause beats twelve that
 * name a symptom of it.
 *
 * AND THE SENTENCE NAMES THE DEADLINE, NEVER A HANG — the runner cannot tell them apart. "The
 * method never answered" cost a peer an afternoon (buAPI, 2026-12-26): a bounded 60–90s step read
 * as a product hang, and the knob that would have cleared it (`timeoutMs` on the spec) was the
 * last thing anyone looked for because the message asserted a fact the runner does not have. Say
 * what was measured — the deadline passed — and hand the reader the knob at the point of failure.
 */
const timeoutFailure = (ms, step) => ({
  phase: "run",
  step: step || null,
  timedOut: true,
  message: `exceeded the ${saysMs(ms)} deadline — the method had not answered when the runner stopped waiting, so nothing it would have returned was asserted. A slow-but-finite step raises it with its own timeoutMs; SV_TEST_TIMEOUT_MS moves the whole run`,
});

/**
 * RUN A LIST OF SAVED-TEST-SHAPED SPECS. The one execution path, extracted so that the thing which
 * EXECUTES is independent of where the specs came from: `runTests` collects them from each service's
 * `Plugin.getTests()`, and `api/proofs.js` builds them out of a document's `:::run` blocks. Two
 * collectors, one engine — a second runner would mean a proof that passes in one place and not the
 * other, with no way to tell which answer is the real one.
 *
 * `specs` are on-disk shape (`{ namespace, title, Before, Main, …, sections, run }`); each comes back
 * as a row with its namespace, pass/fail, duration and — only when it failed — the comparisons.
 */
async function executeSpecs(
  specs,
  {
    services,
    client,
    actionMap = {},
    headers = {},
    bail = false,
    unreachable = [],
    timeoutMs = DEFAULT_TIMEOUT_MS,
    // THE RUNNER, INJECTABLE FOR ONE REASON: a deadline can only be asserted against something that
    // does not answer, and there is no way to make a real service hang on command.
    runOne = runFullTest,
  } = {},
) {
  const initialized = initializeSavedTests(
    specs,
    services,
    // the VERIFIED client, so the connection each test executes against is checked against the
    // registry too — this is the one that actually runs the method under test
    client,
    headersOf(services, headers),
    (name) => actionMap[name] || null,
  );

  const started = Date.now();
  const rows = [];
  for (let i = 0; i < initialized.length; i += 1) {
    const test = initialized[i];
    const { sections, order, title } = test;
    // THE NAMESPACE DOES NOT SURVIVE INITIALIZATION. `initializeSavedTests` returns sections+order and
    // drops `namespace`, so reading it off the initialized test produced "undefined.undefined.undefined"
    // on every row — visible, but only if you look. The spec it came from is still right here, in order.
    const spec = specs[i] || {};
    const at = Date.now();
    const limit = limitFor(spec, timeoutMs);
    const timedOut = (await withDeadline(runOne({ sections, order }), limit)) === DEADLINE;
    const failures = timedOut ? [timeoutFailure(limit, title || spec.title)] : failuresOf(sections, order);
    // CLASSIFIED WHERE THE ROW IS BUILT, so a document's run block gets the dead-wire rule for free
    // rather than only the saved-test face. The row keeps its failures either way — classification
    // changes the COUNT, never the evidence.
    const deadWire = isDeadWire(failures, unreachable, spec);
    // ASSERTIONS THE PARSER COULD NOT READ, carried here from `specFromRun` — systemlynx G-118. Read
    // off the spec for the same reason the dead-wire rule is classified here: a document's run block
    // is executed through this function too, so its proof rows get the third state for free instead
    // of each surface inventing one. A timeout zeroes it along with the assertion count — nothing
    // ran, so nothing was dropped from a run that did not happen.
    const dropped = timedOut ? 0 : Number(spec.dropped) > 0 ? Number(spec.dropped) : 0;
    // HOW MANY ASSERTIONS RAN, in the answer. An agent reading `passed: true` cannot tell four
    // assertions from none, and a step whose evaluations are all unsaved used to produce exactly
    // the same row as one that asserted everything (gaps/UNSAVED_EVALUATIONS…). The engine now
    // refuses that combination outright; this is the number that makes the refusal legible — and
    // that shows a suite quietly asserting less than its author thinks.
    //
    // COUNTED WHERE THE ROW IS BUILT, for the same reason the dead-wire rule is: a document's run
    // block is executed through this function too, so its proof rows carry the count for free.
    const asserted = (order || []).reduce(
      (n, name) => n + (sections[name] || []).reduce((m, s) => m + claimsOf(s).asserted, 0),
      0,
    );
    rows.push({
      namespace: nsOf(spec),
      title: title || spec.title || "",
      // NOTHING ASSERTED IS NOT A PASS. `!failures.length` answers "did anything go wrong", which is
      // a different question from "did anything happen" — and for a spec that never executed the
      // answer to the first is no. The count that distinguishes them is computed three lines above
      // this and was not being read: an agent reading `passed: true` could not tell four assertions
      // from none, and the row for each was identical.
      //
      // This is the verdict half of the same incident as the dead-wire rule above. A proof that did
      // not run is not a proof that failed, and it is not a proof that passed — it has no verdict.
      // AND A DROPPED ASSERTION TAKES THE VERDICT AWAY ENTIRELY (systemlynx G-118). `dropped > 0`
      // means the parser could not read one of this block's checks, so the block's verdict stops
      // being derivable from the ones that happened to parse: a tick would report a thinner run as
      // a clean one, which is the defect, and a cross would blame the service for the author's
      // syntax, which is the same lie pointing the other way. Neither. The surviving failures stay
      // on the row below — classification changes the COUNT, never the evidence.
      passed: !failures.length && asserted > 0 && !dropped,
      ...(dropped ? { inconclusive: true, dropped } : {}),
      ...(deadWire ? { deadWire: true } : {}),
      ...(timedOut ? { timedOut: true } : {}),
      // NOTHING RAN, SO NOTHING WAS ASSERTED. Reporting the step's assertion count after a timeout
      // would claim coverage the run never got.
      assertions: timedOut ? 0 : asserted,
      ms: Date.now() - at,
      // WHERE THE SPEC CAME FROM, when the collector attached one — a document's run block has no
      // file in `specs/tests/`, so without this a failing proof row names nothing a reader can open.
      ...(spec.at ? { at: spec.at } : {}),
      ...(failures.length ? { failures } : {}),
    });
    // A DEAD WIRE DOES NOT STOP THE RUN. Bailing on it would end a suite on a socket nobody was
    // testing, which is the opposite of what the classification is for.
    if (bail && failures.length && !deadWire) break;
  }
  return { rows, ms: Date.now() - started, ran: rows.length, total: initialized.length };
}

async function runTests(
  { projectCode, namespace, headers = {}, bail = false, dryRun = false, skip = [], timeoutMs } = {},
  connections = [],
) {
  if (!projectCode) return { error: "projectCode required" };
  const services = connections.filter((c) => c.projectCode === projectCode);
  // A NEAR-MISS ON CASE IS NAMED, NOT LEFT AS A DEAD END. Project codes match exactly — accepting a
  // different one silently would mask a real typo — but an agent's SLOT is `buapi` while the
  // project code is `buAPI`, so the natural thing to type is the one that finds nothing. Reported
  // by work-manager 2026-12-18, having read a spec off source instead of off a result because of it.
  const nearMiss =
    !services.length &&
    connections.find((c) => String(c.projectCode).toLowerCase() === String(projectCode).toLowerCase());
  if (!services.length) return { projectCode, error: `no connected services for ${projectCode}${nearMiss ? ` — did you mean "${nearMiss.projectCode}"? project codes match exactly` : ""}` };

  const rebuilds = [];
  // WHAT THE RUN HAD TO DEGRADE, collected as it goes — see verifiedClientFor.
  const mismatched = [];
  const client = verifiedClientFor(rebuilds, mismatched);
  const { lists, unreachable } = await collectTests(services, client);
  const skips = Array.isArray(skip) ? skip : [skip].filter(Boolean);
  const selected = lists
    .flat()
    .filter((t) => !namespace || matchNamespace(nsOf(t), namespace))
    .filter((t) => !skips.some((p) => matchNamespace(nsOf(t), p)));

  const where = {
    projectCode,
    services: services.map((s) => ({ serviceId: idOf(s), at: s.system.connectionData.serviceUrl, root: s.root || null })),
    ...(unreachable.length ? { unreachable } : {}),
  };

  if (!selected.length)
    return {
      ...where,
      tests: [],
      passed: 0,
      failed: 0,
      // WHY there is nothing to run is the useful half: a filter that matched nothing, a project with
      // no saved tests, and a service that never answered are three different problems, and the
      // terminal's "no tests" said none of them.
      error: unreachable.length
        ? `no tests to run — ${unreachable.map((u) => u.serviceId).join(", ")} did not answer`
        : namespace
        ? `no tests matching "${namespace}" in ${projectCode}`
        : `${projectCode} has no saved tests`,
    };

  if (dryRun)
    return {
      ...where,
      dryRun: true,
      tests: selected.map((t) => ({
        namespace: nsOf(t),
        title: t.title || "",
        sections: Object.keys(t.sections || {}),
      })),
    };

  const actionMap = await actionMapFor(services, lists, client);
  const { rows, ms, total } = await executeSpecs(selected, {
    services,
    client,
    actionMap,
    headers,
    bail,
    unreachable,
    timeoutMs: limitFor({ timeoutMs }),
  });

  return {
    ...where,
    ms,
    passed: rows.filter((r) => r.passed).length,
    // INCONCLUSIVE IS EXCLUDED HERE FOR THE SAME REASON A DEAD WIRE IS (G-118): a row with no
    // verdict is not a regression, and `!r.passed` alone sweeps every third state into `failed`.
    // That exact filter is what turned a service being down into a wall of red once already.
    failed: rows.filter((r) => !r.passed && !r.deadWire && !r.inconclusive).length,
    // Conditional here and UNCONDITIONAL in `runProofs` — deliberate, not drift. This is the
    // saved-test face, where specs come from files that the parser either reads or rejects outright,
    // so `dropped` cannot currently occur and a permanent `inconclusive: 0` would be noise. The
    // proof surfaces print the zero because there the missing number WAS the defect.
    ...(rows.some((r) => r.inconclusive) ? { inconclusive: rows.filter((r) => r.inconclusive).length } : {}),
    // HOW MANY HUNG, as its own number. A timeout is a failure — it is counted in `failed` — but a
    // run where three methods never answered is a different morning from one with three wrong
    // assertions, and the summary used to read identically.
    ...(rows.some((r) => r.timedOut) ? { timedOut: rows.filter((r) => r.timedOut).length } : {}),
    // the honest third number: tests that never really ran because a named service was down.
    // `unreachable` (in `where`, above) says who; this says how much it cost.
    ...(rows.some((r) => r.deadWire)
      ? {
          notRun: rows.filter((r) => r.deadWire).length,
          notUp: [...new Set((unreachable || []).map((u) => u.serviceId).filter(Boolean))],
        }
      : {}),
    // WHAT THE RUN HAD TO REPAIR BEFORE IT COULD RUN. Reported, not swallowed: a run that silently
    // fixed a stale client is a run that hid the reason the previous one failed.
    ...(rebuilds.length ? { rebuilt: rebuilds } : {}),
    // AND WHAT IT COULD NOT REPAIR. A service whose record disagrees with it answers every call
    // with that disagreement, so the specs touching it fail saying why — and this names it once at
    // the top rather than leaving a reader to infer it from identical failures.
    ...(mismatched.length ? { mismatched } : {}),
    ...(bail && rows.some((r) => !r.passed && !r.deadWire) && rows.length < total
      ? {
          stoppedEarly: true,
          notRun: total - rows.length + rows.filter((r) => r.deadWire).length,
        }
      : {}),
    tests: rows,
  };
}

module.exports = {
  runTests,
  withDeadline,
  limitFor,
  timeoutFailure,
  DEADLINE,
  DEFAULT_TIMEOUT_MS,
  collectTests,
  actionMapFor,
  countErrors,
  executeSpecs,
  servesUnreachable,
  verifiedClientFor,
  headersOf,
  idOf,
  isDeadWire,
};
