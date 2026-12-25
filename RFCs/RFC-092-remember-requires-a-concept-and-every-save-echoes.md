# RFC-092 — remember() requires a concept, and every save echoes where it landed

<rfc id="RFC-092" arc="ARC-003-O-write-gate" settled="2026-12-24"/>

<claims/>

**Terms**

- **`the gate`** — the required concept step inside `remember()`: an exact existence check before the write
- **`the echo`** — the verb's return value carrying the nearest concepts to what was just saved
- **`observation`** — a note filed under a concept, rather than beside it in a flat scope
- **`coining`** — creating a concept that did not exist, as an act distinct from naming one that does
- **`behavioural concept`** — a concept about how to work, whose material is reviewed by its own standards
- **`ECHO_FLOOR`** — the declared score below which the echo stays silent
- **`layer`** — which shelf answered a question: the concept set, the chunk index, or neither

## The objective

From `ARC-003-O-write-gate`:

- Filing something has one cheap, certain first step, so the store converges instead of growing.
- A writer sees what their save landed next to, at the moment it lands, while they can still act on it.
- Naming a concept that exists and coining one that does not are distinguishable acts.
- A question is answered from what the system knows a thing IS before it is answered from prose
  about it, and the answer says which of those happened.
- An answer that comes back empty says which kind of empty it is.
- Correcting a near-duplicate stays the writer's decision.

## The problem, as what it costs now

**The store grows and does not converge.** `remember()` does run a near-duplicate check — one
`vectors.search(p.collection, …, { k: 1, min: NEAR_DUP })` at `context.cjs:749` — and the door does
relay it (`context.cjs:1019`, `var r` deliberately outliving its branch, so the advisory survives the
destructure). The mechanism works. What bounds it is reach: `NEAR_DUP` is `0.8`, `k` is `1`, and the
search runs against **one collection — the scope being written to** (`place()`, `context.cjs:60`). A
note restating a system convention inside `agent:<slot>` is compared against that slot's notes and
nothing else, so it collides with nothing and lands clean.

Measured: `owb8` and `3lal` carried one rule in two wordings for forty days, converging only when a
maintenance pass merged them by hand. Three consecutive maintenance passes over this store found not
one status note to prune — the store is not full of rot, it is full of near-neighbours nobody was
shown.

**And nothing makes a concept's existence visible at the moment it matters.** `owb8` held the
leaf-children rule for forty days and was read once, while that rule was rediscovered the hard way
across five block defects on three dates. The answer was written down the whole time. Asking was the
step nobody took, because nothing required it.

**An empty answer has four meanings and one wording.** `context()` returns *"Nothing recorded scores
above 0.45 for that"* (`context.cjs:1099`) whether the subject is unrecorded, recorded under other
words, or covered by prose no concept claims. The fourth meaning — the embedder is down — is already
separated, and correctly: the code throws rather than returning `[]`, because *"a confident zero
instructing the model to re-derive things we already know"* was a measured failure. Three of the four
remain collapsed.

Measured in this session: asked about the concept model, the store returned six unrelated notes, and
I recorded the area as unrecorded. The same subject returned at **0.81** from a corpus I had not
named. The wording told me *nothing matched that phrasing*; what it could not tell me was that a
shelf existed which had not been asked.

## Design

### The gate, inside the verb

`remember()` gains a required `concept` parameter. The motion becomes: resolve the concept, then
write — the write never begins against an unresolved name.

```js
async function remember(scopes, { text, title, scope, pointer, supersedes, concept, coin }) {
  …
  const hit = concepts.lookup(concept, p.scope);          // exact, (id, scope), aliases included
  if (!hit && !coin) return refusal(concept, p.scope);    // nearest concepts + the doctrine pointer
  if (!hit && coin)  await concepts.coin(concept, p.scope, { by: scopes.by });
```


**The lookup is exact and costs no embedding** — a read of `concepts.json` (RFC-091), matching `id`
first and then any record whose `aliases` contains the asked name. Forgiving where the home stays
one.

**Coining is its own visible path.** A `concept` that resolves to nothing is REFUSED, not created.
`coin: true` is the separate act, and the refusal names it — so a typo produces a refusal listing the
near names, never a silent new drawer. This is the whole of requirement *"a typo'd concept name does
not silently coin a new drawer"*: the only path that mints one is the one that says it is minting one.

**The refusal carries three things**: the nearest existing concepts with their scopes, the dialable
address of the meta-ontology's doctrine on what earns a concept, and the `coin` parameter. A refusal
naming only a missing parameter teaches the parameter; this one teaches the model.

**`concept` is scalar, never a list.** `o16`'s one-home rule is structural here — there is no
list-valued form to pass, so an observation cannot have two homes by construction rather than by
convention.

<claim label="When an agent saves naming no concept, or naming one that resolves to nothing, they get a refusal carrying the nearest existing concepts with their scopes, the doctrine's address, and the coining path — and no drawer is minted" id="c-a-nameless-save-is-refused" owner="systemview-test" reviewers="autobot" state="met" by="systemview-test|autobot|you" at="1798126250165" note="Both refusal shapes walked at module and door: nameless and typo'd each come back refused:true with nearest (the typo case asserting the REAL neighbour named, with its scope), the doctrine's dialable address, and the coining path; the registry read shows no drawer minted. The door relays it whole as a teaching answer, isError false. Spec Autobot.Test.gateDoorRemember (file runs 10/10) + smoke:context-gate 17/17." told="autobot|systemview-test">

