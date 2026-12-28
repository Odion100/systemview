// systemview-test/methods/Window.js — THE LIVING SPECS FOR WINDOW-ALTITUDE CLAIMS.
//
// RFC-075 §1.5 left one question open: whether a claim about what the WINDOW renders can carry a
// living spec at all. Its claims are render behaviour — a row that says `no spec`, a fold that
// hides without tearing down, a mark that lands on the opening line — and the suites that pin them
// are jest, which `::test` cannot address: `::test` takes a service namespace.
//
// THE ANSWER IS AN ADAPTER, not a new block. A method is a door, so the suite becomes one: this
// module runs the real jest suites and asserts the NAMED cases that pin each claim. That buys the
// two things a living spec is for — the claim is addressable (`::test{Test.Window.…}`,
// run from the document, from the CLI, from an agent) and it rides the change loop, because the
// same suite the window's own tests run is what answers.
//
// AND IT ASSERTS NAMES, NEVER A COUNT. "34 tests passed" goes green after somebody deletes the one
// case that mattered; `containerRowKeepsTheStatement` cannot — delete that case and the spec says
// the claim lost its defence, by name. A green count is the exact failure the doctrine is about.
//
// THE TRADE THIS MAKES, stated rather than discovered: a fragment is matched as a SUBSTRING of the
// case title, so renaming a case for clarity does not break the spec — and the same property means
// a case kept by name with its body emptied would still read green. Only review catches that. The
// alternative (pinning exact titles) trades a real cost — every clarification breaks every spec —
// for a failure mode nobody has ever hit here.
//
// WHAT IS NOT ASSERTED, deliberately: the suite's OVERALL pass. An unrelated red in a 48-case file
// would otherwise manufacture a "failing proof" on four different claims, and under this doctrine a
// failing proof on a met claim is a finding — so the gate would generate false findings. The named
// fragments are the verdict; `failed` is reported beside them for whoever is reading.
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");

// EVERY CHILD PROCESS THIS MODULE RUNS GOES THROUGH HERE, AND IT IS DELIBERATELY NOT `spawnSync`.
//
// MEASURED 2026-12-25, and it cost two sessions: `spawnSync` blocks THIS SERVICE'S OWN EVENT LOOP
// for the whole run, so a probe that takes 18s starves the WebSocket the service answers requests
// on — it dies at ~20s inside `ws/lib/receiver.js` and the caller is told the CHILD failed. The
// child exits 0 every time; the thing that died was the transport. autobot then measured that
// asking the probe for its SHORT path did not rescue it either (18.3s, still `ran:false`), which is
// what proved it structural rather than a tuning problem: a synchronous spawn of ANY multi-second
// probe cannot answer inside a SystemLynx request, whatever the probe's length.
//
// So the duration stops mattering. The loop keeps turning, the socket keeps answering pings, and a
// long walk is slow instead of fatal. The shape it resolves is `spawnSync`'s on purpose — `status`,
// `stdout`, `stderr`, `error` — so the readers below did not have to change beyond awaiting it.
function spawnAsync(cmd, argv, opts = {}) {
  return new Promise((resolve) => {
    const cap = opts.maxBuffer || 16 * 1024 * 1024;
    const ms = opts.timeout || 120000;
    let out = "";
    let err = "";
    let settled = false;
    let timedOut = false;
    let child;
    const finish = (status, error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      // A TIMEOUT MUST NOT READ AS A CLEAN NON-ZERO EXIT. `spawnSync` sets `error` on one, and the
      // readers below only ever look at `status`, so say it in the stream they DO read.
      resolve({ status, stdout: out, stderr: err + (timedOut ? `\n(killed after ${ms}ms — it did not finish)` : ""), error });
    };
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill("SIGKILL");
      } catch {}
    }, ms);
    try {
      child = spawn(cmd, argv, { cwd: opts.cwd, env: opts.env, stdio: ["ignore", "pipe", "pipe"] });
    } catch (e) {
      return finish(null, e);
    }
    // Truncate at the cap rather than throwing, so a chatty probe still yields its result line.
    child.stdout.on("data", (d) => {
      if (out.length < cap) out += d.toString("utf8");
    });
    child.stderr.on("data", (d) => {
      if (err.length < cap) err += d.toString("utf8");
    });
    child.on("error", (e) => finish(null, e));
    child.on("close", (code) => finish(code));
  });
}

const REPO = path.resolve(__dirname, "..", "..");

// RFC-080 boundary proofs that need a REAL browser (CSS cascade across a shadow, a bundle in a
// frameworkless page) shell to the committed headless scripts in tools/. A rung-4 door: it runs the
// process and transcribes the result line it printed; the saved spec asserts the shape. Builds the
// self-contained bundle first if it is missing, so the spec is self-standing on the loop.
// `env` IS OPTIONAL AND ADDITIVE — every existing caller passes nothing and behaves exactly as
// before. It exists because `spawnSync` BLOCKS THIS SERVICE'S EVENT LOOP for the whole run, so a
// script that takes 18s starves the service's own WebSocket and it dies at ~20s — and this helper
// then reports that as "the probe did not complete", which is a working helper answering about the
// wrong field. A long probe therefore needs a way to be asked for its short path.
async function headlessProof(script, env) {
  if (!fs.existsSync(path.join(REPO, "components.build", "lib.entry.js"))) {
    const built = await spawnAsync(path.join(REPO, "node_modules/.bin/yarn"), ["build:components"], {
      cwd: REPO,
      env: process.env,
      timeout: 180000,
    });
    if (built.status !== 0)
      return { ran: false, why: "build:components failed — " + ((built.stderr || "").slice(-300)) };
  }
  const res = await spawnAsync("node", [path.join(REPO, "tools", script)], {
    cwd: REPO,
    env: { ...process.env, ...(env || {}) },
    timeout: 120000,
    maxBuffer: 16 * 1024 * 1024,
  });
  const m = (res.stdout || "").match(/result:\s*(\{.*\})/);
  if (!m) return { ran: false, why: ((res.stderr || res.stdout || "no result line").slice(-300)) };
  try {
    return { ran: res.status === 0, result: JSON.parse(m[1]) };
  } catch {
    return { ran: false, why: "unparseable result: " + m[1].slice(0, 200) };
  }
}

// One jest run per method call, over the narrowest pattern that covers the claims asked about.
// `--json` on stdout, progress on stderr — react-scripts keeps them apart, which is what makes
// this parseable rather than scraped.
async function jest(pattern) {
  const res = await spawnAsync(
    path.join(REPO, "node_modules/.bin/react-scripts"),
    ["test", "--watchAll=false", "--json", "--testPathPattern", pattern],
    { cwd: REPO, env: { ...process.env, CI: "true" }, maxBuffer: 64 * 1024 * 1024, timeout: 300000 },
  );
  let report = null;
  try {
    report = JSON.parse(res.stdout);
  } catch {
    // A SUITE THAT NEVER LOADED MUST NOT READ AS SILENCE. react-scripts answers with no JSON at all
    // when the pattern matches nothing or the transform throws, and an empty report would make
    // every `passed()` below false for the right reason by accident — so say what happened.
    return { ok: false, why: (res.stderr || (res.error && res.error.message) || "no JSON from the runner").slice(-400), cases: {} };
  }
  const cases = {};
  for (const suite of report.testResults || [])
    for (const a of suite.assertionResults || []) cases[a.fullName] = a.status;
  return {
    ok: report.numFailedTests === 0 && (report.numTotalTests || 0) > 0,
    suites: report.numTotalTestSuites,
    tests: report.numTotalTests,
    failed: report.numFailedTests,
    cases,
  };
}

// A case passes when a case whose name CONTAINS this fragment passed. `pending` (an `it.skip`) is
// not `passed`, so skipping a case is caught rather than counted.
const passed = (run, fragment) =>
  Object.entries(run.cases).some(([name, status]) => name.includes(fragment) && status === "passed");

// TWO RUNNERS, BECAUSE SLICE 2 SPANS BOTH HALVES. The window's guards are jest; the door's are
// `api/` specs under `node --test`, whose non-TTY reporter is TAP. `ok <n> - <name>` is the one
// line shape that has not moved across Node versions here. Modelled on `Retrieval.js`'s adapter
// rather than invented — same parse, same "no named cases is not nothing failed" rule.
//
// IT GOES THROUGH `spawnAsync` LIKE EVERYTHING ELSE IN THIS FILE. A synchronous spawn blocks this
// service's own event loop, the WebSocket dies at ~20s, and the caller is told the CHILD failed
// while the child exits 0 — the measurement at the top of this file.
async function apiTest(relFile) {
  const res = await spawnAsync(process.execPath, ["--test", relFile], {
    cwd: REPO,
    env: { ...process.env, CI: "true" },
    maxBuffer: 32 * 1024 * 1024,
    timeout: 180000,
  });
  const cases = {};
  for (const line of String(res.stdout || "").split("\n")) {
    const m = /^\s*(not ok|ok)\s+\d+\s+-\s+(.+?)\s*$/.exec(line);
    if (m) cases[m[2]] = m[1] === "ok" ? "passed" : "failed";
  }
  const total = Object.keys(cases).length;
  if (!total)
    return { ok: false, why: (res.stderr || (res.error && res.error.message) || "no TAP from node --test").slice(-400), cases: {} };
  const failed = Object.values(cases).filter((x) => x === "failed").length;
  return { ok: failed === 0, tests: total, failed, cases };
}

