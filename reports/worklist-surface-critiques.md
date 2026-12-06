::report{id="WorklistSurfaceCritiques" as=account retain=30d}

# Worklist-surface critiques — account

Odion gave a worklist-surface critique early in the session (pre-compaction) and caught me having
dropped it. This records where it stands and why it cannot go further without him.

## The critique (my paraphrase — verbatim is unrecoverable)

From the compaction summary, five points on the agent-context-window worklist surface: settings
**per-skill**, render skill **chips as tabs**, fix **manager placement**, **drop a skill-reader
duplicate**, and **improve variation A only**. The verbatim message is gone — this session's
transcript file is polluted with other projects' sessions, so I could not recover his exact words.

## Grounded in the real surface

The surface is `src/organisms/WorklistPanel` (variation A — the page-level panel), `WorklistTab`
(variation B — the agent-column shape), and `WorklistPanel/defSettings`. Both A and B import the
shared `skillDoc` opener but each **hand-rolls its own skill-FETCH** — that is the likely
"skill-reader dup." Panel A already carries a "Per-skill / per-job settings" section.

## Why it stopped — every item waits on his intent

- **chips as tabs** — tabs are single-select, chips multi-select; converting changes the
  interaction, and I'd likely get the intended semantics wrong on a guess.
- **manager placement** — ambiguous which control and where.
- **per-skill settings as the primary shape** — partly exists; the intended shape is his.
- **improve A only / drop B** — his just-shown pattern (Workforce: keep A, delete B/C) suggests
  dropping `WorklistTab`, but he earlier said "bring both in," so deleting a tested component needs
  his confirm.
- **drop skill-reader dup** — the one unambiguous, safe refactor — BUT it GATES on the drop-B
  decision: if B is deleted, the duplication disappears with it and the refactor is moot. So even
  this waits on the A-only call.

Not dropped — blocked. Reopen by writing the list again under `assignment:worklist-surface` once he
states which item he wants and (for the ambiguous ones) what he means.
