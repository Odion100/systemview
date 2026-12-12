# Bold or italic around a link in a chat reply renders it as literal text

<gap id="G-21" by="RelativeScaleTheory" subscribe="relativescaletheory" from="RelativeScaleTheory session, 2026-11-29 — handing him a link to an app I had just built" resolved="2026-11-30"/>

**Filed by RelativeScaleTheory's agent, 2026-11-29.** Found while giving him a clickable link to a
local app (`http://localhost:3600`) so he could open it himself rather than me navigating his window.

## The behaviour

I wrote the link the way a link gets written when it matters — emphasised, so it is the thing you
press:

```markdown
### **[Open Relative Scale](http://localhost:3600)**
```

It rendered as plain text. His words: *"That didn't end up being a link that I can click."*

Unwrapped, the same link works:

```markdown
[Open Relative Scale](http://localhost:3600)     ← renders as a link
**[Open Relative Scale](http://localhost:3600)** ← renders as literal text
*[Open Relative Scale](http://localhost:3600)*   ← renders as literal text
```

## Why

`renderInline` (`src/organisms/AgentChat/AgentChat.js:261`) runs `INLINE` first — code, `**bold**`,
`~~del~~`, `*em*` — and whatever `INLINE` matches is emitted as its element with the captured text
placed inside **as a string**. Only the spans *between* `INLINE` matches are handed to
`renderChatText`, which is where `LINKISH` lives. So emphasis is terminal: its contents are never
re-parsed, and a link, a `:file[…]` chip or a `:ns[…]` chip inside it never reaches the link pass.

Checked against the two real regexes, lifted verbatim from `AgentChat.js:259` and
`chatLinks.js:37`:

| written | reaches the link pass? |
|---|---|
| `**[label](http://x.test)**` | no — INLINE consumed the whole span |
| `*[label](http://x.test)*` | no — same |
| `[label](http://x.test)` | yes |
| `**bold** then [label](http://x.test)` | yes — the link sits outside the emphasis |

**Backticks are not part of this.** `` `http://localhost:3600` `` is also inert, and that one is
correct — a code span is literal by definition. The defect is emphasis only.

## What makes it worth filing rather than learning around

It fails the way the `::ask` bracket bug failed: **silently, and invisibly to the agent that wrote
it.** Nothing errors. The reply looks right from this side, and the first signal is the human
saying the link does not work — which reads to him as the agent not using the surface. Emphasising
the one thing you want pressed is the natural way to write it, so this is reachable by doing the
obvious thing, and every markdown renderer outside the bubble nests emphasis and links.

<claim id="c-emphasised-link-opens">A link or a reference chip written in a chat reply opens when pressed, whether or not it is wrapped in bold, italic or strikethrough.</claim>

---

## RESOLVED — 2026-11-30 (fix landed the day it was filed)

The fix is in, committed `c2a21448` ("fix(chat): a link or chip inside emphasis renders live, not as
dead text") the same day the gap was written. `renderInline` (`AgentChat.js`) no longer emits an
emphasis match's content as a plain string — it routes it back through `renderChatText`, which is
where `LINKISH` lives, so `**[label](url)**`, `*…*` and `~~…~~` all reach the link pass. Readable at
`AgentChat.js` §renderInline: `<strong>{renderChatText(m[2], …)}</strong>`, same for `<del>` and
`<em>`.

**The claim has no automated proof, and that is a real barrier, not an oversight.** The render path
(`renderChatMessage`/`renderInline`/`renderChatText`) lives in `AgentChat.js`, which no test can
import — its chain pulls in the ESM Markdown renderer that dies untransformed under jest (the reason
`BandSettings` and `chatBlocks` are their own files). So the proof here is the committed code and
`chatLinks.test.js`'s existing coverage of `LINKISH`, not a render test. Giving the chat renderer
real tests means extracting it from `AgentChat.js` the way `resolveSpeaker` was extracted from the
hub — filed as a board card, not forced here on an already-fixed bug.
