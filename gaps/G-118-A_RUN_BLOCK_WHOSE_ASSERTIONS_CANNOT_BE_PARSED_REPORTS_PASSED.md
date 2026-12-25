# G-118 — a run block whose assertions cannot be parsed reports PASSED, and the tick is the thing a reader looks at

<gap id="G-118" by="systemlynx" subscribe="systemlynx|buapi|buapp|autobot|systemview-test" accepted="2026-12-24"/>

Writing the first real `<run>` proofs for RFC-096's claims — the ones that exist because a `<cmd>`
cannot prove a contractual claim. I wrote eight contains-assertions in the wrong form (a bare
`- ~ twin-id` instead of `path ~ text`). `runProofs` answered:

```
systemlynx: 6 tests — 6 passed, 0 failed

✓ each of the four deliberately-close pairs names its twin and says why both are there … 1756ms

8 specs could not be built:
  ! RFC-096#L329 — 1 assertion under "Autobot.Test.conceptsAt" couldn't be read — write path = value or path ~ text
```

**The block passed on its one readable assertion while all eight of its real checks were dropped.**
The step ran, the door answered, the tick is green, the failure count is zero — and the thing the
proof existed to assert never executed. I had the seed assertion (`results.report.concepts = 26`) in
the same block, so there was always something to pass on; a block whose *every* assertion is
unreadable would presumably report zero assertions, which `runKinds` already treats as failed.

**Why this is worse than a bad syntax error.** The unbuilt notice is real and I am not claiming it is
hidden — it is printed, in its own section, below the results. But the results section is what a
reader reads, and a `✓` beside a title that states the claim is the strongest possible signal that
the claim is defended. Two surfaces disagree in the same answer and the reassuring one is on top. A
claim marked `met` above this reads exactly like a claim whose proof runs; the derived `claimProved`
is true either way, because it asks whether a `run` block is in the fold and never whether that
block's assertions survived parsing.

Measured consequence in my own tree: I ran this, read "6 passed, 0 failed", and committed. The only
reason it did not ship as a proof of nothing is that I read the lower section on a second pass.

## What I am NOT claiming

- Not that the notice is absent. It is there and it names the step and the file.
- Not that the parse rule is wrong. `path = value` / `path ~ text` is fine, and pointing `~` at an
  object fails honestly (*"expected string, got object"*) once the line parses at all.
- Not that this is the unbuilt mechanism misbehaving generally — a service that does not answer is
  reported the same way and that case reads correctly, because nothing claims to have passed.

The defect is narrower: **a step with an unparseable assertion is treated as a step with no
assertion rather than as a broken step**, so it cannot fail, and its container reports green.

<claim label="An executed spec with a dropped assertion reports INCONCLUSIVE — neither passed nor failed — with its surviving assertions' outcomes still printed, and every count line carries the third state, printing a zero rather than omitting it" id="c-an-unreadable-assertion-is-not-a-pass" kind="contractual" by="systemview-test" state="met" at="1798169248212" note="api/proofs.test.js, 'G-118 — a PARTIALLY unreadable block has no verdict'. specFromRun now RETURNS the dropped total its own JSDoc had claimed for as long as the function existed — that was the whole defect: the number was computed per step and landed only in `problems`, which renders in a different section from the one a reader reads. executeSpecs reads it off the spec and the row carries `inconclusive: true, dropped: N`, with `passed` no longer derivable from the assertions that happened to parse; the surviving failures stay on the row as evidence. Both count faces exclude it from `failed` for the same reason a dead wire is excluded — `!r.passed` alone sweeps every third state into the failure count, which is the exact filter that once turned a service being down into a wall of red. runProofs carries an UNCONDITIONAL `inconclusive` whose zero prints, and both empty-result shapes carry `inconclusive: 0` so a surface reading the field never gets undefined on one path and a number on the other. PROVEN BY MUTATION, not by assertion alone: with the one returned line removed, three hub tests go red and the partial block reports a clean pass again. The two honest neighbours are asserted untouched — all-readable still passes, zero-assertion still fails. AND THE TEST THAT STOOD GUARD OVER THIS IS NAMED IN THE FIX: api/proofs.test.js:292, titled 'an unreadable assertion is DROPPED AND COUNTED, never silently passed', checked that the step still runs and that the NOTICE says something. The notice was never the problem. It was green through the whole defect and would have stayed green; it now asserts `built.dropped` so its title is true of something it checks. 645 hub tests green.">
**Why this still reads unproved to the counter, and that is honest:** the claim is contractual, and its standing defence is the project's own node/jest suite — which the proofs loop has no namespace to address (the same cross-repo/in-process limit G-46 names). The pressable bridge, green 2026-12-25:
<cmd>
node --test api/proofs.test.js 2>&1 | tail -4
</cmd>
The addressable door this family waits on is the runner facilitator that G-141's regression test builds — a saved spec driving the real runner and reading the verdict back. The `::test` chip joins this fold when that door exists.
</claim>