module.exports = {
  // RFC-099 `c-the-window-names-the-layer-it-is-showing` — THE NAMING, READ OFF THE RENDERED PAGE.
  //
  // WHY A HEADLESS PROBE AND NOT A JEST ADAPTER like every sibling here: the claim is about what a
  // READER SEES on the page, and the four defects he found by glancing on 2026-12-25 were all green
  // in jest at the time. A jest render can assert the same strings, and would have passed while the
  // control sat in a row of its own wearing the wrong class. `tools/look-concepts-and-cliff.mjs`
  // reads geometry and text off a real rendered document in my own headless Chrome.
  //
  // AND IT ASSERTS NAMES, NEVER THE COUNT — the same rule the jest adapters follow and for the same
  // reason. `checks: 7` would stay green after somebody deleted the one check that mattered; a named
  // key goes ABSENT, which `=== true` catches. The probe's own `problems` is reported beside them for
  // a reader, and is deliberately not the verdict.
  //
  // THIS IS ALSO THE DOOR THAT MAKES THE PROBE RUNNABLE BY SOMETHING OTHER THAN MY MEMORY. Before
  // it, 29 checks over the surface he actually looks at were invoked only when an agent remembered
  // the file existed.
  // RFC-099 `c-no-surface-offers-an-empty-shelf` — THE NOTES SHELF AFTER THE FOLD, read off the
  // rendered page.
  //
  // WHY THIS ONE NEEDED A FACILITATOR AND ITS SIBLING DID NOT. The cliff page renders in any browser;
  // this surface does not. `ContextManager` short-circuits on `hasContextStore()`
  // (`src/utils/hostContext.js:13` — `window.systemview.vectors` and `.context`), so plain headless
  // Chrome renders `ctx-mgr--empty` and the words "open this inside the SystemView browser". The
  // probe therefore STUBS THE BRIDGE before the document loads and navigates afterwards — measured,
  // and it is why the probe's own first run reported the notice ABSENT while the notice was sitting
  // in the served bundle. Unwrapped is not unreachable: that stub is the door.
  //
  // IT ASSERTS NAMES, NEVER THE COUNT, for the reason stated below on its sibling. Two of the eleven
  // are the ones jsdom could never answer — the border being DRAWN and the border not being the text
  // colour — because an undefined custom property is invalid at computed-value time and draws in the
  // text colour, which a class-name assertion reads as fine. This rule's own first draft reached for
  // two amber tokens that do not exist.
  async closedShelf() {
    const run = await headlessProof("look-closed-shelf.mjs");
    if (!run.ran) return { ran: false, whyNot: run.why || "the probe did not complete" };
    const r = run.result || {};
    return {
      ran: true,
      checksRun: r.checks || 0,
      problems: r.problems,
      // The notice is there before he presses anything, and says the three things it must.
      bandPresent: r.bandPresent === true,
      saysClosed: r.saysClosed === true,
      saysMemory: r.saysMemory === true,
      pointsAtConcepts: r.pointsAtConcepts === true,
      // And does NOT read as a fault — nothing here is broken and nothing was lost.
      notAFault: r.notAFault === true,
      // THE HALF JSDOM CANNOT SEE.
      borderIsDrawn: r.borderIsDrawn === true,
      borderIsNotTheTextColour: r.borderIsNotTheTextColour === true,
      aheadOfTheScopes: r.aheadOfTheScopes === true,
      // BOTH STATES, because the claim is about the drawer rather than about one scope: the notice
      // standing over real records, and the empty scope's wording.
      noticeStandsOverRealRecords: r.noticeStandsOverRealRecords === true,
      noStaleYet: r.noStaleYet === true,
      emptyStatePoints: r.emptyStatePoints === true,
    };
  },

  async relevantRegister() {
    // THE SHORT PATH, and its REASON CHANGED once the helper stopped blocking. It was a workaround:
    // the full walk is 18.5s, `spawnSync` starved this service's socket, and narrowing was the only
    // way to get under the wire — which autobot then measured does not actually work (18.3s, still
    // `ran:false`), because the limit was never the duration. The helper is a non-blocking spawn
    // now and a long walk is merely slow. What remains is the honest reason to keep it: A DOOR ASKS
    // ONLY FOR WHAT IT ASSERTS. This method asserts the seven naming facts, so it runs section 6
    // and nothing else, at 3.2s. A human running the file still gets all 29 checks.
    const run = await headlessProof("look-concepts-and-cliff.mjs", { SV_LOOK_ONLY: "naming" });
    if (!run.ran) return { ran: false, whyNot: run.why || "the probe did not complete" };
    const r = run.result || {};
    return {
      ran: true,
      checksRun: r.checks || 0,
      problems: r.problems,
      // The layer is CALLED the relevant concepts — in the word and in the accessible name.
      standingRegisterIsNamedRelevant: r.standingRegisterIsNamedRelevant === true,
      screenReaderHearsRelevant: r.screenReaderHearsRelevant === true,
      // All three struck words are gone from the page's own text, not merely from the source.
      heldSetAppearsNowhere: r.heldSetAppearsNowhere === true,
      loopAndLoadedContextAppearNowhere: r.loopAndLoadedContextAppearNowhere === true,
      // THE PAIR SURVIVED AS A PAIR — `touched` was never one of the struck words, and renaming it
      // would break the opposition the page is built to draw. Asserted so a future sweep of the
      // vocabulary cannot quietly take it.
      mortalRegisterIsStillTouched: r.mortalRegisterIsStillTouched === true,
      // And the sentence that used to carry the slice-8 dependency, both directions: the PROPERTY
      // present, the MECHANISM absent. This pair is what makes the mark stable across slice 8.
      standingHalfStatesThePropertyNotTheMechanism: r.standingHalfStatesThePropertyNotTheMechanism === true,
      mechanismSentenceIsGone: r.mechanismSentenceIsGone === true,
    };
  },

  // c1, c3 (the window half), c6 (its second sentence), c18 (the bar's render), c19 — the claim row
  // itself: what it draws, what it marks, what it says it owes, and what the bar reports.
  async claimRow() {
    const run = await jest("blocks/Claim\\.test");
    return {
      suiteProducedResults: (run.tests || 0) > 0,
      failed: run.failed || 0,
      whyNot: run.why || "",
      // c1 — the container renders as the same one-line row, the statement lifted onto it, the
      // proof folded under its own header; and a leaf grows no affordance it did not have before.
      containerIsOneRowWithTheStatement: passed(run, "renders the statement from the label, the proof folded away"),
      leafShowsNoProofAffordance: passed(run, "a leaf claim shows no proof affordance at all"),
      // c3 — the mark lands on the OPENING line for a container exactly as for a leaf. (Thin on its
      // own — it asserts Claim forwards its line — which is why c3's real defence is
      // Proofs.claimFiresOffItsOpeningLine, driving the host's parse and write.)
      containerMarksOnItsOpeningLine: passed(run, "the mark still writes to the OPENING line"),
      // c6's second sentence — TWO SIGNATURES STAY TWO. The mark is additive: countersigning grows
      // `by=` and moves nothing else, stepping off leaves the other standing, a flip stashes.
      countersigningGrowsByAndMovesNothingElse: passed(run, "countersigns — by= grows, nothing else moves"),
      steppingOffLeavesTheOtherSignature: passed(run, "leaves it standing on the other signature"),
      aFlipStashesRatherThanErases: passed(run, "flipping the state STASHES the outgoing signatures"),
      // c19 — what a claim says it owes, all four rows
      saysNoSpecOnAnUndefendedBehavioralClaim: passed(run, "says `no spec` on a behavioural claim"),
      silentWhenTheFoldCarriesASpec: passed(run, "stays silent when the fold carries a spec"),
      saysExperientialOnAnExperientialClaim: passed(run, "says `experiential` on an experiential claim"),
      experientialRidesTheKindAloneUnmarked: passed(run, "says `experiential` with no mark anywhere"),
      asksNothingOfAnUnmarkedClaim: passed(run, "asks nothing of an UNMARKED claim"),
      // RFC-078 c29's render half — THE UNFILLED BADGE IS THE VISIBLE OBLIGATION. A claim naming a
      // reviewer who has not signed draws that name dashed beside the filled ones, and the fill is
      // the signature. Transcribed here because the claim is about what a reader SEES, and the only
      // place that is asserted is this suite's badge-grammar case.
      aDeclaredReviewerRendersUnfilled: passed(run, "a dashed ✓ is the invitation, a fill is the signature"),
      andFillingItIsItsOwnSeparateAct: passed(run, "countersigns — by= grows, nothing else moves"),
      // c18's render half — the bar REPORTS the axis, over the behavioural denominator
      theBarReportsSpecdOverBehavioral: passed(run, "spec'd counts over the BEHAVIOURAL claims"),
      nothingOwedDrawsNoTag: passed(run, "nothing owed draws no owed tag at all"),
      theBarStillReportsReviewed: passed(run, "the reviewed count shows"),
      cases: run.tests || 0,
    };
  },

  // c2, and c6's first sentence — THE PROOF IS THE LIVE BLOCK, and running it writes nothing.
  // Two suites, because the claim lives across both: CmdBlock standing on its own (what a block
  // does with each answer a host can give) and the COMPOSITION — a real CmdBlock inside a claim's
  // fold, expanded, run, collapsed mid-run, re-expanded.
  async liveCmdInTheFold() {
    const run = await jest("blocks/(CmdBlock|claimProof)\\.test");
    return {
      suiteProducedResults: (run.tests || 0) > 0,
      failed: run.failed || 0,
      whyNot: run.why || "",
      // the block's own law
      neverRunsOnItsOwn: passed(run, "never runs it on its own"),
      runsExactlyWhatIsWritten: passed(run, "hands the shell exactly the command in the block"),
      keepsItsExit: passed(run, "exit 0 reads as a success"),
      keepsTheOutputThatExplainsAFailure: passed(run, "keeps the output that explains it"),
      adoptsARunThatOutlivedTheView: passed(run, "adopts a surviving session on mount"),
      neverInventsAResult: passed(run, "stays honestly cold when nothing survived"),
      // c6's first sentence, asserted where the write would come FROM: a proof run to its exit,
      // pass and fail, with a write door in scope and the door never used.
      runningAProofWritesNothing: passed(run, "running a proof writes NOTHING into the document"),
      // c2 — the composition, which neither suite used to cover
      theFoldHoldsTheRealBlockUnrun: passed(run, "the fold holds the REAL block"),
      expandAndPressRunsItInTheFold: passed(run, "it runs where it stands and keeps its exit and output IN the fold"),
      collapseAfterARunKeepsTheExit: passed(run, "COLLAPSE AFTER A RUN and the exit survives"),
      aRunInFlightSurvivesACollapse: passed(run, "a run still IN FLIGHT survives a collapse"),
      cases: run.tests || 0,
    };
  },

  // c15 — THE COG SHOWS THE DOOR. The claim is a render claim and its first defence was not: a
  // registered IPC channel in the shell is not a rendered cog, and `nudgeSettings.test` — fourteen
  // cases, including the one that matters most here — was wired to no spec at all. A suite nothing
  // addresses defends nothing; this is the wire.
  async nudgeCog() {
    const run = await jest("AgentChat/nudgeSettings\\.test");
    return {
      suiteProducedResults: (run.tests || 0) > 0,
      failed: run.failed || 0,
      whyNot: run.why || "",
      // the claim's own sentence: knobs, not "no nudge door yet" — and the honest opposite when
      // there really is no door, which is the line the claim was written against
      namesWhatCountsAndTheCadence: passed(run, "names what counts, the wait, the cadence and the limit"),
      saysPlainlyWhenThereIsNoDoor: passed(run, "says plainly when there is no door"),
      // the knobs write through the door rather than guessing
      sendsOnlyWhatChanged: passed(run, "sends only what actually changed"),
      noWriteWhenNothingChanged: passed(run, "returns null when the edit changes nothing"),
      clampsRatherThanTrusting: passed(run, "clamps rather than trusting"),
      zeroIsHowYouTurnItOff: passed(run, "lets give-up go to zero"),
      refusesAFieldItDoesNotHave: passed(run, "refuses a field it does not have"),
      onlyKeysTheHarnessStores: passed(run, "names only keys the harness actually stores"),
      cases: run.tests || 0,
    };
  },

  // c5 — the lifecycle trail reads the REGISTRY, and the absence of a row is an absence, never a
  // guess: no row means no trail. The rejected-station half moved by decision (17e557bf, his words:
  // "I will never reject an RFC… that trail has no facilitation") — a declined RFC stands in draft,
  // the verdict staying on the approval block, and the suite pins that ending by name. (The suite
  // MOCKS the registry — the live row behind it is Proofs.registryLightsThisDocument, and neither
  // half covers the other.)
  async lifecycleTrail() {
    const run = await jest("blocks/lifecycle\\.test");
    return {
      suiteProducedResults: (run.tests || 0) > 0,
      failed: run.failed || 0,
      whyNot: run.why || "",
      everyKindWalksItsOwnStations:
        passed(run, "an rfc walks draft") && passed(run, "arc, gap and report each speak their own"),
      lightsTheStationOffTheRegistryRow: passed(run, "lights the current station off the registry row"),
      noRowMeansNoTrail: passed(run, "no registry row → no trail at all"),
      noHubMeansNothingBroken: passed(run, "no hub at all → nothing, no error"),
      declinedStandsInDraft: passed(run, "a declined RFC draws no rejected station"),
      cases: run.tests || 0,
    };
  },

  // THE STATION IS A PRESS, and these are the named cases that pin it. Written for the claim about
  // clicking the lifecycle: a press must WRITE THE DECLARATION INTO THE DOCUMENT (no second state
  // store), going back must CLEAR it, a station a press cannot reach must say where the state comes
  // from instead of sitting dead, and the LEAF must beat the registry row — which is the defect he
  // found by changing the file and watching the trail not move.
  async lifecyclePress() {
    const control = await jest("blocks/lifecycle\\.test");
    const law = await jest("blocks/lifecycleState\\.test");
    const writer = await jest("Markdown/attrBag\\.test");
    return {
      suitesProducedResults:
        (control.tests || 0) > 0 && (law.tests || 0) > 0 && (writer.tests || 0) > 0,
      failed: (control.failed || 0) + (law.failed || 0) + (writer.failed || 0),
      whyNot: control.why || law.why || writer.why || "",
      // the press writes the document, and writes it on the leaf's own line
      writesTheDeclarationOntoTheLeafsLine: passed(control, "writes the declaration onto the leaf"),
      goingBackClearsItRatherThanStoringAState: passed(control, "going BACK clears the declaration"),
      builtAppendsTheStatusHeading: passed(control, "appends the STATUS heading"),
      // no dead controls
      anUnreachableStationSaysWhereTheStateComesFrom: passed(control, "REFUSED and says where from"),
      anArcsDoneIsRefused: passed(control, "an arc's done is refused"),
      aReadOnlySurfaceDrawsNoControls: passed(control, "draws plain text, not controls"),
      // HIS DEFECT: the row is a cache, the leaf is the document on screen
      theLeafBeatsAStaleRegistryRow: passed(control, "draws the station the LEAF says"),
      andThePressStillWritesAgainstAStaleRow: passed(control, "pressing settled WRITES"),
      anAbsentAttributeDeclaresFalseNotNothing: passed(law, "declares FALSE, not nothing"),
      // the writer every press walks through — untestable until it was moved out of Markdown.js
      theWriterLandsInTheBracesAtTheEndOfTheLine: passed(writer, "braces at the END of the line"),
      theWriterIgnoresAKeyInsideAQuotedValue: passed(writer, "inside a QUOTED value"),
      aNullValueRemovesTheAttribute: passed(writer, "a null value REMOVES the attribute"),
      theWriteTouchesThatLineAndNothingElse: passed(writer, "touches the leaf line and nothing else"),
      cases: (control.tests || 0) + (law.tests || 0) + (writer.tests || 0),
    };
  },

  // ── RFC-080 — the component library's boundary (the one fixed part) ──────────────────────────────
  // The boundary is browser code, not a service, so these are rung-4 doors (spec-authoring): each
  // RUNS the real check and transcribes what it saw; the saved spec asserts the shape. The DOM half
  // is jsdom (the jest-adapter above); the CSS-cascade and frameworkless-bundle halves need a real
  // browser and shell to the committed headless proofs. Asserts NAMED cases, never a count.

  // c-boundary-seals (DOM half) — a component mounts in a shadow root, an attribute applies as a
  // prop, a rich property applies, and the component's styles stay sealed in the shadow.
  async boundarySeals() {
    const run = await jest("components/boundary\\.test");
    return {
      suiteProducedResults: (run.tests || 0) > 0,
      failed: run.failed || 0,
      whyNot: run.why || "",
      rendersInAShadowRootWithAnAttributeApplied: passed(run, "renders a React component inside a shadow root, with an attribute applied as a prop"),
      stylesSealedInsideTheShadow: passed(run, "seals the component's styles INSIDE the shadow root"),
      aRichPropertyApplies: passed(run, "applies a rich input set as a PROPERTY"),
      reRendersOnAnObservedAttribute: passed(run, "re-renders when an observed attribute changes"),
      cases: run.tests || 0,
    };
  },

  // c-inside-any-stack — a plain-DOM component (no React) mounts through the identical boundary.
  async boundaryInsideAnyStack() {
    const run = await jest("components/boundary\\.test");
    return {
      suiteProducedResults: (run.tests || 0) > 0,
      failed: run.failed || 0,
      whyNot: run.why || "",
      aNonReactComponentMountsThroughTheSameBoundary: passed(run, "mounts a plain-DOM component with no React, identically sealed"),
      theReDefineIsIdempotent: passed(run, "the boundary is a no-op where there is no DOM"),
      cases: run.tests || 0,
    };
  },

  // RFC-080 slice 4 — the placement layer. Each runs the real place/placements/directive suite and
  // transcribes its NAMED cases (jest-adapter), so each claim is loop-addressable. The suite is the
  // source of truth; these just make which cases carry which claim legible to runProofs.

  // c-place-at-target — the mount primitive places a catalogued component at a target: a DOM node, a
  // floating panel anchored to an element (semantic anchor, never coordinates), refusing off target.
  async placeAtTarget() {
    const run = await jest("components/place\\.test");
    return {
      suiteProducedResults: (run.tests || 0) > 0,
      failed: run.failed || 0,
      whyNot: run.why || "",
      placesAtADomTargetThroughTheBoundary: passed(run, "places a catalogued component at a target"),
      refusesAnUncataloguedComponent: passed(run, "refuses a component that is not in the catalogue"),
      refusesANonDomTarget: passed(run, "refuses a target that is not a DOM node"),
      floatingPanelBesideADomAnchor: passed(run, "places a component in a fixed panel beside a live DOM anchor"),
      semanticAnchorResolves: passed(run, "resolves a SEMANTIC anchor"),
      unresolvedAnchorRefused: passed(run, "refuses an anchor that does not resolve"),
      cases: run.tests || 0,
    };
  },

  // c-placement-persists — a slot binding survives a reload; re-pointing replaces it; only
  // serializable props persist (a live transport is re-injected on restore, never written).
  async placementPersists() {
    const run = await jest("components/place\\.test");
    return {
      suiteProducedResults: (run.tests || 0) > 0,
      failed: run.failed || 0,
      whyNot: run.why || "",
      recordsABindingOnSlot: passed(run, "records a binding when a placement names a slot"),
      storesOnlySerializableProps: passed(run, "stores only serializable props"),
      restoresAcrossAReload: passed(run, "restores the slot after a 'reload'"),
      rePointingReplacesTheBinding: passed(run, "re-pointing a slot replaces its binding"),
      cases: run.tests || 0,
    };
  },

  // c-directive-is-a-mount — the ::component markdown directive places through the SAME primitive the
  // mount verb uses, so a directive places exactly as the verb would. Rendering the block is the test.
  async directiveIsAMount() {
    const run = await jest("components/place\\.test");
    return {
      suiteProducedResults: (run.tests || 0) > 0,
      failed: run.failed || 0,
      whyNot: run.why || "",
      primitiveRegistersAndPlaces: passed(run, "catalogues sv-agent-chat and registers its tag"),
      directiveMountsTheLabelledElementWithAttrsAsProps: passed(run, "mounts the catalogued element its label names"),
      uncataloguedDirectiveShowsAnErrorChip: passed(run, "shows an error chip for an uncatalogued component"),
      cases: run.tests || 0,
    };
  },

  // RFC-080 slice 5 — c-compile-on-the-fly + c-agent-places, end to end in real Chrome: an agent's
  // component source is compiled in-process (the hub's compileComponent, bundled) and the window
  // loads and places it live at a target. A rung-4 door: drives tools/proof-compile-and-place.mjs.
  async compileAndPlace() {
    const r = await headlessProof("proof-compile-and-place.mjs");
    return {
      ran: r.ran === true,
      whyNot: r.why || "",
      placedAtTarget: !!(r.result && r.result.placedInTarget),
      upgradedWithShadow: !!(r.result && r.result.hasShadow),
      renderedAgentContentLive: !!(r.result && r.result.rendered && /agent-built: on-the-fly/.test(r.result.rendered)),
      frameworklessPage: !!(r.result && r.result.reactOnWindow === "undefined"),
    };
  },

  // RFC-080 slice 6 — c-gallery-shows-all: the gallery shows every catalogued component in its
  // states with controls that drive it. Runs the gallery suite and transcribes its named cases.
  // The gallery was redesigned to sidebar → stage (every component listed; one mounted at a time,
  // driven by a control per MANIFEST prop) — the case titles below track that contract.
  async gallery() {
    const run = await jest("components/gallery\\.test");
    return {
      suiteProducedResults: (run.tests || 0) > 0,
      failed: run.failed || 0,
      whyNot: run.why || "",
      showsEveryCatalogueComponent: passed(run, "lists every given component in the sidebar (name + tag)"),
      mountsSelectedComponentLive: passed(run, "selecting a sidebar item mounts THAT component in the stage, one at a time"),
      controlPerPropDrivesElement: passed(run, "driving a control drives the live element's attribute (and re-renders it)"),
      noPropComponentStillShowsControl: passed(run, "a component with no driveable props still shows its theme control, nothing faked"),
      emptyCatalogueIsAnEmptyState: passed(run, "an empty catalogue renders an empty state, not a crash"),
      cases: run.tests || 0,
    };
  },

  // c-boundary-seals (reach-in half) — a CSS cascade property jsdom cannot resolve, observed in real
  // Chrome: the host's `.greet` rule does NOT cross into the shadow, and the component's own wins.
  async boundaryReachIn() {
    const r = await headlessProof("proof-boundary-seal.mjs");
    return {
      ran: r.ran === true,
      whyNot: r.why || "",
      reachInBlocked: !!(r.result && r.result.shadowColor && r.result.shadowColor !== "rgb(9, 9, 9)"),
      componentStyleWonInside: !!(r.result && r.result.shadowColor === "rgb(1, 2, 3)"),
      hostRuleActiveInLightDom: !!(r.result && r.result.lightColor === "rgb(9, 9, 9)"),
      shadowColor: (r.result && r.result.shadowColor) || "",
    };
  },

  // G-20 — the plugin's saveDoc/saveTest built a file path from caller-supplied namespace segments
  // with NO sanitization, so a `moduleName`/`methodName` of `..` escaped specs/ and wrote an
  // arbitrary file on EVERY service, reachable by any signed-in user (proven on live buAPI). getName
  // now rejects a segment that is not a plain identifier, at the one point every path is built from.
  // A rung-4 door: calls the real getName and transcribes whether it refused.
  async pluginRejectsPathTraversal() {
    let getName;
    try {
      getName = require(path.join(REPO, "systemview-plugin/utils.js")).getName;
    } catch (e) {
      return { loaded: false, why: String((e && e.message) || e) };
    }
    const rejects = (ns) => {
      try {
        getName(ns);
        return false;
      } catch {
        return true;
      }
    };
    const accepts = (ns) => {
      try {
        getName(ns);
        return true;
      } catch {
        return false;
      }
    };
    return {
      loaded: true,
      legitNamespacePasses:
        accepts({ moduleName: "Math", methodName: "add" }) &&
        accepts({ moduleName: "my-mod_v2", methodName: "doThing" }) &&
        accepts({ serviceId: "Test" }),
      traversalSegmentRejected: rejects({ moduleName: "..", methodName: "x" }),
      deepTraversalRejected: rejects({ moduleName: "Math", methodName: "../../etc/passwd" }),
      pathSeparatorRejected: rejects({ moduleName: "a/b", methodName: "c" }),
    };
  },

  // c-runs-no-framework — the self-contained bundle renders in a page shipping no framework.
  async boundaryRunsNoFramework() {
    const r = await headlessProof("proof-no-framework.mjs");
    return {
      ran: r.ran === true,
      whyNot: r.why || "",
      rendersWithNoFramework: !!(r.result && r.result.hasShadow && /transport/i.test(r.result.rendered || "")),
      pageHadNoReactGlobal: !!(r.result && r.result.reactOnWindow === "undefined"),
      sealedInAShadowRoot: !!(r.result && r.result.hasShadow),
    };
  },

  // RFC-097 slices 2–3 — THE LOADED ROWS, defended across ALL THREE surfaces in one run.
  //
  // Three readings of one door are mounted switchably (`LoadedSwitch`) until he converges by eye,
  // and a claim is met only if it holds on whichever one he keeps — so every fact below is asserted
  // per surface rather than once on a favourite. The three suites and their helper suites are one
  // jest pattern, `organisms/Loaded`, because the claims are about the SET of them.
  //
  // WHY THIS AND NOT `LiveWindow`: that door asserts `theWindowIsOpen`, so hanging a claim on it
  // manufactures a failing proof every time he navigates away. This is the headless half — the one
  // that rides the change loop.
  //
  // AND THE COST FIXTURES ARE WHY THE NEGATIVES ARE SPLIT IN TWO. All 198 cases of these surfaces
  // once stayed green while two of them printed a live `[object Object]` and the third asserted a
  // false sentence, because no fixture had a compaction cost at all. A green consumer suite says
  // nothing about a field it has never been shown, so cost-PRESENT and cost-ABSENT are separate
  // booleans on every surface, and a genuine zero is a third.
  // ── RFC-101 §3.5 — THE STORE'S EXPIRY DIAL, the page half of `c-he-sets-the-rate-and-can-stop-it`.
  //
  // IT EXISTS BECAUSE A BLIND PASS NAMED ITS ABSENCE. That claim's fold held three run blocks proving
  // the hub door and the sweep, and cited this suite in its `note=` with no chip pointing at it — an
  // account of a proof rather than the proof, which is the recorded failure that makes a claim feel
  // more finished the richer its note is.
  //
  // NAMED BOOLEANS, NEVER A COUNT, the same rule every sibling here follows: `checks: 6` stays green
  // after somebody deletes the one case that mattered, where a named key goes ABSENT and `=== true`
  // catches it.
  //
  // AND THE THREE STATES ARE WHAT IT ASSERTS, because they are what a destructive control must never
  // confuse: a clock set to a number, a clock switched off, and a clock nobody could read. The last
  // is the one that matters most — an unreachable clock drawn as "off" reads as safe.
  async storeClockDial() {
    const run = await jest("organisms/LoadedClocks");
    const passed = (name) => run.cases && run.cases[name] === "passed";
    return {
      suiteProducedResults: (run.tests || 0) > 0,
      failed: run.failed || 0,
      whyNot: run.why || "",

      // the file's number is what it draws — no seeded guess, because this dial deletes
      drawsTheFilesNumber: passed("draws the window the FILE holds, in days — not a seeded guess"),
      // zero is legible as OFF rather than as a 0 to interpret
      zeroReadsOff: passed("ZERO READS 'off', because that is what it means — not a 0 he has to interpret"),
      // the door answering with no window key is known-and-off, a different fact from silence
      absentKeyIsKnownAndOff: passed("an ABSENT window key still reads as known-and-off — the door answered, the field just isn't set yet"),
      // AND THE ONE THAT MATTERS MOST — an unreachable clock must not look stopped
      unreachableDrawsQuestionNotOff: passed("A HUB THAT DID NOT ANSWER DRAWS '?', NEVER A CONFIDENT OFF — an unreadable clock must not look stopped"),
      // turning it reaches the file the sweep reads, in whole days
      turningWritesThrough: passed("turning it WRITES THROUGH to the file the sweep reads, in whole days"),
      // and the floor IS the off position, reachable from the control that speeds it up
      floorIsTheOffPosition: passed("the dial's own floor is the OFF position — he can stop the clock from the control that speeds it"),
    };
  },

  async loadedRows() {
    const run = await jest("organisms/Loaded");
    return {
      suiteProducedResults: (run.tests || 0) > 0,
      failed: run.failed || 0,
      whyNot: run.why || "",

      // ── c-the-rows-show-both-layers ──────────────────────────────────────────────────────────
      // "held beside touched, each reading as loaded with its raw-fact age".
      //
      // THERE IS ONE READING NOW, NOT THREE. `fab82d9e` (2026-12-25) deleted LoadedLedger and
      // LoadedLifelines when he cancelled the convergence — "all of them should be instances of the
      // table that's currently in the concepts on the agent's profile page… that outweighs
      // everything I said before because it's just annoying trying to choose". This adapter asserts
      // NAMES, so those 28 citations went false BY NAME the moment the suites went, which is this
      // file's doctrine working exactly as written: a spec that could not tell a deleted case from a
      // failing one would be the broken thing. They are removed here rather than left red, because a
      // citation to evidence that does not exist is worse than no citation — and a permanently-false
      // boolean with no path back to true is a citation to nothing.
      //
      // TWO COVERAGE HOLES THE DELETION OPENED, named rather than quietly inherited:
      //
      //   1. THE SELECTION FACT HAS NO ASSERTION AT ALL. The claim's sentence opens "when he SELECTS
      //      an agent on the Context view, ITS loaded rows" — the rows belong to the agent he picked
      //      and to no other. The only thing that ever asserted it was the Ledger-era case "EVERY
      //      VARIATION GETS THE SAME AGENT", gone with the variations. Door-side is no better:
      //      `main[0]` asserts `results.agent` equals the slot, which is the door echoing its own
      //      argument, while the actual filter (`by !== agent → continue`, api/loadedRows.js:200) is
      //      asserted by nothing. Found by a blind read, 2026-12-25.
      //
      //   2. NOTHING NAMES THE MISSING FACT ON ITS FACE. The Ledger carried a case whose whole job
      //      was saying out loud that "tokens since" is asked for and not recorded. Tenancy says the
      //      narrower thing — the absence is THIS ROW's, in the door's own words — which is a
      //      different sentence. The claim's unmet half therefore has no surface-side witness.
      tenancyStandsBothRegistersUnderTheOneSurfaceWord: passed(run, "stands both registers under the ONE surface word"),

      // ── c-the-window-names-the-layer-it-is-showing — ADDED 2026-12-25, AND THE CLAIM WAS MARKED MET
      // WITH NOTHING EMBEDDED AT ALL. Its account named a `tools/*.mjs` probe, and a script somebody
      // runs is a `:::cmd` — the behavioural tier. The claim carries no `kind=`, so it reads
      // CONTRACTUAL, which owes a test or a run and names `cmd` in its own `excludes`. The evidence
      // was real and never became something the change loop re-runs: marked is not met.
      //
      // AND THE REASON IT IS TRANSCRIBED HERE RATHER THAN CITED AS `failed: 0` is measured on this
      // very door. With the new case deliberately asserting the OLD word, `failed` went to 1 and
      // EVERY named boolean above stayed true — so a chip resting on the booleans alone would have
      // reported the claim defended while its own case was red. A spec naming this must assert
      // `failed` as well, which is the same doctrine as the deletions above read from the other side:
      // this file asserts NAMES, so a case that goes away makes the claim lose its defence BY NAME.
      tenancyNamesTheStandingHalfRelevantAndCarriesNoneOfTheStruckNames: passed(
        run,
        "names the standing half RELEVANT and says what is true of it, carrying none of the three struck names for the set",
      ),

      // ── c-a-loaded-skill-rows-beside-the-concepts — ADDED 2026-12-25, AND THE CLAIM WAS MARKED MET
      // WITHOUT THEM. A blind pass over this walk's own marks found that the mark's note asserted
      // "Test.Window.loadedRows asserts that all three readings actually draw them beside the
      // concepts" while this method returned 38 booleans and NOT ONE mentioned a skill. The jest
      // cases existed in the suites the whole time; this adapter never transcribed them, so by this
      // file's own doctrine — it asserts NAMES, never a count, so deleting a case makes the spec say
      // the claim lost its defence BY NAME — every one of them could have been deleted with the spec
      // still green. A citation to evidence that does not exist is worse than no citation.
      //
      // AND WHAT THE TRANSCRIPTION FOUND IS NOW THE WHOLE ANSWER RATHER THAN HALF OF IT. It used to
      // read: two readings put a skill beside the concepts in one stream, and TENANCY DOES NOT — it
      // draws skills as their own band (`.lt-band--skills`) on the shared age axis, distinct from
      // `.lt-band--concepts`. The two that did are deleted, so the surviving surface is the one that
      // does NOT put a skill in the concept stream. Whether a band on a shared axis counts as
      // "beside" or as "a separate list" was always HIS reading to make, and it is now the only
      // reading there is to make — this door still reports the shape and rules on nothing.
      tenancyDrawsSkillsAsTheirOwnBandNotInTheConceptStream: passed(run, "renders both registers and every band even when two of the three are near empty"),
      // the grey reaches a skill even while its run is open — RE-POINTED 2026-12-25, not deleted:
      // this boolean read false while the behaviour was alive, because it cited a Lifelines-era title
      // and Tenancy pins the same thing as "an open run can be grey and still reach the now edge"
      // (LoadedTenancy.test.js). A transcription error, which is a different defect from a deletion
      // and the only one of the 29 that was repaired rather than removed.
      tenancyGreysASkillEvenWhileItsRunIsOpen: passed(run, "an open run can be grey and still reach the now edge"),
      tenancySaysTheEntryMomentAndTheRedialOnTheRowItself: passed(run, "a single dial is a POINT and a re-dialed one gains a span back to its first touch"),

      // ── c-the-cliff-greys-the-cost ───────────────────────────────────────────────────────────
      // The grey, its asymmetry, and the half a tone cannot carry: the grey rows READ AS the list.
      tenancyRuleFallsExactlyWhereTheGreyingDivides: passed(run, "and the rule falls exactly where the greying divides"),
      tenancyHeldRowCrossesTheRuleAndGreysNothing: passed(run, "a held row crosses the rule, greys nothing, and carries no `lost` field at all"),
      tenancyGreyRowsSayHowToGetEachKindBack: passed(run, "the grey rows say how to get each kind back, which is what makes them a re-dial list"),
      // THE MUTATION THAT WOULD MATTER — greying by comparing an age to the cliff. On that fixture
      // the older row is not lost and the newer one is, so only a surface that COPIES the door's
      // boolean gets it right, and one that derives it gets it exactly backwards.
      greyIsReadOffTheDoorsLostFieldAndNeverOffHowOldARowIs: passed(run, "greys off the door's `lost` field and never off how old a row is"),

      // ── what the compaction COST, present and absent, on the one surface left ─────────────────
      tenancyRendersTheThreeRealNumbersAndNamesTheTrigger: passed(run, "renders the three real numbers, keeps `freed` beside its two inputs, and names the trigger"),
      tenancySaysTheAbsenceIsThisRowsAndNotTheRecords: passed(run, "says the absence is this ROW's and not the record's, in the door's own words"),
      tenancyGenuineZeroCostRendersAsZeroAndNeverAsAbsent: passed(run, "renders an all-zero cost as zero and never as absent"),

      // ── c-no-score-before-data — THE NEGATIVE, asserted and never left to a comment ───────────
      // A colour ramp is a score with the number taken off, so each surface owes two things: no
      // judgment WORD anywhere, and nothing that age alone can change except a position.
      tenancyPlacesNoRowOnACurve: passed(run, "nothing in the rendered surface places a row on a curve"),
      tenancyToneNeverMovesWhenTheAgeMoves: passed(run, "tone is carried by the record and by `open`, and never moves when the age moves"),
      tenancySourceNamesNoScoreNoThresholdAndNoCurve: passed(run, "names no score, no threshold and no curve anywhere in its code"),
      anOpenedRecordPrintsTheDoorsKeysAndCarriesNoScoreKey: passed(run, "the detail prints the row object's own keys, so a field the door gains cannot be quietly dropped"),

      cases: run.tests || 0,
    };
  },

  // RFC-097 — THE CONCEPT BROWSER, defended across BOTH readings of the set in one run, and the
  // same door carries the MEASURED STATE of the claim that is NOT met.
  //
  // Two claims live on this surface and they do not have the same answer, which is the whole reason
  // this door returns what it returns:
  //
  //   c-every-concept-is-reachable — MET. Asserted per reading (orrery and table), because a claim
  //   that holds on the graph and not on the table is not met: both are permanent (his ruling,
  //   2026-12-24 — the constellation went, the table joined) and he reaches the set through
  //   whichever one his pick last landed on.
  //
  //   c-the-browser-draws-with-the-grammar — NOT MET, and the fields below are the MEASUREMENT of
  //   that rather than an assertion that it holds. They count importers and registry keys and
  //   report numbers; they decide nothing. The browser draws its own card (`Bloom.js`) and its own
  //   table, he converged that card by eye over two rounds, and whether it is replaced by the
  //   grammar's renderer is his call — so this door makes the gap CHECKABLE and leaves the ruling
  //   where it belongs.
  //
  // THE LOAD-BEARING HALF OF REACHABILITY IS CROSS-SCOPE. A relation's `to=` is an ADDRESS, and the
  // claim's last clause is "whatever scope it lives in". A walk whose target sits in the source's
  // own scope cannot fail — the row is already drawn, already in the same section, already past
  // every filter the source is past. So the cross-scope booleans are separate from the walk ones,
  // in both directions along the ladder, and the two things that can swallow such a walk in silence
  // (a scope switched off, a filter narrow enough to exclude the target) are their own cases.
  //
  // WHY THIS AND NOT `LiveWindow`: that door asserts `theWindowIsOpen`, so hanging a claim on it
  // manufactures a failing proof every time he navigates away. This is the headless half.
  async conceptBrowser() {
    const run = await jest("organisms/Concept");

    // ── MEASURING READS — transcription, not judgment ─────────────────────────────────────────
    // Each one COUNTS something and hands back the number. None of them decides whether the number
    // is acceptable; that is the spec's title's job and, past that, his.
    const SURFACE_ROOTS = [path.join(REPO, "src", "organisms"), path.join(REPO, "src", "pages")];
    const BROWSER_FILES = [
      "src/organisms/ConceptViewSwitch/ConceptViewSwitch.js",
      "src/organisms/ConceptOrrery/ConceptOrrery.js",
      "src/organisms/ConceptOrrery/Bloom.js",
      "src/organisms/ConceptTable/ConceptTable.js",
    ];
    // The grammar's concept renderer and the three card variations registered beside it.
    const GRAMMAR_IMPORT = /(?:from|require\(|import)\s*\(?\s*["'][^"']*blocks\/(?:Concept|conceptVariant)/;
    // Reaching the renderer the OTHER legitimate way — hosting the markdown (`atoms/Markdown/Markdown`,
    // which is how every other surface in this repo mounts it) and letting the registry draw a
    // `::concept` block. Counted SEPARATELY and matched on the host module's own path, not on the
    // folder: a pattern matching `atoms/Markdown/` anywhere also matches `atoms/Markdown/blocks/Concept`,
    // which would make the two numbers move together and destroy the distinction they exist for
    // (measured in the guard pass: wiring the renderer in moved both from 0 to 1).
    const MARKDOWN_HOST_IMPORT = /(?:from|require\(|import)\s*\(?\s*["'][^"']*atoms\/Markdown\/Markdown["']/;

    const walk = (dir, out = []) => {
      let entries = [];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return out;
      }
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full, out);
        else if (e.isFile() && /\.jsx?$/.test(e.name) && !/\.test\.jsx?$/.test(e.name)) out.push(full);
      }
      return out;
    };
    const rel = (f) => path.relative(REPO, f);
    const read = (f) => {
      try {
        return fs.readFileSync(f, "utf8");
      } catch {
        return "";
      }
    };

    const surfaceFiles = SURFACE_ROOTS.flatMap((d) => walk(d));
    const grammarImporters = surfaceFiles.filter((f) => GRAMMAR_IMPORT.test(read(f))).map(rel);
    const markdownHosts = BROWSER_FILES.filter((f) => MARKDOWN_HOST_IMPORT.test(read(path.join(REPO, f))));
    // WHO DOES REACH IT — so the finding names the one real importer instead of implying nobody does.
    const allJs = walk(path.join(REPO, "src"));
    const everyGrammarImporter = allJs.filter((f) => GRAMMAR_IMPORT.test(read(f))).map(rel).sort();

    // ── the DERIVED half, which is UNVERIFIABLE rather than unmet — a different fact ───────────
    // Three readings, kept apart on purpose. Collapsing them would turn "there is nothing for this
    // to be false about" into "this is false", which is a different report about a different world.
    //
    //  1. does any ontology block in this tree DECLARE `derived=` (outside a fenced example)
    //  2. does any concept row in the live registry CARRY a `derived` key
    //  3. does the grammar's own renderer handle it — because that is the half that DOES work
    const DOC_ROOTS = ["RFCs", "ARCs", "docs", "reports", "gaps", "meetings", "agents"].map((d) => path.join(REPO, d));
    let ontologyBlocks = 0;
    let ontologyDerived = 0;
    const derivedDeclaredIn = [];
    const mdFiles = (dir, out = []) => {
      let entries = [];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return out;
      }
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) mdFiles(full, out);
        else if (e.isFile() && /\.md$/.test(e.name)) out.push(full);
      }
      return out;
    };
    // TWO KINDS OF TEXT ARE NOT A DECLARATION, and both of them say `derived=` in this repo:
    //
    //   A FENCED BLOCK IS AN EXAMPLE. RFC-086 and the ontologies report each print a `derived=`
    //   opener inside a fence to show the shape.
    //   AN INLINE CODE SPAN IS PROSE. RFC-086 and ARC-003 both describe the attribute mid-sentence
    //   as `<ontology derived="<source>">`, which is a definition of the attribute and not a use.
    //
    // Counting either as a live declaration reports the derived half as VERIFIABLE when nothing in
    // the tree renders one — which is the opposite of the finding. Measured 2026-12-24: a
    // line-wise scan that stripped only fences found two, and both were prose.
    const declarative = (text) =>
      text
        .replace(/^[ \t]*```[\s\S]*?^[ \t]*```/gm, "\n")
        .replace(/^[ \t]*```[\s\S]*$/m, "\n")
        // AN INLINE SPAN MAY CROSS ONE LINE BREAK and in RFC-086 it does — the opener it describes
        // is wrapped across two lines inside one pair of backticks. A newline-free span regex misses
        // exactly that one and reports it as a live declaration.
        .replace(/`(?:[^`\n]|\n(?!\s*\n)){0,600}`/g, "``");
    for (const f of DOC_ROOTS.flatMap((d) => mdFiles(d))) {
      const body = declarative(read(f));
      ontologyBlocks += (body.match(/<ontology[\s>]/g) || []).length;
      // `[^>]*` spans newlines, so a multi-line opener that puts `derived=` on its own line counts.
      const hits = (body.match(/<ontology\b[^>]*\sderived\s*=/g) || []).length;
      if (hits) {
        ontologyDerived += hits;
        derivedDeclaredIn.push(rel(f));
      }
    }

    const REGISTRY = path.join(require("os").homedir(), ".autobot", "context", "concepts.json");
    let registryReadable = false;
    let rows = [];
    try {
      const parsed = JSON.parse(fs.readFileSync(REGISTRY, "utf8"));
      rows = Array.isArray(parsed) ? parsed : parsed.concepts || [];
      registryReadable = Array.isArray(rows);
    } catch {
      registryReadable = false;
      rows = [];
    }
    const keySets = new Set(rows.map((r) => Object.keys(r).sort().join(",")));
    const scopesSeen = new Set(rows.map((r) => r.scope));
    // The live cross-scope edges the claim's last clause is about. A registry with none would make
    // the reachability claim's hardest half vacuous, exactly the way the derived half is vacuous —
    // so the number is reported rather than assumed.
    const addr = /^concept:((?:system|project:[^:]+|agent:[^:]+):)?([a-z0-9][\w-]*)$/;
    let crossScope = 0;
    let crossScopeExample = "";
    for (const r of rows)
      for (const e of r.relations || []) {
        const m = addr.exec(String(e.to || ""));
        if (!m || !m[1]) continue;
        const target = m[1].replace(/:$/, "");
        if (target === r.scope) continue;
        crossScope += 1;
        if (!crossScopeExample) crossScopeExample = `concept:${r.scope}:${r.id} --${e.verb}--> ${e.to}`;
      }

    const ontologyRenderer = read(path.join(REPO, "src/atoms/Markdown/blocks/Ontology.js"));
    // THE ATTRIBUTE, NOT THE ENGLISH WORD. `ConceptOrrery.js` says "every position is derived from
    // it" about the rotation, which is geometry and has nothing to do with a projected ontology.
    const browserMentionsDerived = BROWSER_FILES.filter((f) =>
      /\bderived\s*=|md-ontology--derived/.test(read(path.join(REPO, f))),
    );

    return {
      suiteProducedResults: (run.tests || 0) > 0,
      failed: run.failed || 0,
      whyNot: run.why || "",

      // ── c-every-concept-is-reachable — the two readings, one press apart ──────────────────────
      bothReadingsAreOnePressApartAndNeitherIsHidden: passed(run, "BOTH READINGS are one press apart"),
      onlyTheChosenReadingIsOnScreen: passed(run, "one reading renders at a time, and the pressed one is the one on screen"),
      thePickSurvivesTheWindowSwappingItsOwnBundle: passed(run, "the pick SURVIVES A REMOUNT"),
      aStaleStoredPickFallsBackRatherThanRenderingNothing: passed(run, "A STALE STORED PICK FALLS BACK"),

      // ── every concept the registry knows is SEATED, on both readings ──────────────────────────
      orrerySeatsEveryConceptIncludingTheUnmoored: passed(run, "seats every concept the registry knows, unmoored ones included"),
      orreryCountsTheCensusOffTheDoorRatherThanRecountingIt: passed(run, "counts the census off the door rather than recounting it"),
      orreryDrawsAScopeAsARingInLadderOrder: passed(run, "a scope is a ring, drawn in ladder order"),
      orreryDrawsAnEdgeThatReachesNothingAsASpurRatherThanHidingIt: passed(run, "an edge that reaches nothing is drawn as a spur, never hidden"),
      orreryOpensAConceptWithEveryOneOfTheThirteenFieldsAccountedFor: passed(run, "pressing a concept moves it to the centre and opens it there, with every field accounted for"),
      tableDrawsOneRowPerConceptUnderColumnsThatMeanOneThing: passed(run, "IT IS A REGULAR TABLE"),
      tableExpandsToEveryFieldTheDoorShipsUnderTheDoorsOwnNames: passed(run, "EXPANDING PRINTS EVERY FIELD THE DOOR SHIPS"),
      tableMarksAnUnmooredConceptRatherThanLettingItHide: passed(run, "a concept nothing points at and that points at nothing is MARKED"),
      hidingAScopeIsAStateHeCanSeeRatherThanAScopeThatDoesNotExist: passed(run, "hiding a scope is a state he can SEE"),
      aConceptIsFoundByAnAliasNobodyWouldGuessWasItsId:
        passed(run, "finds a concept by an alias nobody would guess was its id") &&
        passed(run, "finds a concept by its alias, not only its id"),

      // ── CROSS-SCOPE REACHABILITY — the load-bearing clause, both directions, both readings ─────
      theAddressGrammarResolvesAnUnscopedTargetInItsOwnScopeAndCountsTheLadderClimb: passed(run, "resolves an unscoped target in the concept's own scope and counts the ladder climb"),
      orreryWalksAnEdgeInwardAcrossTheLadder: passed(run, "walks an edge across the ladder — a relation's target is a press away, whatever scope it is in"),
      orreryWalksAnEdgeOutwardAcrossTheLadder: passed(run, "walks an edge OUTWARD across the ladder"),
      orreryHidingAVerbNeverMakesAConceptUnreachable: passed(run, "HIDING A VERB NEVER HIDES A CONCEPT"),
      tableWalksAnEdgeWithoutLosingTheRowHeCameFrom: passed(run, "WALKING AN EDGE OPENS THE TARGET WHERE IT SITS"),
      tableWalksAnEdgeOutOfSystemIntoAProjectScope: passed(run, "PRESSING AN EDGE OUT OF system LANDS ON THE TARGET IN ITS PROJECT SCOPE"),
      tableWalksAnEdgeFromAnAgentScopeDownIntoSystem: passed(run, "AND DOWN THE LADDER TOO"),
      aScopeHeSwitchedOffCannotSwallowAWalk: passed(run, "A SCOPE HE SWITCHED OFF CANNOT SWALLOW A WALK"),
      aNarrowFilterCannotSwallowAWalk: passed(run, "A NARROW FILTER CANNOT SWALLOW A WALK EITHER"),
      theThreeShapesOfBrokenEdgeStayThreeDifferentThings:
        passed(run, "THE THREE SHAPES OF BROKEN EDGE STAY THREE DIFFERENT THINGS") &&
        passed(run, "builds a walkable graph and keeps the three kinds of broken edge apart"),

      // ── "reachable" must not be satisfied by an empty dial ────────────────────────────────────
      unreadableAndEmptyAreDifferentScreensOnBothReadings:
        passed(run, "an unreadable registry reads as unreadable, never as empty") &&
        passed(run, "a readable but empty registry says so in its own words") &&
        passed(run, "AN UNREADABLE REGISTRY AND AN EMPTY ONE ARE DIFFERENT SCREENS"),
      noDoorOnThisHubIsItsOwnScreenOnBothReadings:
        passed(run, "with no hub at all it says the door is missing") &&
        passed(run, "NO DOOR ON THIS HUB is its own screen"),
      bothReadingsCallTheOneReadOnlyDoorAndNothingElse:
        passed(run, "asks the read-only door and nothing else") && passed(run, "THE SURFACE IS A READER"),

      // ── the live registry really HAS the shape the hard clause is about (measuring read) ───────
      liveRegistryScopes: scopesSeen.size,
      liveRegistryCrossScopeEdges: crossScope,
      liveRegistryCrossScopeExample: crossScopeExample,

      // ── c-the-browser-draws-with-the-grammar — THE MEASUREMENT OF AN UNMET CLAIM ──────────────
      // The claim says the grammar's own renderer draws a concept in the browser. Nothing in
      // `src/organisms/` or `src/pages/` imports it, by either road. The number is the finding.
      grammarRendererImportersUnderOrganismsAndPages: grammarImporters.length,
      grammarRendererImporterList: grammarImporters.join(", "),
      markdownHostImportersAmongTheBrowsersFourFiles: markdownHosts.length,
      everyGrammarRendererImporterInSrc: everyGrammarImporter.join(", "),

      // ── the DERIVED half — UNVERIFIABLE, which is not the same report as unmet ─────────────────
      ontologyBlocksInTheDocumentTree: ontologyBlocks,
      ontologyBlocksDeclaringDerivedOutsideAFence: ontologyDerived,
      whereDerivedIsDeclared: derivedDeclaredIn.join(", "),
      registryReadable,
      registryConceptRows: rows.length,
      registryDistinctFieldSets: keySets.size,
      registryFieldList: [...keySets][0] || "",
      registryRowsCarryingADerivedKey: rows.filter((r) => Object.prototype.hasOwnProperty.call(r, "derived")).length,
      // THE ASYMMETRY, REPORTED RATHER THAN SMOOTHED: the grammar's renderer does handle it.
      grammarRendererDrawsDerivedDistinguishably: /md-ontology--derived/.test(ontologyRenderer),
      browsersFourFilesMentioningDerived: browserMentionsDerived.length,

      cases: run.tests || 0,
    };
  },

  // RFC-102 §A — c-a-control-explains-itself-where-it-sits AND
  // c-the-expiry-row-says-the-window-is-system-wide.
  //
  // ONE DOOR FOR TWO RAILS, because the claim spans both and a spec that only ran one of them would
  // go green while the other said nothing. `LoadedTenancy` draws the rows view and `LoadedClocks`
  // draws the clocks view; they are siblings behind a switch, and the dial the second claim NAMES —
  // `expires` — has only ever been on the clocks one. A spec pointed at the tenancy suite alone was
  // exactly the mistake the claims walk caught in the build: it would have read met off the Δ row,
  // which is a different dial writing a different field of the same file.
  //
  // WHAT IT PINS IS THE POPULATION, NOT A PRESENCE. The two rail cases assert the WHOLE set of
  // pressable controls, so a press appearing (the over-build he corrected on 2026-12-27) or
  // vanishing fails by name. `sinceIsALabelAgain` and the two `recordsIsThePathsToggle` keys are his
  // correction held in place: a row on a control that cannot surprise anybody is the thing this
  // claim must never go green over again.
  //
  // AND IT WALKS ALL THREE VARIATIONS, because they are live behind a switch until he picks one. A
  // spec that proved only the selected one would go red the day he flips the switch and green again
  // when he flips it back, which is a spec reporting on a preference.
  async explainerRow() {
    const run = await jest("explainers/explainerRow|LoadedClocks\\.test");
    return {
      suiteProducedResults: (run.tests || 0) > 0,
      failed: run.failed || 0,
      whyNot: run.why || "",

      // THE ROWS RAIL — Δ in delta, λ in curve, and the whole set asserted rather than one member
      rowsRailIsOnlyTheFileWritingDials: passed(run, "THE POPULATION IS THE DIALS THAT WRITE THE ONE FILE"),
      deltaRowOpensUnderItsOwnControl: passed(run, "pressing Δ opens ITS row, in the slot under the head"),
      deltaRowSaysSystemWideAndNamesTheFile: passed(run, "the Δ row carries the fact the row exists for — one file, every shell"),
      aSecondPressCloses: passed(run, "a second press closes it"),
      askingMovesNothing: passed(run, "asking a control calls no door and moves no value"),

      // HIS CORRECTION, PINNED — the controls that cannot surprise anybody carry no row
      sinceIsALabelAgain: passed(run, "`since` is a label again, not a button"),
      recordsIsThePathsToggleOnTheRowsRail: passed(run, "`records` IS THE PATHS TOGGLE AND OPENS NO ROW"),
      recordsIsThePathsToggleOnTheClocksRail: passed(run, "`records` is the paths toggle and opens no row"),

      // THE CLOCKS RAIL — where `expires` actually lives, which is the second claim's whole subject
      clocksRailIsOnlyTheFileWritingDials: passed(run, "THE POPULATION IS THE TWO DIALS THAT WRITE THE ONE FILE"),
      expiryRowSaysSystemWideAndNamesTheFile: passed(run, "THE EXPIRY ROW SAYS THE WINDOW IS SYSTEM-WIDE, and names the one file"),
      clocksOneRowAtATime: passed(run, "one row at a time, and a second press closes it"),
      clocksAskingWritesNothing: passed(run, "asking a control moves no value and writes nothing"),

      // THE SWITCH, AND EVERY VARIATION BEHIND IT
      switchHasOnePositionPerRegisteredVariation: passed(run, "the switch carries one position per REGISTERED variation, read off the registry"),
      variationAOpensAndCloses: passed(run, "A — Δ in delta, λ in curve"),
      variationBOpensAndCloses: passed(run, "B — Δ in delta, λ in curve"),
      variationCOpensAndCloses: passed(run, "C — Δ in delta, λ in curve"),

      cases: run.tests || 0,
    };
  },

  // RFC-102 SLICE 2 — §D, §E and §F, which is one door because they are one row.
  //
  // THE TWO HALVES ARE SEPARATE RUNNERS AND BOTH ARE ASSERTED. The door's rules (what `as` carries,
  // the run-axis fold, the skills fold, what the census declares) live in `api/loadedRows.test.js`
  // under node --test; what the ROW SAYS lives in jest. A spec over either half alone would go green
  // while the other said nothing, and the whole finding in §F is that the surface and the door were
  // holding opposite halves of one answer.
  //
  // THE SURFACE FOLD IS NOT REDUNDANT WITH THE DOOR'S AND IS ASSERTED ON ITS OWN. This repo's hub is
  // a plain node process with no reloader, so a window can legitimately be served a bundle whose
  // api/ half has not restarted — and an unfolded row collides a React key, which is the measured
  // 53-lanes-for-25-holds bug. `surfaceFoldsUnfoldedInput` is that path.
  async heldRows() {
    const door = await apiTest("api/loadedRows.test.js");
    const win = await jest("LoadedTenancy|LoadedClocks|heldRowFacts");
    const okDoor = (f) => Object.entries(door.cases).some(([n, st]) => n.includes(f) && st === "passed");
    return {
      doorProducedResults: (door.tests || 0) > 0,
      windowProducedResults: (win.tests || 0) > 0,
      doorFailed: door.failed || 0,
      windowFailed: win.failed || 0,
      whyNot: [door.why, win.why].filter(Boolean).join(" · "),

      // §F — the three things a row was leaving to inference
      doorShipsTheVias: okDoor("A HELD ROW SHIPS ITS VIAS"),
      rowNamesWhereItCameFrom: passed(win, "names the document when the via is not the run's own procedure"),
      rowNamesEveryRoute: passed(win, "ONE ROW NAMES BOTH ROUTES"),
      unauthoredWeightSaysSo: passed(win, "SAYS SO rather than drawing a figure when nobody authored one"),
      standingInIsDisclosed: passed(win, "NEVER DELIVERED — the budget showed it by address"),
      // THE LAYER THE FIRST PASS STOPPED SHORT OF. §F's claims say "he SEES" and "he READS it from
      // the row itself" — the subject is the RENDERED row — and every guard above asserts the
      // `facts` array coming out of buildBands, which is a module's return value. Green, adjacent,
      // and not the sentence. These three mount the component and read the DOM.
      factsAreRenderedOnTheRow: passed(win, "the three facts are RENDERED in the row, not merely computed for it"),
      factsReachAScreenReader: passed(win, "and they reach a screen reader too, on the row's own control"),
      unauthoredWeightRendersTheWords: passed(win, "an unauthored weight renders the words, never a figure"),
      deliveredButUnmeasuredIsADifferentAnswer: passed(win, "delivered but never at a measured moment is a DIFFERENT answer"),

      // §D, the run axis — ownership plural, row and clock singular
      doorFoldsTheRunAxis: okDoor("TWO RUNS HOLDING ONE CONCEPT ARE ONE ROW OWNED BY BOTH"),
      rowStandsUntilTheLastOwnerCloses: okDoor("the row is still standing"),
      rowNamesEveryOwner: passed(win, "TWO OWNERS ARE BOTH NAMED"),
      oneConceptCannotDrawTwice: passed(win, "THE KEY IS THE CONCEPT"),
      surfaceFoldsUnfoldedInput: passed(win, "unfolded input still cannot collide a key"),

      // §E — the panel answers what is loaded, and declares what it dropped
      doorFoldsTheSkillRows: okDoor("A SKILL HAS ONE LIVE ROW AND A SHORT GREYED TAIL"),
      touchedBandIsBounded: okDoor("THE TOUCHED BAND KEEPS THE NEWEST TWELVE AND SAYS HOW MANY IT DROPPED"),
      aBandThatFitsDropsNothing: okDoor("a band that fits drops nothing and says zero"),
      // THE GUARD THAT CAUGHT A BUG IN THIS VERY CHANGE: `alsoHeld` was derived from the DRAWN
      // length, so capping the band made the census answer 3 where it meant 1. A held concept must
      // never be reachable by the cap, and the census must not be computed off a length something
      // else trims later.
      theCapCannotReachAHeldRow: okDoor("a HELD concept is not in the tail at all"),
      censusDeclaresWhatWasNotDrawn: passed(win, "sums the door's two drop counts into one quiet line"),
      aDeclaredZeroIsNotDrawn: passed(win, "says nothing when the bands drew everything"),
      olderDoorDrawsNoUndefined: passed(win, "an older door shipping neither field draws no line rather than the word undefined"),

      // §8 — WHAT THE SKILL ROW SAYS, which is a different subject from the three fields the DOOR
      // ships. The blind pass's finding 2: `c-a-skills-row-says-whether-a-skill-was-loaded-or-only-
      // claimed` promises a procedure run FROM MEMORY does not READ the same as one just taken up,
      // and every check that existed asserted either the door's fields or this band's geometry.
      // These are the sentences themselves, named individually — a count here would go green the day
      // somebody deletes the one case the claim rests on.
      loadedAndClaimedDoNotReadTheSame: passed(win, "LOADED AND CLAIMED-ONLY DO NOT READ THE SAME"),
      theRowSaysHowLongAgoItLoaded: passed(win, "the row says HOW LONG AGO it loaded"),
      // ORDER, not presence: §8 says the actionable fact leads, and a row holding every correct fact
      // in the wrong order is the regression a presence check cannot see.
      theSharpCaseLeads: passed(win, "THE SHARP CASE LEADS"),
      anOlderFileIsSilent: passed(win, "A FILE OLDER THAN THE LOAD IS SILENT"),
      anUnreadableLedgerIsSaidNotBlank: passed(win, "AN UNREADABLE LEDGER IS SAID, NOT LEFT BLANK"),
      tailIsFadedAndLiveIsNot: passed(win, "the live row is not faded and the tail is"),
      dropIsDeclaredOnTheLiveRow: passed(win, "THE LIVE ROW SAYS WHAT FELL OFF"),
      olderDoorShapeReadsLive: passed(win, "a row with no `behind` at all is live rather than faded"),

      doorCases: door.tests || 0,
      windowCases: win.tests || 0,
    };
  },

  // RFC-102 §C — THE PAGE SPLIT: the Context page goes general, the per-agent readings go to the
  // Agents page, and both restore from their own address.
  //
  // TWO DOORS, BECAUSE THE CLAIMS SIT AT TWO ALTITUDES. The store clock is a leaf and mounts in
  // jest, so its contract with the staleness door is asserted there. The SPLIT is a property of the
  // Context PAGE, which cannot be mounted in jest at all — it reaches the markdown renderer, which
  // is ESM — so that half is read off a real rendered page in headless Chrome. Asserting the split
  // from the leaf's suite would be the stopped-one-layer-short failure this run has already paid
  // for once: the claims say what HE FINDS when he opens a page, and a module's return value is
  // not that sentence.
  //
  // THE PREMISE THE RFC CARRIED WAS WRONG AND THE PROBE IS WHY IT IS KNOWN. §C said nothing could
  // reach a cliff tab by url; `/specs/<agent>?tab=cliff` has always landed with the tab open and
  // ten dials drawn. The true gap was sharper — the Context page has no url→tab planner, and the
  // two document hosts draw DIFFERENT COMPONENTS for one tab kind, so the clocks rail (and with it
  // the `expires` dial) was reachable by no url anywhere. `clocks_reachable_from_address` is the
  // check that would go red if that regressed.
  async contextSplit() {
    const probe = await headlessProof("look-context-split.mjs");
    const clock = await jest("StoreClock");
    const r = (probe.ran && probe.result) || {};
    return {
      probeRan: probe.ran === true,
      clockProducedResults: (clock.tests || 0) > 0,
      clockFailed: clock.failed || 0,
      whyNot: [probe.ran ? null : probe.why || "the probe did not complete", clock.why].filter(Boolean).join(" · "),

      // c-an-agents-own-context-is-on-the-agents-page — reached from the address, not by pressing in
      agentsViewRestoresFromTheUrl: r.agents_view_from_url === true,
      theRailIsOnTheAgentsPage: r.rail_on_agents_view === true,
      allThreePresentationsAreReachableThere: r.rail_has_its_switch === true,
      theRailDrewRealRowsOffTheDoor: r.rail_drew_rows === true,
      theDossierIsThereToo: r.profile_on_agents_view === true,
      theReadingIsOfTheAddressedAgent: r.rail_names_the_addressed_agent === true,
      // The dial that started this: reachable from an ADDRESS now, where before it was behind a
      // press into a tab on a host that does not even draw the switch.
      theExpiryDialIsReachableFromTheAddress: r.clocks_reachable_from_address === true,

      // c-the-context-page-holds-the-store-and-not-one-agents-readings
      theStoreClockIsOnTheContextPage: r.store_clock_on_context === true,
      itSaysItsReachOnItsOwnFace: r.store_clock_says_its_reach === true,
      itIsARealDialOverTheDoorsBand: r.store_clock_is_a_real_dial === true,
      theUniversalStoreIsThere: r.corpora_reachable_on_context === true,
      // THE ABSENCES ARE THE HALF THE CLAIM IS ACTUALLY ABOUT — "and none of one agent's own
      // readings" — and they are asserted as UNDRAWN rather than as deleted.
      noDossierOnTheContextPage: r.no_profile_on_context === true,
      noRailOnTheContextPage: r.no_rail_on_context === true,
      // AND THOSE TWO ARE NOT TRIVIALLY TRUE. Both nodes are still mounted at that moment, so an
      // existence check would pass and prove nothing; this is what shows the pair above is reading
      // what he SEES. It also goes red the day somebody "fixes" the split by unmounting, which
      // replays the mount-time url seed and reopens closed documents.
      theAbsencesAreUndrawnNotDeleted: r.absences_are_undrawn_not_deleted === true,

      // A tab is state he keeps — going away and coming back is not a rebuild
      theRailSurvivesTheRoundTrip: r.rail_survives_the_round_trip === true,
      itComesBackOnThePresentationHeLeft: r.clocks_pick_survives === true,

      // c-one-dial-two-pages-one-value — the READ half, settled live on both faces at once. The
      // WRITE half is a cmd he presses, which is what the behavioural declaration is for: turning
      // this dial from a probe would turn the sweep's real clock on his machine, because
      // `api/staleness.js` resolves its file eagerly at require time and no fixture can redirect it.
      bothFacesAgree: r.both_faces_agree === true,
      bothFacesMatchTheOneFile: r.both_faces_match_the_file === true,
      // AND THE COMPARISON IS OF VALUES, NOT OF TWO SHRUGS. An unreachable door draws "?" on both
      // faces, which would make the two agree while saying nothing — the one failure a system-wide
      // delete dial cannot afford to read as "off".
      neitherFaceIsAQuestionMark: r.neither_face_is_a_question_mark === true,

      // The store clock's own contract with the one file every shell reads
      clockReadsTheWindowOffTheDoor: passed(clock, "reads the window off the door and draws it in days"),
      clockWritesWindowAndNothingElse: passed(clock, "turning it writes `window` and ONLY `window`"),
      zeroIsDrawnAsOff: passed(clock, "ZERO IS A POSITION"),
      anUnansweredDoorDrawsAQuestionMark: passed(clock, "AN UNANSWERED DOOR DRAWS ?"),
      itCanBeTurnedOffFromThisPage: passed(clock, "it can be turned OFF from this page"),
      theBandIsTheDoorsBand: passed(clock, "the dial's range is the door's range"),
      noExplainerRowOnAControlThatCannotBite: passed(clock, "NO EXPLAINER ROW"),

      probeChecks: r.checks || 0,
      probeProblems: r.problems,
      clockCases: clock.tests || 0,
    };
  },

  // RFC-102 §F2 — a held row expands to the TEXT the agent got, and long text expands again in place.
  //
  // THREE LAYERS, AND THE REASON IS THE ONE THIS RFC ALREADY PAID FOR ONCE. `conceptText` is the pure
  // join and is asserted as a function. `RowText` is what he SEES and is asserted by mounting. And the
  // live page is asserted in a browser, because the claims say "when he PRESSES a held row he READS"
  // — §F's proofs stopped at a module's return value against exactly that wording earlier in this
  // same document, so the lesson is spent here rather than paid for twice.
  //
  // THE PREMISE IN §F2 WAS TWO-THIRDS WRONG AND THE DOOR IS WHY IT IS KNOWN. The section asserted the
  // surface "already knows all three"; measured against the running hub 2026-12-27, `loadedRows`
  // ships the via sentences and ZERO body/text/prose. The body is one door away —
  // `Agent.concepts({})`, which this page already called — so this is a JOIN, and the join needs a
  // LADDER WALK: exact-address matching resolves 2 of 10 live rows, the bare ids the other 8.
  async rowText() {
    const probe = await headlessProof("look-context-split.mjs");
    const unit = await jest("conceptText|rowText");
    const r = (probe.ran && probe.result) || {};
    return {
      probeRan: probe.ran === true,
      unitProducedResults: (unit.tests || 0) > 0,
      unitFailed: unit.failed || 0,
      whyNot: [probe.ran ? null : probe.why || "the probe did not complete", unit.why].filter(Boolean).join(" · "),

      // c-a-row-expands-to-the-text-the-agent-got — read off the live page
      aHeldRowOpens: r.a_held_row_opens === true,
      theRowShowsATextBlock: r.row_shows_the_text_block === true,
      andItIsRealProseNotALabel: r.row_shows_real_prose === true,
      // THE BLOCK'S OWN HONEST-ABSENCE STATES ARE EXCLUDED BY NAME. "did not answer" and "holds
      // nothing at this address" are correct things to draw and would both satisfy a presence check,
      // so without this the section greens on a page telling the reader it has nothing.
      andNotOneOfItsOwnAbsenceStates: r.row_text_is_not_an_excuse === true,

      // c-long-text-in-a-row-expands-rather-than-truncating
      everyClippedBodyHasAControl: r.clipped_bodies_all_have_a_control === true,
      theSecondExpansionOpensInPlace: r.the_second_expansion_opens_in_place === true,

      // The join itself — the ladder walk is the whole risk and an exact-match join would have
      // shipped looking correct while answering for a fifth of the rows.
      bareIdResolvesUpTheLadder: passed(unit, "A BARE ID RESOLVES UP THE LADDER"),
      theLadderPrefersTheNearestRung: passed(unit, "the ladder prefers the agent's own concept"),
      anotherAgentsConceptIsLast: passed(unit, "ANOTHER AGENT'S CONCEPT IS LAST"),
      aWrongScopeDoesNotFallBack: passed(unit, "DOES NOT FALL BACK TO THE LADDER"),
      absentIsNullNotAnEmptyBody: passed(unit, "ABSENT IS NULL"),
      viasComeOffTheRowNotTheConcept: passed(unit, "THE VIAS COME OFF THE ROW"),

      // What he reads, asserted by mounting rather than by the resolver's return value
      heReadsTheConceptsOwnWords: passed(unit, "HE READS THE CONCEPT'S OWN WORDS"),
      heReadsEachRoutesSentence: passed(unit, "AND THE SENTENCE EACH ROUTE WROTE ABOUT IT"),
      longTextClipsAndOpensInPlace: passed(unit, "LONG TEXT CLIPS AND OPENS AGAIN IN PLACE"),
      shortTextGetsNoControl: passed(unit, "SHORT TEXT GETS NO CONTROL"),
      aLadderResolutionSaysSo: passed(unit, "A LADDER RESOLUTION SAYS SO"),
      anUnansweredDoorSaysSo: passed(unit, "AN UNANSWERED DOOR SAYS SO"),
      theDoorIsReadOncePerPage: passed(unit, "THE DOOR IS READ ONCE FOR THE WHOLE PAGE"),
      aFailedReadDoesNotPoisonTheCache: passed(unit, "A FAILED READ DOES NOT POISON THE CACHE"),

      probeChecks: r.checks || 0,
      probeProblems: r.problems,
      unitCases: unit.tests || 0,
    };
  },
};
