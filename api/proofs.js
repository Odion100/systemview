// THE PROOFS COLLECTOR AND RUNNER — a document's `::test` and `:::run` blocks, collected and run
// HEADLESS, by the same engine a saved test goes through.
//
// WHY IT IS HUB-SIDE. In-document running already worked: the window parses a `:::run`, builds the
// step list and hands it to the same `SavedTestItem` the Test Panel uses. But that made the agent who
// runs these most often the one party who could not — "just make sure that you're able to run the
// test outside of the visual window for yourself, because you will be the one who's really running
// these tests most of the time." So the mechanism lives here, in the hub, and the window becomes one
// consumer of it rather than the only place it exists.
//
// WHAT COUNTS AS A SPEC, and it is not everything that looks runnable: `test` and `run`, nothing
// else. A `cmd` is the BEHAVIOURAL tier's proof — a person presses it, and it is true while
// somebody does — so collecting one here would execute shell nobody pressed and report it as a
// defence that passed, which is the one claim a cmd never makes. The vocabulary lives once, in
// the shell's `blocks.cjs SPECS`, and reaches here through the registry row rather than being
// re-decided.
//
// NOTHING HERE PARSES MARKDOWN. The shell's watcher already parses every registered document to
// derive its row, so the row carries the inventory — kind, label, title, attrs and an exact
// line span per spec. Collecting is therefore a JSON read, and only a document actually about to RUN
// gets opened, to slice the span. His instruction: "make it so that the test blocks and the run
// blocks can easily be grabbed so you don't have to parse it."
const fs = require("fs");
const path = require("path");
const { specFromRun } = require("../testing-utilities/runSpec");
const { executeSpecs, actionMapFor, collectTests, verifiedClientFor, idOf } = require("./runTests");
const { matchNamespace } = require("../cli/utils/matchNamespace");

// An objective address is `<anything>-O<n>`, and the arc it belongs to is the part before that
// suffix. THE SAME RULE AS THE SHELL'S `arcOfAddress`, deliberately — an arc id is not required to
// look like `ARC-004`: this was first written as `/^(ARC-\d+)(?:-O\d+)?$/`, which matched nothing in
// the fixture whose arc is `MOCK-ARC`, so an arc-scoped run quietly collected the arc's own document
// and none of its plans. A narrower copy of a rule that already exists is how a scope silently
// shrinks, and the shrink reads as "there was nothing there".
//
// An arc id ITSELF is handled by the caller (a row whose id equals the arc), so this answers only
// the objective-address question and returns "" for anything that is not one.
const arcOf = (address) => {
  // `O<digits>` or `O-<name>` — the objective id is a name, not a position (the claims' rule, one
  // record over), and digits stay legal so every existing address keeps resolving.
  const m = /^(.+)-(O(?:\d+|-[a-z0-9][\w-]*))$/i.exec(String(address || "").trim());
  return m ? m[1].toUpperCase() : "";
};

/**
 * THE DOCUMENTS IN SCOPE, each with its spec inventory.
 *
 *   scope({ projectCode, document, arc, objective })
 *
 * - `document` — one id. Its own document only.
 * - `objective` — every plan pointed at that objective's address (`ARC-004-O2`).
 * - `arc` — the arc's own document plus every plan on any of its objectives.
 * - none of them — every document in the project that carries a spec.
 *
 * DEDUPED BY PATH, because a document may carry several registration leaves and each one is its own
 * row holding the same file's inventory — the spec fixtures do exactly this, a `::report{as=spec}`
 * beside the mock leaf it exercises. Walking rows without deduping would run that document twice and
 * report twice as many proofs as exist.
 */
