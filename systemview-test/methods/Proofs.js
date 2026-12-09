// systemview-test/methods/Proofs.js — THE LIVING SPECS for RFC-075's claims.
//
// A claim's proof can be a screenshot or a `:::cmd`, and both are review facilitation: they help a
// human confirm, once, and then they rot quietly. A LIVING SPEC is the other obligation — a defence
// that rides the change loop, so breaking a claim's contract next month goes red in front of
// whoever broke it rather than six weeks later in front of nobody. RFC-075 invented the doctrine
// and carried fourteen `:::cmd`s and zero specs; this file is the repair.
//
// WHAT THESE ASSERT. The law, wherever the law is what the claim claims: "absence reads
// behavioural", not "there are twenty claims". Numbers appear in two honest places — inside a
// FIXTURE this file wrote (a four-claim document must count 4), and `owed`, asserted to be ZERO,
// which is the document defending itself. A number about a document that can drift is reported,
// never asserted; where one is asserted anyway it says why, in its own comment.
//
// REACHING `src/` FROM NODE. The authoritative claims module is ES-module source consumed by the
// browser bundle, and a spec that re-implemented its rules would prove only that two copies agree.
// So the real file is read off disk and transformed to CommonJS with the babel plugin the build
// already depends on. Consequences, both wanted: the spec exercises the SAME source the window
// runs, and if that file grows an import this loader cannot resolve, the spec goes RED instead of
// quietly testing a stale copy.
const fs = require("fs");
const path = require("path");

const REPO = path.resolve(__dirname, "..", "..");
const AUTOBOT = path.join(path.dirname(REPO), "..", "autobot");
const read = (p) => fs.readFileSync(p, "utf8");

// RELATIVE IMPORTS RESOLVE THROUGH THIS LOADER; packages go to the real `require`. A module that
// cannot be loaded at all (a browser-only dependency, a stylesheet) becomes an empty stub AND IS
// NAMED in `stubbed` — a spec that silently stubbed half a module would be asserting against
// scaffolding, so the list is part of every answer that uses one.
function loadEsm(relative, stubbed = []) {
  const abs = path.isAbsolute(relative) ? relative : path.join(REPO, relative);
  const { transformSync } = require("@babel/core");
  const { code } = transformSync(read(abs), {
    babelrc: false,
    configFile: false,
    filename: abs,
    // JSX TOO, so a module that holds both pure rules and a component is reachable. The component
    // is never rendered here — transforming it is only what makes the file parse, so the pure
    // exports beside it can be exercised from the REAL file instead of a copy.
    plugins: [
      require.resolve("@babel/plugin-transform-modules-commonjs"),
      [require.resolve("@babel/plugin-transform-react-jsx"), { runtime: "automatic" }],
    ],
  });
  const here = path.dirname(abs);
  const localRequire = (spec) => {
    if (!spec.startsWith(".")) return require(spec);
    const base = path.resolve(here, spec);
    for (const candidate of [base, `${base}.js`, `${base}.jsx`, path.join(base, "index.js")]) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        try {
          return loadEsm(candidate, stubbed);
        } catch (err) {
          // THE FILE, then the reason — truncating the message used to cut the path mid-filename,
          // so even a named stub did not name what got stubbed.
          stubbed.push(`${path.relative(REPO, candidate)}: ${String(err.message).split("\n")[0].slice(0, 120)}`);
          return {};
        }
      }
    }
    stubbed.push(spec);
    return {};
  };
  const module = { exports: {} };
  // eslint-disable-next-line no-new-func
  new Function("exports", "require", "module", "__filename", "__dirname", code)(
    module.exports,
    localRequire,
    module,
    abs,
    here,
  );
  return module.exports;
}

// AND THE STUB IS A THROW HERE, not a note nobody reads. `claims.js` is a pure module by design
// (its own header says so), so anything it cannot resolve means this spec would be exercising
// scaffolding instead of the window's rules — measured: a module importing a stylesheet loaded
// GREEN with the stub recorded in an array the caller threw away. Nine specs read this module;
// they all go red together now, which is what the loader's promise was always supposed to mean.
const claimsModule = () => {
  const stubbed = [];
  const mod = loadEsm("src/atoms/Markdown/claims.js", stubbed);
  if (stubbed.length)
    throw new Error(
      `claims.js grew a dependency this spec cannot load (${stubbed.join("; ")}) — refusing to ` +
        `assert against a partly-stubbed module`,
    );
  return mod;
};

// A skill on disk. Named rather than inlined because five specs read one, and a missing skill must
// read as `theSkillWasFound: false` rather than as every other field quietly going false.
const skillText = (name) => {
  try {
    return read(path.join(process.env.HOME, ".claude/skills", name, "SKILL.md"));
  } catch {
    return "";
  }
};

// Is this folder inside a corpus that indexes markdown? A chapter nothing indexes answers nobody.
const corpusCovers = (relFolder) => {
  try {
    const corpora = JSON.parse(read(path.join(process.env.HOME, ".autobot/corpora.json")));
    return corpora.some(
      (c) => path.resolve(REPO, relFolder).startsWith(path.resolve(c.root || "")) && /md/.test(c.glob || ""),
    );
  } catch {
    return false;
  }
};

// A document, written the way the window writes one. Indented nowhere — a claim line is matched
// from the start of its line, so a fixture that pretty-prints itself tests something else.
const doc = (...lines) => lines.join("\n");

