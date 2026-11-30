// THE BROWSER GATE — gaps/THE_HUB_ANSWERS_THE_WHOLE_NETWORK_WITH_NO_AUTH, G-16's browser half.
//
// Measured 2026-11-30 against the running hub: a cross-origin `application/json` POST to
// `SystemView.readPath` with `Origin: http://evil.example` returned `/etc/hosts` — `ok:true`,
// the file's bytes — the preflight passed (200, `Access-Control-Allow-Origin: *`,
// `Access-Control-Allow-Headers: …content-type…`), so ANY web page he visits can read, write or
// delete arbitrary files through the hub. (The gap blamed `text/plain`; measurement corrected that —
// a `text/plain` body is never parsed into args, so the real vector is `application/json`, which
// preflights, and the preflight is what passes.)
//
// CORS CANNOT FIX THIS. The response header only governs whether the page may READ the reply; the
// server runs the method either way, so a write or delete lands even when the browser blocks the
// answer. The gate has to REFUSE the request, not tidy its headers.
//
// WHY AN ORIGIN GATE IS THE RIGHT SHAPE, AND LEAVES HIS LAN DECISION INTACT. His ruling on this gap
// (2026-11-10): "let's run with the whole local network being unauthenticated — network position is
// not a trust boundary," with identity on a service call carried by the connect arc. That half is
// server-to-server, and a server-to-server call carries NO `Origin` header. Only a BROWSER sends
// one. So the rule is: no Origin → allow (the LAN architecture he chose, and every agent/CLI call);
// the hub's OWN origin → allow (the window itself, served from the same host:port); any OTHER origin
// hitting a file verb → refuse. A foreign page is the one caller this closes, which is exactly the
// browser half he left open as "not arc-shaped."

// The file-touching verbs on the SystemView module — the ones that read, write, enumerate or delete
// the disk. A foreign page has no business calling any of them. The terminal verbs are not here:
// they already carry their own per-session grant (api/terminalGrants.js).
const GUARDED_VERBS = new Set([
  "readPath",
  "writePath",
  "deletePath",
  "listPath",
  "readFile",
  "writeFile",
  "deleteFile",
  "listFiles",
  "searchFiles",
]);

// THE DECISION, PURE so it can be proven without a running hub. `origin` is the request's `Origin`
// header (undefined for server-to-server), `verb` the last path segment (the method name), and
// `ownOrigins` the hub's own origins (the window). Returns { allow } or { allow:false, reason }.
function gateDecision({ origin, verb } = {}, { ownOrigins } = {}) {
  if (!origin) return { allow: true }; // not a browser page — a server, an agent, the CLI
  if (ownOrigins && ownOrigins.has(origin)) return { allow: true }; // the window, same-origin
  if (GUARDED_VERBS.has(verb)) {
    return {
      allow: false,
      reason: `cross-origin refused: ${verb} is same-origin only — a page at ${origin} may not reach the hub's file verbs (G-16 browser half)`,
    };
  }
  return { allow: true }; // a foreign origin on a non-file verb is left as it was (his LAN decision)
}

// The last non-empty path segment is the method name. `/systemview/api/SystemView/readPath` → readPath;
// mounted under the API route, Express gives `/SystemView/readPath`, so the rule is the same either way.
const verbOf = (p) =>
  String(p || "")
    .split("/")
    .filter(Boolean)
    .pop() || "";

// The hub's own origins, from the port it serves on — the window is served from the same host:port.
const ownOriginsFor = (port) => new Set([`http://localhost:${port}`, `http://127.0.0.1:${port}`]);

// The Express middleware. Mount it on the API route BEFORE the service's own method routes, so a
// refusal happens before the method runs.
function originGate(port) {
  const ownOrigins = ownOriginsFor(port);
  return (req, res, next) => {
    const decision = gateDecision({ origin: req.headers && req.headers.origin, verb: verbOf(req.path) }, { ownOrigins });
    if (decision.allow) return next();
    res.status(403).json({ ok: false, error: decision.reason });
  };
}

module.exports = { originGate, gateDecision, verbOf, ownOriginsFor, GUARDED_VERBS };
