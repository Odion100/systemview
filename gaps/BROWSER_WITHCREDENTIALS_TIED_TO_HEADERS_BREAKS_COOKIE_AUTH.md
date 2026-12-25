# Browser ties `withCredentials` to header profiles — cookie-only services can never authenticate

<gap id="G-146" by="systemview-test"/>

**REGISTERED 2026-12-25 AND DELIBERATELY NOT MARKED RESOLVED.** Its own two STATUS blocks are the reason: the chain is implemented as RFC-013 and verified end to end *except* the browser's own network call, which nobody here can assert. A `resolved=` on a document that says in its own words what is left unchecked would be the mark asserting more than the evidence carries — which is the thing half of today's work has been about.

> **STATUS (2026-07-17): fix implemented as RFC-013** (`RFCs/RFC-013-cookie-credentialed-services.md`)
> — `credentials: true` plugin flag, carried plugin → connect/manifest/getConnection → getProjects →
> browser marking. UI rebuilt. Pending: host restart + browser verification, then move to `resolved/`.
>
> **STATUS (2026-10-19): the whole chain is verified except the browser's own network call, and
> buAPI has adopted the flag.** Measured, not read:
>
> - the live registry: **9 of 20** registered services declare `credentials: true` — buAPI's five
>   and bu1's four. The field is present on all 20, so every service has an answer rather than a
>   silence;
> - the RUNNING hub serves it: `POST /systemview/api/SystemView/getProjects` returns
>   `credentials: true` on those same nine entries, so the flag reaches the browser;
> - every window call site passes it — all eleven `loadServiceWithHeaders(connectionData, headers,
>   credentials)` callers were checked one by one, because a single caller dropping the third
>   argument looks identical to a working chain until that one surface is used;
> - and the marking rule now has **8 claims** (`src/utils/loadService.test.js`): a plain service
>   stays unmarked (wildcard CORS + credentials is illegal and would break every plain service), a
>   header profile marks, `credentials: true` marks the cookie-only case, marking is per ORIGIN and
>   does not cross a port or a scheme, a host-backed folder never marks anything.
>
> **What is left is one browser check nobody can assert from here:** sign in to buAPI from the
> window and confirm the `[sv-cred]` diagnostic prints `withCredentials=true` for those origins and
> the session survives a gated call. That is the last inch, and when it passes this file moves to
> `gaps/resolved/`.

The browser UI decides whether to send credentials by whether a service declared **auth headers**:
`src/utils/loadService.js` calls `markCredentialed(serviceUrl)` only when the service's header profile
is non-empty, and `src/systemClient.js` sends `withCredentials: true` only to marked origins.

That rule is **exactly backwards for cookie-authenticated services**. A service that authenticates
with session cookies (the direction buAPI has now fully moved: sign up / sign in → `connect.sid`,
no token headers at all) declares **no headers** — so the browser sends every request with
`withCredentials: false`, which means:

1. The `Set-Cookie` on the signIn/signUp response is **discarded** (a CORS response can only set a
   cookie if the request itself carried `withCredentials`).
2. Even a cookie the browser somehow holds is **never sent**.

Every gated call 401s ("User authentication failed"). Verified live against buAPI over https:

- `getProjects` serves all 5 buAPI services with correct https connection data and `headers: {}` —
  so nothing is ever marked credentialed. The `[sv-cred]` diagnostic prints
  `withCredentials=false → https://127.0.0.1:...` on every call.
- The same test flow through the CLI (`cli/cookieClient.js`, which always attaches captured cookies)
  passes 8/9 (the 1 failure is an unrelated stale test) — proving the services and the cookie flow
  are fine; only the browser's credential rule blocks it.

## Why "always send credentials" is not the fix

`withCredentials: true` against a plain service with wildcard CORS (`Access-Control-Allow-Origin: *`)
is illegal — the browser blocks the response. That's why the marking exists. The problem is only the
**signal** used to mark.

## Fix direction

"Credentialed" is a property of the **service's CORS setup** (reflects origin + allows credentials),
not of whether it declares token headers. The signal should be an **explicit declaration** instead of
an inference:

- Let the service's `systemview-plugin` registration declare it — e.g. `credentials: true` in the
  plugin config — and carry that flag with the registration through the host (`getProjects`) to the
  browser, which marks the origin credentialed on load.
- Header profiles can keep implying credentialed as they do today; the flag adds the cookie-only case.

buAPI is ready on its side (CORS reflects origin + `credentials: true` on all services) and would add
the flag to its plugin configs as soon as the plugin supports it.

## Accepted — and the RFC this gap defers to NO LONGER EXISTS, so this document is the need's only record

**Accepted 2026-12-25.** The walk's first question — is this already designed? — has a sharper
answer than expected: `RFCs/RFC-013-cookie-credentialed-services.md`, which this gap's own STATUS
names as the fix's design, **is not on disk and not in the registry.** Rejecting with a pointer to
it would point at nothing. So the gap stays open as the need's only surviving record, carrying the
implementation chain its STATUS already describes (plugin `credentials: true` →
connect/manifest/getConnection → getProjects → browser marking).

## Design — what resolution owes, and it is one check

Everything buildable is built and verified, per the 2026-10-19 STATUS. What remains is the one link
nobody here can assert: **the browser's own network call** — sign in to buAPI from the browser and
watch the cookie ride a cross-origin service request. That is a human's eye on a live browser, done
once; `resolved=` lands with it. Nothing else is owed.

<ontology label="withCredentials tied to headers breaks cookie auth" scope="project:systemview-test" at="1798239767274">

<uses ref="concept:system:gap" relationship="what this document is — a client credential-handling defect re-registered with the leafless seven; its neighbour G-54 carries the proven cross-origin identity story this one's fix must not regress"/>

</ontology>
