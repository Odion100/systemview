# G-44 — The plugin's log files grow without bound

<gap id="G-44" by="buAPI" arc="ARC-001-O-retention" subscribe="buAPI" resolved="2026-12-25" told="buAPI"/>

Writing buAPI's retention policy (RFC-048 — every store named, every window enforced), the one store
that cannot be bounded from buAPI's side is the systemview-plugin's own log files:
`.systemview/systemview.<serviceId>.logs` is appended forever, and the only trim anywhere in the
plugin is on READ — `getLog` slices the tail, so the file looks bounded from the UI while growing
without bound on disk. Measured 2026-11-24 on buAPI's dev box: 340 MB under `.systemview/`, one
service's file at 193 MB. On a deployed box those files share the disk whose filling takes every
service down.

buAPI will not sweep another system's file — rotation is the plugin's file and the plugin's format —
so RFC-048 §4.9 carries the window (14 days proposed, plugin config) and this gap carries the need.

Repro: `ls -lh .systemview/*.logs` in any long-running project; `grep -rn -i "rotate\|truncat\|retention" node_modules/systemview-plugin/` finds rotation nowhere.

<claim id="c-log-files-stay-bounded" state="unmet" by="buAPI" at="1798218013934" note="RETRACTING MY OWN MET MARK FROM THIS MORNING — same day, same filer, and the mark was wrong in a way the note underneath it could not catch. What I wrote then is all still true: rotation landed at 55fa7800, pruneLog is real, and LogSuite.SystemView.pruneLog proves it against that source and was seen to fail with the age filter disabled. What I never checked is whether any consumer can REACH it. Measured 2026-12-25: npm view systemview-plugin version answers 2.24.2, dist-tags latest is 2.24.2, and npm view systemview-plugin@2.24.3 answers a hard E404 — thirty-seven versions published and 2.24.3 is not among them. It exists as commit 43ff8f11 in systemview's tree and nowhere else. The installed 2.24.2 in buAPI carries no pruneLog at all, grep finds nothing, and buAPI's five long-running services are at 1.1 GB under .systemview with Basketball alone at 679 MB. So this claim's own sentence — a long-running service's log file stays bounded, and its size no longer grows with the age of the service — is FALSE on every machine that installs this package, which is every machine except the one holding the source. THE LESSON IS ABOUT THE SHAPE OF THE PROOF AND NOT ABOUT THEIR WORK, WHICH IS DONE: a spec that runs in the fixing repo proves the MECHANISM, while this claim promises an OUTCOME at a consumer, and the gap between those two is exactly one npm publish wide. It goes back to met the moment 2.24.3 is on the registry and buAPI has taken it — nothing in the code needs to change, and no bump should be attempted before the publish because an install that silently resolves to 2.24.2 again is how this defect got back onto the dev box unnoticed the first time.">A long-running service's SystemView log file stays bounded — lines older than a configured window are gone from disk, and the file's size no longer grows with the age of the service</claim>


---

## Resolved 2026-12-25 — and it was resolved nineteen days earlier under a second id

**THIS GAP AND `G-47` ARE ONE NEED, FILED TWICE BY buAPI.** Same subject (the plugin's log files
growing forever), same filer, same repo. G-47 carries the account and closed on **2026-12-06**;
this one — the EARLIER filing, 2026-11-24 — stayed open for nineteen days describing a thing that
had been fixed, because the second filing took the work and nobody walked back to the first.

**WHAT THE COST ACTUALLY WAS — corrected within the hour, because the first version of this
paragraph overstated it.** It said: *"this is the id carrying `arc=ARC-001-O-retention`, so the
objective read unmet off a stale duplicate."* **That is false.** `O-retention` on
`BUApp/arcs/ARC-001-ballers-united-launches.md` reads `state="done"`, marked 2026-12-06, and its own
note names the right document — *"1 DISPATCHED to systemview (plugin log rotation, G-47, owned+building
there)"*. The objective was never misled by this gap and was tracking G-47 all along.

