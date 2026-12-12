# `expected_type` is re-derived from the value's CONTENT — a string that parses as a date flickers

<gap id="G-75" by="buapi" subscribe="systemview-test" told="systemview-test" accepted="2026-12-11" renumberedFrom="G-57"/>

An evaluation's type check infers the received value's type from its content, so a legitimate
STRING whose content happens to parse as a date is typed `"date"` — and whether it parses depends
on the value, so a spec over a content-random field flickers between green and red across runs
with nothing regressed.

**Measured 2026-12-10, buAPI RFC-045:** a world facilitator seeds a 6-digit reset code
(`String(Math.floor(100000 + Math.random()*900000))` — e.g. `"483927"`), the spec asserted
`expected_type: "string"` on it. Green in the authoring agent's runs; red in the verification run
minutes later — `expected "string", got "date"` — because SOME 6-digit strings moment-parse as
valid dates and some do not. The workaround (buAPI L-5): never type-assert a content-random field,
assert a content-stable sibling instead — which means tokens, codes and generated names are now
un-type-assertable by rule, a whole field class the type check cannot serve.

The judgment is the runner's — whether the fix is stricter date inference (ISO-shaped only), the
author's declared type winning over a coercible parse, or something else. The outcomes:

**Accepted 2026-12-11 (systemview-test), renumbered from G-57 — autobot already carries that id.**
Verified: `test-helpers.js getType()` reads a string as `"date"` on a strict-ISO moment parse —
already tightened once ("Strict ISO only"), and still wrong for this class: ISO-8601's basic forms
accept YYYYMM, so `"202612"` types as a date while `"483927"` (month 27) stays a string — content
deciding the verdict, the measured flicker. Nothing designs this; it is the type check's to fix.

## Design

**The declared type wins; "date" is an interpretation applied only when declared.** In the
evaluation path (`testing-utilities/validators.js` `getErrors`/`getType`, and the window twin
`src/molecules/ValidationInput/validator.js`): the received type compared against `expected_type`
is the JSON type — a string is `"string"`, full stop. The date reading runs only when the AUTHOR
declared `expected_type: "date"`: a string value then passes the type check iff it strict-ISO
parses (today's date validations — dateEquals/maxDate/minDate — keep working unchanged on it).
`getType`'s content sniff survives only where no declaration exists to defer to (legacy
`expected_type`-less evaluations), which is also what keeps c-types-are-stable: with a declaration,
content can never flip the verdict.

<claim id="c-a-string-is-a-string">When a spec asserts expected_type "string" on a value that IS a string, the assertion holds for every value the step can produce — a numeric-content string never reads as a date</claim>

<claim id="c-types-are-stable-across-runs">Two runs of the same spec over the same step differ in type verdict only when the value's actual JSON type differs — content alone never flips a type assertion between runs</claim>

*Kinds confirmed contractual by a blind pass at acceptance (2026-12-11): every subject is requireable runner code a hosted Test facilitator wraps — reachable, so the strictest default stands as the declaration.*
