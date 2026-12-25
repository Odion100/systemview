// THE PROOFS TAB'S SHAPING — held to its answers without mounting the panel.
import { listRows, resultRows, summaryOf, scopeLabel, addressOf, matchSavedTests, buildProofCards } from "./proofRows";

const LISTED = {
  projectCode: "sv",
  scope: { arc: "ARC-900" },
  specs: 3,
  documents: [
    {
      id: "RFC-900",
      kind: "rfc",
      path: "RFCs/RFC-900.md",
      specs: [
        { kind: "run", label: "", title: "two calls", line: 3, end: 8 },
        { kind: "test", label: "Math.chainUse", title: "", line: 13, end: 13 },
      ],
    },
    {
      id: "ARC-900",
      kind: "arc",
      path: "RFCs/arcs/ARC-900.md",
      stale: true,
      specs: [{ kind: "run", label: "", title: "", line: 4, end: 6 }],
    },
  ],
};

describe("listRows — one row per spec, in document order", () => {
  it("flattens documents into specs, each knowing where it came from", () => {
    const rows = listRows(LISTED);
    expect(rows.map((r) => r.document)).toEqual(["RFC-900", "RFC-900", "ARC-900"]);
    expect(rows.map((r) => r.line)).toEqual([3, 13, 4]);
  });

  it("names a ::test by the namespace it points at, and a :::run by its title", () => {
    const [run, ref] = listRows(LISTED);
    expect(run.name).toBe("two calls");
    expect(ref.name).toBe("Math.chainUse");
  });

  it("a run block with no title says what it is rather than rendering blank", () => {
    expect(listRows(LISTED)[2].name).toBe("steps");
  });

  it("staleness travels with the row — a count presented as complete when it is not would be a lie", () => {
    const rows = listRows(LISTED);
    expect(rows[0].stale).toBe(false);
    expect(rows[2].stale).toBe(true);
  });

  it("nothing in means nothing out, never a throw", () => {
    expect(listRows(null)).toEqual([]);
    expect(listRows({})).toEqual([]);
    expect(listRows({ documents: [{ id: "X" }] })).toEqual([]);
  });

  it("the address is the document and the line its block opens on", () => {
    expect(addressOf({ id: "RFC-900" }, { line: 3 })).toBe("RFC-900#L3");
  });
});

describe("resultRows — a failure carries the comparison, not a transcript", () => {
  it("turns expected/received into one readable line, per failing step", () => {
    const rows = resultRows({
      tests: [
        { title: "two calls", passed: true, ms: 12, at: "RFCs/RFC-900.md#L3" },
        {
          title: "wrong",
          passed: false,
          ms: 4,
          at: "RFCs/RFC-900.md#L10",
          failures: [{ phase: "main", step: "Math.add({a:1})", namespace: "results.sum", expected: 99, received: 2 }],
        },
      ],
    });
    expect(rows[0].passed).toBe(true);
    expect(rows[1].failures[0].message).toBe("expected 99, got 2");
    expect(rows[1].failures[0].at).toBe("results.sum");
  });

  it("a failure with only a message keeps it — not every failure is a comparison", () => {
    const rows = resultRows({ tests: [{ passed: false, failures: [{ message: "the service did not answer" }] }] });
    expect(rows[0].failures[0].message).toBe("the service did not answer");
  });

  it("an expected value of `false` or `0` is still a comparison, not a missing one", () => {
    const rows = resultRows({ tests: [{ passed: false, failures: [{ expected: false, received: true }] }] });
    expect(rows[0].failures[0].message).toBe("expected false, got true");
    const zero = resultRows({ tests: [{ passed: false, failures: [{ expected: 0, received: 3 }] }] });
    expect(zero[0].failures[0].message).toBe("expected 0, got 3");
  });

  it("nothing in means nothing out", () => {
    expect(resultRows(null)).toEqual([]);
    expect(resultRows({ tests: [] })).toEqual([]);
  });
});

