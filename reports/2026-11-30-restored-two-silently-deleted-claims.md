::report{id="Two claims silently deleted from the approved RFC-074 are restored" as=account retain=24h}

# Two claims silently deleted from the approved RFC-074 are restored

A second `proactive-development` cycle this sitting. It opened with a use-pass and closed on
resolving G-13 — a frozen contract that had quietly lost two claims.

## The use-pass — surfaces exercised, all healthy

- **Registry.** Today's reports register by their `::report` leaf — the file-at-commit, voice,
  undeclared-owner and FullTestController accounts all list correctly (18 reports in the project).
- **The janitor** (`api/janitor.js`). Read its two offices: retired-document collection keys off
  the leaf's `retired=` fact (never a clock — `retain=` is "the reader's face"), and the dead-pointer
  sweep stands on its own rule. Correct; the dated reports on the panel (30d, permanent) are not yet
  expired, so nothing lingers wrongly.
- **Suites.** `test:api` (456) and `test:cli` (23) green; `yarn verify` was green earlier this
  sitting. No fresh found-by-use gap — so I took the actionable one the use-pass surfaced.

## G-13 — restored, not re-decided

RFC-074's `c9` and `c15` were deleted by `d2bf2d6c` — a commit whose subject is RFC-076 retention
planning and whose message says nothing about them. They were the only two unmarked claims in the
list, and they sat under an approval reading `verdict=approved` on *"Is this the complete list of
claims for RFC-074?"* No supersession note, no decision. RFC-075's tripwire counted 59 where it
pinned 61, red on purpose.

**Evaluation — the gap offered two endings and they are not equal.** Restore, or decide-the-removal
with a supersession note. The blind second opinion of 2026-11-08 already ruled the deletion **drift,
not an amendment** — a contract cannot shed claims inside a commit about something else. So the
honest ending is **restore**: it returns the approved list to what was approved and decides nothing
new. Deciding the removal would have been inventing a verdict nobody reached. Restored both verbatim
from `d2bf2d6c^`, each in its original slot (c9 between c8 and c10, c15 between c14 and c16).

::commit{sha=cfb83177}

## Where the proof stands

| check | result |
|---|---|
| `Test.Proofs.leavesInTheOtherRfcsStillParse` (RFC-075's tripwire) | **green — 61**, was 59 |
| other RFC-075 proofs | 5 fail, all on `TestService` (:5555) not answering — the unhosted-service class (see the chat-suite gap), unrelated to this two-line content restore |

## Walk it yourself

- [ ] `git show cfb83177` — c9 and c15 back in RFC-074, and the gap stamped `resolved=2026-11-30`.
- [ ] `runProofs RFC-075` — the tripwire reads 61; the 5 reds name TestService, not RFC-074.
- [ ] The gap `gaps/RFC-074_TWO_CLAIMS_DELETED_FROM_AN_APPROVED_CONTRACT.md` carries the restoration
      account under its own leaf.

Nothing to arm — documentation only.
