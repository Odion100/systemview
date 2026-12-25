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

### THE GUARD ALREADY EXISTS, IS ALREADY FED, AND IS DROPPED ONE LAYER DOWN

This gap said *"nothing here needs inventing"* about the hash. It is truer than that, and the blind
classification pass is what surfaced it:

| where | what it does |
|---|---|
| `node_modules/systemview-plugin/fileProviders.js:578` | `writeFile({ path, content, base })` — *"`base` = the content this tab LOADED: when the file on disk no longer matches it, someone else saved meanwhile"* → returns **`{ conflict: true, current }`** instead of clobbering |
| `src/organisms/CodePane/CodePane.js:362` | **already passes `base: savedContent`** |
| `src/utils/hostFiles.js:116` | `writeFile: async ({ path, content } = {})` — **destructures two fields and silently discards `base`** |
| `api/index.js:934` — the hub's `SystemView.writeFile` | **has no `base` parameter at all** |

So a pre-image guard was designed, implemented, documented in its own source, and correctly fed by
the editor — **and it has been dead on every write that goes through the hub**, because a JS
destructure drops an argument it does not name and reports nothing. The window's own *"Save held —
this report changed elsewhere"* branch is unreachable on that path. `CodePane.js:1556` calls
`Plugin.writeFile` directly and keeps `base`, which is why the capability was never noticed as
missing: **two write paths from one surface, and only the shorter one still has the guard.**

**That makes this the same animal as the gap itself, one layer out.** Not an absent check — a check
whose answer was thrown away by a caller that could not say it was doing so. Three instances of that
exact shape surfaced today: `truncated: true` computed and dropped (G-130), `base` passed and
dropped (here), and the ack reporting a write rather than an outcome (here). **The remedy is never
better measurement; it is a door that cannot discard what it was handed.**

### What a fix owes

1. **STOP DROPPING THE GUARD THAT EXISTS, before writing a new one.** `src/utils/hostFiles.js:116`
   passes `base` through, and `SystemView.writeFile` in the hub gains the parameter and forwards it to
   the plugin provider that already honours it. This is the smallest change in the list and it
   restores a refusal path the editor has been feeding for however long it has been dead. Only then
   ask whether a hash is wanted where `base` is impractical — a whole-document body is a fine
   pre-image for a document-sized write, and `hashOf` is the optimisation, not the mechanism.
2. **The refusal is the caller's problem and must not be swallowed.** `reply` returns `ok: true` off
   `w.ok !== false`. A refusal has to surface as a refusal, naming both versions, because the entire
   defect is that **the ack and the outcome are different facts** and only one of them was reported.
3. **It belongs to the WRITE LAYER, not to `reply`.** Fixing `reply` alone leaves twelve calls
   carrying the same property — and `mark` is the one that matters most, because a claim mark IS a
   press, and a lost press reads as a claim nobody ever checked.
4. **A retry is allowed; a silent retry is not.** Re-read, re-apply, write — fine, so long as a reader
   can tell it happened.

### Step 1 is BUILT — and the before/after was read off the live door, not asserted

`api/index.js`'s `SystemView.writeFile` takes `base` and refuses on mismatch, returning the
provider's own shape; `src/utils/hostFiles.js` forwards it and RETURNS a conflict rather than
throwing it as a generic error, so `CodePane`'s existing `res.conflict` branch works untouched on
both write paths. **The window needed no change at all**, which is the point of copying the shape that
existed rather than inventing a second refusal story for this door.

**BEFORE, at the live door** — a deliberately wrong `base`, against a file reading `original line`:

```
Hub.SystemView.writeFile("systemview-test", {path, content, base: "a base that does not match…"})
  → { ok: true, path }           and the file read   CLOBBERED by a stale base
```

**AFTER the hub restart, four cases, each read off the door and the disk:**

| case | answer | disk |
|---|---|---|
| stale `base` | `ok:false, conflict:true, current:"original line\n"` | **untouched** |
| matching `base` | `ok:true` | written |
| no-op save (content already equals disk) with a stale `base` | `ok:true` — **not** a false conflict | unchanged |
| no `base` at all | `ok:true` | written — every existing caller unchanged |

`yarn test:api` 658 pass / 0 fail, and the window suites over the write path 69/69 — both exit
statuses read off the command rather than off a pipeline.

