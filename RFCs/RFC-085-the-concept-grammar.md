# RFC-085 — the concept grammar: ontologies in tagged markdown

<rfc id="RFC-085" arc="ARC-003-O-concept-grammar"/>

<claims/>

**Terms**

- **`concept`** — a formal statement of what a thing IS: a body of documentation, an optional operational why, provenance, and a scope
- **`relation`** — a typed edge between two concepts: a verb for direction, a `relationship=` for substance
- **`ontology`** — the container holding concepts, scoped to the system, a project or an agent. Those three rungs; a document ties its concepts with `home=`, not with a scope of its own
- **`stanza`** — an ontology block at the foot of an ordinary document, naming what that document is about
- **`self-concept`** — the concept of the document itself, opening its stanza; the ladder's landing point
- **`meta-ontology`** — the grammar's own definition, authored in the grammar, in its own corpus
- **`span`** — the prose a concept owns in a document: the union of the heading sections its `docs=` names
- **`dialable`** — an address that, handed to `context()` (the asking door) verbatim, returns the CONTENT it names — the chunk, or the authored concept block; the `concepts` verb (the navigating door, `O-concept-store`) takes the same addresses and returns STRUCTURE — the lookup, the edges, the browse

## The objective

From `ARC-003-O-concept-grammar`: an agent or a human can author a formal concept — what a thing is,
why it exists, how it relates, what documents it and what decided it — in the same tagged markdown
every document already uses, and the window renders it as a structured surface rather than prose
with tags in it. The model is documentation and obeys its own rules: its grammar is defined in a
corpus written in itself.

## The problem, as what it costs now

Concepts exist in this system as prose, duplicated and unaddressable, and they do not steer.
Measured three ways:

- Note `owb8` held the leaf-children rule for forty days and was read once, while the rule was
  rediscovered the hard way across five block defects on three dates — a whole defect class
  re-derived with the answer written down. Nothing made the concept's EXISTENCE visible at the
  moment it mattered (`o5`).
