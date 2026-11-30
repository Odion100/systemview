::report{id="A file clicked in a commit record opens as it stood at that commit" as=account retain=24h}

# A file clicked in a commit record opens as it stood at that commit

**Found by use.** Clicking a file in a commit RECORD opened today's working copy, not the file as
it stood when that commit landed — so the gutter showed nothing, under a header naming a commit from
weeks ago. The surface was testifying.

## The evaluation (recorded before the work — board 1796038962010)

The `sha` was already plumbed end to end: the record's file row dispatches `sv:openFileInNav` with
`{projectCode, path, sha}`, `SystemView.js` carries it in the `fsha` URL param, and a comment there
even documents the intent — *"the file as it stood when that commit landed, with that commit's
changes down the gutter."* But **CodePane never read `file.sha`** — the plumbing arrived at the pane
and was ignored. Built, not rendered.

His design, settled in the conversation: it is **not a new component and not a diff view**. It is
the same file display, a different version loaded — the plain file at that sha, with the clickable
change-markers in the gutter showing what that commit touched, a header that says it is at that sha,
and the existing diff button still there if he wants side-by-side. The sha chip is the way out:
click it, drop back to the live file.

**Verdict: do it as intended.** The hub's `fileAtCommit` already returned the content and the marks;
it only needed the parent blob so the pane's existing change-mark pipeline (`changeMarksOf(base,
index, content)`) could diff parent→commit with zero new rendering code.

## What landed

- **Hub** (`api/index.js`, `fileAtCommit`): also returns `parent` — the file one commit earlier —
  as the base the gutter diffs against. One extra `git show <parent>:<path>`, reusing the already-
  tested marks.
- **CodePane**: when `file.sha` is present, loads via `fileAtCommit` instead of the working copy —
  content, `parent` as `base`, `index` null. Read-only (the past takes no edits): the editor is
  `readOnly`, hunk-staging is off, the markdown-preview checklist write is disabled, and the
  freshness pulse skips it (a commit is immutable — re-reading would swap today's copy under the
  sha). A header chip reads **at &lt;sha&gt;** and is the exit: clicking it re-opens the file with no
  sha, dropping `fsha` back to live.

## Walk it

- [ ] Open a chat/report with a `::commit{sha=…}` record, open it, click a file in its list
- [ ] The file opens as it stood at that commit, with change-markers down the gutter you can click
- [ ] The header shows `at <sha>`; pressing it returns to the live working copy
- [ ] The diff button still offers side-by-side (parent → that commit)

:::cmd[arms the window — the bundle rebuild]
BUILD_PATH=build.next NODE_OPTIONS=--max-old-space-size=4096 ./node_modules/.bin/react-scripts build && ls build.next/static/js/main.*.js && rm -rf build && mv build.next build
:::

The `api/` half rides a hub restart (done this sitting).

## Where the tests stand

| ran | result |
|---|---|
| `yarn verify` (window + hub + cli suites, eslint/ratchet, production build) | green |
| `api/commitMarks.test.js` (the marks `fileAtCommit` reuses) | green, unchanged |
| `fileAtCommit`'s new `parent` field, in isolation | **not unit-tested** — the function lives inside the hub's launch closure and is not exported; proven end-to-end in the window instead |

Verified in his window by opening a record and clicking a file (shot in the handover).

::commit{sha=a4bcb766}

The abandoned lane's separate `CommitGutter.js` — superseded by CodePane's own gutter — was removed
as a dead orphan.

::commit{sha=45f0e543}