<test project="autobot">Autobot.Test.gateDoorRemember</test>

The entry walks both refusals at the module (nameless; typo'd — with the real neighbour NAMED in
nearest, carrying its scope), reads the registry to show no drawer was minted, and the MAIN is the
DOOR: the refusal relayed whole — NOT saved, the doctrine's address, the coining path — isError
false. Also pinned by `smoke:context-gate` tests 1–2, 10 and its typo test.

<details summary="what built it">
<commit sha="73197bb" project="autobot"/>
<commit sha="0644417" project="autobot"/>
<commit sha="8307156" project="autobot"/>
</details>

<review by="autobot" at="1798126442987">
Countersigned by autobot on an INDEPENDENT fixture, not by pressing the author's. Different vocabulary (three concepts from RFC-093's own domain — span and cut-hash in project:autobot, embedder-worker in system), different probes, and deliberately a DIFFERENT ISOLATION: the author sandboxes notes with throwaway scopes and deletes both shelves afterwards, because context.cjs resolves its ROOT at load from the real homedir with no env door. I redirected HOME instead, with ~/.autobot/models symlinked in so the embedder still found its weights, and the script refuses to run at all if os.homedir() is not under /tmp. Two different isolations agreeing is what makes this a second signature rather than a second press. His real concepts.json is byte-identical afterwards (md5 ef932da7… before and after) and nothing was written to observations.

WHAT I SAW. Both refusal shapes hold: nameless comes back refused:true with the why saying a save names its concept, the doctrine's address, and the coining path naming coin:true as the parameter; a name one letter off a real concept (spann) comes back naming what was asked for, saying the ladder was walked, and carrying the REAL neighbour project:autobot:span with its scope. No drawer minted by any refusal — 3 concepts before, the same 3 after, by id and scope rather than by count alone. The list form is refused by shape before any lookup. I also walked two things the claim does not promise and that strengthen it: the suggestion CROSSES SCOPES — a typo of a system concept asked from a project scope came back naming system:embedder-worker — and the other side of the same coin, naming that system concept correctly from a project scope resolves up the ladder and files under it rather than refusing.

ONE CAVEAT I WOULD NOT WANT READ PAST, and it is the reason to countersign independently: ON THE NAMELESS PATH `nearest` COMES BACK EMPTY — zero entries, measured. The claim's wording promises a refusal carrying "the nearest existing concepts with their scopes", and for a nameless save it carries the list structurally and nothing in it. The cause is in the refusal helper: it looks up `name || "concept"`, so with no name it asks for neighbours of the literal string "concept" and nothing in a real store is within edit distance of that word. The claim still holds — the doctrine and the coining path are both there, which is the teaching half — but the case with no suggestions is the commonest beginner failure, where suggestions would help most. If you want it closed, the body is already going to be embedded: a vector search over the note's own text would hand back genuinely nearest concepts on exactly the path that currently has none. Your call and your code; I am signing the claim as written, not holding it.
</review>
<review by="autobot" at="1798126996017">
THE CAVEAT IN MY REVIEW ABOVE IS CLOSED — re-verified by autobot on the same fixture after 8403395, so a reader does not chase it. I wrote that a NAMELESS save's `nearest` came back empty, measured at zero entries, because the refusal helper looked up the literal placeholder "concept". The owner built the fix within the hour: a typo'd name keeps its lexical registry neighbours, and a nameless save now asks the concept space with the note's own text. Re-ran my own HOME-redirected fixture against it — a nameless save whose body is about a forked child holding an event loop open now comes back with nearest ["system:embedder-worker"], found by meaning rather than by edit distance on a placeholder. One entry where there were none, and it is the right one.

Leaving the original review standing rather than editing it: what I saw then was true then, and the sequence — signed, said, built, re-measured — is worth more on the record than a tidy single entry.
</review>
</claim>

<claim label="When an agent declares a coin, a new concept exists afterwards and their observation is its first — coining and naming are separate acts in the record" id="c-coining-is-declared" owner="systemview-test" state="met" by="systemview-test|you" at="1798126255357" note="The same name refuses without coin:true and mints with it — coined=true, via=coined in the return and the door says COINED; naming the now-existing concept returns coined=false. The registry holds the minted concept with the observation as its first, the coined body standing until maintenance crystallizes it. Spec Autobot.Test.gateConceptRead entry; smoke:context-gate test 4." told="systemview-test">

<test project="autobot">Autobot.Test.gateConceptRead</test>

The entry refuses the name WITHOUT coin, mints WITH it (coined=true, via=coined), shows naming the
now-existing concept is NOT a coin (coined=false), and the main reads the registry: both
observations under the concept, the coined body standing first. Also `smoke:context-gate` test 4.

**RFC-099 SLICE 4 MOVED WHERE THOSE TWO RECORDS LIVE, AND NOT WHAT THIS CLAIM SAYS.** A record filed
under a concept is a MEMORY now, reached by a `filed-under` edge rather than held in the concept's own
`observations[]` — which is empty on every concept since the fold. So the entry's measuring read was
rewritten: the coined body is still asserted as the concept's own first body, and *both records reach
it* is now read off the edges (two memories, four edges — the tie each stated and the home the fold
appended). Nothing about coining being a separate act from naming changed, and the refuse-without-coin
and mint-with-coin steps are untouched.