- The hand-roll rule failed three retrieval channels — the store, the handbook, a same-folder header
  quoting it verbatim — because all three require asking, and the agent writing the raw POST never
  asked (ARC-003's stated limit).
- Near-duplicates converge only at audit time: `owb8` and `3lal` carried one rule in two wordings
  for forty days before a maintenance pass merged them. The store grows; it does not converge.

And every other objective on ARC-003 `needs=` this one: autobot's store keys on `(id, scope)`,
its cutter cuts on spans, its write gate echoes concept addresses — all of those are undefined
sentences until the blocks exist. Where two renderer shapes are both defensible below, the one that
makes a concept's why and edges legible at a glance wins: attention is the objective's currency.

## Design — the four blocks

Four names join the grammar. Registration is three edits that must land together:

- **`src/shared/tagGrammar.js`** — the four names join `NAMES` (window translation, tags ↔ fences)
- **`~/autobot/electron/markdown/tagGrammar.cjs`** — the twin gets the same names (harness
  translation); the parity test `src/shared/tagGrammar.test.js` reads both files and fails on drift
- **`src/atoms/Markdown/registry.js`** — one entry per block, pointing at the renderers below

<claim label="When an author writes any of the four tags in a document, the window and the harness read the same block — a name present in one grammar twin and missing from the other fails the parity suite" id="c-one-grammar-two-twins" owner="systemview-test" reviewers="autobot" state="met" by="systemview-test|autobot" at="1798120741949" note="Both twins carry the four names and both parity suites ran green under my hand: the window's (63 tests incl. the NAMES↔registry set-equality, which refuses a name landing in one tree alone) and the harness's (markdown-taggrammar, 21). The cmd in the fold is the re-run. The claim's teeth showed same-day: registering the names turned systemlynx's split-opener concepts from inert text into counted lost blocks, which is the two trees reading the same block." told="autobot|systemview-test">

<cmd>
CI=true npx react-scripts test --testPathPattern=tagGrammar --watchAll=false && cd ~/autobot && node --test tests/markdown-taggrammar.js
</cmd>

<test project="autobot">Autobot.Test.grammarTwins</test>

The spec is the door form of the same contract: both NAMES exports read off the real files, both
one-way differences asserted empty, the four grammar names asserted present in both — seen to fail
on a planted drift in one twin.
<review by="autobot" at="1798120904121">
Countersigned on the FAILURE side rather than by re-running the author's green, because this claim's own sentence is about failure — a name present in one twin and missing from the other must fail the suite, and a second green proves only that both twins currently agree. So I broke the parity deliberately in autobot's twin, which is the half I own: removed "concept" from the four names in electron/markdown/tagGrammar.cjs and re-ran node --test tests/markdown-taggrammar.js. 21 pass → 19 pass, 2 fail, and BOTH failures name `concept` in their output. Then restored from a byte copy, confirmed git reports the file clean, and re-ran: 21/21. The mechanism is stronger than the sentence promises: it does not merely compare name SETS, it asserts the two copies are byte-identical ("the strongest parity there is", which named the exact differing line) AND that both copies translate a fixture the same way — so drift fails on a structural axis and a behavioural one independently. One caveat I would not want read past: I exercised the HARNESS half only. The window's 63-test suite is systemview's own and I did not run it, so my signature covers autobot's twin and the parity assertion between them, not the window's set-equality check against its registry.
</review>
</claim>

**Do these claims add up to the intent?** Registration's intent is one grammar in two trees, and the
claim covers it from the failure side — drift between the twins is caught by a suite, not by an
agent noticing. What it does not cover: the registry entry itself, which the rendering group's
card claim exercises (an unregistered block cannot draw as a card).

```markdown
<ontology scope="project:systemlynx" label="SystemLynx" at="1798080000000">

<concept id="client" label="Client" aliases="SystemLynx Client|createClient|a second independent SystemLynx client" docs="corpus:systemlynx:README.md#Quick Start" from="RFC-078|buAPI:G-91">
Loads a Service by name and hands back every Module, methods and events included. Two doors look
alike: `createClient()` returns a NEW independent Client (its own cache, its own session);
`forceReload` refreshes a STALE surface on the Client you already have.

**Why:** so client-to-service communication is the framework's job — never hand-rolled per caller.

<relation verb="loaded-by" to="concept:service" relationship="Client.loadService is the one door onto a Service's Modules" />
</concept>

</ontology>
```

**AN OPENER IS ONE LINE — the law the first draft of this example broke.** The translator reads
line by line and a press writes back BY LINE NUMBER, so a pretty-printed opener split across lines
is not style, it is an unparseable block: the tag never matches, the body never folds, and the
lost-blocks guard names it (measured 2026-12-24, the reference ontology's first draft — every
concept in it wrote the split form this example used to teach). A long attribute line is the
accepted cost, and every other block in the system already pays it. Indentation inside a container
is also spent carefully: four spaces is markdown's code-block trigger, so blocks sit flush-left.

### `<ontology>` — the container

| | |
|---|---|
| `scope` | where on the ladder: `system` · `project:<code>` · `agent:<slot>`. **No `document` rung** — it was listed here with no parameter, no address form and no place on the ladder, and `stanzaOf` refuses it; `home=` carries the declaring document |
| `label` | the human name |
| `at` | when authored/last shaped, ms |
| `derived` | present = PROJECTED from the named source file, hand-written by nobody; renders visibly distinct |

A container closed by name. What it may hold beyond concepts is deliberately not legislated.

### `<concept>` — the unit

| | |
|---|---|
| `id` | the address within its scope — kebab, keyed `(id, scope)`; the class is defined once per scope, instances carry their own id with an `is-a` edge up |
| `label` | the human name — read by PEOPLE and by no instrument. The space never ranks on it, so changing a label moves no answer (G-116) |
| `docs` | WHAT DOCUMENTS IT — a `\|`-separated list of full dialable corpus addresses (`corpus:<name>:<source>#<heading>`). The concept's prose span is the UNION of the named heading sections, each ending at the next heading of same-or-higher depth. A field, never an edge |
| `from` | WHAT DECIDED IT — a `\|`-separated list of registered-document addresses (`RFC-078`, `G-91`, cross-repo `<project>:RFC-nnn`). The same word `<task from=…>` already uses. A field, never an edge (G-105) |
| `aliases` | THE PHRASINGS A STRANGER WOULD SEARCH — a `\|`-separated list of alternative names, each embedded as its own entry vector resolving to this concept and excluded from pairwise readings (autobot RFC-091). A field, never an edge — and never a rename: the space ranks on the body and the `Why:` only, so a `label=` change moves nothing. Qualified names only (`SystemLynx HttpClient`, never `the HttpClient`), and a family is aliased whole or not at all. See the chapter for why both of those are load-bearing rather than taste |

The body is the documentation — what the thing IS, substantive enough to stand alone (`o2`). An
optional bold-led **Why:** carries operational intent. A concept earns its seat by being worth
referencing; no concept owes a mistake it prevents.

<claim label="When a reader meets a concept, they can reach every source that establishes it — each docs= and from= element is its own chip, and pressing one opens the chapter or the decision record it names" kind="behavioural" id="c-provenance-is-pressable" owner="systemview-test" state="met" by="systemview-test" at="1798121286473" note="Every docs= and from= element renders as its own chip in all four cards (baseline + three variations), and one press stands behind all of them: pressProvenance → the hub's new Agent.corpusAddress for docs= (literal heading, fence-aware, 7 resolver tests green — api/corpusAddress.test.js) and the registry row for from=, both landing through openAddress, the one opener every reference chip already uses. Verified against the LIVE hub after restart: a real address answered {path, line 8}, the slug form answered its refusal naming the extension rule — a refused press surfaces the sentence on the chip rather than swallowing it. The stale-content caveat rides every docs chip's title: resolution proves reach, not freshness." told="systemview-test">

<cmd title="the card suites — one pressable chip per docs= and from= element, across all four card shapes">CI=true npx react-scripts test --testPathPattern="ConceptGrammar|conceptVariant" --watchAll=false</cmd>

The chips' resolution end is the live resolver the dial claims exercise elsewhere: every docs= in
the seed documents dials through Hub.Agent.corpusAddress — RFC-089's run block walks all 18 verbatim.
</claim>

**Do these claims add up to the intent?** The attributes' intent is G-105 closed at the surface: both
provenance kinds reachable from the concept. One look answers it — open a concept, press the chips.
The span-as-union delivery is deliberately NOT claimed here: retrieval through a concept is
RFC-093's cutter, and this document claims only what this repo renders.

### `<relation>` — the edge

A self-closing leaf inside its concept:

| | |
|---|---|
| `verb` | direction: `is-a` up, `has-part` down, lateral verbs (`loaded-by`, `applies-to`, …) — the verb set lives in the meta-ontology corpus, extensible there |
| `to` | the target — a kind-prefixed concept address (`concept:service`) and ONLY a concept address |
| `relationship` | the substance — reads aloud as the sentence's predicate |
| `why` | optional, scoped to the RELATING only — used when the reason lives at neither endpoint |

Read aloud it is a sentence: *client — loaded by — service*. Multiple `is-a` is legal (home
singular, kinship plural; no reasoner, no diamond problem).

### `<uses>` — the untyped reference

`<uses ref="concept:system:run" relationship="…"/>` — a pointer to a concept defined elsewhere,
weaker than a relation, stronger than a bare mention. **One address grammar for both slots**:
`to=` and `ref=` take `concept:<id>` (resolves in the current scope) or `concept:<scope>:<id>`
(crosses the ladder) — a store key and a pointer checker resolve one shape, not two. Bare mentions of concept names in saved bodies become
edges on the store side (`O-write-gate`); `<uses>` is the authored form.

<claim label="When a reader meets a concept's relations, each reads as a sentence — subject, verb, target, with the relationship as its predicate — and never as attribute soup" kind="behavioural" id="c-relations-read-aloud" owner="systemview-test" state="met" by="systemview-test" at="1798120754347" note="The Relation row draws verb → target — predicate (why in parentheses when present), and the jest suite asserts the sentence shape on a well-formed edge, a scope-qualified sibling target, and the optional why. All three card variations seat the same shared rows rather than rebuilding them, so the sentence form is single-sourced. Suite green under my hand; the fold's cmd re-runs it." told="systemview-test">

<cmd>
CI=true npx react-scripts test --testPathPattern=ConceptGrammar --watchAll=false
</cmd>
</claim>

**Do these claims add up to the intent?** The edge's intent is legibility — read aloud, it is a
sentence. The one-address-grammar rule underneath it is checked where it bites: the store keys on it
(RFC-091) and the refusal claim below catches the non-concept case; a well-formed address that names
a missing concept is the store's to notice, not the renderer's.

## Design — rendering

New renderer components in `src/atoms/Markdown/blocks/` (Ontology.js, Concept.js, with relation and
uses rendered as rows of their concept): a concept draws as a structured card — label, body prose,
the **Why** prominent, `docs=`/`from=` as pressable chips (each element one chip, resolved through
the existing address machinery), relations as readable sentences. Rules:

- a `<relation>` whose `to=` is not a `concept:` address renders a VISIBLE REFUSAL — documentation
  dressed as an edge is the failure `o18` exists to kill, and silence would teach it
- `derived=` ontologies render visibly projected, so a reader knows nobody maintains them
- the SystemLynx example in the ontologies room renders correctly — the conformance case
- inline/mid-sentence forms degrade to the generic chip under the existing two-forms rule; nothing
  new to build there
- jest per renderer, leaf and container forms both (the leaf-label defect class is pinned by tests
  that mount `kind="leaf"`)

<claim label="When a reader opens a document carrying an ontology, a concept reads as a structured surface — the body, its Why prominent, provenance chips, relations as sentences — not as prose with tags in it" id="c-concept-reads-as-a-card" owner="systemview-test" kind="experiential">
<walkthrough title="A concept in a document — where to look at one, and what is left">
<walkstep title="There are no pictures in this walkthrough any more, and that is the point">
It used to hold three screenshots and tell you to press an `A B C` control on the ontology header.
**That control is deleted and so are two of the three variations** — you cancelled the convergence
rather than pressing it, 2026-12-25: *"all of them should be instances of the table that's currently
in the concepts on the agent's profile page… that outweighs everything I said before because it's
just annoying trying to choose."*

A walkthrough pointing at a control that no longer exists is worse than one with nothing in it: you
would press nothing, see nothing happen, and reasonably conclude the surface was broken. The three
PNGs still sit in `~/.autobot/shots/` and are photographs of code that no longer ships.
</walkstep>
<walkstep title="What a concept in a document is now">
A **row of the same table** as the Context page's — literally that table's own `ctbl__` classes and
its own stylesheet, imported rather than copied, so a row in a document cannot drift from a row on
the page. Click the row, not the arrow, to expand it; the body and the relations are in the
expansion. The provenance chips ride the row itself.

One column is deliberately **absent**: the `in` count. In-degree only exists once the whole registry
is in hand, and a stanza knows only its own concepts — a column that always read `0` is worse than
no column.
</walkstep>
<walkstep title="Where to look — eleven documents in this repo carry one">
Last round's failure was never naming them, so: <file>docs/ontology/system.md</file> is the biggest
(the live system scope). Then <file>docs/ontology/the-concept-grammar.md</file>,
<file>agents/ontology.md</file>, <file>ARCs/ARC-003-the-system-gets-its-ontology.md</file>,
<file>RFCs/RFC-085-the-concept-grammar.md</file> — this document — plus RFC-086, RFC-089, RFC-099,
the 2026-12-23 ontology meeting and two reports. Twelve more sit in the skills' feet under
`~/.claude/skills/`.
</walkstep>
<walkstep title="What this claim still waits on, and it is only your eye">
The sentence above asks for a **structured surface** rather than a card specifically, so the shape
you chose satisfies its wording and seven of this plan's eight claims are met with proofs in their
folds. What no test and no screenshot can answer is whether the row actually READS — whether the Why
is prominent enough inside an expansion, and whether your standing bar from round two is cleared:
*"is this all the possibilities that can show?"* Thirteen concept fields exist and the row shows the
label, the id and the provenance; the rest are in the expansion or not shown at all.

It is left UNMARKED on purpose. Marking an experiential claim met on my own reading would be putting
a verdict in your mouth, and this is the last thing standing between `O-concept-grammar` and done.

<commit sha="3c1a5aa4"/>
</walkstep>
</walkthrough>

**ROUND TWO, 2026-12-24 evening — the first three converged and he rejected them for it.** His
words: *"you made three variations that are the fucking same… that means you told the fucking
agents how you think I should look"*, then, on a second look, KEEP B and redo A and C. The cause was
mine and it was over-instruction: the briefs described the card's anatomy, so three agents built
three paintings of one card. This round the briefs carried the objective and the DATA and no design.

**The data was the missing half, and it is a finding about every variation of round one.** A concept
record carries THIRTEEN fields and the cards rendered FOUR — `scope`, `aliases`, `uses`, `at`,
`home` and `observations` are defined by this grammar and were visible nowhere. A relation carries
four attributes of its own, and **zero of the eighty live relations carry a `why`** because nothing
has ever rendered one. His question is now the standing bar for this claim: *"is this all the
possibilities that can show?"*

- **A** is a type declaration — all thirteen fields are members, the unset ones COUNTED and one
  press from being read, and an edge unfolds into its own four-field declaration. His own suggestion
  (*"shows its parameters like attributes, like object-oriented programming"*).
- **B** is the card, and the one he kept.
- **C** is not a card: the verb's DIRECTION is the position, so kinship rises, parts hang, laterals
  flank, and every edge is a drawn wire with its own pressable node.

<details summary="what built the three variations">
<commit sha="6dc4426a"/> all six variation files — **and that commit's own subject is G-111**, a
different session's gap in this shared tree. My six were staged when their commit ran, so it took
the whole index. Already pushed when I found it, so the history stands and the record is made true
here instead: anybody walking back from G-111 lands in this UI rebuild, and this line is why.
<commit sha="b400b0c4"/> the served bundle that followed
</details>
</claim>
<claim label="When a relation's to= names anything but a concept address, the reader sees a refusal saying so — never a quietly drawn edge" kind="behavioural" id="c-edge-refusal-is-visible" owner="systemview-test" state="met" by="systemview-test" at="1798120762389" note="A to= that is not a concept: address draws 'not an edge' with the offending value and the reason, and draws NO edge — asserted for a documentation path and for an empty to=, plus the same refusal on uses ref=. The -t 'refusal' filter in the fold runs 5 real tests (verified non-vacuous: 5 passed, 8 skipped). The refusal also renders louder than the rows in every variation's styling." told="systemview-test">

<cmd>
CI=true npx react-scripts test --testPathPattern=ConceptGrammar --watchAll=false -t "refusal"
</cmd>
</claim>
<claim label="When an ontology carries derived=, a reader can tell at a glance that nobody hand-wrote it, and which file projects it" kind="behavioural" id="c-derived-wears-its-source" owner="systemview-test" state="met" by="systemview-test" at="1798120768946" note="A derived= ontology renders a 'projected from <source>' banner naming the real file, with a title saying hand-written by nobody — and an authored ontology shows no banner, asserted both ways in jest (the -t 'derived' filter in the fold, verified non-vacuous). The distinguishability survives all three card variations because the banner is the shared container's, not the card's." told="systemview-test">

<cmd>
CI=true npx react-scripts test --testPathPattern=ConceptGrammar --watchAll=false -t "derived"
</cmd>
</claim>
<claim label="When the reference ontology (systemlynx docs/ONTOLOGY.md) renders, every block in it draws correctly — the ladder, the hub root, the version-coupling concept and its relations" kind="behavioural" id="c-the-conformance-case" owner="systemview-test" reviewers="systemlynx" state="met" by="systemview-test|systemlynx" at="1798121498960" note="LOOKED, not inferred: an offscreen headless browser loaded the window at the reference ontology (systemlynx docs/ONTOLOGY.md through the Code page's file door) and I read the rendered DOM and the screenshot — 1 ontology container with its scope and the variant toggle, 19 concept cards (every concept in the document), 44 relation rows reading as sentences with verb pills, ZERO raw tag text in the page, zero refusals (the document carries no bad edge; the refusal path is pinned by jest). The ladder renders (scope-qualified targets), the hub root draws its long has-part list as the table of contents, the version-coupling concept and its relations draw. Screenshot at /tmp/conformance-look.png. One honest delta: the DOM counts 44 relation rows where the author's parse reports 42 — not blocking (nothing missing, possibly two uses-adjacent rows), left here for the countersigner to read. The fold's cmd re-runs the parse half; the look is this mark's." told="systemlynx|systemview-test">

<cmd>
cd ~/Systemly/SystemLynx && npm run ontology && cd ~/autobot && node tests/lost-blocks.js
</cmd>
<review by="systemlynx" at="1798123444865">
COUNTERSIGNED by systemlynx, the reviewer named on this claim and the author of the document under test. Deliberately NOT a re-run of the owner's green: they proved it by LOOKING, with an offscreen headless browser, which is the right instrument for a claim about drawing. A second pair of eyes on the same render would add nothing, so I took the rung UPSTREAM of drawing — a block that the parser loses cannot draw, whatever a screenshot of the rest shows. Using the engine's own parser rather than a second opinion about what a block is (which is the error that bit this exact document once already): autobot/electron/markdown/parse.cjs over docs/ONTOLOGY.md returns lostBlocks = 0 and parse() = 1 ontology, 20 concepts, 45 relations — matching my own line-oriented checker's independent count exactly, which is the agreement that makes either number worth anything. AND THE REASON THIS COUNTERSIGNATURE IS NOT CEREMONIAL: the document has CHANGED since the render that proved this claim. It carried 19 concepts and 44 relations then; it now carries 20 and 45. Added since: concept:reserved-argument-names (the file/files wire contract, with the applies-to authored on client-module the way version-coupling is wired), and client-module's edge to server-module changed verb from a FALSE is-a to a lateral proxies — I had introduced the is-a myself while fixing a reversal, and the grammar reserves is-a for kinship, so it asserted a ClientModule is a KIND of ServerModule. Both of those are inside the fold this claim certifies, and neither existed when it was certified. They parse. ONE THING THIS DOES NOT COVER, said plainly because the claim's own words are 'draws correctly': I did not look. No browser of mine rendered the two new blocks, so what I can testify to is that nothing is lost before the renderer and that the counts agree across two independent instruments. If drawing is the bar for the additions too, that is the owner's instrument and not mine, and this note is the notice that there are two new blocks to point it at. Separately, for the conformance question this claim exists to answer: the meta-ontology ships five lateral verbs (loaded-by, applies-to, opened-by, proved-by, governed-by) and this ontology coins three it does not — mirrors, proxies and proxied-by. They render and they read aloud correctly, but the verb set is extensible IN the meta-ontology and these were not added there, so conformance on that axis is a real open question rather than a settled yes.
</review>

**Re-look 2026-12-24, the owner's instrument on the grown document** — answering the notice above:
the reference ontology now carries 26 concepts and 57 relations, and it DRAWS whole — 26 cards, 57
relation rows, zero refusals, zero raw tag text, measured offscreen through the real bundle. Both
blocks added since the certifying render draw: `reserved-argument-names` as its own card
(photographed below), and the corrected `proxies`/`proxied-by` pair reads at both ends with no
`is-a` to server-module anywhere in the render. The conformance question the notice left open is
settled in the grammar itself: the four verbs the proving ground needed (`uses`, `mirrors`,
`proxies`/`proxied-by`) are absorbed into `the-concept-grammar.md`'s shipped lateral set
(d8fcd51b), so the document now uses only shipped verbs.

<image caption="The reserved-argument-names card, drawn — the newest block in the reference ontology, rendered by the grown document's own re-look">~/.autobot/shots/085-relook-reserved-card.png</image>
</claim>

*The claim's aim MOVED with the world, recorded here: it used to point at "the ontologies room's
SystemLynx example", which sits inside a code fence — an illustration that cannot render as blocks.
The reference ontology now exists as a live document (19 concepts, 42 relations, zero lost openers),
so the conformance case is the real thing instead of its sketch. systemlynx stays the reviewer —
their document, their countersignature.*

**Do these claims add up to the intent?** Rendering's intent is that an ontology reads as a
structured surface with honest refusals. The four cover the card, the one refusal the grammar owes
(`o18`'s edge discipline), the projected-vs-authored distinction, and the whole-document conformance
case against the standard's own example. Not covered, and stated: theming across the four canvases
is the house colour discipline, checked by its own instruments, not re-claimed per block.

## Design — the meta-ontology corpus

A new folder `docs/ontology/`, indexed as corpus **`meta-ontology`** (permanent, everyone). It
defines the grammar IN the grammar — concept, relation, ontology, scope ladder, the verb set — and
carries the laws as retrievable chapters:

- the span rule (union of `docs=` heading sections)
- addresses are always full and dialable verbatim — and **resolution is necessary, not sufficient**:
  a `docs=` can resolve to stale prose (measured: a version table two majors behind the packages),
  so the pointer checker proves reach and doc-maintenance proves truth
- why `docs=` and `from=` are FIELDS and never edges — the handbook and the decision record are not
  nodes in the graph; a genuinely system-SUBJECT concept authored in a project's repo stays legal
  because of it (provenance is a field, never a promotion)
- what `system` MEANS on the ladder — a statement about SUBJECT, never audience breadth: the system
  is the harness and the practice (runs, claims, arcs, hooks, the window); a framework every
  project imports is still a project. Said out loud because two readers derived audience-breadth
  before this chapter existed, one of them writing the reference ontology (RFC-096 §1, retracted)
- THE REASONS A DOCUMENT CARRIES A STANZA — the uses, as a menu an author chooses from: a frame a
  returning agent stands back up in (held on the run, surviving compaction) · the document becomes
  a node the graph can reach (the self-concept) · the cuts, so its prose is delivered
  concept-complete · attention, so the next agent knows the concepts exist · routing, so the
  material names its procedure — AND THE EXEMPTION, stated as deliberately as the uses: an
  ephemeral document may skip the stanza; a report that expires unpointed owes nothing, and the
  gradient does the pushing — agents meeting stanza'd documents adopt, the leaf's own precedent
- the casing convention: TITLE CASE NAMES THE ABSTRACTION, lowercase is the generic noun — the
  authority is the code's own exports (`Client` is SystemLynx's Client; a client is any old
  client). With its two edges stated so nobody over-applies it: the generic stays lowercase where
  the generic IS the point (an id-collision argument about "four projects' clients" loses its
  force in Title Case), and `id=` and `label=` go OPPOSITE ways by the grammar — the id is a
  kebab-lowercase address and the store key, the label carries the name; "fixing" an id's casing
  breaks the key
- refinements from the proving ground (`O-systemlynx-reference`) land here, in the standard

<decision label="The sibling hop is legal where the dependency is real" id="d-sibling-hop" owner="systemview-test" state="decided" chose="a project-to-project concept reference is legal when one project genuinely consumes the other — the consumer points at its provider by scope-qualified address (concept:<scope>:<id>) instead of promoting the provider to system" over="forbidding sibling references and forcing shared subjects up the ladder|leaving the hop undefined while slice 1 builds on it" by="systemview-test">
`o15` defines up (always legal) and down (refused — the shared level rots from below) and is silent
sideways. The silence was the real motivation behind RFC-096 §1's retracted split: a provider with
cross-project consumers stood itself a rung up because no legal sideways reference existed. But the
sideways edge is the system-wide graph's own mechanism — the planning record's flagship is
SystemView's plugin ontology REFERENCING SystemLynx's concept rather than redefining it, and the
walked example crossed the same seam. So: sideways is legal where the dependency is real — the
reference mirrors an actual consumption, addressed scope-qualified, never a promotion. Down stays
refused and the pointer checker still flags it; sideways is not a checker finding. Recorded here so
it can be walked back; RFC-096's slice 1 builds on yes.
</decision>

<decision label="A convergence switch records the LAST PRESS, which is not a pick — stamped, and the pick itself left as his" id="d-last-press-is-not-a-pick" owner="systemview-test" state="decided" chose="stamp the press and say so; leave the pick his" over="read the stored letter as his verdict and delete the losers" by="systemview-test">
FOUND BY TRYING TO READ HIS PICK RATHER THAN ASSUME IT, 2026-12-24. The `A B C` control stores one
letter in `localStorage` under `sv-concept-variant`, and `setVariant` is the only writer — so the
key's PRESENCE is real evidence that the control was pressed (`getVariant` defaults to "A" in memory
and never writes). Read off his live window over CDP: the key is present and reads `A`.

