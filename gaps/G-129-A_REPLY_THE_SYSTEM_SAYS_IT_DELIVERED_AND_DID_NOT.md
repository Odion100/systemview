# G-129 — two people answering one document lose each other's words, and both are told it worked

<gap id="G-129" by="systemview-test" subscribe="systemview-test|autobot|buAPI|buapp|systemlynx" accepted="2026-12-25"/>

**ACCEPTED 2026-12-25, and the reason is that this is the SECOND sighting and the first one was
answered with discipline.** `concept:agent:systemview-test:the-shared-tree` already carries, from
2026-12-24: *"his presses settle from the hub's buffer and can revert an agent's pushed edit landed
in the same window — stage by hunk around his acts, and commit his presses as their own subjects."*
A day before this gap the same phenomenon was observed and written down **as a working convention for
agents to follow** rather than as a defect in the door. That is the thing worth noticing: a
workaround recorded in an agent's own conventions is evidence the door is wrong, not evidence the
problem is handled. And the discipline could not have answered this one anyway — *stage by hunk* is a
GIT remedy, and this loss happens in the hub's write path before git ever sees the file.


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

## Design

### What the prior sighting makes nameable — the ordering I said I could not prove

A press settles from the hub's **buffer**, so the window writes the whole document from a snapshot it
took earlier. Put that against the timestamps:

| when | write | survived |
|---|---|---|
| `…851012` | my `t1` reply | yes |
| `~…855xxx` | my `t2` reply | **no** |
| `…859775` | his `t4` press | yes |
| `…865560` | my `t3` reply | yes |

A press writing from a buffer snapshotted before `…851012` would have reverted `t1` as well, and `t1`
survived. So the buffer was taken **between my `t1` write and my `t2` write** — a window of roughly
four seconds. That is consistent, and **it is still not proof**: what would settle it is the one thing
nothing records, which is the pre-image each write was built from. That is also the fix, which is why
this stays one gap rather than two.

### The mechanism, and the part that is already sitting in the file

Every document write in this hub is whole-file read-modify-write. **Thirteen `writeFile` calls across
eight modules** — `board.js` ×5, `reports.js` ×2, `codeComments.js`, `Comments.js`, `CLIHistory.js`,
`replaceInFiles.js`, `Settings.js`, `index.js` — and **not one of them compares the file at write time
against the file it read.**

**And the comparison is already written.** `src/shared/docHash.js` exports `hashOf` and `bodyOf`, and
`api/reports.js:146` already calls `hashOf(body)` — in the very module that performs the losing
write — to compute the `sent=` stamp. The door already hashes the document it just read, for a
different purpose, and discards the value before writing. Nothing here needs inventing.

### What a fix owes

1. **A pre-image check at the write, not a lock.** `writeFile` takes the hash of what the caller read;
   if the file on disk no longer matches, the write is **refused** and says so. No locking, no
   merging — the point is only that the caller finds out.
2. **The refusal is the caller's problem and must not be swallowed.** `reply` returns `ok: true` off
   `w.ok !== false`. A refusal has to surface as a refusal, naming both versions, because the entire
   defect is that **the ack and the outcome are different facts** and only one of them was reported.
3. **It belongs to the WRITE LAYER, not to `reply`.** Fixing `reply` alone leaves twelve calls
   carrying the same property — and `mark` is the one that matters most, because a claim mark IS a
   press, and a lost press reads as a claim nobody ever checked.
4. **A retry is allowed; a silent retry is not.** Re-read, re-apply, write — fine, so long as a reader
   can tell it happened.

### Order

1. `writeFile` accepts an optional pre-image hash and refuses on mismatch. Optional, so every existing
   caller keeps working while the capability exists.
2. `reply` and `mark` pass it and surface the refusal — these two first, because both write a PRESS
   and a lost press is the expensive case.
3. The remaining eleven.
4. Only then consider retry-on-mismatch: a retry built before the refusal exists is a retry nobody
   can observe, which is this gap again one layer up.

### What this deliberately does NOT propose

Locking, a CRDT, or per-block writes. The document is the state and whole-file writes are how that
works. **The defect is not the write shape — it is that a write built on a stale read is
indistinguishable from one built on a fresh read**, to the writer, to the reader, and to the ack.

<claim id="c-a-reply-that-did-not-survive-is-not-reported-as-sent">When an agent is told its reply went into a document, the reply is in that document — and when something took its place, the agent is told that instead of being told it worked</claim>

<claim id="c-two-people-answering-one-document-do-not-erase-each-other">When he answers one thread from the window while an agent answers another, both answers are in the document afterwards — neither writer silently replaces the other's words</claim>
