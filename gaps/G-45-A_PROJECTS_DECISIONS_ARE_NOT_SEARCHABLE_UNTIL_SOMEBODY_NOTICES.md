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

<claim label="When an agent asks whether something has already been decided in the project it is working in, the answer comes back from that project's own registered documents — without anyone having had to notice the corpus was missing and build it first" id="c-every-projects-decisions-are-searchable-by-default" state="met" by="systemview-test" at="1798218596565" note="MET, and never marked — resolved 2026-11-30 and the claim sat unchecked for 25 days while the gap read `done`, which is how it was found: buAPI measured the population of gaps reading done with claims nobody ever marked, I replicated it across both trees, and this was one of five.">

**THE ACCOUNT OF THIS MARK**, moved out of `note=` into the fold where prose belongs — the attribute carried six paragraphs with real newlines in them, and an attribute cannot span lines: the opening tag never closed, so this claim did not parse as a claim at all and was invisible to every count that read this document (autobot's catch, `npm run smoke:lost-blocks`, 2026-12-25). Nothing is lost — the paragraphs are verbatim.

THE MECHANISM IS AUTOMATIC AND I READ IT RATHER THAN INFERRED IT. `ensureRegistryCorpora` (autobot electron/agents/docs.cjs:1183) runs over `registryProjects()` — every project with a registered document — and resolves each to a named-only corpus. It is called at EVERY SHELL BOOT from electron/main.cjs:1842, under a comment naming this gap by id: 'G-45 — EVERY REGISTERED PROJECT'S DOCUMENTS BECOME SEARCHABLE, AUTOMATICALLY. Registration is already automatic (leaf → watcher → row → count); the doc-registry corpus was the one step that waited for an agent to notice it was missing, and the symptom — an empty search — is invisible.' Fire-and-forget after the embedder host, idempotent and hash-cheap, so every boot keeps every project current.

THE OUTCOME, MEASURED LIVE, because the sentence promises an answer and not a sweep: `docsList` shows NINE doc-registry corpora — systemview 106 files, buapi 81, buapp 54, autobot 48, work-manager 19, systemlynx 13, bustudio 7, buweb 4, relativescaletheory 1. At filing there was exactly ONE (systemview, 52 files) and the gap named seven projects as missing. Six of those seven now have one, several re-indexed TODAY by the boot sweep rather than by anybody's hand.

THE SEVENTH IS BUVISION AND ITS ABSENCE IS CORRECT, which I checked instead of counting it as a miss: `registry({projectCode: 'BUVision'})` answers 'no registered document matches' — zero documents, so there is nothing to index and a corpus would be an empty shelf. That distinction is the whole difference between 'the default works' and 'six were done by hand and the seventh was forgotten', and it is the one a count of 6-of-7 would have hidden.

THE PROOF IS NOW IN THE FOLD and was not before — the document carried a proof block elsewhere, so `hasProof` was true for the gap while `claimProved` was false for this claim, which is exactly the gap between a document reading done and a sentence being checked. `smoke:doc-registry` is 5 checks and its own closing line is this claim's sentence.

ONE THING THE SWEEP ALREADY CORRECTED THAT IS WORTH KNOWING: its third check is 'every doc-registry is registry-fed, permanent, and NAMED-ONLY (buapp's 'everyone' corrected back)'. A doc-registry carried by everyone loads one project's plans onto every other agent — so the named-only policy is load-bearing and was measured after it had actually gone wrong once.


Press this to watch the sweep resolve every registered project to its own named-only corpus — the
existing name kept rather than duplicated, a new project getting `<lowercased-code>-doc-registry`, an
unrootable project reported failed while the rest still index. Its own closing line is this claim's
sentence: *every registered project gets a named-only doc-registry, automatically.*
<cmd title="the sweep's own checks, without a running embedder">cd ~/autobot && npm run --silent smoke:doc-registry</cmd>

</claim>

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

<ontology label="a project's decisions are not searchable until somebody notices" scope="project:systemview-test" at="1798239767274">

<uses ref="concept:system:gap" relationship="what this document is — BUApp inventing an open question against an approved contract because the corpus the method names did not exist for their project; the fix is a boot sweep, not a capability"/>

<uses ref="concept:system:corpus" relationship="the subject — one registry-fed, named-only doc-registry corpus per registered project, created by default because the symptom of its absence is an empty search that reads exactly like 'never decided'"/>

</ontology>
