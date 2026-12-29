# Registration — a document says what it is, and the system hears it

A document is an RFC, an arc, a report or a gap because it **says so at the top** — never because
of the folder it sits in. The saying is one leaf, the system's parse hears it, and from that moment
the document has an identity anything can point at and a state anything can read. (RFC-073 is the
design; this chapter is the part every agent needs.)

## The four leaves

One line at the top of the document, after the title and lead, beside `<members/>`:

```markdown
<rfc id="RFC-073" arc="ARC-004"/>
<arc id="ARC-004" owner="systemview-test" title="Arcs become trackable"/>
<report id="subscribe-and-registration"/>
<gap id="G-12"/>
```

- **`id` is the identity.** The number travels; the kebab title after it is cosmetic. A moved or
  renamed file updates the registry row — it is never a second document.
- **`arc=` on an RFC** is the one relationship the registry holds: *"what is being built for this
  arc"* becomes a read, not a grep.
- **A file in `RFCs/` with no leaf is a file**, not an RFC. A design in `docs/designs/` carrying
  `<rfc/>` is an RFC wherever it lives.
- In the window: right-click → **Register this document** picks the leaf and fills the id from the
  filename. No typing a block by hand.

### Write blocks as TAGS — and what the colon form you will meet in old documents is

**Every block in this system answers to a TAG, and a tag is what you write.** An opener with quoted
attributes, a named closer on its own line for anything with a body, self-closing for anything
without one. That is the authoring form everywhere in this handbook, and it is the form to write
today.

**The colon/directive form — `::rfc{id=RFC-073}`, `:::approval{…}` — still parses, and it is what
documents written before the flip carry.** One grammar, two spellings: tags are translated to
directives before any parse, so both read identically and neither is a second parser. You will open
plenty of documents in the older spelling and nothing is wrong with them — **read it, do not write
it.** What the tag form buys is that a closer NAMES what it closes, so the nesting depth is computed
for you instead of being counted by hand, and a tag you get wrong stays visible on the page as
literal text rather than silently swallowing everything after it.

## How a document registers

Write the leaf and save — that is all: a registration leaf upserts `{ id, kind, path, project }`
into `~/.autobot/documents.json` on the next parse. **But a parse has to be CAUSED, and the two
causes do not reach the same places.** `Edit` and `Write` NAME the path they touch, so they reach
any repo on the machine. A `Bash` write — a heredoc, a `sed`, a python script, a `git checkout` —
names nothing, so it rests entirely on an `fs.watch` over a LIVE session's own worktree, and his
save in the window arrives through `files:write`. The uncovered case is narrow and real: **a shell
write into ANOTHER repo with no session live in it registers nowhere**, and reads afterwards as a
document nobody filed. Measured 2026-12-28 — a python rewrite of an autobot RFC, issued from a
systemview session, re-parsed within seconds because an autobot session was live to see it; with
that session closed nothing would have, and neither half would have said so.

**Two checks, and they cost one call each.** BEFORE filing into another repo: does it have a live
session? `roster` says — and a repo with no agent is exactly where a document most needs to
survive until somebody opens one, so that is the case for `Write`. AFTER any write: the row's
`state.parsed` in `~/.autobot/documents.json` against the file's mtime, both in ms — `parsed >
mtime` means the registry has seen your edit. That check outlives any claim about which writes
count, including this paragraph.

A report is a plain file carrying its own `<report/>` leaf. The `show()` verb that used to write
that leaf for you is **retired** — there is no function left in the tree — so a report whose leaf
you forgot is a file written to nobody.

The registry is a **lookup, never an authority**: delete the file and it rebuilds from the
documents. Beside identity each row carries a derived `state` (done-ness, verdict, objective
counts, approvals waiting, `parsed`) — what the last parse saw, at that time, never read as truth.

## What done means, per kind

Declared in one place — the harness's own block parser — and read off the document:

| kind | done when | stays listed after done |
|---|---|---|
| `rfc` | `verdict=` lands on its approval (built at its `## STATUS`) | ~30 days |
| `arc` | every `<objective>` is `state=done` | ~30 days |
| `gap` | its leaf carries `resolved=` | ~14 days |
| `report` | never — a view only gets old | ~7 days |

After the window a sweep writes `retired` on the leaf and the document leaves the lists; the file
goes later (a report is deleted; an RFC or arc is his to delete).

## A gap is written into the OTHER project's repo

A bug, or a missing feature, found in another project while doing work that needed it: write a
document INTO THAT PROJECT'S repo carrying `<gap id="…" by="<your projectCode>"/>` — the id is the
address and `by=` is the sender's name on the message, rendered prominently where the receiver
reads it. It is a message from outside, filed where
the fix lives, for that project's owner to pick up. A gap is **not** a board card — the board is the
owner's own notes.

