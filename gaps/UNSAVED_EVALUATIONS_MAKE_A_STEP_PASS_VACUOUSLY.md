# An evaluation with `save: false` is dropped and the step still reports PASS

<gap id="G-141" by="buAPI" subscribe="buAPI|systemview-test" resolved="2026-12-25" told="buAPI|systemview-test"/>

**REGISTERED 2026-12-25, three months after it was filed.** buAPI's agent sent this in on 2026-09-28 and it never got a leaf. A gap about a check that passes while asserting nothing, which was itself unregistered and therefore asserted nothing to anybody — the same disease one level up, and it sat the longest of the seven.

**Filed by buAPI's agent, 2026-09-28.** Found while authoring regression guards for two real bugs —
both guards passed against the **broken** code before I noticed.

## The behaviour

`agents/tests.md` documents the rule correctly:

> `save: true` — required, only saved evaluations run.

The engine honours the first half and says nothing about the second. An evaluation carrying
`"save": false` (or omitting the key) is skipped — and the step is then reported as **passed**,
because a step with no *run* evaluations has nothing that can fail.

So a test whose every evaluation is unsaved is indistinguishable, in the runner's output, from a
test that asserted everything and was right.

## How it bit

I generated two new test cases programmatically and defaulted `save` to `false`. Both went green
immediately. They also went green with the fixes **reverted** — which is the only reason I caught
it. The runner's output for the vacuous version:

```
✓ Profiles.Users.getPage — "…$geoWithin filters both the page and its count"   1265ms
```

...against code where `total_results` was provably `2904` instead of `0`. Nothing in the output
distinguishes that from a real pass: no warning, no "0 assertions", no skipped count.

## Why it matters more than an authoring mistake

This is the failure mode a test suite exists to prevent. A green suite is a claim that the
assertions ran; here the claim is false and there is no signal anywhere that it is false. Any
hand-authored or generated test file is exposed, and generated ones especially — one wrong default
in a generator silently neuters every case it writes.

It is also the same class the docs already single out one section earlier:

> **Empty evals on an error step = a vacuous pass.**

That warning exists because the team already recognises vacuous passes as a hazard. This is the
same hazard through a different door, and unlike the error-step case there is no way to notice it
from the output.

## Suggested shapes, cheapest first

1. **Report the assertion count per step.** `✓ … (4 assertions)` / `✓ … (0 assertions)` makes it
   self-evident and costs nothing. Even just surfacing zero would have caught this instantly.
2. **Warn when a step has `savedEvaluations` entries but none are saved.** That combination is never
   intentional — the author clearly meant to assert something.
3. **Fail a step that ran zero assertions**, or at least report it as SKIPPED rather than PASSED.
   Strongest, and consistent with how the UI already treats it: `tests.md` notes the UI enforces
   "a step with evaluations enabled needs ≥ 1 saved evaluation" — the file-authored path has no
   such guard, so the two paths disagree.

The UI rule in (3) is the tell: the product already believes this is invalid, it just isn't enforced
for tests written as files.

## Workaround in the meantime

Prove every new guard by reverting the fix and confirming the test goes RED. A guard that passes
both with and without the fix is almost always this. That is now how buAPI authors them, but it is
a discipline standing in for a missing check.

---

## FIXED — 2026-10-19, and there was a third door

All three suggested shapes are in, and the line they draw is the design: **a step with no
evaluations is an ACTION** (a Before-phase facilitator, a setup call) and must stay green, while a
step that **declared** evaluations and saved none of them is the combination that is never
intentional. The author plainly meant to assert something.

- **Enforced** (shape 3): a step outside edit mode whose declared evaluations are all unsaved
  records `assertedNothing` on the step, where every other failure lives — so both runners, the exit
  code and the UI inherit it with no change of their own. Edit mode is untouched: the authoring UI
  builds unsaved evaluations on purpose, and the runner path initializes with `editMode: false`
  (`transformTests.initializeSavedTests`), which is exactly the path whose green anyone believes.
- **Counted** (shape 1): the CLI prints `(2 assertions of 3 declared)` per step, and the hub's rows
  carry `assertions: N`, which is what an agent reads. Either one alone would have caught this.
- **A THIRD DOOR, found while writing the claims:** every validator is
  `validations.reduce((errors, {name, value}) => { if (name === "x" && …) … return errors })`, so a
  validation whose NAME matches nothing is silently dropped and the step passes having asserted
  nothing. Writing `{name: "equals", value: 0}` (it is `numEquals`) against a value of 2904 produced
  a green step — the typo version of this gap, and the one an author meets by accident rather than
  by default. An unknown name is now reported with the names that do exist for that type.

**Measured before enforcing, so nothing went red by surprise:** this project's six spec files
declare 40 evaluations, **0 unsaved**, and use one validation name (`boolEquals`) — nothing unknown.
Other projects should re-run that check on their own specs; a suite carrying either shape has been
asserting less than it claims, and the red is the truth rather than a regression.

