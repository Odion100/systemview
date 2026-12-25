# RFC-097 — the concepts are his to see: loaded rows per agent, and a browser over everything

<rfc id="RFC-097" arc="ARC-003-O-monitor-surfaces"/>

<claims/>

**Terms**

- **`loaded`** — the surface word, his ruling: a row reading "this was loaded, and how old it is." Held/touched is the record's split underneath
- **`held`** — the standing set an agent chose: billed every turn, present in loop context while its run is open, until dropped (RFC-095)
- **`touched`** — everything that passed through: a concept dialed, a skill absorbed, a chunk met in a document — decaying, never billed
- **`the cliff`** — a compaction's cost made visible: touched-but-not-held does not age at a compaction, it greys
- **`the browser`** — the view over every concept that exists, walked by scope → ontology → concept → edge

## The objective

- Every piece of context an agent feeds on is visible as READ STATE — what it holds now, what
  passed through it, and how stale each row is — instead of as the transcript or the agent's
  testimony.
- What a compaction cost an agent is visible at the moment he looks.
- Every concept that exists can be found and traversed by eye, without opening the documents that
  define it.

## The problem, as what it costs now

ARC-003 ships the record and no reader. RFC-091 logs every dial — "which concept, by which
session, when" — as *raw material for the monitor surfaces*, and the store knows nothing about
rendering. RFC-095 makes the held set queryable with per-concept hold age, *rendering nothing*.
Both point at "room 1's monitor surface," which until this file had no plan. So the arc lands and
the answer to *"what is this agent running on right now"* is still the transcript or the agent's
word — the weakest evidence in this system — and the post-compaction state, where an agent is most
confident and most wrong, is invisible: nothing shows him which rows the summary deleted.

And the concept set is about to accrete through every write and every indexing pass (RFC-092,
RFC-093), with no door for him but the documents that defined each piece. His ask, verbatim:
*"a place where you could just see all existing concepts… it shouldn't be too hard to traverse
because concepts are scoped."*

## Design

Two surfaces, both on the Context page (`src/pages/Context/Context.js`) — the agents page, his
placement: *"it's going to need to be in the agent's profile section."* Both read records through
the hub; neither writes to any store.

### The loaded rows — the Context view gains the agent's context record

The Context view (`src/organisms/AgentProfile/AgentProfile.js`, already per-agent via the page's
shared selection) gains a **Loaded** section: rows of what the selected agent's context actually
contains, two groups under one surface word —

- **held** — from RFC-095's queryable held set: concept, hold age, the run it rides. These rows ARE
  the agent's loop-context tenancy read as state: a held concept is present in the composed loop
  context while its run is open, so "what is it running on" is answered here without any new
  channel.
- **touched** — concepts and chunks from RFC-091's dial log joined with the session record; **and
  SKILLS from the session record itself** — a skill invocation, or a run opened under
  `skill:<name>`, is a skill absorbed, and it rows beside the concepts with the same raw facts.
  His double-check, 2026-12-24: the Terms here always said touched includes *"a skill absorbed"*,
  but the only record the rows named was the dial log, which carries concept dials alone — the
  term promised skills and no instrument stood behind it. The session record is the instrument:
  the harness already knows every skill taken up, because taking one up opens a run or lands as a
  tool call. Each entry: when, decaying with age.

**The staleness of a row is shown as its raw facts in v1** — when it entered, tokens accumulated
since, whether a re-dial refreshed it — and the one derived mark is the cliff:

<decision label="v1 renders raw facts plus the cliff — no derived staleness score" id="d1" owner="systemview-test" state="decided" chose="each row shows when it entered, tokens since, re-touch refreshes, and greys at a compaction — the four inputs shown as themselves" over="a computed staleness number per row" by="systemview-test">
Room 1 names the learnable curve and says it needs data this v1 produces. A derived score rendered
before calibration is a number his eye would trust that nothing yet stands behind — the surfaces
testify, which they must never do. The inputs are facts; the score comes when the data exists.
</decision>

