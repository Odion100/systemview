<report id="The test engine is one crash-safe loop both sides run" as="spec" retain="30d"/>

<glance>
- **agent** — systemview-test
- **run** — `job:proactive-development`
- **agenda** — board `1793400131924`: FullTestController existed twice, with two result shapes
- **new features** — none
- **fixes** — a spec that hit a rejected step **aborted** mid-run in the test window; it now continues past it and records the error, exactly as the same spec does when run from a document
- **corrections** — none
- **decisions** — the run loop is shared (`src/shared`); `saveTests` stays window-only (browser deps), which is correct separation, not a divergence
- **live** — `src/`, the served bundle rebuilt and swapped to `main.4ce177aa`; the window self-updates on its next idle swap
- **checked** — shared spec 7 · hub 464 · cli 23 · `yarn verify` green incl. production build
</glance>

## Terms

- **`runFullTest`** — the method that flattens a `{sections, order}` test into a step list and runs it; the thing that existed twice
- **`Test.class`** — a single test step; its `runTest()` normally records its own pass/fail, but a resolution-phase throw escapes before that recorder
- **`src/shared`** — CommonJS modules under `src/`, shipped in `package.json` `files`, importable by **both** the window (webpack) and the hub (node). The `docHash.js` pattern

## What landed

There was one engine for running a spec and there were two copies of it, and they had drifted into **different behaviour**. Run a spec from a document (the hub path) and a rejected step was caught, recorded, and the run continued. Run the same spec in the test window and a rejected step threw out of the whole run, leaving every later step unrun with nothing recorded. Same spec, two results.

The run loop now lives once, in `src/shared/fullTestRun.js`, and both `FullTestController`s delegate to it. The test window inherits the hub's crash-safety and its result shape. `saveTests` — which needs connected browser services — stays in the window controller alone; it was never a second engine, just window-only work.

## The claim, and the proof you can run

<claim id="c-one-loop-both-sides">
A spec run in the test window continues past a rejected step and records it as `response_type="error"` — it does not abort the run — exactly as the same spec run from a document does. Both sides execute the one loop in `src/shared/fullTestRun.js`.

<cmd>
cd ~/Systemly/systemview && CI=true yarn test --testPathPattern=shared/fullTestRun
</cmd>
</claim>

The proof is an in-process suite, not a service spec: the test engine has no service namespace to point a `::test` at, so this is honestly **met** (the behaviour runs and is asserted) and structurally un-`spec'd` — the same state `gaps/UNSAVED_EVALUATIONS…` recorded for the engine's own checks. The load-bearing assertion is *"a rejected step does not abort the run"* — the window's old bug, now gone because the window runs the hub's loop.

## The commits

<commit sha="7fae48f7"/>

<commit sha="dd6a7133"/>

## Walk it yourself

<file>~/Systemly/systemview/src/shared/fullTestRun.js</file>

- [ ] `git show 7fae48f7` — the shared loop + both controllers reduced to thin delegates. The window's `runFullTest` was a bare `await step.runTest()` with no catch; it is now `runSteps(flattenSteps(FullTest), onStep)`.
- [ ] `git diff 7fae48f7~1 -- src/organisms/TestPanel/components/FullTestController.js` — the window loop that used to abort, replaced.
- [ ] It is `src/`, so it is **live via the rebuilt bundle** (`main.4ce177aa`) — no press arms it; the window swaps itself on its next idle moment.

## Where the tests stand

| check | where | result |
|---|---|---|
| `shared/fullTestRun.test.js` (new — crash-safety, onStep, flatten, parity) | window jest | 7 green |
| `yarn test:api` (hub drives `runFullTest` through `require("../src/shared/…")`) | node | 464 green |
| `yarn test:cli` (`runFullTest({ sections, order })`) | node | 23 green |
| `yarn verify` (all suites + eslint `no-undef` + production build) | all | green; the window's webpack import resolves |

## What I could NOT verify

- **The test-panel UI was not driven headlessly.** The proof is the shared loop (unit-tested) plus the hub integration (the api/cli suites run through it end-to-end). The window's `TestPanel`/`TestStory` call `runFullTest` with the same contract the suite exercises, but I did not click a spec through the live panel — that is a same-machine manual check, and `onStep` re-render is asserted at the loop, not at the React render.
- **No behaviour changes on the passing path.** The crash-safety only engages when a step *rejects*; a spec where every step resolves runs identically to before on both sides. The 464/23 green hub and cli suites are the evidence that the common path is untouched.
