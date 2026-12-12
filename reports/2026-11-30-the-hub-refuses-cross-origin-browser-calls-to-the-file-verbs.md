<report id="The hub refuses cross-origin browser calls to the file verbs" as="account" retain="30d"/>

<glance>
- **agent** — systemview-test
- **run** — `job:proactive-development`
- **agenda** — G-16 browser half: any web page he visits could read/write/delete arbitrary files via the hub
- **new features** — none
- **fixes** — the hub now refuses a cross-origin browser call to its file verbs (`readPath`/`writePath`/`deletePath`/`listPath`/`readFile`/`writeFile`/`deleteFile`/`listFiles`/`searchFiles`) before the method runs
- **corrections** — the gap blamed `text/plain`; measurement showed a `text/plain` body is never parsed, so the real vector is `application/json` + a passing preflight
- **decisions** — an Origin gate that **refuses execution** (CORS can't — the method runs regardless); no SystemLynx CORS change; his LAN-unauthenticated decision and the window both stay intact; the LAN half stays the connect arc's
- **live** — committed `40b1c42e`; **rides the next hub restart** (an `api/` change — no bundle, no press)
- **checked** — `originGate` 9 · hub 473 — green; the hole reproduced live against the running hub before the fix
</glance>

## Terms

- **the file verbs** — the hub's `SystemView` methods that read/write/enumerate/delete the disk: the machine doors (`readPath` etc., arbitrary absolute paths) and the project file ops (`readFile` etc.)
- **CORS-simple request** — a browser POST (`text/plain`, no custom headers) that needs no preflight `OPTIONS`; anything else preflights first
- **the Origin header** — sent by a browser on a cross-origin (and same-origin POST) request; a server-to-server call does not send one

## The answer

A web page on his machine could read, write or delete any file through the hub. It can't anymore — the hub refuses a file-verb call that carries a foreign browser `Origin`, before the method runs. The fix arms on the next hub restart.

## What was actually open (measured against the running hub)

| probe | result |
|---|---|
| `application/json` POST, `Origin: http://evil.example`, `readPath /etc/hosts` | **`ok:true`, the file's bytes** |
| preflight `OPTIONS` for it | **200** · `Access-Control-Allow-Origin: *` · methods `GET,POST,PUT,DELETE` · `content-type` allowed |
| `text/plain` POST (CORS-simple), same body | **`ok:false`** — the body is never parsed, so no path arrives |

So the preflight passes and a foreign page gets the file. The gap's claim that `text/plain` was the vector was wrong — it's `application/json`, which preflights, and the preflight is what lets it through. **CORS cannot fix this**: the header only controls whether the page may *read* the reply, and the server runs the method either way — a write would land even with the answer blocked.

## The fix

`api/originGate.js` — a hub middleware on the API route, before the method routes. The decision is a pure function:

- **no `Origin`** (server-to-server, agents, the CLI) → **allow** — his LAN-unauthenticated architecture and every agent call are untouched;
- **the hub's own origin** (`http://localhost:3000` / `127.0.0.1:3000`, the window) → **allow**;
- **any other origin on a file verb** → **403, before the method runs.**

A foreign page is the one caller this closes — exactly the browser half his 2026-11-10 ruling left open as "not arc-shaped." The LAN half stays the arc's.

<commit sha="40b1c42e"/>

## Walk it yourself

<file>~/Systemly/systemview/api/originGate.js</file>

- [ ] `git show 40b1c42e` — the gate, its wiring in `api/index.js`, and the 9-check suite.
- [ ] It is an `api/` change, so it **rides the next hub restart** — no press arms it. After the restart, re-run the repro and the file verb is refused:

<cmd>
curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:3000/systemview/api/SystemView/readPath -H 'content-type: application/json' -H 'Origin: http://evil.example' -d '{"__arguments":[{"path":"/etc/hosts"}]}'
</cmd>

- [ ] It should print `403` after the restart (it returns the file today). The window's own file viewer keeps working — it calls from `localhost:3000`, which the gate allows.

## Where the tests stand

| check | where | result |
|---|---|---|
| `api/originGate.test.js` (pure decision + end-to-end through express) | node `--test` | 9 green — foreign-origin file verb 403s before the handler; window, no-Origin, and foreign non-file verb all pass |
| `yarn test:api` (full hub, which loads `index.js`) | node | 473 green |

## What I could NOT verify

- **Not verified live after arming** — an `api/` change takes effect on a hub restart, and I did not restart his running hub (that is his to do; restarting under his live session is the kind of taking this job avoids). The *pre-fix* hole is verified live (the table above, against the running hub); the *post-fix* refusal is verified by the suite and by the end-to-end express test, and will be live after the restart. The `:::cmd` above is the one-line confirmation for then.
- **Scope is the file verbs only.** Non-file verbs (`getProjects`, stats, etc.) remain reachable cross-origin, deliberately — they carry no arbitrary-FS power and his LAN decision tolerates them. The terminal verbs were already gated per-session.
- **The LAN half is untouched** and remains the connect arc's, by his ruling. This closes only the same-machine browser vector.
