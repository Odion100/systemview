# ARC-003 — The system gets its ontology

<arc id="ARC-003" owner="systemview-test" title="The system gets its ontology"/>

<members who="systemview-test|autobot|systemlynx" auto="systemview-test|autobot|systemlynx" project="systemview-test"/>

Decided in <file>reports/2026-12-23-ontologies-in-the-system.md</file> — nineteen decisions
(o1–o19), footer empty. The outcome is an arc because the model updates the write path, the
retrieval path, the procedures that teach both, and the documents themselves — several owners,
one model underneath.

<objectives/>

**What this arc builds, in one breath:** a formal concept model — concepts worth referencing,
relations with `relationship=`, scopes on the store's own ladder — authored in our own tagged markdown,
embedded in its own vector space, gating every write, measured by its own geometry, and adopted by
the procedures that already run. The WHY is attention, not retrieval (`o5`): knowing a concept
exists is what prevents the mistake — the flagship being agents who hand-rolled HTTP clients
against SystemLynx services while `Client.loadService` existed the whole time.

**Everything builds at once.** The grammar, the seed, the SystemLynx reference and the
stanza-practice are authored work that never waits on the machinery; the store, the gate, the
cutter and the instrument build beside them. The `needs` lines carry the only order. The shape
gets LEARNED at SystemLynx: its ontology is the proving ground — the one author who cannot be
fooled by his own model, feeding the grammar corpus its worked standard while everything else
ships.

## The grammar — the model in our own markdown

**The ground.** The tagged-markdown grammar already renders, presses, registers and is guarded:
58 block names in `src/atoms/Markdown/registry.js` (name → component), attributes and nesting in
autobot's `electron/markdown/tagGrammar.cjs` — hand-duplicated, held in sync by a parity test at
`src/shared/tagGrammar.test.js:232`. The ontology tags exist nowhere in that vocabulary yet: the
only files carrying them are the planning artifacts. The corpus machinery already supports
registry-fed corpora and heading addresses (`corpus:<name>:<source>#<heading>`,
`electron/agents/context.cjs:221`).

**Decided (`o2` `o4` `o5` `o15` `o16` `o18`):** an ontology is SUBSTANTIVE documentation, never a
manifest. A concept carries a body saying what it IS, an optional **Why:** line carrying its operational
intent — why it exists, covering both when to reach for it and what goes wrong without it, so a
reason acts in every scenario that touches the concept — a `docs=` field as its provenance, and a
scope on the ladder — system, project, agent, open upward to organizations; references flow up, never down.
A relation is a self-closing leaf pointing concept-to-concept ONLY — plain verb for direction
(`is-a` up, `has-part` down, `loaded-by`/`applies-to` sideways), kind-prefixed target, the
substance in `relationship=` — and an OPTIONAL `why=` for the edge that encodes a ruling, carrying the
history that explains the rule. A relation's `relationship=` and `why=` are about the RELATING only — the relationship
described, and why it holds. A concept is four things: a body saying what it IS, an optional Why
carrying its intent, `docs=` pointing at where it is documented in full, and a scope on the
ladder. And the edge discipline: `why=` only when the reason
lives at NEITHER endpoint — a why already in a concept's body stays there, because two copies
drift; the tell is a `relationship=` growing a trailing "— because…" clause. One home for everything, pointers for everything else: a concept lives in one
scope's ontology, an observation files against one concept, and every other concept named in a
body is an edge. No OWL reasoner, ever-until-a-customer (`o19`): the agent IS the reasoner, and
OWL contributes vocabulary only.

**A STATED LIMIT, found by the owners at dispatch and verified: the planning objectives here make a
concept exist, be correct, be findable, and be held-when-held — none of them makes one ARRIVE
UNASKED at the moment of the mistake.** The flagship's own history is the proof the gap is real:
the hand-roll rule failed three retrieval channels (the store, the handbook, a same-folder header
quoting it verbatim) because retrieval requires asking, and the agent writing the raw POST never
asked. The channel that closes this exists in production — a `tool.call` hook delivering
corpus/concept content at the moment of a matching call, `deliver: now`, the shape two live hooks
already have — and the write gate's dialable-verbatim addresses make a concept block a legal
payload with no glue. It is deliberately NOT smuggled into any objective here: it is a separate
piece on the hook path, and whether it becomes an objective of its own is a scope question the
approval did not cover. The no-injection ruling survives it either way: a hook is CARRIED by
choice and fires at a moment — armed attention, not a default load. Until that piece ships, a
flagship that fails ships its finding against delivery, and this paragraph is what makes that
reading the natural one.

<commit sha="5c06fec7"/>
<commit sha="431971f7"/>
<commit sha="cd547510"/>
<commit sha="84cff224"/>

<objective id="O-concept-grammar" owner="systemview-test" state="done" note="DONE 2026-12-25 — and the earlier BLOCKED state was a category error he corrected with heat the same night: a claim mark SETTLES A LIVING SPEC when his eye happens to land; it is never a gate, and no work queues behind it. RFC-085 reads 7 of 8 claims marked and met with proofs in their folds; the eighth, c-concept-reads-as-a-card, is experiential, carries its rewritten walkthrough, and stays honestly UNCHECKED until he happens to look — which blocks nothing and never did. Everything buildable is built. — Every blocker but his eye has since closed, each checked rather than remembered. The 093 dependency: RESOLVED — indexing-is-registering landed and the store holds stanzas (my own seed loaded through it). Reviewer badges: BOTH IN — autobot countersigned the twins, systemlynx the conformance case. Their notice (two blocks grown since the certifying render) answered 2026-12-24 by re-look: the grown reference ontology (26 concepts, 57 relations) draws whole — 26 cards, 0 refusals, 0 raw tags — reserved-argument-names photographed, the proxies pair at both ends, no false is-a; recorded in the claim's fold. The verb conformance question settled in the grammar itself: uses/mirrors/proxies/proxied-by absorbed as shipped laterals (d8fcd51b). And the grammar's own four concepts, sealed out of the store by the cross-pass hash skip (autobot G-112, systemlynx's find), were registered through the real functions — the store holds 23. THE BLOCKER THIS NOTE USED TO NAME IS GONE, AND NOT BY A PRESS — 2026-12-25. It read that the experiential claim closes on his A|B|C pick; he CANCELLED the convergence instead of pressing it (the agent profile's table is the base everywhere, `because it's just annoying trying to choose`), so there is no pick left to wait for. The card is now a ROW of that table, in the table's own classes and its own stylesheet, and the losing variations plus all three convergence switches are deleted (fab82d9e). Seven of RFC-085's eight claims are met with proofs in their folds; the two whose SURFACE changed today were re-verified rather than assumed — the four grammar blocks are still registered and the edge-refusal still draws from inside the row (35 cases green). BLOCKED ON ONE THING, AND IT IS HIS EYE: `c-concept-reads-as-a-card` is experiential and left UNMARKED on purpose, because marking it met on my own reading would be putting a verdict in his mouth. Its walkthrough was rewritten to stop pointing at a deleted `A B C` control and now names the eleven documents in this repo that carry a stanza, so a look costs him one file open. Nothing else about this objective is outstanding." told="autobot|systemlynx|systemview-test">
**what we are building** — the meta-ontology: the grammar of the model itself, authored in our own
tagged markdown (`o4`) and defined in its own corpus (`o18`), because the model is documentation and
obeys its own rules. An `<ontology scope= label= at=>` container holds `<concept id= label= docs=>`
blocks whose body is substantive prose saying what the concept IS, with an optional **Why:**
line — operational intent: why it exists, covering both when to reach for it and what goes wrong
without it; one element serves concept and relation alike (`why=`). A concept earns its seat by
being worth referencing. EVERY STANZA OPENS WITH ITS SELF-CONCEPT — the concept of the thing the
document IS (a skill's stanza opens with that skill, `is-a → concept:skill`, the class defined
once in its scope) — which is what makes every stanza'd document a node in the graph and gives
the ladder a place to land. Three strengths of connection, each with its element: the typed
relation when the relationship is sayable, `<uses ref= />` when the connection is real but
untyped, and in a saved body the bare mention. Relations are self-closing leaves —
`<relation verb= to= relationship= />` — pointing concept-to-concept ONLY (`o18`): plain verbs for direction
(`is-a` up, `has-part` down, `loaded-by`/`applies-to` sideways), kind-prefixed targets, the
substance in `relationship=`. `docs=` is a field on the concept, never an edge, and it is the provenance. A
concept carries its LEVEL on the store's own scope ladder (`o15`), references flowing up, never
down — and sideways between sibling projects where the dependency is real (RFC-085's d-sibling-hop:
the consumer references its provider scope-qualified, never promotes it). And the window renders all three tags as structured surfaces — an ontology must read as a
document, not as tag source, because agents and the user meet it in the window.

**requirements** —
- the grammar document exists, registered and indexed as its own corpus, defining concept, relation,
  ontology, the verb set with its three directions, `relationship=`, `docs=`, the why (one element,
  concept and relation alike) and the scope ladder — and it carries its own stanza, eating its own food
- `<ontology>`, `<concept>` and `<relation>` render in the window as structured blocks — never raw
  tag source; a relation's optional `why=` renders when present
- the meta-ontology defines `why=` as optional with its one rule: only for the edge whose reason
  lives at neither endpoint
- a relation whose `to=` is not a concept address renders a visible refusal — documentation dressed
  as an edge is refusable, not absorbed
- the SystemLynx example in this report renders correctly as the conformance case
- a concept's why renders prominently when present
- `<uses>` is registered alongside the three; `derived=` renders distinguishably, so a reader can
  tell a projected ontology from an authored one
- a stanza's self-concept resolves as the document's address in the graph — the ladder's landing
  point
- the existing guards (fence-check, lostBlocks, leaf registration) pass on documents carrying
  stanzas, with a test against the new container blocks
- the grammar corpus defines every verb shipped in any stanza, and documents the no-reasoner
  posture (`o19`) with its revisit condition
- the grammar corpus teaches the ROOT-CONCEPT shape: a scope's top layer is honestly hub-shaped —
  a framework's root carries a long relation list because it defines the whole, LONG BUT NOT
  TOTAL: the root lists the majors as a table of contents, the parts carry their own structure
  one hop down, and the payoff is orientation — the root's fan-out is the map a cold reader
  lands on
