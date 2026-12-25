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
const { spawnSync } = require("child_process");

const REPO = path.resolve(__dirname, "..", "..");

// RFC-080 boundary proofs that need a REAL browser (CSS cascade across a shadow, a bundle in a
// frameworkless page) shell to the committed headless scripts in tools/. A rung-4 door: it runs the
// process and transcribes the result line it printed; the saved spec asserts the shape. Builds the
// self-contained bundle first if it is missing, so the spec is self-standing on the loop.
function headlessProof(script) {
  if (!fs.existsSync(path.join(REPO, "components.build", "lib.entry.js"))) {
    const built = spawnSync(path.join(REPO, "node_modules/.bin/yarn"), ["build:components"], {
      cwd: REPO,
      encoding: "utf8",
      timeout: 180000,
    });
    if (built.status !== 0)
      return { ran: false, why: "build:components failed — " + ((built.stderr || "").slice(-300)) };
  }
  const res = spawnSync("node", [path.join(REPO, "tools", script)], {
    cwd: REPO,
    encoding: "utf8",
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
function jest(pattern) {
  const res = spawnSync(
    path.join(REPO, "node_modules/.bin/react-scripts"),
    ["test", "--watchAll=false", "--json", "--testPathPattern", pattern],
    { cwd: REPO, env: { ...process.env, CI: "true" }, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 300000 },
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

module.exports = {
  // c1, c3 (the window half), c6 (its second sentence), c18 (the bar's render), c19 — the claim row
  // itself: what it draws, what it marks, what it says it owes, and what the bar reports.
  async claimRow() {
    const run = jest("blocks/Claim\\.test");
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
    const run = jest("blocks/(CmdBlock|claimProof)\\.test");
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
    const run = jest("AgentChat/nudgeSettings\\.test");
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
    const run = jest("blocks/lifecycle\\.test");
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
    const control = jest("blocks/lifecycle\\.test");
    const law = jest("blocks/lifecycleState\\.test");
    const writer = jest("Markdown/attrBag\\.test");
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
    const run = jest("components/boundary\\.test");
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
    const run = jest("components/boundary\\.test");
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
    const run = jest("components/place\\.test");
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
    const run = jest("components/place\\.test");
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
    const run = jest("components/place\\.test");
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
    const r = headlessProof("proof-compile-and-place.mjs");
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
    const run = jest("components/gallery\\.test");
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
    const r = headlessProof("proof-boundary-seal.mjs");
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
    const r = headlessProof("proof-no-framework.mjs");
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
  async loadedRows() {
    const run = jest("organisms/Loaded");
    return {
      suiteProducedResults: (run.tests || 0) > 0,
      failed: run.failed || 0,
      whyNot: run.why || "",

      // ── c-the-rows-show-both-layers ──────────────────────────────────────────────────────────
      // "held beside touched, each reading as loaded with its raw-fact age".
      allThreeVariationsReadTheOneDoorWithTheSameAgent: passed(run, "EVERY VARIATION GETS THE SAME AGENT"),
      ledgerRowReadsAsLoadedWithItsEntryAgeAndRefresh: passed(run, "draws held BESIDE touched, each row reading as loaded with its raw-fact age"),
      ledgerSaysWhatEachHalfIsRatherThanLeavingItToATone: passed(run, "says what each half IS — the same context with opposite failure modes"),
      lifelinesShowsHeldBesideTouchedUnderTheOneSurfaceWord: passed(run, "shows HELD BESIDE TOUCHED under the one surface word"),
      lifelinesPutsTheRawFactsOnScreenAsNumbersAndNotOnlyAsALength: passed(run, "puts the raw facts on screen as NUMBERS"),
      lifelinesDrawsTheRefreshAsAJointAndLeavesAnUnrefreshedRowWithoutOne: passed(run, "marks the REFRESH as a joint inside the span"),
      tenancyStandsBothRegistersUnderTheOneSurfaceWord: passed(run, "stands both registers under the ONE surface word"),
      tenancySaysTheEntryMomentAndTheRedialOnTheRowItself: passed(run, "a single dial is a POINT and a re-dialed one gains a span back to its first touch"),
      // THE CLAIM ASKS FOR A FACT NO RECORD CARRIES — "tokens since". The ledger names that on its
      // face rather than computing one; the other two surfaces render it nowhere and say nothing.
      theOneFactNoRecordCarriesIsNamedRatherThanComputed: passed(run, "names the one fact the claim asks for that no record carries"),

      // ── c-the-cliff-greys-the-cost ───────────────────────────────────────────────────────────
      // The grey, its asymmetry, and the half a tone cannot carry: the grey rows READ AS the list.
      ledgerGreysTheMortalRowsBelowTheRule: passed(run, "rules off the mortal column where the compaction happened, and greys what was below it"),
      ledgerNeverGreysAHeldRowAndAHeldRowHasNoLostFieldToGreyItBy: passed(run, "never greys a held row, and a held row carries no `lost` field to grey it by"),
      ledgerGreyRowsReadAsTheRedialList: passed(run, "THE GREY ROWS READ AS THE RE-DIAL LIST rather than merely being dimmed"),
      lifelinesGreysTheTouchedNotHeldRowsBehindTheCut: passed(run, "GREYS THE TOUCHED-NOT-HELD ROWS BEHIND IT and leaves a re-dialed row lit"),
      lifelinesHeldRowCrossesTheCutAndStaysLit: passed(run, "A HELD ROW CROSSES THE CUT AND STAYS LIT"),
      lifelinesIsolatesTheRedialListWithoutMovingIt: passed(run, "ISOLATES THE RE-DIAL LIST WITHOUT MOVING IT"),
      tenancyRuleFallsExactlyWhereTheGreyingDivides: passed(run, "and the rule falls exactly where the greying divides"),
      tenancyHeldRowCrossesTheRuleAndGreysNothing: passed(run, "a held row crosses the rule, greys nothing, and carries no `lost` field at all"),
      tenancyGreyRowsSayHowToGetEachKindBack: passed(run, "the grey rows say how to get each kind back, which is what makes them a re-dial list"),
      // THE MUTATION THAT WOULD MATTER — greying by comparing an age to the cliff. On that fixture
      // the older row is not lost and the newer one is, so only a surface that COPIES the door's
      // boolean gets it right, and one that derives it gets it exactly backwards.
      greyIsReadOffTheDoorsLostFieldAndNeverOffHowOldARowIs: passed(run, "greys off the door's `lost` field and never off how old a row is"),

      // ── what the compaction COST, present and absent, on each surface ─────────────────────────
      ledgerPrintsTheCostAsThreeNumbersAndATriggerNeverAsTheObject: passed(run, "prints the cost the row now carries as three real numbers and a trigger"),
      ledgerSaysWhichAbsenceAnUncostedRowIsInTheRecordsOwnWords: passed(run, "a row with no token counts says WHICH absence that is in the record's own words"),
      ledgerGenuineZeroCostReadsAsZeroAndNeverAsAnAbsence: passed(run, "a compaction that freed nothing reads as 0 and never as an absence"),
      lifelinesPrintsTheThreeCountsWhenTheRowHasThem: passed(run, "PRINTS THE THREE COUNTS WHEN THE ROW HAS THEM"),
      lifelinesStatesTheTokenCostAsAbsentInTheDoorsOwnWords: passed(run, "STATES THE TOKEN COST AS ABSENT, IN THE DOOR'S OWN WORDS"),
      lifelinesGenuineZeroCostRendersAsANumber: passed(run, "A GENUINE ZERO RENDERS AS A NUMBER"),
      tenancyRendersTheThreeRealNumbersAndNamesTheTrigger: passed(run, "renders the three real numbers, keeps `freed` beside its two inputs, and names the trigger"),
      tenancySaysTheAbsenceIsThisRowsAndNotTheRecords: passed(run, "says the absence is this ROW's and not the record's, in the door's own words"),
      tenancyGenuineZeroCostRendersAsZeroAndNeverAsAbsent: passed(run, "renders an all-zero cost as zero and never as absent"),
      aDoorThatSendsNeitherFieldGetsTheSurfacesOwnSentence: passed(run, "a door that sends neither field still gets our own sentence"),

      // ── c-no-score-before-data — THE NEGATIVE, asserted on all three and never left to a comment ─
      // A colour ramp is a score with the number taken off, so each surface owes two things: no
      // judgment WORD anywhere, and nothing that age alone can change except a position.
      ledgerShowsNoDerivedStalenessScoreNotAWordNotAGradeNotAClass: passed(run, "never shows a derived staleness score — not a word, not a grade, not a class keyed to age"),
      ledgerDrawsTwoRowsOfVeryDifferentAgesIdentically: passed(run, "draws two rows of very different ages identically when they are on the same side of the rule"),
      lifelinesLetsNoJudgmentWordReachAnyRowOpenedOrClosed: passed(run, "NEVER SHOWS A DERIVED STALENESS SCORE — no judgment word reaches any row"),
      lifelinesShapeCarriesNoFieldFactOrFlagThatJudgesARow: passed(run, "carries NO field, fact or flag that judges a row"),
      tenancyPlacesNoRowOnACurve: passed(run, "nothing in the rendered surface places a row on a curve"),
      tenancyToneNeverMovesWhenTheAgeMoves: passed(run, "tone is carried by the record and by `open`, and never moves when the age moves"),
      tenancySourceNamesNoScoreNoThresholdAndNoCurve: passed(run, "names no score, no threshold and no curve anywhere in its code"),
      anOpenedRecordPrintsTheDoorsKeysAndCarriesNoScoreKey: passed(run, "the detail prints the row object's own keys, so a field the door gains cannot be quietly dropped"),

      cases: run.tests || 0,
    };
  },
};
