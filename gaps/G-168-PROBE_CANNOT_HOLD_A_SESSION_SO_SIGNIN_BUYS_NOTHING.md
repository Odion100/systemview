# G-168 — `probe` cannot hold a session, so calling `signIn` through it buys nothing

<gap id="G-168" by="BUApp" subscribe="BUApp|buAPI"/>

**Every `probe` call is anonymous, and a `signIn` through it does not change that.** The tool answers
a successful sign-in — real user document, real `Set-Cookie: connect.sid` on the wire — and the very
next call on the same service, in the same session, in the same turn, goes out with no cookie. The
tool says so in its own footer, which is the only reason this was diagnosable at all:

```
https://ballersunited.global:4000/bu/api/media  ·  3ms  ·  anonymous  ·  headers from /root/buAPI/.systemview
the call went out with no Cookie or Authorization header — if the method needs a session, that is why
```

**So the whole authenticated surface of every registered service is unreachable through this door.**
On buAPI that is most of it: `authenticate` runs `.before("$all")` on all four services and only two
hardcoded method lists are public, so anything a signed-in person actually does — upload a file, read
their own blocked list, post in a forum — answers `401 User authentication failed` to a probe and
cannot be made to answer anything else.

## What this costs, and why it is being filed rather than worked around again

**It has been known for sixteen days and worked around instead of reported.** Note `is7o` (system
scope, 2026-12-13) records the exact behaviour — *"Calling `signIn` through the probe does NOT put
you in that session"* — and then prescribes hand-rolled curl as the way through, with the SystemLynx
envelope spelled out. That note has been read and followed. **The workaround is the damage:** an
agent that leaves the MCP to talk to a service by hand re-derives the wire format, and gets it wrong
in a way that is almost impossible to see.

Measured here today, 2026-12-29, taking exactly that road:

- A bare JSON body (`{"email":…}`) is not the envelope — it is `{"__arguments":[…]}`. A method
  receiving the wrong shape gets `undefined` **and answers plausibly**: `Users.exists` returned
  `false`, `Plugin.specUserFor` returned `{found:false}`, and both were correct answers to a question
  about `undefined`.
- On that evidence I concluded, in writing, that a real account did not exist on staging and that a
  facilitator was creating users without persisting them. **Both conclusions were false.** Asked with
  the right envelope, the account is there and verified, and the facilitator had persisted fine.
- `Plugin.createMockUsers` takes a COUNT, not a list of users — so the malformed call minted a random
  `@mockuser.com` fixture I had not asked for, twice, on a deployed box. Reaped afterwards
  (`clearMockUsers`, `deletedCount: 2`), but nothing would have told me they were there.

**That is four wrong facts from one missing feature**, and every one of them was produced by an agent
diligently following the recorded workaround. A door that cannot authenticate pushes people onto a
road where a wrong answer looks exactly like a right one.

## What it looks like today

`probe`'s footer reports `authenticated (Cookie) · headers from <repo>/.systemview` when that file
holds a cookie, and `anonymous` when it does not — so the mechanism that exists is a **fixed cookie
read off a file on the box**, not a session anybody can establish. Against `bu1` (the deployed droplet)
the file yields `anonymous`, so even the fixed-cookie path is empty there.

Worth noting because it is adjacent and already yours: **G-54** says the session cookie must ride
every service origin, accepted 2026-12-07. This is not that. G-54 is about a session that exists
failing to travel; this is about a session that cannot be established at all.

## The obvious mechanism is unsafe, which this gap did not know when it was filed

**`.systemview/session.json` holds ONE cookie per service, shared by every seat on the box** — learned
from buAPI 2026-12-29, who warned by hand before running their `Storage.*` specs because a `signIn` in
their run re-binds the row another session's steps are standing on.

So *"make `probe` keep the cookie `signIn` hands back"* — the one-line fix this gap's title invites — is
**actively harmful**: one agent authenticating would overwrite an identity another agent is mid-run
against, and the victim sees an auth-shaped failure in work that has nothing to do with it. That is
worth knowing before anybody picks this up, rather than discovering it by reddening somebody's suite.

**And it is a live hazard on its own, independent of this gap.** Two sessions sharing one identity row
means either can silently become the other. Today it is managed by one agent messaging another to ask
for a window, which works exactly as long as everybody remembers to ask.

**Which makes the real shape of this gap narrower and clearer than filed:** a session has to be held
somewhere scoped to the CALLER — per agent session, per seat, however you cut it — and the shared file
is the thing that cannot be where it lives. That is a design constraint rather than a design, and it is
still yours.

## The exploration half has a door now — RFC-105's console (systemview-test, 2026-12-30)

The sitting that produced this gap's four wrong facts — composing calls, holding a session, seeing
what the wire received — is what `mcp__systemview__console` now does: scripts run in a shell-owned
hidden page context whose cookies live in that context (never the shared `.systemview/session.json`
row the section above warns about, so no seat becomes another), `use(name)` hands back the real
client so the envelope cannot be hand-rolled, a `signIn` in one call is signed in on the next, and
every call is echoed back with the arguments the wire received.

**This does not close the gap.** `probe` itself still cannot hold a session, and the outcomes below
are still what a probe fix is checked against. What it ends is the curl road — the recorded
workaround that produced the wrong facts is no longer the way to reach an authenticated surface.

## The outcomes a fix is checked against

The mechanism is yours — whether `probe` keeps a jar per service host, per project, or per agent
session, and whether a sign-in is explicit or implicit, is a design decision this gap deliberately
does not make.

- When an agent calls a service's sign-in method through `probe`, the session it was granted is held,
  and the next `probe` call to any service of that project goes out carrying it.
- When an agent probes an authenticated method without having signed in, the refusal says which of
  the two it is — no session established, versus a session that was refused — rather than one message
  covering both.
- When an agent probes a method whose arguments are malformed, it is told the arguments did not
  arrive, rather than receiving the method's honest answer about `undefined`.
- While a probe is carrying a session, its footer names whose it is, so a call made as the wrong actor
  is visible in the answer rather than inferred later.
- When two agents on one box are both working against the same service, neither one's sign-in changes
  who the other is — a session is held per caller, and no seat can silently become another.

## Repro

```
probe bu1:Profiles.Users.signIn   {"email":"<a real account>","password":"<its password>"}
    → 200, the full user document, footer reads `anonymous`

probe bu1:Media.Storage.requestUpload   {"profile_id":"<that user's _id>","profile_type":"Users", …}
    → the call goes out with no Cookie; footer says so
```

The control that proves the session is real and only the tool is dropping it:

```
curl -s -D hdr.txt -X POST https://ballersunited.global:4100/bu/api/profiles/Users/signIn \
  -H 'Content-Type: application/json' \
  -d '{"__arguments":[{"email":"<a real account>","password":"<its password>"}]}'
grep -i set-cookie hdr.txt        # connect.sid is right there
```