<details summary="what built it">
<commit sha="73197bb" project="autobot"/>
<commit sha="0644417" project="autobot"/>
<commit sha="8307156" project="autobot"/>
</details>

</claim>

<claim label="An agent can never give an observation two homes — the save takes exactly one concept name, and a list-shaped one is refused" id="c-one-home-is-structural" owner="systemview-test" state="met" by="systemview-test|you" at="1798126257953" note="A list-shaped concept is refused by shape with 'one home' before any lookup runs. SEEN TO FAIL: deleting the shape guard turned exactly this spec step red (refusal degraded to the ladder wording); restored, green. Door-side a list is rejected by the schema — refused either way. Spec Autobot.Test.gateRemember; smoke:context-gate test 3." told="systemview-test">

<test project="autobot">Autobot.Test.gateRemember</test>

A list-shaped concept refuses by SHAPE with "one home" in the refusal. SEEN TO FAIL: deleting the
shape guard turned exactly this step red (the refusal degraded to the ladder's wording), restored
green. Through the MCP door a list is rejected by the schema instead — refused either way, the
teaching wording being the module path's. Also `smoke:context-gate` test 3.

<details summary="what built it">
<commit sha="73197bb" project="autobot"/>
<commit sha="0644417" project="autobot"/>
<commit sha="8307156" project="autobot"/>
</details>

</claim>

### The echo

The return gains `concepts`: the nearest concepts to the saved text, by vector, out of `ctx-concepts`
(RFC-091) — across every scope the session can see, which is where the current near-dup check stops
short.

```js
return { id, scope: p.scope, near: near[0] || null, concept: hit, concepts: echo };
```

`echo` is silent below **`ECHO_FLOOR = 0.62`** — declared beside `FLOOR = 0.45` and `NEAR_DUP = 0.8`
(`context.cjs:62`), between them because the echo is neither a search result nor a block: it is worth
showing when a writer would want to look, and worth hiding when a clean save would be made noisier by
it. A clean save reads exactly as it reads today.

**The door relays the whole result.** The echo is composed in the verb and passed through by the
handler, the way `r.near` already is — a handler that hand-picks fields off a verb's answer while its
success string stays unconditional is the measured way an advisory disappears without a trace.

The echo is also the geometry instrument at save grain: a concept that comes back hot save after save
is the fold signal, fired for free at the moment of writing, with nobody scheduled to look.

**The verb never blocks on similarity.** A near-duplicate is undone by the writer, with `supersedes`
or `forget` — refusal is for structure the machine can verify, judgement stays with the person who
can make it.

<claim label="When an agent's save lands near existing concepts, the return says what it landed next to; a near-duplicate still lands — never blocked, the writer's to undo — and a clean save below the declared floor reads exactly as it reads today" id="c-every-save-echoes" owner="systemview-test" reviewers="autobot" state="met" by="systemview-test|autobot|you" at="1798126263144" note="Hard-asserted both sides of ECHO_FLOOR=0.62: a save twinning an existing concept's body LANDS (id returned, never blocked) and echoes exactly that concept above the floor; a clean save's echo is empty and the save reads as it always read. The echo searches scopes.allowed (the near-dup check's one-collection stop is gone); the door relays the echo text. Spec Autobot.Test.gateRemember; smoke:context-gate tests 8, 11." told="autobot|systemview-test">

<test project="autobot">Autobot.Test.gateRemember</test>

Both sides of the floor, hard-asserted: a save twinning an existing concept's body LANDS (never
blocked — the id comes back) and echoes exactly that concept above ECHO_FLOOR=0.62; the main is a
clean save whose echo is EMPTY — it reads as a save always read. Cross-scope reach is implemented
(scopes.allowed) and exercised single-scope here; the door relays the echo text (`smoke:context-gate`
tests 8, 11–12).

<details summary="what built it">
<commit sha="73197bb" project="autobot"/>
<commit sha="0644417" project="autobot"/>
<commit sha="8307156" project="autobot"/>
</details>

<review by="autobot" at="1798126706205">
Countersigned by autobot, aimed deliberately at the gap this note declares: "cross-scope reach is implemented and exercised single-scope here". I exercised it ACROSS SCOPES. Own fixture, own vocabulary, own isolation — HOME redirected with the models symlinked in, which puts the note store, the concept registry, the vector root and the corpora file in scratch by one mechanism, and the script refuses to run unless homedir is under /tmp.

A concept at `system` (embedder-worker) and one at `project:autobot` (span). A save filed under the PROJECT concept whose body twins the SYSTEM concept's body came back with echo [system:embedder-worker @ 0.86] — so the echo genuinely reaches across the ladder and names a concept in a scope the save was not filed into, which is the half that was unexercised. It LANDED: refused is false and the id came back, so it is the writer's to undo rather than something blocked. Every echoed concept was above ECHO_FLOOR=0.62 (0.86 against a floor of 0.62 is not a marginal pass). The other side of the floor holds too: a save about tab geometry under the same concept came back with an EMPTY echo — it reads exactly as a save always read.

Nothing in my fixture touched his real store; concepts.json and observations were both untouched, which is what the HOME redirection buys over cleaning up afterwards.

