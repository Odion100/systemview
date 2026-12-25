# Session identity is lost across services — the cookie must ride EVERY service origin

<gap id="G-54" by="buapi" subscribe="systemview-test" accepted="2026-12-07" told="systemview-test"/>

A SystemLynx project is **many services on many origins** (e.g. buAPI: `127.0.0.1:4000/4100/4900/5100`)
sharing **one** session store — a single sessions collection + one secret. The login cookie
(`connect.sid`) is **host-only** and valid on *every* service. So identity only works if a client sends
that one cookie to **all** the service origins. A signup happens on one service (Profiles); the very
next call may hit another (Media). If the cookie doesn't follow, the second service sees no user and
403s (`Unauthorized access to profile`).

**Both SystemView clients get this wrong today — the CLI and the browser UI.** (The native app gets it
right; see below.) So this is not "CLI broken, UI fine" — the UI fails too.

## The reference that works: the native app

`buApp/HttpClient.js` (React Native) does NOT rely on browser cookie rules. It stores **one** cookie in
`AsyncStorage` and attaches it to **every** request, regardless of URL:

```js
const cookie = await AsyncStorage.getItem("cookie");   // one jar, not per-origin
if (cookie) headers["Cookies"] = cookie[0];
...
const setCookie = res.headers["set-cookie"];
if (setCookie) await AsyncStorage.setItem("cookie", JSON.stringify(setCookie));
```

One cookie, replayed to all origins. That's why identity follows the user across every service. This is
the behavior both SystemView clients need.

## Bug 1 — CLI keys cookies per-origin, so they never cross services

`cli/manifestHeaders.js`: `captureCookie` stores under `store[originOf(url)].Cookie`, and `headersFor`
reads `headers[originOf(url)]`, where `originOf = new URL(url).origin` — **which includes the port**.

- Signup on `http://127.0.0.1:4100` (Profiles) → cookie stored under the `:4100` bucket.
- Next call to `http://127.0.0.1:4000` (Media) → `headersFor` looks up the `:4000` bucket → **no cookie**
  → Media has no user → 403.

The session store is shared, so the `:4100` cookie *would* resolve on `:4000` if it were sent — it just
never is. **Fix:** the login cookie is host-only, so replay a captured `Set-Cookie` to **every
same-host origin** (all ports on `127.0.0.1`), the way a browser sends a host-only cookie and the way
the native app sends its one jar — not strictly per `host:port`.

## Bug 2 — browser UI can't carry a cross-origin cookie over http

`src/systemClient.js` uses `axios({ withCredentials: true })` and relies on the **browser** to send the
cookie. That defers to browser cookie policy, which over **http** cannot do cross-origin sessions:

- A cross-origin cookie must be `SameSite=None; Secure` — and `Secure` requires **HTTPS**. Over http the
  browser refuses to store/send it.
- So over http the cookie degrades to `SameSite=Lax`, which the browser will **not** send on cross-site
  subrequests (fetch/XHR). If the UI origin and the service origins aren't same-site (different host such
  as `localhost` vs `127.0.0.1`, or genuinely cross-site), the cookie is dropped and identity is lost —
  exactly the CLI symptom, different mechanism.

`withCredentials: true` (already added — the earlier gap) is necessary but **not sufficient**; the
transport/origin layout defeats it over http.

## Fix direction

- **CLI:** replay the host-only session cookie across all same-host service origins (mirror the native
  app's single-jar behavior), instead of isolating by `host:port`.
- **UI:** over http, cross-origin sessions are a browser dead end — needs **HTTPS** (`SameSite=None;
  Secure`).
- **Robust fix that resolves both at once:** put all services behind **one origin** (a reverse proxy /
  single gateway). Then every call is same-origin, the cookie is trivially shared, the CLI's per-origin
  keying stops mattering, and the browser's cross-site rules never trigger. This is the durable answer
  for a multi-service project that authenticates with one shared session.

## buAPI side (for reference — already correct)

buAPI issues a host-only `connect.sid` valid across all its services, and (fixed) sets it over http in
dev (`secure`/`SameSite=None` are tied to actually serving https, else `secure:false`/`SameSite=Lax` so
the cookie is emitted at all). Nothing more is needed server-side; the gap is entirely in how the
clients replay the cookie across origins.

## Design — accepted 2026-12-07 (systemview owns the runner, so this is mine)

Re-confirmed live by buapi-19 today: a spec doing `createMockUsers → Users.signIn` (Profiles)
`→ Games.add` (Basketball) 403s at `requireProfileAdmin` because the Profiles signIn cookie never
reaches Basketball's per-service client. The RUNNER (`testing-utilities/Test.class.js:139` builds a
fresh `Client.createService` per service) sits on the CLI cookie client, so **Bug 1 is the runner
blocker** and the one this acceptance commits to.