**It is short, but not bare: it carries one `<claim>`** — the statement its fix is checked against,
written as the OUTCOME you needed rather than the change you think they should make. A filer owns
neither the code nor a suite, so a sentence naming a mechanism is an outsider designing somebody
else's fix: it reads met while the real fix goes further.

**Write it when you file.** A sentence written before the fix cannot be fitted to what shipped,
which is the whole value of it being yours. A gap that arrives without one still closes — whoever
resolves it writes the claim then. What the system asks for is that a claim exists.

**And the receiving side answers it — a gap is a collaborated document.** The filer owns the
problem and the claim; the repo that ACCEPTS it owes the design — the mechanism, written into the
gap under its own heading, or one pointer line when the design already lives in a pressed RFC.
Rejection is an answer too, and it carries its reason where the filer will read it — including
"solved by RFC-NN", which is what a gap deserves when a plan has since designed the thing it asked
for. None of this is enforced by any press: the presses stay free, and the obligations ride the
procedure (`gap-processing`), which enters at whatever state the document is in and stops at
ANSWERED — building what an accepted gap describes is the work that comes later, not the
processing.

**And `resolved=` alone does not close it.** The leaf's declaration plus something RUNNABLE in the
document is what derives `done` — a declaration with nothing behind it made the hardest state in the
system the easiest to claim. The row says which half is missing rather than refusing the write.

## Before designing an accepted gap, ask whether a slice already BUILT it — the history, not the registry

`gap-processing` asks whether an RFC **designs** the problem. It does not ask whether one already
**built** it. A slice lands, the symptom goes away, nobody walks back to the gap it closed, and the
document sits open with a premise that is no longer true — indistinguishable, to the next reader,
from a live defect. **What that gap owes is then a MARK, not a design:** a verdict on its claim with
the evidence in the fold, which is the one case where the receiving walk's answer is neither
accept-with-a-design nor reject.

Measured 2026-12-29 in buAPI, twice in one sweep. G-64 ("production disables all outbound TLS
verification") was answered by `0b8f69a` on 2026-12-06, whose own message says it stripped the flag
out of the `prod` script, out of `dev`, and out of all four pm2 apps. It sat open and unmarked for 23
days, and G-65's sibling claim was fixed by the same commit. Of three gaps the check was applied to,
two needed a verdict and only one needed a design.

**A registry search cannot find this**, because the RFC that fixed it argued a different subject —
RFC-044 was "closing the front door", not "G-64". And a grep of the tree coming back empty proves only
that the symptom is gone from the tree: never when, never by whom, never whether the running system
has it. So the instrument is the history, in two calls:

- `git log --oneline -S'<the symptom's literal>' --all` — names the commit that removed the string,
  and its message usually names the gap or RFC it was serving.
- `git merge-base --is-ancestor <the fix> <what the box serves>` — the DEPLOYED half. A box 59 commits
  behind can still carry a fix that landed 53 commits ago, so "the droplet is stale" never licenses
  assuming a particular fix is missing from it. Read the deployed sha off the box's own status door,
  never off a note.

### BUILT is only one of the two ways a premise expires — the other is that the mechanism INVERTED

The second is that the mechanism the gap ARGUES FROM changed under it — then the defect is neither
fixed nor live, it has INVERTED, and the title no longer names it. **The tell is that the document
quotes code**, so re-read any line a gap quotes before designing against it. Measured on buAPI's
G-89: it quotes the storage adapter choosing `local` unless a variable names otherwise, and argues
the whole gap from that fallback; the line was inverted twelve days later so the default became
`r2`, and what is live now is one service alone
TYPING `local` while three default away from it — the mirror image. This one owes neither a mark
nor a design but an UPDATE section carrying today's measurements, which makes three outcomes the
receiving walk can reach rather than two.

## What a document's BODY owes — the philosophy, never the sequence of how you got there

The leaves above decide what a document IS. This is what its prose owes, and it applies to all four
kinds.

**A document carries the philosophy and the roads not taken. It never carries the sequence of how its
author arrived.** A reader wants the shape of the thing and the case against each alternative. They do
not want *"I had this wrong"*, *"this reverses what I said earlier"*, *"what I got wrong twice"*, or a
ledger of corrections — and a section whose subject is the author's own earlier position is the
clearest form of the mistake. **No change logs.** `planning.md`'s rule against process labels inside a
`<decision>` body is the same instinct scoped to one block; this is the general case.

The road NOT taken is the exception that proves the rule, and it is not a change log: *what else was
considered and why it lost* is the thing a reader cannot get from git, and it belongs in the document
whole. The difference is subject — a rejected alternative is about the THING, a correction is about
the author.

**It is checkable, which is why it is a rule rather than a style note.** The tells are greppable:
first-person correction phrases, *reverses*, *previously*, *now changed to*, and a heading naming the
author's own earlier position.

### The closing sweep — four things, before a document is offered

Run these as the author's last pass, not the reader's problem:

1. **The leaf** — `<arc/>`, `<rfc/>`, `<gap/>`, `<report/>`. Without it the document is invisible, not
   merely unlisted.
2. **The glance** — `<glance>` with its `- **label** — value` rows. An empty field is written
   (`none`), never omitted.
3. **The counter** — `<decisions/>` where the document holds any, written self-closing. Derived on every
   render; never type a number beside it.
4. **Terms** — the definitions sweep: jargon and shorthand a reader would stumble on, defined in a
   **Terms** block at the top, one term per line, each set bold inline-code followed by an em-dash.

All four are greppable, which is the point: a document missing one looks finished.

## Fires — who hears a decision, and the receipt

A registered document's blocks announce themselves: a block with an **answer** (`verdict=` on an
approval, `answer=` on a question, `state=done` on an objective, a claim's mark, a gap's
`resolved=`), an **audience**, and no **`told=`** covering that audience has fired. The harness
delivers one `document.updated` per fire — carrying the project, path, kind, id, the block's line
and its one-line summary — and stamps `told=` on the block's own line for exactly who was reached.