<decision label="the cliff shows WHEN, says the cost is unavailable, and names where that is filed" id="d3" owner="systemview-test" state="decided" chose="the compaction MOMENT off the call ledger, with `cost: null` carrying its own reason" over="a 4MB transcript tail-read per agent on every poll to recover two integers" by="systemview-test">
Slice 3 found the record in the call ledger (`ledger.cjs:106`), one row per compaction per agent per
session — which is exactly what the grey needs. What the row does NOT carry is the token position:
the event declares `preTokens`/`postTokens`, autobot's live feed reads them, and the durable write
discards them. Filed as autobot G-119.

The numbers do exist on disk, in the CLI transcript, and autobot already reads them
(`sessions.cjs:4534`) — so this was a real fork and not an absence. Recovering them here would mean
a 4MB tail-read and parse per agent on every tick of a polled surface, to obtain two integers that
were in hand, for free, where the durable row was written. So `cost` is `null` WITH a reason rather
than either invented or silently missing: a missing key reads as "this door does not do that", and
the truth is "the record does not carry it, and here is the gap asking for it."

TWO FURTHER BOUNDS, recorded because a reader of the surface would otherwise assume precision the
records cannot give. **Retention is 14 days**, so an agent that last compacted three weeks ago reads
identically to one that never has — `trackedSince` (the oldest ledger day still on disk) rides the
answer so those stay two facts. And **the dial log carries no session** (`{id, scope, ts, by, how}`),
so the cliff is per AGENT rather than per conversation: an agent running two sessions at once would
have one session's rows greyed by the other's compaction. The mark's own `session` rides the answer
so a reader can see which conversation it came from, and that is the whole of the honesty available
from these records.
</decision>

**The cliff is the feature:** a compaction event (the session record already carries them — the
harness announces `compaction.after`) greys every touched-not-held row at that moment. The grey
rows are what the compaction COST — and they are the returning agent's own re-dial list, rendered.

<claim id="c-the-rows-show-both-layers" owner="systemview-test">When he selects an agent on the Context view, its loaded rows show held beside touched, each reading as loaded with its raw-fact age — when it entered, tokens since, whether a re-dial refreshed it</claim>

<claim id="c-held-rows-move" owner="systemview-test">When the agent holds or drops a concept, its row appears in or leaves the held group with no other write</claim>

<claim id="c-a-loaded-skill-rows-beside-the-concepts" kind="contractual" owner="systemview-test">When an agent takes up a skill, a touched row for that skill stands beside its concepts with the same raw-fact age — what it absorbed as procedure is as visible as what it dialed as concept</claim>

<claim id="c-the-cliff-greys-the-cost" owner="systemview-test">When an agent's session compacts, every touched-not-held row greys at that moment — what the compaction cost, visible, and the grey rows read as the re-dial list</claim>

<claim id="c-no-score-before-data" owner="systemview-test">A loaded row never shows a derived staleness score — the raw facts render, until data exists to calibrate a curve</claim>

### The browser — a fifth view: Concepts

<decision label="the browser is its own view on the Context page, not a section of the per-agent profile" id="d2" owner="systemview-test" state="decided" chose="a fifth view in the page's strip — agents | context | stats | worklist | concepts" over="a section inside AgentProfile" by="systemview-test|you">
The browser is not per-agent — it is the whole set. The four existing views all read the shared
selected-agent id; a global browser inside one would either ignore the selection confusingly or
filter by it wrongly. His words were "a whole context area that's separate."
</decision>

