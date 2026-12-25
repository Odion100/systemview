# ARC-003: the fourth sitting found work, because it swept instead of re-reading

<report id="ARC-003 the fourth sitting found work 2026-12-25" as="account" retain="7d"/>

<glance>
- **agent** — systemview-test
- **run** — `job:arc-development`, fourth firing on idle, no inputs
- **agenda** — §2's membership read across every arc, then §3's CYCLE sweep rather than restating three prior sittings
- **new features** — none
- **fixes** — none in the product. The repairs were to evidence, and they are `skill:spec-maintenance`'s account
- **corrections** — the mock-arc question, open since the second sitting, is answered and it rules out one of its own candidate fixes
- **decisions** — the two fixtures were NOT worked, though §3.2's door hands over real startable work from one
- **live** — nothing in `src/`. No rebuild, bundle untouched
- **checked** — `registry({kind:"arc", member:…})` across every project; both fixtures read whole; ARC-003's 14 objective states and every `needs=` resolved on disk; `runProofs` on the arc (54/66) and on RFC-097 before and after
</glance>

## The answer, in §3.6's terms

**ARC-003 had something actionable and this sitting worked it.** That is the first row of §3.6's table, and no previous sitting reached it — the three before all landed on *waiting*, correctly, by reading the objectives. The difference is that this one **ran the proofs instead of re-reading the table.**

| arc | answer |
|---|---|
| **ARC-003** | **actionable, and worked.** Nine done, one doing, two blocked on him, two waiting on a blocked one. The proof sweep found 12 failures on one claim and the repair is landed |
| **MOCK-ARC** | **not an arc I am on.** A fixture, and not worked |
| **MOCK-ARC-CHILD** | the same |

**Nothing in ARC-003's own objectives changed state, and none should have.** Both open objectives need `O-concept-grammar`, which reads `blocked`, so §3.3 answers *waiting* for both — already written on each. RFC-099 still carries no verdict on either approval block; `c-concept-reads-as-a-card` is still unmarked. Verified on disk, not recalled.

## The mock-arc question, answered rather than carded a second time

`registry({kind: "arc", member: "systemview-test"})` answers **three**, and two are spec fixtures under `RFCs/proofs/`. The card filed at the second sitting asked whether they *"may satisfy a members line accidentally"*.

**They do not.** Neither carries a `<members>` line at all. They answer through the second limb of the membership rule — *"you are a member of the document, **or** you own one of its objectives"* — because **nine objectives across the two declare `owner="systemview-test"`.**

That **rules out one of the card's own three candidate fixes**: narrowing `member=` to the members line would exclude the fixtures and also break the case the job document calls normal — owning an objective on an arc that lives in a repo you do not work in. ARC-001 is that shape from the other side, and the member query correctly did *not* return it. Two candidates left.

**And the risk is concrete.** Following §3.2's third door literally, `MOCK-ARC` offers `O-last-act` and `O-restart-proof` as open with no needs, and `O-row-opens` reads `doing`. The only things that say *fixture* are prose — *"an arc to mess with"*, *"Nothing happens when you press this. That is the point"* — which no filter can read.

## What the sweep found, in one line each

The 12 failures were all `c-the-rows-show-both-layers`, and **the spec's own step title predicted them**: *"a red here is not a regression, it means the record armed and this mark is owed a re-walk."* The record armed at **2026-12-24 23:41:42**, three and a half hours after the mark.

Everything that followed — the blind read, the two corrections it forced on me, the 28 removed citations, the mark staying `unmet` — is in the audit beside this one and is not restated here.

<file>reports/2026-12-25-rfc-097-how-far-from-settling.md</file>

<commit sha="323b8f52"/>

## What I could not do or verify

- **The cycle is not exhausted and I am not claiming it is.** After the repair, RFC-097 still has two red chips on `c-every-concept-is-reachable` — untouched — and `c-the-drawer-is-the-literal-block` reads **met and countersigned with red evidence**, which is the worst state in the document. Only the three certain repairs were made there; 37 citations need mapping onto renamed titles, which is a rewrite and `spec-authoring`'s.
- **No objective was moved, so §3.5's announcement did not fire.** That is correct — nothing finished — but it means this sitting told the members nothing, and the handover is this report rather than a move.
- **`commitLinks` WAS run, and it found six broken trailers of mine from today.** This bullet first said it had not been run; I ran it rather than ship the caveat. It reported 2 crossed, 4 one-way and **6 dangling**. The crossed and one-way are closed — five `::commit` records added to ARC-003 and one to RFC-097, which is what the tool's own output names as the fix. **The six dangling cannot be closed:** I wrote `Serves:` with a **path** instead of the id off the leaf, six times, and rewriting pushed history is off the table. The job's own bound says why that is the worse kind — *"a trailer naming an id that does not exist is worse than none — it reads as a link until somebody checks."* Recorded as note `fykg` so it stops recurring, and deliberately NOT papered over by adding those shas to the documents: that would risk trading a dangling link for an `unclaimed` one, which reads as a link from the other side.
- **I did not look at any surface.** Every number here is from a read, a proof run or a suite.
- **The `commitLinks` window is 14 commits and it says so.** A clean crossed/one-way result inside fourteen is not a clean repository, and the tool names the oldest commit it read.