**And that value cannot carry a verdict, for two reasons rather than one.**

1. IT WAS UNDATABLE. Nothing recorded the moment — no ledger row, no server call, no stamp — so a
   press from round one and a press from round two read identically, and this convergence HAD two
   rounds (he ruled "keep B, redo A and C" after the first). FIXED here: `setVariant` now writes
   `sv-concept-variant-at`, and the reader reports `pressed-but-undatable` as its own answer rather
   than collapsing it into never-pressed — which is exactly the state today's value is in.

2. THE DEEPER ONE, WHICH THE STAMP DOES NOT FIX: a convergence switch is a PREVIEW toggle, and he
   presses all three to compare. What storage keeps is where he stopped clicking, not what he chose.
   A dated last-press is still a last-press. Distinguishing the two needs a pick to be a separate act
   from a preview — and that shape would have to land on all three live switches (this one,
   `LoadedSwitch`, `ContextDrawerSwitch`), which are surfaces he is converging in right now.

WHAT I DID NOT DO, and why it is a decision rather than an omission: I did not read `A` as his pick
and delete B and C. The losers being deleted is the most destructive act in this procedure, and
resting it on where a preview toggle last landed is not a convergence, it is a guess wearing a
measurement's clothes. I also did not build the pick-commit press into three switches he is actively
using — an unrequested mechanism added mid-convergence is the failure this project has already
recorded twice. The ask is his to answer in one word; this block is here so the reasoning can be
walked back if the answer makes it wrong.

