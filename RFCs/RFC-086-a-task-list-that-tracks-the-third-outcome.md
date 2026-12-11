# RFC-086 — a task list that tracks the plan-and-execute-directly outcome

::rfc{id=RFC-086}

::claims

**Terms**

- **the third outcome** — planning that ends in direct execution: no arc (objectives track it), no
  RFC (claims track it). Today nothing in the document holds that work.
- **written / reviewed / done** — the three item states; *reviewed* means he read it and it held,
  deliberately not *approved*.
- **two doors** — his press in the window and an agent writing the attribute; both land on the same
  source line.
- **fan-out** — a section-grain review writing `state=reviewed` onto each of its items in one save.

## Objective

- Work planned for direct execution is HELD by its own document: every task visible with its state,
  an abandoned one visible by its age, and the state naming which debt it is.
- A drafted task cannot be executed as a decided one: done is reachable only through his review.
- The document stays the single store: any surface and any agent reads and writes the same lines.

## The problem, as what it costs now

A planning session whose outcome is plan-and-execute-directly leaves its work in bare checkbox
lines. Measured on the manager plan itself (`2026-12-06-the-managers-definition…`): 102 checkbox
lines whose states are invisible to every surface — nothing ages them, nothing distinguishes
"never brought to him" from "agreed and not done", and G-72's 400-line swallow carried those 102
boxes precisely because nothing owned them. An arc tracks through objectives and an RFC through
claims; the third outcome tracks through nothing, so its work is held only by whoever remembers it.
And a checkbox has one state: there is no way to say *he read this and it held* short of prose —
so drafted items get executed as decided ones, the exact failure the review gate exists to stop.

## The design

### The grammar — items are directive lines, the block is their container

```markdown
::::tasks
:::group[The panel]
::task[Wire the collapsed header counts]{id=t-header-counts at=1797000000000}
::task[Age badge names the debt per state]{id=t-age-badge at=1797000000000 state=reviewed by=odion}
:::
::::
```

- `::task[sentence]{id= at=}` — a LEAF directive per item; the checkbox is how the component draws
  it. `id` is a name; `at=` stamps birth and every transition re-stamps it.
- States on one attribute: silence = written · `state=reviewed by= at=` · `state=done by= at=
  became=` — `became=` pointing at what the work turned into (a commit, a decision id). An item may
  carry `from=<decision id>` for the decision it came from; the pointer lives on the item, never
  the group.
- `:::group[Name]` containers inside `::::tasks` are the named subsections. State never lives on a
  group.
- The grammar registers in both lists (`blocks.cjs` TYPES on the host, `registry.js` in the
  window), so parse, fires, and derive see tasks the way they see claims.

### The two doors, and the gate

- **His press**: checkbox left (check off), review control right; a press writes the attributes
  onto the item's line through the one writer (`setDirectiveAttr` / `write.cjs`) — a claim-press
  with different words. The component offers no check-off on an unreviewed item.
- **An agent's write**: the same attributes through the same writer (the mark-style verb). The verb
  REFUSES `state=done` on an item with no standing review, saying so — the gate lives at the
  doors. A raw file edit is not policed; documents stay editable and the derive reads whatever is
  true.
- **Section review**: one press on a group collects its unreviewed items and writes
  `state=reviewed` onto each line in one save — a shorthand for many item reviews; state stays per
  item.

### Aging — the state names the debt

The component badges any item older than the window (default 7 days since its last `at=`) and says
which debt by its state: *written* and old = never brought to him; *reviewed* and old = agreed and
not done. Age is derived from the line, stored nowhere.

### The component — one block, collapsed until needed

One registered block component: collapsed by default, its header carrying the counts
(`3 done · 2 reviewed · 4 written`) so collapsed still informs; expanded, it renders its groups
with done items folded to their group's tail — grouping is the component rendering itself, never a
divider somebody maintains. `deriveState` carries `state.tasks = {done, reviewed, written}` on a
planning report's row, the courtesy the decisions bar already pays.

### What it never does

A decision is a fork that was settled; a task is work that moves. The two sit in one document and
neither derives from the other — no task is created from a decision, no decision is closed by a
task.

## Slices

1. **The grammar + derive** — `::task`/`:::group`/`::::tasks` in both registries, the states,
   `state.tasks` on the row. Lands alone: documents written by hand already parse and count.
2. **The component** — the collapsed/expanded render, grouping, age badges, the press doors with
   the gate. Depends on 1.
3. **The agent verb + fan-out** — the mark-style write with the review-gate refusal, and the
   section-review multi-line save. Depends on 1; the component's section press (slice 2) rides it.

## What this does NOT add

- No writing rules for plans — a document carries a task list only when the plan itself is guiding
  the work (the standard is the manager's; this is the block and the renderer).
- No replacement for decision blocks, no derivation between tasks and decisions.
- No task list in arcs or RFCs — their state is already held (objectives, claims); a second copy
  would drift.
- No chat-side press doors in v1 — the chat draws the block read-only where it meets one.
- No policing of raw file edits.

:::approval{ask="Approve RFC-086 — the task list block that tracks the plan-and-execute-directly outcome?"}
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is the grammar: items as `::task` leaf directives rather than bare
`- [ ]` checkbox lines. If plans should keep writing bare GFM checkboxes and have the block adopt
them, the attribute store moves off the item lines and both doors change shape — and the one-writer
pattern (a press and an agent landing on the same line) is the thing being traded away.
:::

## Claims

:::approval{ask="Is this the complete list of claims for RFC-086?"}
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
:::
