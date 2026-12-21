import { shouldHold, shouldFlush } from "./queueGate";

// *"I want to SEE that they're not getting to you. And I then want the option to send it right
// away."* The queue's surface was complete; the condition that fills it was missing.
describe("holding a message during a compaction", () => {
  const compacting = { attached: true, sessionState: "working", doing: "compacting the conversation" };

  test("a send during a compaction is held", () => {
    expect(shouldHold(compacting)).toBe(true);
  });

  // THE NARROWNESS IS THE DECISION. He withdrew the general case himself — *"the third one ain't
  // really necessary, maybe just let it work regular"* — and an interrupt mid-tool-call still
  // reaches the agent and is often the point of sending. Holding there costs him the thing he uses.
  test("an ordinary working turn goes straight through", () => {
    expect(shouldHold({ attached: true, sessionState: "working", doing: "reading a file" })).toBe(false);
    expect(shouldHold({ attached: true, sessionState: "working", doing: null })).toBe(false);
  });

  test("idle and waiting go straight through", () => {
    expect(shouldHold({ ...compacting, sessionState: "idle" })).toBe(false);
    expect(shouldHold({ ...compacting, sessionState: "waiting" })).toBe(false);
  });

  // A room message has no turn to be in the middle of.
  test("unattached never holds, whatever the state says", () => {
    expect(shouldHold({ ...compacting, attached: false })).toBe(false);
    expect(shouldHold({})).toBe(false);
  });
});

describe("letting what is held go", () => {
  const msg = [{ kind: "message", text: "hi" }];
  const ans = [{ kind: "answer", text: 'answered "yes"' }];

  test("the compaction ending releases held messages", () => {
    expect(shouldFlush({ attached: true, was: "compacting", now: "", queue: msg })).toBe(true);
  });

  test("nothing is released while the compaction is still running", () => {
    expect(shouldFlush({ attached: true, was: "compacting", now: "compacting", queue: msg })).toBe(false);
  });

  // AN ORDINARY TURN ENDING RELEASES NOTHING, because nothing was held for it — otherwise a queue
  // he filled on purpose would empty itself the next time any turn finished.
  test("an ordinary turn ending releases nothing", () => {
    expect(shouldFlush({ attached: true, was: "", now: "", queue: msg })).toBe(false);
  });

  // A press is not a turn — only his send or his *send now* turns answers into one.
  test("a queue of nothing but answers never releases itself", () => {
    expect(shouldFlush({ attached: true, was: "compacting", now: "", queue: ans })).toBe(false);
  });

  test("a message among answers still releases", () => {
    expect(shouldFlush({ attached: true, was: "compacting", now: "", queue: [...ans, ...msg] })).toBe(true);
  });

  test("an empty queue has nothing to release", () => {
    expect(shouldFlush({ attached: true, was: "compacting", now: "", queue: [] })).toBe(false);
  });

  // The edge that would fire on every mount: never-worked → idle is not a turn ending.
  test("a state that was never compacting is not a compaction ending", () => {
    expect(shouldFlush({ attached: true, was: "", now: "", queue: msg })).toBe(false);
  });
});
