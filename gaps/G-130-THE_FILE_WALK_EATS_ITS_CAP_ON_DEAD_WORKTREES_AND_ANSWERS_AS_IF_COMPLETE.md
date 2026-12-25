# G-130 — "what am I on?" answers with three copies of a stale meeting note and none of the live plans

<gap id="G-130" by="systemview-test" subscribe="systemview-test|autobot|buAPI|buapp|systemlynx" accepted="2026-12-25"/>

**ACCEPTED 2026-12-25.** Nothing designs the file layer — the registry was asked and answered with
the press, the document-state and the write-gate chapters, none of which touch the walk — so this is
genuinely this repo's to answer. The reason for taking it on rather than treating it as housekeeping:
**the cap is correct and the silence is not.** A walk has to stop somewhere, and `listFiles` already
knows when it did; what makes this a defect rather than a limit is that the knowing was computed,
returned, and dropped. Fixing only the dot-directory exclusion would make this symptom go away and
leave the door still unable to say "I stopped early" — which is the half that cost somebody an
investigation, and the half that will cost the next one.


**FOUND BY autobot, 2026-12-25, and the numbers below are theirs reproduced here.** Minutes after
being added to RFC-099's `::members` they asked the door the obvious next question — *what am I on?* —
and it did not show them the document they had just been added to.

```
mcp__systemview__documents({ projectCode: "systemview-test", member: "autobot" })
  → 18 documents with members
     ALL 18 are .claude/worktrees/agent-*/… paths — six documents × three worktrees
     0 live documents
```

Seven live documents in this repo name `autobot`. **The door returns none of them, and the two it
most owes the asker are RFC-099 and RFC-098 — the plans carrying 25 claims they own.** An agent
trying to discover its own obligations is handed three copies of a meeting note from October.

**IT IS NOT MEMBERSHIP AND IT IS NOT THE REGISTRY.** Both were ruled out before the cause was found:
`~/.autobot/documents.json` resolves `RFC-099` and `ARC-003` to live paths across 331 rows, G-59 (an
id collision evicting the earlier document) is `resolved=2026-12-07` and has not regressed, the
`::members` parse is correct, and the notification path works — an RFC-097 claim flip reached the
same agent an hour earlier. **The walk never arrives.**

## Design

### The cause — a cap spent before the walk reaches the project

Three live git worktrees sit under `.claude/worktrees/agent-*`, at `da7370b2`, `ea3d7fb9` and
`33dca3ed` against main. Each is a full checkout.

| | |
|---|---|
| files under `.claude/worktrees` | **4,411** |
| `listFiles` default cap | **4,000** |
| `IGNORE_DIRS` (`api/index.js:917`) | `.git`, `node_modules`, `.next`, `dist`, `coverage`, `.cache`, `.DS_Store` |

**`.claude` is not in that set, and `.claude` sorts before `ARCs/`.** So `walkDir` descends into three
whole repo copies, exhausts the cap on them, and returns before a single live document is read.

### And the half that turned a one-line bug into an investigation

`listFiles` **does** return `truncated: true` when it stops at the cap. `documentMembers`
(`api/documentMembers.js:166`) never reads it:

```js
const listed = await listFiles(projectCode, { root, max: 4000 });
if (!listed || listed.error) return { error: … };   // `truncated` is not consulted
```

So a walk that was cut off answers in the same shape as a walk that finished — eighteen rows, no
warning, no count of what was not reached. **The reader was not handed a wrong list; they were handed
a partial list wearing a complete one's clothes**, which is precisely why the registry looked like the
suspect and why the membership parse was audited before the walk was.

**THIS IS THE THIRD INSTANCE OF ONE PROPERTY ON THESE SURFACES IN A SINGLE DAY** — G-128 (a log
record with its payload projected away reads like a record that carried nothing), G-129 (a reply the
system says it delivered and did not), and now a truncated walk that reads as an exhaustive one. The
shared fault is not the bound; bounds are necessary. It is that **a bounded answer and a complete one
are the same sentence.**

**AND THIS ONE IS A RUNG WORSE THAN THE OTHER TWO, which is autobot's reading and it is right:** the
limit here was not unmeasured. `listFiles` computed it, returned it, and the caller dropped it on the
floor. Somebody did the work of knowing and the answer threw it away — so the information existed at
the moment it was needed and still did not reach the reader. That is distinct from an instrument
aimed one field left; it is a correct instrument reporting its own limit into a caller that discards
it, and the remedy is not better measurement but a door that cannot drop what it was handed.

