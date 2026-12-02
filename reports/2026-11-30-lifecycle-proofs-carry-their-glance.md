::report{id="The lifecycle proofs carry their glance so a restart keeps them valid" as=account retain=24h retired=2026-12-02 retiredAs=expired}

:::glance
- **agent** — systemview-test
- **run** — `job:proactive-development`
- **agenda** — board card `1796068011836` (`report=spec`): glance enforcement may redden the lifecycle proofs that build glance-less report fixtures
- **new features** — none
- **fixes** — five proof fixtures now carry a `:::glance`, so they stay valid when the enforcement arms on the next shell restart
- **corrections** — none
- **decisions** — add the glance to the fixtures (the enforcement is universal across report subtypes — `markdown-state.js`'s own spec fixtures carry one), rather than exempting `as=spec` from the rule
- **live** — `RFCs/proofs/` markdown; it takes effect wherever the registry parses these documents. `8d7719d2`
- **checked** — re-derived each proof's report state against the armed `deriveState`; `invalid="no glance"` cleared on all five
:::

## Terms

- **glance enforcement** — autobot `deriveState` flags any report with no `:::glance` block as `invalid="no glance"` (his 2026-11-11 ask: the same scannable header on every report); it is in the code and arms when the running shell restarts
- **a proof fixture** — a document under `RFCs/proofs/` that registers as a report and is walked or run to exercise the lifecycle

## The answer

The five lifecycle proof documents now carry a `:::glance`, so none of them turns `invalid` the moment the shell restarts and arms the enforcement. I did not take this on faith — I derived each one's report state against the on-disk (armed) `deriveState` before and after, and the `"no glance"` flag is gone on all five.

## The evaluation, and what I did

The card said the enforcement *may* redden glance-less proof fixtures and was *"not run post-arm yet."* I ran it — against the current `deriveState`, which already carries the enforcement — rather than wait for the restart:

| fixture | before | after |
|---|---|---|
| `mock-rfc.md` | `invalid="no glance"` | `undefined` |
| `mock-claim-kinds.md` | `invalid="no glance"` | `undefined` |
| `the-proofs-run.md` | `invalid="no glance"` | `undefined` |
| `the-lifecycle-walk.md` | `invalid="no spec, no glance"` | `invalid="no spec"` (glance cleared) |
| `mock-report.md` (activated) | `invalid="no glance"` | `undefined` |

The ending was **do it as stated**: add a `:::glance` to each. I chose to ADD the glance rather than argue the rule should exempt `as=spec`, because the enforcement is universal by design — `markdown-state.js`'s own spec fixtures carry a glance — so these proofs, the system's own exemplars, should model a correct report.

`the-lifecycle-walk` still reads `invalid="no spec"`: it is `as=spec` but carries only `:::cmd` walks on purpose (its own section explains why; jest suites pin the transitions). That is pre-existing, separate from glance, and now a card of its own (`1796082772604`) — a design question, not a fix I should make unasked.

## The deliverable

::file[~/Systemly/systemview/RFCs/proofs/mock-rfc.md]

::commit{sha=8d7719d2}

## Walk it yourself

- [ ] `git show 8d7719d2` — the five `:::glance` blocks, one per fixture.
- [ ] Re-derive any of them and confirm no `"no glance"`:

:::cmd
cd ~/autobot && node -e 'const fs=require("fs"),{parse}=require("./electron/markdown/parse.cjs"),{deriveState}=require("./electron/markdown/blocks.cjs");(async()=>{const t=fs.readFileSync(process.env.HOME+"/Systemly/systemview/RFCs/proofs/mock-rfc.md","utf8");let b=parse(t);if(b&&b.then)b=await b;console.log("invalid:",deriveState(b,"report",t).invalid)})()'
:::

- [ ] It is `RFCs/proofs/` markdown — no build, no restart. The registry picks up the new glance on its next parse of each document.

## Where the tests stand

| check | where | result |
|---|---|---|
| re-derive each proof's report state under the armed `deriveState` | autobot node, direct | `"no glance"` cleared on all five |
| `smoke:registry` · `smoke:markdown-state` | autobot node | green (the glance behaviour's standing specs — unchanged by this) |

The glance behaviour itself is already defended by `markdown-state.js` (asserts `no glance` for a glance-less report and `undefined` once one is added). This change is data brought into compliance with that rule, not a change to the rule — so no suite needed a new assertion.

## What I could NOT verify

- **I did not run the proofs through the live hub post-arm** — the running shell still has the pre-enforcement `deriveState`, so the proofs read valid there today and would only redden after the restart. I verified against the on-disk (armed) `deriveState` directly, which is the same code the restart will load; the live-hub run proves out on his next restart (the same one the boot-timeline is waiting for).
- **`the-lifecycle-walk`'s `"no spec"` is untouched** — deliberately. It is a real, pre-existing invalid flag on an `as=spec` document that carries only cmd walks, and resolving it is a design decision (exempt cmd-only living specs, add a token run, or relabel), now on the board as `1796082772604`.
