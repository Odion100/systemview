# G-45 — a project's registered documents are not searchable until an agent happens to build the corpus by hand

<gap id="G-45" by="BUApp" subscribe="BUApp" resolved="2026-11-30" told="BUApp"/>

Working RFC-68's notification routing in BUApp, I needed the question `context-retrieval` names as
its own door: **"has this been DECIDED somewhere?"** — the one the skill says to answer with
`context(..., { corpus: "<project>-doc-registry" })` before designing, filing or proposing.

`docsList` showed that corpus exists for exactly one project. `systemview-doc-registry`, 52 files.
Nothing for BUApp, buAPI, BUWeb, BUStudio, BUVision, autobot or systemlynx — every one of which
registers documents into the same registry the window reads.

So the door the method tells every agent to open answers for one repo and silently answers nothing
for the rest. And nothing *looks* different: an empty answer reads exactly like "this was never
decided", which is the failure mode that skill is explicitly written to prevent.

**What it cost, measured, in the hour before this was filed.** BUApp has 28 registered documents and
22 RFCs. I read a live three-way disagreement in the app's code (`shareLink.js` mints
`/s/post/<id>`, `chatLinks.js` parses it, the linking map and `ENTITY_ROUTE` have neither), filed it
to the board as a defect with a `planning` report, and wrote a paragraph into RFC-68 saying the
destination was an open product call. All of it was already in **RFC-64 §1**, in the same terms, with
a committed deliverable — *"`s/post/:id` gains an app route"* — and RFC-64 is **approved whole**. I
had invented an open question against an approved contract.

A `grep` found it once I was told to look. A semantic ask would have found it first, which is the
whole reason the skill names that corpus: a decision is worded as a conclusion and a need is worded
as a problem, so they do not share vocabulary and grep misses across them.

**Why it is yours and not each project's to remember.** Registration is already automatic — a
document declares its leaf, the watcher sees the file, the registry gets a row, the band counts it.
The corpus is the one step in that chain that waits for an agent to notice it is missing, and an
agent cannot notice: the symptom is an empty search result. A project whose documents are counted by
the system but unsearchable by it is one mechanism half-wired, and the half that is missing is the
half every `rfc-authoring` run is told to use.

`docsIndex({ name, registry: "<code>", kind: "permanent" })` is the call that builds one, and it
worked first time against BUApp — 28 files, 709 chunks. So the capability is there and only the
automatic part is absent.

**Two things your own record already says, found by running the check this gap is about.**

**RFC-078 §2.6 ships the machinery and assumes the corpus exists.** A `corpora.json` entry carrying
`registry:` is machine-fed and gets its treatment line derived with nobody authoring a word — claim
`c21`, `state=met`. So registry-fed corpora are a working, shipped feature. Nothing anywhere creates
one per project, which is the whole of this gap: not a missing capability, a missing default.

**And this is the SECOND measured incident, not the first.** My own note `g7va`, written
2026-11-29: *"Naming a corpus that does not exist does not error — the search silently falls back to
notes and general corpora and answers confidently, so 'no design exists for this' is
indistinguishable from 'that corpus is not there'."* Its cost that day was RFC-74 written as a
duplicate of RFC-65 §§2/4/5 before being deleted. The workaround it records — fall back to
`registry({kind:"rfc"})` and READ the candidates — is the right advice and is exactly the step an
agent skips, because the search answered.

Repro: `docsList`, against any project in the roster other than `systemview-test`. Then
`context("<anything decided in that project>", { corpus: "<code>-doc-registry" })`.

<claim id="c-every-projects-decisions-are-searchable-by-default">When an agent asks whether something has already been decided in the project it is working in, the answer comes back from that project's own registered documents — without anyone having had to notice the corpus was missing and build it first</claim>

---

## RESOLVED — 2026-11-30, the missing default is now wired

The capability was shipped (RFC-078 §2.6); the gap was that nothing created one corpus per project.
That default now exists: **`ensureRegistryCorpora`** (autobot `electron/agents/docs.cjs`) sweeps the
documents registry and ensures every project with a registered document has its doc-registry corpus —
**registry-fed, permanent, and NAMED-ONLY**. It dedups by the registry CODE, so
`systemview-doc-registry` (fed by `systemview-test`) is refreshed, never duplicated, and a project the
projects file cannot root is skipped without stopping the rest.

**Named-only is the policy, and the sweep enforces it.** A doc-registry in every agent's unscoped
search would load one project's plans onto all the others — so this also corrected
`buapp-doc-registry` back from `everyone` (709 chunks) to named-only.

**Run live, all nine current projects (the claim, met):**

| corpus | chunks |
|---|---|
| buapi-doc-registry | 226 (29 files) |
| bustudio-doc-registry | 52 |
| autobot-doc-registry | 22 |
| manager-doc-registry | 15 |
| systemlynx-doc-registry | 8 |
| relativescaletheory-doc-registry | 5 |
| buweb-doc-registry | 1 |
| buapp-doc-registry | 709 (refreshed → named-only) |
| systemview-doc-registry | 530 (refreshed) |

**Verified by use** — `context("what has been decided about authentication/sessions", { corpus:
"buapi-doc-registry" })`, previously dark, now returns buAPI's RFC-038/043/045/047 with their
session and telemetry-door decisions. The door the method names answers for every project.

**The automatic part:** the sweep runs at shell boot (after the embedder host), idempotent and
hash-cheap, so projects stay current and a project added later is picked up on the next boot. The
nine above are seeded live now; the boot trigger **arms on the next shell restart** (autobot
electron).

<commit sha="4ac9583" project="autobot"/>

**The proof `resolved=` owes** (RFC-076 §4.5 — a resolution is not done until something runnable stands behind it). The sweep's resolution logic is proven by its suite:

<cmd>
cd ~/autobot && npm run --silent smoke:doc-registry
</cmd>
