# G-167 — a proof block that names a project is dialled against another project's instance, and reports the failure as the claim's

<gap id="G-167" by="BUApp" title="A proof block that names a project is dialled against another project's instance" subscribe="systemview-test|BUApp"/>

Found 2026-12-28, writing the contractual half of a split claim in buAPI's G-63. The claim is about
what the **deployed** box does, so its proof was a `<run project="bu1">` block — `bu1` being the
project code under which the production host is registered, beside `buAPI` on localhost. **The block
ran against localhost and reported the assertions as failed**, so the output reads as "the claim is
false" when what happened is "the wrong machine answered".

I retracted a correct argument on the strength of that red (buAPI `fad2191`). The red was honest
about *something* — it is not G-135's silent 0ms green — but it was not honest about *what*.

## What happens

`runProofs({projectCode: "buAPI", document: "G-63"})`, three presses, 97–217ms each, `dryRun`
listing the block correctly:

- `Profiles.Users.isRecognized()` asserted `error.status` 401 → **got `undefined`**: the call did not
  refuse at all. Every sessionless call to the deployed host refuses.
- The footer read `ran against:` **all six** `buAPI` localhost services **and all four** `bu1` remote
  ones.

Two discriminators, because "it dialled the wrong host" is a conclusion and not a reading:

- **Dropping the inline `bu1.` prefix changed nothing** — identical failures, identical output. So the
  four-segment parse is not the fault.
- **A step calling `Networking.Forums.reactToMessage`, which exists in current source and NOT on the
  deployed build (28 commits behind), answered `"Forum not found"`** — that method's own before-chain
  resolving a forum id. A call that genuinely reached `ballersunited.global:5100` would come back as a
  missing method, not as the method's own internals. **The method exists on whatever answered, so
  localhost answered.**

## Why

Two consumers downstream of one pool, both assuming a thing that stopped being true:

- **The build pool is right.** `api/proofs.js:288` — `const declared = (spec.attrs && spec.attrs.project) || doc.project || projectCode` — and the comment above it says the collection pool has to follow a declared project or a cross-project claim can never resolve its own proof. Collection is why `dryRun` is correct and why the steps really run.
- **The dial drops it.** `testing-utilities/Test.class.js:127` destructures `const { serviceId } = this.namespace` and then `connectedServices.find((service) => service.serviceId === serviceId)`. `this.namespace.projectCode` is sitting on the same object and is never read, so `find` returns the **first** `serviceId === "Profiles"` in the pool — and the execute pool is a UNION of the invoking project's services and the declared project's, invoking project first. The selection is resolved by array position.
- **And the headers merge across the union.** `api/runTests.js:71` — `headersOf` folds `headersFor(...)` for every service in the list into one flat object applied to every step. Its own comment states the invariant: *"bounded to one project because the caller named one."* The union pool is what made that false, so a local saved session rides a call that names a remote project. **This is a real leak and it is NOT established as the cause of the symptom measured here** — the hard-coded Origin below authenticates with no saved session at all, so it is sufficient on its own. An earlier version of this line said the merge was why `isRecognized` came back recognised; that was an inference, and the 2×2 below did not need it.

## Why G-135 does not cover this

G-135 (`resolved=2026-12-14`) fixed the dial to follow a chip's project **by widening the pool**, and
its pinning test at `api/proofs.test.js:652` registers services with **distinct serviceIds** and
asserts only that the handed pool *contains* the other project. With disjoint serviceIds, pool
membership and correct selection are the same thing; with colliding ones they come apart. Registering
the same service names under two project codes is the entire reason project codes exist, and this is
the first case where the two readings separate.

The comment in `proofs.js` asserting *"a serviceId is never matched across projects"* is true of the
build pool and false of the dial, which is why this is hard to find by reading.

### The forged Origin the executor attaches, and why this is a refusal rather than a session

`Test.class.js:140`, the statement immediately after the `find`:

```js
this.connection[serviceId] = (client || Client).createService(connectionData);
this.connection[serviceId].setHeaders({ Origin: `http://localhost:${3000}`, ...(extraHeaders || {}) });
```

**Every connection the executor makes carries a hard-coded `Origin: http://localhost:3000`**, before
any cookie or saved session is considered. On a local box that is a dev origin, and buAPI mints the
shared dev session from it — so a step is authenticated by the header alone. That is deliberate and
correct for a local project; it is how the runner gets a session on a dev box.

**It is a sharper mechanism for this seam than the header merge**, because it needs no saved session
to exist. Measured here, four calls, no `signIn` anywhere and `set-cookie` deliberately never
captured, so the ONLY credential offered is the Origin:

| | forged `Origin: http://localhost:3000` | no Origin |
|---|---|---|
| local `127.0.0.1:4100` | **recognized** | 401 |
| deployed `ballersunited.global:4100` | 401 | 401 |

So on a union pool the runner ships a forged localhost Origin **at a production host**, and the only
reason the bottom-left cell is a refusal rather than a session is the deployed box serving real TLS —
buAPI's own `isDevOrigin` requiring `development` AND no certs. **The guard makes this a wrong-host
green instead of a wrong-host *authenticated* green against production.** A deployed instance that
ever served plain HTTP, or that an operator pointed at a cert-less origin, would hand this runner a
session.

`...(extraHeaders || {})` spreads AFTER the literal, so a caller-supplied Origin already wins — which
is likely the cheapest half of a fix: let the pool entry say which Origin belongs to it rather than
assuming localhost for every host in it.

**Corollary worth having:** the explicit `Service.` segment is what made it silent. A two-segment step
(`Users.isRecognized`) goes through `resolveNamespace`, which *does* bound the match by projectCode,
and `reactToMessage` would have come back as a named problem — "no connected service in bu1 has…".
Fully qualifying a step bypasses the one place project scoping is enforced.

## What should happen

A proof that names a machine runs on that machine, or says it could not. Which half of the stack
carries the projectCode into the selection — the pool, the namespace match, or the connection
lookup — is yours; the saved-spec path collects namespaces with no project on them at all, so a hard
requirement would break `runTests`, and G-135 already names that as the door that must not get worse.

<claim label="A proof block that names a project is run against that project's instance, or says it could not" id="c-a-named-project-is-the-one-dialled">
When a proof block names a project, the calls it makes reach that project's instance — and when they
cannot, the result says which machine answered rather than reporting the assertion as the claim's own
failure.
</claim>

<claim label="A call never carries a session belonging to a project it did not name" id="c-a-session-does-not-cross-projects">
A step that names one project is not sent another project's saved session, so an anonymous call stays
anonymous however many projects the run happens to have in its pool.
</claim>

<ontology label="A proof block that names a project is dialled against another project's instance" scope="project:systemview-test" at="1798429400000">

<uses ref="concept:system:gap" relationship="this document is one: BUApp hit it writing a claim's own proof against a deployed host, and it lives here because the runner is systemview's"/>
<uses ref="concept:system:claim" relationship="the two outcomes its fix is checked against, kept as two because they are separately checkable — the dial and the session are different leaks on one seam, and joining them would be the fifth axis's own fault"/>

</ontology>