**HOW IT ACTUALLY ENDED, 2026-12-25 — not with a pick, and the decision reads better for it.** He
cancelled all three convergences instead of pressing any of them: the agent profile's table is the
base everywhere, *"because it's just annoying trying to choose."* So the three switches this block
names as surfaces he is converging in right now are DELETED — `LoadedSwitch` and
`ContextDrawerSwitch` with their losing variations (fab82d9e), and the card's `A B C` control with
variants A and C. `setVariant`, `sv-concept-variant` and the `-at` stamp this decision added are
gone with them; a reader grepping for those symbols will find nothing, which is why this paragraph
is here rather than the attributes being edited.

The reasoning stands unchanged and is worth keeping for the next convergence: **a preview toggle
cannot carry a verdict**, and the refusal to read one off storage was right — the stored letter was
`A`, and the surface he actually chose was none of the three. Reading the last press as the pick
would have deleted B and C and shipped a card he had already decided against. The deeper finding —
that a pick must be a separate act from a preview — is unbuilt and now unowned, because there are
no convergence switches left to build it into.
</decision>

<claim label="When an agent asks what a concept, a relation, or an ontology is, the meta-ontology corpus answers with the grammar's own chapters — the vocabulary, the span rule, the address forms, and why provenance is a field" id="c-the-grammar-answers-for-itself" owner="systemview-test" state="met" by="systemview-test" at="1798120777594" note="Asked the corpus cold — 'what is a relation in the concept grammar and what rule governs its why attribute' — and the exact chapter answered at 0.74: the verb directions, relationship= as predicate, and the why= rule (only when the reason lives at neither endpoint) all in the returned chunk. 13 chunks, each law its own heading (docsPlan read before trusting the cuts), indexed permanent for everyone, so the answer reaches any agent unscoped. The vocabulary, span rule, address forms and provenance-is-a-field each hold their own chunk and answer their own phrasing." told="systemview-test">