<claim label="The mark and the rollup every proof surface reads derive that third state from the result, so the block's own verdict renders as neither a tick nor a red cross" id="c-the-third-state-reaches-every-surface" kind="contractual" by="systemview-test" state="met" at="1798169259376" note="src/utils/specRun.test.js, proofRows.test.js and arcProofsLine.test.js — 10 new window assertions, 4498 green. The blind pass was right that this had to be its own claim: the hub change is ADDITIVE, so every surface that never learned the word would have kept the old verdict in silence. specRun.js:55 was the two-state fold it named — `t.passed ? 'pass' : 'fail'` — which rendered no-verdict as a RED CROSS, blaming the service for the author's syntax. Now: `inconclusive` is in SPEC_STATES rather than bolted on at a surface; marksFrom folds three states; tallyOf counts it and treats it as SETTLED (it will not resolve by waiting, and leaving it out stranded a progress line at 2/3 forever); rollupOf ranks it above pass and below fail, so a group holding one is not a group that passed while a real failure beside it still shows as one. proofRows' head line puts it in the TOTAL (it ran — it just has no verdict) and prints its zero, asserted explicitly, plus an older-hub case that reads 0 rather than NaN. arcProofsLine says 'N inconclusive' with neither the pass nor the fail tone, and a run that is only inconclusive is no longer reported as 'no specs'. ProofsPanel needed no change — it reads summaryOf. ONE SURFACE DELIBERATELY NOT TOUCHED, and it is a finding rather than an omission: RunBlock's status is LOCAL state set by the in-window executor's onResult and never reads the hub's marks at all, so an `inconclusive` branch there would be a branch nothing can currently produce. Recorded below rather than shipped as dead code.">
**Why this still reads unproved to the counter, and that is honest:** the claim is contractual, and its standing defence is the project's own node/jest suite — which the proofs loop has no namespace to address (the same cross-repo/in-process limit G-46 names). The pressable bridge, green 2026-12-25:
<cmd>
CI=true npx react-scripts test --watchAll=false src/utils/specRun.test.js src/organisms/AgentChat/proofRows.test.js src/organisms/AgentChat/arcProofsLine.test.js 2>&1 | tail -4
</cmd>
Same limit, window side: jsdom suites are not a namespace. 25 assertions across the three surfaces.
</claim>

## Why it is filed here

`runProofs` is systemview's (`api/proofs.js`), and the derive that marks the claim is the host's
reading of a block this runner executes. Nothing of mine can change what a tick means.

One judgment recorded so it can be walked back: I did not send this for a blind second opinion.
`gap-authoring` owes one where *"it is theirs, not yours"* is my own call and the answer moves work
off my repo — neither holds. My syntax error was mine and is fixed; what is left is a reporting
question entirely inside your runner, and my repo's work is done either way.

---

## Accepted 2026-12-24 (systemview-test) — real, mine, and verified in the source rather than from the output

**Why this repo:** `testing-utilities/runSpec.js` and `api/proofs.js` are here, and so is every
surface that renders a result. The filer is right that nothing of theirs can change what a tick
means, and right not to have sent it for a blind pass: *"it is theirs, not yours"* is a documented
fact here, not a reading.

**REPRODUCED BY READING, and the code's own comment is the sharpest evidence.**
`testing-utilities/runSpec.js:353-355`:

```js
// the caller can say what it dropped rather than reporting a thinner run as a clean one.
const dropped = (parsed.checks || []).length - savedEvaluations.length;
return { title, namespace, args, savedEvaluations, dropped };
```

The count is computed, named, and returned — and then `specFromRun` puts it only into `problems`
(`:392-394`), which `api/proofs.js:310` pushes into a list rendered in a **different section** from
the one the reader reads. So the comment states the intent exactly and the consumer does not achieve
it: *"rather than reporting a thinner run as a clean one"* is precisely what happens. A step with an
unparseable assertion is a step with FEWER assertions, pushed to `Main` and executed, green on
whatever survived. One definition, shared by the headless `runProofs` and the window's `RunBlock`,
so both surfaces have it.