function scopeDocuments(rows, { document, arc, objective } = {}) {
  // AN ARC SCOPE GOES ALL THE WAY DOWN (2026-11-16). A child arc attaches to a parent objective as
  // a plan (`arc=<PARENT>-O-<name>` on its own leaf), so "run this arc's proofs" means the arc,
  // its plans, its child arcs, THEIR plans — the closure, not one level. Computed as a set over
  // the rows, which is also the cycle guard: an arc already in the set is never walked again, so
  // A→B→A terminates — and it REFUSES LOUDLY rather than quietly converging, because a cycle is a
  // fact about the documents somebody has to fix, not a shape this walk can silently absorb.
  const inScope = new Set();
  if (arc) {
    inScope.add(String(arc).toUpperCase());
    let grew = true;
    while (grew) {
      grew = false;
      for (const r of rows) {
        if (String((r && r.kind) || "") !== "arc") continue;
        const id = String((r && r.id) || "").toUpperCase();
        const parent = arcOf(r.arc);
        if (!id || !parent || !inScope.has(parent)) continue;
        if (inScope.has(id)) {
          // Already collected via another path. Two shapes land here: a DIAMOND (two parents
          // share a child — legal, skipped quietly) and a CYCLE — the scoped arc itself turning
          // up as a descendant's plan, which is the loud half.
          if (id === String(arc).toUpperCase()) {
            // eslint-disable-next-line no-console
            console.warn(`[proofs] arc cycle refused: ${id} is a plan inside its own scope — collection stops at the repeat`);
          }
          continue;
        }
        inScope.add(id);
        grew = true;
      }
    }
  }
  const wanted = (r) => {
    if (document) return r.id === document;
    if (objective) return String(r.arc || "").toUpperCase() === String(objective).toUpperCase();
    if (arc) return inScope.has(String(r.id || "").toUpperCase()) || inScope.has(arcOf(r.arc));
    return true;
  };
  const seen = new Set();
  const out = [];
  for (const r of rows) {
    if (!wanted(r)) continue;
    const key = `${r.project || ""}::${r.path || ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!Array.isArray(r.specs) || !r.specs.length) continue;
    out.push(r);
  }
  return out;
}

/**
 * Collect, without running anything — the listing, and the shape the arc diagram's per-node counts
 * and the drawer's progress both read.
 *
 * `registry` is a reader taking `{ projectCode }` (api/documentsRegistry's `documentsRegistryOn`),
 * `rootOf` resolves a project code to its root so a relative path can be opened.
 */
function collectProofs({ projectCode, document, arc, objective, withSource = false } = {}, { registry, rootOf } = {}) {
  if (!projectCode) return { error: "projectCode required" };
  const rows = scopeDocuments(registry({ projectCode }) || [], { document, arc, objective });
  // THE BODY, ONLY WHEN ASKED. The window builds each collected run block into the SAME component a
  // document builds it into — his requirement, and the reason this exists: "the run blocks build
  // into components on the fly, so I don't see why they can't do the same over there." To do that
  // it needs the source, which the hub already slices at run time.
  //
  // Off by default, because the diagram's per-node counts and the drawer's progress want the
  // inventory and nothing else, and shipping every run block's text to draw a number is waste.
  const sourceOf = (row) => {
    if (!withSource) return null;
    try {
      const root = rootOf ? rootOf(row.project) : "";
      const abs = row.path && path.isAbsolute(row.path) ? row.path : root ? path.join(root, row.path) : "";
      return fs.readFileSync(abs, "utf8").split("\n");
    } catch {
      return null;
    }
  };
  const documents = rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    path: r.path,
    project: r.project,
    arc: r.arc || null,
    // STALE IS CARRIED THROUGH, not resolved here. The row's inventory is what the last parse saw,
    // so a document edited since then may carry specs the registry has not caught up with — a reader
    // deciding whether to trust a count needs to know that, and a runner slices the live file anyway.
    ...(r.stale ? { stale: true } : {}),
    specs: specsWithSource(r, sourceOf(r)),
  }));
  return {
    projectCode,
    scope: document ? { document } : objective ? { objective } : arc ? { arc } : { project: projectCode },
    documents,
    specs: documents.reduce((n, d) => n + d.specs.length, 0),
  };
}

// A saved test's namespace as the dotted string `matchNamespace` compares against — the same read
// `runTests` does.
const nsStringOf = (t) => {
  const n = (t && t.namespace) || {};
  return [n.projectCode, n.serviceId, n.moduleName, n.methodName].filter(Boolean).join(".");
};

// One document's inventory for the wire, with the sliced body attached when the caller asked for it.
function specsWithSource(row, lines) {
  return (row.specs || []).map((s) => {
    const out = {
      kind: s.kind,
      label: s.label,
      title: s.title,
      line: s.line,
      end: s.end,
      attrs: s.attrs || {},
      // THE CLAIM THIS SPEC DEFENDS, when it sits inside one. A failing proof is read together with
      // the claim it breaks — so the address travels with the result rather than being looked up.
      claim: s.claim || "",
      claimLine: s.claimLine || 0,
    };
    if (lines) out.src = bodyOf(lines, s);
    return out;
  });
}

/** A container's body, sliced out of the file by the span the registry recorded. */
function bodyOf(lines, spec) {
  const from = Number(spec.line) || 0;
  const to = Number(spec.end) || from;
  if (to <= from) return "";
  // `line` is the opening fence and `end` the closing one, both 1-based — so the body is what sits
  // strictly between them.
  return lines.slice(from, to - 1).join("\n");
}

/**
 * COLLECT AND RUN. Returns the same shape `runTests` does, so every consumer that already renders a
 * test run renders this one: `{ projectCode, scope, documents, passed, failed, tests: [...] }`.
 *
 * Two kinds reach the engine by different routes and both end up in one `executeSpecs` pass:
 *
 * - `:::run` — built into a saved-test shape by `testing-utilities/runSpec`. It never existed as a
 *   file; the document IS the spec.
 * - `::test[Namespace]` — a REFERENCE to a saved test, so the named spec is pulled from the services'
 *   own `specs/tests/` by namespace. The document does not restate it, which is the whole point of
 *   the block: the contract keeps answering long after the document settles.
 */
async function runProofs({ projectCode, document, arc, objective, headers = {}, bail = false, dryRun = false } = {}, deps = {}) {
  // `collectTests` is injectable for the same reason the registry is: it CALLS every service in the
  // pool to gather saved tests, so a suite that hands this function stub connections and not a stub
  // collector is a suite that makes real network calls — measured as a two-minute hang on a URL
  // that resolved and never answered.
  // `execute` is injectable for the same reason `collectTests` is: it RUNS every collected spec
  // against live services, so a suite asserting the collection shape (the per-citation dedupe)
  // without a stub executor is a suite that makes real network calls and never exits on a refused
  // socket (the SystemLynx client retries it forever).
  const { registry, rootOf, connections = [], collectTests: collect = collectTests, execute = executeSpecs } = deps;
  const collected = collectProofs({ projectCode, document, arc, objective }, { registry, rootOf });
  if (collected.error) return collected;

  const services = connections.filter((c) => c.projectCode === projectCode);
  // A NEAR-MISS ON CASE IS NAMED, NOT LEFT AS A DEAD END. Project codes match exactly — accepting a
  // different one silently would mask a real typo — but an agent's SLOT is `buapi` while the
  // project code is `buAPI`, so the natural thing to type is the one that finds nothing. Reported
  // by work-manager 2026-12-18, having read a spec off source instead of off a result because of it.
  const nearMiss =
    !services.length &&
    connections.find((c) => String(c.projectCode).toLowerCase() === String(projectCode).toLowerCase());
  if (!services.length) return { ...collected, error: `no connected services for ${projectCode}${nearMiss ? ` — did you mean "${nearMiss.projectCode}"? project codes match exactly` : ""}` };

  const where = {
    ...collected,
    services: services.map((s) => ({ serviceId: idOf(s), at: s.system.connectionData.serviceUrl })),
  };
  // NAMED IN THE ANSWER, not left for the reader to infer from a row. `where` is built before the
  // collection runs, so this is folded in below where `unreachable` is actually known.
  const naming = (list) => [...new Set((list || []).map((u) => u.serviceId).filter(Boolean))];

  if (!collected.documents.length)
    return {
      ...where,
      tests: [],
      passed: 0,
      failed: 0,
      // THE SHAPE IS THE SAME WHETHER OR NOT ANYTHING RAN (G-118). A surface that reads
      // `result.inconclusive` must get a number here too — `undefined` on the empty answer and a
      // number on the full one is how a count line quietly renders nothing and teaches a reader
      // that its absence means zero. Zero IS the honest answer for a run with no specs.
      inconclusive: 0,
      // WHY there is nothing to run is the useful half — a scope that matched no document, and
      // documents that matched but carry no spec, are different problems with the same empty result.
      error: document
        ? `${document} carries no run or test blocks`
        : objective
        ? `no document on ${objective} carries a run or test block`
        : arc
        ? `no document in ${arc} carries a run or test block`
        : `no document in ${projectCode} carries a run or test block`,
    };

  // BUILD FIRST, RUN SECOND — so a document that cannot be read or a step that resolves to nothing is
  // reported as a problem rather than as a failure, and the two never get confused.
  const specs = [];
  const problems = [];
  const namespaces = [];
  // EVERY PROJECT A SPEC IN THIS RUN WAS BUILT AGAINST. The chips' projects are collected separately
  // below (they decide who gets ASKED for saved tests); this set is the other half — a `:::run` block
  // declaring `project=` builds its steps against that project's services and its serviceIds only
  // resolve in that project's pool. Collection never needed it, the DIAL does.
  const builtProjects = new Set();
  for (const doc of collected.documents) {
    const root = rootOf ? rootOf(doc.project) : "";
    const abs = doc.path && path.isAbsolute(doc.path) ? doc.path : root ? path.join(root, doc.path) : "";
    let lines = null;
    try {
      lines = fs.readFileSync(abs, "utf8").split("\n");
    } catch {
      problems.push({ document: doc.id, problem: `cannot read ${doc.path}` });
      continue;
    }
    for (const spec of doc.specs) {
      if (spec.kind === "test") {
        // A reference. The namespace is the label; the saved spec behind it is collected from the
        // services below, exactly as `runTests` does. A chip may NAME ANOTHER PROJECT the same way
        // a run block does — `{project=autobot}` — and the collection pool has to follow it, or a
        // cross-project claim can never resolve its own proof (measured on RFC-084: the engine
        // claims live in systemview-test's RFC but their specs live in autobot).
        const declared = (spec.attrs && spec.attrs.project) || doc.project || projectCode;
        if (spec.label) namespaces.push({ ns: spec.label, document: doc.id, line: spec.line, project: declared });
        else problems.push({ document: doc.id, line: spec.line, problem: "a ::test with no namespace names nothing" });
        continue;
      }
      // THE POOL FOLLOWS THE BLOCK'S DECLARED PROJECT, exactly as the scope beside it already does.
      // A block can say `{project=connected-services}` — the window honours it (RunBlock.js picks
      // its pool off `attrs.project`), and this runner read the same attribute into SCOPE while
      // handing specFromRun a pool filtered to the DOCUMENT's project, so every step in such a
      // block resolved to nothing. Measured 2026-11-07: a report's blocks against the hub's own
      // door (`connected-services/systemview`, the hub connected to itself) built zero steps, and
      // the old runner then counted the empty case as PASSED. One project's pool either way —
      // declared beats implied, and a serviceId is never matched across projects.
      const declared = (spec.attrs && spec.attrs.project) || doc.project || projectCode;
      const pool = declared === projectCode ? services : connections.filter((c) => c.projectCode === declared);
      if (declared !== projectCode && !pool.length) {
        // AND THE BLOCK IS NOT BUILT. A fully-qualified step carries its serviceId from parsing, so
        // it would "build" against an empty pool and list in a dry run as something that would run —
        // the vacuous shape again, one layer later. The named problem is the whole record.
        problems.push({ document: doc.id, line: spec.line, problem: `no connected services for "${declared}", which this block names` });
        continue;
      }
      const built = specFromRun(
        { src: bodyOf(lines, spec), label: spec.label, attrs: spec.attrs || {}, kind: spec.end > spec.line ? "container" : "leaf" },
        { projectCode: declared },
        pool,
      );
      (built.problems || []).forEach((p) => problems.push({ document: doc.id, line: spec.line, problem: p }));
      // A run block whose every step failed to resolve has nothing to execute. Counting it as a spec
      // that ran would turn an unresolvable document into a clean sheet.
      if (!built.Main.length && !Object.keys(built.sections).length) continue;
      builtProjects.add(declared);
      specs.push({ ...built, at: `${doc.path}#L${spec.line}` });
    }
  }

  // A STALE REGISTRATION DEGRADES ONE SERVICE, NEVER THE RUN (see verifiedClientFor). Measured here
  // by using the door: 27 collectable proofs died on one stale method reference.
  const mismatched = [];
  const client = verifiedClientFor([], mismatched);
  // WHO DID NOT ANSWER, KEPT. This destructured `{ lists }` alone and dropped `unreachable` on the
  // floor — the single fact that tells a dead socket from a wrong assertion. Everything below it
  // then had nothing to classify with, so a document whose service had died reported its proofs as
  // regressions: measured 2026-11-09 on RFC-078, 14 of 14 passing became 21 of 21 FAILING with
  // every field reading `undefined`. Read at face value that is twenty-one regressions and a
  // missing method; the truth was that the service was not up. `runTests` has done this correctly
  // the whole time, which is what made the asymmetry invisible — the same engine, one door honest
  // and one not.
  // THE COLLECTION POOL FOLLOWS THE CHIPS' DECLARED PROJECTS. A chip naming another project needs
  // that project's services asked for their saved tests, the same way a run block's pool follows
  // its `attrs.project`. The document's own services are always in; each distinct cross-project
  // chip adds its project's connected services (deduped by service URL).
  const crossProjects = [...new Set(namespaces.map((n) => n.project).filter((p) => p && p !== projectCode))];
  const extraServices = crossProjects.flatMap((p) => connections.filter((c) => c.projectCode === p));
  const seenUrls = new Set(services.map((s) => s.system.connectionData.serviceUrl));
  const collectPool = [
    ...services,
    ...extraServices.filter((s) => {
      const u = s.system.connectionData.serviceUrl;
      if (seenUrls.has(u)) return false;
      seenUrls.add(u);
      return true;
    }),
  ];
  for (const p of crossProjects)
    if (!extraServices.some((s) => s.projectCode === p))
      problems.push({ document: namespaces.find((n) => n.project === p).document, problem: `a ::test chip names project "${p}", which has no connected services` });

  const { lists, unreachable = [] } = await collect(collectPool, client);
  const saved = lists.flat();
  // ONE RUN PER DISTINCT SPEC, A ROW PER CITATION. Several claims in one document legitimately cite
  // the same saved spec (each claim embeds its own ::test chip or it reads unproved), and this
  // pushed a copy per chip — so a heavy spec built and tore down its world once PER CITATION. The
  // repeats proved nothing the first run didn't (same spec, same services), multiplied the wall
  // clock, and multiplied the exposure of shared mock scope ("recently created" windows) to any
  // overlapping run — measured by buAPI on RFC-054 as a transient "Game not found" red (~1 in 10)
  // on a 17-chip document whose every spec passes alone. Dedupe by the saved test itself, collect
  // every citation site, and fan the single verdict back out below so each chip still gets its row.
  const bySaved = new Map();
  for (const want of namespaces) {
    // THE DECLARED PROJECT BOUNDS THE MATCH, not just the collection pool. `project=` already pulls
    // that project's services into `collectPool` above — and then this compared the chip's label
    // against EVERY pooled service's saved tests, so a namespace that matched in the wrong project
    // won. Measured 2026-12-18 on BUApp's RFC-72: `<test project="buAPI">Networking.Plugin.spec…`
    // matched `BUApp.Test.Networking.Plugin.spec…` (the label is a tail, and the invoking project's
    // own services were in the pool), ran against BUApp's Test on :4700, and reported PASSED while
    // buAPI's Networking on :5100 was never dialled at all. A green chip that never reached the
    // service it names is worse than a red one: the shape invites trust.
    const hit = saved.filter((t) => {
      const ns = (t && t.namespace) || {};
      if (want.project && ns.projectCode && ns.projectCode !== want.project) return false;
      return matchNamespace(nsStringOf(t), want.ns);
    });
    if (!hit.length) {
      problems.push({
        document: want.document,
        line: want.line,
        problem:
          want.project && want.project !== projectCode
            ? `no saved test matching "${want.ns}" in project "${want.project}", which this chip names`
            : `no saved test matching "${want.ns}"`,
      });
      continue;
    }
    hit.forEach((t) => {
      const site = `${want.document}#L${want.line}`;
      const have = bySaved.get(t);
      if (have) {
        if (!have.sites.includes(site)) have.sites.push(site);
        return;
      }
      const entry = { ...t, at: site, sites: [site] };
      bySaved.set(t, entry);
      specs.push(entry);
    });
  }
  // the fan-out: a spec's one row becomes one row per citation site, same verdict, each chip's own at
  const perCitation = (rowsIn) =>
    rowsIn.flatMap((r, i) => {
      const sites = (specs[i] && specs[i].sites) || null;
      return sites && sites.length > 1 ? sites.map((site) => ({ ...r, at: site })) : [r];
    });

  if (dryRun)
    return {
      ...where,
      dryRun: true,
      ...(problems.length ? { problems } : {}),
      ...(mismatched.length ? { mismatched } : {}),
      tests: specs.flatMap((s) =>
        (s.sites || [s.at]).map((site) => ({ namespace: s.namespace, title: s.title, at: site || null })),
      ),
    };

  if (!specs.length)
    return {
      ...where,
      ...(unreachable.length ? { unreachable } : {}),
      tests: [],
      passed: 0,
      failed: 0,
      // THE SHAPE IS THE SAME WHETHER OR NOT ANYTHING RAN (G-118). A surface that reads
      // `result.inconclusive` must get a number here too — `undefined` on the empty answer and a
      // number on the full one is how a count line quietly renders nothing and teaches a reader
      // that its absence means zero. Zero IS the honest answer for a run with no specs.
      inconclusive: 0,
      ...(problems.length ? { problems } : {}),
      // "FAILED TO BUILD" IS A CLAIM ABOUT THE DOCUMENT, and it is the wrong one when the reason is
      // that nobody answered. A `::test` chip resolves by asking each service for its saved specs,
      // so a service that is down contributes none and every chip in the document reads as naming
      // a spec that does not exist. The reader is then sent to fix the document. `runTests` already
      // answers this case by name; so does this now.
      error: unreachable.length
        ? `nothing could be built — ${naming(unreachable).join(", ")} did not answer`
        : "every spec in scope failed to build — nothing was executed",
    };

  // THE DIAL FOLLOWS THE SPEC, exactly as the collection pool above already does — and this is the
  // half `75251461` left behind (systemview G-80). That commit taught collection to honour each
  // chip's `project=` and left the executor dialling the holding project's services, so a
  // cross-project spec was FOUND and then never called: `Test.class getConnection` looks the spec's
  // serviceId up in the pool it is handed, misses, `console.warn`s, and returns a step carrying no
  // connection. Nothing is timed because nothing is tried.
  //
  // Measured through the live door on BUApp's RFC-59, whose chips name buAPI: eight chips, eight
  // ticks, 0ms each, 1ms total, while the very same line reported a service as not answering. The
  // control that located it: a chip on BUApp's OWN service, same run, same outage — 3006ms and red.
  // The executor was always correct; it was being asked to dial a pool the spec was not in.
  //
  // `executePool` is the union of everything any spec here was built against: the document's own
  // services, every cross-project CHIP's services (already deduped into `collectPool`), and every
  // `:::run` block's declared project. The chips alone are not enough — `crossProjects` is derived
  // from `namespaces`, so a run block naming another project would have kept the old silent miss.
  const executePool = [...collectPool];
  const pooledUrls = new Set(executePool.map((s) => s.system.connectionData.serviceUrl));
  for (const p of builtProjects) {
    if (p === projectCode) continue;
    for (const s of connections.filter((c) => c.projectCode === p)) {
      const u = s.system.connectionData.serviceUrl;
      if (pooledUrls.has(u)) continue;
      pooledUrls.add(u);
      executePool.push(s);
    }
  }
  const actionMap = await actionMapFor(executePool, [specs], client);
  const { rows: ranRows, ms } = await execute(specs, { services: executePool, client, actionMap, headers, bail, unreachable });
  // every citation gets its verdict row back — the counts below then keep today's shape (a 17-chip
  // document still answers 17 rows), the window still maps each row to its chip by `at`.
  const rows = perCitation(ranRows);

  return {
    ...where,
    // WHAT IT RAN AGAINST IS THE EXECUTION POOL, NOT THE DOCUMENT'S OWN SERVICES. `where` carries
    // the invoking project's pool — right for the scope line, wrong for this — so a run whose
    // cross-project chips executed against another project's service reported "ran against" a
    // service that never hosted the namespace, and named it under "did not answer" in the same
    // breath. Reported by buAPI 2026-12-18 on BUApp's RFC-72: the chips genuinely ran, and the
    // footer was the only reason it read as hollow. A surface that describes a different pool from
    // the one that ran is a surface testifying rather than reading.
    services: executePool.map((s) => ({ serviceId: idOf(s), at: s.system.connectionData.serviceUrl })),
    ...(unreachable.length ? { unreachable } : {}),
    ms,
    passed: rows.filter((r) => r.passed).length,
    // A DEAD WIRE IS NOT A FAILED ASSERTION, and the count is where that distinction either lands
    // or is lost. `runTests` has always read `!r.passed && !r.deadWire`; this read `!r.passed`, so
    // a service that was simply not up arrived as a wall of regressions in a document's own proofs.
    // An agent that trusts that number spends an hour debugging its document.
    failed: rows.filter((r) => !r.passed && !r.deadWire && !r.inconclusive).length,
    // THE THIRD STATE, AND ITS ZERO IS PRINTED (systemlynx G-118). A spec whose assertions could not
    // all be parsed has no verdict: a tick reports a thinner run as a clean one — which is the bug
    // filed — and a cross blames the service for the author's syntax. So it is counted here, beside
    // the two states that mean something, and never folded into either.
    //
    // UNCONDITIONAL ON PURPOSE, unlike `notRun` below it. The whole defect was a number a reader
    // could not see was missing, and a count that appears only when non-zero teaches exactly the
    // wrong lesson — that its absence means nothing happened. A standing `inconclusive: 0` is a
    // reader being told, every time, that this was checked.
    inconclusive: rows.filter((r) => r.inconclusive).length,
    // THE HONEST THIRD NUMBER, the same pair `runTests` answers with: how much the outage cost, and
    // whose outage it was. A proof that never ran is not a proof that failed, and it is not a proof
    // that passed either — it has no verdict, and saying so is the whole point of this change.
    ...(rows.some((r) => r.deadWire)
      ? { notRun: rows.filter((r) => r.deadWire).length, notUp: naming(unreachable) }
      : {}),
    // PROBLEMS SIT BESIDE THE RESULT, never instead of it. A run of four proofs where a fifth could
    // not be built is not a clean run of four — the reader has to be able to see the difference.
    ...(problems.length ? { problems } : {}),
    ...(mismatched.length ? { mismatched } : {}),
    tests: rows,
  };
}

module.exports = { collectProofs, runProofs, scopeDocuments, bodyOf, arcOf };
