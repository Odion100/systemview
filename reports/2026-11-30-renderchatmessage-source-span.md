<report id="renderChatMessage stamps every block's full source span" as="spec" retain="permanent"/>

<glance>
- **agent** — systemview-test
- **run** — `job:proactive-development`
- **agenda** — board card `1792937880071` (`report=spec`): the chat markdown pass had no test; its `data-md-start/end` karaoke stamps were asserted nowhere
- **new features** — none
- **fixes** — the karaoke source-span coverage the card named is now pinned (`data-md-end` + multi-line spans)
- **corrections** — none
- **decisions** — the spec is the jest suite; carried here as a pressable `:::cmd`, because a window jest file is not addressable as a systemview `::test` namespace (the same limit G-46 met)
- **live** — `src/` test only — not in the bundle, so nothing to build or arm. `fc67db28`
- **checked** — `chatMessage.test.js`, 15 green (10 prior + 5 new span assertions)
</glance>

## Terms

- **the karaoke stamp** — `data-md-start`/`data-md-end` on each rendered block, 1-based and base-absolute, so the voice reading a message can light the exact block it is on (RFC-074)
- **the chat block parser** — `renderChatMessage`, the chat's own markdown pass; extracted to `chatMessage.js` this session so it is jest-importable (it was trapped in `AgentChat.js` behind react-markdown)

## The answer

`renderChatMessage` now has a test, and it proves the half that matters for karaoke: every block carries a source span covering its FULL extent, not just where it begins. A paragraph across lines spans first-to-last, a fence spans its opening ``` to its closing one (and an unterminated fence to the last line it reached), a list spans first item to last, and a container's body is stamped at its absolute `bodyBase` — so a nested block lights on the right lines, not from zero.

## The claim, and the spec that defends it

<claim label="Each block a chat message renders carries a source span (data-md-start/end) that covers its full extent, 1-based and absolute, so karaoke lights the whole block on the right lines" id="c-chat-blocks-carry-their-full-span" kind="contractual">
<cmd>
cd ~/Systemly/systemview && CI=true yarn test --testPathPattern="chatMessage.test" --watchAll=false
</cmd>
</claim>

> **Why this reads `unproved` though a test defends it.** The claim is contractual — an automated
> test pins it, and one does (`chatMessage.test.js`, 15 green). But it is a window jest suite, and
> systemview's proof-loop addresses service namespaces, not individual jest files, so the suite
> cannot be embedded here as a `::test`/`:::run` the loop re-runs. The `:::cmd` above is the pressable
> bridge to it. Same honest state as G-46: the defense exists, it is just not loop-addressable from
> the document, so the row reads unproved rather than taking a faked `met`.

<commit sha="fc67db28"/>

## Walk it yourself

<file>~/Systemly/systemview/src/organisms/AgentChat/chatMessage.test.js</file>

- [ ] Run the `:::cmd` above — 15 green, the last five being the span assertions.
- [ ] `git show fc67db28` — the five added cases: multi-line paragraph, fence open→close, unterminated fence, list first→last, container absolute body.

## Where the tests stand

| check | where | result |
|---|---|---|
| `chatMessage.test.js` | window jest (react-scripts) | 15 green |

A test-only change: it adds coverage, changes no runtime code, and is excluded from the production bundle — so there is nothing to build, and nothing arms on a restart.

## What I could NOT verify

- **`data-md-end` is asserted; the live karaoke highlight is not.** The test pins the span VALUES the renderer stamps; whether the voice feature lights exactly those blocks on screen is a separate, experiential thing this suite does not touch.
- **Only `renderChatMessage` (the block parser) is covered here.** The inline renderer has its own suite (`chatInline.test.js`); the two together are the chat markdown pass, but this report is about the block half.