The view walks the enumerable registry (RFC-091's `concepts.json`, read through the hub):
**scopes are the tree** (`o15` did the information architecture — system, project, agent, open
upward), **ontologies are sections, concepts are rows**. A row opens to the authored concept block
rendered by RFC-085's renderer — the same component documents use, so the browser draws nothing of
its own and cannot drift from how a concept reads elsewhere. **Edges are walkable because they are
addresses**: a relation's `to=` is a click that lands on the target concept's row, whatever scope
it lives in. Aliases show on the row — several names, one door. A `derived=` ontology reads
distinguishably, exactly as it does in a document.

### The data doors

The hub (`api/`) gains read-only endpoints over records autobot's objectives already promise:
the concept registry and dial log (RFC-091 — "every dial is LOGGED… without the store knowing
anything about rendering"), the held set with ages (RFC-095 slice 1), and the session record's
compaction marks **and skill loads** — the runs' `skill:` sources and skill invocations, which is
what makes the touched group's "a skill absorbed" a record rather than a promise. The window renders records; if a record turns out to lack a field this needs,
that is a gap filed into autobot at build time, never a workaround in the window.

<claim id="c-every-concept-is-reachable" owner="systemview-test">When he opens the Concepts view, every concept the registry knows is reachable — scopes as the tree, ontologies as sections — and pressing a relation's target lands on that concept, whatever scope it lives in</claim>

<claim id="c-the-browser-draws-with-the-grammar" owner="systemview-test">A concept in the browser reads exactly as it reads in a document — the grammar's own renderer draws it, and a derived ontology stays distinguishable there too</claim>

### The drawer — loop context watched literally

His placement: the observation surface rides the CHAT'S DRAWER, for the session he is talking to.
Two things in it, neither new machinery:

- **the composed loop-context block itself, rendered LITERAL** — room 1's `d2`: *"he watches the
  LITERAL block, not a dashboard rendered beside it."* The drawer shows the block the agent actually
  receives — same composition, no translation — so there is one rule and one rendering of it, and
  what he reads IS what the agent runs on. The hub reads the session's composed block from the
  harness; the window draws it as the markdown it already is.
- **the same loaded rows, beside it** — the Context view's component reused for the session's agent,
  one implementation in two places, so absorbed-and-stale is visible where he is working, not only
  on the agents page.

<decision label="the drawer is its own summoned surface, not a band tab — and what it adds is the STANDING block, not the block" id="d4" owner="systemview-test" state="decided" chose="a summoned surface of its own, showing the CURRENT composition on demand" over="a sixth tab on the work band, or treating the literal block as unbuilt" by="systemview-test">
Two things turned up on reading the code that this section was written without, and both narrow the
slice rather than widening it.

**~~THE LITERAL BLOCK IS ALREADY ON SCREEN — as a receipt.~~ CORRECTED, SAME DAY, AND THE ERROR IS
LEFT WRITTEN DOWN BECAUSE IT IS INSTRUCTIVE.** I first wrote that `sessions.cjs:4138` emits the
composed loop-context block with its full text. **It does not.** Reading `sendContent`
(`sessions.cjs:4087-4107`) rather than trusting the name shows TWO standing blocks sent in one user
message, and only one of them is emitted:

| | what it is | emitted? |
|---|---|---|
| `turnShelf` | `context.injectedFor(identity, "every-turn", …)` — the **subscribed notes**; its text opens with the literal `<injected-context moment="every-turn"` wrapper | **yes** — `context.injected`, already drawn openable by `Feed.js`'s `InjectedRow` |
| `ctx.loopBlock` | `loopContext.cjs:current()` — held concepts, skill notes, the objective reminder, domain context | **no** — sent to the model, emitted nowhere, recorded nowhere |

So the receipt on screen is the **shelf**, not the loop context. It was a NAME MATCH read as an
IDENTITY MATCH: both are standing, both are every-turn, and they are different layers. The same
error shape as reading `compaction.json` as the compaction record earlier in this execution.

**AND THEN I WAS WRONG A SECOND TIME, IN THE SAME DIRECTION.** I next wrote that
`c-the-drawer-is-the-literal-block` CANNOT be met today. A blind pass refuted that too: **the block
survives verbatim in the CLI's own transcript**, as a `text` content block opening
`<loop-context type="…" source="…">`. Measured on a live session: **252 of them**. The join key is
already in `~/.autobot/sessions.json` (`cwd` + `sdkSessionId`), which this hub reads for other
doors.

So the claim IS meetable, and `api/loopBlock.js` is the door — the exact characters, five states
(`found` · `none` · `none-in-tail` · `no-transcript` · `no-session`, plus `unreadable`), read
through `Agent.loopBlock({agent})`.

**TWICE IN ONE EXECUTION, THE SAME FILE HELD THE THING I CALLED UNREACHABLE** — G-119's token counts
and now this. The transcript is the record of last resort: everything sent to the model is in it by
construction, so *"no record carries this"* is a claim that cannot be made until it has been read.

**RECOMPOSITION IS STILL REFUSED, and not for difficulty.** Three of `current()`'s four parts are
reproducible from files this hub already opens; the fourth is a 15-second in-process cache, so a
fresh composition answers *what the block would say if this turn happened now* rather than *what the
agent received*. For a surface whose contract is the exact characters, that is ruled out by the
requirement.

**What remains autobot's, and is filed as G-120:** the block is announced to nobody — no event, no
durable record — and autobot's own transcript reader strips it (`sessions.cjs:4515` drops any text
block starting with `<`, which this one does by construction). The fix shape is one line beside an
existing one. Until it lands, this window reads the characters where they really are and SAYS SO on
the surface, so the provenance is not taken on the window's word.

**AND THE TAIL IS A BOUND THAT MUST BE STATED.** The door reads a 4MB tail; a live transcript
measured during this slice is **2.85 GB**, of which that is 0.14%. So `none` and `none-in-tail` are
separate states: only a whole read can say a conversation carries no block, and reporting the second
as the first would be the surface testifying about 99.86% of a file it never opened.

**And the STANDING-vs-RECEIPT distinction survives the correction intact.** The receipt sits in
chronological position, N turns up: *what was delivered then*. The drawer answers *what is standing
now*. That is a real question with no surface, and it is what this slice builds.

**AND IT IS NOT A BAND TAB, because his two standing rulings about the band make that impossible.**
`bandTabs.js` carries both: *"THE BAND IS WORK IN FLIGHT, AND NOTHING ELSE"* (2026-11-06) and *"none
of the three comes and goes… the list should exist down there empty instead of disappearing"*
(2026-11-07), which is why every `BAND_KINDS` entry is `always: true`. This section asks for a
surface that is SUMMONED. A tab that is always present cannot be summoned, and a tab that appears
and vanishes is the thing he ruled against by name. The two are not reconcilable, so the drawer is
its own surface beside the band and the band is left exactly as he ruled it.

The reason behind his band ruling — *"a drawer that repeats the dashboard is two surfaces owning one
answer"* — is honoured either way: the composed loop-context block is on no dashboard, so nothing is
repeated.
</decision>

The drawer is SUMMONED, not always-on — room 1's open questions about an always-on surface (`d6`,
`d7`) stay his; a drawer he opens answers neither and pre-empts neither.

