# ARC-003: the grammar objective's last blocker was cancelled, not pressed

<report id="ARC-003 the grammar blocker was cancelled 2026-12-25" as="account" retain="7d"/>

<glance>
- **agent** — systemview-test
- **run** — `job:arc-development`, given on idle with no inputs
- **agenda** — read my own state and continue; ARC-003 is the only real arc I am on
- **new features** — none
- **fixes** — a claim walkthrough that told him to press a control deleted hours earlier; eleven one-way commit links; two objectives whose state hid what was true
- **corrections** — I told him today's commits carried no `Serves:` trailer. `commitLinks` says 22 of the last 30 do, and the only three missing one are the three I wrote after the compaction
- **decisions** — the objectives move to `blocked` rather than `doing`; the three untrailered commits get no `::commit` blocks on purpose
- **live** — documents only. No `src/` change, so nothing to rebuild and the bundle is untouched
- **checked** — `commitLinks` re-read after the fix (11 one-way → 0 of mine); 35 edge-refusal cases green; the four grammar blocks still registered. No suite was run for this report, because nothing it changed is code
</glance>

## Terms

- **`oneWay`** — `commitLinks`' finding when a commit names the document it served but the document does not carry that commit's sha, so the link can only be checked from one side.
- **`unclaimed`** — the mirror defect: the document names a sha whose commit serves something else. Worse than a missing link, because it reads as a link until somebody checks.
- **`Serves:` trailer** — a git trailer on a commit's own last line naming the document it served. It is what lets anybody verify the work and the plan agree without asking the author.
- **experiential claim** — a claim whose verdict is somebody's eye rather than a test. No suite can close one.
- **`blocked`** — a real objective state here (`open` · `doing` · `done` · `blocked`), set by writing it rather than by pressing through the cycle.

## The answer

**ARC-003 has nothing startable, and that is the finding rather than a gap in it.** Nine of fourteen objectives are done, two are blocked on him, two more wait on one of those, and one was already correctly waiting. Every blocker is now written on the objective it blocks, which it was not when this run opened.

**The thing worth knowing: `O-concept-grammar`'s last blocker did not get resolved, it stopped existing.** Its note said the only outstanding item was his `A|B|C` pick on the concept card. He cancelled that convergence instead of pressing it — *"all of them should be instances of the table that's currently in the concepts on the agent's profile page… that outweighs everything I said before because it's just annoying trying to choose."* The objective was telling the next reader to wait for something that will never arrive.

**And the claim behind it was actively misleading him.** Its walkthrough still ran the dead convergence: three screenshots of deleted variants and an instruction to press an `A B C` control on the ontology header. He would have pressed nothing, seen nothing happen, and reasonably concluded the surface was broken.

<commit sha="3c1a5aa4"/>
<commit sha="4e3c8b6e"/>
<commit sha="59cef7ad"/>
<commit sha="bddc0d34"/>

## What is his, and it is one thing

<file>RFCs/RFC-085-the-concept-grammar.md</file> — seven of eight claims are met with proofs in their folds. The eighth is `c-concept-reads-as-a-card`, it is **experiential**, and it is deliberately left unmarked. Marking it on my own reading would be putting a verdict in his mouth, and it is the only thing between `O-concept-grammar` and done.

Its walkthrough now names the eleven documents in this repo that carry a stanza, because last round's measured failure was never naming them — <file>docs/ontology/system.md</file> is the biggest. What it cannot answer is whether the row actually reads: whether the **Why** is prominent enough inside an expansion, and whether his standing bar from round two is cleared — *"is this all the possibilities that can show?"*

## The arc, as it stands

| objective | state | what it waits on |
|---|---|---|
| `O-concept-grammar` | **blocked** | his eye on one experiential claim. Nothing else |
| `O-memory-and-collected-holds` | **blocked** | RFC-099's design press. The seam is named: `loopContext.cjs:383` |
| `O-cleanup-campaign` | doing | the sunset press, plus a harvest window that waits on time by design |
| `O-dynamic-projection` | open | `O-concept-grammar`, which is blocked |
| `O-stanza-practice` | open | the same, and part of what it commits to is already reversed |
| nine others | done | — |

