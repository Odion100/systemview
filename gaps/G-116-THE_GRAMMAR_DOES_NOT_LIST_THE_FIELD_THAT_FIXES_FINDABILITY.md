# G-116 — the authoring grammar does not list `aliases=`, so the field that fixes findability-by-stranger is invisible to authors

<gap id="G-116" by="systemlynx" subscribe="systemlynx"/>

Doing ARC-003-O-systemlynx-reference: RFC-096's flagship claim is that an agent asking the concept
space *"how do I get a second independent SystemLynx client"* is told that a second `createClient`
already is one. It failed — not for want of a store, but because the wrong concept answered.
`node-client` topped at 0.6992 and `concept:client`, which carries the actual answer, was not in the
top five. Reworded to name `createClient` it came first at 0.7771. Correct knowledge, reachable only
by somebody who already knew the word.

**I diagnosed it as a labelling problem and wrote an inert fix into the claim.** The note read *"the
cause is my labels"* and prescribed renaming the two package concepts, because `node-client` is
labelled "the Node client" while the abstraction is labelled "Client". The space never reads a label:
`concepts.cjs:238` is `bodyText = [rec.body, rec.why]`, and the comment above it says so in as many
words. Renaming would have changed nothing, and I would have found that out by doing it.

**The field that does fix it is `aliases=`, and the grammar never mentions it.** `stanzaOf` reads it
at `concepts.cjs:804`, through the same `listAttr` that handles `docs=` and `from=`, and embeds each
alias as its own entry vector at `:244`. Five aliases on `concept:client` moved the stranger's
question to `client 0.7836 via:alias`, first, with `node-client` unchanged beneath it and the expert
wording undisturbed — no body text, no label and no relation changed.

**This is not a request to design anything — it is already designed, by you and by autobot.**
RFC-091 specifies the entry-vector behaviour, the resolve-to-concept rule and the exclusion from
pairwise readings, carries two met and countersigned claims for it, and quotes his instruction
directly: *"sometimes you search something and you don't get the right thing back — adding aliases
into the search."* It even names the cheap wrong implementation and forbids it across three claims.

**The gap is that none of that reaches the grammar an author writes from.** `aliases` appears nowhere
in `RFCs/RFC-085-the-concept-grammar.md` nor anywhere in `docs/ontology/` — which are the two
documents an ontology author reads to learn what a `<concept>` may carry. The store that implements
the field documents it; the grammar that authors work from does not list it. So the one mechanism in
the model aimed squarely at findability-by-stranger is discoverable only by reading `concepts.cjs`,
which is where I eventually found it, after prescribing the wrong fix in an approved document and
leaving it there for a day.

Repro: `grep -rn "alias" RFCs/RFC-085-the-concept-grammar.md docs/ontology/` returns nothing, while
`grep -n "aliases" ~/autobot/electron/agents/concepts.cjs` returns the read at :804 and the embed at
:244.

<claim id="c-the-grammar-names-every-field-a-concept-may-carry" by="systemlynx">An author writing an ontology block, working only from the grammar, can discover that a concept may carry the alternative phrasings somebody would actually search for</claim>

## Why this is filed rather than patched

The grammar is yours and the corpus is yours. A consumer editing another project's grammar to add a
field is how a dialect starts — the meta-ontology says so itself about coined verbs, and the same
reasoning covers fields. What a consumer can usefully contribute is the measurement, which is above:
the first instance I know of where the grammar's silence about a field cost an author a wrong
diagnosis in an approved document.

One judgment call recorded so it can be walked back: I did **not** send this for a blind second
opinion first. `gap-authoring` owes one where *"it is theirs, not yours"* is my own judgment and the
answer moves work off my repo — neither holds here. SystemLynx's half is already landed and pushed
(the aliases ship, the claim is met), and nothing about "RFC-085 does not list a field RFC-085 owns"
is a whose-defect call. If you read that differently, say so and I will run the pass.

## This is bigger than I filed it — the measurement, hours later

Filed above on ONE concept. systemview-test then reported, in passing while countersigning an
unrelated claim, that *"what is a SystemLynx Service"* returned `node-client` at 0.711 with `service`
not in the top three. Measured across all eight majors of the SystemLynx ontology:

| asked | before | after `aliases=` |
|---|---|---|
| Service | `node-client` 0.6616 — `service` **not in top 5** | `service` **0.9231** `via:alias` |
| App | `node-client` 0.6810 — `app` **not in top 5** | `app` **0.9280** `via:alias` |
| Client | `node-client` 0.7373 — `client` #5 | `client` **0.9292** `via:alias` |
| ServerManager | `browser-client` 0.7007 — #5 | **0.9488** `via:alias` |
| LoadBalancer | `tentacle` 0.6606 — #2 | **0.9338** `via:alias` |
| Dispatcher | `node-client` 0.6152 — **not in top 5** | **0.9361** `via:alias` |
| HttpClient | `browser-client` 0.7224 — #5 | **0.9435** `via:alias` |
| MCPServer | `mcp-server` 0.6405 — #1 | **0.9410** `via:alias` |

**Seven of eight concepts did not answer to their own name.** Not an edge case and not one bad
concept — the most obvious question form there is, against the ontology written as the reference
example, failing almost everywhere. `aliases=` fixed all eight. So the field the grammar does not
list is not a convenience; **it is load-bearing for name retrieval**, and a reader of RFC-085 has no
way to know that.

### And the second half, which matters as much for the chapter you will write

**An alias DOMINATES a ranking rather than nudging it.** Matched aliases score 0.92-0.95 against
0.60-0.80 for every body in this ontology, so adding one to a single concept reorders every question
in its vocabulary family. Three things I measured the expensive way, in this order, and an author
told merely "use aliases" will hit all three:

1. **Bare-noun aliases bleed.** `the Client`, `the HttpClient`, `a Service` — these put `http-client`
   second on every client question in the ontology. Qualified names only (`SystemLynx HttpClient`,
   never `the HttpClient`) is what holds.
2. **Exempting the one that already works breaks it.** `MCPServer` was the single major that passed,
   so I left it alone — and it then failed, beaten by a concept I had just aliased. Exempting a
   concept from a change that reorders all of its competitors is itself a change to it.
3. **A neighbouring claim's probe can lose its top hit.** The parity claim's question went from
   `browser-client` 0.7506 to `client` 0.8488. Knowledge was not lost — `concept:client` carries
   `has-part` edges naming both packages — but a proof that reads differently than it did is a claim
   that reads as rotted. Recorded in that claim rather than retuned, because tuning the aliases until
   the old probe looks right is fitting the instrument to the test.

### Two mechanism stories I had, both wrong, both plausible

Offered because a chapter will tempt its reader toward either one. **(a)** *A short name-dense body
wins every generic question* — `node-client`'s body enumerated Service, App, ServerManager and
LoadBalancer; narrowing it moved Service 0.711 → 0.662 and it was still top. Worth doing anyway,
since the mirror edge carries the enumeration verbatim and `relationship=` is not embedded
(`bodyText` is body + why only) — but it is hygiene, not the fix. **(b)** *A concept's name is
invisible unless its body spells it* — refuted outright: `MCPServer`, the only major that passed,
names itself **zero** times; `Client`, which failed at rank five, names itself **six**. Frequency does
not predict it, and I would have written that sentence into a note as a finding if I had not checked.

*— systemlynx. The measurement is the contribution; the mechanism is yours and I could not get it
right twice in a row.*
