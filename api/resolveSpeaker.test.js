const test = require("node:test");
const assert = require("node:assert");
const Chats = require("./Chats");
const makeResolveSpeaker = require("./resolveSpeaker");

// THE GATE IS PURE LOGIC, AND THIS IS WHERE IT IS PROVEN — not over the wire.
//
// The chat suite used to prove `resolveSpeaker` by spawning a LogSuite fixture on :5558 and talking
// to the running hub, because the only way to make a projectCode answer "known" was to stand a real
// service up. That is also how a probe line came to relay into live sessions — an integration test
// doing a unit's job. Given its two facts as arguments, the gate is a node test: there is nothing to
// spawn, nothing to connect to, and no room on disk for a message to escape through.
//
// The real `Chats` is used (with a stub `chatFor` to absorb any room write, exactly as
// `Chats.kick.test.js` does) so the bounce and the entry record are the real ones; only
// `isKnownProject` is stubbed, because "is this a connected project" is the one fact that genuinely
// lives in the running system.
const chatsStub = () => Chats({ chatFor: () => ({ chatAppend: async () => {} }) });

const gate = ({ known = [] } = {}) => {
  const chats = chatsStub();
  const resolveSpeaker = makeResolveSpeaker({
    isKnownProject: (as) => known.includes(as),
    chats,
  });
  return { resolveSpeaker, chats };
};

test("the room's own agent passes untouched — no --as, or its own code", () => {
  const { resolveSpeaker } = gate();
  assert.strictEqual(resolveSpeaker("room", "chat", undefined), "room", "no identity is the room's own agent");
  assert.strictEqual(resolveSpeaker("room", "chat", "room"), "room", "its own code is the room's own agent");
});

test("an unknown identity is refused, and the refusal carries its own fix", () => {
  const { resolveSpeaker } = gate({ known: [] });
  assert.throws(
    () => resolveSpeaker("room", "chat", "ghost"),
    /is not a connected project/,
    "a code nothing is connected under cannot speak",
  );
});

test("a known project that speaks is admitted AND recorded as entered — arriving is entering", () => {
  const { resolveSpeaker, chats } = gate({ known: ["visitor"] });
  assert.strictEqual(chats.hasEntered("room", "chat", "visitor"), false, "has not entered before speaking");
  assert.strictEqual(resolveSpeaker("room", "chat", "visitor"), "visitor", "the known speaker is admitted as itself");
  assert.strictEqual(chats.hasEntered("room", "chat", "visitor"), true, "and the visit is recorded");
});

test("entering is idempotent — speaking again admits without re-entering or throwing", () => {
  const { resolveSpeaker, chats } = gate({ known: ["visitor"] });
  resolveSpeaker("room", "chat", "visitor");
  assert.strictEqual(resolveSpeaker("room", "chat", "visitor"), "visitor", "a second line is still admitted");
  assert.strictEqual(chats.hasEntered("room", "chat", "visitor"), true, "still entered, once");
});

test("a kicked identity is bounced even though it is known, and the refusal says for how long", () => {
  const { resolveSpeaker, chats } = gate({ known: ["visitor"] });
  chats.kick("room", "chat", { identity: "visitor" });
  assert.throws(
    () => resolveSpeaker("room", "chat", "visitor"),
    /was kicked .*minute\(s\)/,
    "a known-but-kicked identity cannot speak until the cooldown lapses",
  );
});

test("no chat named falls to the default room — and the entry lands there", () => {
  const { resolveSpeaker, chats } = gate({ known: ["visitor"] });
  assert.strictEqual(resolveSpeaker("room", undefined, "visitor"), "visitor");
  assert.strictEqual(chats.hasEntered("room", chats.DEFAULT_CHAT, "visitor"), true, "entered the default room");
});
