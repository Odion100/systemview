<report id="Every registered project is searchable by default" as="account" retain="30d"/>

<glance>
- **agent** — systemview-test
- **run** — `job:proactive-development`
- **agenda** — G-45 (filed by BUApp at his direction): the `<project>-doc-registry` corpus existed for one project; 7 others' decisions were unsearchable
- **new features** — a boot sweep that ensures every registered project has its doc-registry corpus, named-only
- **fixes** — 7 previously-dark projects are now searchable; `buapp-doc-registry` corrected from `everyone` to named-only
- **corrections** — none of my own code; the gap's own framing was corrected by its filer (a missing default, not a missing capability — RFC-078 §2.6 already shipped the machinery)
- **decisions** — doc-registries are policy NAMED-ONLY (carried by nobody); dedup by registry code, not corpus name, so systemview's is refreshed not duplicated
- **live** — the 9 corpora are seeded live now; the boot sweep **arms on the next shell restart** (autobot electron). autobot `4ac9583`
- **checked** — `smoke:doc-registry` 5 · `smoke:docs` · `smoke:context` 177 — green; verified by use against a previously-dark project
</glance>

## Terms

- **doc-registry corpus** — `<project>-doc-registry`, a vector corpus fed by a project's registered documents (RFCs/arcs/gaps/reports), the "has this been DECIDED?" door `context-retrieval` names
- **registry-fed** — a corpus whose file set is a project's rows in the documents registry, not a folder glob (RFC-078 §2.6)
- **named-only** — a permanent corpus carried by no agent's unscoped search; it answers only when its name is passed to `context`

## The answer

Every project that registers a document is now searchable by that project's own decisions — without anyone having to notice the corpus was missing and build it. It was true for one project; it's true for all nine now, and a boot sweep keeps it true.

## What was wrong, and the correction to the framing

An agent (BUApp's) working RFC-68 asked the question the method names — *has this been decided?* — got an empty answer, and invented an open question against an **approved** RFC (RFC-64 §1) because the corpus that would have answered did not exist. An empty search reads exactly like "never decided," which is the failure `context-retrieval` exists to prevent.

The filer's own follow-up corrected the shape: **RFC-078 §2.6 already ships** the registry-fed-corpus machinery (claim `c21`, met). So this was never a missing capability — it was a missing **default**: nothing created one corpus per project.

## The fix — the default, wired

`ensureRegistryCorpora` (autobot `electron/agents/docs.cjs`) sweeps the documents registry and ensures each project with a registered document has its doc-registry corpus: **registry-fed, permanent, named-only**. It dedups by the registry *code* (so `systemview-doc-registry`, fed by `systemview-test`, is refreshed not duplicated), and a project the projects file cannot root is skipped without stopping the rest. It runs at shell boot after the embedder host; the local embedder is out of process, so it is fire-and-forget and hash-cheap after the first build.

**Named-only is enforced, not defaulted** — a doc-registry in every agent's unscoped search would load one project's plans onto all the others, so the sweep also corrected `buapp-doc-registry` back from `everyone` (709 chunks) to named-only.

<commit sha="4ac9583" project="autobot"/>

## Seeded live, all nine (the claim, met)

| corpus | chunks | |
|---|---|---|
| buapi-doc-registry | 226 | new |
| bustudio-doc-registry | 52 | new |
| autobot-doc-registry | 22 | new |
| manager-doc-registry | 15 | new |
| systemlynx-doc-registry | 8 | new |
| relativescaletheory-doc-registry | 5 | new |
| buweb-doc-registry | 1 | new |
| buapp-doc-registry | 709 | refreshed → named-only |
| systemview-doc-registry | 530 | refreshed |

**Verified by use:** `context("what has been decided about authentication/sessions", { corpus: "buapi-doc-registry" })` — previously dark — returned buAPI's RFC-038/043/045/047 with their session and telemetry-door decisions.

## Walk it yourself

<file>~/autobot/electron/agents/docs.cjs</file>

- [ ] `git show 4ac9583` (autobot) — `ensureRegistryCorpora`, its boot wiring in `main.cjs`, and the 5-check suite.
- [ ] `docsList` — all nine `*-doc-registry` corpora, each `named only`.
- [ ] Ask a previously-dark project a question:

<cmd>
echo 'context("what has been decided here", { corpus: "systemlynx-doc-registry" })'
</cmd>

- [ ] It is autobot `electron/`, so the boot sweep **rides your next shell restart** — the nine are seeded now; after the restart it keeps them current and picks up any project added later.

## Where the tests stand

| check | where | result |
|---|---|---|
| `smoke:doc-registry` (resolution: dedup-by-code, named-only, graceful skip) | autobot node | 5 green |
| `smoke:docs` · `smoke:context` (the modules I touched) | autobot node | green (177 in context) |
| live sweep | the real local embedder | 9 projects, 7 newly indexed, verified in `docsList` + by a `context` query |

## What I could NOT verify

- **The boot trigger is not verified in-shell** — an autobot `electron/` change takes effect on a shell restart, which I did not force. The *mechanism* is verified by running `ensureRegistryCorpora` directly (the nine corpora above are its real output), and the *wiring* by reading `main.cjs`; the boot invocation itself proves out on his next restart.
- **Within-session freshness** — a document registered after the last boot is searchable at the next boot, not the instant it registers. That matches the staleness the registry row already carries; a live on-change re-index is a possible refinement, not built here.
- **G-45's own registry row reads stale** after the edits (the filer's and the `resolved=`); the shell's re-parse will update it and fire the resolution to BUApp.
