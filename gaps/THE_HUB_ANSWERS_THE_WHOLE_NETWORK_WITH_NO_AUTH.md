<gap id="G-16" from="arc planning research into what assumes one machine, 2026-11-10"/>

# The hub answers the whole local network, unauthenticated, including the machine door

**Measured on this machine, 2026-11-10, against the running hub.** Not read off the source and
reasoned about — called over the non-loopback address with `curl` and the content came back.

```
$ lsof -nP -iTCP -sTCP:LISTEN
node  93914  …  TCP *:3000 (LISTEN)        ← the hub, on every interface
$ ipconfig getifaddr en0
10.0.0.14

$ curl -X POST http://10.0.0.14:3000/systemview/api/SystemView/readPath \
    -H 'content-type: application/json' -H 'Origin: http://evil.example' \
    -d '{"__arguments":[{"path":"/etc/hosts"}]}'
{… "returnValue":{"ok":true,"path":"/etc/hosts","machine":true,"content":"## Host Database …"}}

$ curl -X POST http://10.0.0.14:3000/systemview/api/SystemView/writePath \
    -H 'content-type: application/json' \
    -d '{"__arguments":[{"path":"/tmp/sv-door-proof.txt","content":"…"}]}'
{… "returnValue":{"ok":true,"path":"/tmp/sv-door-proof.txt","machine":true}}
$ cat /tmp/sv-door-proof.txt     # it was there. removed again immediately.
```

`~/.autobot/projects.json` came back the same way, listing every project directory on the machine.

## Why it is open, in three parts that are each individually reasonable

1. **The bind takes no address.** `node_modules/systemlynx/systemlynx/ServerManager/ServerManager.js:116`
   is `httpServer.listen(port, …)` with no host argument, so Node binds `::`/`0.0.0.0`.
2. **`host` is cosmetic.** `api/index.js:225` sets `const host = "localhost"` and passes it at
   `api/index.js:3068-3072`, but SystemLynx uses that string **only to build the advertised URL**
   (`ServerManager.js:63`, `:87-91`). It never reaches `listen`. So the one line in this repo that
   looks like it binds loopback does not bind anything.
3. **CORS is `*` and nothing checks a caller.** `.../ServerManager/components/Server.js:48-57` sets
   `Access-Control-Allow-Origin: *` whenever the framework owns the express app — which it does,
   since `api/index.js:3068` passes no `customServer`. Socket.IO is `origin: "*"` at
   `ServerManager.js:69-75`. A grep of SystemLynx for `authoriz|authenticat|token|secret|signature`
   finds nothing in the request path.

## What is exposed

Every method on the hub — around ninety — to anybody who can route a packet to port 3000. The ones
that matter most:

- **`readPath` / `writePath` / `deletePath` / `listPath`** (`api/machineDoors.js:12-71`) — arbitrary
  absolute paths, `~` expanded, dotfiles included. Read is whatever the hub process can read; write
  needs only the parent directory to exist; delete unlinks a file or an empty directory.
- **`readFile` / `writeFile` / `deleteFile`** and the git verbs, over every project in
  `~/.autobot/projects.json`.
- **The terminal verbs** (`api/index.js:1960-2040`) — typing into detached `screen` sessions. These
  are the one place with a real gate (`api/terminalGrants.js:23`, "ABSENCE IS DENIAL"), and that gate
  is per-session, so it narrows this without closing it.

**The blast radius is the network he is on**, which on a laptop means coffee shops, hotels, and any
device already on his home wifi. Nothing about this requires a design decision to become a problem;
it is the current state.

## What this is NOT

It is not the cross-machine *address* bug (`serviceUrl` advertising `localhost`, so a remote client
dials back at itself). That one is separate, lives in SystemLynx, and is filed where it belongs.
These two are each other's mirror image and that is exactly why neither was noticed: **the hub is
reachable from the network but tells every client it is not, so nothing ever accidentally connected
from another machine and nobody found out it could.**

## HIS DECISION, 2026-11-10 — recorded, and it moves where this closes

