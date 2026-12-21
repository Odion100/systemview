import { pressSubject } from "./pressReceipt";

// The bug this file exists for: he answered a `::question` in the chat and the receipt read
// "cleared the [object Object]" — the bag form reaching a handler that only knew (key, value).
describe("which pair a press is about", () => {
  test("the three-argument form passes straight through", () => {
    expect(pressSubject("answer", "yes")).toEqual({ key: "answer", value: "yes" });
    expect(pressSubject("sha", null)).toEqual({ key: "sha", value: null });
  });

  test("a question's bag answers with the ANSWER, not the bookkeeping", () => {
    expect(pressSubject({ answer: "yes", told: null })).toEqual({ key: "answer", value: "yes" });
  });

  test("a task's bag answers with the STATE, not by/at", () => {
    expect(pressSubject({ state: "done", by: "you", at: "1766" })).toEqual({ key: "state", value: "done" });
  });

  test("a decision's bag answers with the state", () => {
    expect(pressSubject({ state: "decided", at: "1766" })).toEqual({ key: "state", value: "decided" });
  });

  // A set value beats a cleared one — otherwise a claim setting its kind reports as an answer
  // being cleared, which names the smaller half of the press.
  test("a set value beats a cleared one", () => {
    expect(pressSubject({ answer: null, kind: "contractual" })).toEqual({ key: "kind", value: "contractual" });
  });

  test("a genuine clear still reads as a clear", () => {
    expect(pressSubject({ answer: null, told: null })).toEqual({ key: "answer", value: null });
  });

  // A press that wrote something must never report as a press that wrote nothing.
  test("a bag of nothing but bookkeeping still names a pair", () => {
    expect(pressSubject({ at: "1766", by: "you" })).toEqual({ key: "at", value: "1766" });
  });

  test("an empty bag names nothing rather than throwing", () => {
    expect(pressSubject({})).toEqual({ key: "", value: undefined });
  });
});