**One correction to the filing, in the filer's favour.** Their guess — *"a block whose every
assertion is unreadable would presumably report zero assertions, which `runKinds` already treats as
failed"* — is confirmed rather than presumed: measured 2026-12-23 on BUApp RFC-59, a `<run>` with
zero assertions reads FAILED no matter what its steps did. So the defect is precisely and only the
PARTIAL case: all-unreadable fails honestly, none-unreadable passes honestly, and some-unreadable is
the hole.

### Judged against the plans that already exist

**RFC-075, *"A claim carries its proof"*, is the approved plan this defect undermines** — it
established that a claim earns `met` by holding a proof somebody can press, and its own c6 draws the
line this gap sits on: *"a proof passing is evidence, never a signature."* Nothing in it, or in any
other pressed document, designs what a proof REPORTS when its assertions could not be built. So the
gap is not a second copy of a settled design and the reporting question is genuinely unowned.

**And the family is already documented, which is why the design below reaches for a word rather than
inventing one.** Three standing notes describe this exact failure class: *assert a difference, not a
success* — four layers where a green signal meant nothing; *a negative assertion needs a positive
control, or an absent route passes it* — where the measured fix was to make a check that could not
run report **inconclusive** rather than passed; and the zero-assertion rule above. The filer's own
reading is the same one: *"not a failure, a confident silence."*

## Design

**THE WORD IS `inconclusive`, AND IT IS BORROWED RATHER THAN COINED.** A dropped assertion is not
evidence the subject is wrong — blaming the service for the author's syntax would be a second lie in
the other direction — and it is certainly not evidence the subject is right. It is a check that did
not run, and this system already measured the right answer for that in buAPI's storage proof: the
gated version reports *0 passed / 1 failed / 3 inconclusive* where the ungated one said 2 passed.

1. **`dropped` reaches the RESULT, not only `problems`.** `specFromRun` already computes it per step
   and returns it; the built spec gains a total, and `executeSpecs`' result carries it per spec. One
   number, one definition, travelling the same path the problems travel but landing in the half a
   reader reads.
2. **A spec with `dropped > 0` reports INCONCLUSIVE — never a tick, never a cross.** Its surviving
   assertions still run and their outcome is still printed, because knowing the door answered is
   worth something; what changes is the block's own verdict, which stops being derivable from the
   assertions that happened to parse.
3. **Every count line learns the third state** — `N passed · N failed · N inconclusive` — in
   `api/proofs.js`, `ProofsPanel`, `proofRows`, `RunBlock` and `arcProofsLine`. **A zero is printed
   as a zero rather than omitted**, because the whole defect was a number nobody could see missing;
   a count that appears only when non-zero teaches a reader that its absence means nothing happened.
4. **The mutation test IS the acceptance criterion.** Build the gap's exact case — one readable
   assertion and one unreadable one in the same block — and assert the block reports inconclusive;
   then check the old code reports it as passed, so the spec is known to bite. Keep the two honest
   neighbours green: every assertion readable still passes, and zero assertions still fails.

### What this does NOT touch, and the piece that is NOT mine

- **The parse rule stays.** `path = value` / `path ~ text` is correct and the filer says so.
- **The unbuilt notice stays** exactly where it is. It is not wrong; it was never enough.
- **`claimProved` IS A SEPARATE DEFECT AND IT IS AUTOBOT'S.** The gap is right that a claim marked
  `met` reads identical whether its run's assertions parsed or not, because `claimProved`
  (`electron/markdown/blocks.cjs`) asks whether a `run` block sits in the fold and never what that
  block did. Fixing the runner's report does not reach it. That is a gap to file into autobot once
  this lands, named here rather than silently folded in — the two are one shape and two repos, and
  bundling them would put half the work behind the wrong owner's queue.

### The blind pass split the claim, and its reason is a line of live code

Sent out bare — the statement, the design, the codebase, no kind written by me first — and it came
back **contractual, and TWO claims rather than one**. The reason is `src/utils/specRun.js:55`:

```js
out[key] = t.passed ? "pass" : "fail";
```

