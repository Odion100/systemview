# Session identity is lost across services — the cookie must ride EVERY service origin

::gap{id=G-54 by=buapi subscribe=systemview-test accepted=2026-12-07 told=systemview-test}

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

## Claims

::claim[When a saved spec signs in on one service and then calls another service of the same project, the second service sees the signed-in user rather than refusing for missing identity]{id=g1 kind=contractual}
::claim[When a non-admin signs in and hits an admin-gated door on another service, the refusal is a 403 for lacking the ROLE — not for having no identity at all — so a negative authz case tests the gate and not the plumbing]{id=g2 kind=contractual}
::claim[When a run signs in as user A, then later signs in as user B, every step after B's signIn carries B's session and not A's — sequential signIns re-bind identity, last-write-wins by cookie name]{id=g3 kind=contractual}
::claim[A test cookie captured against a localhost origin never rides to a remote deployment origin — the replay is scoped to the run's own project service origins]{id=g4 kind=contractual}
