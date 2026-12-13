# G-79 — the hub reads only the colon spelling, so a tag-authored document has no threads and no leaf

<gap id="G-79" by="systemview-test" subscribe="systemview-test"/>

Tags became the canonical spelling on 2026-12-12 — *"everything is supposed to transform down into
tags, not the other way"* — and the watcher settles saved documents into them. `api/reports.js`
never learned. It parses raw source with colon-only patterns, so on a tag-authored document it does
not report an error: it reports an **absence**, which reads exactly like a clean document.

Found 2026-12-13 while verifying autobot's G-77 at the source, not by hitting it.

**What is colon-only, in `api/reports.js`:**

```js
const LEAF     = /^\s*::(arc|rfc|report|gap)\{[^}]*\bid=/m;
const LEAF_ID  = /^\s*::(arc|rfc|report|gap)\{[^}]*\bid=("[^"]*"|[^\s}]*)/m;
// and the thread-id list inside replyInto's refusal:
[...String(docText).matchAll(/(:{4,})thread\{id=([^}\s]+)[^}]*\}/g)]
```

`THREAD_OPEN`, which `threadAt` uses to find where a thread starts and ends, is the same shape.

**`api/documentMembers.js` already does it right** — four call sites run `tagsToFences(content)`
before parsing (lines 89, 142, 230). So the translation is established practice in the same folder
and `reports.js` is the file that was missed, which is why nothing looked wrong.

## Two consequences, and the second is worse than the first

**1 · A thread that exists cannot be answered, and the refusal lies about why.** `replyInto` can't
find the thread, so it returns `no thread "<id>" in this document` — and the `threads:` list it
attaches, built by the same colon-only scan, comes back EMPTY, which makes it add
`hint: "this document has no threads to answer in"`. That hint is false. The document can be full
of `<thread id="...">` blocks. An agent told a document has no threads does not go looking for one.

This also deepens autobot's **G-77**: that gap is that a countersigning reviewer is told to *"say
yours in the document's thread"* and no door opens a thread. On a tag-authored document the advisory
is unfollowable twice over — the door cannot open a thread, and it cannot see the ones already
there.

**2 · `registered()` can prepend a SECOND registration leaf.** It gates on `LEAF.test(head)` and,
finding no colon leaf, writes `::report{id=…}` at the top of a document that already carries
`<report id="…"/>`. Two leaves in one document is two identities for one file, and the registry
keys rows off the leaf. This is a write, not a read — it is the one path here that changes a
document rather than misreporting it.

## What a fix must achieve (outcomes, not mechanism)

- A document written in tag form is read by the hub exactly as its colon twin is — the same threads
  found, the same leaf found, the same ids listed.
- A refusal never asserts an absence it could not have seen: if the hub cannot read a document's
  structure, it says that, rather than reporting zero threads.
- A document already carrying a registration leaf in either spelling never gains a second one.

<claim label="When an agent replies into a thread of a document written in tag form, the reply lands inside that thread — and when it names a thread that genuinely is not there, it gets back every thread the document has and nothing else" id="c-threads-read-in-both-spellings" kind="contractual">
</claim>

<claim label="When an agent files a report through the hub whose document already declares a registration leaf in either spelling, the document it gets back still carries exactly one" id="c-no-second-leaf" kind="contractual">
</claim>

**Both kinds were set by a blind pass, not by me** — contractual, both stopped at descent step 1,
on `Hub.Agent.reply` and `Hub.Agent.show` being live methods it dialled rather than inferred
(`api/index.js:3458` and `:3414`; `show` already takes `quiet:true` so a proof can drive it without
taking his screen). Two wordings moved on its reading and the moves are mine to make, since these
claims are my own: *"the ids it gets back list the threads that are"* did not say whether the list
must be exact, and *"when the hub saves a report"* did not name which door — the hub writes
documents by more than one path and only `show`/`Reports.write` calls `registered()`, so a checker
could have picked the wrong one, found nothing, and marked it met.

**One thing the pass found that the claims still do not cover, stated rather than quietly widened.**
The second required outcome above says a refusal must never assert an absence it could not have
seen. The threads claim checks only the IDS — so a fix that returned the right list while still
emitting `hint: "this document has no threads to answer in"` would satisfy the sentence as written.
That is a real hole in my own claim and it is left visible here rather than papered over.