The audience ladder: the block's own `subscribe=` (may name a non-member) → the enclosing thread's
`subscribe=` (a reply ALWAYS takes the thread's; legacy `members=` on a thread still answers) → the
document's `<members who="…"/>`. No audience anywhere → no fire, no error.

`told=` is the only baseline: covered means silence forever; hand-edit it off and the block
delivers again; a fire nobody was running for is delivered by the next session's start sweep.

Result blocks (`<commit/>`, `<cmd>`, `<run>`, `<test>`, `<branch>`) write nothing into the
document — `subscribe=` on them routes the completion event the chat already shows.

## A commit says what it served, and the document says it back

Agents commit their own work. The thing that makes that safe to allow is not review and not a
branch somebody can inspect — it is that **every commit is traceable to the decision it came
from, by a machine, without asking the agent that wrote it.**

So a commit carries a git trailer naming what it served, on its own line at the end of the
message:

```
Serves: ARC-004-O2
```

The value is a **registration id** — the id off the document's own leaf. An objective
(`ARC-004-O2`), a plan (`RFC-073`), a gap (`G-12`), a report (its title). Never a path: a
registration id is globally unique and survives the rename that breaks every path to a document.

**One id per line, and repeat the trailer** for work that served several. The value is the whole
line because a report's id is its TITLE, so it carries spaces and commas — a parser splitting on
either would shred exactly the ids this reaches for.

**Only the final trailer block counts**, which is git's own rule and worth following exactly. A
parser scanning the whole message would read `Serves:` out of a commit *quoting* the convention
and attribute work to a document nobody touched.

**IT NAMES WHAT THE WORK SERVES, NOT THE RUN YOU ARE INSIDE.** This is the one that is easy to get
wrong and invisible when you do, because the two are the same thing often enough to stop feeling
like a choice. Measured on the convention's first real evening: eight commits doing board work
carried `Serves:` naming the open assignment's report instead, because that was the document in
hand when each was written. Every trailer was present, every one parsed, and both ends disagreed —
which the checker found and no reader would have.

Ask what the work was FOR, not what you were doing when you did it. An assignment, a lane, a chore
round are all containers; the thing served is the objective, the plan, the gap, or the report the
work actually answers.

**The document says it back** with a `<commit sha="…"/>` block. That is the other direction, and
both are needed: the trailer answers *what did this commit serve*, the block answers *what built
this*. Either alone is a claim nobody can check.

**A commit in ANOTHER REPO needs `project=` on the block** — `<commit sha="506c727" project="autobot"/>`,
the project CODE as `projects.json` keeps it. A record with no project resolves against the chat's or
document's own repo, finds nothing, and renders *no such commit* — which reads as a lie about work
that really happened rather than as a missing attribute. Work here is routinely two repos, so this is
the common case and not the exotic one.

**`commitLinks({projectCode})` checks the two against each other** and reports only disagreement,
in four kinds because each needs a different fix:

| | |
|---|---|
| `oneWay` | the commit names the document, the document does not carry the sha — add the `<commit/>` block |
| `dangling` | it serves an id nothing registered — a typo, or a document that never registered |
| `unclaimed` | the document names a sha whose commit points elsewhere — the wrong sha was pasted |
| `unlinked` | the commit served nothing. Honest for a typo fix; a hole for a slice |

Only the first three break agreement. **Run it on your own work before reporting it done** — a
run that says it finished and leaves the record one-way has handed over something nobody else can
verify.

A commit older than the window being read is never a finding: absence of evidence is not a broken
link, and reporting it as one would make every audit noisier the further back a document reaches.