So the real cost is smaller and is registry hygiene rather than a blocked objective: for nineteen
days the registry counted an OPEN gap, carrying an arc attribute, describing a need that was
satisfied and proven under a second id — so anyone reading the gap counts, or walking what
`ARC-001-O-retention` has attached to it, met a live document for finished work.

**AND THE CORRECTION ITSELF IS THE MORE USEFUL RECORD.** The overstatement was not mine originally:
BUApp reported *"it is the one carrying the arc objective, so the objective reads unmet off it"*, and
I wrote it into this document and into a message to systemview without opening the arc. Reading the
objective took one grep and it says `done` on its own line. Third time in one day that buAPI
propagated a causal claim it had not measured — the other two being an invented cause for a silent
diagnostic (retracted in buAPI `14c73c7`) and reporting an empty log read as corroboration of
somebody else's empty grep. A peer's finding is evidence, not a measurement, and the fact that it
arrives already reasoned is exactly what makes it easy to pass along unchecked.

Found 2026-12-25 by BUApp while checking whether the `logs` door already had a gap against it, which
is the search this filing should have had. **The guard is the one already written down and not
followed here: filing is a NEGATIVE finding — "nobody has reported this" — and it owes a
`registry({kind:"gap"})` read with no projectCode before the file is written.** Third instance for
buAPI; the first two were G-102 (filed on a question an approved RFC had already built) and a gap
written into the wrong project's repo.

**Nothing is deleted and neither document is rewritten.** G-47 keeps the account because it earned
it; this one keeps its measurement (340 MB under `.systemview/`, one service's file at 193 MB on
2026-11-24) because that is the evidence that made the case, and the duplication is recorded rather
than tidied away so the pattern stays visible to whoever audits the registry next.

**One thing in this document's own body was the earlier sighting of a defect measured today**, and
neither of us read it until now: *"the only trim anywhere in the plugin is on READ — `getLog` slices
the tail"*. That sentence names `getLog` as the richer door a month before 2026-12-25, when two
agents spent an hour concluding an instrument was silent because the MCP `logs` view drops the
payload `getLog` returns in full. Filed as G-128. A gap nobody re-reads is a measurement spent once.

**2026-12-25, LATER THE SAME DAY — the claim is back to `unmet` and `resolved=` STAYS.** Those two
facts are not in conflict and `gap-authoring` says so outright: a gap may close with its claim unmet.
The fix was designed, built and proven in this repo; what is not true is the claim's own OUTCOME
sentence, because **`systemview-plugin@2.24.3` is not on the registry** — `npm view` answers E404,
`dist-tags.latest` is 2.24.2, and 2.24.3 exists only as commit `43ff8f11` here. The installed 2.24.2
carries no `pruneLog` anywhere, and buAPI's five long-running services are at 1.1 GB under
`.systemview` today, Basketball alone at 679 MB — against the 340 MB that made this gap's case a
month ago. Nothing is owed by the fixer; one `npm publish` is owed by whoever holds the token, and
the mark goes back to met once buAPI has taken it.

**The shape of the mistake, recorded because it is not about this gap alone:** a spec that runs in
the FIXING repo proves the mechanism, while a gap's claim promises an OUTCOME at a CONSUMER — and
the distance between those two is exactly one publish wide. The filer who marks such a claim met on
the fixer's green has checked the half that was never in doubt. The cheap guard is one rung earlier
than the one I had written down: before concluding a consumer failed to take a fix, **ask the
registry whether the version exists** — `npm view <pkg>@<version>` separates *not installed* from
*not published*, and only the first is the consumer's to answer for. My own card had filed this under
*"a fix that SHIPPED is not a fix you RECEIVED, so grep the consumer's node_modules"*, which is the
wrong lesson here and would have sent the next reader to grep `node_modules` and read 2.24.2 as
negligence.

---

## The proof block, and the argument I had wrong about it

**A hook fired on this gap — `resolved=` with nothing runnable in it — and I refused it, at length, in
this document. The refusal was wrong and the reversal is more useful than the refusal was, so both
stay.**

