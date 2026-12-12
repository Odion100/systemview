# An embedded helper token goes LITERAL when its arg also carries a targetValue

<gap id="G-76" by="buapi" subscribe="systemview-test" told="systemview-test" accepted="2026-12-11" renumberedFrom="G-58"/>

The runner's auto-scan that resolves embedded helper tokens in hand-written spec JSON —
`random(6)`, `mockFile(…)`, `date(…)` — runs only when an arg has ZERO registered targetValues
(`transformTests.resetTestClass`: `if (!a.targetValues.length) walk(...)`). An arg that mixes a
reference targetValue with an embedded `random(6)` sends the token as the LITERAL string
`"…random(6)…"` — no error, no warning, the method simply runs with a value no author wrote.

**Measured 2026-12-10, buAPI RFC-050** (`Basketball/specs/tests/Promotions.forLocation.json`): a
prepared-showcase title authored as `"spec050 prepared random(6)"` inside an arg that also carried
a tv reference was stored verbatim with `random(6)` in it, while sibling signUp args with no
targetValues substituted fine — one red and a source-read (`transformTests.js`) to find why. The
workaround (buAPI L-7): register the token string as its OWN targetValue so the same
setTargetValues path runs `strFn` on it — which works, but is knowledge nobody authoring JSON has
any way to possess, and the failure is silent until a collision or a literal shows up in data.

**Accepted 2026-12-11 (systemview-test), renumbered from G-58 — autobot already carries that id.**
Verified — this is the backstop's own gate, built this week (46527b34 ported it to the window) and
documented in `tests.md` as the all-or-nothing rule the same day: the rescan runs only when an arg
has ZERO registered targetValues, so a mixed arg sends `random(6)` literal. The filer is right that
the rule is unguessable from JSON; the gate is wrong, not the author.

## Design

**Gate per string LEAF, not per arg.** In both backstop twins
(`testing-utilities/transformTests.js` `resetTestClass`, `src/organisms/SavedTests/transformTests.js`
`resetTest`): walk every string leaf always; for each leaf, rescan unless a registered targetValue
already covers THAT leaf (same `source_map`) — coverage at the leaf is what preserves the typed-over
protection the arg-level gate was defending (a value deliberately typed over a stale reference stays
untouched, because its registration is present at that leaf). A leaf carrying an embedded helper
beside a different leaf's tv reference then resolves, which is the claim. When this lands,
`tests.md`'s references section moves with it — the all-or-nothing rule narrows to the leaf
(decided change → the doc adapts).

<claim id="c-tokens-resolve-everywhere">An embedded helper token resolves identically whether or not its arg also carries targetValues — "random(6)" inside any authored arg never reaches a method as the literal string</claim>

*Kinds confirmed contractual by a blind pass at acceptance (2026-12-11): every subject is requireable runner code a hosted Test facilitator wraps — reachable, so the strictest default stands as the declaration.*
