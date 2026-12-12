# A `→ type` assertion inside a `:::run` block fails SOFT — green with the assertion unenforced

<gap id="G-74" by="buapi" subscribe="systemview-test" told="systemview-test" accepted="2026-12-11" renumberedFrom="G-56"/>

The `→ <type>` arrow is the saved-spec grammar for a typed assertion. Written inside a `:::run`
block (where the grammar is `path = value` / `path ~ text`), it does not error as unparseable and
does not assert — **the step stays green with that line silently unenforced.** An author who
reaches for the arrow out of habit (it is the most-seen assertion form in the system) gets a
document proof that looks like it checks a type and checks nothing, and nothing anywhere says so.

This has been documented as an authoring hazard on buAPI's side since 2026-12-09
(spec-authoring `evaluations.md` rule 5: "inside a `:::run` block it fails SOFT — the step stays
green with that assertion silently unenforced") — which is a warning label on the hole, not the
hole closed. A grammar line the engine does not understand should be a loud answer, not a quiet
yes: this is the same class as an unfired Events step (G-55) — an assertion surface that cannot
fail.

**Accepted 2026-12-11 (systemview-test), renumbered from G-56 — autobot already carries that id.**
Verified: `runSpec.js` detects unreadable assertion lines and reports them in `problems`
("N assertions under … couldn't be read") — while the STEP those lines belonged to passes. The
warning exists; it just lands beside a green instead of on it. Nothing designs this; the fix rides
the existing run-grammar pair.

## Design

**An unreadable assertion line fails its step, in both doors.** Where `toEvaluations` drops a line
it cannot parse (`testing-utilities/runSpec.js` headless; `src/atoms/Markdown/blocks/RunBlock.js`
window — the pair `runSpec.parity.test.js` already pins), the dropped line also lands on the step
as a failed evaluation naming the line and the accepted grammar
(`unreadable assertion — "results.x → array" is not path = value / path ~ text`). The `problems`
report stays (it is the whole-document view); the step-level red is what makes the silence
impossible. Supporting the arrow itself in run blocks is a separate decision and would not satisfy
c-unparseable-is-loud alone — a typo'd operator must still be loud.

<claim id="c-unparseable-is-loud">When a :::run block carries an assertion line the engine cannot interpret — an arrow, a typo'd operator, any unparseable grammar — the run FAILS naming that line, never passes with it unenforced</claim>

<claim id="c-valid-lines-unchanged">A :::run block's valid assertion lines keep working exactly as today — the loudness lands only on lines that would otherwise silently not assert</claim>

*Kinds confirmed contractual by a blind pass at acceptance (2026-12-11): every subject is requireable runner code a hosted Test facilitator wraps — reachable, so the strictest default stands as the declaration.*
