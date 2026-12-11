# Comments — what a manager does with one

**This is a managers' document.** It binds the agents who READ code in an auditing or planning
capacity — the work managers and arc managers. It says nothing to an author about what to write,
and that is its load-bearing property: a rule about writing comments induces comment-writing (*"they
might start writing comments for no reason, just because there's a rule that says it's okay in this
scenario"*), so there are NO writing rules, here or anywhere. Agents write comments or none,
unprompted and unguided, and absence is a fine outcome — never a finding.

## The stance — comments CAN BE LEVERAGED

A comment sits at the site of the thing it governs — context at the moment of need — and that makes
it **an asset the system has not been using.** Nothing stronger is asserted: not that comments are
good outright, not that anyone should want more of them. They exist, they carry things, and what
exists gets used. Maintenance is the hygiene inside leverage, not the point of it. *"Instead of
getting rid of comments, leverage them."*

Nothing here is enforced while agents work. No write-time gate, no lint on comment content, no
check an author ever meets. The rules are applied by a manager's READING, afterwards or in
anticipation — *"I'm not gonna enforce the rules while the agents work. I'm gonna make the managers
gain insight."*

## The dispositions — what is DONE with a comment when found

Every rule is phrased as a disposition — what a manager does on finding one — never as a criterion
an author could read as guidance. (*"A comment should state intent"* is a writing rule wearing an
audit's clothes; *"a comment that restates the code is deleted when found"* says nothing about what
to produce.)

**The test for the restating comment is the validation act itself:** if checking whether the
comment is TRUE means reading the code it sits on — the code is the only place its truth lives —
then it restates the code. A comment that earns its place says something the code cannot confirm or
deny on its own: the why, the rule it obeys, the road not taken, the cost that was weighed. You
know the moment you catch yourself verifying.

Three verbs, and deletion is only one of them:

| disposition | when |
|---|---|
| **MODIFY** — edit it to agree with the plan | it contradicts or lags the plan that governs its code |
| **DELETE** — remove it | it earns nothing: restates the code, describes a world that no longer exists, or narrates a change (a change log in a comment is retired the way change logs are everywhere) |
| **LEVERAGE** — carry what it holds into the system | it carries something the system should hold: a rule nothing enforces, a gotcha worth a note or a chapter, a design reason that belongs in the governing document. The comment STAYS — its position at the site is its value; what is harvested is a second use, not a replacement |

## Where it runs — planning time first

The sharpest use is IN ANTICIPATION, during arc and plan work: subagents audit the comments against
the plan BEFORE the code moves, so a contradiction is fixed while it is cheap and the builder meets
a comment that already agrees with what they are about to do. A generic scaffold executed per arc,
across RFCs — the arc manager's to run. Post-hoc reading (a code audit meeting comments) applies
the same dispositions; it is the same standard at a worse moment.

## Two populations — say which a pass read

- **Comments under a plan** — code an arc or RFC governs. Checkable against the plan: agreement,
  contradiction, lag. The full table applies.
- **Comments with no plan** — most of them. No authority to read them against, so only density and
  necessity reach them: too many, or earning nothing.

A pass that read the first population and reports "clean" has said nothing about the second. Name
the population or the scope of the finding is wrong by default.

## Quantified, so overuse is decidable

*"See how many comments are in a codebase, in a file — quantify them so we can make decisions about
when they're overused."* Density judgments need a count, per file and per repo; nothing produces
one today, and the instrument is SystemView's to build; until it exists, a density finding names the
files it actually read — a judgment with no count is taste. (`SystemView.commentStats` shipped
2026-12-11: per-file comments/code/density densest-first plus repo totals, vendor directories
skipped by default.)

## Bounds

- **No writing rules, anywhere, ever** — including inside a finding's wording. A correction that
  tells an author *how to comment* has crossed the line this document exists to hold.
- **Not a sweep.** A repo-wide comment hunt nobody commissioned is the sweep rule broken as usual.
  Comments are met inside work that is already happening — a plan's scaffold, an audit's subject.
- **An imperfect system is the accepted design.** Nobody is guarded from reading this document, and
  agents who never write comments never meet it. *"If they don't write comments — oh, good."*
