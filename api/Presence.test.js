const test = require("node:test");
const assert = require("node:assert");
const Presence = require("./Presence");

// THE TWO FAILURES THIS MODULE EXISTS FOR ARE OPPOSITES, and a test suite that only drives the
// happy path catches neither: a lease stuck on a dead holder (everyone muted forever — silence),
// and two holders at once (double voice). Both are asserted below, by holder COUNT rather than by
// walking the state, because "exactly one speaks" is the whole contract.

const one = (p, code) => p.state().find((l) => l.agentCode === code);

// THE HUB CONSTRUCTS THIS DIFFERENTLY FROM THE WAY THESE TESTS DO, AND THAT ASYMMETRY SHIPPED A
// DEAD LEASE. Every test below says `new Presence()`; `api/index.js` says `require("./Presence")()`.
// The factory assigned to `this` and returned nothing, so the tests got a working lease, production
// got `undefined`, and the hub mounted a module whose every method threw — route present, manifest
// listing all six methods, nothing logged. Only a live hub showed it.
//
// Exporting `hubMethods` had already removed the other half of this class (a test declaring its own
// lookalike of the registration). It could not remove this half, because the methods were shared
// and the CONSTRUCTION was not. So this is the assertion for the construction itself: both callers
// must get the same working thing, which makes "which one is right" a question with no answer.
test("both ways of constructing it give a working lease — the hub does not say `new`", () => {
  for (const [how, make] of [["Presence()", () => Presence()], ["new Presence()", () => new Presence()]]) {
    const p = make();
    assert.strictEqual(typeof p, "object", `${how} must hand back a lease, not undefined`);
    for (const fn of ["mount", "claim", "release", "heartbeat", "holder", "state", "sweep"])
      assert.strictEqual(typeof p[fn], "function", `${how} is missing ${fn}`);
    // and it actually works, rather than merely having the right shape
    p.mount("autobot", "one");
    p.mount("autobot", "two");
    p.claim("autobot", "two");
    assert.strictEqual(p.holder("autobot").holderInstanceId, "two", `${how} does not arbitrate`);
  }
});

test("constructing it never writes onto globalThis", () => {
  // The old shape put mount/claim/holder/state on the global object under a plain call — invisible,
  // and the reason the broken mount threw nothing at startup.
  for (const fn of ["mount", "claim", "release", "heartbeat", "holder", "state", "sweep"])
    delete globalThis[fn];
  Presence();
  for (const fn of ["mount", "claim", "release", "heartbeat", "holder", "state", "sweep"])
    assert.strictEqual(globalThis[fn], undefined, `Presence() leaked ${fn} onto globalThis`);
});

test("a lone instance holds the lease — it does not sit silent waiting to be told", () => {
  const p = new Presence();
  const m = p.mount("autobot", "i1");
  assert.strictEqual(m.holderInstanceId, "i1");
  assert.strictEqual(m.agentCode, "autobot");
  // and it is readable without waiting for the stream, which is what a mid-flight mount does
  assert.strictEqual(p.holder("autobot").holderInstanceId, "i1");
});

test("a second instance does NOT silence the one the user is already talking to", () => {
  const p = new Presence();
  p.mount("autobot", "i1");
  const m = p.mount("autobot", "i2");
  assert.strictEqual(m, null, "mounting a second chat must not move the lease");
  assert.strictEqual(p.holder("autobot").holderInstanceId, "i1");
});

test("focus transfers the lease, and only one holder exists at any moment", () => {
  const p = new Presence();
  p.mount("autobot", "i1");
  p.mount("autobot", "i2");
  const m = p.claim("autobot", "i2");
  assert.strictEqual(m.holderInstanceId, "i2");
  assert.strictEqual(m.reason, "transferred");
  assert.strictEqual(one(p, "autobot").instances.length, 2);
  assert.strictEqual(one(p, "autobot").holder, "i2");
});

test("re-claiming by the current holder is silent — a repeated focus event is not a broadcast", () => {
  const p = new Presence();
  p.mount("autobot", "i1");
  assert.strictEqual(p.claim("autobot", "i1"), null);
});