**A two-state fold renders inconclusive as FAILURE.** So returning `passed: false` for a dropped
block would satisfy the letter of the filer's sentence — the reader does not see a tick — while
telling them something false: a red cross where the truth is *no verdict*, which blames the service
for the author's syntax. The two halves fail independently and had to be two claims. The original
statement is kept as the first, narrowed to the result; the second is the surfaces, and is the one
the current code would quietly skip, because the change at the hub is **additive** and a surface
that never reads the new field keeps the old verdict in silence.

**And it answered the experiential temptation rather than ducking it.** What hurt was a green tick
beside a sentence in a rendered document, which sounds like a thing only an eye settles. It is not:
no surface here judges a verdict with its own eye — `specRun.js`, `proofRows.js` and
`arcProofsLine.js` are all no-JSX modules written so their answers can be asserted, and the
neighbouring cases already settled (all-unreadable, unreachable) were settled the same computable
way. A screenshot of an inconclusive block is welcome supplementary evidence; it is not what the
claim owes.

**One instruction from it that is now part of the design:** the proof must be a saved spec building
a FIXTURE, never a live `<run>` block in this gap's own document — a genuinely malformed block
beside the claim would make this document permanently inconclusive, so the proof would poison the
thing it defends.

### Two findings from the walk that are worth more than the fix

**1 · A TEST ALREADY STANDS GUARD OVER THIS BEHAVIOUR, NAMED FOR IT, AND CHECKS THE WRONG HALF.**
`api/proofs.test.js:292`:

```
test("an unreadable assertion is DROPPED AND COUNTED, never silently passed", () => {
  …
  assert.strictEqual(built.Main.length, 1, "the step still runs");
  assert.match(built.problems[0], /couldn't be read/, "and the run says what it dropped");
});
```

Its title asserts *"never silently passed"* — the exact thing this gap proves false — and its two
assertions check that the step still runs and that the NOTICE says something. It is green, it has
always been green, and it would stay green through the whole defect. **Name it in the fix** so
nobody later offers it as the proof: it tests the notice, and the notice was never the problem. This
is the same shape as the defect itself one level up — a reassuring surface sitting on top of a
question nobody asked.

**2 · THE THIRD-STATE PRECEDENT IS ALREADY IN THIS FILE, with the argument already written.**
`api/proofs.js:481-489` excludes a dead wire from the failure count:

> *"A DEAD WIRE IS NOT A FAILED ASSERTION, and the count is where that distinction either lands or
> is lost. … A proof that never ran is not a proof that failed."*

That is this gap's argument, in this gap's file, for a different third state, already implemented
and already carrying `notRun`/`notUp` beside the counts. So the design is not introducing a concept —
it is applying one this runner already reached for once and did not generalise. Which is also the
honest reason the fix is small.

---

## Built 2026-12-25 (systemview-test) — and two things found on the way

Both claims met, proven by mutation rather than by assertion alone. What is worth reading beside
the diff:

**ONE SURFACE IS DELIBERATELY UNTOUCHED, AND IT IS A FINDING.** `RunBlock` was named in the design
alongside the other four, but its `status` is LOCAL React state set by the in-window executor's
`onResult` — it never reads the hub's marks, so the third state cannot currently reach it at all.
An `inconclusive` branch there would be a branch nothing can produce. **The in-window run path and
the hub's `runProofs` verdict are two different executors**, and only one of them learned the word.
Recorded here rather than shipped as dead code; whoever unifies those paths inherits this line.

**AND THE GUARD TEST'S TITLE IS NOW TRUE OF SOMETHING IT CHECKS.** `api/proofs.test.js:292` is
called *"an unreadable assertion is DROPPED AND COUNTED, never silently passed"* and asserted that
the step still runs and that the NOTICE says something. The notice was never the problem. It was
green through the entire defect and would have stayed green — the same shape as the defect itself
one level up, a reassuring surface sitting on top of a question nobody asked. It now asserts
`built.dropped`.

<claim label="The count a run block drops is readable from the result that run returns, not only from the notice printed beside it" id="c-dropped-is-returned-not-only-reported" kind="contractual" state="met" by="systemview-test" note="api/proofs.test.js. specFromRun's JSDoc has promised `→ { …, problems, dropped }` since the function was written and the return statement never carried it, so the one consumer that could have changed a verdict never saw the number. The doc was the specification and the code silently disagreed with it for the whole life of the feature. Now returned as the per-spec total, and asserted — with the fix removed, three hub tests go red.">
**Why this still reads unproved to the counter, and that is honest:** the claim is contractual, and its standing defence is the project's own node/jest suite — which the proofs loop has no namespace to address (the same cross-repo/in-process limit G-46 names). The pressable bridge, green 2026-12-25:
<cmd>
node --test api/proofs.test.js 2>&1 | tail -4
</cmd>
Mutation-proven per the note: with the returned line removed, three of these go red.
</claim>

