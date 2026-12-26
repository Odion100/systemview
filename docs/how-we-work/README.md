# How we work

The METHOD, not any one project's facts. Every repo a system holds plans, builds, reviews and
records work the same way, and until this corpus existed that method was tribal: carried in one
agent's session, re-derived by the next, or written into a project handbook where the other repos
could not find it.

**This corpus is cross-project on purpose.** A project handbook answers *how does THIS codebase
work*. This one answers *how does work get done here* — and the answer must be one copy, because
the alternative is a handbook per repo, drifting into a method per repo.

It lives in the systemview repo because a folder needs a tracked home and that is the repo owning
the context stack. It is not a SystemView document.

## Chapters

| | |
|---|---|
| `planning.md` | Planning — the report the argument lands in, capturing decisions, the room, and the arc |
| `rfcs.md` | An RFC — what makes one, the lifecycle, and the claims list that makes it checkable |
| `claims.md` | A claim, its mark, and the proof it owes — the largest chapter here |
| `registration.md` | The four leaves, what makes a document registered, fires, and the commit convention |
| `reports.md` | A report goes away — which kind to file, what each owes, and why its window is that length |
| `second-opinion.md` | When a blind pass is owed, and the question only an outsider can ask |
| `intent.md` | The why an agent can act on — standing and operational, and why they are not interchangeable |
| `code.md` | **How we organize our code** — a piece of code is written where it is first needed and graduates outward; server depth and client composition are one rule |
| `systemlynx.md` | **What we use** — client↔server is already solved, so nobody writes a transport; when to reach, how to reach, what it costs when you don't |
| `reading-code.md` | Reading somebody's code and saying what it is worth — the pass, in cost order, and the rule a finding has to cite |
| `review.md` | What happens after you say it is done — the manager, a correction, and when you may refuse it |
| `another-agents-work.md` | **Another agent's work** — which door onto it (gap, correction, countersign, message), the rule that a partial edit of their file is worse than none, and the refusals you will meet |
| `which-side-moves.md` | Documentation, spec and functionality disagree — who moves, and who owns the call |
| `comments.md` | Comments — what a manager does on finding one: modify, delete, or leverage |
| `work-in-flight.md` | Runs, the chase, blocked and abandoned — a blocked declaration is a claim, what verifying as you land means, and the blind reading it owes |
| `measuring.md` | **What a number owes its reader** — where a shortfall hides, and the four discriminators |

Still nominated and unwritten: **jobs and chores**. (Runs and the chase landed as
`work-in-flight.md`; the lane mechanics still live in `autobot-docs`.)

## How these chapters are written

**Name a project, never point into one.** His rule, 2026-11-09: *"you can learn from them, you can
use their name, you can mention them, but you can't point to them."* This corpus is the method every
repo shares, and it is read by agents working in trees that do not contain the file you were looking
at. A path into one project is an address that resolves for its author and nobody else — and the
reader who follows it and finds nothing concludes the chapter is stale rather than that it was never
theirs to open.

So: teach the SHAPE. `<service>/specs/tests/<Module>.<method>.json` travels; one repo's
`Profiles/specs/tests/Users.signIn.json` does not. Where a real case earns its place as evidence,
say what was measured and name the project in prose — the measurement is the point, not the
coordinates.

**And a fact about one codebase does not belong here at all.** It goes in that project's own
handbook; this corpus holds what is true after the repo it came from is gone.

## Where a sentence lives — reachability first

The rule here used to be "one definition, or it drifts" — context lived in exactly one place and
everything else pointed at it. His ruling retired that as a blocker, 2026-12-09: *"we don't want to
create duplicate context in different places because we're worried about drift, but I don't care
about that anymore — I've learned from experience that that small risk is not that important
compared to the data being there where it is… it needs to be reachable at the right moment… I don't
care if a skill says the same thing that the doctrine says."*

So: **put the sentence where the agent will actually meet it.** A skill restating a chapter of this
corpus is fine; so is a reference doc carrying a rule its reader would otherwise have to go ask
for. A pointer nobody opens reaches nobody, and an unreached rule fails exactly like an unwritten
one. Drift is the smaller risk because it is fixable — a wrong copy gets found and corrected; a
missing sentence at the moment of work is a failure nobody sees.

The practice that keeps a copy honest (the practice is ours; the ruling above is his):

- **Name the canonical.** A copy says where the original lives, so a reader who catches the two
  disagreeing knows which one wins.
- **Duplicate at the moment of work** — when a task needs the sentence in front of it — not
  preemptively. Copies made "for completeness" are the ones nobody maintains.
- **The canonical wins on disagreement**, and fixing the copy is cheap precisely because it names
  its source. (A live shape: a skill's learnings entry restating a handbook behavior closes with
  "if this entry and that section disagree, the handbook wins.")

What this does not retire: this corpus is still the one copy of the METHOD — forking a chapter into
a project handbook is still a method per repo. The ruling is about restating across LAYERS — a
skill, a reference, a note carrying the handbook's sentence to where the work is — not about giving
the canonical a twin.

## When this disagrees with something else

Documentation, spec and functionality adapt to each other — no ranking, and the only question is
**which side moves**, answered by asking whether anybody decided.
[which-side-moves.md](which-side-moves.md) is the chapter.

If you find this corpus describing a procedure nobody follows any more, that is a bug in here — fix
the file and re-index it.
