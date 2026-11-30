::report{id="A proactive run: two dead orphans removed and the FullTestController split diagnosed" as=account retain=24h}

# A proactive run: two dead orphans removed and the FullTestController split diagnosed

A `proactive-development` sitting. The worklist/board/gaps queue was worked in cost order; the
cheap discovered item closed cleanly, the next pick hit an architectural wall and was answered
rather than forced. Two safe commits landed in the tree; nothing was done in a lane.

## 1 · file-at-commit card — closed (the feature had shipped, the orphan hadn't)

Board card `1793531678183` (*a record's file opens at today's version, not the commit's*) was the
file-at-commit feature, which **shipped this session** in main (`a4bcb766` + the fsha regression
fix `6952c8df`): CodePane reads `file.sha`, loads `fileAtCommit` against the parent blob, and feeds
the same `changeMarksOf` gutter (added / changed / deletion-below) with a clickable at-commit exit
chip. Verified in the window; report already filed.

**Evaluation:** the card named `CommitGutter.js` as "sitting unused waiting for it." It was the
abandoned lane's *separate* gutter component — and the feature shipped a different way (CodePane's
native gutter, same pipeline), so CommitGutter's whole design is already live. Ending: **do
something else than the card implied** — not wire the orphan in, but remove it. It was imported by
nothing, in no barrel, with no test; its SCSS block was equally dead. Removed, verify green, card
removed. That removal (commit `45f0e543`) is accounted on the file-at-commit report it served,
not here.

## 2 · FullTestController exists twice — diagnosed + the hub half shrank

Board card `1793400131924` (`partial`, `spec`): `FullTestController` exists in both
`testing-utilities/` (hub) and `src/organisms/TestPanel/components/` (window), "two engines for
one job."

**Evaluation — the investigation's answer is the deliverable:**

- **Why it's duplicated.** The whole test engine — `FullTestController` *and* `Test.class`, which
  differ by ~97 lines — straddles the CRA **src-scope boundary**: `src/` cannot import
  `testing-utilities/` in a webpack build, so the window keeps its own copy. A full file-merge is
  therefore **architectural** (relax ModuleScopePlugin via craco, extract a shared package, or keep
  the copies synced by a parity test) — a design call, not a drive-by, so it stays on the card for
  your lead.
- **What shrank now.** The hub copy's `saveTests`/`validateTest` were built for the OLD
  array-of-sections shape (`Tests[1][0]`) and have **zero callers** — api/cli destructure only
  `runFullTest`, and saving is a window-only action against the current `{sections, order}` shape.
  That dead pair was the hub half of the card's "two result shapes." Removed.
- **The trap I did not step in.** The tempting next move — mirror the hub's crash-safety catch into
  the window's `runFullTest` (which currently lets one resolution-throw abort the rest of the run
  and leaves a step stuck `running: true`) — would **silently turn a resolution-error into a
  reported PASS**: the window's failure-detection reads `getErrors()`, which sees only *evaluation*
  errors, not `response_type="error"`. Converging the two engines safely means teaching `getErrors()`
  to honor `response_type` too, and that touches every test surface. Left as its own careful piece,
  written onto the card.

::commit{sha=ab7e1476}

## Where the tests stand

| suite | ran | result |
|---|---|---|
| `yarn verify` (window + hub + cli + production build) | before the CommitGutter removal landed | green, exit 0 |
| `yarn test:api` | after the FullTestController change | 456 pass, 0 fail |
| `yarn test:cli` | after the FullTestController change | 23 pass, 0 fail |

The window suite is covered by the `yarn verify` run (CommitGutter had no importers or test). The
FullTestController change is hub-only and not in the webpack build, so `test:api`/`test:cli` are its
gate.

## Walk it yourself

- [ ] `git show 45f0e543` — one dead component + its dead SCSS gone; nothing imported either.
- [ ] `git show ab7e1476` — the hub `FullTestController` now holds only `runFullTest`.
- [ ] Board `1793400131924` carries the root-cause diagnosis for whenever the merge is worth doing.

Neither commit needs arming: `testing-utilities/` is node code the hub loads fresh, and the
CommitGutter removal only drops unreferenced source — the window already renders file-at-commit
through CodePane.