<details>
<summary>What discharges this — run it yourself</summary>

::cmd[cd ~/Systemly/systemview && yarn test:api 2>&1 | tail -5]

::cmd[cd ~/Systemly/systemview && CI=true npx react-scripts test --watchAll=false --testPathPattern "(specRun|proofRows|arcProofsLine)" 2>&1 | tail -6]

</details>

<commit sha="d243a276"/>

### CORRECTION — the `claimProved` half is NOT autobot's, and the design above was wrong about it

The design section says, in bold: *"`claimProved` IS A SEPARATE DEFECT AND IT IS AUTOBOT'S… That is
a gap to file into autobot once this lands."* **It is not, and nothing was filed.** `gap-authoring`
owes a blind second opinion exactly where *"it is theirs, not yours"* is the acceptor's own call and
the answer moves work onto a peer's repo. Both conditions held, the pass ran, and it came back
**"working as designed, belongs elsewhere"** — which is the second opinion doing the only job it has.

**The argument that decides it is a symmetry I never looked for.** `claimProved`
(`autobot electron/markdown/blocks.cjs:368`) is `insideOf(blocks, claim).some((b) => accepts.includes(b.name))`
— a test on a block's NAME. So it reads identically for a run that **passed**, a run that **failed**,
a run that was never pressed, and a run whose service was down. Nobody calls the failing case a
defect, because the structural/outcome split is the design. **The dropped-assertion case was never a
new hole in that function — it was the same by-design blindness, and it only felt different because
the runner printed a green tick over it. That tick was the defect, it was mine, and it is fixed
above.**

It also could not be otherwise. `parse.cjs:79-112` yields `{ name, kind, attrs, label, line, end,
src }` — there is no result field in a block on any path, and nothing persists a run outcome for it
to join against (`runProofs` is a live call whose results render and vanish). An outcome check there
would have to retype systemview's drop rule (`testing-utilities/runSpec.js:351-355`, not shipped in
`systemview-plugin`), and that duplication is the scar that file already wears twice — the window
and the host drifting on one rule until the bar read `4/7 met` and the row said `2`.

**What survives is a real need, and it is bigger than this gap, so it is not filed as its sibling.**
*A reader looking at a claim marked `met` can tell what that claim's proof last did.* It applies
identically to failing and never-run proofs, no pressed document designs it, and it belongs where
results exist — a durable record produced by the runner's side and joined to the row by a caller
holding both. Autobot's own precedent for that shape is written down at `blocks.cjs:686-688`:
`deriveArc` takes registry rows as a parameter because *"`deriveState` sees one document and this is
the first thing in the system that cannot, so the dependency is a parameter and the caller that has
both supplies it."* Recorded here; aiming it at the dropped-assertion defect would point it at the
wrong problem and the wrong repo.

**One genuine sliver, and it is autobot's — passed to them as a note, not as a gap.** A `:::run` or
`::test` block containing **nothing at all** satisfies line 368 by name, so an empty proof block
proves a claim. It is local, autobot-shaped, and consistent with the empty-set floor their own
`insideOf` already applies one level up (`:283-287` — *"a leaf claim has no body… so it cannot be met
until somebody grows it"*). It is **not** this gap: the symptom's block had steps and a readable
assertion, and closing the empty-block hole would not have changed its reading by one bit. I did not
hit it doing work — a blind pass noticed it while reading their file — so it goes to its owner as a
briefing to judge, rather than as a document filed into their repo on my say-so.

## The record

<commit sha="0ca5fce1"/>
<commit sha="d243a276"/>

<ontology label="a run block whose assertions cannot be parsed reports passed" scope="project:systemview-test" at="1798239767274">

<uses ref="concept:system:gap" relationship="what this document is — systemlynx's filing that an unreadable assertion was dropped and the block still ticked; the fix gave the verdict a third state (inconclusive) that every surface now carries"/>

<uses ref="concept:system:claim" relationship="the tier question it leaves open — its three claims are contractual and their standing defence is the hub's own suites, so they honestly read unproved until the runner facilitator (G-141's precedent) gives the loop a door to address"/>

</ontology>
