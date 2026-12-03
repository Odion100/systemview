// THE VOICE LEASE — who speaks when the same agent's chat is open in more than one place.
// RFC-083 §3, owner=autobot. The hub holds it because the hub OUTLIVES the shell: autobot never
// kills it on `window-all-closed` ("agents keep their hub when the window closes"), so a
// shell-held arbiter would die while the thing it arbitrates is still alive and still has
// subscribers. The shell is the SENSOR — it reports focus, blur, mount, close — and decides
// nothing.
//
// THIS IS NOT `chat-presence`. That event already exists in this hub and means something else
// entirely: who is VISITING a chat, decayed by the chat reaper. This module answers one question
// and only one — of the instances rendering agent X right now, which single one may SPEAK (voice,
// TTS) and announce presence. Everyone else renders the same conversation live and stays muted.
// The two are easy to confuse by name and impossible to confuse by behaviour.
//
// KEYED ON THE AGENT CODE, NEVER ON A SESSION ID. Measured in autobot 2026-12-02: a resume mints a
// NEW sdk session id (sessions.cjs ~3300 — the old one survives only as `resumedFrom`), and since
// `open()` auto-resumes from ~/.autobot/sessions.json that happens on every shell restart. Keying
// the lease on it would read one agent as two leases and let BOTH speak — and the breakage is
// invisible within a single boot, appearing only across one. The agent code is the stable slot and
// is already what `<sv-agent-chat agent="<code>">` is driven by.
//
// Everything here is in-memory on purpose. A lease is about what is on screen NOW; a lease
// recovered from disk after a crash would describe windows that no longer exist.
// IT IS CONSTRUCTED BOTH WAYS, AND THAT IS WHY IT RETURNS AN OBJECT RATHER THAN ASSIGNING TO `this`.
//
// This read `api.mount = …` with no return, which works under `new Presence()` and yields
// `undefined` under `Presence()` — while quietly hanging the methods off `globalThis`. Both call
// styles existed: the tests used `new`, `api/index.js` did not. So the hub mounted a Presence module
// whose every method threw "cannot read properties of undefined", and nothing anywhere said so —
// the route was there, the manifest listed all six methods, and the lease was simply dead. It took
// a live hub to show it, which is the one place nobody had looked.
//
// Returning an explicit object makes the two callers agree by construction: `new F()` hands back a
// returned object, and `F()` hands back the same one. Neither caller can be the wrong one.
module.exports = function Presence({ ttlMs = 45000 } = {}) {
  const api = {};
  // agentCode -> { holder: instanceId|null, generation: number, instances: Map<id, {at, focusedAt}> }
  const byAgent = new Map();

  const lane = (agentCode) => {
    let l = byAgent.get(agentCode);
    if (!l) byAgent.set(agentCode, (l = { holder: null, generation: 0, instances: new Map() }));
    return l;
  };

  // THE GENERATION IS MINTED HERE AND NOWHERE ELSE. If claimants proposed their own, "highest
  // wins" would be an agreement between two codebases rather than a fact; with one writer it is
  // true by construction. Consumers use it purely as an ordering guard — drop anything ≤ the last
  // applied — so out-of-order delivery can never un-mute a second instance.
  const message = (agentCode, l, reason) => ({
    agentCode,
    holderInstanceId: l.holder,
    generation: l.generation,
    at: Date.now(),
    reason,
  });

  // A holder change is the ONLY thing worth broadcasting; the callers below return null when
  // nothing moved so the transport never emits noise. (A heartbeat from the current holder is the
  // common call by far and must stay silent.)
  const settle = (agentCode, l, reason) => {
    const before = l.holder;
    if (!l.instances.has(l.holder)) l.holder = null;
    if (!l.holder) {
      // NEVER ZERO HOLDERS WHILE ANY INSTANCE IS OPEN. Promote the most recently focused — that is
      // the closest thing to "where the user last was", and with no focus information at all it
      // falls back to the most recently seen rather than to nobody.
      let best = null;
      for (const [id, rec] of l.instances)
        if (!best || (rec.focusedAt || rec.at) > (best.rec.focusedAt || best.rec.at)) best = { id, rec };
      l.holder = best ? best.id : null;
    }
    if (l.holder === before) return null;
    l.generation += 1;
    return message(agentCode, l, reason);
  };

  // An instance appeared. It does NOT take the lease from a live holder — summoning a second chat
  // should not silence the one the user is already talking to.
  api.mount = (agentCode, instanceId, now = Date.now()) => {
    const l = lane(agentCode);
    l.instances.set(instanceId, { at: now, focusedAt: l.instances.get(instanceId)?.focusedAt || 0 });
    return settle(agentCode, l, "claimed");
  };

  // The focused window's chat takes the lease. This is the shell's sensor event, not a consumer's
  // request — see the module note: consumers subscribe, they never claim.
  api.claim = (agentCode, instanceId, now = Date.now()) => {
    const l = lane(agentCode);
    l.instances.set(instanceId, { at: now, focusedAt: now });
    if (l.holder === instanceId) return null;
    l.holder = instanceId;
    l.generation += 1;
    return message(agentCode, l, "transferred");
  };

  api.heartbeat = (agentCode, instanceId, now = Date.now()) => {
    const l = lane(agentCode);
    const rec = l.instances.get(instanceId);
    if (!rec) return api.mount(agentCode, instanceId, now); // a heartbeat from an instance we
    rec.at = now;                                            // reaped early is a mount, not an error
    return null;
  };

  api.release = (agentCode, instanceId, reason = "transferred") => {
    const l = lane(agentCode);
    if (!l.instances.delete(instanceId)) return null;
    if (!l.instances.size) {
      // Last one out: forget the lane entirely rather than leaving a holder pointing at nothing.
      // The generation resets with it, which is safe — a consumer that returns later also mounted
      // later, and reads `holder()` before trusting the stream.
      byAgent.delete(agentCode);
      return null;
    }
    return settle(agentCode, l, reason);
  };

  // THE FAILURE THIS EXISTS FOR IS SILENCE, NOT DOUBLE VOICE. A window that crashes cannot release,
  // and a lease stuck on a dead holder mutes every other instance FOREVER — which looks exactly
  // like the feature being broken, and gets blamed on the lease logic rather than on the crash. So
  // a holder that stops heartbeating is promoted away from rather than waited on.
  api.sweep = (now = Date.now()) => {
    const out = [];
    for (const [agentCode, l] of [...byAgent]) {
      let dropped = false;
      for (const [id, rec] of [...l.instances])
        if (now - rec.at > ttlMs) { l.instances.delete(id); dropped = true; }
      if (!dropped) continue;
      if (!l.instances.size) { byAgent.delete(agentCode); continue; }
      const m = settle(agentCode, l, "promoted");
      if (m) out.push(m);
    }
    return out;
  };

  // A plain read, for an instance that mounts mid-flight: RFC-083's consumer calls this once on
  // mount rather than assuming muted-until-told, or a lone summoned chat sits silent until
  // something else happens to move.
  api.holder = (agentCode) => {
    const l = byAgent.get(agentCode);
    return l && l.holder ? message(agentCode, l, "resumed") : null;
  };

  api.state = () => [...byAgent].map(([agentCode, l]) => ({
    agentCode, holder: l.holder, generation: l.generation, instances: [...l.instances.keys()],
  }));

  return api;
};