<decision label="the announced event is the primary road to the literal block, and the transcript door becomes the fallback" id="d5" owner="systemview-test" state="decided" chose="reading autobot's loop-context moment off the feed the drawer already holds, keeping api/loopBlock.js for turns recorded before that announcement armed" over="keeping the 4MB transcript tail-read as the only road" by="systemview-test">
Slice 4 shipped reading the CLI transcript, because at build time the composed block was emitted
nowhere — that absence was filed as autobot G-120, exactly as the data-doors section says to do when
a record lacks what a surface needs. **G-120 came back resolved.** `sessions.cjs:4176` now emits
`{kind: "context.injected", moment: "loop-context", chars, text}` carrying the exact characters the
agent was handed, readable off the live stream and out of `history()`.

Consuming it is the completion of that loop rather than new scope: the claim's words are *the
composed loop-context block the agent actually receives*, and an announcement carrying the verbatim
text is a stricter satisfaction of those words than a tail-read, not a looser one.

**The measurement that makes it more than tidiness.** This session's own transcript is
3,001,197,756 bytes. The door's 4MB tail is 0.14% of it, and the live door answers `none-in-tail` —
honestly, and uselessly — on a conversation that certainly carried blocks. An announced event has no
tail to fall out of. The door stays for the one thing an event cannot reach: every turn recorded
before the fix armed, which is every turn until the shell next restarts.

**And the door was WRONG in a second way, caught by autobot reading their own composer rather than
taking my word.** `loopContext.cjs:388` composes `[entry.block, notes, held, reminder]` and joins
them; three of those four open `<loop-context`, while `reminder` opens `<run-objective` and sits
LAST. So a turn where a run reminds and nothing else contributes hands over a standing block that
never says `loop-context` anywhere — and a single-opener prefix probe reported that as an ABSENCE.
That is this RFC's own repeated lesson committed in my code, and it is now guarded by three tests
rather than by a comment.

Two bounds move with this and are recorded here so a reader is not left with the old ones:
`d3`'s *the dial log carries no session* is also expiring — autobot G-121 is resolved and a dial now
names its conversation — and like this one it is **armed but not live**, because both fixes are in
`electron/` and a shell restart is his press, never an agent's.
</decision>

