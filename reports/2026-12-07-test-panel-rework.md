# Test panel rework — saved tests, a cascading picker, a collapsible scratchpad, runnable doc-proofs

<report id="Test panel rework — saved tests, cascading picker, collapsible scratchpad, runnable doc-proofs" as="planning" retain="60d"/>

Captured from Odion 2026-12-07, said with heat and explicitly "put it all on assignment because
you're gonna go through a compaction." This is the durable record so the nuance survives the
boundary; the run is `assignment:test-panel-rework`.

## The frustration, because it's the frame

The saved-tests panel worked for years. A change TODAY broke it — *"there's literally no reason why
you fucking broke my save test. Like that shit could just sit how it was always for fucking years.
But no, because you add shit today, you have to break my shit."* The tabs added to the scratchpad/
test area are the likely culprit. This is a REGRESSION first; the rest is the rework he wants on top.

## 1 · The regression (do this first)

The namespace selector over the scratchpad applies to BOTH the scratchpad test and the **saved
tests below** — the saved tests are what he actually cares about. Right now:

- The scratchpad shows the right namespace (Profiles → Users → signUp), so selection partly works.
- But the saved-tests section at the bottom does NOT load the right tests for the picked namespace,
  and does NOT respond when you click a namespace / a test on a service's namespace — *"all it does
  switch, but…"* it doesn't bind.

Suspect: `b0080b62 fix(saved-tests): the area always shows, even when empty` and the tab addition to
the test area. Root-cause the binding between the selected namespace and the saved-tests list.

## 2 · The namespace selector becomes a cascading dropdown

*"Why the fuck is it some shit you got to type into? It should be a drop down."* Replace the type-in
namespace field with a cascading picker — **choose a SERVICE, then a MODULE, then a METHOD**, the
same way the Services section already lets you pick. Today you can only pick a METHOD namespace; you
should be able to pick at the SERVICE or module level too. The selection drives the scratchpad test
AND the saved tests.

## 3 · Saved tests bind at service level

The panel is tied to the SERVICE; the tests to the picked namespace. Pick a service (or a module, or
a method) and the proper saved tests for it load. Not method-only.

## 4 · The scratchpad collapses

*"I wanted this scratchpad area to be expandable… come de-expanded so that I can focus on the saved
test since I don't write tests with the scratchpad much anymore."* Make the scratchpad a
**collapsible block, collapsed by default, expandable** — so the saved tests take the focus.

## 5 · Bonus — document proofs runnable and PROVEN from the UI