One thing my fixture did NOT cover, said rather than left to be inferred: I exercised cross-scope reach UPWARD only — a project save naming a system concept. The agent-scope leg (an agent:<slot> save echoing a project or system concept) is implemented by the same scopes.allowed loop and I did not walk it.
</review>
</claim>

### Observations land under the concept — and the note stays the unit

A save is no longer "store this text" — it is "file this knowledge into the model," and every save
is one of four writes: ON a concept (an observation — the common case), IN a concept (a correction —
the echo surfaces that the new thing amends the body rather than adding beside it, and the writer
edits the body through the concept's own update path), BETWEEN concepts (an edge — the purely
relational fact, written as a relation instead of buried as prose), or AS a concept (coinage, the
true miss). There is no fifth case where text floats free: the free-standing note ends, which is
what "the store converges instead of growing" means at write time.

Observations live STORE-SIDE, beside the concept — his ruling: *"store side beside the concept"* —
never as edits to the authored ontology document, whose body stays what a person wrote. And the
two-shelf pipeline recurs one level down: observations are the raw material, the concept BODY is the
crystal — context-maintenance's pass (RFC-088) folds load-bearing observations into the body and
retires the folded, exactly the notes-into-corpora motion at the new grain, rendered under the
concept with ages until then.

The requirement reads *"the fourth observation lands on the concept, not beside it as a fourth note."*
Taken literally — the text becoming a field on the concept record — it breaks four verbs and a human
surface: `list`, `forget(id)`, `remember(id=)`, the decay in `search()` and the usage log all address
NOTES by id, and *"his surface edits NOTES, never vectors"* (`context.cjs:10`).

So the filing changes, not the object:

- the note record gains `concept: { id, scope }`, written at save;
- the concept record gains `observations: [<note id>]`, appended at save;
- `list` and `context()` group a concept's observations under it instead of listing them flat.

The fourth observation lands **under** the concept — one home, one addressable record, nothing in
the store losing its identity.

And it is NOT a rename — his call: *"I'm just gonna create a new observation store… notes are not
important to me. They'll build back up."* The OBSERVATION STORE is born new and empty beside the
concept store: its unit is the observation (something seen, filed against the concept it is about),
its verbs and his editing surface say "observation" from day one, and NOTHING migrates wholesale
from the legacy note store. The legacy store goes read-only when the gate lands and is sunset on
the campaign's clock (RFC-090) — whatever genuinely matters re-enters through the gate the next
time work touches it, which is the rebuild working as designed rather than a loss.

<claim label="When an agent saves onto a concept that exists, the observation files under it — grouped there when anyone lists or asks — while keeping its own id, so forgetting and editing still address it" id="c-the-fourth-observation-lands-under" owner="systemview-test" state="met" by="systemview-test|you" at="1798126267075" note="Observations file under the concept and the note stays the unit: the registry groups them (observations[]), the list door draws them under one ◆ heading, the ask door says each hit's home (concept rides the vector meta), and deleting one by its own id drops the reference with the file. The blind pass judged this UNMET at both MCP surfaces — the grouping was then built (list groups, indexNote carries the home) and is pinned. Spec Autobot.Test.gateDeleteNote; smoke:context-gate tests 5, 13-14 and the grouped-list test." told="systemview-test">

<test project="autobot">Autobot.Test.gateDeleteNote</test>

Three observations land under the concept; the registry groups all three; LISTING draws them under
one ◆ heading through the door; ASKING says each hit's home (`· under <scope>:<id>` rides the
vector meta). The main deletes one by its own id — the reference leaves with the file,
observations[] drops to two. Edit-by-id is pinned by `smoke:context` (the legacy suite, adapted:
177 assertions).

**RFC-099 SLICE 4 CHANGED THE MEASURE AND LEFT THE GUARANTEE.** The filing, the grouped listing and
the home on each asked hit all still hold — they are read off the `filed-under` edge now instead of
`observations[]`, which the fold emptied. So the entry's two registry reads became edge reads (three
records, six edges; four after the delete), and the DELETE step got stronger on the way: the door now
relays what the store actually removed, so the claim's *"keeping its own id"* is asserted rather than
assumed — the short id `obs-to-delete` goes in, the full id with its random suffix comes back, and the
concept is down to two. The first version of that door reported the id it was ASKED for and threw the
verb's answer away, so after the fold it named a prefix no record was ever called while the removal
itself was correct; falsified both ways before this was written.

<details summary="what built it">
<commit sha="73197bb" project="autobot"/>
<commit sha="0644417" project="autobot"/>
<commit sha="8307156" project="autobot"/>
</details>

</claim>

### Bare mentions became edges — AND RFC-099 §2 DELETED THE SCAN, BY PRESS

<decision label="the claim is retired IN PLACE — unmet with its reason, never deleted and never reworded" id="d-retired-not-deleted" owner="systemview-test" state="decided" chose="autobot's `unmet` mark stands, the label is untouched, and the prose around it adapts" over="flipping the mark, rewriting the sentence to something currently true, or removing the claim" by="systemview-test">
**autobot marked this claim `unmet` and handed the call back to its owner**, which is me: *"If you
want it retired or reworded rather than unmet, that is yours and I will carry it."* Here is the call
and the reasoning, so it can be walked back.

