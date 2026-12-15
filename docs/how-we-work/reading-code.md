# Reading code — the disinterested pass

The other two code chapters are for whoever is BUILDING. This one is for whoever comes after to read
what was built and say what it is worth — the code half of a manager's reading, and the only one of
the three that produces findings rather than files.

**It reads against the other two chapters, never against taste.** A finding needs a written rule
behind it, and the rules are theirs: `context("how do we build applications")` for the one rule and
its two coupling defects, `context("what do we use for client server")` for a wire crossed outside
the framework. A sentence this pass cannot trace to one of those is an opinion about somebody's
code, which is exactly what a disinterested reading is not for.

## A comment is a LEAD, never evidence

A comment is unindexed prose with nothing checking it. `context()` cannot see it, no test fails when
it goes false, and it rots against the code beside it while still reading as authoritative — which
makes it structurally the same thing as a claim marked met with no proof under it.

**So nothing is established by a comment.** Anything read in one comes out exactly one of three ways,
and never as *the comment says so*:

- **Verified against the code** — then the code is the citation and the comment was a pointer.
- **Deleted** — it described something no longer true, or something the code says better itself.
- **Graduated** — its content moves somewhere that can be checked, and the comment goes with it.

**A comment that states a RULE is the graduation case, and its destination is a lint rule rather than
a chapter.** A rule the codebase is expected to obey, enforced by nothing, is one `no-restricted-syntax`
entry away from being enforced on every run — with the comment's own sentence as the message. Added at
its current baseline it costs no cleanup, and the baseline can only travel one way.

Then the comment is deleted. A rule enforced by a linter AND restated in prose is two copies of one
rule, and the prose copy is the one that cannot fail.

## The reading — what a code pass does, in order

Everything above is the standard; this is the pass that applies it. The subject is code a plan
governs or code a pass met — never a repo sweep nobody commissioned. The order below is cost
order: the wire first because it is mechanical to check and the most expensive to get wrong,
the arrangement second, the finding last.

### Reading the wire — what crossed, in what shape, and which half of the surface carried it

1. **The wire question first, on both sides.** Anything crossing a wire without the framework — a
   hand-rolled fetch, a rebuilt envelope, an Express route beside a service — is a finding, and so
   is the inverse: a plain in-process function dressed as a service. Check the CALLER side too:
   publishing at a namespace while every caller still hand-rolls HTTP has moved the problem, not
   solved it.
2. **The shape of what crossed.** A service's modules are plain objects, middleware declared per
   method, specs beside the service at the method's namespace. A method without a namespace is a
   claim without an addressable proof — that is what the shape buys, and why it is checked.
3. **Both halves of the surface.** Methods answer; events announce. Look for the announcement that
   was owed and never published — a consumer polling a method on a timer to detect a change, or a
   result that nothing emits — and for the two verbs confused: `emit` where `$emit` was meant
   leaks in-process business to every subscribed client, and `$emit` where `emit` was meant reaches
   nobody and says nothing. Both read as working code.
### Reading the arrangement — depth, comments, and whether it was checked as it landed

4. **Depth and coupling.** A file sits at the narrowest level that works and GRADUATES when a
   second consumer appears; coupling runs up, never sideways. Both defects get looked for: the
   file too high (nothing demanded the generality) and the sibling reach (the one nobody looks
   for). The tree declares what MAY couple — read the requires to see what DOES.
5. **Comments as leads.** A comment met during the reading is a LEAD, never evidence — it comes out
   modified, deleted, or leveraged, per the comments chapter. A comment stating a RULE nominates a
   lint entry, not a paragraph.
6. **Was it verified as it landed?** The tests the slice touched, and the thing itself, run by
   whoever landed it. How the project packages that — one script, several, or none — is not the
   question; whether the change was checked against what it reached is.
### What the pass produces — a finding cites the rule it rests on

7. **Produce findings that cite the rule they rest on** — a finding with no written rule behind it
   is refused by review doctrine, and that refusal is correct. Corrections go to the owner; a rule
   that can be mechanised is nominated as one lint entry at its current baseline, which moves a
   codebase without a thousand corrections.