<claim id="c-the-drawer-is-the-literal-block" owner="systemview-test" reviewers="autobot">When he opens the chat's drawer, he sees the composed loop-context block the agent actually receives — same composition, no translation — with the same loaded rows beside it</claim>

<claim label="While he uses any of the three surfaces, no store changes — they are readers, and a write path from them does not exist" id="c-the-surfaces-never-write" owner="systemview-test">

<run title="every door the three surfaces read through, pressed in sequence, and the records untouched on the far side">
The only way to observe a store NOT changing is to observe the store, so this brackets real calls to
all three doors between two reads of the same independent observer. The fingerprint is a measuring
read — it transcribes each record's size and mtime and decides nothing; the comparison is the last
step's, with both operands returned beside the verdict so a reader checks it rather than trusting it.

The asserted stamp EXCLUDES two of the four records, and both exclusions are stated rather than
hidden, because leaving a record out of a no-write proof is the kind of convenience that has to be
visible. The dial log is append-only and shared, so a peer dialling a concept in another window
moves it between two reads taken seconds apart. The session store is written continuously by the
harness — including by the very call that presses this door; the first version of this proof
asserted on it and passed on 34ms of luck, which is the worst kind of green. What remains is the
pair a surface writing would plausibly touch and nothing else writes on a seconds timescale. All
four stamps still come back, so a peer at work stays visible rather than passing silently.
- Hub.Plugin.contextRecordsFingerprint({}){title="read every context record's size and mtime BEFORE anything is pressed (measuring read)"}
  - results.ok = true
  - results.records.holds.exists = true
  - results.records.dials.exists = true
  - results.stampOfTheRecordsNothingElseWrites ~ holds
- Hub.Agent.concepts({}){title="press the BROWSER's door — the whole concept registry, every scope"}
  - results.reachable = true
- Hub.Agent.loadedRows({"agent":"systemview-test"}){title="press the LOADED ROWS door — held, touched and skills for a real agent"}
  - results.agent = "systemview-test"
- Hub.Agent.loopBlock({"agent":"systemview-test"}){title="press the DRAWER's door — the composed loop-context block, by event or by transcript"}
  - results.agent = "systemview-test"
- Hub.Plugin.contextRecordsFingerprint({"expect":tv(main[0].results.stampOfTheRecordsNothingElseWrites)}){title="read the records AGAIN and answer whether the stamp taken before the three presses still holds (measuring read)"}
  - results.unchangedSinceExpect = true
</run>
</claim>

## Slices, in order

Each surface lands by his three-variation procedure (rfc-execution §2.5): three subagents build
three switchable variations off minimal briefs, each verified working, and he converges by eye in
the live window.

1. **The browser over the registry** — needs only RFC-091's slice 1 (`concepts.json` exists) and
   RFC-085's renderer. Lands while the dial log and held set are still being built, and gives the
   seed (RFC-089) a reader the day it is authored.
2. **The loaded rows, held + touched with raw-fact ages** — needs RFC-095 slice 1 and RFC-091's
   dial log.
3. **The cliff** — joins the compaction marks; after slice 2 because it decorates rows slice 2 drew.
4. **The drawer** — the literal block plus the reused rows component; last because both halves are
   compositions of parts the earlier slices built.

## What this does NOT add

No slot or face machinery for loop context, and no ALWAYS-ON surface — the drawer renders the
literal composed block when he opens it; room 1's always-on questions (`d6`, `d7`) stay his and
nothing here pre-empts them. No derived staleness score (the decision
above). No writes to any store — both surfaces are readers. No new autobot machinery beyond what
RFC-091 and RFC-095 already promise. No concept editing — the documents stay where concepts are
authored and pressed.

<approval ask="Approve RFC-097 — the loaded rows per agent, and the concepts browser as a fifth view?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is the SPLIT ITSELF — loaded rows in the per-agent Context view,
the browser as a separate fifth view. If you want one Concepts place that does both (browse
everything, and see any agent's holdings as a filter on it), the two surfaces merge, the page
grows no fifth view, and the design changes shape at the root.
</approval>

## Claims

<approval ask="Is this the complete list of claims for RFC-097?" verdict="approved">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>