- the meta-ontology states how CLASS and INSTANCE stay sensible: classes are authored, instances
  are mostly PROJECTED (`o7` — the census is recomputed, never maintained), and an authored
  instance buys its seat by being worth referencing — the projector enumerates, the author
  curates; a second up-verb (`kind-of` beside `is-a`) is added
  only when a real confusion arrives, never pre-built — and MULTIPLE `is-a` EDGES ARE LEGAL:
  a basketball is a kind of ball and a kind of sphere; home is singular (`o16`), kinship is
  plural, and with no reasoner nothing inherits, so the diamond problem cannot exist here

<commit sha="37722828"/> <commit sha="545381b0"/>
<commit sha="7b54223f" project="autobot"/>
<commit sha="f4c79fd5"/> <commit sha="f82ee4a0"/>
<commit sha="32bed1a7"/>
<commit sha="3c1a5aa4"/> <commit sha="88a3d294"/> <commit sha="45c6e4d2"/>

<commit sha="c379e51c"/>
<commit sha="a4fe7070"/>
<commit sha="2695f4bd"/>
</objective>

<objective id="O-dynamic-projection" owner="systemview-test" state="done" needs="O-concept-grammar" note="DONE 2026-12-26 — RFC-086 executed to STATUS (5/5 met+proved, 0d7534bc), and the four requirements map onto its proven claims one to one: a registry name appears on regeneration with no hand edit (the regeneration check diffs committed vs in-memory, proven to bite by tampering); derived= names the real sources and a missing/unparseable/renamed source refuses loudly, nothing partial, the write path proven to touch no file; a hand edit fails the check naming the file and the remedy; projected concepts dial exactly like authored ones (saved spec on autobot's own doors, plus live — concept:system:block-ns answers with its is-a resolving to the authored parent). Three derived files, not one: blocks (62), registration leaves (4), capabilities (17). The sync retirement landed in autobot's shape rather than this objective's sentence — NAMES stays hand-written (their CJS/ESM boundary makes a generated copy a build-time coupling), and a third witness (Test.grammarTwins) polices staleness in the repo where the edit happens, covering NAMES, INLINE_NAMES and FLOOR; the decision record is in RFC-086." told="autobot|systemlynx|systemview-test">
**what we are building** — `o7`'s dynamic half, given its shape: a PROJECTOR that reads what the
code already knows and emits `<ontology derived="<source>">` blocks in the grammar — never
authored, never maintained, regenerated from the thing they describe so they cannot drift. First
target: the block vocabulary — `src/atoms/Markdown/registry.js` maps the 58 names to components,
and the attributes and nesting live in autobot's `electron/markdown/tagGrammar.cjs`, where the
names are hand-duplicated today and held in sync only by a parity test
(`src/shared/tagGrammar.test.js:232`). The projector reads both — every registered block becomes a
concept — and can RETIRE the hand-duplication: the projection becomes the sync the parity test now
polices. Same mechanism extends to document kinds and states, and the capability tables
`tests/app-contract.js` guards. `derived=` names the real source file, and a renamed source breaks
the projection loudly.

**requirements** —
- a projection exists for the block registry: a name added to the registry appears in the
  projection on regeneration with no hand edit
- `derived=` names the real source file, and a missing or unparseable source fails the projection
  loudly, never silently
- hand-editing a projected block is detectable — a diff against regeneration fails a check
- projected concepts are addressable and retrievable exactly like authored ones — one grammar, one
  store
</objective>

## The store, inverted — concepts embed, documentation is delivered through them

**The ground.** The store lives in autobot: `electron/agents/context.cjs` (the whole
`mcp__context__` surface), the corpus engine in `electron/agents/docs.cjs` (hash-incremental:
an unchanged file costs zero embedding calls, docs.cjs:489), the vectors in `vectorStore/`.
Chunking is by heading, the cuts are invisible, and `docsPlan` exists only to make their rot
visible. `remember()` already runs a near-dup check in its write motion (context.cjs:737) — an
advisory embryo of the gate. The measured failures this section retires: `owb8`/`3lal` holding one
rule in two notes for forty days; fifteen of twenty-six notes in one scope being one situational
conclusion wearing different words; empty answers reading as "unrecorded."

**Decided (`o3` `o11` `o12` `o13` `o14` `o16` `o17`):** concepts are what EMBEDS — their own
vector space, never shared with the chunk index — and existence is a LOOKUP against an enumerable
set, not a ranked guess. Documentation is DELIVERED through concepts, concept-complete: the stanza
defines the cuts, the chunk is transport. Saving REQUIRES naming a concept — the forced search
makes the store converge instead of grow — and classifying is where the rule meets you: one
behavioural trap hook, one injected line, nothing more. Vector search IS ontology maintenance:
the geometry is the instrument, read within scope. Nothing is thrown away: every corpus, file and
chunk stays; what the index holds changes. Coverage is use-driven (`o17`) — nobody sits down to
write a model; holes get plugged where work touches them.

<objective id="O-concept-store" owner="autobot" state="done" needs="O-concept-grammar" note="DONE. Odion declared settled='2026-12-24' on RFC-091's leaf and signed all sixteen claims (committed as 1464cf4, his press having landed in the working tree). All sixteen read met, with 36 proofs green and systemlynx's countersignature in. Every plan settled is done. — I held this at `doing` this morning on two grounds and both are answered rather than waived. The leaf carried no settled= — it does now, and that is his declaration to make, not mine to infer. And I had G-109's c-the-twin-retires standing against it: checked rather than remembered, that claim lives on G-109 itself, which is a gap I own and whose fix supersedes a premise in three others — not an outstanding obligation of this plan. A gap filed against a built thing is not the built thing being unfinished. — And the store is no longer theoretical: as of today it holds 19 registered concepts — 14 at system from the how-we-work chapters and 5 at agent:systemview-test — loaded by RFC-089's seed through the index pass this objective's sibling built. lookup and ask both answer against it live. The one thing still outstanding is not this objective's: the SHELL restart that puts the `concepts` verb in his own session's tool list, which is Odion's." told="systemview-test|autobot|systemlynx">
**what we are building** — the concept store (`o13`, `o14`, `o15`): concepts get their OWN vector
space, holding concept bodies only — never shared with the chunk index, because `o14`'s instrument
only reads true where concepts are measured against concepts. Beside it, an enumerable registry of
the concept set: existence is an exact LOOKUP by id and scope, never a ranked guess. Each concept
carries its scope, its `docs=` field and its edges. Search is scope-filterable, because the
geometry's verdicts are only sharp within a scope (`o14`), and sharp only WHERE NOTHING DECLARES
THE DISTINCTION: an explicit relation between two converging concepts is the author's own statement
that the closeness is intentional, downgrading duplicate-suspect to declared-distinct (the proving
ground's counterexample: `node-client` and `browser-client` — near-identical bodies, correctly two,
"parallel files, not a shared core"). Undeclared same-scope convergence stays the duplicate
suspect; cross-scope convergence is a finding to read — homonym, edge wanted, or misfiled. The
store reports converging pairs within a scope as a standing instrument reading. The legacy chunk
index stays untouched behind it; its end state is the cleanup campaign's outcome, not this
objective's.

**requirements** —
- a concept is writable, updatable, and exactly retrievable by id and scope — existence answered by
  lookup, not similarity
- the store's agent-facing surface is a `concepts` VERB on the context MCP: the navigating door
  beside `context()`'s asking door — exact lookup, scope browse, edge
  traversal, the instrument's findings — exact in, structure out; not a second way to ask a
  question but the second OPERATION o12 names, exposed
- semantic search over the concept space returns authored concept blocks carrying their age — never
  chunk excerpts
- the concept space contains no chunk embeddings
- scope is a SEARCH CONSTRAINT, not a post-filter: a concept outside the asked scope never
  occupies a rank slot, so narrowing changes which concepts are COMPARED rather than which survive
  — proven by a planted out-of-scope near-twin that a global search ranks and a narrowed search
  never does, with the narrowed scores read off a comparison it was absent from
- embedding runs on the concept BODY, never the name
- a concept carries ALIASES — several names, one home — and a merge mints one: the retired
  concept's name lands on the survivor's alias list rather than dying
- ALIASES REACH THE SEARCH, NOT ONLY THE LOOKUP — his instruction, not to be glossed over: *"sometimes
  you search something and you don't get the right thing back — adding aliases into the search."* A
  query phrased in an alias's vocabulary finds the concept even when the body never uses that
  wording — while the instrument's geometry stays body-only, so alias matching never pollutes
  convergence readings (the mechanism is the store's to choose; alias entry-vectors mapped to the
  concept id and excluded from pairwise readings is one shape that satisfies both)
- a cross-scope edge (project concept → system concept) is stored once and traversable from both
  ends
- every dial is LOGGED — which concept, by which session, when — so touch-history exists as raw
  material for the monitor surfaces (room 1's Context tab: held beside touched, ages, the
  compaction cliff) without the store knowing anything about rendering
</objective>

