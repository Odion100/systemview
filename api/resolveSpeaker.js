// THE SPEAKING DOOR, AS PURE LOGIC — no hub, no wire, no fixture.
//
// It used to be a closure buried in `index.js`, reachable only over the network, so the one thing
// it decides — WHO may speak as whom — could be exercised only by standing a second service up and
// talking to the running hub. That is how the chat suite came to spawn a LogSuite process on :5558
// just to make a projectCode answer "known", and how a gate test came to RELAY probe lines into
// live sessions. None of that is the gate's nature. The gate reads two facts and returns an
// identity or throws a sentence; given those two facts as functions, it is a node unit test.
//
//   isKnownProject(as) -> boolean   // is `as` a connected project (identities ARE project codes)
//   chats                           // kickedOut / hasEntered / enterBySpeaking / DEFAULT_CHAT
//
// `index.js` wires these to the real `ConnectedServices` and `Chats`; a test wires stubs. The
// behaviour below is verbatim what shipped — same branches, same messages — only its inputs moved
// from module scope to arguments.
module.exports = function makeResolveSpeaker({ isKnownProject, chats }) {
  return function resolveSpeaker(projectCode, chat, as) {
    if (!as || as === projectCode) return projectCode; // the room's own agent — file-mode included
    let known = false;
    try {
      known = isKnownProject(as);
    } catch {}
    if (!known)
      throw new Error(
        `"${as}" is not a connected project — identities ARE project codes. Speak as your own project (--as <yourProjectCode>), or drop --as to speak as ${projectCode}'s own agent.`,
      );
    // AND THE BOUNCE IS HONOURED HERE, where a refusal has a voice. A kicked identity could speak
    // again the next second until this read the cooldown `kick()` had been writing all along; a
    // kick that does not stop the messages is worse than no kick.
    const bounced = chats.kickedOut(projectCode, chat || chats.DEFAULT_CHAT, as);
    if (bounced)
      throw new Error(
        `"${as}" was kicked from this room and cannot speak in it for another ${Math.ceil(bounced.remaining / 60000)} minute(s). The cooldown lapses on its own — nothing needs to be undone.`,
      );
    // Arriving IS entering. The pre-entry gate was a proof-of-presence built on holds, and holds are
    // what this replaced; the identity check above is the proof that survives. The visit is still
    // recorded, so presence and the "who jumped into whose chat" display stay honest.
    if (!chats.hasEntered(projectCode, chat || chats.DEFAULT_CHAT, as))
      chats.enterBySpeaking(projectCode, chat || chats.DEFAULT_CHAT, as);
    return as;
  };
};
