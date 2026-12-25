# G-129 — two people answering one document lose each other's words, and both are told it worked

<gap id="G-129" by="systemview-test" subscribe="systemview-test|autobot|buAPI|buapp|systemlynx"/>

**MEASURED 2026-12-25, on RFC-099, while he and I were both answering threads in it.** I sent three
replies in sequence — `t1`, `t2`, `t3` — each returning `replied in tN`. At commit `78c88384`, taken
after all three, `t1` and `t3` carry `sent=` and my reply. **`t2` carries neither.** One of the three
answers the system said it delivered was not in the document, and nothing anywhere said so.

The timestamps place the collision exactly. My `t1` reply is `…851012` and my `t3` reply is
`…865560`; **his own `t4` reply, written from the window, is `…859775` — between them.** His press and
my `t2` write landed in the same window, and one of the two did not survive it.

**THE PATH HAS NO CONFLICT DETECTION** (`api/index.js`, the `reply` handler):

```js
const doc = await Reports.read(projectCode, report);        // READ the whole file
const r = Reports.replyInto(doc.text, threadId, text, author);  // MODIFY in memory
const w = await writeFile(projectCode, { path: doc.path, content });  // WRITE the whole file back
if (!w || w.ok === false) return { ok: false, ... };
return { ok: true, path: doc.path, threadId, signedAs: author };
```

Read, modify in memory, write the whole file. Nothing between the read and the write asks whether
the file still looks the way it did when it was read, so a second writer in that window is
overwritten wholesale — and `writeFile` reports success for a write that genuinely happened, which
is why `ok: true` comes back either way. **The ack is true about the write and says nothing about the
outcome.**

**WHAT I CANNOT PROVE, AND AM NOT CLAIMING:** which of the two directions it was. My write landing and
then being discarded by his, and my write never reaching the file at all, are both consistent with
what I can see. What is established is the code path and the lost reply, not the ordering. Naming the
ordering would be a theory wearing a measurement's clothes.

**WHY THIS IS WORSE THAN AN ORDINARY LOST WRITE.** The reply verb exists because his comments live in
the document and the answer belongs beside them. A reply that silently does not arrive leaves the
thread reading as **unanswered by an agent that was told it answered** — so the agent moves on, and he
is left looking at a question nobody replied to. That is how this surfaced: he had to tell me twice,
and the second time with heat, to answer threads I believed I had answered. `told=` and the update
counts are computed from the file, so they agreed with the file and not with the truth.

**THE SAME SHAPE REACHES FURTHER THAN `reply`.** Every verb on this path is whole-file
read-modify-write — `mark` on a claim, the board's writes, `stampSent`, the code comments. Any two of
them overlapping with a press in the window can lose one side. `reply` is where it was measured,
not where it is confined.

**Repro:** open a document with two threads in the window. Press a reply into one thread and, inside
the same second, call `mcp__systemview__reply` into the other. Both report success; the file keeps one.

<claim id="c-a-reply-that-did-not-survive-is-not-reported-as-sent">When an agent is told its reply went into a document, the reply is in that document — and when something took its place, the agent is told that instead of being told it worked</claim>

<claim id="c-two-people-answering-one-document-do-not-erase-each-other">When he answers one thread from the window while an agent answers another, both answers are in the document afterwards — neither writer silently replaces the other's words</claim>