// THE HUB REGISTRATION, BESIDE THE STATE MACHINE IT WRAPS — so there is ONE definition of what the
// Presence module's methods are, not one in api/index.js and a lookalike in whatever test claims to
// cover it. That duplication is not theoretical: the first version of autobot's relay test declared
// its own copy with the old positional-only signature, passed happily, and would have gone on
// passing while the real module behaved differently.
//
// `announce` is supplied by the caller because emitting belongs to the transport, not to the lease:
// in the hub it is `ctx.emit("holder", …)`, in a test it can be a push onto an array.
module.exports.hubMethods = (lease, announce) => {
  // ONE ARGUMENT SHAPE, ACCEPTED TWO WAYS. Callers reach this from another repo and another
  // process, and a mismatched shape does not throw — it misses a Map and reads as "nobody holds
  // it", which is indistinguishable from an empty lease. Taking both removes a whole class of
  // silent disagreement between the two halves.
  const argsOf = (a, b) => (a && typeof a === "object" ? [a.agentCode, a.instanceId] : [a, b]);
  return {
    mount: function (a, b) { const [c, i] = argsOf(a, b); return announce(this, lease.mount(c, i)); },
    claim: function (a, b) { const [c, i] = argsOf(a, b); return announce(this, lease.claim(c, i)); },
    release: function (a, b) { const [c, i] = argsOf(a, b); return announce(this, lease.release(c, i)); },
    // A heartbeat is the commonest call by far and is SILENT unless it actually moved the lease.
    heartbeat: function (a, b) { const [c, i] = argsOf(a, b); return announce(this, lease.heartbeat(c, i)); },
    holder: function (a) { const [c] = argsOf(a); return lease.holder(c) || null; },
    state: function () { return lease.state(); },
  };
};