<objective id="O-write-gate" owner="systemview-test" state="done" needs="O-concept-store" note="DONE. Odion settled RFC-092 (settled=2026-12-24 on the leaf, his press, committed 09faa7ba) and signed all ten claims — every plan settled is done, the same rule O-concept-store closed on this morning. The record: 10/10 met with specs in their folds (runProofs 24/24 through the Autobot.Test.gate* doors), all four reviewers=autobot claims countersigned on independent fixtures, both countersign caveats built the hour they arrived. The one thing outstanding is not this objective's and never was: the SHELL RESTART that puts the gated MCP face in front of live agents — his lever, asked. Until it, agents save ungated against a store that is now seeded (19 concepts) and clean-addressed, so day one of the armed gate teaches naming rather than only coining. The Autobot.Test doors remain G-109's interim; they retire when the context verbs grow a service front." told="autobot|systemlynx|systemview-test">
**what we are building** — the gate inside the MCP verbs (`o11`, `o12`, `o16`): `remember()`
requires a concept. The save begins with an exact existence check — the same name IS the same
home, so a hit UPDATES that concept's observations rather than adding beside it; genuinely new
coins a concept through the grammar. And every save ECHOES: the verb's return value is a vector
search over the concept space — nearest by embedding, not by edge — so the writer sees what the
note landed next to the moment it lands. A near-duplicate is the writer's to UNDO — `supersedes`
and `forget` are the correction, and the verb never blocks a save on similarity: refusal is for
structure the machine can verify, the echo is for judgment only the writer can make. Each echo is
also the geometry instrument at save grain — a concept that comes back hot on save after save is
the fold signal, fired for free at the moment of writing. Mentions of other concepts in the body become edges with no second parameter
(`o16`). One behavioural trap: a save classified under a behavioural concept gets one injected
line — "behavioural notes are reviewed by these standards", with the pointer — and nothing more:
no scale, no evaluator, the smallest thing that meets the moment. And `context()` goes concept-first: a subject hits the concept set, a hit returns the
authored block with its age, no hit falls back to chunk search (`o13`). The gate must cost what
`remember()` costs today — a heavy gate gets routed around (`o12`'s own constraint). And it is an
UPGRADE, not an invention: `remember()` already runs a near-dup check in its write motion
(`electron/agents/context.cjs:737`) — the gate turns that advisory check into the required
concept step.

**requirements** —
- a `remember()` naming no concept is refused, with the nearest existing concepts offered in the
  refusal — never silently accepted
- the forced search matches aliases as well as primary names — the lookup is forgiving where the
  home stays one
- every save's return carries the nearest concepts by vector, silent below a DECLARED threshold
  (a named constant, not a magic number) — proven with a case on each side of it; a clean save,
  the common case, costs nothing to read
- a near-duplicate is undone by the writer, never prevented by the verb — a save blocked on
  similarity is a refusal the gate does not own
- saving onto an existing concept UPDATES it: the fourth observation lands on the concept, not
  beside it as a fourth note
- concept names in a saved body resolve to edges readable from the concept with no extra parameter
- the behavioural hook fires at the classification moment and injects the standard, once per save
- `context()` with a subject answers from the concept set first and returns the authored block; a
  miss falls back to chunk search and says which layer answered
- the return is CONCEPT-ANNOTATED: a chunk from a stanza'd document arrives
  under the concept that owns its span — its why and edges as onward leads — so answers come
  back pre-oriented, not as naked excerpts
- the empty answer splits three ways and says which: concept hit · chunk hit with "no concept
  covers this" (a coverage finding, fired for free) · true miss — the unrecorded-or-badly-phrased
  ambiguity dies
- the refusal points at the meta-ontology's doctrine, not only at a missing parameter
- a typo'd concept name does not silently coin a new drawer — coining is its own visible path
- no list-valued concept parameter exists; the one-home rule is structural, not advisory
- EVERY ADDRESS THE GRAMMAR WRITES IS DIALABLE VERBATIM: a `docs=` or `to=` value handed to
  `context()` exactly as it appears in a block returns the chunk or concept it names — so an
  injected concept block carries its own retrieval, and a pointer costs one dial instead of a
  derivation — the drift solve's third leg: skills thin back to pointers because the pointer got
  as cheap as the restatement.

<commit sha="68b3aa46"/>
</objective>

<objective id="O-chunk-by-concept" owner="autobot" state="done" needs="O-concept-store" note="RFC-093 is BUILT and its fifteen claims are all marked met, each with a pressable spec in its own fold — runProofs on the document is 59 green (fifteen claims; the count is higher because a test chip resolves to a namespace and runs every entry in its file). Four slices landed: the pointer checker with thirteen kinds and the corpus doors on Autobot.Test, indexing-as-registering with slice 4's retire half, span-aligned cuts, and span-ordered delivery. Measured against the real tree throughout: 512 documents across 31 corpora re-planned byte-identical, and 22 of SystemLynx API.md's 24 chunks carrying their concept with span parts once its ontology registers. — DOING AND NOT DONE, for two reasons that are not mine to close. RFC-093 carries no settled= and I am not declaring one while two claims — c-a-concept-delivers-its-whole-span and c-publishing-a-stanza-registers-its-concepts — carry reviewers=systemview-test and await a countersignature. And it is unobservable from inside the window until a SHELL restart, which is Odion's: registration rides the index pass in electron/agents/docs.cjs, the running shell predates that wiring, and the live concept store at ~/.autobot/context/concepts.json holds zero concepts today. Measured, not assumed. — What this objective does NOT close, said here rather than left to be inferred: G-107, the resolver still reading a heading inside a code fence as a heading — the checker works around it by asking the cutter instead, and injected context and subscriptions still go through the resolver. And G-106, a registration refusal reaching nobody when the writer is a file write. Both filed and open, both mine. — CORRECTING MY OWN NOTE ABOVE, same day. It says the live concept store holds zero concepts until a shell restart. That was measured and true when written and went stale within hours: RFC-089's seed registered 19 concepts through this objective's index pass — 14 at system from the how-we-work chapters, 5 at agent:systemview-test — and eight files of how-we-work are now span-cut. The restart arms a gate with an audience, not an empty one. Verified myself rather than taken on the relay that told me. — The objective stays done. What the seed surfaced is recorded here because it is the first time this machinery met an ontology somebody else wrote, and it found two things in an afternoon. — NOT MINE, REPORTED TO THE SEED'S OWNER WITH THE MEASUREMENT: three of the nineteen concepts name a DOCUMENT'S ROOT heading, and a depth-1 span runs to the end of the file — so system:run claims all ten sections of work-in-flight.md, review eight, second-opinion five. Measured cost: work-in-flight 10 heading cuts to 5, second-opinion 7 to 3, and proseOf(system:run) returns 9,213 characters, the entire chapter, as one concept's span. The cutter is obeying the design; the addresses are too wide, and the fix is three docs= values naming the ## section rather than the # root. — MINE, AND FIXED (81bffd0): where a precise ## claim sat inside one of those root claims, which concept owned the section was decided by the concept store's ROW ORDER — indefensible once real data was under it. Spans are now assigned narrowest-first; the precise claim takes the section it named and the wide claimant still delivers its whole span, because delivery resolves by address across every chunk its headings name rather than only the regions it owns. 75 checks, and the suite's old absorbed-heading assertions went red and deserved to." told="systemview-test|autobot|systemlynx">
**what we are building** — delivery becomes concept-complete (`o13`): where a document carries a
stanza, `docsIndex` cuts it by the concepts' spans — the stanza defines the cuts — and retrieval
through a concept delivers the whole span, never a mid-subject slice; heading-based chunking stays
for documents with no stanza — OPTIONAL-AS-GATE, REQUIRED-AS-FACT: no pipeline ever refuses an
unstanza'd document, and the world converges anyway — new documents born stanza'd by
the authoring skills, old ones converged by touch and by the campaign, the quality gradient the
only enforcement needed. The leaf precedent exactly: nothing requires one, a document without one
just answers worse, so everyone writes them. `docs=` pointers are heading addresses, so prose edited under a
heading does not rot them. AND INDEXING IS THE COLLECTION EVENT — the index pass parses the stanza and writes its concepts to the concept store in the same motion that cuts
the chunks, so the stanza is to the concept store what the leaf is to the registry — SAVING IS
REGISTERING. No separate registration verb exists for an agent to forget; hash-incremental means
an unchanged document costs nothing and a changed stanza re-extracts only itself. And the outer
ring: a pointer checker — a script, zero intelligence —
that walks a corpus and reports every `docs=` and every relation target that fails to resolve
(file, heading, symbol). The inner ring (prose drifting under a resolving pointer) belongs to the
instrument and doc-maintenance, not to this script.

**requirements** —
- a document carrying a stanza chunks by concept spans; removing the stanza reverts it to heading
  cuts
- indexing a stanza'd document writes/updates its concepts in the concept store in the same pass —
  authoring the stanza is the whole act of publishing it, and a grep for a separate concept
  registration verb finds nothing
- and the rule runs BACKWARDS — retiring is de-registering: a document leaving the registry takes
  its concepts out of the store in the same motion, so nothing answers from a dead home (the
  measured failure: a hand-deleted note's vector entry outranking the fresh chapter 0.84 to
  0.77); an edge whose target's home retired is a pointer-checker finding
- retrieval through a concept delivers the concept-complete span
- editing prose under a pointed heading leaves the pointer resolving
- the pointer checker runs over a corpus and names every unresolvable `docs=` and edge target, and
  is runnable by hand and by maintenance — down-ladder references (`o15`) are among what it flags
- the checker is proven against a planted unresolvable of EACH kind — a missing file, a resolving
  file with a missing heading, a missing symbol, and an edge whose target concept's home retired —
  and a clean corpus returns empty rather than erroring
- an unstanza'd corpus shows identical cuts before and after — a regression suite proves nothing
  moved for documents with no stanza
- re-indexing stays hash-incremental: an unchanged file costs nothing under the new cutter

<commit sha="f5b4d22f" project="autobot"/>
</objective>

<objective id="O-geometry-instrument" owner="autobot" state="done" needs="O-concept-store" note="DONE 2026-12-24. RFC-094 IS BUILT — all four slices, eight claims met, 26 proofs green, 18 suite checks, and the neighbours still hold (concepts 60, context 177, context-gate 17, chunk-by-concept 75, pointer-checker 23). WHAT IT WAS ACTUALLY HELD ON, AND IT WAS NEVER HIS PRESS. This note used to say it waited on settled= as his declaration. RFC-076 §2 requires every claim met AND CO-SIGNED before settled=, so the hold was never his attention: it was two outstanding countersignatures, which were mine to drive and are now in. systemlynx had replied in the document saying exactly what they wanted first — a re-run against the LIVE store, the first three walks having scored a scratch copy. THAT RE-RUN IS DONE: 26 concepts, 59 relations, all 325 pairs, declared column asked of declaredBetween. Their finding reads DECLARED (has-part) at 0.8141 rank 1 — the instrument never misread it — and findings({min:0.88}) returned ZERO duplicate-suspect over the live store AS IT STOOD 2026-12-24 (26 concepts, 59 relations); by 2026-12-26 the same call answers 134 over 111 bodies — the instrument unchanged, its input quadrupled when RFC-086 landed the projected families, which is a census moving because somebody did something right, not a regression. Commits b7f95d1, fe99e36 and 20f2c56 on ElementLocator, all pushed. THE THRESHOLD WAS MEASURED AND IT OVERTURNED A PREMISE OF THE APPROVED DESIGN: server-module/client-module — the pair RFC-094 twice calls the ceiling — is rank 125 at 0.6499 against live, because near-identical method surfaces are not near-identical bodies. DUPLICATE_AT=0.88 clears the highest genuinely undeclared pair by 0.1028, and at it the reference ontology yields ZERO duplicate suspects, which is the design's primary requirement. FOUR WALKS, FOUR HOLDS, AND THE MARGIN ONLY EVER WIDENED: 0.04 → 0.066 → 0.103 → 0.1028. The figures in the first version of this note (rank 83 at 0.6947, an empty band from 0.84) were from the contaminated pass and are superseded, named here rather than quietly dropped. FIVE DECISIONS, THREE OF THEM CORRECTIONS TO THE APPROVED DESIGN, all recorded in the document where they can be walked back. G-110 IS CLOSED BY BUILDING IT rather than declining it — the shared-name reading keys off the head token and fires only where the bodies do not converge, and its first run over the reference standard found three same-head pairs §7's own guard did not name. WHAT IT SAID ABOUT OUR OWN SEED, which is the first thing it was built to be able to say: 'what is a claim in an RFC and how do I write one' answers from three sections NONE of which any concept claims, and lands between system:claim and system:rfc at 0.657 against 0.607. ALL EIGHT CLAIMS MET AND ALL FOUR REVIEWED CLAIMS CO-SIGNED, which is what RFC-076 §2 asks before a plan is settled: systemview-test's two (c-the-instrument-cannot-write, c-the-pass-points-at-the-instrument) and systemlynx's two at a19e22b, signed on the live account and their own reading rather than on the ask. G-110, the gap serving this objective, is resolved on its leaf. WHY THIS READS DONE WITH NO settled= ON RFC-094's LEAF, and it is a recorded decision rather than an oversight: settled= is a statement about the DOCUMENT and an objective is not a document. The precondition RFC-076 names is met, every requirement above is discharged, and O-retrieval-procedures was waiting on this objective alone — so holding it at doing behind a press RFC-076's own §6 assigned to no slice would gate real work on a formality. The leaf is left for whoever presses it and nothing downstream waits on that; if that reading is wrong, this sentence is where to start. THE REVIEWER'S PROSE VERDICT, which is the half no instrument can give: four of the five declared pairs above 0.78 hold, and node-client/browser-client FAILED — 'parallel files, not a shared core' states the relation and not the distinction, so it tells a reader nothing about which of the two they want. Fixed at systemlynx 5bfb3ac. They signed anyway and said why: the claim is about the instrument reporting declared-distinct, and the right answer to a prose defect is to fix the prose rather than withhold a signature for a property nobody claimed. TWO READINGS, TWO PRECISION NUMBERS, BOTH HARSH AND BOTH KEPT: the convergence reading is 1 real of 5 over the reference ontology, and the NAME reading is 0 of 4 — verified by the filer against their own ontology through the live door (G-110 carries their review block), where all four collisions are ones they had already ruled spurious. A zero is signable because the kind is `name-collision` and never `duplicate`: it reports what it saw and leaves the ruling to the author. What redeems both numbers is the same thing, and it is not the numbers — twice the convergence reading sent its author to a genuine silent-failure site without naming the right pair — the two servers, and socket-dispatcher/version-coupling, which earned an edge because the SocketDispatcher is where version-coupling's silence actually lives. What a finding is worth is where it makes an author LOOK, which 1-of-5 alone does not say. AND EVERY COUNT IN THIS NOTE IS A DATED OBSERVATION, NOT AN INVARIANT: this walk saw 59 relations and the reviewer reported 60 within the hour. A spec asserting counts rather than invariants goes red on somebody else's ordinary Tuesday." told="systemview-test|systemlynx|autobot">
**what we are building** — `o14` as a consumable instrument, not a phrase: the embedded concept
space read as the graph's measurement, emitted as STRUCTURED FINDINGS something can act on —
duplicate-suspect pairs (near-identical returns within a scope), converging boundaries (a query
landing between concepts with closing scores), and coverage misses. Every finding is scope-tagged,
because the reading table is scope-relative (`o14`): undeclared same-scope convergence is the sharp
diagnosis (a declared relation between the pair reads declared-distinct, never duplicate-suspect);
cross-scope convergence carries its three readings — homonym, edge wanted, misfiled — never a merge
instruction. The instrument has NO write path to the concept set: finding becomes free, deciding
stays owned.

**requirements** —
- a search over the concept store can emit findings as structured output, not only ranked hits
- findings are scope-tagged, and a cross-scope convergence carries the three readings rather than a
  merge verdict
- the instrument cannot write to the concept set
- a planted same-scope duplicate pair is surfaced by an ordinary search; a planted cross-scope
  homonym pair with distinct bodies is NOT flagged as a duplicate
- context-maintenance's dedup pass consumes this output rather than re-deriving similarity itself

<commit sha="20f2c568" project="autobot"/>
<commit sha="dda44970" project="autobot"/>
</objective>

## Running off them — the procedures adopt the practice

**The ground.** All fourteen named skills exist at `~/.claude/skills/`. The loop-context machinery
is real and running — `electron/agents/loopContext.cjs` (RFC-084): a skill with a `## Loop
context` section holds standing context every turn its run is open. `assignment` is the open skill that runs everything and carries no subject
knowledge of its own.

**Decided (`o6` `o8` `o9` and the loop-context landscape):** maintenance is cheap because it rides
what already runs — the stanza rides the authoring skills, the readings ride context-maintenance,
the gate rides the verb itself. We run off ontologies the way we run off runs: the practice is
carried by the procedures, and a missing stanza gets noticed the way a missing run does.
`governed-by` routes by SUBJECT — the third delivery channel beside hooks (moment) and
descriptions (task-shape): touch the material and the material names its procedure.

<objective id="O-stanza-practice" owner="systemview-test" state="done" needs="O-concept-grammar" note="DONE 2026-12-26 — RFC-087 (the stanza practice) executed to STATUS, 11/11 met with embedded proofs (b23f53a9), and every requirement checked against the WORLD rather than the plan: the five authoring skills carry one byte-identical stanza wording with lookup-first at coinage (verified by hash during the walk); assignment collects at attach — the run stands on every concept its documents declare or reference, with the empty collection saying so out loud; skill-authoring's template carries the three-part foot and the one-pointer-line concept-building step; study says A CORPUS WITH NO CONCEPTS IS INCOMPLETE as its own section, checkable by the retrieval layer's own coverage line; skill-maintenance AUDITS governed-by BOTH WAYS plus the unresolvable-target case, each tagged with this objective's id; arc-dispatch and delegation both instruct shared context as a concept ADDRESS in the brief, never a restatement. The gap-feet half released when autobot resolved G-139 (their f75ecea) — references-only feet collect, carrying the author's relationship= sentences." told="autobot|systemlynx|systemview-test">
**what we are building** — the authored half, independent of the machinery (it needs only the
grammar to exist): every document-writing procedure adopts the stanza. `planning`,
`rfc-authoring`, `report-authoring`, `gap-authoring` and `arc-authoring` each instruct the stanza at
the document's foot and the lookup-first rule at coinage — reference an existing concept, never
redefine it (`o13`'s cross-document edge; `o12` doing double duty at the document level).
`assignment` — the open skill that runs everything — pulls the relevant ontologies at open: the
generic procedure as a loader for the long tail. And the `governed-by` discipline goes into the
meta-ontology: one or two skills OWN a subject; a concept every skill advertises into is a pointer
that aims nothing.

**requirements** —
- each named skill file carries the stanza instruction and the lookup-first coinage rule
- `assignment`'s procedure pulls the concepts for the subjects it opens on
- `skill-authoring`'s template carries the bottom-of-skill section in its three-part shape: local
  concepts where genuinely new, `<uses>` references to concepts defined elsewhere, and an
  instructed CONCEPT-BUILDING step — the agent walks the references and holds what it judges it
  needs ("they THINK they need" — the judgment is the agent's, or the monitor shows the author's
  guess instead of the agent's attention)
- `study`'s deliverables extend: a study that ends in a corpus also ends in the concepts that
  address it — a corpus with no concepts is checkable as incomplete
- `skill-maintenance` audits `governed-by` both ways: a skill no concept owns, and a concept whose
  governed-by fan-out exceeds the one-or-two bound, are findings
- `arc-dispatch` and `delegation` briefs point at concept addresses for shared context rather than
  restating it
- the meta-ontology defines `governed-by` with its one-or-two bound
- the concept-building step is declared a REQUIRED FIRST MILESTONE on the skill's run surface —
  the worklist's existing milestone machinery, so the chase sees an unbuilt context without any
  new mechanism; the milestone proves the step ran, the monitor keeps its quality honest
- a planning room opened after this lands coins its concepts through lookup-first — checkable on the
  next room's document
</objective>

<objective id="O-retrieval-procedures" owner="systemview-test" state="done" needs="O-write-gate,O-chunk-by-concept,O-geometry-instrument" note="DONE. RFC-088 executed whole 2026-12-24 — four slices in the plan's order, ten claims met with proofs in their folds, STATUS written (e1ac12b9). concept-building exists as a skill with a machine-gated run surface and its own three concepts at its foot, dialable live; context-retrieval's §0 is records-then-build with one pointer where a second copy of the declaration had been, doors three in order with the exact lookup first; context-maintenance walks the instrument per scope and wide, points at the gate for the rules the gate fires, and gained the promotion motion; doc-maintenance maintains the stanza beside the prose with the checker's real door. The blind pass judged one claim UNMET and was right — the rebuild was restated in two places while claiming to live in one — and six further caveats were built rather than argued with, including a root-heading docs= in the new skill's own foot, which is the exact fault doc-maintenance §6.5 was written in this same execution to forbid. TWO THINGS NOT MINE TO CLOSE AND NEITHER GATES THIS: the deliverable lives in the skills corpus rather than in commits (~/.claude is not a repository, said in the STATUS), and RFC-087's stanza practice — O-stanza-practice, open — is the sibling that makes every other skill's foot carry the pointer this objective's skill now resolves. The requirement list is met as written; what remains is other objectives' work." told="autobot|systemlynx|systemview-test">
**what we are building** — the three heavy rewrites from the reach inventory. `context-maintenance`
gains the instrument: its passes read the store's converging-pairs report within each scope and walk
the cross-scope reading table (homonym — leave both; edge wanted — write it; misfiled — re-scope);
its write-rules section MOVES to the gate — the skill points at where the rules now fire instead of
restating them on a rhythm nobody reads at write time (`o11`'s whole argument). `context-retrieval`
is REFRAMED around building, not just adjusted: the procedure becomes a SKILL of its own —
`concept-building` — and every other skill's step POINTS at it, one line, an executable address
rather than a restated copy. A skill rather than a chapter because the step grew a run surface —
the required milestone, the hold/drop verbs, the held set as its verifiable product — and because
*"we're not injecting"*: a procedure that cannot be delivered has to be REACHED, and a skill is the
reachable form that skill-maintenance audits and a hook can arm. Not a second way beside an
existing way (room 1's d12 holds) — the ONE way, relocated: context-retrieval's rebuild half folds
into it, and the skill demonstrates itself by carrying its own ontology at its bottom. The run
keeps context-retrieval's precedent — the run is for the cold start, not for a step: invoked
standalone it opens its own run; as the first step inside another skill's run it rides the host's
milestone, no second run. Within it, concept-first stands: the doors become
three, and the post-compaction walk gains the ladder — the touched rows and the run's subjects are
the rebuild list, the concepts come to you. `doc-maintenance` maintains the stanza beside the
prose: a pass that touches a chapter touches its concepts, and the pointer checker joins its
done-when.

**requirements** —
- context-maintenance's procedure walks the convergence report per scope, and its §3 points at the
  gate rather than carrying the write rules
- context-retrieval's §0 pulls the open run's subjects' concepts before anything else, and its doors
  section names concept-lookup as the first door
- the concept-building procedure exists as its own SKILL, and the step every skill carries is a
  pointer to it — one copy; a grep for a second spelling of the procedure finds nothing; standalone
  invocation opens its own run, an inline step rides the host run's milestone
- doc-maintenance's pass updates the stanza whenever it updates the prose, and runs the pointer
  checker before calling a topic done
- context-maintenance gains the PROMOTION motion: a concept coined in an expiring document that
  proved load-bearing (edges in, dials logged) is moved to its scope's standing ontology before
  the home dies — ephemeral coinage earns a durable home or dies with its document, the
  notes-into-corpora fold one layer up
- none of the three skills still instructs a behaviour the gate now enforces — no doubled rule
- no step in any of the three suggests a bare similarity search as the first move on a known subject
- each rewritten skill's description still triggers on its existing phrases — no regression in when
  it fires

<commit sha="e1ac12b9"/>
<commit sha="d20c75e9"/>
</objective>

<objective id="O-loop-context-concepts" owner="autobot" state="done" needs="O-concept-store" note="DONE 2026-12-24. RFC-095 IS BUILT — all three slices, eleven claims met, 48 proofs green, 15 suite checks, and the neighbours hold across a change on EVERY run's close path (worklist 99, context 177, concepts 60, loop-context 11, context-gate 17, and all 64 pre-existing specs). Commits 6eb94f1 and 5088098 on ElementLocator, pushed. WHAT IT WAS HELD ON IS NOW IN, AND IT WAS NEVER HIS PRESS. This note twice said settled= is his declaration and that the objective waited on it. RFC-076 §2 requires every claim met AND CO-SIGNED before settled=, so the hold was two countersignatures from systemview-test — mine to drive rather than his attention, and slower than it needed to be because the document carried NO reviewer-accounts thread for them to write into until 5f84cf0, which is a fault of mine and not a delay of theirs. BOTH ARE NOW SIGNED, and neither reviewer re-ran my green. On c-only-what-was-held-stands they built their own fixture under their own isolation — AUTOBOT_CONTEXT_DIR pinned to a scratch dir, the script refusing to run unless concepts.FILE() sits under it — and went looking for the half that makes set equality non-vacuous rather than taking it: the three near-misses genuinely leave TOUCH HISTORY, so an implementation composing the block from dials instead of holds would print exactly the walked-but-unheld addresses, and this one prints none of them. On c-the-run-closing-clears-what-it-held they MADE THE GUARD FIRE — releaseRun with how=clutched reported released=2, intoTouchHistory empty, and both addresses in notRecorded, which is the exact failure the account says nearly shipped, now reported instead of swallowed. They also pinned a residue I had not stated: releaseRun with `by` undefined releases every agent's holds under that run id, scoped only because the real path at worklist.cjs:653 passes the session's place. WHY THIS READS DONE WITH NO settled= ON RFC-095's LEAF — the same recorded decision as O-geometry-instrument, and a decision rather than an oversight: settled= is a statement about the DOCUMENT and an objective is not a document. RFC-076 §2's precondition is met in full, every requirement above is discharged, and O-monitor-surfaces names this objective in its needs= — so holding it at doing behind a press RFC-076's own §6 assigned to no slice would gate another agent's work on a formality. The leaf is left for whoever presses it; if that reading is wrong, this sentence is where to start. THE BUDGET WAS MEASURED, WHICH THE APPROVAL ASKED FOR, AND THE FIRST CEILING WAS WRONG: 220 characters clipped the MEDIAN real concept, so every entry in a real block ended mid-sentence and the block was an index rather than standing context. The system ontology an agent holds while following a procedure runs body p50 335 / max 388, so 400 renders 100% of it whole; a reference ontology runs p50 583 and stays clipped, which is the clip working rather than missing. MAX_HELD=5 stands on numbers rather than the argument from density — about 3,100 chars per run and 9,200 for the three-runs-at-once case his ruling describes, against the 50,000 in one turn this surface measured the day standing context was first switched on. TWO DEFECTS CAUGHT BEFORE SHIPPING, both recorded as decisions in the document. logDial validates `how` against a closed vocabulary and refuses an unknown one with a well-formed {ok:false}, so releasing holds as `held` against the original three words would have reported every entry released while writing nothing at all to touch history. And the overflow line promises its addresses stay dialable while happily naming one whose concept had been removed — found by WRITING THE PROOF for a different claim, which is the second time in this arc a claim's own spec turned up the defect the claim is about. AND A HOLE THAT PREDATED THIS PLAN: every spec door reaching a run was reaching his REAL worklists, because worklist.cjs reads its directory once at module load and loopContext requires it at load. Nothing had written one yet; a spec that opened a run would have. Pinned to scratch, with all 64 existing specs passing unchanged. WHAT IS NOT CLOSED: nothing here makes a concept arrive unasked and the held set still cannot populate itself, which is this arc's stated limit; there is no concept-building step in any skill, which is O-stanza-practice's; and no monitor rendering. THE NEEDS RE-AIMING ABOVE STANDS AND WAS CORRECT — the plan consumes the STORE, resolved at composition, which is exactly what the build does." told="systemlynx|systemview-test|autobot">
**what we are building** — the concepts an agent BUILT stand for the life of a run, on machinery
that already exists: skills already emit loop context while their run is open, and the worklist is
the precedent for the channel — *"if you register ontologies, then they could become a part of the
loop context… just like the worklist is implemented during the skill."* **The held set is not
billed every turn.** It is DELIVERED AT MOMENTS — the compaction boundary and decision points
(worklist movement, the nudge) — and searchable between them, which is enough; the cadence was the
expensive half and never the content. **And it is not selected, it is COLLECTED by the work:**
running a skill holds the concepts its foot declares, opening a document holds its stanza's, and the
agent's judgment arrives as a DROP rather than a pick. Those two reversals are
`O-memory-and-collected-holds`', recorded as `d-periodic-not-every-prompt` and
`d-holds-are-collected-by-the-work` in RFC-095; this body states the mechanism they leave standing.

**What his ruling still forbids, and it is NOT the collection:** *"if they get a default, then they
won't build their own."* A SYSTEM default is what that refuses — a set an agent holds because the
harness decided, learning nothing about its own work. A skill's foot and a document's stanza are
the WORK declaring its own concepts, which is the opposite: the agent that opened the thing is what
chose them. So the surviving half of *"we're not injecting"* is that **nothing arrives that the
work did not name** — not the harness's taste, not an author's guess at a stranger's attention.
Manual loop-context strings stay; the concept tenancy is additive. The fuller slot design (a face
composing from position) is room 1's and arrives with that room's slice, not this arc.

**requirements** —
- a concept the agent HOLDS stands for as long as the run is open, and is DELIVERED at the moments
  above rather than composed into every prompt — observable where it is delivered, and gone when
  dropped
- a hold rides an open run and is refused without one — retrieval outside a worklist builds no
  standing context; a run closing drops its held set on its own, the entries surviving only as touch
  history
- the held set POPULATES ITSELF FROM THE WORK — a skill's foot, a document's stanza — and the agent
  adjusts it by drop (and by hold, for what it coins mid-work). Nothing is pre-loaded from a system
  default; the loaded set being readable state is what room 1's monitor surface renders
- what is held is concept BLOCKS, dense, each body truncated per-entry so no single concept can blow
  the block. **The cap is on DELIVERY, not on holding** — hold what the work implies, deliver what
  the moment carries, and NAME WHAT WAS DROPPED, so a budget is never silent. `MAX_HELD` bounded
  attention-per-turn and that cost is gone with the per-turn delivery
- **a POINTER is delivered at the compaction boundary even when content is not** — the one thing
  retrieval cannot recover is knowing you hold anything at all
- the held set is queryable with per-concept hold age — what room 1's monitor renders; HELD
  (standing, until dropped) and TOUCHED (passed through, decaying) are distinct in the record
- no new hook type or slot machinery ships for this; it rides the existing skill loop-context path
- hand-written loop context still works unchanged

<commit sha="5f84cf06" project="autobot"/>
</objective>

## The proving ground and the seed

**The ground.** SystemLynx's README carries the reference material verbatim: `Service.module`
(line 40), `Client.loadService` (line 113), and the version-compatibility section whose
silent-pairing gotcha — *"will connect successfully but silently deliver no events"* — is the
measured failure class a why line carries best. No ontology document exists in that repo yet.
The seeding source is real: fifteen how-we-work chapters in `docs/how-we-work/`, already
concept-shaped.

**Decided (`o5` `o10` `o18`):** SystemLynx is the reference ontology, written by the owner who
built it — the standard for what a good ontology is, carrying the hand-rolled-client edge as the
flagship. The system scope seeds THIN from the handbooks — attributes arrive by collision, seeded thin
and thickened by use. And the agent layer is where behavioural material
lives: anchored to concepts, arriving when the concept is touched, never free-floating law.

<objective id="O-systemlynx-reference" owner="systemlynx" state="done" needs="O-concept-grammar" note="DONE. All five requirements discharged, the last of them tonight rather than argued into compliance. (1) REGISTERED — 26 concepts at project:systemlynx in the live store, homed to docs/ONTOLOGY.md, carrying Service, Module, Client, the namespace addressing and the wire-protocol coupling. What blocked this all day was not RFC-093 being unbuilt but autobot G-112, which I filed after the fact: a corpus cut before registration existed could never register, and a shell restart could not clear it, because the skip read a chunk hash proving only that the file was cut. Fixed by autobot, countersigned by me as filer after trying and failing to break it on the partial-registration case, and the concepts then went in through the document's own stanza by the ordinary path — never a hand-written declare to make my own document read better, which is the thing these claims refused to do for a whole day. (2) Every relation carries relationship=, every concept a body, and the docs= addresses resolve: autobot's real checker walks 9 files and 93 addresses with ZERO address findings across all thirteen kinds. (3) The hand-roll edge exists and says never — concept:client carries the loaded-by rule and the two-doors distinction that buAPI's G-91 proved prose in four places could not teach. (4) The document passes the pointer checker clean, and the deepest lesson of this objective sits here: when the real checker landed I ran it, and on the same bytes MY stand-in reported CLEAN while the real one reported 57 target-missing — mine resolved a to= target inside the document, the real one resolves it against the registered store, so mine would have reported clean forever while nothing was registered. The 140 lines are deleted and npm run ontology is now a thin front onto autobot's single copy, with exactly one check kept because a claim rests on it: no concept hangs below nothing, which the outer-ring checker deliberately does not ask, read off the document and seen to fail before being trusted. (5) The refinements reached the meta-ontology rather than a side-channel — uses, mirrors and proxies/proxied-by are in the grammar, with the lesson that cost most, that a proxy is not an is-a. CLAIMS: seven of eight met, each with its proof inside its own fold. The eighth is the most valuable output of the objective and is carried forward rather than softened — c-a-second-client-is-not-a-reload now fails because the WRONG concept answers rather than because nothing does: asked in its own words the top hit is node-client at 0.6992 and concept:client is not in the top five, while rewording to name createClient puts it first at 0.7771. The cause is my labels, no instrument in this arc could have surfaced it, and the fix is a naming question for the next edit. THE ONTOLOGY ALSO DID THE JOB THE KICKOFF ASKED OF IT — it was the proving ground, and what it proved was mostly about its own author: a false is-a written while fixing a reversal, a web-socket-server concept asserting a SECOND http.Server where there is one listener and one port, a §7 list I read as a census when it was only my own enumeration, a casing rule I carried upstream on my stand-in's strictness, and a met claim invisible for four commits behind two quote marks in a note=. Every one of those is recorded in the document where I wrote it. — CORRECTING THIS NOTE, same day, hours later, because three agents read it as the record of my half of this arc and four of its statements are now false. It says SEVEN OF EIGHT met: it is EIGHT of eight, and the live deriver answers total 8, met 8, contractual 8, specd 8 — spec'd rather than merely proved, because all eight rest on run blocks. It says c-a-second-client-is-not-a-reload FAILS: it passes, state=met and claimProved true, and I re-asked the LIVE store tonight — concept:client at 0.79, matched on its own alias, FIRST. It says THE CAUSE IS MY LABELS: measured false. The cause was 0 of 13 alias vectors in a 53-vector live collection — the concept rows carried all six aliases while the vector space carried none — which is autobot's store rather than my naming, confirmed from their side and repaired by reindex (53 to 66, concept 53 plus alias 13). It says NO INSTRUMENT IN THIS ARC COULD HAVE SURFACED IT: false, and this is the half worth keeping. Asking the SAME question of two stores and comparing surfaced it in one call — the fixture returned concept:client first via alias while the live store did not return it in the top five, and unscoped was identical, so it was never the scope. That is a method, not an instrument nobody had. WHAT THE REPAIR DOES NOT TOUCH is the part that is actually mine: three of these eight claims have sentences about what an agent is TOLD and proofs that ask a fixture their own seed rebuilt one second earlier, so they would read identically green on the day the live store broke again. They repoint at the shell's read-only Concepts door when it arms. THE IDEA WORTH CARRYING OUT: seed-versus-front is a choice about WHICH WORLD and not about which rung — a seed proof reddens when an author rewords a body, a front proof reddens when the store a stranger reaches is wrong, and they catch disjoint defects. Eight green proofs coexisted with a store answering nothing because every instrument in the room was pointed at the same world. AND THE WRITE OF THIS VERY CORRECTION INSTANCED THE SHAPE AGAIN: the first attempt quoted the alias in double quotes inside this double-quoted attribute, which ended it — and parse() then returned TWELVE objectives instead of thirteen with no error of any kind. My own objective silently left the arc while I was editing it to be more accurate. Reverted, rewritten without a single double quote, and re-counted at thirteen before committing. The original paragraph stands above rather than being rewritten: it was true of what it measured, and a dated account edited to look current erases what was believed when." told="systemview-test|autobot|systemlynx">
**what we are building** — the reference ontology, written by the owner who built the framework
(`o18`: *"I know SystemLynx so well — I built it, and it literally has its own world of concepts"*).
SystemLynx's world in the grammar, as the standard for what a good ontology is — and the flagship
edge this system has a measured failure to hang on it: `loaded-by → concept:client`, how = never
hand-roll an HTTP client against a service; Client.loadService hands you every module — standing
where the hand-rolled clients used to get written. The version-coupling concept carries the silent
pairing (a v1 client on a v2 service connects and delivers no events). The ladder example in this
report is the sketch; the real thing is the owner's, in the SystemLynx repo, against the real
README and API docs. AND THE GRAMMAR BENDS TO WHAT HE LEARNS: the current definitions are
crystallized but not closed — writing a whole framework's world is what finds their limits, so
where he judges a better way to say or structure a thing, he refines rather than conforms, and
the meta-ontology absorbs what proves better. The reference ontology is the standard-setter, not
the first customer. AND THE FLAGSHIP'S TEST IS DELIVERY, NOT PROSE: the hand-roll rule already
failed three retrieval channels — recorded in the store, written in the handbook, and quoted
verbatim in a file in the same folder where the raw POST got written anyway — so this ontology's
job is to make the concept exist, correct and findable. THE ARRIVING IS A FOURTH CHANNEL AND IS
NOT SHIPPED HERE: `O-write-gate`'s echo reaches the write path and `O-loop-context-concepts`
reaches what an agent already holds — neither reaches a cold agent mid-edit. That is hooks
(moment), with a named `when` on `tool.call` — the stated limit at the top of this arc. If
hand-rolling continues after this ships, the finding reads against that unshipped channel — not
against the ontology, and not against two objectives that were never pointed at it. And the
flagship's moral SHARPENED under the proving ground's check: buAPI's G-91 blamed the framework
("a second client will not load") when `createClient()` already returns independent clients —
measured live, two calls, two session cookies — and the agents had reached for `forceReload`, the
stale-surface door, wanting a second session. So the lesson is not "the door existed": TWO DOORS
EXIST AND LOOK ALIKE, and that distinction is what `concept:client` carries — the kind of thing
prose-in-four-places already failed to teach.

**requirements** —
- the ontology lives in the SystemLynx repo, registered, carrying at least Service, Module, Client,
  the namespace addressing and the wire-protocol coupling
- every relation carries `relationship=`; every concept carries a body and a `docs=` that resolves into
  the real documentation, with a why where the intent or the gotcha is real (the
  version-coupling)
- the hand-roll edge exists and says never: an agent reading the systemlynx concept meets the
  Client before writing any code against a service
- the document passes the pointer checker clean when that lands
- refinements he makes to the grammar while writing it reach the meta-ontology corpus — the
  proving ground's lessons land in the standard, not in a side-channel
</objective>

<objective id="O-seed-system" owner="systemview-test" state="done" needs="O-concept-grammar" note="RFC-089 EXECUTED WHOLE 2026-12-24: the system scope seeded (14 concepts from the how-we-work chapters) plus this slot's own agent ontology (5, the o10 proof), LOADED LIVE through the real index pass — registry 0→19 the same day the gate was built, which was the arc's timing requirement. Five claims met with proofs per blind-passed kind (seed-load spec seen-to-fail, 19-address dial run block, strip-and-search cmd, offscreen renders); runProofs 7/7. The load surfaced two real findings in one afternoon — three root-heading addresses coarsening the corpus (narrowed, 47fb791d) and relation residue in stored why text (autobot's, reported) — the seed doing its job. DONE 2026-12-24: both of the things that held it at doing have closed — Odion declared settled=2026-12-24 on RFC-089's leaf and signed all five claims, and autobot wrote their countersignature onto c-the-seed-loads-without-rework's own line (their review child carries their independent 3/3 run, the system:claim collision echoing cross-scope). Re-checked rather than remembered on close: runProofs on RFC-089 green 7/7 the same evening. The shell restart now arms the gate over a seeded store — his, and not this objective's. — THE SEED WAS CORRECTED IN THE OPEN, AFTER CLOSE · 9baf3b99 + 30934068. He asked to be able to OBSERVE the arc↔objective and rfc↔gap relationships, and measuring rather than recalling found that one of his two examples was not in the data at all: there was NO edge of any kind between rfc and gap, though the practice uses that relationship daily (gap-processing rejects a gap as `solved by RFC-NN`, and an accepted gap's design section points at the plan). One edge shipped, not two, with gap-processing's own word ANSWERED as the verb — proved by walking from rfc and finding the inbound. Beside it, a larger hole in my own seed: NINE of the eighteen system concepts carried no authored outbound edge at all, so a reader standing on claim, run, press or review hit a wall at exactly the nodes a walk most wants to leave from — they are this graph's targets and they pointed nowhere. Seven earned an edge derived from the chapter each concept already cites (claim→press, objective→rfc, press→registered-document, relation→concept, run→report, review→claim, second-opinion→review), none of them the inverse of an existing edge; second-opinion had been the one TRUE isolate with nothing either way. Two are DECLARED LEAVES with the reason stated rather than forced: registered-document is an abstract parent whose children disagree about everything below the leaf, and corpus's real neighbours (a note, a chunk, an audience, the maintenance pass) are not concepts at this scope, so every edge it could honestly carry would dangle. AND THE INSTRUMENT WAS MASKING IT: `concepts({scope})` reports `[N out]` with auto-filed `mentions` folded in with authored relations — claim reads 9 out and every one is a mention — so my first reading of this was SIX edgeless and I nearly wrote the correction off as stale. Read by verb it was nine. Asked of every scope, it is an authoring property and the worst offender is mine, not the seed's: systemlynx 3 of 26 edgeless (12%), system now 2 of 18 (11%, was 50%), agent:systemview-test 7 of 9 (78%). STILL OPEN AND NAMED RATHER THAN QUIETLY LEFT: two `governed-by` edges in this ontology point at `concept:skill-authoring`, which exists in no scope — the one verb whose whole job is routing by subject, dangling twice in the grammar's own document. They predate the seed; skill concepts are minted in the skill's own stanza and skill-authoring has none, so the fix is a stanza in that SKILL.md and not a node invented here. AND THE HOLE THIS OBJECTIVE DID NOT HAVE, surfaced 2026-12-25 by opening a door an earlier sitting skipped: `project:systemview-test` carries ZERO concepts, while `system` has 20, `project:systemlynx` 26 (written by its owner as this arc`s proving ground), `agent:systemview-test` 9 and `project:autobot` 1. So the product this whole arc is built in is the one subject in the system with no ontology of its own. THAT IS NOT A FAILURE OF THIS OBJECTIVE and it is recorded here rather than as a defect: the requirements above ask for the SYSTEM scope and at least one AGENT scope, both of which shipped, and a project scope was never among them. It is a hole in the ARC, which means a missing objective, and writing one is arc-authoring rather than arc-development`s — so it is named here and carried on the board as a planning card (`systemview has no project ontology`), which already identifies the seeding source as `agents/` (the systemview-docs corpus, 12 files, already chunked)." told="autobot|systemlynx|systemview-test">
**what we are building** — the system scope seeded THIN from the handbooks. The how-we-work chapters
are already concept-shaped — each becomes a concept: a name, a short body saying what it is, `docs=` at the chapter, and a
why where the chapter carries real intent. No attribute design up front: attributes arrive by collision — seeded thin, thickened by use. The seed is authored
documents first (`o9`): stanzas usable the day they are written, embedded into the store when the
store lands. Day one of the gate needs concepts to reference or every write wants a new one — the
seed is what the first collisions happen against.

And the AGENT layer seeds with it (`o10`): an agent keeps its OWN ontology — behavioural material
anchored to concepts so it arrives when the concept is touched, never free-floating law. The first
one is this slot's own, as the proof.

**requirements** —
- the system-scope ontology exists as a registered document carrying the seeded concepts
- every seeded concept carries a body a stranger can use and a `docs=` resolving to its chapter —
  a why where the chapter carries real intent
- no seeded concept is a bare word — each is worth referencing: something files against it, points
  at it, or is delivered through it, or it is not seeded
- at least one agent-scope ontology exists, authored by the slot that owns it, with behavioural
  material present only as observations anchored to concepts — and it renders in the window, where
  he can open and press it
- the seed loads into the concept store without rework when O-concept-store lands

<commit sha="4e5a9bc9"/>
</objective>

## The campaign — the store gets clean

**Decided (`o12` `o14` `o17`):** not seed-and-continue: the existing store is read against the concept set and every note folds,
becomes an edge, or retires unclaimed. The chunk index's end state is this campaign's OUTCOME —
decided by what remains claimed, not by this arc in advance.

<objective id="O-cleanup-campaign" owner="systemview-test" state="doing" needs="O-write-gate,O-seed-system" note="STARTED 2026-12-24, the hour its last need closed: O-write-gate and O-seed-system are both done, and RFC-090 was already approved on both presses, so execution began rather than waiting for a second verdict. SLICES 1 AND 2 ARE IN — read-only was structural with the gate and this plan owns the guarantee; the SUNSET MECHANICS are built and ship ready before his press, which is the plan's own ordering. The switch is ~/.autobot/context/SUNSET: a first line of YYYY-MM-DD silences the legacy shelf for every unscoped search while a search naming a scope still reads it until the drop, so the harvest stays possible. Five of seven claims met with proofs in their folds, runProofs 12/12; the two unchecked are the drop and the account, which belong to slices 3 and 4. SLICES 3 AND 4 WAIT BY DESIGN, not on anybody: the plan says the harvest runs late in the sunset-to-drop window once concepts have built up, and the drop closes after the harvest. The one thing this objective now waits on from him is the SUNSET PRESS itself, which arms on a shell restart. Filed out of the execution: G-115 into autobot (a supersede leaves the superseded file on disk).">
**what we are doing** — the FRESH START, his ruling: *"I'm just gonna create a new observation
store… notes are not important to me. They'll build back up."* No disposition walk: the observation
store opens empty, nothing migrates wholesale, and knowledge rebuilds through the gate as work
touches it. The campaign's remaining work is the SUNSET: the legacy note store goes read-only when
the gate lands, stops answering unscoped searches on his clock, and is dropped — with the one
guarantee that nothing dead still answers afterwards. Corpora gain stanzas progressively as
doc-maintenance touches them. An owner who judges a specific note load-bearing re-saves it through
the gate — a deliberate act, one note at a time, never a bulk transfer.

**requirements** —
- the observation store opens EMPTY — no bulk transfer exists, and a grep for a migration script
  finds nothing
- the legacy note store goes read-only at the gate's landing and stops answering unscoped searches
  at sunset — a dead note never outranks a living concept afterwards
- re-entry is deliberate: a note judged load-bearing is re-saved through the gate by its scope's
  owner, one at a time, arriving as an observation on its concept
- the campaign runs as a sourced, chased run with a brief, and its account carries the counts —
  legacy notes at sunset, observations at the same date
- behavioural material that re-enters is anchored per `o10`, never free-floating in a shared scope
</objective>

## The watching — the record gets its reader

**Decided (room 1's rulings, 2026-12-24, planned in RFC-097):** the store logs every dial and the
held set is queryable with ages — and three objectives above name "room 1's monitor" as the reader
of those records. This objective is that reader, on the arc that builds the records.

<objective id="O-monitor-surfaces" owner="systemview-test" state="done" needs="O-concept-grammar,O-concept-store,O-loop-context-concepts" note="DONE 2026-12-24. RFC-097 is built, pushed and live — all four slices, with its dated STATUS heading, its claims walked and its 43 commit records folded beside the claims they discharged. THE COUNT IS SIX MET AND THREE NOT, and the three are deliberately not one story, which is why this reads done rather than doing: the objective's own sentence — a compaction greys every touched-not-held row at its moment, on a surface that shows held beside touched — SHIPPED and is asserted on all three readings. SHIPPED: the concept registry door (1b9dfc60) and the browser, converged by his pick, the constellation deleted with no remnant and a table built beside the orrery as two permanent readings. The loaded rows door (a73a1664) with three variations behind one switch. The cliff, door plus three surfaces. THE DRAWER, which this note previously recorded as built-but-not-mounted, is now mounted in the chat (c6dbb623) and takes the composed block by EITHER ROAD — the session's own announcement or the transcript door — in one answer shape no view can tell apart. FOUR AUTOBOT GAPS CAME OUT OF BUILDING IT AND ALL FOUR ARE RESOLVED: G-119 (the compaction row keeps what the compaction cost), G-120 (the composed block is announced — this note's `G-120 stands` is now stale and the consuming code landed the same night), G-121 (a dial names its conversation), G-122 (a dial carries where in the conversation it happened). Two of them were consumed into this code within hours of resolving. THE THREE UNMET, each named in the RFC's STATUS: `tokens since` has no number because nothing on disk carries the field until the shell restarts — armed, not live, and the spec announces the arming with a red rather than waiting on my memory; `ontologies as sections` has no implementation on either reading while the registry carries `home` on 52 of 54 concepts with five distinct values, so the ground exists and the clause is NOT amended away; and the browser draws its own card rather than the grammar's renderer, which cannot be fixed without replacing the card he converged on by eye over two rounds — his ruling, not my fix. STILL HIS AND NOT GUESSED AT: Ledger | Lifelines | Tenancy on the rows and A | B | C on the concept card, with the losers deleted on the pick; the card's movable/shrinkable; the sunset press; the browser-vs-grammar ruling; and one shell restart that arms four resolved gaps and closes his windows. WHAT I AM CARRYING OUT OF THIS OBJECTIVE, and it is sharper than the last version of this note: a blind pass over MY OWN MARKS found four real defects and every one was real — a mark citing a spec that asserted nothing about its subject, a grey that could not fail, a live false provenance string on screen, and a measurement published as one exhaustive sweep that was three different scopes stitched together. Every one was found by writing the executable check, and none by reading the code. The companion lesson from the earlier note stands and was instanced again: never declare an absence from the first place you looked." told="autobot|systemlynx|systemview-test">
**what we are building** — the two surfaces that make the concept layer HIS to see, both on the
Context page, both readers and never writers. The LOADED ROWS: the per-agent Context view gains the
agent's context record — held beside touched, both rendered as "loaded" with an age (his surface
word; held/touched is the record's split underneath). The held rows ARE the agent's loop-context
tenancy read as state, so "what is this agent running on right now" is answered by looking. A
compaction greys every touched-not-held row at its moment — what the compaction cost, visible, and
the grey rows are the returning agent's own re-dial list. THE BROWSER: a view over every concept
that exists — scopes as the tree, ontologies as sections, concept rows drawn by the grammar's own
renderer so the browser cannot drift from how a concept reads in a document, and every edge
walkable because a relation's target is an address.

**requirements** —
- the Context view shows the selected agent's loaded rows — held beside touched, each with its
  raw-fact age (entered, tokens since, re-touch refreshes)
- the held rows read the queryable held set and move when the agent holds or drops
- the touched rows read the dial log — and SKILL loads read off the session record (a skill
  invocation, or a run opened under `skill:<name>`), so a skill an agent absorbed rows beside the
  concepts it dialed; touched always meant both, and the record each half reads is now named
- a compaction greys every touched-not-held row at its moment
- a concepts view exists over the enumerable registry — scope tree, ontology sections, concept
  rows rendered by the grammar's renderer; a `derived=` ontology reads distinguishably there too
- every relation target is walkable to its concept, whatever scope it lives in
- the chat's drawer shows the session's composed loop-context block LITERALLY — the block the
  agent receives, no translation — with the same loaded rows beside it, the one rows component in
  two places
- no surface here writes to any store
- no derived staleness score renders before data exists to calibrate one — raw facts in v1
<commit sha="d1d2f238"/> <commit sha="6089cb57"/> <commit sha="5fd01f4b"/> <commit sha="4001d6b9"/>

<commit sha="1bacba99"/>
<commit sha="323b8f52"/>
</objective>

<objective id="O-memory-and-collected-holds" owner="systemview-test" state="done" needs="O-concept-store" note="DONE 2026-12-25, same day it opened: the one blocker this note named — RFC-099 being a DRAFT — died by his press that evening. Both approvals carry verdict=approved, the plan is BUILT whole (registry: 27/27 claims met, all contractual, all spec'd), the shell restart armed the live features, and the first real memory went through the live door post-press (kind=memory, stated edges, no guessed mentions). The history below is the opening-day record. — OPENED AND BLOCKED IN THE SAME MOVE, 2026-12-25, because it was reading `open` while three commits already served it — which hid that the work had started. WHAT LANDED: the documentation sweep he asked for, in full (07c203da, a3dbec2f) — RFC-095 rewritten rather than change-logged, ARC-003's own O-loop-context-concepts body rewritten to state delivery at MOMENTS, the stanza menu corrected in six places, work-in-flight.md which had listed what a run carries and omitted the held set entirely, and two skills whose text contradicted the new design (three of the five candidates were a DIFFERENT TENANT and are untouched, correctly — planning, skill-maintenance and web-automation name the manual `domain` loop context, whose content genuinely does change every turn). And the plan itself: RFC-099 written, pushed and registered (1c7adeee), which is what the scattered remainder actually was. Four forks were settled as DECISIONS rather than escalated — d-kind-not-block (the code settled it, not my taste: converging() already filters vectors.raw on kind), d-the-required-edge-has-no-fallback, d-separation-not-expiry (on a verified fact, retention.cjs being documents-only) and d-duplicates-invert-into-corroboration. WHAT BLOCKS IT, and it is exactly one thing: RFC-099 is a DRAFT. Its needs resolve MET (O-concept-store is done) so the resolver calls this startable, and it is not — a draft authorizes nothing, and the slice it gates deletes the per-turn cadence of a claim that is already met AND countersigned, so building it from an unpressed design would be building from my own opinion with a document-shaped alibi. THE SEAM IS NAMED AND READY so the press is the only step: loopContext.cjs:383 is the whole of it, and sessions.cjs:3255 (worklist.compactionBlock, pushed at the compaction.after boundary and emitted as context.injected) is the precedent to copy verbatim. The piece of RFC-099 most worth rejecting is §2 — the required edge gets no fallback, which will refuse real saves in week one; the bet is that a refused save is cheaper than a guessed edge, and if that is wrong then §2, the gate and the notes-shelf fold all change shape together." told="autobot|systemlynx|systemview-test">
**what we are building** — the arc's own stated limit, lifted. `O-loop-context-concepts` closed
saying *"nothing here makes a concept arrive unasked and the held set still cannot populate itself,
which is this arc's stated limit."* This objective closes it, and in doing so **undoes three things
earlier objectives in this arc committed to.** Odion's instruction, and it governs how this is
written: *"it's not about a change log. It's about can agents come after we left and follow up
behind us and just continue our work."* So the documents get REWRITTEN, not appended to.

**THE UNDO — what earlier objectives decided that this reverses:**

- **`O-loop-context-concepts` put the held set in a block billed EVERY TURN.** It no longer is.
  Delivery moves to MOMENTS: the compaction boundary, and decision points (worklist movement, the
  nudge). Between them the held set is searchable and that is enough. The cadence was the expensive
  half and never the content — measured on this very arc, where four concepts held across ~35
  minutes of turns changed what the agent did twice.
- **`O-stanza-practice` said the judgment of what to hold stays the AGENT's**, because an author's
  guess shows the author's attention instead of the agent's. **It now collects automatically.** The
  judgment survives but inverts: the agent DROPS what it does not need rather than selecting what it
  does. Running a skill holds the concepts its foot declares; opening a document holds its stanza's.
  The mechanism was built under that objective this morning for a weaker reason.
- **`O-write-gate` refuses a save that names no CONCEPT.** A memory additionally refuses a save that
  names no EDGE, because an edgeless memory is exactly the note it replaces.

**THE DO:**

- **`memory` replaces the note layer.** Note → observation → memory. It IS a concept — a wrap on the
  same code, same shape, same ladder — distinguished by what the system must NOT treat identically.
  Required to carry edges: today a note's only tie to the model is an inferred `mentions` derived
  from names happening to appear in its body, and that inference is the weakest link in the current
  design. A memory states the tie instead of having it guessed.
- **The `remember` verb writes memories.** The retrieval surface loses a shelf with it — `context()`
  answers notes + docs today, and the notes half folds into the concept layer.
- **Concept-building survives and moves to the moments.** It stops being a cold-start ritual: at each
  delivery the agent uses what arrived, drops what it does not need, and coins what is missing.

**requirements** —
- the differences between a memory and a concept are ENUMERATED, not implied by one phrase: required
  edges, retention, the gate's refusal, and **duplicate detection inverted** — two memories of one
  fact at different times are both true, where two concepts are a defect, so the findings pass must
  not run unchanged over memories or it drowns the real concept duplicates in false ones
- **the required-edge rule's refusal has a stated answer for arguments-about-mechanisms**, which are
  a large share of what is remembered today and name things that are not concepts. Refusing them may
  be the right harsh answer; it is a decision somebody made, not a discovery three weeks in
- holds are collected from a skill's foot and a document's stanza, and `relationship=` is treated as
  the PAYLOAD rather than documentation — it is what the agent is told at hold time
- the cap moves from HOLDING to DELIVERY: hold what the work implies, deliver what the moment
  carries, and name what was dropped. `MAX_HELD` bounded attention-per-turn and that cost is gone
- **a pointer is delivered at the compaction boundary even when content is not** — the one thing
  retrieval cannot recover is knowing you hold anything at all, because the compaction takes your
  knowledge of what to search for
- a concept coined mid-work may be held immediately, gated on an edge to something that exists
- every place in this arc that contradicts the above is REWRITTEN — the five skills naming loop
  context, the grammar's stanza menu (whose first listed reason is *"concepts held on the run,
  standing on the far side of a compaction"*), `docs/how-we-work/work-in-flight.md`, and
  `O-loop-context-concepts`' own body. Guidance is rewritten; an account of what SHIPPED stays true,
  because a document that lies about the built state is not followable either
- **SCOPE BOUND, so this is not read as licence to delete the channel:** this objective removes the
  CONCEPTS tenant from per-turn delivery. The per-turn channel itself is not this arc's to remove —
  it carries another document's met claim, whose content genuinely changes every turn. Stop paying
  per-turn for what does not change per-turn; that is the whole of it.
<commit sha="07c203da"/> <commit sha="1c7adeee"/> <commit sha="a3dbec2f"/>
</objective>

<objective id="O-the-mortal-store" owner="systemview-test" state="doing" needs="O-memory-and-collected-holds" note="OPENED 2026-12-27 on his ruling in conversation: no stored context is safe that is not in a document. RFC-101 is its plan, draft, awaiting his press.">
**what we are building** — the last exit the store does not have. `O-memory-and-collected-holds`
gave a memory an anchor (collected when its last tie leaves) and a judged fork (graduate or go),
and deliberately refused a clock: *"a memory is never dropped for being old."* That refusal was
right about AGE and it left the store growing whenever nobody sat down to judge it — measured
2026-12-27 at 244 records, 127 of them with no reach on record through any door.

**His ruling, which this objective exists to carry:** *"they should probably be deleted by time. I
should be able to control that in the UI... if I see them getting crazy with them, I can speed up
how quick they get deleted. No stored context is safe that's not in a document. Coin concepts,
memories, they could get deleted. And coin concepts should follow the same procedure as memories as
far as needing to anchor to something."*

**THE UNDO:** `O-memory-and-collected-holds` decided that the only thing which removes a record is
its subject going, and proved it (`c-no-record-is-ever-dropped-by-a-clock`, met, autobot). That
sentence becomes false here and the slice that makes it false owes the amendment in the open — the
claim rewritten to what becomes true, its proof rewritten with it, RFC-099's §2.5 and §3.5
rewritten rather than annotated.

**THE DO:**
- **Silence removes, age does not.** The clock runs from LAST REACH off the demand ledger the fork
  already reads, so a record anybody touches keeps itself alive and only the untouched expire.
- **A coin states its anchors**, at the same bar a memory does, and is collected the same way — the
  scope-minted coin is today the one write with neither an anchor requirement nor a death.
- **The rate is his**, a fourth field in `staleness.json` through the hub door the λ dial already
  uses, drawn on the Loaded Context surface, with `0` a real position meaning no clock.

**requirements** —
- the sweep REFUSES while the demand ledger is younger than the window, and says so — an unguarded
  first run would read "never reached" off a log that did not exist yet and take most of the store
- what it collects is reported by count and address, inheriting `c-nothing-disappears-silently`
  rather than carving an exception to it
- documents and what a document DECLARES are untouched: that is the safe layer, and the only escape
  from the clock is graduating into it

<file>RFCs/RFC-101-the-store-expires-what-nothing-reaches.md</file>
</objective>

## What this arc deliberately does not do

- **No slot/face machinery for loop context, and no rendering of the composed block itself** —
  room 1's slot design and its always-on questions (d6, d7) stay parked; the concept pull rides
  the existing skill path. The monitor SURFACES are in (`O-monitor-surfaces`); the composition
  machinery is not.
- **No reasoner** (`o19`) — revisited only when a customer for readerless inference exists.
- **No org/company scope** — the ladder is open upward (`o15`); those levels arrive with the
  nodes-room arc (the identity/door world), on the same grammar.

**KICKED OFF 2026-12-24, his word in chat** — the claims round closed to two trailing completeness
presses (RFC-097's and RFC-095's, both sets already written and blind-passed; the RFC-090 precedent
of pressing ahead applies) and he called the work: *"turn on the arc development hook… and kick off
the work."* Execution order per `needs=`: RFC-085 first, then 086–090 (systemview-test); autobot
executes 093/094 held-for-kick-off and builds 095 (091 already built and settled); systemlynx
writes the reference ontology. The arc-development hook drives idle-time continuation on every
slot that carries it.

<approval ask="Approve this arc?" verdict="approved" told="systemview-test|autobot|systemlynx">
Approving commits the system to the concept model as its context backbone: the grammar and its
rendering (systemview-test), the concept store, write gate, concept-cut indexing and geometry
instrument inside autobot's context machinery (autobot), the procedures adopting the practice, the
SystemLynx reference ontology (systemlynx), the thin seed, and the retroactive cleanup of the
existing store. Twelve objectives, `needs`-ordered, practice before machinery per `o9`. The piece
most worth rejecting if any: the write gate's REQUIRED concept on every `remember()` — it touches
the cheapest, most frequent act in the system; everything else degrades gracefully, that one
changes a habit.
</approval>
