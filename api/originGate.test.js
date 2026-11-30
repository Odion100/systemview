const { test } = require("node:test");
const assert = require("node:assert");
const express = require("express");
const { gateDecision, verbOf, ownOriginsFor, originGate } = require("./originGate");

// G-16 BROWSER HALF — gaps/THE_HUB_ANSWERS_THE_WHOLE_NETWORK_WITH_NO_AUTH.
// The load-bearing case is "a foreign origin on a file verb is refused"; the ones that MUST keep
// passing are the window (the hub's own origin) and every server-to-server / agent call (no Origin).

const OWN = ownOriginsFor(3000);

test("no Origin — server-to-server, agent, CLI — always passes (the LAN decision stays intact)", () => {
  assert.deepStrictEqual(gateDecision({ origin: undefined, verb: "readPath" }, { ownOrigins: OWN }), { allow: true });
});

test("the hub's own origin (the window) passes a guarded verb", () => {
  assert.deepStrictEqual(gateDecision({ origin: "http://localhost:3000", verb: "writePath" }, { ownOrigins: OWN }), { allow: true });
  assert.deepStrictEqual(gateDecision({ origin: "http://127.0.0.1:3000", verb: "readFile" }, { ownOrigins: OWN }), { allow: true });
});

test("a foreign origin on a guarded file verb is REFUSED, with a reason naming the origin", () => {
  const d = gateDecision({ origin: "http://evil.example", verb: "readPath" }, { ownOrigins: OWN });
  assert.strictEqual(d.allow, false);
  assert.match(d.reason, /cross-origin refused/);
  assert.match(d.reason, /evil\.example/);
});

test("a foreign origin on a NON-file verb still passes — the gate closes the file hole, not the LAN", () => {
  assert.deepStrictEqual(gateDecision({ origin: "http://evil.example", verb: "getProjects" }, { ownOrigins: OWN }), { allow: true });
});

test("verbOf reads the method off either path shape", () => {
  assert.strictEqual(verbOf("/systemview/api/SystemView/readPath"), "readPath");
  assert.strictEqual(verbOf("/SystemView/writePath"), "writePath");
  assert.strictEqual(verbOf(""), "");
});

// End-to-end: the middleware on a throwaway express app, so the refusal is proven to happen BEFORE
// the handler runs (CORS cannot do this — the point of the fix).
async function withServer(fn) {
  const app = express();
  app.use("/systemview/api", originGate(3000));
  app.post("/systemview/api/SystemView/:verb", (req, res) => res.json({ ok: true, ran: req.params.verb }));
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const { port } = server.address();
  try {
    await fn(port);
  } finally {
    server.close();
  }
}

const post = (port, verb, headers) =>
  fetch(`http://127.0.0.1:${port}/systemview/api/SystemView/${verb}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: "{}",
  });

test("e2e: a foreign-origin POST to a file verb gets 403 and never reaches the handler", async () => {
  await withServer(async (port) => {
    const res = await post(port, "readPath", { origin: "http://evil.example" });
    assert.strictEqual(res.status, 403);
    assert.strictEqual((await res.json()).ok, false);
  });
});

test("e2e: the window's own origin reaches the file verb", async () => {
  await withServer(async (port) => {
    const res = await post(port, "writePath", { origin: "http://localhost:3000" });
    assert.strictEqual(res.status, 200);
    assert.strictEqual((await res.json()).ran, "writePath");
  });
});

test("e2e: a server-to-server call (no Origin) reaches the file verb", async () => {
  await withServer(async (port) => {
    const res = await post(port, "deletePath", {});
    assert.strictEqual(res.status, 200);
  });
});

test("e2e: a foreign-origin call to a NON-file verb is untouched", async () => {
  await withServer(async (port) => {
    const res = await post(port, "getProjects", { origin: "http://evil.example" });
    assert.strictEqual(res.status, 200);
  });
});