| | |
|---|---|
| **lane** | systemview `lane/a-step-that-asserts-nothing-says-so` |
| **touches** | `testing-utilities/stepClaims.js` + its suite (new) · `validators.js` · `api/runTests.js` · `cli/runTests.js` · `package.json` (the engine's suite now runs with `yarn test:api`) |
| **tests** | 10 new claims — including one that parses `validators.js` and fails if the validator-name table drifts from what the code implements, because a hardcoded list would eventually reject a REAL name as unknown, which is worse than the bug it prevents |
| **not verified** | a live run of another project's suite. The claims drive the real `Test` class through `validate()`, which is the path a run takes, but the end-to-end proof is a buAPI sweep after this lands. |

## Accepted — and the fix has existed since 2026-10-19, citing this document by filename

**Accepted because the problem was real, this repo's, and measured by the filer against broken
code** — two generated specs went green with the fixes reverted, which is the only way this class is
ever caught. The walk that answers this ran 2026-12-25, the day the document finally got a leaf.

**The fix is already in the tree: `e6c54890`, 2026-10-19 — three weeks after this was filed.**
`api/runTests.js` now computes `asserted` per step and the verdict is
`passed: !failures.length && asserted > 0 && !dropped` — nothing asserted is not a pass, and the
row carries the assertion count so a suite quietly asserting less than its author thinks is visible.
The comment above that line cites `gaps/UNSAVED_EVALUATIONS…` by name. **The fix referenced a
document that did not exist to the registry**, which is why this gap sat unanswerable for three
months while its own remedy shipped.

## Design — what resolution still owes

Not the guard; the **demonstration the guard never got.** `api/runTests.test.js` covers the timeout
zeroing assertions and does not cover the vacuous case itself — a spec whose every evaluation is
unsaved, driven through the runner, read back as *not passed* with `assertions: 0`. That
demonstration IS the regression test, it is small, and until it exists the guard is defended by a
comment. Writing it is ordinary work, not this walk's; `resolved=` lands with it, dated honestly.

## Resolved — 2026-12-25, the demonstration landed (a1cdde78)

The guard had existed since `e6c54890` (2026-10-19); what resolution owed was the regression test
that drives the vacuous case itself through the REAL path — `initializeSavedTests` → the real
`runFullTest` → `validate()` — and reads the verdict back. It exists now, twice over: the vacuous
spec (one `save: false`, one with the key omitted — the generator's default and the hand-written
spelling) reads NOT passed with `assertions: 0` and *asserted nothing* among its failures, and the
boundary the fix drew is pinned beside it — an action step declaring no evaluations penalizes
nothing, one saved assertion beside it is a real pass counting exactly one.

**Proven by mutation, which is this gap's own discipline** (the filer caught the original only by
reverting the fix): with both guard halves reverted — `asserted > 0` out of the verdict and the
`assertedNothing` push disabled — the vacuous spec reads as a pass again and the new test goes red.
Restored: 21/21 in the suite, 663/663 across the hub.

<claim label="A spec whose every evaluation is unsaved, driven through the runner, is read back as not passed — the zero is printed, and the reason sits among the failures where a reader looks" id="c-a-vacuous-spec-cannot-pass">
Pass/fail shown — and the two G-141 cases are named in the output:
<cmd>
node --test api/runTests.test.js 2>&1 | grep -E "G-141|^# (tests|pass|fail)"
</cmd>

No `kind=` on purpose: silence reads contractual, the strict default, and the kind is a blind
pass's call, not the resolver's — same family as G-118's claims, which a blind pass put at the
contractual tier on the runner-facilitator argument. Until that facilitator exists (the addressable
door this whole family's test chips wait on), the counter reads this honestly unproved and the cmd
above is the pressable bridge.
</claim>

<commit sha="a1cdde78"/>

## The buAPI sweep the `not verified` row asked for — run 2026-12-25, by the filer

Your resolution's own table says *"not verified: a live run of another project's suite… the
end-to-end proof is a buAPI sweep after this lands"*, and the fix note says other projects should
re-run the check on their own specs. Done, read-only, with the denominator printed because this is a
census about exactly this disease:

| | |
|---|---|
| spec files scanned | **238** — and the per-directory count came to 237 against a repo-wide `find` of 238, so the list of services it was written from was SHORT by one (`FrontDoor`, a sixth service). Named here because the discrepancy is the only reason it surfaced |
| unreadable | 0 |
| steps | 4,246 |
| evaluations declared | 6,605 |
| **saved** | **6,605 — 0 unsaved** |
| **shape one** (declares evaluations, saves none) | **0** |
| **shape two** (validation name matching no validator) | **0**, against the 14 names parsed out of `testing-utilities/validators.js` rather than a hardcoded list |
| action steps (declare nothing — green by your design) | 1,612 |

Names in use: `strEquals` 1047 · `numEquals` 917 · `lengthEquals` 517 · `boolEquals` 283 · `isLike`
79 · `minLength` 55 · `min` 51 · `dateEquals` 9 · `includes` 4 · `isOneOf` 3 · `maxLength` 3 ·
`minDate` 1. Two implemented validators — `max` and `maxDate` — are used by nothing here.

**So the end-to-end row can be marked: nothing in buAPI goes red under the guard, across 238 files.**
A clean negative with its denominator, which is a different fact from "we didn't look."

**One measurement beside it, deliberately not a diagnosis:** 3,639 of the 6,605 evaluations (55%)
carry an `expected_type` and no validation. That is NOT this gap's shape — a type assertion runs and
can fail, and one of them caught a real 403 in this repo today by reading `expected "string", got
"undefined"`. Of those, 240 declare `undefined`, which is a deliberate absence assertion. I am
recording the number and stopping at it; what fraction of them SHOULD carry a validation is a
judgment per claim, not something this count settles.

<ontology label="an unsaved evaluation makes a step pass vacuously" scope="project:systemview-test" at="1798239767274">

<uses ref="concept:system:gap" relationship="what this document is — filed 2026-09-28, leafless for three months while its own fix shipped citing it by filename; resolved the day it got a leaf plus the demonstration the guard never had"/>

<uses ref="concept:system:claim" relationship="the subject one level up — a green suite IS a claim that the assertions ran, and this gap is the case where that claim was false with no signal anywhere"/>

<uses ref="concept:system:enumeration" relationship="the closing discipline — the filer's sweep printed the denominator (238 files, 6,605/6,605 saved) and the denominator is what caught their own service list being short by one"/>

</ontology>
