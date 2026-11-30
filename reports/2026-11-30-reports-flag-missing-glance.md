::report{id="A report with no glance now says so — the surface enforces the header" as=account retain=7d}

:::glance
- **agent** — systemview-test
- **run** — the proactive-development job, under his directive: reach for the most ambitious work
- **agenda** — make the system itself enforce the report glance, since the instruction kept being skipped
- **new features** — a report with no `:::glance` now reads `no glance` on its drawer row and its leaf
- **fixes** — none
- **corrections** — none
- **decisions** — the surface enforces it (not an instruction an agent can skip); `no glance` joins the existing `invalid` list
- **live** — on `lane/reports-flag-missing-glance` (autobot), NOT brought in; arms on his shell restart
- **checked** — all autobot markdown + documents suites green; systemview render side unaffected
:::

# A report with no glance now says so — the surface enforces the header

This report is itself the demonstration: the header above is the thing this change makes mandatory.

## The problem, as it actually failed

Every report is supposed to open with a `:::glance` — the fixed nine-field header (your ask,
2026-11-11: *"I want to see the same things across every report"*). But the instruction to write it
lived in exactly two places a lightweight report skips: the `report-authoring` skill, and the reports
chapter (reached only via the `context("which report kind…")` call). Write a quick `::report` leaf
without either, and nothing anywhere said the glance was missing. Every report I filed this session
proves it — none had one.

An instruction that can be skipped is exactly what failed. By your own rule the surface testifies, not
a doc.

## The fix — one derivation, flowing everywhere

`deriveState` (autobot `electron/markdown/blocks.cjs`) already derives a report's missing declarations
— `no subtype`, `no retention`, `no spec` — from the parse, and rides them to the drawer row, the
leaf, and the leaf's local fallback. **`no glance` is the same shape**: a body fact the block itself
cannot see. So it joins that list — `hasGlance` checks the parsed blocks for a `:::glance`, and a
report without one wears `no glance`, surfaced and never refused like every other missing part.

**Nothing in systemview changed.** `Report.js` and the drawer row already render `state.invalid`, so
the new reason appears on both with no client change.

## Where the tests stand

| check | result |
|---|---|
| `markdown-state.js` (the report-invalid derivation) | green — fixtures given glances, a dedicated `no glance` case, an all-three-missing composition |
| `documents`, `markdown-parse/write/announce/fires/retention`, `text-blocks` | all green |
| systemview `Report.test.js` (leaf render) | unaffected — it mocks the hub string and tests the local fallback, neither of which changed |

## Walk it yourself

::branch[lane/reports-flag-missing-glance]

::file[~/Systemly/lanes/autobot/reports-flag-missing-glance/electron/markdown/blocks.cjs]

- [ ] `git show fe4b76d` (autobot) — the one derivation + the test updates.
- [ ] It's **autobot electron**, so it **arms on your shell restart** — no press arms it. After the
      restart, every glance-less report (this session's included) will read `no glance`, and new ones
      are flagged the moment they're filed.
- [ ] One thing to re-check after the restart: the systemview lifecycle proofs run against the live
      registry — if any build a glance-less report fixture and assert it valid, they'll want a glance
      added. Not run here (they need the restarted shell).