test("the generation only ever rises, so a late message can be dropped by ordering alone", () => {
  const p = new Presence();
  const seen = [];
  seen.push(p.mount("autobot", "i1").generation);
  p.mount("autobot", "i2");
  seen.push(p.claim("autobot", "i2").generation);
  seen.push(p.claim("autobot", "i1").generation);
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] > seen[i - 1], `generation went ${seen}`);
});

test("closing the holder promotes someone — it never leaves zero holders while an instance is open", () => {
  const p = new Presence();
  p.mount("autobot", "i1");
  p.mount("autobot", "i2");
  const m = p.release("autobot", "i1");
  assert.strictEqual(m.holderInstanceId, "i2");
  assert.ok(p.holder("autobot"), "a holder must exist while any instance is open");
});

test("A CRASHED HOLDER IS PROMOTED AWAY FROM — the stuck-lease silence this module exists to prevent", () => {
  const p = new Presence({ ttlMs: 1000 });
  const t0 = 10_000;
  p.mount("autobot", "dead", t0);
  p.mount("autobot", "alive", t0);
  assert.strictEqual(p.holder("autobot").holderInstanceId, "dead");
  // `alive` keeps heartbeating; `dead` never does again, because its window is gone
  p.heartbeat("autobot", "alive", t0 + 900);
  const moved = p.sweep(t0 + 1500);
  assert.strictEqual(moved.length, 1);
  assert.strictEqual(moved[0].holderInstanceId, "alive");
  assert.strictEqual(moved[0].reason, "promoted", "the consumer words a death differently to a handoff");
});

test("the last instance leaving clears the lane rather than leaving a holder pointing at nothing", () => {
  const p = new Presence();
  p.mount("autobot", "i1");
  p.release("autobot", "i1");
  assert.strictEqual(p.holder("autobot"), null);
  assert.strictEqual(p.state().length, 0);
});

test("two agents are two independent leases — one agent's holder says nothing about another's", () => {
  const p = new Presence();
  p.mount("autobot", "i1");
  p.mount("systemview-test", "i2");
  assert.strictEqual(p.holder("autobot").holderInstanceId, "i1");
  assert.strictEqual(p.holder("systemview-test").holderInstanceId, "i2");
  p.release("autobot", "i1");
  assert.strictEqual(p.holder("systemview-test").holderInstanceId, "i2");
});

// THE CASE THE WHOLE KEYING DECISION TURNS ON. autobot's sdk session id changes on resume, and a
// shell restart auto-resumes — so if the lease were keyed on it, the SAME agent reopening after a
// restart would arrive as a second identity and both instances would speak. Keyed on the agent
// code, a restart is just the old instances ageing out and new ones mounting under one lane.
test("after a restart the same agent is ONE lease, not two", () => {
  const p = new Presence({ ttlMs: 1000 });
  const t0 = 10_000;
  p.mount("autobot", "win-a:before", t0);
  p.mount("autobot", "win-b:before", t0);
  // the shell dies; nothing releases. New windows come up with new instance ids.
  const t1 = t0 + 5000;
  p.mount("autobot", "win-a:after", t1);
  p.mount("autobot", "win-b:after", t1);
  p.sweep(t1);
  const lane = one(p, "autobot");
  assert.strictEqual(p.state().length, 1, "one agent must never become two lanes");
  assert.deepStrictEqual(lane.instances.sort(), ["win-a:after", "win-b:after"]);
  assert.ok(lane.holder.endsWith(":after"), `a dead instance must not keep the lease — got ${lane.holder}`);
});

test("a heartbeat from an instance reaped early re-mounts it instead of throwing", () => {
  const p = new Presence({ ttlMs: 1000 });
  p.mount("autobot", "i1", 10_000);
  p.sweep(20_000); // i1 aged out, lane cleared
  const m = p.heartbeat("autobot", "i1", 20_100);
  assert.strictEqual(m.holderInstanceId, "i1");
});
