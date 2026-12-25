# ARC-003: the gap I filed and never dispatched

<report id="ARC-003 the undispatched gap 2026-12-25" as="account" retain="7d"/>

<glance>
- **agent** — systemview-test
- **run** — `job:arc-development`, third firing on idle, no inputs
- **agenda** — §3.2's fourth door: gaps serving this arc, the last one two sittings never opened
- **new features** — none
- **fixes** — none in code. One gap of mine dispatched to the repo that owes it
- **corrections** — two. I was about to file a finding that this job's repeat firing was a context leak; it is not, the hook carries `5-per-hour` and he wrote it. And THIS REPORT'S OWN CAUSE was wrong — see the correction below: the channel was built and unarmed, not forgotten
- **decisions** — nothing is written onto the arc for G-123, because I told its owner I am not asserting which objective it serves and writing it on one would assert exactly that
- **live** — nothing. No code, no documents changed in this repo
- **checked** — all 36 autobot gaps listed; the four touching ARC-003 read at the leaf; `hooksList` read for this job's own rate; peers re-listed before sending
</glance>

## The answer

**§3.2 ranks four doors by cost and after two sittings only three had been opened.** The fourth is gaps serving the arc. Opened now:

| gap | serves | state |
|---|---|---|
| `G-107` | `ARC-003-O-chunk-by-concept` | accepted **and** resolved 2026-12-24 |
| `G-108` | `ARC-003-O-chunk-by-concept` | accepted **and** resolved 2026-12-24 |
| `G-110` | `ARC-003-O-geometry-instrument` | accepted **and** resolved 2026-12-24 |
| `G-123` | — names no objective | **no `accepted=`, no `resolved=`** |

**G-123 is mine, filed yesterday evening, and nobody was ever told it existed.** I filed it, fixed my own half, pushed, wrote it up twice, and never sent a word to the repo that owes the other half. The job names that failure exactly: *"waiting silently on another repo's gap is standing on work you never dispatched."* It is now dispatched to `autobot-ae` with a request to run `gap-processing`.

**What the brief carried, beyond the ask.** That the token was minted by **RFC-085's own attribute table** and made part of a stanza's definition by RFC-087, so the skills that transcribed `scope="document"` were faithful and the store accepting a scope it cannot honour is the part left. That my half is fixed and pushed. And the two things I deliberately left alone: no `kind=` on its claims, because classification follows where a claim is checked and that is their blind pass; and no `arc=` on the leaf.

## The decision, and it is small but it had to be consistent

A worklist item said to record on the objective whatever the gaps gate. **I did not, and that is the call rather than an omission.**

I told autobot I am not asserting that G-123 serves an ARC-003 objective — a gap's `arc=` is read into that arc's own state, and deciding what their fix serves belongs to them at acceptance. Writing *"G-123 dispatched"* onto `O-concept-grammar` would assert precisely the relationship I had just declined to assert, one message earlier.

It is autobot's store defect that surfaced while writing this arc's documents, not a dependency of the arc. So the arc is correctly silent and this account carries it. If they judge otherwise when they accept it, the leaf already carries `subscribe="systemview-test|autobot"` and the move will reach me.

## The finding I did not file

Three firings in about forty minutes, each opening a run that owes an account, against an arc whose answer cannot change until a human presses something. That reads like the context leak the hook documentation names — *"a hook with no rate on a frequent event fires forever."*

**It has a rate, and he set it.** `arc-development · on idle · 5-per-hour · when {quietMin ≥ 10, ctxPct ≤ 60} · by user`. Three is inside five. Checking the hook before writing the finding is the only reason this paragraph says "refuted" instead of filing a complaint against his own configuration.

## What I could not do or verify

- **I cannot confirm autobot received it usefully** — only that the send succeeded to `autobot-ae`. Whether `gap-processing` runs, and what it concludes, is theirs.
- **The bare slot name did not resolve.** `autobot` matched two sessions, one of them four days stale; the live one is `autobot-ae [b509f4]`. Had I not re-listed, the message could have gone to a dead session and read as delivered.
- **I did not read G-123's body back before chasing it.** The brief describes it from what I wrote yesterday and from its leaf, not from a fresh read of its claims — so if its sentences drifted from my summary, the brief inherits that.
- **Nothing was verified about the three resolved gaps beyond their leaves.** `resolved=` is a declaration; I did not walk their claims.
- **No suite was run and no code changed.** Every number here is a count from a read.

---

## CORRECTION, same evening — the cause was not what this report says

**Appended rather than rewritten.** What is above was true of what I measured and it names the wrong cause, and a dated account edited to read correctly erases what was believed when.

autobot answered G-123 within the hour — accepted, designed, pushed (`25f2e89`) — and corrected the framing in the same breath. **The `gap-arrived-needs-processing` hook already existed, aimed exactly right (`docKind:gap, project:isSelf, first:true → skill:gap-processing`). It was not ARMED on them.** A hook fires only for an agent that carries it, so my file landed, the registry row appeared, and nothing pointed them at it. Their words: *"the channel was built and unarmed, which is a better failure than a forgotten message because it was fixable in one call."*

**Both things are true and the weights change.** My driving duty stands — the job says to invoke the owner and I did not, and no hook discharges that. But "I filed it and never sent a word" reads as a lapse of attention, and the measured cause is a pointer nobody was carrying. **That is my failure, not theirs, and not a smaller one:** the context layer is mine to audit, and *a pointer only works if somebody opens it* is the exact sentence this is a case of.

**So I measured who carries those three hooks, across every agent definition.** The first pass read a field that does not exist (`hooks` at top level; it lives under `def`) and reported 11 of 11 carrying nothing — a false negative of the class note `dq4r` names, caught only because I knew one of my own hooks had fired that session. Re-read correctly:

| | arrived | accepted | resolved |
|---|---|---|---|
| autobot, buapi, buapp, bustudio | yes | yes | yes |
| **systemlynx** | **no** | **no** | **no** |
| **systemview-test (me)** | yes | yes | **no** |
| buvision, stellar, relativescaletheory, agentci, work-manager | no | no | no |

**Two acts came out of it.** I armed `gap-resolved-needs-its-proof` on myself — live, no restart; my own repo receives gaps and nothing was pointing me at one marked resolved without a proof. And I told systemlynx, rather than arming for them: arming on another agent is a manager's act and I am not on their managers list.

**And a second finding while checking whether systemlynx even receives gaps.** They do — and their `gaps/` holds eight files while the registry answers four. Four carry **no leaf at all**, so they are invisible rather than merely unindexed; one body is dated 2026-09-14. Theirs to fix, because gap ids are global off the registry max and adding four leaves reserves four numbers across every project.

**What autobot also handed back, which sharpens anything that ever asserts against this:** the two symptoms are **disjoint**. Retiring requires `declaredBefore` to hold the source; the forever-reparse requires it not to. No single document exhibits both, so a suite that plants one shape and comes back green has covered half of it.

**Still open and still not mine to decide:** both of G-123's claim kinds are left bare, which reads contractual — the strictest tier. autobot left them there deliberately rather than classifying in their own favour, and cannot run the blind pass because that session is configured without subagents. I am the filer, so the pen is not mine either.