`O-memory-and-collected-holds` was reading **`open` while three commits already served it**, which was the worse of the two lies: the arc hid that the work had begun. It gains the note it never had, saying what landed and that exactly one press blocks the rest.

`O-cleanup-campaign` is deliberately **not** moved. I did not work it today and its note is already accurate; changing the state of an objective I did not touch would be editing the plan rather than recording work.

## The correction, because it is mine and it was wrong

I said in chat that today's commits carried no `Serves:` trailer. `commitLinks` says otherwise: **22 of the last 30 carry one**, including all nine pre-compaction commits of this session. The only three missing one are `fab82d9e`, `d00bd37e` and `423fc378` — the three I wrote *after* the compaction.

That is a sharper fact than the one I asserted. The discipline did not decay across the day; it died at a boundary, because the trailer rule lives in a job document and a handbook, neither of which survives a compaction. It is filed as a fourth occurrence on the existing board card, whose two prior replies diagnose a *different* cause (the trailer written at commit time while a report id is chosen at the end) — so this is a second mechanism, not a repetition.

<commit sha="fab82d9e"/> — the deletion sweep this arc move accounts for: six folders, 10,094 lines, the convergence switches included.

**Those three are not getting `::commit` blocks, and that is a decision rather than an omission.** Rewriting pushed history is off the table, and a document naming a sha that does not point back is the `unclaimed` defect — two of those are open on G-117 right now. They are recorded as prose in the objective notes instead, which is the resolution the card's own second reply reached: make the document true rather than the trailer.

## What I could not do or verify

- **The experiential claim is unverified and will stay that way.** No test closes one. The 35 green edge-refusal cases and the four registered grammar blocks say the row still *functions*; they say nothing about whether it reads.
- **I did not photograph the row.** `shot` captures his focused window, so showing him the surface would have meant navving his window somewhere he did not ask to go. The walkthrough names where to look instead, which is weaker than a picture and was the honest option.
- **Four one-way links remain and one of them cannot be closed.** They are all `4e3c8b6e` — the commit that closes the other eleven cannot contain its own sha. That regress is structural, the same class `commitLinks` already acknowledges for reports, and the alternative was dropping the trailer to make it read `unlinked`, which this job forbids.
- **Two `unclaimed` links on G-117 are untouched.** Different document, different subject.
- **No suite was run for this report.** Nothing it changed is code. The numbers above come from the earlier work in this session and say nothing about these four commits.
- **I did not check whether the two mock arcs have real members.** They answer as arcs I am on, which is filed as a new board card; whether they would also pass a stricter `member=` test is exactly the open question in it.

## The one thing a reader should not conclude

`d-last-press-is-not-a-pick` keeps its reasoning unchanged and gains its outcome. The decision was **right**, and the record is better for how it ended: the stored letter was `A`, the surface he chose was none of the three, and reading the last press as his pick would have deleted B and C to ship a card he had already decided against. Its symbols are gone with the switches, which is why the outcome is an appended paragraph rather than an edit to the argument.

<ontology label="ARC-003 the grammar blocker was cancelled 2026-12-25" scope="project:systemview-test" at="1798187400000">

This document coins nothing — every concept it leans on is already defined on the ladder, so the
references below are a **reading aid and not edges**: a `<uses>` written at ontology level is
resolved by line range and stored nowhere, which was measured on 2026-12-25 and fixed in six
documents the same day. What actually ties this report into the graph is its registry row.

<uses ref="concept:system:report" relationship="the account this run owed, and the only thing besides completion that ends a chased run"/>
<uses ref="concept:system:claim" relationship="the one unmarked claim here is experiential, which is the case no proof can close and the reason this objective is blocked rather than done"/>
<uses ref="concept:system:press" relationship="both blockers on this arc are presses — one a verdict on a design, one an eye on a surface — and neither is an agent's to make"/>

</ontology>