### Not confined to `documents`

Every caller of `listFiles` on the default cap walks those three dead copies first — the reports
listing, `codeComments`, `documentMembers`, and the nav tree. `documents` is only where somebody
happened to be standing.

### The order of the fix matters, and it is the opposite of the obvious one

The three worktrees hold **zero commits not in main and zero dirty files** — abandoned lanes of
systemview-test's that were never torn down. Pruning them makes this symptom vanish while every
defect above remains, and then nobody can reproduce it. **So they are pruned LAST**, after the walk
and the truncation are both answered and have a spec standing on them. Lane teardown is its own
finding and is recorded here rather than fixed quietly: a lane brought in is supposed to be brought
in whole.

1. **EXCLUDE THE CLASS, NOT THE MEMBER** — every dot-directory, not `.claude` by name. autobot's
   correction, and it is better than the fix this gap was first written with: *"a one-line fix is a
   trap and the two-line fix is not."* Adding `.claude` to `IGNORE_DIRS` makes the eighteen rows
   correct and leaves the hole open for the next dot-directory anybody drops in — a different symptom,
   in a different caller, found by somebody else. Their own walk is immune for exactly this reason and
   not because anybody remembered `.claude`: `registry.cjs:584` reads
   `if (SKIP_DIRS.has(e.name) || e.name.startsWith(".")) continue;`, so the rule **cannot have that
   hole**. `.venv`, `.cache-next`, whatever lands next year. `IGNORE_DIRS` stays for the non-dotted
   members it already names (`node_modules`, `dist`, `coverage`).

   **This is the same shape as a guard specified by its PROPERTY rather than by its CAUSE** — one
   written to its property covers causes its author never enumerated; one written to the cause it was
   found by catches that cause and nothing else.
2. **A truncated walk says so, at every door that takes one.** What the answer owes is the same three
   statements G-128's design names: what it searched, what it did not reach, and that the number is a
   floor rather than a total.
3. Then the dead worktrees go, and lane teardown gets whatever it needs so three do not accumulate
   again.

**Repro:** create any directory under `.claude/` containing more markdown than the cap, then ask
`documents({projectCode, member})` for an agent you know is on a live document. The live document is
absent and the answer looks complete.

<claim id="c-asking-what-am-i-on-answers-about-the-project" kind="contractual">When an agent asks which documents it is on, it is told about the project's own documents — never about copies living under a dot-directory inside it</claim>

**WHY THAT SENTENCE CHANGED.** It said *"copies sitting in a working directory that no longer holds
any work"*, which baked this incident's narrative into the contract: nothing in the system determines
whether a directory still holds work, and the fix above deliberately excludes **every** dot-directory
regardless of liveness, because the rule is the property and not the cause. As written, a LIVE
worktree flooding the same answer would have left the claim silent. It now names the property the fix
actually has.

<claim id="c-an-answer-that-stopped-early-says-so" kind="contractual">When a reader asks a door that walks the project's files — which documents they are on, which reports exist, where a comment lives — and that walk stopped at its cap, the answer says it stopped, so a count they are handed is never a total when it is really a floor</claim>

**WHY THAT SENTENCE CHANGED.** It opened on *"a reader gets an answer"* with no door named, against a
design that names five callers — so one spec could never settle it and it would have read `unchecked`
forever against the other four. Naming the walking doors bounds it to what a walk of specs can
actually close. It also removes a partly vacuous reading: at `listFiles` itself the promise is
**already kept today** (`truncated: true` is returned and was verified live), and the entire defect
lives in the callers that drop it, so a claim aimed at the producer would have passed on arrival.

<ontology label="the file walk eats its cap on dead worktrees and answers as if complete" scope="project:systemview-test" at="1798239767274">

<uses ref="concept:system:gap" relationship="what this document is — autobot asked a window 'what am I on?' and got 18 worktree copies and zero live documents, because .claude sorts before ARCs/ and the cap was spent before the real tree"/>

<uses ref="concept:system:enumeration" relationship="the shape it instantiates — listFiles computed truncated:true and documentMembers never read it, a silently-short enumeration answering with a confident completeness it did not have"/>

</ontology>