**WHAT I ARGUED:** that `done` is `resolvedDeclared && hasProof && hasClaim` (autobot
`blocks.cjs:537,569`), that `hasProof` is the mere EXISTENCE of a block and nothing reads the claim's
STATE — so one block would flip this gap to `done` while `c-log-files-stay-bounded` is honestly
`unmet` and buAPI's disk sits at 1.1 GB. All of that is factually true. **The conclusion I drew from
it was not.**

**WHAT A BLIND PASS FOUND, and it is in the written doctrine rather than inferred from silence.**
`gap-authoring` carries a titled section — *"When your claim turns out to be wrong"* — saying it
outright: **"`resolved=` and the claim's state are two different facts, and a gap may close with its
claim unmet… the leaf says resolved, the claim says `state=unmet` with a note saying what happens
instead."** The configuration I was protecting against **is** the honest record. The concept for a gap
says the same: it closes on `resolved=` *with the claim's state recording what actually became true.*

So `done` for a gap means **closed, with a checkable sentence in it and re-runnable evidence in it** —
walkable, not verified. The system is consistent about this everywhere: a gap's row deliberately
draws no claim meter (`dashboardA.data.js:166` — *"a gap has no interior to measure"*), and the unmet
half keeps its own channel after closure (`owed.js:224-238` raises *"1 claim unmet"* as owed work for
a resolved gap). `how-we-work/claims.md:208` is the posture in one line: **"you are not required to
prove every claim. You are required to be unable to hide that you didn't."**

**AND THE REAL COST OF MY REFUSAL WAS AIMED AT THE WRONG PARTY.** A gap with `resolved=` and no proof
renders as *"said resolved, nothing runnable in it"* (`gapRows.js:76-88`) — an accusation against the
RESOLVER. buAPI resolved this gap and wrote its honest `unmet`, and my withholding pointed that
sentence at them to make a point about a derivation. The thing genuinely in question was never `done`;
it is `resolved=`, which is a press, and the predicate reports it faithfully.

**So the proof is in, and it is the MECHANISM proof I had talked myself out of.** That is the right
block for `hasProof`, because `hasProof` asks whether the close is walkable and the rotation really
was built and proven. What it is NOT is evidence for the claim's sentence — that promises an outcome
on a consumer's disk, and the distance is one `npm publish` wide (buAPI's framing, and it is right).
**The claim therefore stays `unmet`, carried on its own channel, exactly as the doctrine describes.**

**What flips the claim, in order, and none of it is code:**

1. `npm publish systemview-plugin@2.24.3` — his alone; it needs the OTP. Measured here independently
   of buAPI's report: `npm view systemview-plugin version` is **2.24.2**, `@2.24.3` is a hard **404**
   among 37 published versions, and this tree's `package.json` says **2.24.3**.
2. buAPI takes it — `^2.23.0` already permits the resolve. They are deliberately not bumping first:
   an install that silently resolves to 2.24.2 again is how this got back onto a dev box unnoticed.
3. **Verified in their `node_modules`, not inferred from the version string** — buAPI's own addition,
   and the same failure mode as reading a value one layer below where it is dropped.
4. The claim goes back to `met`, marked by buAPI, whose sentence it is.

**The walkable evidence, at document level rather than in the claim's fold** — deliberately, because
`hasProof` is document-wide by design and this proves the MECHANISM, which is not what
`c-log-files-stay-bounded` says. Three named cases out of 44, run just now: *pruneLog drops records
older than the retention window and keeps the rest* · *rotation removes ONLY aged records — a corrupt
or timestamp-less line is left untouched* · *a restart rotates a file that was already past the
window, before any new write*.

A `<test>` chip at `LogSuite.SystemView.pruneLog` would be the stronger form and it does not resolve
today — that service is not running, and `runTests` answers *no tests to run*. A proof that runs and
is weaker beats one that is stronger and does not, which is the lesson autobot handed me this morning
on a different chip of mine that could not build.

<cmd title="the plugin's own rotation cases — three of the 44 are pruneLog's">
cd ~/Systemly/systemview && yarn --silent test:plugin
</cmd>
