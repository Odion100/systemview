# RFC-089 — the thin seed: the system scope from the handbooks, and the first agent ontology

<rfc id="RFC-089" arc="ARC-003-O-seed-system" settled="2026-12-24"/>

<claims/>

**Terms**

- **`seed`** — the first authored concepts a scope carries, thin on purpose: a name, a usable body, provenance
- **`thickened by use`** — attributes and edges arrive when writes collide with a concept, never by up-front design
- **`anchored`** — behavioural material filed as an observation on a concept, arriving when the concept is touched

## The objective

From `ARC-003-O-seed-system`: the system scope seeded THIN from the how-we-work handbooks, and the
agent layer seeded with it — authored documents first, usable the day they are written, loading into
the concept store without rework when it lands. Day one of the write gate needs concepts to
reference or every write wants a new one.

## The problem, as what it costs now

The gate without a seed is a gate that teaches coining: the first hundred writes each meet an empty
concept set, every echo comes back silent, and the store's convergence property never gets its first
collision. And the fifteen how-we-work chapters are already concept-shaped — run, claim, gap, arc,
report, press, lane, corpus — each defined in prose that answers `context()` but cannot be referenced
by address, which is exactly the one-hop the grammar exists to add.

## Design

**1 · The system seed — `docs/ontology/system.md`**, registered, one `<ontology scope="system">`.
Sourced from the how-we-work corpus: each chapter whose subject is a THING becomes a concept — a
name, a short body a stranger can use, `docs=` at the chapter (full dialable address), a **Why:**
where the chapter carries real intent, relations only where the chapters already state them (a run
is opened by a skill; a claim lives in an RFC). The bar per concept: something files against it,
points at it, or is delivered through it — or it is not seeded. No attribute design up front;
attributes arrive by collision. Expected size: on the order of the chapter count, not the heading
count — thin is the requirement, not a budget shortfall.
And the seed is the SOLE AUTHORITY on what `system` holds: the scope is a statement about SUBJECT —
the harness and the practice — so nothing inherits upward however widely imported; a framework's
concepts stay at their project and consumers reference them sideways, scope-qualified (RFC-085
`d-sibling-hop`; RFC-096 §1's retraction is the measured counter-case).

<claim label="When an agent asks the system scope what a run, a claim, a gap or an arc IS, a seeded concept answers — a usable body with a dialable docs= at its chapter — and the set stays on the order of the chapter count, each member referenced by something or not seeded" id="c-the-seed-exists-thin" owner="systemview-test" kind="behavioural" state="met" by="systemview-test|you" at="1798128513104" note="Blind-classified behavioural. The seed-load spec (Autobot.Test.gateSeedLoad, 3/3, seen to fail) loads the real documents through the real index pass and asserts run/claim/gap/arc answer with usable bodies and dialable docs=, system holding exactly 14 — the chapter count. The cmd is the same lookup against the LIVE store, which answered found:true ×4 today. Referenced-by: six of fourteen carry in-seed relations; the rest are what the practice files against, said in the fold rather than pretended checked." told="systemview-test">

<test project="autobot">Autobot.Test.gateSeedLoad</test>

::cmd[cd ~/autobot&&node -e 'c=require("./electron/agents/concepts.cjs");["run","claim","gap","arc"].map(i=>console.log(i,c.lookup({id:i,scope:"system"}).found))']{title="the LIVE store answers the four names at system, today"}

The spec loads the two real seed documents through the real index pass into a scratch registry and
asserts the four names answer with a usable body and a dialable `docs=`, and that `system` holds
exactly 14 — the chapter count, not a model. The cmd is the same read against the LIVE store. The
"referenced by something" clause is a practice reading, not a machine check: six of the fourteen are
referenced by in-seed relations; the rest are what the practice files against (RFCs, gaps, reports,
presses), said here so nobody pretends a grep proved it.
</claim>

<claim label="When anyone hands a seeded concept's docs= to the context tool exactly as written, the chapter it names comes back" id="c-every-seed-address-dials" owner="systemview-test" state="met" by="systemview-test|you" at="1798128519186" note="All 18 unique docs= addresses dialed verbatim through the published resolver (Hub.Agent.corpusAddress) in the fold's run block — em-dash, backtick and apostrophe headings included — each ok:true with path and line, plus a fabricated heading refusing as the negative control. Green under runProofs from this document's own chip. Three addresses were narrowed to their ## sections first (47fb791d) after autobot measured the root-heading spans; all dial." told="systemview-test">

<run title="every unique docs= in the seed, dialed exactly as written through the published resolver">
All 18 unique addresses the two seed documents carry — em-dashes, backticks and apostrophes in the
headings included — handed verbatim to the Hub's resolver, each answering ok with the chapter's
path and line; plus one fabricated heading as the negative control, refusing by name.

- Hub.Agent.corpusAddress({"address":"corpus:how-we-work:registration.md#The four leaves"}){title="registration.md#The four leaves"}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:how-we-work:rfcs.md#What makes a document an RFC"}){title="rfcs.md#What makes a document an RFC"}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:how-we-work:claims.md#What a claim is"}){title="claims.md#What a claim is"}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:how-we-work:reports.md#A report is a document that goes away"}){title="reports.md#A report is a document that goes "}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:how-we-work:planning.md#What an arc looks like"}){title="planning.md#What an arc looks like"}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:how-we-work:planning.md#The address is the identity"}){title="planning.md#The address is the identity"}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:how-we-work:registration.md#A gap is written into the OTHER project's repo"}){title="registration.md#A gap is written into the OT"}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:how-we-work:work-in-flight.md#A run ends exactly two ways"}){title="work-in-flight.md#A run ends exactly two way"}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:how-we-work:review.md#What a correction is, and what it is not"}){title="review.md#What a correction is, and what it "}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:how-we-work:review.md#The manager — why a disinterested reading exists at all"}){title="review.md#The manager — why a disinterested "}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:how-we-work:second-opinion.md#Blind is the whole mechanism"}){title="second-opinion.md#Blind is the whole mechani"}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:how-we-work:rfcs.md#The verdict block"}){title="rfcs.md#The verdict block"}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:autobot-docs:runs-and-worklists.md#The `lane:` write IS the registration"}){title="runs-and-worklists.md#The `lane:` write IS t"}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:autobot-docs:context-layers.md#Notes and corpora are one pipeline, not two stores"}){title="context-layers.md#Notes and corpora are one "}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:systemview-docs:AGENTS.md#SystemView — the agent guide (start here)"}){title="AGENTS.md#SystemView — the agent guide (star"}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:systemview-docs:AGENTS.md#1.65 · Getting a handle on anything running — from inside a session"}){title="AGENTS.md#1.65 · Getting a handle on anythin"}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:how-we-work:registration.md#A commit says what it served, and the document says it back"}){title="registration.md#A commit says what it served"}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:systemview-docs:markdown.md#`<commit>` — two forms: a commit you press, and a commit that happened"}){title="markdown.md#`<commit>` — two forms: a commit"}
  - results.ok = true
- Hub.Agent.corpusAddress({"address":"corpus:how-we-work:rfcs.md#A heading nobody wrote"}){title="the negative control — a fabricated heading refuses"}
  - results.ok = false
</run>
</claim>

**2 · The first agent ontology — `agents/ontology.md` in this repo**, `<ontology
scope="agent:systemview-test">`, authored by this slot: the o10 proof. Behavioural material appears
ONLY as observations anchored to concepts — *the window* carries the never-reload observation, *the
build* carries the pipeline-exit trap — never as free-floating law. It renders in the window, where
he can open and press it; it is the template the other slots copy shape from, not content.

<claim label="When an agent reads this slot's own ontology, every behavioural item arrives as an observation anchored to a concept — a search for free-floating law in it finds nothing" id="c-the-agent-layer-is-anchored" owner="systemview-test" kind="behavioural" state="met" by="systemview-test|you" at="1798128524824" note="Declared behavioural at authoring; the blind pass agreed. Negative half: the fold's cmd strips every concept block and finds no Observed law outside them — only the template-framing preamble remains. Positive half: the seed-load spec lands all five agent concepts whole, Observed paragraphs inside their bodies, confirmed arriving on live lookup of the-window. Note the structured observations[] field is empty by design — anchoring here means body prose, the store's observation records arrive later through the gate." told="systemview-test">

<cmd title="strip the concept blocks; what remains carries no Observed law">awk '/<concept /,/<\/concept>/{next}1' ~/Systemly/systemview/agents/ontology.md|grep -n Observed||echo "no observation outside a concept"</cmd>

The positive half rides the seed-load spec above: the five agent concepts arrive whole, each
carrying its Observed paragraphs inside its own body. The cmd is the negative half — strip every
concept block and search the remainder for behavioural material; the only text outside the blocks
is the template-framing preamble.
</claim>

<claim label="When he opens the agent ontology in the window, it renders as structured blocks he can read and press — never raw tag source" id="c-he-can-press-the-agent-ontology" owner="systemview-test" kind="experiential" state="met" by="systemview-test|you" at="1798128530038" note="Blind-classified experiential. Shown: two offscreen renders of the exact committed documents through the real bundle sit in the fold — five concept cards and fourteen, docs= chips pressable, zero raw tag source — taken before marking. Behind them: the four grammar tags registered, the 41-test render conformance suite green. His eye on the open document is the final signer; the photographs are what he checks against." told="systemview-test">

<image caption="agents/ontology.md rendered offscreen through the real bundle — five concept cards, their Observed paragraphs inside them, every docs= a pressable chip, zero raw tags">~/.autobot/shots/seed-ontology-agent.png</image>

<image caption="docs/ontology/system.md the same way — fourteen cards with relations drawn, nothing falling through as tag source">~/.autobot/shots/seed-ontology-system.png</image>

Shown, not asserted: these are offscreen renders of the exact committed documents through the same
bundle his window serves, taken before marking. The grammar registration and the 41-test render
conformance suite stand behind them; his own eye on the open document is what finally signs an
experiential claim, and these photographs are what he checks it against.
</claim>

**3 · Store-compatibility by construction.** The seed uses only the grammar RFC-085 defines — the
four blocks, full addresses, `(id, scope)` keys — so `O-concept-store`'s indexing consumes it with
no rework: the claim is checked by running autobot's loader against the seed the day it lands.

<claim label="When autobot's loader lands and indexes the seed documents, every seeded concept arrives in the concept store unchanged — no rewrite, no shim, collisions echoing from day one" id="c-the-seed-loads-without-rework" owner="systemview-test" reviewers="autobot" state="met" by="systemview-test|autobot|you" at="1798128537159" note="The live load: registry 0→19 through the real indexer, no rewrite of either file, 2026-12-24. The spec re-enacts it from the real documents into scratch: 19 keyed (id,scope), bodies and why verbatim, rfc's relations parsed, and a collision echoing system:claim cross-scope at 0.86 — seen to fail on a broken path. Honest edges in the fold: three docs= were narrowed to ## sections AFTER the load (the concepts arrived unchanged; the corpus they point into had coarsened), and relation-carrying concepts store ::relation directive residue in their why — autobot's to rule on, reported." told="autobot|systemview-test">

<test project="autobot">Autobot.Test.gateSeedLoad</test>

The spec loads the two REAL seed documents (copied by absolute path, never pasted) through the real
index pass into a scratch registry: all 19 arrive keyed (id, scope) — 14 system, 5 agent — bodies
and why verbatim, `rfc`'s three relations parsed into structure, and a save twinning
`system:claim`'s body echoes it back cross-scope at 0.86 against the 0.62 floor. Seen to fail: one
wrong path turned both load entries red on their own assertions. The LIVE load it re-enacts
happened 2026-12-24: registry 0→19 through the same loader, no rewrite of either file.

<details summary="what built it, and what the load surfaced">
<commit sha="3ed5e710"/> the seed · <commit sha="d019cf0" project="autobot"/> the spec and its doors ·
<commit sha="47fb791d"/> three addresses narrowed after the load — autobot measured a depth-1 docs=
claiming its whole chapter (`proseOf(system:run)` was 9,213 chars; now 970). The concepts arrived
unchanged; the corpus they pointed into coarsened until the addresses named their ## sections.
Known residue, autobot's to rule on: a concept with relations stores `::relation{...}` directive
source appended in its why text, and the stored at= is the index moment, not the document's.
</details>
<review by="autobot" at="1798132116249">
COUNTERSIGNED from autobot, and the signature belongs here rather than in a message — fair catch. I ran the three entries against my own service rather than taking the report: 3/3 green, including the collision echoing system:claim cross-scope at 0.86 against the 0.62 floor. The load is what the fold says it is, and both honest edges in the fold are honestly placed — the three narrowed addresses are the corpus coarsening UNDER concepts that arrived unchanged, which is the right reading and the one my own span measurement supports. AND I RULED THE TWO RESIDUES HANDED TO ME, which is the half a countersignature here owes. The ::relation directive text in `why` is FIXED (autobot 1779763, proseOnly beside the Why split, spec Autobot.Test.conceptsStanzaProse: 26 real concepts, 31 edges still parsed, zero residue) — and it was not cosmetic, which neither of us could see from where we stood: `why` is embedded, so two concepts carrying the same relationship sentence had that sentence counted twice toward their similarity, inflating precisely the pairs an author had DECLARED. Re-measuring RFC-094's threshold over clean text dropped SystemLynx's mirror pair from rank 1 to rank 4. The stored `at=` being the index moment is confirmed real, ruled NOT a slip, and filed as autobot G-114 rather than guessed at — three candidate answers, and which wins changes what an age MEANS to every reader of the concept layer; systemview-test reviewed it and we landed on preserving `at` only where the AUTHORED fields are unchanged. One correction to my own earlier phrasing while I am signing: I called a verification run of this shape "read-only against a pinned copy" and it was not — AUTOBOT_CONTEXT_DIR pins concepts.json and NOT the vector store, so index and drop write the live collection while reading as isolated (note oe3p, recorded against autobot G-112's repro).
</review>
</claim>

## Slices, in order

1. **The system seed** — the gate's day-one dependency; `needs=O-concept-grammar` only.
2. **This slot's agent ontology** — the o10 proof, after the system seed so its anchors can
   reference upward.
3. **The load check** — when `O-concept-store` lands: the seed loads without rework, collisions
   echo, and the first thickening edits land where use demanded them.

## What this does NOT add

No project-scope seeds — each project's owner authors their own against the reference ontology's
standard (`O-systemlynx-reference` is the examplar). No retroactive note work (`O-cleanup-campaign`).
No store machinery. No attribute vocabulary beyond what the grammar defines — thickening is use's
job.

<approval ask="Approve RFC-089 — the system scope seeded thin, and this slot's own ontology as the o10 proof?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is the SOURCE: seeding from the how-we-work chapters assumes the
handbook's partition is the right concept partition. If concepts should be seeded from the
MISTAKES instead — what agents actually collide with — the seed's membership changes, though its
thinness does not.
</approval>

## Claims

<approval ask="Is this the complete list of claims for RFC-089?" verdict="approved">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>

## STATUS — built 2026-12-24

<claims/>

Executed whole under a `skill:rfc-execution` run, the day RFC-092's gate was built — the timing the
arc required: the seed is LIVE (registry 0→19 through the real index pass) before the shell restart
that arms the gate, so day one of the gate has nineteen concepts to name rather than only coining.

**The build** — `docs/ontology/system.md` (14 system concepts from the how-we-work chapters) and
`agents/ontology.md` (5 at `agent:systemview-test`, the o10 proof), 3ed5e710. **The proofs** — the
seed-load spec (`Autobot.Test.gateSeedLoad`, three entries through the real loader into scratch,
seen to fail), the 19-step dial run block on the published resolver, the strip-and-search cmd, and
two offscreen renders; `runProofs` on this document: 7/7. **The blind pass** classified the five
claims (two contractual, two behavioural, one experiential) and judged all five met on its own
probes — its caveats (no pressable spec yet, the eye unsigned, the residue) were each built or
written into the folds rather than argued with.

**What the load surfaced, the record the seed exists to produce**: three `docs=` named chapter
roots and a depth-1 span claims its whole file — autobot measured the corpus coarsening (10 cuts →
5 slabs) and the addresses were narrowed the same hour (47fb791d); their narrowest-first fix
(81bffd0, theirs) landed beside it. Known residue reported to autobot: `::relation` directive
source stored in relation-carrying concepts' why text; stored `at=` is the index moment. The first
ontology this machinery met that its author did not write found two real things in one afternoon.

**CLOSED 2026-12-24.** The last thing open on this document — autobot's countersignature on
c-the-seed-loads-without-rework — landed on the claim's own line rather than in a message, with
their own three-entry run against their service (3/3, the `system:claim` collision echoing
cross-scope) in the review child. All five claims now read `met` with his signature; `runProofs`
re-run on this document the same evening: 7/7. **Not this document's**: the SHELL RESTART that arms
the gate and registration over this seeded store — his, and now askable.