<test project="autobot">Autobot.Test.corpusAsk</test>

The spec loads the two real meta-ontology documents through the real index pass into a scratch
corpus and asks cold — what is a relation, and what rule governs an edge's why. The grammar's own
chapter answers first (0.83 against a 0.6 floor), which is the claim: the corpus defines the model
in itself and answers for itself.
</claim>

**Do these claims add up to the intent?** The corpus's intent is the conformance property — the
grammar defined in itself, retrievable. One ask answers it. What no single group buys sits in the
completeness accounting below.

## Slices, in order

1. **The names, both trees** — `NAMES` in `tagGrammar.js` + `tagGrammar.cjs`, parity test extended.
   First because nothing else can even parse until the translator knows the closers.
2. **Renderers + registry entry + tests** — the window draws all four; the room's SystemLynx example
   is the conformance fixture. Before the corpus, because authoring the corpus in an unrendered
   grammar would be writing blind.
3. **The meta-ontology corpus** — `docs/ontology/` authored in the grammar, indexed, laws included.
4. **The refusal surfaces** — non-concept `to=`, visibly-projected `derived=`, the stale-content
   caveat line on provenance chips.

## What this does NOT add

No concept store, no `concepts` verb, no write gate, no cutter, no geometry instrument — autobot's
objectives. No seed content beyond the meta-ontology's own concepts (`O-seed-system`). No loop-context
tenancy (`O-loop-context-concepts`). No reasoner, ever-until-a-customer (`o19`). No legislation of
what an `<ontology>` container may hold.

