// THE PROOFS COLLECTOR — collecting a document's runnable specs, and the two rules that keep the
// answer honest: a `cmd` is never one of them, and a document carrying several registration leaves
// is still ONE document.
//
// THE SUITE LEAVES HIS STORE ALONE. `collectProofs` reads the registry through an injected door, so
// nothing here touches ~/.autobot — but the override is set anyway, because a future edit that
// reaches for the real reader would otherwise write his rows silently.
process.env.AUTOBOT_DOCUMENTS = require("path").join(require("os").tmpdir(), `sv-proofs-test-${process.pid}.json`);

const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test, describe } = require("node:test");
const { collectProofs, scopeDocuments, bodyOf, arcOf } = require("./proofs");
const { specFromRun, parseSteps, toEvaluations, toArg } = require("../testing-utilities/runSpec");

// ---- the fixture tree -------------------------------------------------------------------------
const root = fs.mkdtempSync(path.join(os.tmpdir(), "sv-proofs-"));
const write = (rel, text) => {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, text);
  return rel;
};

// A document's inventory the way the shell's parse records it — kind, label, title, attrs and an
// exact span. These spans are the real ones: written from the files below rather than guessed.
const inventoryOf = (rel, specs) => specs.map((s) => ({ ...s, attrs: s.attrs || {} }));

const PLAN = write(
  "RFCs/RFC-900-a-plan.md",
  [
    "::rfc{id=RFC-900 arc=ARC-900-O1}", // 1
    "", // 2
    ":::run{title=\"two calls\"}", // 3
    '- Math.add { "a": 1, "b": 2 }', // 4
    "  - results.sum = 3", // 5
    "- Math.add(4, 5)", // 6
    ":::", // 7
    "", // 8
    ":::cmd", // 9
    "yarn test", // 10
    ":::", // 11
    "", // 12
    "::test[Math.chainUse]", // 13
  ].join("\n"),
);

const ARCDOC = write(
  "RFCs/arcs/ARC-900-the-arc.md",
  ["::arc{id=ARC-900 owner=sv}", "", ":::run{title=\"the arc's own\"}", '- Math.add { "a": 9 }', ":::"].join("\n"),
);

const PAIR = write(
  "RFCs/proofs/mock-pair.md",
  ["::report{id=FIX-900 as=spec retain=permanent}", "::rfc{id=MOCK-RFC-900}", "", ":::run{title=\"the walk\"}", '- Math.add { "a": 1 }', ":::"].join("\n"),
);

const BARE = write("RFCs/RFC-901-no-specs.md", "::rfc{id=RFC-901}\n\nnothing runnable in here\n");

const ROWS = [
  {
    id: "RFC-900",
    kind: "rfc",
    project: "sv",
    path: PLAN,
    arc: "ARC-900-O1",
    specs: inventoryOf(PLAN, [
      { kind: "run", label: "", title: "two calls", line: 3, end: 7 },
      { kind: "test", label: "Math.chainUse", title: "", line: 13, end: 13 },
    ]),
  },
  {
    id: "ARC-900",
    kind: "arc",
    project: "sv",
    path: ARCDOC,
    specs: inventoryOf(ARCDOC, [{ kind: "run", label: "", title: "the arc's own", line: 3, end: 5 }]),
  },
  // ONE FILE, TWO LEAVES, TWO ROWS — each carrying the same inventory.
  {
    id: "FIX-900",
    kind: "report",
    project: "sv",
    path: PAIR,
    specs: inventoryOf(PAIR, [{ kind: "run", label: "", title: "the walk", line: 4, end: 6 }]),
  },
  {
    id: "MOCK-RFC-900",
    kind: "rfc",
    project: "sv",
    path: PAIR,
    specs: inventoryOf(PAIR, [{ kind: "run", label: "", title: "the walk", line: 4, end: 6 }]),
  },
  { id: "RFC-901", kind: "rfc", project: "sv", path: BARE },
  // ANOTHER PROJECT's document, which must never be collected.
  { id: "RFC-902", kind: "rfc", project: "other", path: "x.md", specs: inventoryOf("x.md", [{ kind: "run", line: 1, end: 3 }]) },
];

const registry = ({ projectCode } = {}) => ROWS.filter((r) => !projectCode || r.project === projectCode);
const deps = { registry, rootOf: (pc) => (pc === "sv" ? root : "") };

