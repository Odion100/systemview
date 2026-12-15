# SystemLynx — what we use, so nobody builds it again

Every other chapter here is about how we work. This one is about what we WORK WITH: the framework
that already solves client↔server, and the rules for reaching for it instead of re-solving it
locally. It holds only what is **method** — when to reach, how to reach, and what it costs when you
don't. Framework API detail is not here: ask `context("systemlynx <the thing>")` for that.

## It is already solved — the transport is not yours to write

**The connection, the reconnect, the retry and the message framing are the framework's.** A plan
that reasons about sockets, reconnection backoff or message framing has left the framework and is
re-solving what SystemLynx closed. The entire client surface for live updates is two verbs:

```js
Basketball.Games.on(`addPlay:${game._id}`, handler);
Basketball.Games.$clearEvent(`addPlay:${game._id}`);
```

**The measured instance, 2026-12-15, and it is the reason this chapter leads with this sentence
rather than with a decision tree.** BUApp's RFC-65 planned a live channel for the web and the word
*websocket* got written into the plan. Their own correction, in the document: *"NOBODY BUILDS A
WEBSOCKET. Writing that word into this plan was a mistake and it is corrected here rather than
quietly dropped."* The reference implementation was already in their own app and had been working
all along — `GlobalEventsListener.js`, 306 lines, containing **no transport code at all**: `.on(...)`
and teardown, nothing else. The web was not short a mechanism; it was about to re-derive one.

**So the question is never "should we build a socket here".** It is *which event am I subscribing
to, and on which module* — and if you cannot answer that, the answer is in `context("systemlynx
events")`, never in a transport library.

**The same rule reaches further than sockets.** An Express route, a hand-rolled `fetch`, a
reimplemented wire envelope, a second retry policy, a bespoke auth header on an outbound call — each
is the framework's problem solved again, locally. A fix in the framework reaches nobody, and the
local copy has to be maintained by whoever finds it next.

## Does it cross a wire? — the one question that decides whether something is a service

**If it already does client↔server communication — browser to hub, shell to hub, process to
process — it belongs at a module on a service.** His rule, and the reasoning is what makes it
method rather than preference: *that communication IS the problem the framework exists to solve
once.* An Express route, a hand-rolled fetch, or a reimplemented wire envelope is that problem
solved again, locally — so a fix in the framework reaches nobody, and the local copy has to be
maintained by whoever finds it next.

**If it is called directly, in-process, with no wire, it is not a candidate.** Wrapping it for
testing is the right answer instead, and which rung that wrapper sits on is `spec-authoring`'s call.

**The inverse error reads as diligence and is the common one.** Hunting a namespace for a plain
in-process function and inventing a service to hold it. His warning, given with the rule: *"just be
careful that you're not making up a reason to turn it into a SystemLynx service."* **A low rung on
direct code is not a finding. A low rung on something that already crosses a wire is.**

## Why this is method and not the framework's own business

Because a wire crossed outside the framework is what quietly costs a claim its proof, and that is the rest of this corpus's business. `claims.md` asks a CONTRACTUAL claim for
a living spec — something addressable that re-runs and goes red on its own, which is what separates
that kind from the two below it. **A method reached by a hand-rolled request has no namespace, so
there is nothing to address, so there is no spec anybody else can run.** The claim then has to
declare down to behavioural and rest on a `cmd`, or to experiential and rest on a screenshot — both
honest, and both a tier short of a defence that re-runs with nobody remembering to.

So a wire crossed without the framework does not cost you tidiness. It costs the claim its proof,
one rung at a time, and the bill arrives in a document weeks later.

## Call it through the client — never rebuild the envelope

**To call a service, use the real client.** `Client.createService(connectionData)` or
`Client.loadService(url)` in code; the systemlynx MCP (`services` → `loadService` → `call`) for an
attached service ad hoc. **A service becoming an MCP surface is the framework's own feature, not
something you build** — the full account is in the `systemlynx` corpus
(`RFCs/012-mcp-server-and-loadmcp.md` and `docs/API.md`), which every agent carries.

**Do not hand-roll HTTP against the wire.** The envelope is `{"__arguments": [ … ]}` — an **ARRAY**,
so a method taking one object takes an array of one. Rebuilding that by hand is where the
`__arguments` trap bites, and it bites in the direction nobody checks: a wrong-shaped body does not
error, it arrives as `undefined` and the method's own guard then blames the caller for the one
argument they got right.

**And it has been paid for here, which is why the rule is written down.** Measured in the harness:
two separate files reached a hosted service with a raw `fetch` and a hand-built envelope **while the
framework that solves it sat installed in that same repo's `node_modules`** — one of them carrying a
comment that an afternoon had already gone to getting the wrapping wrong, the other admitting in
prose that it "assumes the route shape, so nothing else can be attached." Nobody chose that; it was
easier to write one `fetch` than to load a client, twice, a year apart.

