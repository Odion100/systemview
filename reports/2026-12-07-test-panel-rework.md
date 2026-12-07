# Test panel rework — saved tests, a cascading picker, a collapsible scratchpad, runnable doc-proofs

::report{id="Test panel rework — saved tests, cascading picker, collapsible scratchpad, runnable doc-proofs" as=planning retain=60d}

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

## Where the code lives (starting points)

`src/pages/SystemView/SystemView.js`, `src/shared/fullTestRun.js`, `src/utils/proofsBus.js`,
`src/atoms/Markdown/blocks/TestEmbed.js` + `RunBlock.js` + `CmdBlock.js`, `src/atoms/Markdown/
blocks/DocProofs.js`. The Services picker to mirror for the cascading dropdown is in the Services
section of the window. Verify every change by LOOKING (CDP :9223) and by RUNNING, never by assertion.
