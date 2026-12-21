// WHEN A MESSAGE IS HELD, AND WHEN WHAT IS HELD GOES.
//
// His instruction, and it is the opposite of what the queue was first built to do: *"I didn't say
// I want the messages to get to you right away. I want to SEE that they're not getting to you. And
// I then want the option to send it right away. If you're in the mid process, how the fuck can
// they get to you?"*
//
// So the queue is about VISIBILITY and CONTROL, not delivery. The rows, the per-row ×, the *send
// now* bar and *remove all* all existed already — and nothing ever entered the queue by typing,
// because the only door was `send()` returning false and `useAgentSession.send` refuses for
// exactly two reasons: no transport, or nothing to send. It does not refuse while the agent is
// working. So a message typed mid-turn went straight through as an interrupt and the held row he
// built this for was never drawn. His verdict: *"the queue doesn't work in any other scenario but
// this"* — this being a block answer, which arrives on a different path.
//
// THE INTERRUPT IS NOT LOST. Interrupting is its own gesture and still reaches mid-turn; *send
// now* forces whatever is held. Only the DEFAULT changes.
//
// These are pure so they can be tested: AgentChat.js cannot be imported under jest (its chain
// reaches react-markdown, which is ESM), the same wall `chatInline.js` and `pressReceipt.js` are
// split out for.

// The host's own word for what it is doing, set by `foldState` when a compaction starts. Matched
// rather than inferred, and loosely, because it is a sentence meant for a human to read.
const COMPACTING = /compact/i;

/**
 * Hold this send instead of delivering it?
 *
 * ONLY DURING A COMPACTION, and that narrowness is the decision rather than an accident.
 *
 * He asked for three things and then weighed two of them back down himself. Holding every send
 * while the agent is merely WORKING was one of those — *"the third one ain't really necessary,
 * maybe just let it work regular"* — and he is right: an interrupt mid-tool-call still reaches the
 * agent and is frequently the point of sending, so holding there would cost him the thing he
 * actually uses and give back a press.
 *
 * A COMPACTION IS THE CASE THAT IS DIFFERENT, and it is the one he named first and never withdrew:
 * *"I said one, compaction. If I send you a message during compaction, it interrupts you. I don't
 * like that. I shouldn't have to physically stop your compaction and then send you the message."*
 * There is no conversation to interrupt usefully during one — the agent is rebuilding the context
 * it would read the message with — so holding costs nothing and saves the interruption.
 */
export function shouldHold({ attached, sessionState, doing } = {}) {
  if (!attached || sessionState !== "working") return false;
  return COMPACTING.test(String(doing || ""));
}

/**
 * Has the moment arrived to let held MESSAGES go?
 *
 * The turn ending is that moment — which is what "rides the next turn" has always meant. Without
 * it a queue filled by the hold above would sit until he pressed something, turning a hold into a
 * trap: he would have to press *send now* on every message, which is worse than no queue at all.
 *
 * ANSWERS STAY PUT. A press is not a turn, and nothing but his send or his *send now* turns a set
 * of answers into one — so a queue of nothing but answers never flushes itself here.
 */
export function shouldFlush({ attached, was, now, queue } = {}) {
  if (!attached) return false;
  // `was` is what the last render saw — "compacting" only while the hold above was actually on, so
  // an ordinary working turn ending never flushes anything, because nothing was held for it.
  if (!(was === "compacting" && now !== "compacting")) return false;
  return Array.isArray(queue) && queue.some((q) => q && q.kind === "message");
}
