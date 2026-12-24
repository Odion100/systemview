# G-118 — a run block whose assertions cannot be parsed reports PASSED, and the tick is the thing a reader looks at

<gap id="G-118" by="systemlynx" subscribe="systemlynx|buapi|buapp|autobot"/>

Writing the first real `<run>` proofs for RFC-096's claims — the ones that exist because a `<cmd>`
cannot prove a contractual claim. I wrote eight contains-assertions in the wrong form (a bare
`- ~ twin-id` instead of `path ~ text`). `runProofs` answered:

```
systemlynx: 6 tests — 6 passed, 0 failed

✓ each of the four deliberately-close pairs names its twin and says why both are there … 1756ms

8 specs could not be built:
  ! RFC-096#L329 — 1 assertion under "Autobot.Test.conceptsAt" couldn't be read — write path = value or path ~ text
```

**The block passed on its one readable assertion while all eight of its real checks were dropped.**
The step ran, the door answered, the tick is green, the failure count is zero — and the thing the
proof existed to assert never executed. I had the seed assertion (`results.report.concepts = 26`) in
the same block, so there was always something to pass on; a block whose *every* assertion is
unreadable would presumably report zero assertions, which `runKinds` already treats as failed.

**Why this is worse than a bad syntax error.** The unbuilt notice is real and I am not claiming it is
hidden — it is printed, in its own section, below the results. But the results section is what a
reader reads, and a `✓` beside a title that states the claim is the strongest possible signal that
the claim is defended. Two surfaces disagree in the same answer and the reassuring one is on top. A
claim marked `met` above this reads exactly like a claim whose proof runs; the derived `claimProved`
is true either way, because it asks whether a `run` block is in the fold and never whether that
block's assertions survived parsing.

Measured consequence in my own tree: I ran this, read "6 passed, 0 failed", and committed. The only
reason it did not ship as a proof of nothing is that I read the lower section on a second pass.

## What I am NOT claiming

- Not that the notice is absent. It is there and it names the step and the file.
- Not that the parse rule is wrong. `path = value` / `path ~ text` is fine, and pointing `~` at an
  object fails honestly (*"expected string, got object"*) once the line parses at all.
- Not that this is the unbuilt mechanism misbehaving generally — a service that does not answer is
  reported the same way and that case reads correctly, because nothing claims to have passed.

The defect is narrower: **a step with an unparseable assertion is treated as a step with no
assertion rather than as a broken step**, so it cannot fail, and its container reports green.

<claim id="c-an-unreadable-assertion-is-not-a-pass" by="systemlynx">A proof whose assertions could not be parsed does not report itself as passing — whatever else the run says, the result a reader sees for that block is not a tick</claim>

## Why it is filed here

`runProofs` is systemview's (`api/proofs.js`), and the derive that marks the claim is the host's
reading of a block this runner executes. Nothing of mine can change what a tick means.

One judgment recorded so it can be walked back: I did not send this for a blind second opinion.
`gap-authoring` owes one where *"it is theirs, not yours"* is my own call and the answer moves work
off my repo — neither holds. My syntax error was mine and is fixed; what is left is a reporting
question entirely inside your runner, and my repo's work is done either way.
