# RFC-097: how far from settling, after its evidence stopped describing the system

<report id="RFC-097 how far from settling 2026-12-25" as="audit" retain="7d"/>

<glance>
- **agent** — systemview-test
- **run** — `skill:spec-maintenance`, nested inside `job:arc-development`'s fourth firing on idle
- **agenda** — not a queue off the registry: ARC-003's proof sweep came back 54/66 and every failure was one claim
- **new features** — none
- **fixes** — 28 dead citations removed and 1 transcription error repaired in `Test.Window.loadedRows`; 7 population-dependent assertions removed from the door spec; 3 certain repairs in the drawer adapter
- **corrections** — three, all mine. I was about to mark the claim **met** on a door-side measurement while the window renders the fact nowhere. I was one step from filing a gap for something `whyNoPosition` already names verbatim. And the old note counted **four** facts in a five-fact sentence
- **decisions** — the mark stays `unmet`; the 37 remaining drawer citations are a rewrite and are NOT improvised here
- **live** — nothing in `src/`, so no rebuild and the bundle is untouched. Specs and one adapter
- **checked** — `runProofs` on RFC-097 before and after (4/16 → 13/16); the adapter run directly (77 jest cases, 0 failed, 0 false booleans); 653 api tests, exit 0 read unpiped; the dial log and holds file measured twice, once by me and once blind
</glance>

## Terms

- **adapter** — `systemview-test/methods/Window.js`, a rung-4 door that spawns the real jest suite and transcribes **named** cases into booleans. It asserts names, never a count.
- **the arm** — the moment `contextTokens` began appearing on dial rows: 2026-12-24 23:41:42, three and a half hours after this claim was marked.
- **population-dependent assertion** — one whose truth depends on which rows happen to exist when the proof runs, rather than on the product.

## The distance, which is what this report is for

| | |
|---|---|
| **RFC-097** | **three claims from settling**, unchanged by this pass — and that is the finding, because the pass moved its *evidence* a long way without moving its *state* |
| its proofs | **4/16 → 13/16** |
| `c-the-rows-show-both-layers` | `unmet`, correctly. **2 of 5 facts cleanly paid for**, 1 shipped-and-unasserted, 1 shipped-but-window-blind, 1 asserted |
| `c-every-concept-is-reachable` | `unmet`, untouched — 2 chips still red on `bothReadingsAreOnePressApartAndNeitherIsHidden` |
| `c-the-drawer-is-the-literal-block` | **`met` and countersigned, with red evidence** — the worst state in the document, and only partly repaired here |
| documents walked | **1 of 112 registered**. Not a queue and not an audit of the registry |

## The three corrections, and they are the report

**I was about to mark it `met`.** The claim reads `unmet` because *"no row shows a number for tokens since"*, and I had measured the record arming — 26 of 126 rows carrying a position — and concluded the unmet half was no longer true. **The blind read refuted it:** `grep -rn "tokensSince" src/` returns **zero hits**. The door ships the position and the derived distance; the window renders it nowhere. The sentence is about what he sees.

**I was one step from filing a gap that does not exist.** The dial log separates perfectly by `how` — post-arm `traverse` 14/14, `search` 11/11, `lookup` 1/1 carry a position; **`held` 0 of 8**, and 0 of 13 across all time, two authors. I traced it to `releaseRun()` passing no position and was writing it up as a fourth, unnamed cause. `api/loadedRows.js:522`, case 3, already says it: *"a release writes from the worklist close path, which holds no usage reader."* Reading the door before reasoning about it is the only thing that caught it.

**The sentence has five facts and the note counted four.** The dropped one is the first — *"when he **selects** an agent, **its** loaded rows"* — and it is shipped and asserted by **nothing**. Its only witness was a Ledger-era case; door-side, `main[0]` asserts `results.agent` equals the slot, which is the door echoing its own argument while the real filter at <file>api/loadedRows.js</file>:200 is asserted by nothing at all.

## What was repaired, and why each side moved

**`fab82d9e` is mine, from this morning.** It deleted `LoadedLedger` and `LoadedLifelines` when he cancelled the convergence — *"all of them should be instances of the table… it's just annoying trying to choose"* — and the adapter was never brought along. 29 of its 43 citations pointed at suites that no longer existed.

That is the adapter's own doctrine working: it asserts **names**, so a deleted case makes the spec say the claim lost its defence *by name*, which is exactly what a spec that could not tell a deleted case from a failing one would hide. But a permanently-false boolean with no path back to true cites nothing. **28 removed; 1 repaired** — the grey-a-skill fact was alive the whole time under Tenancy's own title, a transcription error and a different defect from a deletion.

Door-side, both calls were **the design moved by decision**, so the spec adapted:

- `main[2]`'s four assertions pinned *"every row on disk today is pre-fix"*. `touched` sorts **newest-first** (`loadedRows.js:258`), so index 0 became the row least likely to be pre-fix at the exact moment the fix landed. Removed rather than re-aimed, because each is a statement about session state that flips again after a compaction.
- `main[4]`'s three held-row content assertions need some agent to be holding a concept **at the instant the proof runs**, and this spec cannot arm that — `Before` is empty and must stay empty, because hold and drop have no service namespace, which the sibling claim states as a bound. A red there reported that nobody was holding anything.

<file>systemview-test/methods/Window.js</file>
<file>api/specs/tests/Agent.loadedRows.json</file>
<file>systemview-test/specs/tests/Window.loadedRows.json</file>

<commit sha="323b8f52"/>

## What I could not do or verify

- **The retainer of the drawer's 37 remaining citations is not repaired, deliberately.** Same root cause, different claim. Mapping them onto renamed titles is a *rewrite*, which is `spec-authoring`'s, and I made only the three repairs I know with certainty — the variation list, the component scanned for, and the one boolean I renamed myself this morning. 30 of its 47 booleans are still false.
- **No spec can now assert cause 1 on the row it actually lives on.** That needs a spec addressing the tail of a newest-first array, or selecting a population with `since`. Not written.
- **The blind read was a SUBAGENT, which advises rather than signs.** `concept:system:second-opinion` is explicit: a subagent advises, a peer agent signs. So the "document moves" calls here carry an advisory second opinion and **not a countersignature**, and I am saying so rather than letting the blindness read as more than it is.
- **653 api tests passing says nothing about these specs** — they are data, and no suite renders the window halves this claim is about.
- **I did not look at the surface.** Whether the opened-record key dump partially discharges the tokens-since fact is a reading of his own sentence, and it is his.

<ontology label="RFC-097 how far from settling 2026-12-25" scope="project:systemview-test" at="1798200600000">

This document coins nothing; the references are a reading aid rather than edges, since a `<uses>` at
ontology level resolves by line range and is stored nowhere. The registry row is what ties it in.

<uses ref="concept:system:claim" relationship="the subject — a claim whose mark was re-walked and whose verdict survived for a different reason than the one its note gave"/>
<uses ref="concept:system:second-opinion" relationship="the instrument that refuted the premise this pass opened on, and the concept that bounds what it buys — a subagent advises, a peer signs"/>
<uses ref="concept:system:report" relationship="an audit, which owes the distance per document and the command that regenerates its count rather than a verdict"/>

</ontology>