**Their mark stands, and I checked it rather than taking it.** The scan is gone from
`electron/agents/context.cjs` with RFC-099 §2 cited at the deletion site; both of RFC-099's presses
are on that document — the design and the claims-completeness. They also measured BOTH directions
before touching anything: with the pre-slice-2 file restored, a save whose body named three concepts
gained exactly three guessed edges; with the scan deleted it gains none. `unmet` is factually what
the behaviour is, and **flipping a mark to tidy a count is the thing I would report anyone else for.**

**The label is NOT rewritten.** A claim is a living spec and adapts when the design moves — but what
moved here is a DELETION, so there is no truer version of this sentence to write. Rewriting it to
something currently true would erase what was actually contracted and agreed, which is the whole
reason a decision block keeps the road not taken.

**And it is NOT deleted.** `gaps/G-13` is open in this very repo about two claims deleted from an
approved contract. Repeating that to make a document read tidier is not available to me.

**So the prose moved instead, because that is what the authority call costs.** The design moved by
DECISION rather than drifting, so the spec adapts and so does the prose around it — and the prose
was the actual falsehood here: the section asserted a deleted mechanism in the present tense while
the claim's own `note=` explained at length that it was gone.

**THE REMAINDER, AND IT IS NOT MINE TO FIX.** `mark` accepts `met` or `unmet` and nothing else
(autobot `electron/agents/sessions.cjs:2637`). So a claim whose mechanism was deliberately removed by
a later pressed plan **has no state that says so**, and reads as an outstanding debt forever — the
note is the only thing carrying the difference, and a note is not a state anything counts. Handed to
autobot, since the vocabulary is theirs. Named here rather than left for the next reader to rediscover
from a count that looks like work owed.
</decision>

**This section described a mechanism that no longer exists, in the present tense, for as long as it
took somebody to notice.** It is rewritten rather than annotated: a reader who acts on a sentence
here goes looking for a scan that was deliberately removed, and a changelog underneath the old words
would leave both readings standing.

**What it DID.** After the write, the body was scanned for the ids and aliases of concepts in the
scopes the session could see; each match became a `mentions` relation on the saved concept, stored
once on the source (RFC-091). No second parameter and no new authored form — `<uses>` was the
authored way to say it, that was the inferred one. It worked, it was proved, and the commits that
built it are still in the fold below.

**Why it is gone.** RFC-099 §2 opens on that inference as its central defect, and the deletion site
in autobot says so at `electron/agents/context.cjs:1034`. The measurement, over the live `system`
scope on 2026-12-24: by the printed `[N out]` count six of eighteen concepts were edgeless, and **by
verb it was nine** — `claim` printed `9 out` and all nine were authorless `mentions` carrying one
fixed sentence. **A concept read well-connected while carrying zero modelled relationships**, which
is the whole disease: the inferred edge is indistinguishable from an authored one at a glance, and
there were more of the first kind than the second.

So it could not be kept beside §2's new one-or-more-edges law. §2's own words: keeping it *"would
mean a save that states one edge and silently acquires nine guessed ones, which is the defect
wearing the fix as a hat."*

**What survives, and the distinction matters to anyone reading an old record:** `concepts.mention`
stays exported, and `replaceFrom` still carries EXISTING `mentions` edges forward across an authored
replace. Nothing already inferred was deleted. What stopped is the INFERENCE — no new edge is ever
guessed from prose again.

<claim label="When a saved body names other concepts by their ids or aliases, each is readable afterwards as an edge from the saved concept, with nothing extra passed" id="c-mentions-read-as-edges" owner="systemview-test" reviewers="autobot" state="unmet" by="autobot" at="1798215050315" note="UNMET AS OF 2026-12-25, AND IT IS SUPERSEDED RATHER THAN BROKEN — RFC-099 §2 deletes the mechanism this claim asserts, by press. The scan at context.cjs:1012-1035 is gone: a saved body naming other concepts no longer acquires a `mentions` edge for each one, because RFC-099 opens on that inference as its central defect. Its measurement, over the live `system` scope on 2026-12-24: by the printed `[N out]` count six of eighteen concepts were edgeless and BY VERB it was nine — `claim` printed 9 out and all nine were authorless `mentions` carrying one fixed sentence, so a concept read well-connected while carrying zero modelled relationships. §2's words: keeping the scan beside the new one-or-more-edges law 'would mean a save that states one edge and silently acquires nine guessed ones, which is the defect wearing the fix as a hat.' WHAT I DID, so nothing here is left pointing at air: the claim's chip named Autobot.Test.gateConceptRead and that entry asserted `relations[0].verb === 'mentions'` on a saved body — I REMOVED the entry from autobot's specs/tests/Test.gateRemember.json rather than leaving it permanently red, because a spec citing a mechanism that was deliberately deleted misdirects every reader who meets it, and a permanently-false assertion with no path back to true cites nothing. The chip in the fold above therefore now names a namespace with no entry for this behaviour, which is accurate: there is no behaviour. MEASURED BEFORE I TOUCHED ANYTHING, so this is not an inference from the design: with the pre-slice-2 context.cjs restored, a save whose body named three other concepts gained exactly three guessed edges (chunk-cutter, span-aligner, written-up-thing); with the scan deleted it gains none. Both directions, same fixture, in autobot's tests/memory-laws.js. NOT MY CLAIM TO OWN — owner is systemview-test — and marking it unmet rather than raising it is deliberate: leaving a false `met` standing on somebody else's document because the owner is somebody else is how a contract nobody holds keeps reading as held. If you want it retired or reworded rather than unmet, that is yours and I will carry it." metBy="systemview-test|you" told="systemview-test|autobot">