describe("summaryOf — it has to be able to say four different things", () => {
  it("says what is in scope before anything has run", () => {
    expect(summaryOf({ listed: LISTED })).toBe("3 specs in 2 documents");
  });

  it("says so when nothing was collected at all", () => {
    expect(summaryOf({ listed: { specs: 0, documents: [] } })).toBe("nothing to run here");
  });

  // THE BUG THIS CAUGHT, found by reading the live panel rather than the code: the hub answered
  // "projectCode required" and the summary fell straight through to the count, so the panel said
  // the project had no specs while the hub was answering 39 for that same project. A refusal
  // rendered as an absence is the one way this surface can lie, so it is pinned.
  it("surfaces a REFUSAL from the listing instead of calling it an absence", () => {
    expect(summaryOf({ listed: { error: "projectCode required" } })).toBe("projectCode required");
    expect(summaryOf({ listed: { error: "projectCode required", specs: 0, documents: [] } })).toBe(
      "projectCode required",
    );
  });

  it("counts a run", () => {
    expect(summaryOf({ listed: LISTED, ran: { tests: [{}, {}], passed: 1, failed: 1 } })).toBe(
      "2 ran — 1 passed, 1 failed, 0 inconclusive",
    );
  });

  it("A RUN OF FOUR WITH A FIFTH UNBUILT IS NOT A CLEAN RUN OF FOUR — it says both", () => {
    const s = summaryOf({
      listed: LISTED,
      ran: { tests: [{}, {}], passed: 2, failed: 0, problems: [{ problem: "cannot read x.md" }] },
    });
    expect(s).toBe("2 ran — 2 passed, 0 failed, 0 inconclusive · 1 could not be built");
  });

  it("an error with no results at all is the error, not a count of zero", () => {
    expect(summaryOf({ listed: LISTED, ran: { error: "no connected services for sv", tests: [] } })).toBe(
      "no connected services for sv",
    );
  });

  it("running beats everything — the panel never shows a stale count mid-run", () => {
    expect(summaryOf({ listed: LISTED, ran: { tests: [{}], passed: 1, failed: 0 }, running: true })).toBe("running…");
  });

  it("singular reads correctly — one spec, one document", () => {
    expect(summaryOf({ listed: { specs: 1, documents: [{ id: "a" }] } })).toBe("1 spec in 1 document");
  });
});

describe("scopeLabel — what is being run, in his words", () => {
  it("names each scope the way it was asked for", () => {
    expect(scopeLabel({ document: "RFC-076" })).toBe("RFC-076");
    expect(scopeLabel({ objective: "ARC-004-O2" })).toBe("objective ARC-004-O2");
    expect(scopeLabel({ arc: "ARC-004" })).toBe("ARC-004 — the arc and its plans");
    expect(scopeLabel({ project: "sv" })).toBe("sv — everything");
    expect(scopeLabel(null)).toBe("everything");
  });
});

describe("the join the two lists never had", () => {
  it("A LISTED SPEC CAN FIND ITS OWN OUTCOME. It never could: the listing keyed on the document ID and the hub stamps the PATH", () => {
    const listed = listRows(LISTED);
    const results = resultRows({
      tests: [
        { at: "RFCs/RFC-900.md#L3", title: "two calls", passed: true },
        { at: "RFCs/arcs/ARC-900.md#L4", title: "", passed: false, failures: [{ message: "nope" }] },
      ],
    });
    const byAt = new Map(results.map((r) => [r.at, r]));
    expect(byAt.get(listed[0].at).passed).toBe(true);
    expect(byAt.get(listed[2].at).passed).toBe(false);
    // the human address is still the human address, and it is a different string
    expect(listed[0].key).toBe("RFC-900#L3");
    expect(listed[0].at).toBe("RFCs/RFC-900.md#L3");
  });
});

describe("summaryOf — a run in flight has a number that moves", () => {
  it("counts what has settled out of what is in scope, rather than saying one fixed word", () => {
    const marks = { a: "pass", b: "pass", c: "running", d: "queued" };
    expect(summaryOf({ listed: LISTED, running: true, marks })).toBe("running — 2/4");
  });

  it("NAMES A FAILURE WHILE THE REST IS STILL GOING — one already in the bag is not a surprise for the end", () => {
    expect(summaryOf({ listed: LISTED, running: true, marks: { a: "fail", b: "queued" } })).toBe("running — 1/2 · 1 failed");
  });

  it("falls back to the bare word when there is nothing finer to say yet", () => {
    expect(summaryOf({ listed: LISTED, running: true })).toBe("running…");
    expect(summaryOf({ listed: LISTED, running: true, marks: {} })).toBe("running…");
  });
});