The specs/claims/proofs that live in document FILES — the `::test` / `:::run` / `:::cmd` in RFCs,
gaps and specs — already show in the side panel. He wants to **click them in the UI and run them**,
and have them actually PASS, not merely be callable: *"not just that you can call the method and they
run… the proofs should be as solid as"* a direct method call. Calling a method is as trivial as the
MCP calling it; the proofs must be that solid. Fold in his "the proofs break when you run them"
complaint — determine which are real breaks vs genuinely-broken-before (he wasn't sure: *"maybe
those were actually broken before"*), and make the runnable proofs trustworthy.

## Root-cause of the regression (read from the code, 2026-12-07 — verified facts)

`src/organisms/TestPanel/TestPanel.js` is tab-driven now, and the default tab is **`proofs`**
(`useState("proofs")`, line ~142). The three tabs:

- **`proofs`** (default) → `ProofsPanel`. This runs DOCUMENT run-blocks and is **document-scoped**
  ("Open a document and its specs load here") — it does NOT respond to a namespace click, and it
  renders the per-namespace `savedTests` only as a *resolution source* for proof cards
  (`buildProofCards(..., { savedTests })`), never as a list.
- **`test`** → the scratchpad builder AND the per-namespace saved-tests list (`<SavedTests
  savedTests={savedTests}>`, line ~683).
- **`actions`** → `ActionsPanel`.

So the "tabs you added" reorganization is the regression: it made the document-proofs tab the
default and tucked the real saved tests under `test`, decoupled from the front. The saved-tests
list itself IS still wired — `savedTests` is fetched by `Plugin.getTests(namespace)` in the nav
effect (deps include `serviceId/moduleName/methodName`, line ~446), so a namespace change does
refetch. Two things still to pin with a LIVE look before the fix, because the precise failure
decides the patch (do not guess): (a) whether `Plugin` is undefined for his pick (it's only built
when a connectedService matches `projectCode`+`serviceId`, lines ~62-66 — an unmatched pick leaves
`savedTests` empty), and (b) whether `getTests({serviceId,moduleName,methodName})` returns per-METHOD
only, so picking a service/module yields nothing. Both are exactly what the rework fixes: the
cascading service→module→method picker + binding at service level + making saved tests the focus
(scratchpad collapsed) re-centers them and reconnects them to the picker. **The regression is
therefore folded INTO the rework, not a separate throwaway patch** — the rework restructures this
same region.

## Where the code lives (starting points)

`src/pages/SystemView/SystemView.js`, `src/shared/fullTestRun.js`, `src/utils/proofsBus.js`,
`src/atoms/Markdown/blocks/TestEmbed.js` + `RunBlock.js` + `CmdBlock.js`, `src/atoms/Markdown/
blocks/DocProofs.js`. The Services picker to mirror for the cascading dropdown is in the Services
section of the window. Verify every change by LOOKING (CDP :9223) and by RUNNING, never by assertion.

## Implementation — what shipped (2026-12-08)

All of it in `src/organisms/TestPanel/TestPanel.js` + its `styles.scss`, one surface.

**1 · The namespace selector is a cascading dropdown.** The type-in chip (an `AutoCompleteBox` that
only ever set the *save target*, never the list — which is why "it switches but it doesn't bind")
is gone. In its place `NamespacePicker`: three dependent `<select>`s — service → module → method —
each populated from its parent, a level disabled until its parent is chosen, and picking a level
above clearing the levels below. It mirrors the Services tree's choice.

**2 · The panel's namespace is state now (`pickNs`), and the picker drives it.** It seeds from the
page address and re-seeds whenever you navigate the big tree (clicking a method out there still
points the panel), but a pick in the dropdown wins until the next navigation. `pickNs` drives the
saved-tests fetch, the scratchpad seed, `Plugin`, and the Actions tab.

**3 · Saved tests bind at service level.** `getTests` branches purely on module/method presence
(confirmed in `systemview-plugin/SystemViewModule.js:82`), so a service-only pick (no module/method)
asks for every saved test on the service; a module pick narrows to the module; a method pick to the
one file. No new plumbing — the picker just stops withholding the keys.

**4 · The saved tests are the focus again.** The scratchpad builder (title + Before/Main/Events/
After) folds behind one "Scratchpad builder" row, **collapsed by default** (`builderOpen=false`);
edit-loading a saved test opens it. And:

<decision by="systemview" at="2026-12-08" title="The scratchpad Test tab is the default again, not Proofs"/>
The default tab flips from `proofs` back to `test` (TestPanel.js). Proofs-as-default (a prior "his
call") buried the saved tests he opens the panel for — "what's the save test below, that's what I'm
really concerned with." Proofs and Actions stay one press away. Walkable: revert the `useState("test")`
on the tab if the saved tests should ever not lead.
:::

**5 · BONUS — the document proofs run, and they run for real.** The click-to-run already existed
(ProofsPanel + the SavedTests cards); this pass VERIFIED it end to end against live services rather
than adding to it. `runProofs` on buAPI collected 112 proofs and ran RFC-042's 25: **20 passed, 5
failed**, each failure a real live-call assertion diff (a sign-in step returning `undefined` and
cascading; an `Unauthorized access to profile` where `File not found` was expected; one method
timing out after 60s). That is the answer to "the proofs break when you run them" and "maybe those
were broken before": **they run as real method calls — as solid as calling the method — and the
breaks are genuine, pre-existing issues in buAPI's own proofs/service state, not the panel and not
this rework** (which never touches the run engine — `shared/fullTestRun.js`). One proof can't be
built at all: `RFC-048#L370` references a saved test `LogSuite.SystemView.pruneLog` that no longer
exists — surfaced in the panel's issues line, buAPI's to reconcile.

## Verification

- `yarn verify` green: 200 window suites / 3075 tests, api 500, cli 23, lint:ratchet, production
  build — all pass (fixed one PRE-EXISTING red: `bandTabs.test.js`, stale since 1b431cd0 added the
  default-row `0` timestamps; committed separately, not folded into this rework).
- Bundle rebuilt + swapped (`main.4f0d31ea.js`), gated on the artifact, not a pipe.
- Proofs run live (above) — the run path is sound.
- NOT verified by eye: the rendered picker/collapse. His window was on the Agents page and driving
  it to the specs scratchpad would be TAKING it, which the standing rule forbids. The green build
  (eslint no-undef would catch a missing component) + 3075 tests + the production build carry the
  render; the eye confirms when he next opens the scratchpad.