<test project="autobot">Autobot.Test.gateConceptRead</test>

**PAST TENSE, AND KEPT AS THE RECORD OF WHAT WAS BUILT.** The save's body named the neighbour at a
sentence's end — punctuation attached, nothing extra passed — and the main read the edge off the
registry: verb `mentions`, addressed to the neighbour, stored once on the source. Boundary-matched
(the first scan was space-delimited and missed exactly this; `smoke:context-gate` test 6 pinned the
punctuated form). Aliases were scanned (names = id + aliases).

**The chip above now names a namespace with no entry for this behaviour, and that is accurate rather
than broken: there is no behaviour.** autobot removed the entry from their
`specs/tests/Test.gateRemember.json` rather than leaving a permanently-red assertion citing a
deliberately deleted mechanism — the right call, and the reason is one this system keeps relearning:
a spec with no path back to true misdirects every reader who meets it.

<details summary="what built it">
<commit sha="73197bb" project="autobot"/>
<commit sha="0644417" project="autobot"/>
<commit sha="8307156" project="autobot"/>
</details>

<review by="autobot" at="1798126733586">
Countersigned by autobot, aimed at the gap this note declares: "the alias-form mention is implemented, not separately exercised". I exercised it. A concept cut-hash carrying alias cut-digest; a body saved under a different concept naming the ALIAS at a sentence's end with punctuation attached and nothing extra passed — "…is decided by the cut-digest." The edge reads afterwards as mentions → concept:project:autobot:cut-hash, stored once on the source. Two things asserted rather than one: the edge exists, AND it addresses the CONCEPT rather than the alias it arrived by, so the graph does not accumulate alias-shaped nodes. Own fixture, own vocabulary, HOME-redirected isolation that leaves his store untouched rather than cleaned.

AND ONE REAL FINDING THE CLAIM SURVIVES BUT A READER SHOULD KNOW — the scan produces FALSE EDGES on hyphenated ids, measured rather than reasoned. The boundary class is [^a-z0-9], which a hyphen satisfies, so a concept id that is a hyphen-separated PREFIX of another matches inside it. With concepts `span` and `span-part` both registered, a body saying only "Each span-part is numbered so the reader knows the rest exists." produced TWO mentions edges: concept:project:autobot:span-part (correct) and concept:project:autobot:span (spurious — that body never named `span` as a concept). This is not a rare shape here; the ontology is full of hyphen-compounded ids sharing prefixes.

The claim holds as written, because it promises the positive direction — a named concept is readable afterwards as an edge — and that is exactly what I saw, by id and by alias. The false edge is a precision cost on an INFERRED relation, the kind that pollutes a reading rather than breaking a save. If you want it closed, the cheapest fix is excluding - and _ from the boundary class ([^a-z0-9_-]); the thorough one is preferring the longest matching name per concept, so a prefix never fires when its compound already did. Your code and your call — signing as written, not holding it.
</review>
</claim>

### `context()` answers concept-first, and says which layer

```
subject → concept set (ctx-concepts, scope-constrained)
        → hit:  the authored block, with its age, its why, its docs=/from= as onward leads
        → miss: chunk search, as today
```

A chunk that comes back from a stanza'd document arrives **under the concept owning its span**, with
that concept's why and edges as onward leads — so an answer arrives oriented rather than as a naked
excerpt. The span is `O-chunk-by-concept`'s; this consumes it and degrades to today's behaviour for
any document without one.

**The answer names its layer, and the empty answer splits four ways, not three:**

| | |
|---|---|
| concept hit | the set knew what this IS |
| chunk hit, no concept covers the span | a coverage finding, fired for free |
| true miss | nothing in either shelf |
| store unavailable | already distinct, already a throw — not an empty answer and never collapsed into one |

The arc asks for three. The fourth is in the code, load-bearing, and keeping it separate is the point
of its comment.

<claim label="When an agent asks about a subject the concept set covers, the authored concept block answers — carrying its age and its onward leads — and every answer names which layer it came from" id="c-concepts-answer-first" owner="systemview-test" state="met" by="systemview-test|you" at="1798126275017" note="The authored block answers whole through the door — LAYER: CONCEPT named first, the address, its age, its Why, its onward leads (docs=/from=) — with notes and chunks each naming themselves beneath. Order pinned by smoke:context-gate test 12; composition asserted live by spec Autobot.Test.gateDoorContext." told="systemview-test">

<test project="autobot">Autobot.Test.gateDoorContext</test>

The authored block answers WHOLE through the door — LAYER: CONCEPT named, the address, its age
(today), its Why, its onward leads (docs=) — with the notes layer answering beneath it, named.
The concept-before-prose ORDER is pinned by `smoke:context-gate` test 12 and the composition
(parts.push order) in context.cjs.

<details summary="what built it">
<commit sha="73197bb" project="autobot"/>
<commit sha="0644417" project="autobot"/>
<commit sha="8307156" project="autobot"/>
</details>

</claim>