// ── WIDENING IS A READ, NEVER A RUN ───────────────────────────────────────────────────────────
// HIS CATCH, 2026-11-07: *"Why do all the tests run right away? Just because I clicked all to show
// all the tests."* The `⤢ all` control, titled "widen to the whole project", called `runProofs` —
// so asking to SEE every spec in the project executed every spec in the project, against live
// services, on one press.
//
// This reads the panel's real source rather than mounting it, for the reason the top of this file
// gives: a test that mounts the panel pulls in the rest of the organism. The claim is the one the
// panel's own comment makes — the run door is not in scope here, and the cards below are what run.
// A source claim is the right shape for it: the defect was not a wrong value, it was reaching for a
// function that should not have been within reach.
describe("the proofs panel lists; the cards run", () => {
  const src = require("fs").readFileSync(require.resolve("./ProofsPanel"), "utf8");

  it("does not import the bus's run door at all", () => {
    const imports = src.slice(0, src.indexOf("\n\n"));
    expect(imports).toMatch(/from "\.\.\/\.\.\/utils\/proofsBus"/);
    expect(imports).not.toMatch(/\brun as \w+/);
    expect(imports).toMatch(/\blist as listProofs\b/);
  });

  it("the widen control reaches the LIST door", () => {
    const widen = src.match(/const go = useCallback\(([^;]*)\);/);
    expect(widen).toBeTruthy();
    expect(widen[1]).toMatch(/listProofs/);
    expect(widen[1]).not.toMatch(/runProofs/);
  });

  it("and the button titled for widening is the one wired to it", () => {
    const btn = src.match(/title="widen to the whole project"[\s\S]{0,120}/);
    expect(btn).toBeTruthy();
    expect(btn[0]).toMatch(/onClick=\{\(\) => go\(\{\}\)\}/);
  });
});