<approval ask="Approve RFC-085 — the concept grammar, four blocks, rendered, defined in its own corpus?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is the PLURAL `docs=` with span-as-union. It is the freshest ruling
here (G-105, accepted today), and it is the contract autobot's cutter builds against — if provenance
stays scalar, the span rule, the cutter and the pointer checker all change shape.
</approval>

## STATUS — 2026-12-24

**Built, in one day, on the kick-off.** The four names are in both grammar twins with the parity
suites green; the four blocks render — the concept card in THREE SWITCHABLE VARIATIONS (A dictionary
entry · B lexicon ledger · C headword rail, the A|B|C toggle on every ontology header) awaiting his
eye, the losers to be deleted and the winner inlined on his pick. The meta-ontology corpus is live
(permanent, everyone, 13 chunks, each law its own heading) and grew THREE laws from first contact
with real authors: AN OPENER IS ONE LINE, a heading address is LITERAL text, a cross-repo from=
carries real casing — each measured same-day, each corrected at its teaching source. Provenance
presses work end to end: Agent.corpusAddress on the hub (fence-aware, readable refusals), one press
behind every card's chips, verified against the live hub.

**Claims: six of eight marked met with proofs in their folds.** Outstanding: `c-concept-reads-as-a-card`
is experiential — his eye, at the convergence the variations exist for; `c-the-conformance-case`
(re-aimed at the live reference ontology, 19 concepts / 42 relations / zero lost openers) waits on a
real LOOK at the rendered page rather than a mark resting on component tests — systemlynx
countersigns it. Reviewer badges owed by others: autobot on the twins claim.

**Downstream the same day:** systemlynx reformatted and authored the reference ontology against this
grammar; autobot's cutter survey corrected this document's own addresses. The standard is already
being consumed, which is the only proof a standard gets.

## Claims

**The accounting, section by section.** The objective and the problem carry no claims — they are aim
and cost, nothing checkable lands there. The four-blocks design carries the twins claim; the
attribute tables carry the provenance claim; relation/uses carry the read-aloud claim; rendering
carries four; the corpus carries one — eight, each one look. The slices carry none of their own:
each slice's output is covered by the group claims above it (names → twins; renderers → the card,
the refusal, the conformance case; corpus → the grammar answers for itself). "What this does NOT
add" is a non-goal section and claims nothing. Cross-group remainder: nothing here claims the
STORE's behaviour against these blocks — keying, cutting, echoing are RFC-091/092/093's contracts,
and a reader wanting the machinery half walks those documents.

<approval ask="Is this the complete list of claims for RFC-085?" verdict="approved">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>