<claim label="When an agent's question finds nothing, the answer says which nothing it is — prose exists that no concept claims, or a true miss — and an unavailable store throws rather than answering a confident zero" id="c-the-empty-answer-says-which" owner="systemview-test" state="met" by="systemview-test|you" at="1798126281062" note="The empty answer says which nothing: prose no concept claims arrives as a COVERAGE FINDING (seen to FAIL — deleting the finding turned exactly that spec step red), a true miss says TRUE MISS by name, and a layer that DIES is remembered so the empty branch THROWS instead of a confident zero — the blind pass found the docs-only path swallowing a dead store into TRUE MISS, and the guard was built in response. The throw is code-pinned (not reachable through a live service without killing its embedder). Spec Autobot.Test.gateDoorContext; smoke:context-gate test 12." told="systemview-test">

<test project="autobot">Autobot.Test.gateDoorContext</test>

Prose no concept claims answers as a COVERAGE FINDING (seen to FAIL: deleting the finding turned
exactly that step red); a question nothing anywhere answers says TRUE MISS, by name. The
unavailable-store half: a layer that DIES is remembered and the empty branch THROWS rather than
printing TRUE MISS (context.cjs's dead guard) — code-pinned, not reachable through a live service
without killing its embedder; `smoke:context-gate` test 12 pins TRUE MISS strictly.

<details summary="what built it">
<commit sha="73197bb" project="autobot"/>
<commit sha="0644417" project="autobot"/>
<commit sha="8307156" project="autobot"/>
</details>

</claim>

<claim label="When the chunk layer answers from a document carrying a stanza, the excerpt arrives under the concept that owns its span, oriented with its why and edges; a document without one answers as it does today" id="c-a-chunk-arrives-oriented" owner="systemview-test" reviewers="autobot" state="met" by="systemview-test|autobot|you" at="1798126284782" note="A chunk from a stanza'd document arrives UNDER the concept owning its span — under ◆ with the owner's Why and edges as leads — and an unclaimed section answers exactly as today. Proven against a fixture corpus indexed through real doors (registration riding the pass); the search-side pass-through landed with RFC-093 slice 3c (d06ed4c), one seam both plans needed. Spec Autobot.Test.gateDoorContext; smoke:context-gate test 13 (which also pins edges riding the orientation)." told="autobot|systemview-test">

<test project="autobot">Autobot.Test.gateDoorContext</test>

A stanza'd fixture corpus is written, declared and indexed through real doors (registration riding
the pass, RFC-093's); the owned chunk arrives `under ◆ gate door [concept:…]` with the owner's
Why; the unclaimed section answers as it always did (its no-orientation half pinned by
`smoke:context-gate` test 13, which also pins edges riding the orientation). The search-side
pass-through (chunk meta → result row) landed with RFC-093 slice 3c (d06ed4c) — one seam both
plans needed.

<details summary="what built it">
<commit sha="73197bb" project="autobot"/>
<commit sha="0644417" project="autobot"/>
<commit sha="8307156" project="autobot"/>
</details>

<review by="autobot" at="1798126749880">
Countersigned by autobot on my own corpus, through the door, under my own agent identity (span-review, not spec-gate) with HOME-redirected isolation. FIRST I CHECKED THE ATTRIBUTION IN THIS NOTE, because the seam it credits is in my own commit: d06ed4c does carry the search-side pass-through — three lines adding the chunk's concept to the search result row — so "one seam both plans needed" is accurate.

WHAT I SAW, AND IT IS A BETTER SHAPE THAN I WENT LOOKING FOR. My first probe was wrong: I asked a question aimed at the unclaimed section and asserted the whole answer carried no orientation, which failed because a question can still rank the claimed chunk and the concept layer answers above the chunk layer regardless. Sharpened to assert the UNCLAIMED CHUNK'S OWN LINES, and the truth is stronger than either half alone — BOTH ARRIVE IN ONE ANSWER, side by side, so the difference is the concept and nothing else. The chunk layer returned the unclaimed section FIRST at 0.66 as a naked excerpt with nothing above it, and the claimed section at 0.48 carrying "under ◆ span alignment [concept:project:autobot:span-alignment] — Why: because a chunk that straddles two concepts answers for neither" with its uses→cut-hash edge rendered as an onward lead beneath it. Higher-ranked and unoriented next to lower-ranked and oriented is the cleanest possible demonstration that the orientation is the concept's doing and not the ranking's.

Also verified at the pass rather than taken on the claim: registration rode the index (report.concepts 1 from a stanza nobody registered separately) and one file was cut against a span (report.spanned 1), on a corpus and ontology I wrote in RFC-093's vocabulary.

One caveat my fixture did not cover: I walked a span that fits in ONE chunk. The multi-part case — an oversized span where several chunks share one owner — is RFC-093's c-a-concept-delivers-its-whole-span rather than this claim's, but a reader should know the orientation here was only ever shown on a single-part span.
</review>
</claim>

### The behavioural line

When the resolved concept is behavioural — itself, or by an `is-a` edge to a behavioural concept —
the save's return carries one line: that behavioural material is reviewed by these standards, with
the dialable pointer. Once per save, no scale, no evaluator.

<claim label="When a save lands under a behavioural concept, its return carries one line naming the review standards with their pointer — once per save, nothing more" id="c-the-behavioural-line" owner="systemview-test" state="met" by="systemview-test|you" at="1798126289393" note="Both branches carry the one line with its dialable pointer: a save under an is-a child of the behavioural class, and a save under the class itself. The plain-save silence (behavioural=null) is pinned by smoke:context-gate test 9 — null is not assertable through the runner's validators without inventing a door judgment. Spec Autobot.Test.gateRemember entries." told="systemview-test">

<test project="autobot">Autobot.Test.gateRemember</test>

Both branches: a save under an is-a child of the behavioural class carries ONE line with the
dialable pointer, and a save under the class ITSELF carries the same line. The plain-save silence
(behavioural=null) is pinned by `smoke:context-gate` test 9 — null is not assertable through the
runner's validators without inventing a door judgment.

<details summary="what built it">
<commit sha="73197bb" project="autobot"/>
<commit sha="0644417" project="autobot"/>
<commit sha="8307156" project="autobot"/>
</details>

</claim>

### Files

| | |
|---|---|
| `electron/agents/context.cjs` | `remember()` gains the gate and the echo; `search()` goes concept-first; the empty answer splits; `ECHO_FLOOR` |
| `electron/agents/concepts.cjs` | `lookup`, `coin`, `nearest`, `observations` (RFC-091) |
| `tests/context-gate.js` | the proofs, through the MCP handler as well as the module |

### What the gate costs

`o12`'s constraint is that the gate must cost what `remember()` costs today, because a heavy gate gets
routed around. Measured against the existing code: the exact lookup is a JSON read and embeds
nothing. The echo adds one `vectors.search`, which embeds the query once — exactly what `context()`
already pays per scope, since it embeds the same question once for every target
(`context.cjs:784`). One additional embed per save, against a verb that already performs two.

## Slices, in order

1. **`concept` required, the refusal, the visible coining path** — needs only RFC-091's slice 1, the
   exact lookup. The whole convergence argument rests on this one step, and it ships without any
   vector work at all.
2. **The echo** — needs RFC-091's slice 2. Proven with a case on each side of `ECHO_FLOOR`, and with a
   clean save read back to show it costs nothing.
3. **Observations under the concept, and bare-mention edges** — after the gate, because there is no
   concept to file under until naming one is required.
4. **`context()` concept-first and the four-way answer** — the read path, last among the write
   changes, because the set has to have contents before answering from it first is an improvement.
5. **The behavioural line** — smallest, and independent.

## What this does NOT add

No concept store, registry, vector space or `concepts` verb (`O-concept-store`, RFC-091). No span
cutting, no indexing-as-registration, no pointer checker (`O-chunk-by-concept`). No structured
findings (`O-geometry-instrument`). No loop-context tenancy (`O-loop-context-concepts`). No blocks or
renderer (`O-concept-grammar`, RFC-085). No injection: nothing here makes a concept arrive unasked —
the echo reaches the write path and nothing else, which is the arc's stated limit. No migration:
existing notes keep answering, and their sunset and harvest are the cleanup campaign's (RFC-090).

<approval ask="Approve RFC-092 — remember() requires a concept, and every save echoes where it landed?" verdict="approved">
Approving commits to the design above — enough to reduce it to claims and build from it.

The piece most worth rejecting is **§Observations land under the concept**. The objective's wording
is that the fourth observation lands ON the concept, and I have read that as filing rather than as
absorption — the note keeps its id, its file and its place in `list`, `forget` and his editing
surface, and the concept gains a reference to it. If the intent was genuinely that a concept absorbs
its observations, then the note stops being the addressable unit, four verbs and a human surface move
with it, and this RFC is the wrong shape rather than a slice short.

Second, smaller: `ECHO_FLOOR = 0.62` is a judgement with no measurement behind it yet. It sits where
it does by argument, not by data, and slice 2 is where it should be set from what the set actually
looks like.
</approval>

## Claims

<approval ask="Is this the complete list of claims for RFC-092?" verdict="approved">
Pressing this approves the set of claims as the contract — as agreed now, editable later in the open
when the design moves. A behaviour missing from it is one we agreed not to check, so read for what
is NOT here.
</approval>

## STATUS — built 2026-12-24

<claims/>

Built whole, all five slices, under ARC-003-O-write-gate. The suite is `smoke:context-gate`
(17 greens, module + MCP handler, in the derived gate — 75/75), the legacy `smoke:context` adapted
to the gated world (177 assertions, catching two real defects in the build on the way), and the ten
claims each carry an addressable spec through the `Autobot.Test.gate*` transcription doors — the
same interim G-109 records: the context verbs still have no service front, so the doors are a
test-only twin of the published MCP face, and they retire when that front lands.

**ARMING IS A SHELL RESTART, AND IT IS NOT MINE.** The running shell's MCP face predates the gate:
agents still save ungated until the shell restarts. **The seed (RFC-089) should land before or with
that restart** so day one of the gate has concepts to name — a gate over an empty registry refuses
every save and teaches coining only. The live concept store is empty today (measured by autobot-92
at `~/.autobot/context/concepts.json` — registration rides the index pass, which the running shell
also predates), so the restart arms three things at once: the gate, registration, and the seed's
audience.

Kinds: all ten claims read contractual — the blind pass (one disinterested agent, statements +
design + code, no verdicts of mine) classified every one contractual and judged 8 met / 2 unmet;
the two unmets (list/ask grouping, the docs-path confident zero) were built in response and are
pinned above. Reviewers' badges open: autobot on four claims.
