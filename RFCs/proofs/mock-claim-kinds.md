# MOCK — the three claim kinds, side by side

<report id="MOCK-CLAIM-KINDS" as="spec" retain="permanent" title="MOCK — the three claim kinds, side by side"/>

<glance>
- **agent** — systemview-test
- **run** — the claim-kinds fixture
- **agenda** — one claim of each kind, each holding the proof its kind owes and nothing more
- **new features** — none
- **fixes** — none
- **corrections** — none
- **decisions** — none
- **live** — nothing; it is a fixture
- **checked** — the bar reads it; `markdown-state.js` pins the kinds
</glance>

**This document is the fixture for `kind=`.** It carries one claim of each kind, each holding the
proof its kind owes and nothing more, so the three can be told apart at a swipe and the bar's
per-kind counts can be read off a real page rather than a test fixture. Nothing here decides
anything; the ids say MOCK so nobody has to wonder.

<claims/>

## The three, each carrying exactly what it owes

A **contractual** claim owes a `::test` or `:::run` — the system runs it from inside the document,
so breaking it goes red in front of whoever broke it. Silence reads contractual, which is why the
fourth claim below declares nothing and still wears this obligation.

<claim label="Press a saved test from inside a document → the system runs it and answers, with nobody remembering to" id="c-contractual" kind="contractual" state="met" by="systemview-test" at="1795300000000" note="the fixture's own test chip renders and presses; the kind badge reads contract">
<test>Test.Proofs.claimKind</test>
</claim>

A **behavioural** claim owes a command line or above. Something programmatic answers it, but a
person has to run it, so it is true only while somebody does — and a contractual proof satisfies it
too, because contractual supersedes behavioural.

<claim label="Run the project's own suite for a claim nothing in the document can press → the claim is proved, and it is not counted among what owes a spec" id="c-behavioural" kind="behavioural" state="met" by="systemview-test" at="1795300000000" note="proved by the cmd below; the spec'd denominator excludes it, which is the whole point of the middle tier">
<cmd>
yarn test --watchAll=false --testPathPattern=claims.test
</cmd>
</claim>

An **experiential** claim owes something shown. A human's eye settles it, nothing re-runs it, and a
picture is still evidence.

<claim label="Look at the three kind badges on this page → each wears its own word and its own hue, tellable apart without reading them" id="c-experiential" kind="experiential" state="unmet" by="systemview-test" at="1795300000000" note="unmet until he has looked — the eye is the instrument and nobody else can mark it. Its evidence is the page you are on: the three claims above this one.">
</claim>

## And the one that declares nothing

Silence is the strictest side: this claim never said what it was, so it reads **contractual** and
owes a spec it does not have. It wears `contract?` and `no spec`, which is the state an author
resolves by declaring down — not by quietly getting the weaker bar for free.

<claim label="Mark a claim met with only a command and no declaration → it does not read met, and the document says why" id="c-silent" state="met" by="systemview-test" at="1795300000000" note="deliberately left undeclared and under-proved; this claim is SUPPOSED to read unproved">
<cmd>
echo "a command does not satisfy a contractual claim"
</cmd>
</claim>

## And the one another repo owns

A claim can name an OWNER — the repo that owes the work, writes the proof and makes the mark. The
header says so where the reader lands. Silence means this document's own project, so the four
claims above say nothing and this one does.

<claim id="c-owned" owner="buapi" kind="behavioral">When a user of another repo's surface asks for something this document promised, they get it — and that repo's agent is the one who says so</claim>

## And the one that is owned AND reviewed

The two are different questions: `owner=` is who owes the work, `reviewers=` is who checks the mark
is honest. They sit side by side and neither absorbs the other.

<claim id="c-owned-and-reviewed" owner="buapi" reviewers="bustudio" kind="experiential">When a claim names both, the header says who owns it and the signer row still waits on the reviewer</claim>
