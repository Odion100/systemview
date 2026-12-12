<report id="The chat block parser is out of AgentChat and under test" as="spec" retain="30d"/>

<glance>
- **agent** — systemview-test
- **run** — `job:proactive-development`
- **agenda** — board `1796063060070`: the chat renderer was untestable because it lived in AgentChat.js
- **new features** — none
- **fixes** — none (a pure move; no behaviour change)
- **corrections** — none
- **decisions** — `renderChatMessage` stays a HOISTED export from AgentChat so Board/CodePane are unchanged and the import cycle resolves at call time; `SvChatBlock` + `BLOCKS` are injected, not moved
- **live** — `src/`, the served bundle rebuilt and swapped to `main.76452ab0`; the window self-updates on its next idle swap
- **checked** — `chatMessage` spec 10 · `yarn verify` green incl. production build (eslint `no-undef` clean)
</glance>

## Terms

- **`renderChatMessage`** — the chat's block parser: text → paragraphs, headings, lists, tables, fenced code, quotes, rules, and `::`-directive blocks, keeping the chat's own typography
- **`SvChatBlock`** — the component that renders a `::`-directive through the block registry `BLOCKS`; the heavy dep (it pulls the ESM Markdown chain), so it is injected and stays in AgentChat
- **factory** — `createChatMessageRenderer({ renderInline, chatColors, parseAttrs, BLOCKS, SvChatBlock })`, the chatInline.js pattern

## What landed

The chat block parser — shared by the chat, Board and CodePane — lived inside `AgentChat.js`, which no test can import: its import chain reaches the ESM Markdown renderer that dies under jest. So the entire block parser shipped with **zero** coverage; the G-21-era inline fix was provable only after `chatInline.js`, and the block half stayed dark. This finishes that card.

`renderChatMessage` (plus its list component and table helpers) now lives in `src/organisms/AgentChat/chatMessage.js`, a module that imports nothing heavy. The two deps that would drag the Markdown chain in — the block registry `BLOCKS` and the block component `SvChatBlock` — are **injected**; a test hands stubs. AgentChat wires the real deps and re-exports a hoisted `renderChatMessage`, so **Board and CodePane import it from AgentChat unchanged**, and the Board↔AgentChat import cycle still resolves at call time. It is a pure move: the parser's logic, its `data-md-start/end` stamps, and its output are identical.

## The claim, and the proof you can run

<claim id="c-block-parser-tested">
The chat block parser renders paragraphs, headings (with their level), tight lists, separator-proven tables, fenced code, quotes, rules and `::`-directive blocks; it stamps each block with its 1-based source line (offset by `base`); it recurses a container directive's body; and it does **not** swallow an unknown directive — all provable without AgentChat's un-importable Markdown chain.

<cmd>
cd ~/Systemly/systemview && CI=true yarn test --testPathPattern=AgentChat/chatMessage
</cmd>
</claim>

An in-process RTL suite, not a service spec — the renderer has no service namespace to point a `::test` at, so this is honestly **met** and structurally un-`spec'd`, the same state the engine's own checks carry.

## The commits

<commit sha="c740c381"/>

<commit sha="0e08dd6e"/>

## Walk it yourself

<file>~/Systemly/systemview/src/organisms/AgentChat/chatMessage.js</file>

- [ ] `git show c740c381` — the parser moved out, AgentChat reduced to a wiring + a hoisted wrapper; Board.js and CodePane.js untouched.
- [ ] `chatMessage.test.js` — the ten cases the block parser never had, including the container-recursion and unknown-directive ones.
- [ ] It is `src/`, so it is **live via the rebuilt bundle** (`main.76452ab0`) — no press; the window swaps itself on its next idle moment.

## Where the tests stand

| check | where | result |
|---|---|---|
| `chatMessage.test.js` (new — the block parser) | window jest | 10 green |
| `chatInline.test.js` (the sibling inline renderer) | window jest | unaffected, green in the full run |
| `yarn verify` (all suites + eslint `no-undef` + production build) | all | green — the export stayed intact for Board/CodePane |

## What I could NOT verify

- **AgentChat itself is still un-mountable under jest** — that is the whole reason for the move, and it is unchanged. The proof is the extracted parser (unit-tested) plus `yarn verify` (the build links AgentChat, Board and CodePane, so a broken export or a dangling reference would fail `no-undef`). I did not drive a live chat bubble headlessly.
- **It is a pure move, so there is no behaviour to re-verify** — but equally, no test asserts the *live* AgentChat render is byte-identical to before. The guarantee rests on the move being mechanical: the parser body is the same code, now reached through an injected-dep wrapper.