describe("collectProofs — the scope picks the documents", () => {
  test("a project collects every document that carries a spec, and nothing that doesn't", () => {
    const got = collectProofs({ projectCode: "sv" }, deps);
    assert.deepStrictEqual(
      got.documents.map((d) => d.id),
      ["RFC-900", "ARC-900", "FIX-900"],
      "RFC-901 has no specs; MOCK-RFC-900 is the same FILE as FIX-900",
    );
    assert.strictEqual(got.specs, 4, "two in the plan, one in the arc, one in the pair");
  });

  test("another project's documents are never collected", () => {
    assert.ok(!collectProofs({ projectCode: "sv" }, deps).documents.some((d) => d.project !== "sv"));
    assert.strictEqual(collectProofs({ projectCode: "other" }, deps).documents.length, 1);
  });

  test("a document scope is that document alone", () => {
    const got = collectProofs({ projectCode: "sv", document: "RFC-900" }, deps);
    assert.deepStrictEqual(got.documents.map((d) => d.id), ["RFC-900"]);
    assert.deepStrictEqual(got.scope, { document: "RFC-900" });
  });

  test("an objective scope is the plans pointed at THAT objective", () => {
    assert.deepStrictEqual(
      collectProofs({ projectCode: "sv", objective: "ARC-900-O1" }, deps).documents.map((d) => d.id),
      ["RFC-900"],
    );
    assert.deepStrictEqual(
      collectProofs({ projectCode: "sv", objective: "ARC-900-O2" }, deps).documents.map((d) => d.id),
      [],
      "an objective nobody planned collects nothing — it does not fall back to the arc",
    );
  });

  test("an arc scope is its own document plus every plan on any of its objectives", () => {
    assert.deepStrictEqual(
      collectProofs({ projectCode: "sv", arc: "ARC-900" }, deps).documents.map((d) => d.id).sort(),
      ["ARC-900", "RFC-900"],
    );
  });

  // 2026-11-16 — ARCS NEST. A child arc attaches to a parent objective as a plan
  // (`arc=<PARENT>-O-<name>` on its own leaf), so an arc scope is the CLOSURE: the arc, its plans,
  // its child arcs, their plans, all the way down — and a cycle terminates instead of looping.
  describe("an arc scope recurses through child arcs", () => {
    const CHILD = { id: "ARC-910", kind: "arc", project: "sv", path: "RFCs/arcs/child.md", arc: "ARC-900-O2", specs: [{ kind: "run", line: 3, end: 5, attrs: {} }] };
    const GRANDPLAN = { id: "RFC-911", kind: "rfc", project: "sv", path: "RFCs/RFC-911.md", arc: "ARC-910-O-the-piece", specs: [{ kind: "run", line: 3, end: 5, attrs: {} }] };

    test("a child arc and ITS plans are collected — all the way down, named objective ids included", () => {
      const rows = [...ROWS, CHILD, GRANDPLAN];
      assert.deepStrictEqual(
        scopeDocuments(rows, { arc: "ARC-900" }).map((r) => r.id).sort(),
        ["ARC-900", "ARC-910", "RFC-900", "RFC-911"],
        "the parent's scope holds the child arc and the grandchild plan",
      );
      assert.deepStrictEqual(
        scopeDocuments(rows, { arc: "ARC-910" }).map((r) => r.id).sort(),
        ["ARC-910", "RFC-911"],
        "the child filtered on its own stays its own scope — depth is navigated, never drawn",
      );
    });

    test("a cycle terminates at the repeat instead of looping — A→B→A collects each once", () => {
      const A = { id: "ARC-A", kind: "arc", project: "sv", path: "a.md", arc: "ARC-B-O1", specs: [{ kind: "run", line: 1, end: 2, attrs: {} }] };
      const B = { id: "ARC-B", kind: "arc", project: "sv", path: "b.md", arc: "ARC-A-O1", specs: [{ kind: "run", line: 1, end: 2, attrs: {} }] };
      assert.deepStrictEqual(
        scopeDocuments([A, B], { arc: "ARC-A" }).map((r) => r.id).sort(),
        ["ARC-A", "ARC-B"],
        "both documents, each exactly once — the walk refuses the second visit",
      );
    });
  });

  test("a document carrying two leaves is collected ONCE — deduped by path, not by row", () => {
    const ids = collectProofs({ projectCode: "sv" }, deps).documents.map((d) => d.id);
    assert.ok(ids.includes("FIX-900") && !ids.includes("MOCK-RFC-900"), "one of the pair, never both");
    // The guard that matters: the spec count cannot double because a fixture declared a second leaf.
    assert.strictEqual(
      scopeDocuments(registry({ projectCode: "sv" }), {}).filter((r) => r.path === PAIR).length,
      1,
    );
  });

  test("projectCode is required — a collector with no project would answer for the whole machine", () => {
    assert.strictEqual(collectProofs({}, deps).error, "projectCode required");
  });
});

describe("the span is the address — a body is sliced, never re-parsed", () => {
  const lines = fs.readFileSync(path.join(root, PLAN), "utf8").split("\n");

  test("bodyOf returns exactly what sits between the fences", () => {
    const body = bodyOf(lines, { line: 3, end: 7 });
    assert.deepStrictEqual(body.split("\n"), [
      '- Math.add { "a": 1, "b": 2 }',
      "  - results.sum = 3",
      "- Math.add(4, 5)",
    ]);
    assert.ok(!/:::/.test(body), "neither fence is in the body");
  });

  test("a leaf block has no body — a one-line ::test cannot be sliced into steps", () => {
    assert.strictEqual(bodyOf(lines, { line: 13, end: 13 }), "");
  });
});

describe("arcOf — a plan's objective address names its arc", () => {
  test("an objective address reduces to its arc", () => {
    assert.strictEqual(arcOf("ARC-004-O2"), "ARC-004");
    assert.strictEqual(arcOf("arc-004-o2"), "ARC-004", "case is not a different arc");
  });

  // THE BUG THIS CAUGHT, and the reason the rule is the shell's and not a narrower copy: written as
  // `/^(ARC-\d+)(?:-O\d+)?$/` it matched nothing in the fixture whose arc is MOCK-ARC, so an
  // arc-scoped run collected the arc's own document and NONE of its six plans — and reported the
  // shrink as "1 passed", which reads like a pass.
  test("AN ARC ID DOES NOT HAVE TO LOOK LIKE ARC-004", () => {
    assert.strictEqual(arcOf("MOCK-ARC-O3"), "MOCK-ARC");
    assert.strictEqual(arcOf("SOME-LONG-NAME-O12"), "SOME-LONG-NAME");
  });

  test("THE OBJECTIVE ID IS A NAME, NOT A POSITION — O-feed-rows reduces like O2 does, at the LAST -O", () => {
    assert.strictEqual(arcOf("MOCK-ARC-O-feed-rows"), "MOCK-ARC");
    assert.strictEqual(arcOf("A-O-x-O-y"), "A-O-X", "greedy: an arc carrying -O in its own id splits at the last suffix");
    assert.strictEqual(arcOf("MOCK-ARC-O-"), "", "a bare O- with nothing after it is not an address");
  });

  test("anything that is not an objective address names no arc", () => {
    assert.strictEqual(arcOf("RFC-073"), "", "a plan with no objective suffix serves no objective");
    assert.strictEqual(arcOf("ARC-004"), "", "an arc id is matched by the row's own id, not through here");
    assert.strictEqual(arcOf(""), "");
    assert.strictEqual(arcOf(null), "");
  });

  // And the scope that bug broke, end to end over the fixture's own shape.
  test("an arc scope reaches a plan whose arc id is not ARC-nnn", () => {
    const rows = [
      { id: "MOCK-ARC", kind: "arc", project: "sv", path: "a.md", specs: [{ kind: "run", line: 1, end: 3 }] },
      { id: "MOCK-RFC-2", kind: "rfc", project: "sv", path: "b.md", arc: "MOCK-ARC-O3", specs: [{ kind: "run", line: 1, end: 3 }] },
      { id: "OTHER", kind: "rfc", project: "sv", path: "c.md", arc: "OTHER-ARC-O1", specs: [{ kind: "run", line: 1, end: 3 }] },
    ];
    assert.deepStrictEqual(
      scopeDocuments(rows, { arc: "MOCK-ARC" }).map((r) => r.id),
      ["MOCK-ARC", "MOCK-RFC-2"],
      "the arc and its plan, and never another arc's plan",
    );
  });
});