**WHAT THIS DOES NOT YET DO, so the claims stay unmarked:** `reply` and `mark` do not pass `base`
yet — that is step 2 — so the defect this gap was FILED from is still live at the `reply` door. The
capability exists; the two doors that lose presses have not been taught to use it.

### Step 2 is BUILT, and proving it INVERTED which claim is reachable

`reply` passes `base: doc.text` and returns a refusal naming what to do, rather than `ok: true`.
**And forcing the scenario taught me something the design had backwards.**

**THE REAL SCENARIO, end to end through the live doors** — his window loads a document, an agent
replies into it, then his press writes the whole document back from the buffer it loaded *before*
that reply. That is what ate `t2`:

| step | result |
|---|---|
| 1 · the window loads the document | 483 bytes |
| 2 · an agent replies into it | `ok: true` |
| 3 · his press saves from the stale buffer | **`ok: false`, `conflict: true`**, with the refusal |
| 4 · the agent's reply still in the document | **true** — and his edit was not applied |

**THE INVERSION.** A tight race was tried first — two concurrent `reply` calls on one document — and
**both succeeded with both replies in the file.** Reading why settled the direction: between
`Reports.read` and `writeFile` in the reply handler **there is no `await`** (`replyInto` and both
stamp passes are synchronous), so no other hub request can interleave there. Node gives this handler
an atomic read-modify-write with respect to every other caller of the hub.

So:

- **`c-two-people-answering-one-document-do-not-erase-each-other` is the DEMONSTRABLE one** and is met
  by the table above. The blind pass flagged this claim as the one whose antecedent might be empty.
  It is the one that reproduces.
- **`c-a-reply-that-did-not-survive-is-not-reported-as-sent` is the one whose antecedent is now hard
  to reach**, and it is the claim this gap was filed on. It can only fire for a writer OUTSIDE this
  process editing the file between those two syscalls — a shell `sed`, a git checkout, an agent's
  Bash — which is real but which I could not force, there being no yield point to aim at. **It stays
  unmarked.** The capability is wired and the argument for it is one line; what is missing is a
  demonstration, and a claim marked on a wiring argument is a claim marked on my own say-so.
- **And the guard that actually saved the reply is the one on `writeFile`, not the argument added
  here** — because the measured loss was never a race inside `reply`. It was a LATER whole-document
  write carrying no pre-image at all.

### Steps 3–6 are BUILT — and step 6's CENSUS falsified the list this gap had been carrying

Step 3 took the hub's own read-modify-write doors (board ×5, `replaceInFiles` with a per-file
conflict, the report index) and surfaced two things rather than leaving them looking handled: the
report BODY write takes no pre-image because that door never reads, and the index write was
discarding its own result in a bare catch. Step 4 found **four** providers where the design said one
— `hostFiles`, `hostBackedPlugin`, the machine door and the CLI's own file layer — the fourth located
by a blind pass inside the source guard's own blind spot, and it refuted a sentence in the step-4
commit itself (`CodePane.js:156` never resolves that provider, so the guard protects no live save
today; it stays for the honest reason instead of the invented one). Step 5 was the board panel, the
one door where a refusal is the WRONG fix.

**Step 6 was supposed to be "the remaining window callers", and the list of seven this document had
been carrying was wrong in both directions.** Read off disk, `src/` holds **ten** write sites:

| site | state found | what it got |
|---|---|---|
| `ReportsTab` report save | **already carried `base`, a conflict branch and a deliberate second-save override** | nothing — it was never pending |
| `ReportsTab.restoreSnap` | no pre-image, no sentence | **exempt, and now says so** |
| `CodePane.restoreSnap` | no pre-image, no sentence | **exempt, and now says so** |
| `ReportsTab.saveIndex` | already re-reads and merges every OTHER namespace | the pre-image it computed the merge from |
| `reportOps.deleteReport` | no pre-image **and** a bare `catch {}` returning nothing | a refusal that stops BOTH halves, and an answer |
| `comments.js` `persist` | whole sidecar from a mount-time buffer | **three-way merge** |
| `codeComments` `save` | identical | **three-way merge** |
| `Objective.detachGap` | no pre-image, **and it writes into another project's repo** | a refusal that does not join `detached` |
| `AgentChat` TV write | `.catch(() => {})` — a refusal would be invisible | a refusal that is SAID |
| `ReportsTab.create` | writes a fresh body over a path that may already hold a report | **nothing — different bug class, noted** |

