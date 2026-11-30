::report{id="The chat inline renderer is extracted and testable" as=account retain=7d}

# The chat inline renderer is extracted and testable

On a branch, not in your tree. A core-surface refactor I started myself, so it waits for your pull.

## Why

The chat render path — `renderInline` / `renderChatText` — lived in `AgentChat.js`, which no test
can import: its chain reaches `Markdown.js` → `react-markdown` (ESM, untransformed under jest). So
the entire chat inline renderer, including the emphasis-vs-link nesting G-21 was filed about, shipped
with **zero** test coverage. Delete the fix and nothing goes red. That is the same shape the test
engine and the speaking gate were in — load-bearing logic trapped behind an un-importable module.

## What the branch does

- `chatInline.js` — a factory `createChatInline({ REF_BLOCKS, ColorSwatch })` holding `renderInline`,
  `renderChatText`, `chatColors`. It imports **nothing heavy**: the only two deps that would drag
  react-markdown in — `ColorSwatch` and the chip `REF_BLOCKS` — are injected. A test hands stubs.
- `AgentChat.js` wires the real deps and calls the factory. `renderChatMessage` (the block parser,
  shared with Board and CodePane) is untouched, and **every rendered output is identical** — this is
  a pure move plus injection, no logic changed.
- `chatInline.test.js` — 6 cases, proving G-21 for the first time: a link **and** a reference chip
  inside bold, italic or strike render live; a backticked url stays literal.

::branch[lane/chat-renderer-testable]

::file[~/Systemly/lanes/systemview/chat-renderer-testable/src/organisms/AgentChat/chatInline.js]

## Where the tests stand

| check | result |
|---|---|
| `yarn verify` (window + hub + cli + production build) | **green, exit 0** |
| `chatInline.test.js` | 6 pass — the G-21 render proof |

## Walk it yourself

- [ ] `git diff main..lane/chat-renderer-testable -- src/organisms/AgentChat/AgentChat.js` — the move:
      a cluster removed, replaced by one factory call, dead imports pruned.
- [ ] `chatInline.test.js` — the emphasis-link cases that could not be written before.
- [ ] Pull it (`lanes` bring-in) or discard it — it is not in your tree, and nothing depends on it
      landing.

## Landed — it is in your tree now, not waiting

The framing above ("on a branch… waits for your pull") is superseded: the refactor was brought in
and is live in the tree — `src/organisms/AgentChat/chatInline.js`, `chatInline.test.js` and the
slimmed `AgentChat.js` are all committed to the line. Nothing waits on you; the lane and its branch
are gone. (Recorded here because the account had no `::commit` and still read as waiting — a report
that says "waiting on you" for landed work is a report that lies.)

::commit{sha=13310c42}

::file[~/Systemly/systemview/src/organisms/AgentChat/chatInline.js]