module.exports = {
  // c16 — A CLAIM DECLARES ITS KIND, and SILENCE READS CONTRACTUAL, the strict side (the three-kind
  // model: claimKinds.js DEFAULT_KIND). The written word declares DOWN — experiential exempts the
  // spec, behavioural owes a cmd-or-above but is not DEFENDED — and only the experiential spellings
  // excuse a claim from owing a defence; every unrecognised value reads the strictest default.
  async claimKind() {
    const { normalizeKind, parseClaims } = claimsModule();
    const exempt = ["experiential", "experience", "judgment", "judgement"];
    const marked = (attrs) => parseClaims(`::claim[a statement]{${attrs}}`)[0] || {};
    return {
      absenceReadsContractual: normalizeKind(undefined) === "contractual" && normalizeKind("") === "contractual",
      fourSpellingsExempt: exempt.every((s) => normalizeKind(s) === "experiential"),
      caseAndSpaceTolerated: normalizeKind("  Experiential ") === "experiential",
      // The failure this guards: a typo buying an exemption. `kind=experential` must NOT — it falls
      // to the strict default (contractual) like every other unrecognised word.
      everyOtherValueReadsContractual: ["vibes", "experential", "judgemental", "spec", "0"].every(
        (s) => normalizeKind(s) === "contractual",
      ),
      kindIsReadOffTheLine: marked("id=c1 kind=experiential").kind === "experiential",
      unwrittenKindOnALineIsContractual: marked("id=c1").kind === "contractual",
      // OWED is the consequence of the declaration, and ONLY THE DEFENDED KIND can be owed: a
      // contractual claim marked met with no test/run in its fold is a commitment the change loop
      // defends nobody on. A behavioural claim is never owed (a cmd is its own proof, not a defence
      // the loop re-runs); an experiential one never is either.
      markedContractualWithNoSpecIsOwed: marked("id=c1 state=met by=you note=x").owed === true,
      markedBehavioralIsNotOwed: marked("id=c1 kind=behavioral state=met by=you note=x").owed === false,
      markedExperientialIsNeverOwed: marked("id=c1 kind=experiential state=met by=you note=x").owed === false,
      unmarkedContractualIsNotYetOwed: marked("id=c1").owed === false,
    };
  },

  // c17 — WHAT COUNTS AS CARRYING A SPEC: `::test` or `:::run` in the fold, and nothing else. A
  // `:::cmd` is excluded on purpose (a cmd running the suite and a cmd running grep are
  // indistinguishable at parse level), and a FENCED example of a spec block cannot fake one.
  async specDetection() {
    const { parseClaims } = claimsModule();
    const one = (...body) => parseClaims(doc(":::claim[s]{id=c1}", ...body, ":::"))[0] || {};
    const fencedExample = parseClaims(
      doc(":::claim[s]{id=c1}", "```markdown", "::test{Test.Proofs.claimKind}", "```", ":::"),
    )[0] || {};
    // The nesting case: a claim holding a `::::`-fenced child still finds its own close, because
    // normalizeFences guarantees the outer fence is longer than every inner one.
    const nested = parseClaims(
      doc("::::claim[s]{id=c1}", ":::cmd", "echo hi", ":::", "::test{Test.Proofs.claimKind}", "::::"),
    )[0] || {};
    return {
      testCountsAsSpec: one("::test{Test.Proofs.claimKind}").hasSpec === true,
      runCountsAsSpec: one(":::run", "steps", ":::").hasSpec === true,
      cmdDoesNot: one(":::cmd", "yarn test", ":::").hasSpec === false,
      proseDoesNot: one("Look at the bar at the top of this document.").hasSpec === false,
      fencedExampleCannotFakeOne: fencedExample.hasSpec === false,
      leafCarriesNoSpecByConstruction: parseClaims("::claim[s]{id=c1}")[0].hasSpec === false,
      foundPastALongerInnerFence: nested.hasSpec === true,
    };
  },

  // c18 — THE BAR'S THIRD AXIS, under the three-kind model: `spec'd` is a fraction of the
  // CONTRACTUAL claims — the only kind that promised the change loop a defence — so an experiential
  // (or behavioural) claim is not a shortfall against a promise it never made. MET requires the proof
  // the claim's kind owes INSIDE it ("marked is not met", blocks.cjs metClaims / claims.js). The
  // three silent claims below read CONTRACTUAL now (the strict default moved from behavioural); the
  // claim and this method both adapt to the decided law.
  async barAxes() {
    const { claimsOf } = claimsModule();
    const d = doc(
      ":::claim[spec'd and met]{id=c1 state=met by=you note=x}",
      "::test{Test.Proofs.claimKind}",
      ":::",
      "::claim[met, nothing behind it]{id=c2 state=met by=you note=x}",
      "::claim[by eye]{id=c3 kind=experiential state=met by=you note=x}",
      "::claim[nobody looked]{id=c4}",
    );
    const bar = claimsOf(d);
    return {
      totalCountsEveryClaim: bar.total === 4,
      // c1 is marked AND carries its owed spec → met. c2 is marked with nothing inside → NOT met.
      // c3 is experiential and marked but carries no evidence at all — exempt from the SPEC
      // obligation, still owed *something shown*.
      metIsMarkedPlusProof: bar.met === 1,
      uncheckedIsTheRemainder: bar.unchecked === 1,
      // The three silent claims read CONTRACTUAL (the strict default); only c3 is exempt. The exempt
      // kind is counted apart, never folded into the defended denominator.
      contractualExcludesTheExempt: bar.contractual === 3 && bar.experiential === 1,
      // 1 of the 3 contractual claims carries a spec — specd is asked of the DEFENDED kind alone.
      specdDenominatorIsContractual: bar.specd === 1,
      // only c2: marked, contractual, nothing in its fold. c4 is unmarked, c3 is exempt.
      owedIsMarkedContractualWithoutASpec: bar.owed === 1,
    };
  },

  // c8, AS RFC-076 LEFT IT. The original claim said met counts marks and "ignores proofs
  // entirely" — the second half died by decision ("marked is not met": met requires the proof the
  // kind owes, inside the claim). What SURVIVES of c8 is real and still asserted here: RUNNING a
  // proof moves nothing (presence is checked, never exit codes — no mark automation), and the mark
  // is still the only human word in the count.
  async countsMarksNotProofs() {
    const { claimsOf } = claimsModule();
    // kind=behavioral, because a `:::cmd` is BEHAVIOURAL's proof — the contractual default no longer
    // accepts a cmd (three-kind model), so a silent claim with only a cmd would read unproved. The
    // point of this spec is kind-agnostic (a mark plus its OWED proof is met; a bare mark is not),
    // and declaring the kind the cmd actually defends keeps the fixture honest about that.
    const proofed = claimsOf(
      doc(":::claim[a]{id=c1 kind=behavioral state=met by=you note=x}", ":::cmd", "echo proof", ":::", ":::"),
    );
    const bare = claimsOf("::claim[a]{id=c1 state=met by=you note=x}");
    return {
      // the decided law: same mark, different folds — different met.
      proofedMarkIsMet: proofed.met === 1,
      bareMarkIsNotMet: bare.met === 0,
      // the surviving half of c8: nothing but the WORD was consulted for the mark itself —
      // an unmarked claim with a VALID proof inside (behavioural, so the cmd defends it) is still not met.
      proofAloneIsNotMet: claimsOf(doc(":::claim[a]{id=c1 kind=behavioral}", ":::cmd", "echo proof", ":::", ":::")).met === 0,
      sameTotal: proofed.total === bare.total && proofed.total === 1,
      // THERE WAS A THIRD FIELD HERE AND IT WAS A STRAWMAN: `!keys.includes("proofed")`. The object
      // it inspected carries `specd` AND `owed` — two proof-derived columns — so the field asserted
      // the opposite of what the code contains and passed on a name nobody ever used. The two
      // counts above are c8, honestly: identical marks count identically.
    };
  },

  // c4 — THE RETROFIT. A leaf grows its container form in place: the statement and any existing
  // mark survive verbatim, the fence lands under an empty body, and a line that is already a
  // container (or holds no claim) is a no-op rather than a mangle.
  async growProof() {
    const { growProof, parseClaims } = claimsModule();
    const line = "::claim[the statement → what should happen]{id=c9 state=met by=you note=\"kept\"}";
    const before = doc("# doc", line, "after");
    const after = growProof(before, 2);
    const grown = parseClaims(after)[0] || {};
    const original = parseClaims(before)[0] || {};
    const container = doc(":::claim[s]{id=c1}", "body", ":::");
    return {
      leafBecomesContainer: /^:::claim\[/.test(after.split("\n")[1]),
      statementSurvivesVerbatim: grown.statement === original.statement,
      markSurvivesVerbatim:
        grown.state === original.state && grown.by === original.by && grown.note === original.note,
      bodyIsEmptyAndFenced: after.split("\n")[2] === "" && after.split("\n")[3] === ":::",
      whatFollowedIsStillThere: after.split("\n")[4] === "after",
      aContainerIsANoOp: growProof(container, 1) === null,
      aNonClaimIsANoOp: growProof(doc("# doc", "prose"), 2) === null,
      offTheEndIsANoOp: growProof(before, 99) === null,
    };
  },

  // RFC-075 DEFENDS ITSELF — the one assertion about this document's own numbers, and the only one
  // worth making: **nothing is owed**. Every behavioural claim that carries a mark carries a spec
  // the change loop runs. Add a marked behavioural claim with nothing in its fold and this goes red
  // with that claim's id in the failure, which is precisely the hole §1.5 was written about.
  async rfc075OwesNothing() {
    const { claimsOf } = claimsModule();
    const src = read(path.join(REPO, "RFCs/RFC-075-a-claim-carries-its-proof.md"));
    const bar = claimsOf(src);
    // AND THE SPECS IT POINTS AT HAVE TO EXIST. `hasSpec` is purely structural — a line matching
    // `::test` inside a fold — so `21/21 spec'd` and `owed: 0` are reachable with twenty-one
    // FABRICATED namespaces, and this document's own headline self-defence would still read green.
    // That is the sharpest hole a reviewer found in this file. So: every namespace the document
    // names must resolve to a saved spec on disk, and the misses are named.
    const refs = [...src.matchAll(/^::test\[([^\]]+)\]/gm)].map((m) => m[1].trim());
    const unresolved = [...new Set(refs)].filter((ref) => {
      const [serviceId, moduleName, methodName] = ref.split(":")[0].split(".");
      if (!serviceId || !moduleName || !methodName) return true;
      return !fs.existsSync(path.join(REPO, "systemview-test/specs/tests", `${moduleName}.${methodName}.json`));
    });
    return {
      everySpecItNamesResolves: unresolved.length === 0,
      unresolved,
      specsNamed: [...new Set(refs)].length,
      theDocumentHasClaims: bar.total > 0,
      owedIsZero: bar.owed === 0,
      // named, so a red says WHICH claim lost its defence rather than only that one did
      owing: bar.claims.filter((c) => c.owed).map((c) => c.id || `#${c.n}`),
      // reported, never asserted: these move with the walk and an assertion on them would be a
      // spec that fails for being honest.
      total: bar.total,
      met: bar.met,
      unmet: bar.unmet,
      specd: bar.specd,
      behavioral: bar.behavioral,
    };
  },

  // c5, the live half — THE TRAIL READS THE REGISTRY, and this document has a row in it. The render
  // law is pinned by the jest suite (Window.lifecycleTrail); what that suite mocks is the registry,
  // so this is the other half: the real row exists, and the station the REAL `stateOf` derives from
  // it is one of the kind's own stations. Delete the row and this goes red; rename a station and it
  // goes red; neither is reachable from a mocked suite.
  async registryLightsThisDocument() {
    const stubbed = [];
    const { stateOf, TRAILS } = loadEsm("src/atoms/Markdown/blocks/lifecycle.js", stubbed);
    const registry = require(path.join(AUTOBOT, "electron/markdown/registry.cjs"));
    const row = (registry.list() || []).find((r) => r.id === "RFC-075") || registry.get("RFC-075");
    const station = row ? stateOf(row.kind, row) : "";
    return {
      theRowExists: !!row,
      itIsAnRfc: !!row && row.kind === "rfc",
      itPointsAtThisFile: !!row && /RFC-075-a-claim-carries-its-proof\.md$/.test(String(row.path || "")),
      // the state is DERIVED by the shell's parse — the row carries the verdict the approval block holds
      itsStateCameFromTheParse: !!row && !!(row.state && row.state.parsed),
      theDerivedStationIsOneOfTheKinds: TRAILS.rfc.includes(station),
      station,
      stubbed,
    };
  },


  // c1, SECOND SENTENCE — "every leaf claim in RFC-073 and RFC-074 renders exactly as it did
  // before; no row changed." The note excused this as a whole-document render nobody can assert,
  // and a reviewer called the excuse a convenience: the RENDER cannot be asserted here, but the
  // thing that would actually break can. The container form changed the claim REGEX, so the
  // failure mode is a leaf that stops parsing, loses its statement, or starts reading as a
  // container. That is one parse over both documents.
  // c1's SECOND half — the 61 proofless claims in the other two RFCs still parse as claims.
  //
  // THIS METHOD DECIDES NOTHING. It used to hand back three booleans it had computed itself
  // (`thereAreStillLeaves`, `everyLeafKeepsItsStatementAndCarriesNoSpec`, and a parse flag), which
  // is the wrapper grading its own homework — the spec file asserted `true` three times and a
  // reader learned nothing. Now it returns the DATA: how many leaves, which files went missing,
  // which leaves came back broken. The numbers and the emptiness are asserted out in the spec,
  // where whoever reads the document can see them.
  //
  // And the count is HARD-CODED out there on purpose. Grow a claim in either document and the spec
  // goes red until somebody ups the number — that is a living spec doing its job, not a fragility
  // to engineer around.
  async leavesInTheOtherRfcsStillParse() {
    const { parseClaims } = claimsModule();
    const missing = [];
    let leaves = 0;
    const broken = [];
    for (const file of [
      "RFCs/RFC-073-a-document-state-lives-in-the-system.md",
      "RFCs/RFC-074-karaoke.md",
    ]) {
      let src = "";
      try {
        src = read(path.join(REPO, file));
      } catch {
        missing.push(file);
        continue;
      }
      const lines = src.split("\n");
      for (const c of parseClaims(src)) {
        const line = lines[c.line - 1] || "";
        const fence = ((/^\s*(:+)/.exec(line) || [, ""])[1] || "").length;
        if (fence !== 2) continue; // a grown container is not a leaf
        leaves += 1;
        // a leaf must keep its statement, carry no spec by construction, and still be numbered
        if (!c.statement || c.hasSpec || !c.n) broken.push(`${file}#${c.id || c.n}`);
      }
    }
    return { leavesFound: leaves, missing, broken };
  },

  // c6, HALF ONE — A PROOF ANNOUNCES NOTHING. Read what this asserts precisely, because the first
  // version of it overreached: the FIRING table governs what a block ANNOUNCES to a document's
  // audience, so the absence of the result blocks from it proves no proof run reaches anybody's
  // feed — it does NOT prove no write happens. The no-write half is asserted where a write would
  // come from: `Window.liveCmdInTheFold.runningAProofWritesNothing` runs a proof to its exit, pass
  // and fail, with a write door in scope and watches the door stay unused. Two halves, two specs,
  // and this comment exists because collapsing them was a non-sequitur a reviewer had to catch.
  async resultBlocksNeverAnnounce() {
    const blocks = require(path.join(AUTOBOT, "electron/markdown/blocks.cjs"));
    const table = blocks.FIRING || blocks.firing || {};
    const kinds = Object.keys(table);
    // FOUR, in the file's own vocabulary — `branch` was missing from this list, which is the kind
    // of omission that makes a spec quietly narrower than the thing it defends.
    const resultBlocks = ["cmd", "run", "test", "branch"];
    return {
      theFiringTableWasFound: kinds.length > 0,
      noResultBlockFires: resultBlocks.every((k) => !kinds.includes(k)),
      // the mark path IS in the table — so the absence above is a decision, not an empty table
      claimStillFires: kinds.includes("claim"),
      firingKinds: kinds,
    };
  },

  // c7 — NOTHING RUNS A PROOF BUT A PRESS. No scheduler, no watcher, no runner in the document
  // machinery: a proof is a button, and a document that re-ran itself would be a document that
  // marks itself.
  async noProofRunner() {
    const dir = path.join(AUTOBOT, "electron/markdown");
    const files = fs.readdirSync(dir).filter((f) => /\.(c?js)$/.test(f));
    // EVERY WAY SOMETHING RE-RUNS ITSELF, not two spellings. The first version looked for
    // `setInterval(` and `fs.watch(` only, so a poll written with setTimeout, a destructured
    // `watch()`, `watchFile` or a file-watching library would all have read as "none".
    const SCHEDULERS = /setInterval\s*\(|setTimeout\s*\(|fs\.watch(?:File)?\s*\(|\bwatch\s*\(|chokidar|cron/;
    const hits = [];
    const scanned = [...files.map((f) => path.join(dir, f)), path.join(AUTOBOT, "electron/apps/documentUpdate.cjs")];
    for (const f of scanned) {
      const src = read(f);
      if (SCHEDULERS.test(src)) hits.push(path.relative(AUTOBOT, f));
    }
    return {
      filesScanned: scanned.length,
      noSchedulerOrWatcher: hits.length === 0,
      hits,
    };
  },

  // c14b — THE COUNT NEVER STOPS THE NUDGING, and this is the claim that went FALSE under a mark
  // nobody was asking about. It is asserted against the real selector now: past the cap the cycle
  // wraps and still nudges, and the ONLY excuse is a declared abandonment WITH a report attached —
  // either half alone is no excuse at all.
  async nudgeNeverGivesUp() {
    const nudge = require(path.join(AUTOBOT, "electron/agents/nudge.cjs"));
    const cfg = { giveUpAfter: 3, cooldownMin: 1, idleMin: 1 };
    // THE RECORD'S REAL SHAPES, and getting them wrong is how a fixture goes vacuously green: the
    // count lives at `nudges.count` (a bare number reads as zero, so every cycle looked like the
    // first), the declaration at `status.text`, and the progress line off `done/total/active`.
    const run = (n, extra = {}) => ({
      id: "r1",
      source: "skill:x",
      done: 1,
      total: 2,
      active: "a",
      nudges: { count: n },
      ...extra,
    });
    const at = (n) => nudge.cycleOf(run(n), cfg);
    const excused = (text, attachments) =>
      nudge.excusedOf(run(9, { status: { text, by: "systemview-test" }, attachments }));
    return {
      firstIsOneOfThree: at(0).nth === 1 && at(0).of === 3 && at(0).finalNotice === false,
      thirdIsTheFinalNotice: at(2).finalNotice === true,
      // the wrap: past the cap it is notice 1 of 3 again, never a stop
      pastTheCapItWraps: at(3).nth === 1 && at(3).finalNotice === false,
      everyCycleReachesAFinalNotice: [2, 5, 8, 11].every((n) => at(n).finalNotice === true),
      // and the text names the exit only there — an ordinary nudge never mentions the report
      ordinaryNudgeNeverMentionsTheExit: !/abandon/i.test(nudge.nudgeText(run(0), cfg)),
      finalNoticeNamesReportAndAbandoned: /report/i.test(nudge.nudgeText(run(2), cfg)) &&
        /abandon/i.test(nudge.nudgeText(run(2), cfg)),
      // THE ONLY EXCUSE, and it takes both halves
      bothHalvesExcuse: excused("abandoned — blocked on his review", [{ kind: "report", ref: "r" }]) === true,
      theWordAloneIsNoExcuse: excused("abandoned — ran out of road", []) === false,
      theReportAloneIsNoExcuse: excused("waiting on a rebase", [{ kind: "report", ref: "r" }]) === false,
      anotherAttachmentIsNoExcuse:
        excused("abandoned — see the branch", [{ kind: "branch", ref: "lane/x" }]) === false,
      // AND THE SELECTOR, not just the label. Everything above is `cycleOf`, which is arithmetic on
      // a count and structurally cannot see a stop — so all ten fields would stay green if somebody
      // put `if (count >= giveUpAfter) return false` back into the candidate filter tomorrow. The
      // claim's replacement law lives in `pickNudge`; this is the field that would go red.
      pickedAgainLongPastTheCap: (() => {
        const settings = nudge.normalizeSettings({ on: true, idleMin: 20, cooldownMin: 30, giveUpAfter: 3 });
        const stale = {
          id: "r9",
          source: "skill:x",
          session: "systemview-test",
          done: 1,
          total: 2,
          active: "a",
          nudges: { count: 9 },
        };
        const got = nudge.pickNudge({ runs: [stale], session: "systemview-test", now: 1793000000000, quietMin: 30, settings });
        return !!got && got.nth === 1 && got.finalNotice === false;
      })(),
      // the one boundary the claim's words do not state: the knob at ZERO is the feature off, and
      // that IS a stop. Said here so "the count never stops the nudging" has its edge written down.
      zeroIsTheFeatureOffNotACap: (() => {
        const off = nudge.normalizeSettings({ on: true, idleMin: 20, cooldownMin: 30, giveUpAfter: 0 });
        return nudge.pickNudge({
          runs: [{ id: "r9", source: "skill:x", session: "s", done: 1, total: 2, nudges: { count: 0 } }],
          session: "s",
          now: 1793000000000,
          quietMin: 30,
          settings: off,
        }) === null;
      })(),
    };
  },

  // c3 — A CONTAINER CLAIM MARKS AND ANNOUNCES EXACTLY LIKE A LEAF. One table entry, one write
  // path: the mark lands on the OPENING line (never in the proof body), and the fire reads the
  // state off that same line. Asserted through the host's own parse → fires → write chain, so a
  // second code path for containers breaks this rather than passing quietly.
  async claimFiresOffItsOpeningLine() {
    const { parse } = require(path.join(AUTOBOT, "electron/markdown/parse.cjs"));
    const { firesOf } = require(path.join(AUTOBOT, "electron/markdown/fires.cjs"));
    const { setAttr } = require(path.join(AUTOBOT, "electron/markdown/write.cjs"));
    const src = (attrs) =>
      doc(
        "::members{who=you|systemview-test}",
        "",
        `:::claim[the statement → what should happen]{${attrs}}`,
        ":::cmd",
        "echo the proof",
        ":::",
        ":::",
      );
    const firesFor = async (attrs) => firesOf(await parse(src(attrs)), src(attrs));
    const met = await firesFor("id=c3 state=met");
    const unmet = await firesFor("id=c3 state=unmet");
    const unmarked = await firesFor("id=c3");
    const covered = await firesFor("id=c3 state=met told=you|systemview-test");
    // the write half: the mark goes on line 3 — the opening line — and the body is untouched
    const written = setAttr(src("id=c3"), 3, { state: "met", by: "you", at: 1793 });
    const lines = String(written || "").split("\n");
    return {
      aMarkedContainerFires: met.length === 1,
      summaryIsTheClaimAndItsState: met.length === 1 && met[0].summary === "c3 met — the statement → what should happen",
      unmetAnnouncesAsNotMet: unmet.length === 1 && /c3 not met —/.test(unmet[0].summary),
      audienceIsTheDocumentsMembers:
        met.length === 1 && met[0].audience.join("|") === "you|systemview-test",
      uncheckedNeverFires: unmarked.length === 0,
      aCoveredBlockIsSilence: covered.length === 0,
      markLandsOnTheOpeningLine: /^:::claim\[.*state=met/.test(lines[2] || ""),
      theProofBodyIsUntouched: lines[3] === ":::cmd" && lines[4] === "echo the proof",
    };
  },

  // G-53 — A NOTE CARRYING A BRACE DOES NOT COST THE CLAIM ITS REGISTRATION. The bag CONTENTS were
  // tokenized, but FINDING the bag used `/\{([^}]*)\}\s*$/`, which cannot cross a `}` — so a braced
  // note failed the match and the NEXT write appended a second bag (`…note="…}…"}{told=x}`), after
  // which the line parses to the last bag alone: the claim loses its id and state, and a
  // countersignature lands in the orphan. Asserted on BOTH writers — the window's own
  // setDirectiveAttr (the real ESM source, via loadEsm) and the platform write.cjs (the agent's
  // door) — then the host's own parse confirms the line still reads as ONE claim with its id and
  // state intact. The finder lives once, in the shared docHash tokenizer; this exercises both
  // callers of it through the full write→parse chain.
  async bracedNoteKeepsItsClaim() {
    const stubbed = [];
    const { setDirectiveAttr } = loadEsm("src/atoms/Markdown/attrBag.js", stubbed);
    // the finder's real home is the shared tokenizer (plain CommonJS) — the writer imports it thence
    const { findAttrBag } = require(path.join(REPO, "src/shared/docHash.js"));
    const { setAttr } = require(path.join(AUTOBOT, "electron/markdown/write.cjs"));
    const { parse } = require(path.join(AUTOBOT, "electron/markdown/parse.cjs"));
    // the live shape G-53 was measured on: a claim whose note legitimately quotes a brace
    const line = '::claim[a statement]{id=c1 state=met note="missing = |abandoned with {atts}|"}';
    const renderer = setDirectiveAttr(line, 1, "told", "systemview"); // the window writer
    const platform = setAttr(line, 1, { told: "systemview" }); // the platform / agent's-door writer
    const claimsIn = async (src) => (await parse(src)).filter((b) => b.name === "claim");
    const rClaims = await claimsIn(renderer);
    const pClaims = await claimsIn(platform);
    const bag = findAttrBag(line);
    return {
      stubbed: stubbed.join("; "), // must be empty — a partly-stubbed attrBag would assert nothing
      // the finder locates the real trailing bag ACROSS the braced note (the character class could not)
      theFinderCrossesTheBraceInTheNote: !!bag && bag.inner.includes("{atts}") && bag.inner.endsWith('|"'),
      theRetiredRegexFoundNothingHere: line.match(/\{([^}]*)\}\s*$/) === null,
      // the window writer extends the one bag and the claim survives, its mark readable
      rendererKeepsExactlyOneBag: !/\}\s*\{/.test(renderer || ""),
      rendererClaimStillRegisters: rClaims.length === 1 && rClaims[0].attrs.id === "c1" && rClaims[0].attrs.state === "met",
      rendererMarkLanded: rClaims.length === 1 && rClaims[0].attrs.told === "systemview",
      // the platform writer (an agent's mark, a countersignature) does the same — no orphan bag
      platformKeepsExactlyOneBag: !/\}\s*\{/.test(platform || ""),
      platformClaimStillRegisters: pClaims.length === 1 && pClaims[0].attrs.id === "c1" && pClaims[0].attrs.told === "systemview",
    };
  },

  // c14 — AN IDLE AGENT IS NUDGED BACK TO ITS OPEN RUN, and the message carries the three things
  // that make it actionable: the source, the item left active, and how far the run got. Asserted
  // against the real selector with settings handed in, so no disk and no clock are involved.
  async nudgeSelectsAndNames() {
    const nudge = require(path.join(AUTOBOT, "electron/agents/nudge.cjs"));
    // NORMALIZED, as the selector receives them. A hand-built settings object is missing the knobs
    // the selector reads (`sources` first of all) — and a partial one made this throw rather than
    // answer, which is the honest failure: the contract is "normalized settings", not "an object".
    const settings = nudge.normalizeSettings({ on: true, idleMin: 20, cooldownMin: 30, giveUpAfter: 3 });
    const now = 1793000000000;
    const open = {
      id: "r1",
      source: "skill:rfc-execution",
      session: "systemview-test",
      done: 4,
      total: 6,
      active: "walk the claims",
      items: [{ text: "walk the claims", state: "active" }],
      at: now - 60 * 60 * 1000,
    };
    const pick = (runs, over = {}) =>
      nudge.pickNudge({ runs, session: "systemview-test", now, quietMin: 30, settings, ...over });
    const picked = pick([{ ...open }]);
    const text = picked ? picked.text : "";
    return {
      anOpenRunIsSelected: !!picked,
      itNamesTheSource: /skill:rfc-execution/.test(text),
      itNamesTheItemLeftActive: /walk the claims/.test(text),
      itNamesHowFarTheRunGot: /4\/6/.test(text),
      itSaysItIsNotFromTheHuman: /not the human/i.test(text),
      itCarriesTheMantra: /WORK TO COMPLETION/.test(text),
      aClosedRunIsNeverSelected: pick([{ ...open, done: 6, items: [{ text: "a", state: "done" }], closed: true }]) === null,
      quietBelowTheFloorIsNeverSelected: pick([{ ...open }], { quietMin: 1 }) === null,
      theKnobOffMeansOff: pick([{ ...open }], { settings: { ...settings, on: false } }) === null,
      // THE SECOND HALF OF THE STATEMENT — "the count lives on the run record and MOVEMENT RESETS
      // IT" — which the first version of this spec never touched. Run against a scratch worklists
      // directory: a spec that wrote a probe run into his live store would be a spec that edits
      // what the surface he is reading says.
      ...(() => {
        const os = require("os");
        const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "worklist-spec-"));
        const was = process.env.AUTOBOT_WORKLISTS_DIR;
        const abs = path.join(AUTOBOT, "electron/agents/worklist.cjs");
        try {
          process.env.AUTOBOT_WORKLISTS_DIR = scratch;
          delete require.cache[require.resolve(abs)]; // DIR is read at module load
          const W = require(abs);
          const id = W.newRunId();
          W.writeRun(id, "systemview-test", [{ text: "a", state: "active" }], "skill:spec-probe");
          const owner = `run:${id}`;
          W.markNudged(owner, { ts: 1793000000000 });
          const file = path.join(W.DIR, `run-${id}.json`);
          const afterNudge = JSON.parse(read(file));
          W.write(owner, [{ text: "a", state: "done" }], "skill:spec-probe"); // the movement
          const afterMove = JSON.parse(read(file));
          return {
            theCountLivesOnTheRunRecord: !!(afterNudge.nudges && afterNudge.nudges.count === 1),
            movementResetsTheCount: !afterMove.nudges,
          };
        } catch (err) {
          return { theCountLivesOnTheRunRecord: false, movementResetsTheCount: false, worklistProbeError: String(err.message).slice(0, 160) };
        } finally {
          if (was === undefined) delete process.env.AUTOBOT_WORKLISTS_DIR;
          else process.env.AUTOBOT_WORKLISTS_DIR = was;
          try { delete require.cache[require.resolve(abs)]; } catch {}
          try { fs.rmSync(scratch, { recursive: true, force: true }); } catch {}
        }
      })(),
    };
  },

  // c15 — THE COG'S DOOR. Two halves: the knobs' contract (what the cog writes through — defaults
  // with no file at all, a round-trip that reads back what was written) and the door itself being
  // registered in the shell, so the cog renders knobs instead of "no nudge door yet".
  //
  // The round-trip runs against a SCRATCH file. A spec that read his live `nudge.json` would be a
  // spec that edits the thing it is measuring — and one that wrote to it would change how his own
  // sessions get nudged, from a test.
  async nudgeSettingsDoor() {
    const nudge = require(path.join(AUTOBOT, "electron/agents/nudge.cjs"));
    const scratch = path.join(require("os").tmpdir(), `nudge-spec-${Date.now()}.json`);
    const was = process.env.AUTOBOT_NUDGE_FILE;
    const d = nudge.normalizeSettings({});
    let roundTripped = false;
    let defaultsWithNoFile = false;
    try {
      process.env.AUTOBOT_NUDGE_FILE = scratch;
      defaultsWithNoFile = nudge.readSettings().idleMin === nudge.DEFAULTS.idleMin;
      nudge.writeSettings({ idleMin: 7, cooldownMin: 11, giveUpAfter: 2, on: true });
      const back = nudge.readSettings();
      roundTripped = back.idleMin === 7 && back.cooldownMin === 11 && back.giveUpAfter === 2;
    } finally {
      if (was === undefined) delete process.env.AUTOBOT_NUDGE_FILE;
      else process.env.AUTOBOT_NUDGE_FILE = was;
      try { fs.unlinkSync(scratch); } catch {}
    }
    const host = read(path.join(AUTOBOT, "electron/apps/files-host.cjs"));
    return {
      defaultsNeedNoFile: defaultsWithNoFile,
      everyKnobHasADefault: ["on", "idleMin", "cooldownMin", "giveUpAfter"].every((k) => d[k] !== undefined),
      garbageFallsBackToTheDefault: nudge.normalizeSettings({ idleMin: "soon" }).idleMin === nudge.DEFAULTS.idleMin,
      aRoundTripReadsBackWhatWasWritten: roundTripped,
      // the door the cog writes through — registered in the shell, which is what makes the knobs
      // render at all
      theDoorIsRegistered: /nudge:settings/.test(host),
      // `/nudgePicks|picks/` was near-vacuous — the second alternative matches the word anywhere in
      // a 2,000-line host file. The door answers with the selector's own verb or it does not.
      itAnswersWithThePicks: /nudgePicks\s*\(/.test(host),
    };
  },

  // c9 — RFC-073's load-bearing claims carry their proofs, asserted structurally: every grown
  // container in that document holds a result block in its own fold, so "eight proofs" is a count
  // of real proofs rather than a count of fences.
  async rfc073ProofsStand() {
    const { parseClaims } = claimsModule();
    const src = read(path.join(REPO, "RFCs/RFC-073-a-document-state-lives-in-the-system.md"));
    const lines = src.split("\n");
    const grown = parseClaims(src).filter((c) => /^\s*:{3,}claim\[/.test(lines[c.line - 1]));
    const withBody = grown.filter((c) => {
      const fence = ((/^\s*(:+)/.exec(lines[c.line - 1]) || [, ""])[1] || "").length;
      const close = new RegExp(`^\\s*:{${fence}}\\s*$`);
      for (let j = c.line; j < lines.length; j += 1) {
        if (close.test(lines[j])) return false;
        if (/^\s*:{2,}(cmd|test|run)\b/.test(lines[j])) return true;
      }
      return false;
    });
    // THE EIGHT, BY NAME. Counting grown claims lets the denominator select itself: if somebody
    // un-grew a claim back to a leaf, "every grown claim holds a proof" would still be true of the
    // seven that remained. These are the ids the proofs were written onto, so losing one is a red
    // with the id in it.
    const LOAD_BEARING = ["c17", "c36", "c40", "c41", "c42", "c44", "c45", "c47"];
    const held = LOAD_BEARING.filter((id) => withBody.some((c) => c.id === id));
    return {
      proofsGrown: grown.length,
      everyGrownClaimHoldsAResultBlock: grown.length > 0 && withBody.length === grown.length,
      theEightNamedClaimsEachHoldOne: held.length === LOAD_BEARING.length,
      lostTheirProof: LOAD_BEARING.filter((id) => !held.includes(id)),
      withoutAProof: grown.filter((c) => !withBody.includes(c)).map((c) => c.id || `#${c.n}`),
    };
  },

  // ------------------------------------------------------------------------------------------
  // THE DOCTRINE, ONE SPEC PER CLAIM. This was a single method pointed at by five claims — fifteen
  // assertions of which exactly one bore on c12, so five rows read "spec'd" off a shared green and
  // a red could not say which claim had lost its defence. Split, because a claim's spec has to be
  // addressable BY THAT CLAIM.
  // ------------------------------------------------------------------------------------------

  // c10 — the chapter answers the question an agent actually asks: the SEQUENCE (verify → mark →
  // proof, written for the human) and the APPROACH. Asserted sentence by sentence; the first
  // version tested one heading and the note still claimed "everything a spec can reach".
  async chapterAnswersTheProofQuestion() {
    const chapter = read(path.join(REPO, "docs/how-we-work/claims.md"));
    const heading = (text) => new RegExp(`^#{2,3} .*${text}`, "mi").test(chapter);
    return {
      // The heading was deliberately renamed (f4cc7cc5): "can carry" read as optional, and it is not.
      theProofSectionExists: heading("A claim CARRIES its proof"),
      theApproachSectionExists: heading("Writing a proof — the approach"),
      theSequenceIsSaid: /The sequence is verify → mark → proof/.test(chapter),
      theProofIsForTheHuman: /the proof is written for the human/i.test(chapter),
      theLiveSystemIsTheFixture: /The live system is the fixture/.test(chapter),
      aClaimThatResistsIsAFinding: /A claim that RESISTS a proof is a finding/.test(chapter),
      readableFirst: /Readable-first/.test(chapter),
      // and the chapter is INSIDE the corpus that answers — words on disk that nothing indexes
      // answer nobody, so `context("…")` would come back empty with the section right there
      theCorpusCoversTheChapter: corpusCovers("docs/how-we-work"),
    };
  },

  // c11 — ONE paragraph in rfc-authoring, pointing at the chapter. And the assertion is about
  // rfc-AUTHORING: the first version checked a sentence in rfc-EXECUTION and the note claimed it
  // for this claim, which is a spec defending the wrong file.
  async authoringPointsAtTheChapter() {
    const authoring = skillText("rfc-authoring");
    const chapter = read(path.join(REPO, "docs/how-we-work/claims.md"));
    return {
      theSkillWasFound: authoring.length > 0,
      itCarriesTheProofLine: /leave the PROOF/.test(authoring),
      itPointsAtTheChapter: /claims chapter|context\(/.test(authoring),
      // The other half of the claim: the SHAPES and the APPROACH stay out of the skill. Note what
      // this corrected — the claim says "the shapes TABLE lives in the chapter", and the table is
      // actually in RFC-075 §1.4; the chapter carries the shapes in prose. So the assertable thing
      // is the one that matters: the skill does not carry a second copy of either.
      theShapesAreInTheChapterAndNotTheSkill:
        /`:::cmd` holds its exit and log/.test(chapter) && !/holds its exit and log/.test(authoring),
      theApproachIsInTheChapterAndNotTheSkill:
        /The live system is the fixture/.test(chapter) && !/The live system is the fixture/.test(authoring),
    };
  },

  // c12 — the chapter PERMITS a delegated proof, and fixes the brief. The first version asserted
  // the substring "delegated", which matched a HEADING: the whole permission paragraph could be
  // deleted and the spec stayed green. These are the three things the claim actually says.
  async chapterPermitsADelegatedProof() {
    const chapter = read(path.join(REPO, "docs/how-we-work/claims.md"));
    return {
      permissionIsStated: /Proof-writing may be delegated; verification may not/.test(chapter),
      theBriefIsTheClaimItsMarkAndItsNote: /briefed with the claim, its mark, its `note=`/.test(chapter),
      neverToolsAlone: /never\s*\n?\s*tools alone/.test(chapter),
      itIsPermissionNotProcedure: /permitted, never required/.test(chapter),
    };
  },

  // c13 — the execution skill exists AND describes the procedure the claim commits to. The first
  // version asserted a file was non-empty and contained two phrases; the claim names five steps,
  // and four of them are literal headings in the skill.
  async executionSkillWalksAnRfc() {
    const execution = skillText("rfc-execution");
    const heading = (text) => new RegExp(`^#{2,3} .*${text}`, "mi").test(execution);
    return {
      theSkillWasFound: execution.length > 0,
      itOpensItsOwnSourcedRun: /source: "skill:rfc-execution"/.test(execution),
      itReadsTheRfcAndChecksTheVerdict: heading("The verdict is the gate"),
      itLandsTheSlicesInOrder: heading("Land the slices, in the RFC's order"),
      itWalksTheClaimsWithMarks: heading("Walk the claims"),
      itClosesWithStatus: heading("Close with STATUS"),
      itCarriesTheLivingSpecDoctrine: /living spec/i.test(execution),
      itAsksForASecondOpinionBeforeStatus: /second opinion/i.test(execution),
    };
  },

  // c20 — the doctrine reaches BOTH readers: the corpus answers an agent who asks, and the skill
  // carries the deciding paragraph — and neither restates the other.
  async doctrineReachesBothReaders() {
    const chapter = read(path.join(REPO, "docs/how-we-work/claims.md"));
    const secondOpinion = read(path.join(REPO, "docs/how-we-work/second-opinion.md"));
    const execution = skillText("rfc-execution");
    const heading = (src, text) => new RegExp(`^#{2,3} .*${text}`, "mi").test(src);
    return {
      twoObligations: heading(chapter, "two obligations"),
      whoWritesTheSpec: heading(chapter, "Who writes the living spec"),
      testVersusRun: heading(chapter, "a test is addressable, a run lives only in its fold"),
      theChangeLoopConsequence: /change loop/.test(chapter),
      routesToALiveDoor: heading(chapter, "live door"),
      livingIsSaidOutLoud: /living spec/i.test(chapter),
      // the second reader's half
      // The deciding paragraph was reworded by decision (63e3194f: decided by where the contract
      // belongs, not protection) — the current sentence: a contract that outlives the RFC goes in
      // the spec library as a FILE; :::run is the narrow case.
      executionCarriesTheDecidingParagraph: /spec library as a FILE/i.test(execution) && /narrow case/i.test(execution),
      // NEITHER RESTATES THE OTHER — the skill carries the decision and the query; the routes stay
      // in the chapter. One definition, or it drifts into two, and a copy pasted into the skill
      // reads perfectly well, which is exactly why this is asserted rather than trusted.
      theSkillPointsRatherThanRestates:
        /context\("where does a living spec live"\)/.test(execution) && !/^#{2,3} .*live door/im.test(execution),
      // and the companion chapter, with the rule that makes a second opinion worth anything
      secondOpinionChapterExists: /blind/i.test(secondOpinion),
      disagreementIsTheProduct: /disagreement is the product/i.test(secondOpinion),
      theCorpusCoversBoth: corpusCovers("docs/how-we-work"),
    };
  },

  // THE LIFECYCLE PARSE, AS A CONTRACTUAL DOOR. RFC-076's claims are about what deriveState derives
  // for a crafted document — pure, and the published contract of the lifecycle. Each claim carried a
  // :::cmd that shelled into autobot to parse+derive; this is the one door those convert to, so a
  // claim becomes a :::run calling it and asserting the state it's about (a contractual proof the
  // change loop re-runs, not a command a person presses). Returns the raw state AND normalized
  // booleans, because the run grammar has no "not exists" — a claim that asserts "not invalid" or
  // "not retired" needs a boolean to equal false. A red here is ambiguous only between deriveState
  // and a `!!` coercion, which is the thin kind the Plugin loophole permits.
  async deriveStateOf({ src, kind } = {}) {
    const { parse } = require(path.join(AUTOBOT, "electron/markdown/parse.cjs"));
    const { deriveState } = require(path.join(AUTOBOT, "electron/markdown/blocks.cjs"));
    const text = String(src || "");
    const st = deriveState(await parse(text), String(kind || "report"), text) || {};
    const claims = st.claims || {};
    return {
      raw: st,
      done: !!st.done,
      invalid: !!st.invalid,
      invalidReason: st.invalid || "",
      retired: !!st.retired,
      retiredAs: st.retiredAs || "",
      settled: !!st.settled,
      built: !!st.built,
      verdict: st.verdict || "",
      supersededBy: st.supersededBy || "",
      resolvedDeclared: !!st.resolvedDeclared,
      hasProof: !!st.hasProof,
      subtype: st.subtype || "",
      retain: st.retain || "",
      claimsTotal: Number(claims.total) || 0,
      claimsMet: Number(claims.met) || 0,
      objectivesTotal: st.objectives ? Number(st.objectives.total) || 0 : 0,
      objectivesDone: st.objectives ? Number(st.objectives.done) || 0 : 0,
    };
  },

  // RFC-076 BUCKET A — the single-document state derivations, each a fixture baked IN rather than
  // passed through a run-block arg. A run step's arg cannot carry a markdown `src` full of `{…}`:
  // splitStepAttrs (testing-utilities/runSpec.js) reads the trailing `{…}` as step-attrs and
  // truncates the call at the first inner brace — a naive-brace bug, sibling to G-53. So the
  // fixtures live here and the claims' `:::run`s call this with `({})`, asserting one field each.
  // The claims this proves: c1/c4 draft, c2 rejected, c3 approved, c8 gap stays open with no proof,
  // c9 gap resolves on a proof, c11 gap reads rejected, c12 a settled RFC needs its claims, c33 an
  // old document is never auto-retired. Each derivation is the host's own parse + deriveState.
  async rfc076StateDerivations() {
    const { parse } = require(path.join(AUTOBOT, "electron/markdown/parse.cjs"));
    const { deriveState } = require(path.join(AUTOBOT, "electron/markdown/blocks.cjs"));
    const st = async (kind, src) => (await deriveState(await parse(src), kind, src)) || {};
    const GL = ":::glance\n- what: x\n- why: y\n:::\n";
    const c1 = await st("rfc", '::rfc{id=RFC-x}\n\n:::approval{ask="A?" verdict=approved}\nx\n:::\n\n:::approval{ask="B?"}\ny\n:::\n');
    const c2 = await st("rfc", '::rfc{id=RFC-x}\n\n:::approval{ask="A?" verdict=approved}\nx\n:::\n\n:::approval{ask="B?" verdict=rejected}\ny\n:::\n');
    const c3 = await st("rfc", '::rfc{id=RFC-x}\n\n:::approval{ask="A?" verdict=approved}\nx\n:::\n');
    const c4 = await st("rfc", "::rfc{id=RFC-x}\n\n# body\n");
    const c8 = await st("gap", "::gap{id=G-x resolved=2026-01-01}\n\n::claim[it works]{id=g1}\n");
    const c9 = await st("gap", "::gap{id=G-x resolved=2026-01-01}\n\n::::claim[it works]{id=g1}\n:::run{title=t}\n- Svc.M.m({})\n  - results.ok = true\n:::\n::::\n");
    const c11 = await st("gap", '::gap{id=G-x rejected=2026-01-01 why="not real"}\n\n::claim[x]{id=g1}\n');
    const c12 = await st("rfc", "::rfc{id=RFC-x settled=2026-01-01}\n\n## STATUS\n");
    const c33 = await st("report", "::report{id=r-x as=notice retain=7d}\n\n" + GL + "\n# a long-settled report\n");
    const c13 = await st("arc", "::arc{id=ARC-x settled=2026-01-01}\n\n# an arc with no objective blocks left\n");
    const c42 = await st("report", "::report{id=r-x retain=7d}\n\n" + GL + "\n# no subtype\n");
    const c43 = await st("report", "::report{id=r-x as=notice}\n\n" + GL + "\n# no retention\n");
    const c14 = await st("report", "::report{id=r-x as=nonsense retain=7d}\n\n" + GL + "\n# an unknown subtype, otherwise valid\n");
    const c10t = await st("gap", "::gap{id=G-x resolved=2026-01-01}\n\n::::claim[x]{id=g1}\n::test[Svc.M.m]\n::::\n");
    const c10c = await st("gap", "::gap{id=G-x resolved=2026-01-01}\n\n::::claim[x]{id=g1}\n:::cmd\nyarn test\n:::\n::::\n");
    return {
      c1Draft: c1.done === false && !c1.verdict, // two approval blocks, one approved → still draft
      c2Rejected: c2.verdict === "rejected", // a rejection anywhere is the verdict
      c3Approved: c3.verdict === "approved", // every block approved → approved
      c4Draft: c4.done === false && !c4.verdict, // no approval block → draft, never approved
      c8GapStaysOpen: c8.done === false && c8.resolvedDeclared === true && !c8.hasProof, // resolved= with nothing runnable (raw omits falsy hasProof)
      c9GapResolves: c9.done === true, // one proof block in the body and nothing else → resolved
      c11GapRejected: c11.rejected === true && c11.done === false, // rejected → reads rejected, not resolved
      c12SettledNeedsClaims: !c12.settled, // settled= with no claims left → stops reading settled (raw omits falsy settled)
      c33OldNeverAutoRetired: !c33.retired, // old enough to pass every window → nothing writes retirement (raw omits falsy retired)
      c13ArcNeedsObjectives: !c13.settled && (c13.objectives ? c13.objectives.total : 0) === 0, // an arc with no objectives left → stops reading settled
      c42ReportNoSubtype: String(c42.invalid || "").includes("no subtype"), // a report leaf with no as= reads invalid, naming the missing subtype
      c43ReportNoRetention: String(c43.invalid || "").includes("no retention"), // as= but no retain= reads invalid, naming the missing retention
      c14UnknownSubtypeFiled: !c14.invalid && !c14.retired, // an unknown subtype is accepted and the report still reads filed
      c10TestAndCmdBothResolve: c10t.done === true && c10c.done === true, // a gap closes on a test OR a cmd — one evidence vocabulary
    };
  },

  // RFC-074 BUCKET A — the karaoke map's pure functions, loaded from the real src and exercised
  // against the same fixtures spokenForm.test.js uses. c1 the recital is unchanged by the map, c2
  // a paragraph/leaf/heading's line spans, c3 a container spans its fences (and an unselected one
  // keeps its body's own lines), c4 a code fence spans its fences, c5 the cut notice comes from
  // nowhere, c6 chunkMap aligns chunks back to sentence spans, c7 the queue carries the position on
  // the playing item and refuses a key that is not playing. The UI claims (c8, c10-c16) are
  // behavioural/experiential and stated as debt in the RFC — not wired here.
  async rfc074KaraokeMap() {
    const stubbed = [];
    const sf = loadEsm("src/utils/spokenForm.js", stubbed);
    const sq = loadEsm("src/molecules/SpeakReply/speechQueue.js", stubbed);
    const { spokenMap, chunkMap, spokenForm, spokenChunks, PAUSE, CUT_NOTICE, PROSE } = sf;
    const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const md = ["First paragraph line one", "line two.", "", "## A heading", "", "- a point", "- another", "", '::ask[Go?]{why="it is time"}', "", "Last one."].join("\n");
    const m = spokenMap(md);
    const hi = m.findIndex((s) => s.text === "A heading.");
    // c3
    const box = ["intro.", ":::callout", "inside the box.", ":::", "after."].join("\n");
    const sieved = spokenMap(box, { only: [PROSE] });
    // c4
    const code = ["before.", "```js", "x", "y", "```", "after."].join("\n");
    // c5
    const cut = spokenMap("one. two. three.", { maxChars: 9 });
    // c6
    const cmap = [{ text: "Alpha one.", lines: [1, 1] }, { text: "Beta two.", lines: [3, 4] }, { text: "Gamma three.", lines: [6, 6] }];
    const ctext = cmap.map((s) => s.text).join(" ");
    const per = chunkMap(cmap, spokenChunks(ctext, { maxChars: 12 }));
    const one = chunkMap(cmap, spokenChunks(ctext, { maxChars: 400 }));
    const longS = `${"word ".repeat(80).trim()}.`;
    const split = chunkMap([{ text: longS, lines: [2, 3] }], spokenChunks(longS, { maxChars: 100 }));
    // c7 — enqueue an item with a start (an item plays when nothing else is), the way the queue's
    // own suite drives it; the first enqueue becomes `playing`.
    const qItem = (k) => ({ key: k, label: k, start: () => ({ stop: () => {} }) });
    sq.enqueue(qItem("a"));
    const posOk = sq.setPosition("a", { index: 0, total: 3, text: "a sentence", lines: [1, 2], file: null });
    const pos = (sq.view().playing || {}).position;
    const notPlaying = sq.setPosition("nope", { index: 0, total: 1, text: "x", lines: [1, 1] });
    return {
      stubbed: stubbed.join("; "),
      c1RecitalUnchanged: m.map((s) => s.text).join(" ") === spokenForm(md),
      c2ParagraphLeafHeadingLines:
        eq(m[0], { text: "First paragraph line one line two.", lines: [1, 2] }) &&
        eq(m.find((s) => /^a point/i.test(s.text)).lines, [6, 6]) &&
        eq(m.find((s) => s.text.startsWith("A question")).lines, [9, 9]) &&
        eq(m[m.length - 1], { text: "Last one.", lines: [11, 11] }) &&
        eq(m[hi].lines, [4, 4]) && eq(m[hi - 1], { text: PAUSE, lines: [4, 4] }),
      c3ContainerSpansFences: eq(spokenMap(box)[1].lines, [2, 4]) && eq(sieved.map((s) => s.lines), [[1, 1], [3, 3], [5, 5]]),
      c4CodeFenceSpans: eq(spokenMap(code)[1], { text: "A JavaScript code block, 2 lines.", lines: [2, 5] }),
      c5CutNoticeFromNowhere: cut[cut.length - 1].lines === null && eq(cut[0].lines, [1, 1]) && cut[cut.length - 1].text === CUT_NOTICE,
      c6ChunkMapAligns: eq(per.map((c) => c.lines), [[1, 1], [3, 4], [6, 6]]) && eq(one, [{ text: ctext, lines: [1, 6] }]) && split.length > 1 && split.every((c) => c.lines[0] === 2 && c.lines[1] === 3),
      c7QueueCarriesPosition: !!posOk && !!pos && pos.index === 0 && pos.total === 3 && pos.text === "a sentence" && eq(pos.lines, [1, 2]) && notPlaying === false,
    };
  },
};