**THE SPLIT IS 3 REFUSE / 2 MERGE / 2 EXEMPT, AND IT IS DECIDED BY WHETHER A HUMAN IS MID-SENTENCE IN
FRONT OF THE SURFACE** — not by whether the data is an accumulator or a document, which is how the
carried list had been organised. Step 5 had already taught that and the list still had it the other
way round, which is the finding worth more than the ten rows: **a list carried across a compaction is
not a measurement.**

Two judgments inside the merge are worth reading because they differ from the board deliberately.
Arrivals **sort by stamp** in a reply thread and **append** in a code sidecar, where the board
prepends — a conversation is chronological and a code thread is anchored to a line range, so neither
is "order is his". And a **null seen set is a UNION here and an empty carry on the board**: with no
seen set no omission can be read as deliberate, and which way fails safe depends on where the held
state came from. The board only ever saves what a successful read produced; `useComments` sets `{}`
when the read FAILS, so carrying nothing there would write `{}` over a sidecar full of conversation.

**What the window's half deliberately does NOT cover, said plainly:** an `app:` comment key's threads
live in the hub's own `api/Comments.js`, which owns its file — a merge written from the window would
be a second opinion about a document that process does not read. The same guard belongs at that door
and is not claimed here.

### The one thing to carry if the bridge ever DOES gain `base`

Step 4 decided not to file the bridge provider's missing guard, and the reasoning sits in the code
rather than in a decision block. If that is ever revisited, **this is the thing that will bite and is
easy to miss:** the bridge handler ANNOUNCES the document on every write, while the hub path
announces by hand afterwards. So a refused write must **not** announce — otherwise the registry is
told about a parse of a file that was never written, and the document's own row then describes
content that exists nowhere. That is this gap's disease arriving through the index instead of through
the file: a record saying a write happened when it did not.

### Order


1. `writeFile` accepts an optional pre-image hash and refuses on mismatch. Optional, so every existing
   caller keeps working while the capability exists.
2. **`reply` FIRST, and `mark` IS NOT THE URGENT ONE — my own ordering here was wrong, and reading the
   two writers is what corrected it.** This said *mark first, because a claim mark is a press*. That
   ordered by CONSEQUENCE and ignored EXPOSURE, and the two point opposite ways:

   | door | the window between its read and its write |
   |---|---|
   | `reply` (`api/index.js`) | reads via `Reports.read`, then a `replyInto`, two stamp passes and an `await` before writing the WHOLE file — milliseconds of async work, and a press in the window lands inside it |
   | `mark` (autobot `electron/markdown/write.cjs:198`) | `writeAttr` does its OWN `readFileSync` **immediately** before `writeAtomic`, synchronously, and edits ONE LINE of the text it just read |

   So `mark` preserves every concurrent change that landed before its read and is exposed only to a
   race measured in microseconds, while `reply` holds a whole-document snapshot across real async
   work. **`reply` is the door that loses words; `mark` is a narrow race.** `mark` also does not go
   through this hub's `writeFile` at all — it writes through autobot's `docWrite` — so step 1's guard
   never reached it and could not have. What `mark` owes is a note to its owner, not a fix from here.
3. The remaining eleven.
4. Only then consider retry-on-mismatch: a retry built before the refusal exists is a retry nobody
   can observe, which is this gap again one layer up.

### What this deliberately does NOT propose

Locking, a CRDT, or per-block writes. The document is the state and whole-file writes are how that
works. **The defect is not the write shape — it is that a write built on a stale read is
indistinguishable from one built on a fresh read**, to the writer, to the reader, and to the ack.

**ON CHECKING THE FIRST CLAIM:** its antecedent is not observable at today's surface — `reply`
returns `ok: true` off `w.ok !== false` and nothing in the answer could carry a refusal, so the spec
asserts a field that step 1 creates. That is correct for a gap's claim, which states the outcome the
fix owes rather than what is true now, but it means the claim cannot go green by accident.

<claim id="c-a-reply-that-did-not-survive-is-not-reported-as-sent" kind="contractual">When an agent is told its reply went into a document, the reply is in that document — and when something took its place, the agent is told that instead of being told it worked</claim>

