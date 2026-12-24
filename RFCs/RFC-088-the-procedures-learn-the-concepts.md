# RFC-088 — the procedures learn the concepts: three rewrites and the concept-building skill

<rfc id="RFC-088" arc="ARC-003-O-retrieval-procedures"/>

<claims/>

**Terms**

- **`concept-building`** — the skill: build your CONTEXT, driven by the concepts — navigate the references, hold what you judge you need, and load the further context their pointers name
- **`the instrument`** — the store's converging-pairs report (`O-geometry-instrument`): similarity readings over the concept space, per scope
- **`promotion`** — moving a load-bearing concept out of an expiring document into its scope's standing ontology
- **`the gate`** — `remember()`'s required-concept write path with its echo (`O-write-gate`)

## The objective

From `ARC-003-O-retrieval-procedures`: the three skills that run the store's whole life —
`context-maintenance`, `context-retrieval`, `doc-maintenance` — are rewritten around the concept
model, and the concept-building procedure becomes a skill of its own that every other skill's step
points at. Reading starts at concepts, writing's rules fire at the gate, and nothing instructs a
behaviour the machinery now enforces.

## The problem, as what it costs now

The write rules live in a skill that fires on a rhythm, so they are absent at the moment of every
write — the same classes of bad note get written between passes and caught afterwards, measured as
fifteen of twenty-six notes in one agent's scope being situational conclusions hardened into rules.
Retrieval's first move on a KNOWN subject is a similarity search that returns chunks shaped like the
question — the room's own words: *"a stupid-ass search that just brings back a whole bunch of
chapters based on similarity."* And the rebuild after a compaction assembles from a ranked list
instead of from a structure known to be there. Each is the same miss: the procedures predate the
concepts.

## Design

**1 · The `concept-building` skill — new, `~/.claude/skills/concept-building/SKILL.md`.** The
skill builds CONTEXT, driven by the concepts — his correction, so the reduction dies here: it is not
only keeping concepts. The procedure: declare what you believe you need → walk the reading list (the
host skill's bottom-of-file references, or the open run's subjects after a compaction) → navigate the
concepts, dialing each address verbatim — the relations fan out, and the `docs=` pointers LOAD the
further context each kept concept names → HOLD what you judge you need, drop the rest.

**What it builds is two layers of context, and the design says which is which:**

- **the held set rides LOOP CONTEXT** — the standing layer: dense concept blocks present in the
  composed loop context every turn while the run is open (`O-loop-context-concepts`, RFC-095,
  under its declared budget). This is the answer to "is it loop context?" — for the held half, yes,
  and that is the mechanism, not a side effect.
