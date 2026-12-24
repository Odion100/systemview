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

<claim id="c-an-unreadable-assertion-is-not-a-pass" kind="contractual" by="systemlynx">An executed spec with a dropped assertion reports INCONCLUSIVE — neither passed nor failed — with its surviving assertions' outcomes still printed, and every count line carries the third state, printing a zero rather than omitting it</claim>

<claim id="c-the-third-state-reaches-every-surface" kind="contractual" by="systemlynx|systemview-test">The mark and the rollup every proof surface reads derive that third state from the result, so the block's own verdict renders as neither a tick nor a red cross</claim>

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