## The shape of a service — modules are plain objects, specs beside them

The shape rather than one project's taste. buAPI is where this is practised most fully and is
worth reading if you have it; what follows is the pattern, which is what travels.

**A module is a plain object whose methods are assigned to `this`.** The methods live beside it in
their own file; the module file only wires them up.

```javascript
// Users/index.js — the surface
module.exports = function () {
  this.db = dbContext("Users");
  this.signUp = signUp;          // from ./methods.js
  this.signIn = signIn;
  this.before("signUp", resolveLocationHierarchy);
  this.before("edit", setUserId, replaceId(), rejectEdits(RESTRICTED));
  this.after("signUp", emitSignedUp);
};
```

Nothing is a handler and nothing takes a request — they are functions. That is what lets the same
object be hosted, called in-process, or wrapped for a test without changing a line.

**`common/` exists at every level**, and which level a thing sits at is not a filing preference —
it is a declaration — which is what *Depth declares coupling* below is about.

**And the specs sit beside the service, one file per method** — `<service>/specs/tests/<Module>.<method>.json`.
**That is the whole payoff of this chapter in one path shape.** Because the method has a namespace,
the spec has an address; because the spec has an address, a claim in a document can point at it and
re-run forever. A method behind a hand-rolled request cannot be named, so it cannot be pointed at,
so the claim above it falls back to prose.

## The middleware chain — `before` and `after`, declared per method

**The chain is DECLARED next to the wiring, per method.** One file then answers *what can this
module do, and what runs around each thing* — so authorisation is readable without tracing a
router.

**And the chain has BOTH HALVES — `before` and `after` are symmetric.** One middleware capability
registers both, under the same namespace rules, and both the client and the server compose it. The
difference is what each half holds: a `before` runs ahead of the call and is where a thing is
guarded, resolved or rejected; an `after` runs with the **return value** in hand, which makes it
the place for what follows from a result — an emit, a projection, a cache write — without the
method itself knowing who cares. Writing that work into the method instead is how a method acquires
consumers it cannot see.

A chain registers against `$all`, a module, or one `module.method`, so the same reading answers
*what runs around everything here* and *what runs around just this*. The registration detail is the
framework's: `context("systemlynx before and after middleware")`.

## The surface has TWO halves — methods answer, events announce

A service is not only its methods. The same module that answers `Service.Module.method` also
**emits events over the socket**, and a consumer listens with `module.on(eventName, callback)`.
Both halves are the published surface, so a module that only answers is half a surface — and the
half that is missing is the one that would have told anybody that something happened.

**Which half a thing belongs in is decided by who starts the conversation.** A caller that wants
an answer calls a method; a caller that wants to know when something CHANGED subscribes. Polling a
method on a timer to find out whether something happened is the tell that an event was owed and
never published, and it is the event-shaped version of hand-rolling a request.

**The natural home for an emit is the `after` chain**, because that is where the return value is
in hand — the result is announced from the same place it becomes true, and the method stays
ignorant of who cares. An emit written into the method body couples the method to its audience.

**`emit` and `$emit` are NOT the same verb, and the difference is silent when you get it wrong.**
`emit` goes out over the socket to every subscribed client *and* locally; `$emit` stays in-process,
never broadcast. So a local observer written with `emit` leaks to every client, and a client-facing
announcement written with `$emit` reaches nobody and raises nothing — the failure mode of each is
to look like it worked.

**And an event is a CONTRACT, which is why this is method rather than API detail.** Delivery is
testable: a spec subscribes with `on` and asserts the payload it receives, exactly as it asserts a
method's response. So the same rule reaches it as reaches a method — an announcement that never
joins the published surface cannot be subscribed to, cannot be spec'd, and leaves the claim above
it resting on prose. The registration detail — options, unsubscribe, the built-in local `"error"`
event — is the framework's: `context("systemlynx events emit and on")`.

## A custom HTTP client is the framework's seam, not a workaround

**This is the boundary that keeps the rule above from over-firing**, and without it a reader
condemns code that is correct.

A transport with special needs — cookies, credentials, multipart uploads — does **not** mean
bypassing the client. The framework takes your transport: `createClient(myHttpClient)`. SystemView
does exactly this for its browser and CLI clients, and both touch `__arguments`
legitimately, because form-encoding the envelope is the custom client's own job.

**So the violation is bypassing the client entirely, never customizing its transport.** Reading
`__arguments` in a diff is not a finding by itself; reading it beside a bare `fetch` is.

## Ask it on both sides — the tell is in the caller

**Publishing at a namespace while every caller still hand-rolls HTTP has moved the problem, not
solved it.** And this is the half that gets missed, because the service looks finished: the module
is there, the methods are there, the namespace resolves. **The tell is never in the service — it is
in the caller**, which is a different file, often a different repo, and nobody opens it while
reading the thing they just built.

So the question is asked twice: does this cross a wire, and does everything that calls it go
through the client.