His words: *"let's run with the whole local network being unauthenticated."* That is a decision
about ARCHITECTURE, not a dismissal of this gap: **network position is not a trust boundary**, so
the system is designed for an untrusted LAN and a caller is trusted for proving who it is. He also
ruled that this is **not a separate RFC** — it belongs inside the connect arc
(`meetings/2026-11-10-the-platform-connects.md` §7), because that arc has to put identity on a
service call anyway.

So option 1 below is no longer "the one I would do now" for the LAN half — that half is carried by
the arc, deliberately, with the gate arriving before the door widens.

**What his decision does NOT cover, and this gap stays open on it:** the browser half. The hub
accepts `content-type: text/plain`, which makes a POST a CORS-simple request needing no preflight,
and `Access-Control-Allow-Origin: *` lets the page read the answer. So any page in any browser on
this machine can read and write arbitrary files — **and a loopback bind does not fix that, because
the browser is already on localhost.** That is a same-machine exposure, live today, independent of
whether a second node ever exists. It is the one item here that is not arc-shaped.

## What resolves it — one of these, on the record

1. **Bind loopback and mean it.** Pass the address through to `listen` in SystemLynx so `host`
   stops being cosmetic, and the hub becomes genuinely local. Smallest change, closes it
   completely, and costs nothing today because nothing legitimately calls the hub from off-machine.
   **This is the one I would do now**, independent of any arc.
2. **Keep the wildcard bind and gate every method on identity.** This is the arc's work — see
   `meetings/2026-11-10-the-platform-connects.md` §6 — and it must not be the thing that closes
   *this*, because the arc is weeks and this is open now.
3. **Both, in that order.** Loopback today; the gate when a second node is a real thing, at which
   point the bind widens deliberately with authentication already standing.

The reason (1) is not merely a stopgap: a node that is reachable *before* it can say who is calling
is the wrong order to build this in. Closing it now means the arc widens the door on purpose, with
the lock already fitted.

---

## BROWSER HALF — measured again, corrected, and fixed 2026-11-30

Re-measured against the running hub, and the original diagnosis was half right:

| probe | result |
|---|---|
| `application/json` POST, `Origin: http://evil.example`, `readPath /etc/hosts` | **`ok:true`, the file's bytes** — unauthenticated, cross-origin |
| preflight `OPTIONS` for that request | **200**, `Access-Control-Allow-Origin: *`, `Allow-Methods: GET,POST,PUT,DELETE`, `Allow-Headers: …content-type…` |
| `text/plain` POST (CORS-simple) with the same body | **`ok:false`** — the body is never parsed into args, so no path arrives |

So the gap's "`text/plain` makes it a simple request that reads files" was wrong: a `text/plain` body
is not parsed, so a CORS-*simple* request cannot deliver a path. **The real vector is
`application/json`**, which is not simple and triggers a preflight — and the preflight *passes*
(`ACAO:*` + `content-type` allowed), so a foreign page reads, writes or deletes arbitrary files all
the same. The severity the gap claimed is real; only the mechanism was misread.

**And CORS cannot fix it** — the header governs only whether the page may *read* the reply; the
server runs the method either way, so a write or delete lands even when the answer is blocked. The
fix has to refuse the request.

**The fix — `api/originGate.js`, a hub middleware on the API route.** A browser sends an `Origin`;
server-to-server, agents and the CLI do not. So: **no `Origin` → allow** (your LAN-unauthenticated
decision, and every agent call, untouched), **the hub's own origin → allow** (the window), **any
other origin on a file verb → 403 before the method runs.** The guarded set is the file-touching
verbs (`readPath`/`writePath`/`deletePath`/`listPath`/`readFile`/`writeFile`/`deleteFile`/`listFiles`/
`searchFiles`); the terminal verbs already carry their own grant. This closes the browser half
*only* — it is orthogonal to the LAN half, which stays the arc's.

<commit sha="40b1c42e"/>

Proven by `api/originGate.test.js` (9 checks, incl. end-to-end through a throwaway express app:
foreign-origin file verb → 403 before the handler; window origin, no-Origin, and foreign-origin
non-file verb all pass). **Rides the next hub restart** (an `api/` change; no bundle, no press).

**`resolved=` stays unset:** the LAN half is the connect arc's, and the browser-half gate does not
take effect until the hub restarts — until then the measured hole above is still live.