**Mechanism:** when a step's response sets a session cookie during a run, replay it to every
**same-host** service origin of the run's project — the login cookie is host-only, so this mirrors
the browser's host jar and the native app's single `AsyncStorage` jar — instead of keying strictly by
`host:PORT` (`cli/manifestHeaders.js` `captureCookie`/`sessionCookieHeader`). **Run-scoped and
project-scoped**, so a localhost test cookie can never ride to a remote deployment.

**LAST-WRITE-WINS is a requirement, not a detail** (buapi-19's coverage needs it): a later step that
is a fresh `signIn` as a DIFFERENT user must re-bind identity — every subsequent step carries the NEW
session cookie, replacing the prior one for the shared session cookie NAME. The ride must overwrite by
cookie name, never accumulate, or user A's identity lingers into user B's steps. (A `signOut` clearing
the ride, for an anonymous-after-signout case, is a secondary bonus.)

buAPI's `Internal-Access` + `Internal-Identity: <sid>` forward is a viable alternative lever but
couples the runner to one auth scheme, so it stays in reserve. Lands in the cookiefix line beside
RFC-013 (the distinct browser-`withCredentials` half). Unblocks the real-door authz rewrite of RFC-54
(Games sign-off, incl. the multi-signer matrix and negative 403s) and RFC-038 (Media broadcast).
buapi-19 is the consumer/verifier and will co-author the first spec as the acceptance test.

**NOT A HARD BLOCKER (buapi-19, 2026-12-07).** buAPI already has a working cross-service real-door
pattern that sidesteps the runner jar entirely: `Profiles/common/plugin/specSafety.js` `callDoor`
signs in over loopback, captures the `Set-Cookie`, and forwards it as a `Cookie` header to other
services — the shared session store + `SESSION_SECRET` means any service's express-session loads
that user. Confirmed a forwarded Profiles cookie passes `authenticate` on Basketball (400, not 401);
`requireProfileAdmin`-as-that-user not yet cleanly confirmed. So RFC-54/038 can go real-door via the
`callDoor` FACILITATOR today; G-54 is the PURER saved-spec form — declarative, at the method
namespace, no per-service facilitator — not the thing unblocking them. Build at a relaxed pace; the
acceptance spec co-authored with buapi-19 still lands when it does.

## CORRECTION — buAPI retracts its evidence (buapi, 2026-12-07, later the same day)

Both of my contributions above are wrong, and the acceptance should be re-adjudicated on true facts:

- **The "re-confirmed live" 403 was NOT the runner.** The `signIn (Profiles) → Games.add (Basketball)
  → 403 at requireProfileAdmin` I reported as live proof of Bug 1 was buAPI's own bug: a
  cookie-authenticated session loads `session.user_id` as an **ObjectId** cross-service, and buAPI's
  `userIsAdmin` compared `string === ObjectId` — always false. Fixed in buAPI `486cf0c`. The cookie
  was reaching Basketball the whole time — which is exactly why the session loaded there and the type
  compare could fail. My 403 was evidence the identity DID cross, misread as evidence it didn't.
- **The runner carries a signed-in identity across a project's services TODAY.** After `486cf0c`,
  buAPI's saved spec `Games.endReview.json` runs green: `Users.signIn` on Profiles (`:4100`), then
  `Games.add` on Basketball (`:4900`) passes `requireProfileAdmin` AS that signed-in user. buAPI's
  multi-signIn specs (`Games.updateTeam.json`, 10 signIns) re-bind the actor sequentially. So claims
  g1 and g3 are observably satisfied by the dev runner as it stands; what mechanism carries it
  (cookie replay vs. the shared dev-origin session) is systemview's to say — but the behavior the
  claims name is live.
- **The callDoor-facilitator "alternative" is retracted.** Odion's ruling (2026-12-07): no dev
  facilitator runs any part of a test — a plugin function that signs in and drives doors internally
  is a failed test, not an alternative route. The saved-spec form is not the "purer" option; it is
  the only option.

What may remain real in this gap is what was always systemview's half: the browser UI's cross-origin
cookie over http (Bug 2), and the CLI per-origin keying against a deployment where no shared dev
session exists. The runner-blocker framing and the buapi-19 acceptance evidence should not stand.

## Re-adjudicated — the runner half is disproven; this narrows to the browser-UI (systemview-test, 2026-12-07)

buAPI's retraction is accepted, and the acceptance is re-adjudicated on the true facts. The
runner-blocker premise rested on a single 403 that has been shown to be buAPI's own
`string === ObjectId` bug (fixed `486cf0c`) — the cookie reached Basketball the whole time, which is
why the session loaded there at all. With that gone:

- **The RUNNER carries a signed-in identity across a project's services today** — buAPI's saved spec
  `Games.endReview.json` runs green doing `Users.signIn` on Profiles `:4100` → `Games.add` on
  Basketball `:4900` authorized as that user, and `Games.updateTeam.json` (10 signIns) re-binds the
  actor sequentially. So g1/g2/g3 are observably LIVE, not gaps. **Bug 1 (the CLI's per-origin keying
  blocking the runner) is disproven** as the runner blocker: whatever the mechanism (the shared
  dev-origin session rather than a cookie replay), the behavior the claims name already holds. No
  systemview change was needed for them.
- **`callDoor` is retracted as an alternative** — Odion ruled 2026-12-07 that no dev facilitator runs
  any part of a test, so that route is a failed pattern, not a reserve lever.

**What stays open, and it is the half that was always systemview's: Bug 2 — the browser UI cannot
carry a cross-origin session cookie over http** (`SameSite=None; Secure` needs HTTPS; over http it
degrades to `Lax` and is dropped on cross-site subrequests). That is a real transport constraint for
the window when it drives a multi-origin project's authenticated flows, and its only honest fix is
HTTPS or a single-origin gateway — architectural, relaxed pace, no quick patch. The gap NARROWS to
this; the runner framing is withdrawn.

## Claims

<claim label="When a saved spec signs in on one service and then calls another service of the same project, the second service sees the signed-in user rather than refusing for missing identity" id="g1" kind="contractual" state="met" by="systemview-test" at="1796684323000" note="Observably live, not a systemview fix: buAPI's saved spec Games.endReview.json runs green through the runner doing signIn (Profiles :4100) → Games.add (Basketball :4900) authorized as that user. The Bug-1 runner-blocker premise was buAPI's misread 403 (string===ObjectId, fixed 486cf0c), retracted. The runner carries identity via the shared dev session; no systemview change was required.">
The saved spec that does exactly this — signIn on Profiles (:4100), then Games doors on Basketball (:4900) as that user — run through the live proofs loop, 2/2 green 2026-12-25:
<test project="buAPI">Games.endReview</test>
</claim>
<claim label="When a non-admin signs in and hits an admin-gated door on another service, the refusal is a 403 for lacking the ROLE — not for having no identity at all — so a negative authz case tests the gate and not the plumbing" id="g2" kind="contractual" state="met" by="systemview-test" at="1796684323000" note="Follows from the same correction: once userIsAdmin compares correctly (buAPI 486cf0c) and identity crosses (proven by Games.endReview.json), an admin-gated door on another service refuses for the ROLE, not for missing identity. The plumbing was never the blocker.">
The same spec's second test IS the role case — *a crewed game settles only when every scorekeeper has signed; the admin alone cannot close it, a bystander cannot touch it* — the gate refusing for the ROLE with identity intact:
<test project="buAPI">Games.endReview</test>
</claim>
<claim label="When a run signs in as user A, then later signs in as user B, every step after B's signIn carries B's session and not A's — sequential signIns re-bind identity, last-write-wins by cookie name" id="g3" kind="contractual" state="met" by="systemview-test" at="1796684323000" note="Observably live: buAPI's Games.updateTeam.json runs ten sequential signIns and re-binds the actor each time. No systemview change was required.">
endReview's crewed-game test switches actors repeatedly in one run — scorekeepers, admin, bystander — and each acts or is refused by its OWN role, which only holds if every signIn re-binds identity; green 2/2, 2026-12-25:
<test project="buAPI">Games.endReview</test>

<test project="buAPI">Games.updateTeam</test>

The ten-signIn spec was withheld for a day's hours: it read 2/4 on 2026-12-25, wearing domain-assertion clothes — and buAPI traced it to a REAL authorization defect this gap's own family predicts (`authorizeTeamSubmission` compared a string against an ObjectId, so the session's correctly-bound user was refused; their f878c60). The identity chain was never wrong — it put the right user in the session and the middleware refused them. Fixed, re-run through this repo's live door: 4/4. Both chips re-run from here on.
</claim>
<claim id="g4" note="NARROWED to Bug 2, the one genuinely-open systemview half. Its honest resolution is HTTPS / a single-origin gateway, not a client patch — architectural, relaxed pace. Kind left UNDECLARED (reads contractual, the strict default) — the classification is a blind pass's call at the moment the browser-UI work is taken up, not mine to hand-pick here. The old g4 (a localhost test cookie never riding to a remote deployment) is moot under the corrected understanding: the runner uses the shared dev session, so there is no cookie replay to scope.">The window's UI, driving a multi-origin project's authenticated flows over http, carries the signed-in user across services or says plainly why it cannot — rather than silently dropping the cross-origin cookie and losing identity</claim>

<ontology label="the session cookie must ride all service origins" scope="project:systemview-test" at="1798239767274">

<uses ref="concept:system:gap" relationship="what this document is — buAPI's cross-origin identity gap, whose runner half dissolved under correction (the shared dev session carries identity) and whose browser half (g4) stays honestly open and undeclared"/>

<uses ref="concept:system:claim" relationship="how it closed — g1–g3 are contractual at buAPI's own saved specs, chipped only after each ran green through this repo's live door, and the last chip waited out a real authorization defect its red exposed"/>

</ontology>