- **the loaded prose is WORKING CONTEXT** — the absorbed layer: what the pointers delivered lives in
  the conversation, logged as touches (RFC-091's dial log), decaying, and DELETED at a compaction —
  which is exactly why the held half exists, and what the monitor's touched rows and cliff render
  (RFC-097).

**And the skill advises the choice — pros and cons, so holding is a judgment, never a default:**

| | HOLD — loop context | LOAD — working context |
|---|---|---|
| meets you | every turn, at the moment of the decision | once, when you read it |
| cost | bills attention every turn — one of few slots | free after the read |
| depth | a clipped block; the full body one dial away | the whole span, concept-complete |
| a compaction | SURVIVES — recomposed from run state | DELETED — a paraphrase remains |
| ends | with the run, or when you drop it | as the conversation moves past it |

The advice the skill carries: HOLD the few things whose absence causes the mistake — the rule you
would violate, the distinction you would flatten, the door you would hand-roll past (`o5`: knowing
it exists is what prevents it). LOAD the material you reason from once and can re-dial by address —
the pointer costs one dial (the dialable-verbatim rule). The tell each way: holding what you merely
read bills attention for nothing; only loading what must govern every step is how you act on the
paraphrase after the cliff takes it.

<claim id="c-the-choice-is-advised" owner="systemview-test" kind="behavioural">An agent reading the concept-building skill meets the pros and cons of holding against loading — the choice is advised on the difference, never defaulted</claim>

**With NO open run, only the second layer builds.** A hold rides a run (RFC-095), so a bare cold
start — records read, no worklist open yet — builds working context and not the loop: the concepts
still drive the walk, the pointers still load, and nothing stands because there is nothing for it to
stand on. The skill carries this caveat itself; the loop layer starts when a run opens and the holds
ride it.

Its run surface, declared here because the plan commissions it:

- invoked STANDALONE (post-compaction, cold open) it opens its own `skill:concept-building` run
- as the FIRST STEP inside another skill's run it rides the host's REQUIRED FIRST MILESTONE — no
  second run (the cold-start precedent, context-retrieval's own rule)
- it carries its own ontology at its bottom — the skill demonstrates itself
- no loop-context block of its own: what it builds IS the loop-context tenancy
  (`O-loop-context-concepts`); a second standing block would be the doubled rule

<claim id="c-the-skill-opens-its-own-run-or-rides" owner="systemview-test">When an agent invokes concept-building standalone, it opens its own run; as the first step inside another skill's run it rides the host's required milestone — never a second run</claim>

<claim id="c-the-skill-demonstrates-itself" owner="systemview-test" kind="behavioural">An agent reading the concept-building skill meets its own ontology at its foot and no standing loop-context block — what it builds is the tenancy, declared nowhere twice</claim>

**2 · `context-retrieval` reframed around building.** Its rebuild half FOLDS INTO the new skill —
§0's post-compaction walk becomes: records first (unchanged), then concept-building with the open
run's subjects as the reading list — the concepts come to you. The doors become three, in order:
concept lookup (exact, the navigating door) · semantic search over concepts · chunk search as the
fallback, each answer saying which layer answered. No step suggests a bare similarity search as the
first move on a known subject. The skill keeps its name and its triggering phrases — no regression
in when it fires.

<claim id="c-the-doors-come-in-order" owner="systemview-test" kind="behavioural">When an agent holding a known subject follows context-retrieval, the first door is the exact concept lookup, chunk search is the fallback, and no step suggests a bare similarity search as the first move</claim>

<claim id="c-the-rebuild-lives-in-one-place" owner="systemview-test" kind="behavioural">When an agent comes back from a compaction, context-retrieval's walk is records first, then concept-building with the open run's subjects — the rebuild procedure lives in the skill it points at, restated nowhere</claim>

**3 · `context-maintenance` consumes the instrument and sheds its write rules.** Its dedup reading
becomes the convergence report walked per scope (same-scope convergence = duplicate suspect;
cross-scope = homonym / edge wanted / misfiled — the reading table), run on the concept store first
and the chunk layer second. Its §3 write rules MOVE to the gate and the section becomes a pointer —
the rules fire at write time where they are certainly relevant, and the skill no longer instructs
what the gate enforces. It gains the PROMOTION motion: a concept coined in an expiring document
that proved load-bearing (edges in, dials logged) moves to its scope's standing ontology before the
home dies — the notes-into-corpora fold one layer up.

<claim id="c-maintenance-walks-the-report" owner="systemview-test" kind="behavioural">When context-maintenance runs its dedup pass, it walks the store's convergence report per scope with the reading table — and never re-derives similarity itself</claim>

<claim id="c-no-rule-is-doubled" owner="systemview-test" kind="behavioural">An agent reading any of the three rewritten skills meets no write rule the gate now enforces — the write-rules section points at where the rules fire, and a search for a doubled rule finds nothing</claim>

<claim id="c-a-proved-concept-is-promoted" owner="systemview-test" kind="behavioural">When a concept coined in an expiring document has proved load-bearing — edges in, dials logged — context-maintenance's pass moves it to its scope's standing ontology before the home dies</claim>

**4 · `doc-maintenance` maintains the stanza beside the prose.** A pass that touches a chapter
touches its concepts; the pointer checker joins its done-when; indexing embeds the concepts in the
same act (`O-chunk-by-concept`'s machinery, this skill's instruction). And the VERSION-CONTRADICTION
comparison is this pass's, not the checker's: a chunk naming a version its package's own manifest
contradicts is two numbers and one compare, but knowing WHICH manifest governs a chunk is content
knowledge — so the checker stays pure (resolution only) and doc-maintenance's pass runs the compare
on the topics it touches (the measured instance: a compatibility table two majors behind the
packages, cited in RFC-085 as why resolution is necessary and not sufficient).

<claim id="c-doc-passes-touch-the-stanza" owner="systemview-test" kind="behavioural">When a doc-maintenance pass touches a chapter, it touches the chapter's concepts, runs the pointer checker before calling the topic done, and compares the versions its topics name against the governing manifest</claim>

<claim id="c-the-rewrites-still-fire" owner="systemview-test" kind="behavioural">An agent's situation that triggered any of the three rewritten skills before still triggers it — names and triggering phrases survive the rewrites</claim>

## Slices, in order

1. **The `concept-building` skill** — first because RFC-087's template and milestone point at it;
   the pointer must resolve before any skill carries the step.
2. **`context-retrieval`'s rewrite** — the rebuild fold and the three doors; its §0 is
   concept-building's biggest customer.
3. **`context-maintenance`'s rewrite** — instrument, pointer-to-gate, promotion. Third because the
   instrument it consumes ships on autobot's clock (`needs=O-geometry-instrument`); the rewrite
   lands with the reading-table shape even if the report arrives later, stated as waiting rather
   than faked.
4. **`doc-maintenance`'s additions** — smallest diff, last.

## What this does NOT add

No machinery — the gate, the instrument, the cutter and the store are autobot's objectives; these
skills consume them and this RFC's slices state where they wait. No new loop-context mechanism. No
stanza instructions in the five authoring skills (RFC-087). No seed content. No second copy of the
concept-building procedure anywhere — a grep for a second spelling finds nothing.

<approval ask="Approve RFC-088 — three procedure rewrites and the concept-building skill?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is the FOLD in §2: context-retrieval loses its rebuild half to the
new skill. If you want the cold-start walk to stay whole inside context-retrieval — one skill for
coming back, whatever it does — the concept-building skill shrinks to the inline step and the door
ordering, and §0 changes shape.
</approval>

## Claims

<approval ask="Is this the complete list of claims for RFC-088?" verdict="approved">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>