<claim label="When he answers one thread from the window while an agent answers another, both writers keep their words — whichever write lost the race is told so and can re-apply it, instead of having it silently replaced" id="c-two-people-answering-one-document-do-not-erase-each-other" kind="contractual" state="met" by="systemview-test" at="1798212718152" note="MET, AND THE PROOF IS NOW EMBEDDED AT `Test.Api.twoWritersKeepTheirWords` — it was not, and the mark did not count. The note below described a real end-to-end measurement and the document carried no way for anybody else to take it, which by the arithmetic (metClaims is isMarkedMet AND claimProved) reads MARKED and never met. THE SAME FAULT WAS REPORTED AGAINST RFC-099's naming claim THE SAME MORNING, and I repeated it here hours later on a gap I marked myself — found only because the classification pass came back contractual on all six claims and I went to check what each fold actually carried. The door drives the two LIVE verbs the collision happened on (`Agent.reply` and `SystemView.writeFile`), asserts eleven named facts, and was verified by FLIPPING one expectation and watching it red rather than by reading the green. Demonstrated end to end through the live doors rather than argued. The window loads the document (483 bytes), an agent replies into it (ok:true), then the press saves the WHOLE document back from the buffer it loaded BEFORE that reply — and the press is REFUSED: ok:false, conflict:true, carrying the current contents and a refusal that says to read it again and send the same words. Step 4 is the one that matters: the agent's reply is still in the file afterwards and the press's edit was not applied, so neither writer's words were silently replaced and the loser is holding its own text with a reason. THE BLIND PASS FLAGGED THIS CLAIM AS THE ONE WHOSE ANTECEDENT MIGHT BE EMPTY, and it is the one that reproduces — the inversion is recorded above the claims. HOW THE SCENARIO WAS FOUND, because the first attempt was wrong and reading is what fixed it: a tight race was tried first, two concurrent reply calls on one document, and BOTH succeeded with both replies in the file. Between Reports.read and writeFile in the reply handler there is NO await — replyInto and both stamp passes are synchronous — so Node gives that handler an atomic read-modify-write against every other hub caller and a tight race cannot exist there. The real collision was never a race: it was a LATER whole-document write carrying no pre-image, which is a stale BUFFER rather than a lost microsecond. WHAT THIS MARK DOES NOT COVER: a writer outside the hub process (a shell sed, a git checkout, an agent's Bash) editing between those two syscalls. That is the other claim's territory and it stays unmarked.">

Press this to watch the whole collision against the running hub: the window loads the document, an
agent answers the thread through `reply`, the window saves the WHOLE document back from the buffer it
loaded before that reply, and the save is refused — then the agent's words are still on disk, the
window's text is not, and the window's edit applies cleanly on a fresh read. **Step 5 is the claim's
own sentence**, which is why a conflict-only check would not do: a refusal alone proves somebody was
stopped, and a guard that refused while losing the reply anyway would pass that check and fail this
one.
<test>Test.Api.twoWritersKeepTheirWords</test>
<file>systemview-test/specs/tests/Api.twoWritersKeepTheirWords.json</file>
</claim>

**WHY THAT SENTENCE CHANGED, since it is the filer's own and the filer is me.** It read *"both
answers are in the document afterwards"*, and the design above delivers a REFUSAL — retry-on-mismatch
is deliberately deferred to step 4. So under steps 1–3 the loser's answer is **not** in the document;
it is refused and reported. The claim promised an outcome its own plan defers, which would have left
it unmarkable through three quarters of the work while the thing it actually protects — nobody's
words being replaced without anybody knowing — was already met at step 2. The clause after the dash
was always the real promise; it is now the whole sentence.

<ontology label="a reply the system says it delivered, and did not" scope="project:systemview-test" at="1798239767274">

<uses ref="concept:system:gap" relationship="what this document is — two writers on one document erased each other's words and both were told it worked, measured on RFC-099's own threads at commit 78c88384 with his press timestamped between my two writes"/>

<uses ref="concept:system:claim" relationship="what the fix was checked against — the write layer now reads base and refuses a stale replay, holding BOTH halves at a conflict, proven across saveIndex, deleteReport and detachGap"/>

</ontology>