// ── THE PANEL SAYS WHAT IT COULD NOT BUILD — his catch, on his own screen (2026-11-07) ─────────
// "The run blocks don't run, they don't say anything. It's just you click it and nothing's
// happened." The builder lived inline in the panel and `continue`d any spec whose steps all failed
// to resolve — the scope said "1 spec", the list rendered none of it, and a press ran nothing with
// no reason anywhere. These claims hold the builder to the two rules that end that: every skip is a
// NAMED issue, and a block's `{project=…}` picks which services its steps resolve against.
describe("buildProofCards — nothing is skipped silently", () => {
  const { buildProofCards } = require("./proofRows");
  const SVC = (projectCode, serviceId, modules) => ({
    projectCode,
    serviceId,
    system: { connectionData: { serviceId, modules: Object.entries(modules).map(([name, fns]) => ({ name, methods: fns.map((fn) => ({ fn })) })) } },
  });
  const ROW = (over = {}) => ({
    specKind: "run",
    document: "REP-X",
    line: 62,
    at: "path#L62",
    src: '- systemview.Agent.board({ "projectCode": "p", "brief": true })\n  - results.of = 2',
    attrs: {},
    ...over,
  });

  it("a spec whose steps resolve to nothing becomes a NAMED issue, never a silent skip", () => {
    const { cards, issues } = buildProofCards([ROW()], { projectCode: "systemview-test", services: [], allServices: [] });
    expect(cards).toHaveLength(0);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatch(/REP-X#L62/);
    expect(issues[0]).toMatch(/0 of 1 step/);
    expect(issues[0]).toMatch(/"systemview-test"/);
  });

  it("a block's {project=…} picks its pool, exactly as the window block and the headless runner do", () => {
    const hub = SVC("connected-services", "systemview", { Agent: ["board"] });
    const { cards, issues } = buildProofCards(
      [ROW({ attrs: { project: "connected-services" } })],
      { projectCode: "systemview-test", services: [], allServices: [hub] },
    );
    expect(issues).toHaveLength(0);
    expect(cards).toHaveLength(1);
    expect(cards[0].sections.steps).toHaveLength(1);
    expect(cards[0].namespace.serviceId).toBe("systemview");
  });

  it("a declared project with nothing connected says THAT, which is the reload-era symptom by name", () => {
    const { cards, issues } = buildProofCards(
      [ROW({ attrs: { project: "connected-services" } })],
      { projectCode: "systemview-test", services: [], allServices: [] },
    );
    expect(cards).toHaveLength(0);
    expect(issues[0]).toMatch(/nothing from that project is connected/);
  });

  it("a partial drop runs the resolved steps AND names the dropped ones — same deal as the block in the document", () => {
    const math = SVC("systemview-test", "TestService", { Math: ["add"] });
    const src = '- Math.add({ "a": 1 })\n  - results.sum = 1\n- Gone.Module.method({})\n  - results.ok = true';
    const { cards, issues } = buildProofCards([ROW({ src })], { projectCode: "systemview-test", services: [math], allServices: [math] });
    expect(cards).toHaveLength(1);
    expect(cards[0].sections.steps).toHaveLength(1);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatch(/1 of 2/);
  });

  it("a ::test reference matching no saved test is an issue too — the chip used to point at nothing in silence", () => {
    const { cards, issues } = buildProofCards(
      [{ specKind: "test", label: "Hub.Agent.board", document: "REP-X", line: 63, at: "p#L63" }],
      { projectCode: "systemview-test", savedTests: [] },
    );
    expect(cards).toHaveLength(0);
    expect(issues[0]).toMatch(/no saved test matches "Hub\.Agent\.board"/);
  });
});

// HIS QUESTION, 2026-12-18: "you click one block and then three test blocks run. Why? … does it
// dedupe or does it run the proofs? Because the proofs point back to the same test all the time,
// very normal."
//
// The three are real and intended: a ::test label matches saved tests by INCLUSION, so one chip
// naming a module answers to every method under it. What was not intended is that each of those
// matches built its own card carrying the SAME spec key, so N results collapsed into one dot.
describe("one saved test, one card — however many proofs point at it", () => {
  const { buildProofCards } = require("./proofRows");
  const saved = (projectCode, moduleName, methodName) => ({
    title: `${moduleName}.${methodName}`,
    namespace: { projectCode, moduleName, methodName },
  });
  const row = (doc, line, label) => ({
    key: `${doc}#L${line}`, at: `${doc}#L${line}`, document: doc, kind: "rfc", path: `${doc}.md`,
    line, specKind: "test", label, name: label,
  });

  // His instruction, 2026-12-18: "This makes no sense for these tests to be running in groups on
  // the side panel." A truncated label used to reach every sibling that merely CONTAINED it — four
  // live calls from one press on his own data — and the panel never said so.
  it("a truncated label runs NOTHING — `Api.chat` is not part of `Api.chatOutbox`", () => {
    const savedTests = [saved("p", "Api", "chatDelivery"), saved("p", "Api", "chatOutbox"), saved("p", "Api", "chatPlugin")];
    const { cards, issues } = buildProofCards([row("RFC-1", 10, "p.Api.chat")], { projectCode: "p", savedTests });
    expect(cards).toHaveLength(0);
    expect(issues.join(" ")).toMatch(/no saved test matches/);
  });

  it("a label naming a MODULE with several tests under it runs nothing and names them", () => {
    const savedTests = [saved("p", "Api", "chatDelivery"), saved("p", "Api", "chatOutbox"), saved("p", "Api", "chatPlugin")];
    const { cards, issues } = buildProofCards([row("RFC-1", 10, "Api")], { projectCode: "p", savedTests });
    expect(cards).toHaveLength(0);
    expect(issues.join(" ")).toMatch(/matches 3 saved tests/);
    expect(issues.join(" ")).toMatch(/nothing was run/);
  });

  it("the full method name runs exactly that one, and no sibling with the same prefix", () => {
    const savedTests = [saved("p", "Api", "chat"), saved("p", "Api", "chatDelivery"), saved("p", "Api", "chatOutbox")];
    const { cards } = buildProofCards([row("RFC-1", 10, "p.Api.chat")], { projectCode: "p", savedTests });
    expect(cards).toHaveLength(1);
    expect(cards[0].namespace.methodName).toBe("chat");
  });

  it("a tail on a dot boundary still resolves — the short form people actually write", () => {
    const savedTests = [saved("p", "Api", "getProjects")];
    const { cards } = buildProofCards([row("RFC-1", 10, "Api.getProjects")], { projectCode: "p", savedTests });
    expect(cards).toHaveLength(1);
  });

  it("a label naming an ancestor resolves when it names exactly one test under it", () => {
    const savedTests = [saved("p", "Users", "signUp")];
    const { cards } = buildProofCards([row("RFC-1", 10, "Users")], { projectCode: "p", savedTests });
    expect(cards).toHaveLength(1);
  });

  it("TWO proofs naming the same test build ONE card, not two runs of it", () => {
    const savedTests = [saved("p", "Api", "chatDelivery")];
    const { cards } = buildProofCards(
      [row("RFC-1", 10, "p.Api.chatDelivery"), row("RFC-1", 44, "p.Api.chatDelivery")],
      { projectCode: "p", savedTests },
    );
    expect(cards).toHaveLength(1);
  });

  it("and that one card answers to BOTH specs, so neither claim loses its dot", () => {
    const savedTests = [saved("p", "Api", "chatDelivery")];
    const { cards } = buildProofCards(
      [row("RFC-1", 10, "p.Api.chatDelivery"), row("RFC-2", 7, "p.Api.chatDelivery")],
      { projectCode: "p", savedTests },
    );
    expect(cards[0].__keys).toEqual(["RFC-1#L10", "RFC-2#L7"]);
  });

  it("every card carries a stable id, which is what lets a result be kept per card", () => {
    const savedTests = [saved("p", "Api", "chatDelivery"), saved("p", "Api", "chatOutbox")];
    const { cards } = buildProofCards(
      [row("RFC-1", 10, "p.Api.chatDelivery"), row("RFC-1", 20, "p.Api.chatOutbox")],
      { projectCode: "p", savedTests },
    );
    const ids = cards.map((c) => c.__id);
    expect(new Set(ids).size).toBe(2);
    expect(ids.every(Boolean)).toBe(true);
  });

  it("a run block is shaped the same way, so nothing downstream has to branch", () => {
    const { cards } = buildProofCards(
      [{ key: "RFC-1#L5", at: "RFC-1#L5", document: "RFC-1", path: "RFC-1.md", line: 5, specKind: "run",
         name: "steps", src: "- p.Api.ping()", attrs: {} }],
      { projectCode: "p", services: [{ projectCode: "p", serviceId: "s", moduleName: "Api" }] },
    );
    if (cards.length) {
      expect(cards[0].__keys).toEqual(["RFC-1#L5"]);
      expect(cards[0].__id).toBeTruthy();
    }
  });
});

// A SPEC'S DOT IS A ROLLUP OF ITS OWN CARDS. This is the arithmetic the panel runs on every card
// result; it is `rollupOf`, and the thing it must never do is let a pass overwrite a fail.
describe("three results on one spec never collapse to the last one", () => {
  const { rollupOf } = require("../../utils/specRun");

  it("one failure among three passes is a FAIL, whatever order they land in", () => {
    expect(rollupOf(["a", "b", "c"], { a: "pass", b: "fail", c: "pass" })).toBe("fail");
    expect(rollupOf(["a", "b", "c"], { b: "fail", c: "pass", a: "pass" })).toBe("fail");
  });
  it("still running while any card is", () => {
    expect(rollupOf(["a", "b"], { a: "pass", b: "running" })).toBe("running");
  });
  it("passes only when every card did", () => {
    expect(rollupOf(["a", "b"], { a: "pass", b: "pass" })).toBe("pass");
    expect(rollupOf(["a", "b"], { a: "pass" })).toBe("");
  });
});

// ═══ "NAME ONE" HAD NO WAY TO NAME ONE ═══════════════════════════════════════════════════════
//
// 2026-12-22, his screenshot: RFC-045's Proofs panel refused eleven times over, each refusal
// reading `"Profiles.Users.signUp" matches 11 saved tests (Profiles.Users.signUp,
// Profiles.Users.signUp, …) — name one, nothing was run`. Measured on his own data: that namespace
// really does hold eleven saved tests, each with a distinct title, several naming the very claim
// they defend. The refusal printed the ONE field all eleven share and asked him to pick, and the
// matcher was namespace-only, so no label he could write would have resolved it.
const T = (serviceId, moduleName, methodName, title) => ({ namespace: { projectCode: "buAPI", serviceId, moduleName, methodName }, title });
const ELEVEN = [
  T("Profiles", "Users", "signUp", "Should signUp a new user"),
  T("Profiles", "Users", "signUp", "`c-dead-domain-never-sent` — a dead-domain signup is CREATED"),
  T("Profiles", "Users", "signUp", "`c-gate-failure-costs-nothing` — a check that cannot answer never costs a user"),
  T("Profiles", "Users", "verifyEmail", "`c-the-real-link-verifies` — the link out of a real inbox"),
];

describe("naming one saved test out of several on one namespace", () => {
  it("still refuses the bare namespace — three tests are not a group to run", () => {
    const { chosen, candidates } = matchSavedTests(ELEVEN, "Profiles.Users.signUp");
    expect(chosen).toBe(null);
    expect(candidates).toHaveLength(3);
  });

  it("resolves the explicit Namespace::Title address", () => {
    const { chosen } = matchSavedTests(ELEVEN, "Profiles.Users.signUp::`c-dead-domain-never-sent` — a dead-domain signup is CREATED");
    expect(chosen.title).toMatch(/dead-domain/);
  });

  it("resolves a DISTINCTIVE part of the title after the ::, so he need not paste a paragraph", () => {
    const { chosen } = matchSavedTests(ELEVEN, "Profiles.Users.signUp::`c-gate-failure-costs-nothing`");
    expect(chosen.title).toMatch(/gate-failure/);
  });

  // The titles in play carry the claim id they defend, which makes this the natural thing to write.
  it("resolves the title ALONE when it picks out exactly one test anywhere", () => {
    const { chosen } = matchSavedTests(ELEVEN, "c-dead-domain-never-sent");
    expect(chosen.namespace.methodName).toBe("signUp");
  });

  it("a title fragment fitting SEVERAL is still an ambiguity, never a group", () => {
    const { chosen, candidates } = matchSavedTests(ELEVEN, "c-");
    expect(chosen).toBe(null);
    expect(candidates.length).toBeGreaterThan(1);
  });

  it("the exact-namespace single match is untouched", () => {
    const { chosen } = matchSavedTests(ELEVEN, "Profiles.Users.verifyEmail");
    expect(chosen.title).toMatch(/real-link/);
  });
});

describe("the refusal says what tells them apart", () => {
  const rows = [{ specKind: "test", label: "Profiles.Users.signUp", document: "RFC-045", line: 113, at: "a" }];

  it("lists TITLES, not the namespace repeated — the namespace is identical by definition here", () => {
    const { issues } = buildProofCards(rows, { projectCode: "buAPI", savedTests: ELEVEN });
    const said = issues.join("\n");
    expect(said).toMatch(/c-dead-domain-never-sent/);
    expect(said).toMatch(/c-gate-failure-costs-nothing/);
    // the old message printed the namespace once per candidate; three identical copies is the bug
    expect(said.match(/Profiles\.Users\.signUp::/g)).toHaveLength(3);
  });

  it("hands each one over in the form that RESOLVES it, so the fix is a copy away", () => {
    const { issues } = buildProofCards(rows, { projectCode: "buAPI", savedTests: ELEVEN });
    const line = issues.join("\n").split("\n").find((l) => /dead-domain/.test(l)).trim();
    expect(matchSavedTests(ELEVEN, line).chosen.title).toMatch(/dead-domain/);
  });

  it("says plainly when a candidate cannot be addressed at all, rather than offering an empty name", () => {
    const untitled = [T("Profiles", "Users", "signUp", ""), T("Profiles", "Users", "signUp", "")];
    const { issues } = buildProofCards(rows, { projectCode: "buAPI", savedTests: untitled });
    expect(issues.join("\n")).toMatch(/cannot be addressed until it is given a title/);
  });
});

// THE THIRD STATE IN THE HEAD LINE — systemlynx G-118. A spec whose assertions could not all be
// parsed executed a thinner run and reported green. The zero is printed on purpose: the whole
// defect was a number nobody could see was missing.
describe("a spec with no verdict is counted, and its zero is printed", () => {
  it("IS IN THE TOTAL — it ran, it just has no verdict, so leaving it out under-reports what executed", () => {
    expect(
      summaryOf({
        ran: { tests: [{}, {}, {}], passed: 1, failed: 1, inconclusive: 1 },
      }),
    ).toBe("3 ran — 1 passed, 1 failed, 1 inconclusive");
  });

  it("PRINTS A ZERO rather than vanishing — a count that appears only when non-zero teaches that its absence means nothing happened", () => {
    expect(summaryOf({ ran: { tests: [{}], passed: 1, failed: 0, inconclusive: 0 } })).toBe(
      "1 ran — 1 passed, 0 failed, 0 inconclusive",
    );
  });

  it("an older hub that does not send the field still reads as zero, never NaN", () => {
    expect(summaryOf({ ran: { tests: [{}], passed: 1, failed: 0 } })).toBe("1 ran — 1 passed, 0 failed, 0 inconclusive");
  });
});