// ---- the builder: the half that has to agree with the window ----------------------------------
//
// These are the SAME assertions the window's own run-block tests make, run against the CJS half. The
// two implementations cannot import each other (webpack's module scope forbids `src/` reaching above
// itself, and `src/` is not in the package's `files`), so this is what holds them together: a drift
// between headless and on-screen fails here instead of surfacing as a proof that runs differently in
// the two places.
describe("runSpec — the headless builder matches the window's grammar", () => {
  test("steps, nested assertions and the call form", () => {
    const steps = parseSteps('- Math.add { "a": 1, "b": 2 }\n  - results.sum = 3\n- Math.add(4, 5)');
    assert.strictEqual(steps.length, 2, "the indented bullet is an assertion, not a third step");
    assert.deepStrictEqual(steps[0].checks, ["results.sum = 3"]);
    assert.strictEqual(steps[1].rest, "(4, 5)");
  });

  test("a `use:` line stays a shared-action reference", () => {
    assert.deepStrictEqual(parseSteps("- use: seedSum"), [{ use: "seedSum" }]);
  });

  test("`expect` and ✓ are accepted spellings of the same assertion", () => {
    const steps = parseSteps("- Math.add(1)\n  - expect results.sum = 1\n  - ✓ results.ok = true");
    assert.deepStrictEqual(steps[0].checks, ["results.sum = 1", "results.ok = true"]);
  });

  test("evaluations carry their validator by the type of the value", () => {
    const [num, bool, str, like, min] = toEvaluations([
      "results.sum = 3",
      "results.ok = true",
      'results.label = "first"',
      "results.name ~ ser_",
      "results.count >= 1",
    ]);
    assert.deepStrictEqual(num.validations, [{ name: "numEquals", value: 3 }]);
    assert.deepStrictEqual(bool.validations, [{ name: "boolEquals", value: true }]);
    assert.deepStrictEqual(str.validations, [{ name: "strEquals", value: "first" }]);
    assert.deepStrictEqual(like.validations, [{ name: "isLike", value: "ser_" }]);
    assert.deepStrictEqual(min.validations, [{ name: "min", value: 1 }], ">= maps onto the validator's inclusive bound");
  });

  test("an unreadable assertion is DROPPED AND COUNTED, never silently passed", () => {
    assert.strictEqual(toEvaluations(["this is not an assertion"]).length, 0);
    const built = specFromRun(
      { src: "- Math.add(1)\n  - this is not an assertion", kind: "container" },
      { projectCode: "sv", serviceId: "Test" },
      [],
    );
    assert.strictEqual(built.Main.length, 1, "the step still runs");
    assert.match(built.problems[0], /couldn't be read/, "and the run says what it dropped");
    // AND THE NUMBER REACHES THE RESULT, not only `problems` (systemlynx G-118). THIS TEST'S TITLE
    // WAS TRUE OF NOTHING IT CHECKED: it asserted the step still runs and the NOTICE says
    // something, and the notice was never the problem — it renders in a different section from
    // the one a reader reads. It was green through the whole defect and would have stayed green.
    // Named here so nobody later offers it as the proof. `dropped` is the half that was missing.
    assert.strictEqual(built.dropped, 1, "the dropped count is RETURNED, which is what the verdict reads");
  });

  // ──────────────────────────────────────────────────────────────────────────────────────────
  // G-118's ACCEPTANCE CRITERION, and it is a MUTATION test by construction: the gap's exact
  // case is one readable assertion beside one unreadable one in the same block. Under the old
  // code that block reported PASSED — there was always something left to pass on, which is
  // precisely why nobody caught it. All-unreadable already failed honestly (zero assertions is
  // not a pass) and none-unreadable passed honestly; only the PARTIAL case was the hole.
  test("G-118 — a PARTIALLY unreadable block has no verdict: not a pass, not a fail", () => {
    const built = specFromRun(
      {
        src: [
          "- Math.add(1, 2)",
          "  - results.sum = 3",
          "  - this line is not an assertion",
          "  - neither is this one",
        ].join("\n"),
        kind: "container",
      },
      { projectCode: "sv", serviceId: "Test" },
      [],
    );
    assert.strictEqual(built.Main.length, 1, "the step is still built and still executes");
    assert.strictEqual(built.Main[0].savedEvaluations.length, 1, "the readable assertion survives and still runs");
    assert.strictEqual(built.dropped, 2, "and BOTH unreadable ones are counted into the result");

    // THE VERDICT THE ROW WOULD CARRY. `executeSpecs` reads `spec.dropped`; this is that rule,
    // stated where it can fail. Under the old code `dropped` was undefined here, so the row was a
    // clean pass on the one assertion that happened to parse.
    const rowPassed = (failures, asserted, dropped) => !failures && asserted > 0 && !dropped;
    assert.strictEqual(rowPassed(0, 1, built.dropped), false, "a surviving assertion passing does NOT make the block pass");
    assert.strictEqual(rowPassed(0, 1, 0), true, "and with nothing dropped the same block passes — the check bites only on the hole");
  });

  test("G-118 — the two honest neighbours are untouched: all-readable passes, zero-assertion still fails", () => {
    const clean = specFromRun(
      { src: "- Math.add(1, 2)\n  - results.sum = 3", kind: "container" },
      { projectCode: "sv", serviceId: "Test" },
      [],
    );
    assert.strictEqual(clean.dropped, 0, "nothing dropped");
    assert.strictEqual(clean.Main[0].savedEvaluations.length, 1);

    // Zero assertions is the case that ALREADY failed honestly, and must keep doing so — the
    // engine refuses a step that asserts nothing, so this is not newly inconclusive.
    const bare = specFromRun({ src: "- Math.add(1, 2)", kind: "container" }, { projectCode: "sv", serviceId: "Test" }, []);
    assert.strictEqual(bare.dropped, 0, "nothing was DROPPED — there was nothing written to drop");
    assert.strictEqual(bare.Main[0].savedEvaluations.length, 0, "and it asserts nothing, which is the already-failing case");
  });

  test("a tv() reference is lifted out of the payload into targetValues", () => {
    const arg = toArg('{ "base": tv(steps[0].results.sum) }');
    assert.strictEqual(arg.input.base, "test.steps[0].results.sum", "rooted at test. for the engine");
    assert.deepStrictEqual(arg.targetValues[0].source_map, ["input", "base"]);
  });

  test("a non-JSON argument stays a string — the engine resolves it at run time", () => {
    assert.strictEqual(toArg("user-random(6)@test.com").input, "user-random(6)@test.com");
    assert.strictEqual(toArg("user-random(6)@test.com").input_type, "string");
  });

  test("a `use:` before the first call runs BEFORE main, and after it runs after", () => {
    const built = specFromRun(
      { src: "- use: seedSum\n- Math.add(1)\n- use: cleanup", kind: "container" },
      { projectCode: "sv", serviceId: "Test" },
      [],
    );
    assert.deepStrictEqual(built.run, ["seedSum", "main", "cleanup"]);
    assert.deepStrictEqual(built.sections.seedSum, { use: "seedSum" });
  });

  test("a step's {title=} is its label, and is not mistaken for an argument", () => {
    const built = specFromRun(
      { src: '- Math.add({ "a": 1 }){title="adds two"}', kind: "container" },
      { projectCode: "sv", serviceId: "Test" },
      [],
    );
    assert.strictEqual(built.Main[0].title, "adds two");
    assert.deepStrictEqual(built.Main[0].args[0].input, { a: 1 });
  });

  test("the object shorthand also ends in braces and is left alone as data", () => {
    const built = specFromRun(
      { src: '- Math.add { "a": 1 }', kind: "container" },
      { projectCode: "sv", serviceId: "Test" },
      [],
    );
    assert.deepStrictEqual(built.Main[0].args[0].input, { a: 1 }, "JSON is `\"key\":`, an attribute is `key=`");
  });

  test("a two-segment step with no service in scope resolves off the connection tree", () => {
    const services = [
      {
        projectCode: "sv",
        system: { connectionData: { serviceId: "Test", modules: [{ name: "Math", methods: [{ name: "add" }] }] } },
      },
    ];
    const built = specFromRun({ src: "- Math.add(1)", kind: "container" }, { projectCode: "sv" }, services);
    assert.strictEqual(built.Main[0].namespace.serviceId, "Test", "found by asking which service has Math.add");
  });

  test("and when nothing in the project answers, the step is a PROBLEM, not a pass", () => {
    const built = specFromRun({ src: "- Nope.missing(1)", kind: "container" }, { projectCode: "sv" }, []);
    assert.strictEqual(built.Main.length, 0);
    assert.match(built.problems[0], /no connected service in sv has "Nope.missing"/);
  });

  test("a run block's address is its first step's namespace — never undefined.undefined", () => {
    const built = specFromRun(
      { src: "- Math.add(1)", attrs: { title: "two calls" }, kind: "container" },
      { projectCode: "sv", serviceId: "Test" },
      [],
    );
    assert.strictEqual(built.title, "two calls");
    assert.deepStrictEqual(built.namespace, { projectCode: "sv", serviceId: "Test", moduleName: "Math", methodName: "add" });
    assert.strictEqual(specFromRun({ src: "", kind: "container" }, {}, []).namespace, null, "no steps, no address");
  });

  test("the saved form (::run[name]) is one `use` section and nothing else", () => {
    const built = specFromRun({ src: "", label: "seedSum", kind: "leaf" }, { projectCode: "sv" }, []);
    assert.deepStrictEqual(built.run, ["seedSum"]);
    assert.strictEqual(built.Main.length, 0);
  });

  test("a ::run naming nothing says so rather than building an empty run", () => {
    const built = specFromRun({ src: "", kind: "leaf" }, {}, []);
    assert.match(built.problems[0], /name an action/);
  });
});

process.on("exit", () => fs.rmSync(root, { recursive: true, force: true }));

// ── THE POOL FOLLOWS THE BLOCK'S DECLARED PROJECT ────────────────────────────────────────────────
// MEASURED 2026-11-07. A report in one project proved the hub's own board door — the hub connected
// to ITSELF, registering as `connected-services/systemview` — and its run blocks carried
// `{project=connected-services}`. The window honours that attribute when it picks a service pool;
// this runner read the same attribute into the step SCOPE while handing the builder a pool filtered
// to the DOCUMENT's project. Every step resolved to nothing, and the then-live runner counted the
// empty case as passed: three green checks over zero executed calls.
//
// One project's pool either way — the declared one beats the implied one, and a serviceId is never
// matched across projects, because `Test` already exists in two of them.
describe("runProofs — a block that names a project resolves against THAT project's services", () => {
  const { runProofs } = require("./proofs");

  const docRel = write(
    "r/report.cross.md",
    [
      '::report{id="cross" as=spec retain=30d}',
      "",
      ":::run{title=\"through the hub's own door\" project=hubworld}",
      '- systemview.Agent.board({ "projectCode": "sv-test", "brief": true })',
      "  ✓ results.of = 0",
      ":::",
      "",
    ].join("\n"),
  );

  const registry = () => [
    {
      id: "cross", kind: "report", project: "sv-test", path: docRel,
      specs: [{ kind: "run", line: 3, end: 6, title: "through the hub's own door", attrs: { project: "hubworld" } }],
    },
  ];
  const service = (projectCode, serviceId) => ({
    projectCode,
    serviceId,
    // 127.0.0.1:1 REFUSES INSTANTLY — the runner still calls every service in the document's pool to
    // collect saved tests, and a stub URL that merely resolves nowhere hangs the suite for two
    // minutes. Unreachable-fast is the honest stub: the runner marks it and moves on.
    system: { connectionData: { serviceUrl: `http://127.0.0.1:1/${serviceId}`, serviceId, modules: [{ name: "Agent", methods: [{ fn: "board" }] }] } },
  });

  test("the declared project's service resolves the step — the document's own pool never saw it", async () => {
    const out = await runProofs(
      { projectCode: "sv-test", document: "cross", dryRun: true },
      { registry, rootOf: () => root, connections: [service("sv-test", "TestService"), service("hubworld", "systemview")], collectTests: async () => ({ lists: [] }) },
    );
    assert.ok(!out.error, JSON.stringify(out));
    assert.strictEqual((out.tests || []).length, 1, "the block BUILT — its step found the hub's service");
    assert.strictEqual(out.tests[0].namespace.serviceId, "systemview");
    assert.ok(!(out.problems || []).length, JSON.stringify(out.problems || []));
  });

  test("a declared project with nothing connected is a NAMED problem, never a quiet empty pass", async () => {
    const out = await runProofs(
      { projectCode: "sv-test", document: "cross", dryRun: true },
      { registry, rootOf: () => root, connections: [service("sv-test", "TestService")], collectTests: async () => ({ lists: [] }) },
    );
    assert.strictEqual((out.tests || []).length, 0, "nothing built — and that is said, not passed");
    const said = (out.problems || []).map((x) => x.problem).join(" | ");
    assert.match(said, /no connected services for "hubworld", which this block names/);
  });

  // RFC-084 — a ::test CHIP may name another project too, and the collection pool has to follow it.
  // Before this, only :::run blocks honoured `attrs.project`; a chip only ever collected from the
  // document's own project, so a cross-project claim (its RFC in one repo, its spec in another)
  // could never resolve its own proof.
  const chipDoc = write(
    "r/report.chip.md",
    [
      '::report{id="chip" as=spec retain=30d}',
      "",
      "::test[Other.Widgets.build]{project=otherworld}",
      "",
    ].join("\n"),
  );
  const chipRegistry = () => [
    { id: "chip", kind: "report", project: "sv-test", path: chipDoc, specs: [{ kind: "test", line: 3, end: 3, label: "Other.Widgets.build", attrs: { project: "otherworld" } }] },
  ];

  test("a ::test chip naming another project collects that project's saved tests", async () => {
    const savedInOther = {
      title: "builds a widget",
      namespace: { serviceId: "Other", moduleName: "Widgets", methodName: "build" },
    };
    const out = await runProofs(
      { projectCode: "sv-test", document: "chip", dryRun: true },
      {
        registry: chipRegistry,
        rootOf: () => root,
        connections: [service("sv-test", "TestService"), service("otherworld", "Other")],
        // collect is only handed the pool — assert the OTHER project's service made it in.
        collectTests: async (pool) => ({
          lists: pool.some((s) => s.projectCode === "otherworld") ? [[{ ...savedInOther, projectCode: "otherworld" }]] : [],
          unreachable: [],
        }),
      },
    );
    assert.ok(!out.error, JSON.stringify(out));
    assert.strictEqual((out.tests || []).length, 1, "the chip resolved against otherworld's saved tests");
    assert.strictEqual(out.tests[0].namespace.moduleName, "Widgets");
    assert.ok(!(out.problems || []).length, JSON.stringify(out.problems || []));
  });

  // THE DECLARED PROJECT BOUNDS THE MATCH, NOT ONLY THE POOL. Reported by buAPI 2026-12-18, the
  // second independent instance in a day. On BUApp's RFC-72 a chip reading
  // `<test project="buAPI">Networking.Plugin.specAnonymousForumRead</test>` came back PASSED in
  // 79ms against BUApp's OWN Test on :4700, while buAPI's Networking on :5100 was never dialled —
  // the chip's project pulled buAPI's services into the pool, and then the label was compared
  // against every pooled service's saved tests, so the invoking project's own test won on a tail
  // match. Eleven claims were about to be repointed at that shape; a green chip that never reached
  // the service it names is worse than a red one, because the shape invites trust.
  test("the chip's project bounds the MATCH — the invoking project's same-named test cannot win", async () => {
    const here = { title: "the invoking project's own", namespace: { projectCode: "sv-test", serviceId: "TestService", moduleName: "Other.Widgets", methodName: "build" } };
    const there = { title: "the one the chip names", namespace: { projectCode: "otherworld", serviceId: "Other", moduleName: "Widgets", methodName: "build" } };
    const out = await runProofs(
      { projectCode: "sv-test", document: "chip", dryRun: true },
      {
        registry: chipRegistry,
        rootOf: () => root,
        connections: [service("sv-test", "TestService"), service("otherworld", "Other")],
        collectTests: async () => ({ lists: [[here, there]], unreachable: [] }),
      },
    );
    assert.ok(!out.error, JSON.stringify(out));
    assert.strictEqual((out.tests || []).length, 1, "one spec, not both — the label alone matches each");
    assert.strictEqual(out.tests[0].namespace.projectCode, "otherworld", "and it is the project the chip NAMED");
  });

  // AND WHEN THE NAMED PROJECT HAS NOTHING MATCHING, THAT IS SAID — never satisfied by a lookalike
  // next door. This is the half that turns a silent wrong pass into a readable miss.
  test("a chip whose named project has no such test says so, and does not borrow one", async () => {
    const here = { title: "the invoking project's own", namespace: { projectCode: "sv-test", serviceId: "TestService", moduleName: "Other.Widgets", methodName: "build" } };
    const out = await runProofs(
      { projectCode: "sv-test", document: "chip", dryRun: true },
      {
        registry: chipRegistry,
        rootOf: () => root,
        connections: [service("sv-test", "TestService"), service("otherworld", "Other")],
        collectTests: async () => ({ lists: [[here]], unreachable: [] }),
      },
    );
    assert.strictEqual((out.tests || []).length, 0, "nothing ran — the lookalike was not borrowed");
    const said = (out.problems || []).map((x) => x.problem).join(" | ");
    assert.match(said, /no saved test matching "Other.Widgets.build" in project "otherworld", which this chip names/);
  });

  // THE FOOTER NAMES WHAT IT RAN AGAINST, which is the EXECUTION pool. Reported by buAPI
  // 2026-12-18 from the opposite direction to the bound above: their chips executed correctly and
  // the summary still said "ran against: Test :4700" — the invoking project's service — while
  // naming that same service under "did not answer". The run was right and only the footer made it
  // read as hollow, which cost half an hour looking for a bug that was not there.
  //
  // NOT A DRY RUN: a dry run builds no execution pool because nothing is executed, so the claim
  // only means anything on the real path. `execute` is stubbed; the assertion is about what the
  // summary SAYS it reached.
  test("what it ran against names the EXECUTION pool, including the project a chip named", async () => {
    const there = { title: "the one the chip names", namespace: { projectCode: "otherworld", serviceId: "Other", moduleName: "Widgets", methodName: "build" } };
    const out = await runProofs(
      { projectCode: "sv-test", document: "chip" },
      {
        registry: chipRegistry,
        rootOf: () => root,
        connections: [service("sv-test", "TestService"), service("otherworld", "Other")],
        collectTests: async () => ({ lists: [[there]], unreachable: [] }),
        execute: async (specs) => ({ rows: specs.map((sp) => ({ passed: true, at: sp.at })), ms: 42 }),
      },
    );
    const at = (out.services || []).map((x) => x.serviceId);
    assert.ok(at.includes("Other"), `the service the chip named must be listed as run against — got ${JSON.stringify(at)}`);
    assert.ok(at.includes("TestService"), "and the document's own services are still named");
  });

  // A CASE NEAR-MISS IS NAMED. Project codes match exactly and should — accepting a different one
  // silently would mask a real typo — but an agent's SLOT is `buapi` while the project code is
  // `buAPI`, so the natural thing to type finds nothing and says only that. Reported by
  // work-manager 2026-12-18, who read a spec off SOURCE instead of off a result because of it.
  test("asking with the wrong case is refused by name, pointing at the code that exists", async () => {
    const out = await runProofs(
      { projectCode: "sv-TEST", dryRun: true },
      { registry: () => [], rootOf: () => root, connections: [service("sv-test", "TestService")], collectTests: async () => ({ lists: [] }) },
    );
    assert.match(out.error, /did you mean "sv-test"\? project codes match exactly/);
  });

  test("and a genuine miss still says only that, with nothing invented", async () => {
    const out = await runProofs(
      { projectCode: "nowhere", dryRun: true },
      { registry: () => [], rootOf: () => root, connections: [service("sv-test", "TestService")], collectTests: async () => ({ lists: [] }) },
    );
    assert.strictEqual(out.error, "no connected services for nowhere");
  });

  test("a chip naming a project with nothing connected is a NAMED problem", async () => {
    const out = await runProofs(
      { projectCode: "sv-test", document: "chip", dryRun: true },
      { registry: chipRegistry, rootOf: () => root, connections: [service("sv-test", "TestService")], collectTests: async () => ({ lists: [], unreachable: [] }) },
    );
    const said = (out.problems || []).map((x) => x.problem).join(" | ");
    assert.match(said, /names project "otherworld", which has no connected services/);
  });

  // AND THE DIAL FOLLOWS IT TOO — the half `75251461` left behind (systemview G-80). Collection
  // honoured `project=` and the EXECUTOR was still handed the DOCUMENT's own services, so a chip's
  // spec was found and then never dialled: `Test.class getConnection` looks the spec's serviceId up
  // in whatever pool it is given, misses, warns to a console, and hands back a step with no
  // connection. Nothing is timed because nothing is tried.
  //
  // Measured 2026-12-14 through the live door on BUApp's RFC-59, whose chips name buAPI: eight
  // proof chips, eight ticks, 0ms each, 1ms total. The same invocation on a chip naming BUApp's OWN
  // service took 3006ms and went red, which is the control that located this — the executor is
  // correct, it was being handed the wrong pool.
  //
  // Note the test ABOVE this one stops at `dryRun`, which is precisely where the bug begins: the
  // collection half has been pinned since RFC-084 and the dial half never was.
  test("a chip naming another project is EXECUTED against that project's services, not the document's", async () => {
    const savedInOther = {
      title: "builds a widget",
      namespace: { serviceId: "Other", moduleName: "Widgets", methodName: "build" },
    };
    let handed = null;
    await runProofs(
      { projectCode: "sv-test", document: "chip" },
      {
        registry: chipRegistry,
        rootOf: () => root,
        connections: [service("sv-test", "TestService"), service("otherworld", "Other")],
        collectTests: async () => ({ lists: [[savedInOther]], unreachable: [] }),
        execute: async (specs, opts) => {
          handed = opts.services;
          return { rows: specs.map(() => ({ passed: true })), ms: 0 };
        },
      },
    );
    assert.ok(handed, "the executor was reached at all");
    assert.ok(
      handed.some((s) => s.projectCode === "otherworld"),
      `the executor's pool must carry the chip's own project — got ${JSON.stringify((handed || []).map((s) => s.projectCode))}`,
    );
  });
});

// ══════════════════════════════════════════════════════════════════════════════════════════════
// A SERVICE THAT IS NOT UP IS NOT A DOCUMENT THAT IS WRONG.
//
// WHY THESE EXIST. `runProofs` on RFC-078 went from 14 of 14 passing to 21 of 21 FAILING, every
// field reading `undefined`, with one method reported as "no connected service has
// Test.BandPanel.band". Read at face value that is twenty-one regressions and a missing method. The
// truth was that the service had died — and an agent that trusts that number spends an hour
// debugging its document.
//
// WHY THE EXECUTING REPRODUCTION IS NOT IN HERE. It was run, by hand, and it is what found the
// second half of the fault: a spec built against `127.0.0.1:1` produced exactly the card's symptom
// and `failed: 1, notRun: undefined`. But the SystemLynx client keeps retrying a refused socket, so
// the file never exits — measured at 25s with every assertion passing and the FILE cancelled on
// timeout. So the classification is pinned pure (instant, no sockets) and the door's wiring is
// pinned on the path that needs no execution. The end-to-end run is in the account, with its output.
describe("a dead wire is an outage, never a failure", () => {
  const { isDeadWire, servesUnreachable } = require("./runTests");
  const down = [{ serviceId: "Test", at: "http://127.0.0.1:1/Test" }];

  // THE FAILURE SHAPE THAT WAS GETTING THROUGH, copied from the real run rather than imagined. A
  // call that never connects leaves no socket error in the step: it records no result, every
  // evaluation compares against `undefined`, and what surfaces is an ASSERTION-shaped failure with
  // no `message` at all. The old rule read `f.message`, got `""`, and matched nothing.
  const undefinedShaped = [
    { phase: "main", step: 'Test.BandPanel.band({"projectCode":"sv-test"})', name: "typeError", expected: "boolean", received: "undefined", namespace: "results.a" },
    { phase: "main", step: 'Test.BandPanel.band({"projectCode":"sv-test"})', name: "boolEquals", expected: true, namespace: "results.a" },
  ];
  const spec = (serviceId) => ({ namespace: { projectCode: "sv-test", serviceId, moduleName: "BandPanel", methodName: "band" } });

  test("a failure about `undefined` from a service that did not answer IS a dead wire", () => {
    assert.strictEqual(isDeadWire(undefinedShaped, down, spec("Test")), true);
  });

  // A SERVICE THAT ANSWERED AND LACKS A METHOD IS NOT A DEAD WIRE — and the thing that made it look
  // like one was its own helpfulness. `runTest`'s missing-method error enumerates every method the
  // module DOES publish so a reader can spot the typo; that list contains `getConnection`,
  // `__setConnection` and `__connectionData`, and WIRE_NOISE carried a bare `connect` substring. So
  // `failures.every(isNoise)` went true, the row was counted as never-run, and the header stopped
  // counting it: measured on BUApp's RFC-59 as "4 tests — 0 passed, 4 failed" printed above EIGHT
  // ✗ rows, the moment the dial fix made those specs actually execute.
  //
  // The spec's own service is NOT in `down` here, which is the point — this is the message-sniffing
  // branch, reached only because some OTHER service in the run was unreachable.
  const publishesNoMethod = [
    {
      phase: "after",
      step: "clear all mock users",
      message:
        'Profiles.Plugin.clearMockUsers: "Plugin" publishes no method "clearMockUsers" — it has ' +
        "setHeaders, headers, withHeaders, __setConnection, __connectionData, emit, on, once, " +
        "destroy, disconnect, saveDoc, getDoc, getConnection, getManifest, readFile",
    },
  ];

  test("a service that ANSWERED and lacks the method is not a dead wire, however many times its error says 'connection'", () => {
    assert.strictEqual(isDeadWire(publishesNoMethod, down, spec("Profiles")), false);
  });

  test("and node's own refusal wording still reads as one — the word `connect`, not the substring", () => {
    assert.strictEqual(
      isDeadWire([{ message: "connect ECONNREFUSED 127.0.0.1:4300" }], down, spec("Profiles")),
      true,
    );
  });

  test("and it was NOT, before the spec's own service was part of the question", () => {
    // The same inputs with the spec withheld: no `message` to sniff, so the string rule says no.
    // This is the regression, pinned by name so it cannot come back.
    assert.strictEqual(isDeadWire(undefinedShaped, down, undefined), false);
  });

  test("a spec whose service IS up is a real failure, whoever else is down", () => {
    assert.strictEqual(isDeadWire(undefinedShaped, down, spec("OtherService")), false);
    assert.strictEqual(servesUnreachable(spec("OtherService"), down), false);
  });

  test("nothing unreachable is answered without a spec; nothing FAILING is not the same as passing", () => {
    assert.strictEqual(isDeadWire(undefinedShaped, [], spec("Test")), false, "no outage reported, so nothing to excuse");
    // THIS ASSERTION USED TO READ `false`, WITH THE REASON "a row with no failures is not an outage,
    // it passed" — AND THAT REASON IS THE BUG, STATED. Measured 2026-12-13 and reported by buAPI off
    // BUApp's RFC-59: nine proof chips came back as nine ticks, 1ms total and 0ms each, against a
    // service the very same output line reported as "did not answer". No failures, so not a dead
    // wire; not a dead wire, so green. A reader and the claims bar cannot tell that document from
    // one whose proofs actually run, which makes a `met` mark above it worth nothing.
    //
    // A spec whose own service is down ran NOTHING. That is an outage, and the absence of failures
    // is evidence of exactly that rather than evidence of success. The verdict half lives beside it
    // in `executeSpecs`: `passed` now also requires that something was asserted.
    assert.strictEqual(isDeadWire([], down, spec("Test")), true, "nothing ran, so there is no verdict — not a pass");
  });

  test("the socket-shaped rule still answers, so the old signal is not traded away", () => {
    assert.strictEqual(isDeadWire([{ message: "connect ECONNREFUSED 127.0.0.1:1" }], down, spec("Elsewhere")), true);
    assert.strictEqual(isDeadWire([{ message: "something about 127.0.0.1:1/Test" }], down, spec("Elsewhere")), true);
  });

  test("a spec with no namespace cannot claim an outage", () => {
    assert.strictEqual(servesUnreachable({}, down), false);
    assert.strictEqual(servesUnreachable(undefined, down), false);
  });
});

describe("runProofs — nothing built because nobody answered blames the outage, not the document", () => {
  const { runProofs } = require("./proofs");
  // A `::test` chip resolves by ASKING each service for its saved specs, so a service that is down
  // contributes none and every chip in the document reads as naming a spec that does not exist.
  // "every spec in scope failed to build" then sends the reader to fix a document that is fine.
  const chipsRel = write(
    "r/report.chips.md",
    ['::report{id="chips" as=spec retain=30d}', "", "::test[Test.BandPanel.band]", ""].join("\n"),
  );
  const deps = (unreachable) => ({
    registry: () => [
      { id: "chips", kind: "report", project: "sv-test", path: chipsRel,
        specs: [{ kind: "test", line: 3, end: 3, label: "Test.BandPanel.band", attrs: {} }] },
    ],
    rootOf: () => root,
    connections: [{ projectCode: "sv-test", serviceId: "Test",
      system: { connectionData: { serviceUrl: "http://127.0.0.1:1/Test", serviceId: "Test", modules: [{ name: "BandPanel", methods: [{ fn: "band" }] }] } } }],
    collectTests: async () => ({ lists: [], unreachable }),
  });

  test("the error names who did not answer", async () => {
    const out = await runProofs({ projectCode: "sv-test", document: "chips" }, deps([{ serviceId: "Test", at: "http://127.0.0.1:1/Test" }]));
    assert.match(String(out.error || ""), /did not answer/, JSON.stringify(out));
    assert.match(String(out.error || ""), /Test/);
  });

  test("and the answer carries the list, which it used to drop on the floor", async () => {
    const out = await runProofs({ projectCode: "sv-test", document: "chips" }, deps([{ serviceId: "Test", at: "http://127.0.0.1:1/Test" }]));
    assert.ok(Array.isArray(out.unreachable), "dropped before — " + JSON.stringify(out));
    assert.deepStrictEqual(out.unreachable.map((u) => u.serviceId), ["Test"]);
  });

  test("with nothing down, the honest message is still about the document", async () => {
    const out = await runProofs({ projectCode: "sv-test", document: "chips" }, deps([]));
    assert.match(String(out.error || ""), /failed to build/, JSON.stringify(out));
    assert.strictEqual(out.unreachable, undefined, "and no outage is invented");
  });
});

describe("several chips citing ONE spec run it once — and every chip still gets its row", () => {
  const { runProofs } = require("./proofs");
  // THE DUPLICATION THIS PINS: each claim embeds its own ::test chip (or it reads unproved), so one
  // document legitimately cites one saved spec several times — and the collector pushed a copy per
  // chip. A heavy spec then built and tore down its shared mock world once PER CITATION: nothing
  // extra proven, N× the wall clock, and N× the exposure of "recently created" mock scope to any
  // overlapping run (buAPI measured the transient "Game not found" red on RFC-054's 17-chip
  // document — every spec green alone, ~1 red in 10 together).
  const citedRel = write(
    "r/report.cited.md",
    [
      '::report{id="cited" as=spec retain=30d}',
      "",
      "::test[Test.BandPanel.band]",
      "",
      "::test[Test.BandPanel.band]",
      "",
      "::test[Test.BandPanel.other]",
      "",
    ].join("\n"),
  );
  const savedBand = {
    namespace: { serviceId: "Test", moduleName: "BandPanel", methodName: "band" },
    title: "band answers",
    Main: [],
  };
  const savedOther = {
    namespace: { serviceId: "Test", moduleName: "BandPanel", methodName: "other" },
    title: "other answers",
    Main: [],
  };
  const deps = (execute) => ({
    registry: () => [
      { id: "cited", kind: "report", project: "sv-test", path: citedRel,
        specs: [
          { kind: "test", line: 3, end: 3, label: "Test.BandPanel.band", attrs: {} },
          { kind: "test", line: 5, end: 5, label: "Test.BandPanel.band", attrs: {} },
          { kind: "test", line: 7, end: 7, label: "Test.BandPanel.other", attrs: {} },
        ] },
    ],
    rootOf: () => root,
    connections: [{ projectCode: "sv-test", serviceId: "Test",
      system: { connectionData: { serviceUrl: "http://127.0.0.1:1/Test", serviceId: "Test", modules: [{ name: "BandPanel", methods: [{ fn: "band" }, { fn: "other" }] }] } } }],
    collectTests: async () => ({ lists: [[savedBand, savedOther]], unreachable: [] }),
    execute,
  });

  test("the twice-cited spec executes ONCE; distinct specs still execute separately", async () => {
    const executed = [];
    const out = await runProofs({ projectCode: "sv-test", document: "cited" }, deps(async (specs) => {
      executed.push(...specs);
      return { rows: specs.map((s) => ({ namespace: "Test.BandPanel", title: s.title, passed: true, assertions: 1, ms: 1, at: s.at })), ms: 2 };
    }));
    assert.strictEqual(executed.length, 2, "two DISTINCT specs ran — not one per chip: " + JSON.stringify(out.problems || out.error));
    // and the verdict fans back out: one row per chip, each at its own line
    assert.strictEqual(out.tests.length, 3, JSON.stringify(out.tests));
    assert.deepStrictEqual(
      out.tests.map((r) => r.at).sort(),
      ["cited#L3", "cited#L5", "cited#L7"],
    );
    assert.strictEqual(out.passed, 3, "the count keeps the per-chip shape");
    assert.strictEqual(out.failed, 0);
  });

  test("a dry run lists one entry per chip, so the document's inventory is unchanged", async () => {
    const out = await runProofs({ projectCode: "sv-test", document: "cited", dryRun: true }, deps(async () => {
      throw new Error("a dry run executes nothing");
    }));
    assert.strictEqual(out.tests.length, 3, JSON.stringify(out.tests));
    assert.deepStrictEqual(out.tests.map((r) => r.at).sort(), ["cited#L3", "cited#L5", "cited#L7"]);
  });

  test("a failing shared spec fails EVERY chip that cites it — one run, the same verdict everywhere", async () => {
    const out = await runProofs({ projectCode: "sv-test", document: "cited" }, deps(async (specs) => ({
      rows: specs.map((s) => ({
        namespace: "Test.BandPanel", title: s.title, ms: 1, at: s.at,
        passed: s.title !== "band answers",
        assertions: 1,
        ...(s.title === "band answers" ? { failures: [{ phase: "main", message: "boom" }] } : {}),
      })),
      ms: 2,
    })));
    assert.strictEqual(out.failed, 2, "both band chips carry the red: " + JSON.stringify(out.tests));
    assert.strictEqual(out.passed, 1);
    const reds = out.tests.filter((r) => !r.passed);
    assert.deepStrictEqual(reds.map((r) => r.at).sort(), ["cited#L3", "cited#L5"]);
    assert.ok(reds.every((r) => r.failures && r.failures[0].message === "boom"), "the evidence rides every citation row");
  });
});

// ── A PROOF THAT DID NOT RUN IS NOT A PASS (buAPI, 2026-12-13) ───────────────────────────────────
// The incident, verbatim from the live door: `runProofs({projectCode:"BUApp", document:"RFC-59"})`
// answered "9 tests — 9 passed, 0 failed", every row 0ms, 1ms total, and the same line closed with
// "did not answer: Test (http://127.0.0.1:4700/bu/api/test)". Two independent faults produced one
// green wall: a spec with no failures could not be classified a dead wire, and `passed` asked only
// whether anything went WRONG rather than whether anything happened.
//
// This is the failure class the whole system is written against — the absence reporting as success.
// A claim marked `met` above a chip that greens in 0ms is indistinguishable, to a reader and to the
// claims bar, from one with a proof that runs.
describe("a proof that did not execute can never report a pass", () => {
  const { executeSpecs } = require("./runTests");

  // A spec that produced no failures AND asserted nothing — the shape of one whose service is down.
  const nothingRan = () => Promise.resolve();
  // The namespace is an OBJECT here, as it is on disk — `servesUnreachable` matches on its
  // `serviceId`, which is what makes "this spec's own service is the one that is down" structural
  // rather than a string guess about an error message.
  const chip = {
    namespace: { projectCode: "buAPI", serviceId: "Test", moduleName: "Users", methodName: "signIn" },
    title: "Should sign in",
  };

  test("no failures and no assertions, against a service that did not answer, is not green", async () => {
    const { rows } = await executeSpecs([chip], {
      services: [],
      client: {},
      unreachable: [{ serviceId: "Test", at: "http://127.0.0.1:4700/bu/api/test" }],
      runOne: nothingRan,
    });
    assert.strictEqual(rows.length, 1);
    assert.strictEqual(rows[0].passed, false, "nothing ran — there is no verdict to report as a pass");
    assert.strictEqual(rows[0].deadWire, true, "and it is an OUTAGE, so it is not counted as a failure either");
    assert.strictEqual(rows[0].assertions, 0, "the count that makes the refusal legible");
  });

  test("a spec that asserted nothing is not green even with every service up", async () => {
    const { rows } = await executeSpecs([chip], { services: [], client: {}, unreachable: [], runOne: nothingRan });
    assert.strictEqual(rows[0].passed, false, "no failures answers 'did anything go wrong', not 'did anything happen'");
    assert.ok(!rows[0].deadWire, "nothing was down, so this is not an outage — it is a spec asserting nothing");
  });

  test("a spec that really did assert something still passes — the teeth stay", async () => {
    // A real section carrying real assertions — the engine reads them through `claimsOf`.
    // Real assertions, counted the way the engine counts them: `claimsOf` reads a step's
    // `savedEvaluations` and counts the ones carrying `save: true`. The runner is injected, so this
    // asserts the VERDICT rule and nothing about the network.
    // The spec DECLARES a Main section, so `order` carries it; the injected runner then fills in the
    // saved evaluations the way a real execution would. Without the declaration `order` is empty and
    // nothing the runner writes is ever read — which is itself the vacuous-step bug one layer down.
    const ran = ({ sections, order }) => {
      for (const name of order) for (const step of sections[name] || [])
        step.savedEvaluations = [{ save: true }, { save: true }, { save: true }];
      return Promise.resolve();
    };
    const { rows } = await executeSpecs([{ ...chip, Main: [{ name: "it signs in" }] }], {
      services: [], client: {}, unreachable: [], runOne: ran,
    });
    assert.strictEqual(rows[0].passed, true, "a real pass must still read as one, or this change is useless");
    assert.ok(rows[0].assertions > 0);
  });
});

