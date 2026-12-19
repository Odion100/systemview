import { stillShown } from "./bandTabs";

// HIS REPORT, 2026-12-19: *"I say yes. Nothing happens. This happens sometimes with some sometimes
// with another."* A lane row and a list row had their own copies of this test and they disagreed —
// the lane consulted the deleted set, the list consulted only the cleared fingerprint, and the
// delete press wrote to the deleted set for both. One definition now, and these are its terms.

const row = (key, items) => ({ key, items });

describe("whether a row is still on the board", () => {
  it("a DELETED row is gone — which is the half a list row never honoured", () => {
    const r = row("assignment:x", [{ text: "a", state: "pending" }]);
    expect(stillShown(r, { deleted: new Set(["assignment:x"]), cleared: {} })).toBe(false);
  });

  it("stays gone even though its items still differ from any cleared fingerprint", () => {
    const r = row("job:y", [{ text: "live", state: "active" }]);
    expect(stillShown(r, { deleted: new Set(["job:y"]), cleared: { "job:y": "[]" } })).toBe(false);
  });

  it("a row nobody dismissed shows", () => {
    expect(stillShown(row("skill:z", [{ text: "a" }]), { deleted: new Set(), cleared: {} })).toBe(true);
  });

  it("a CLEARED row hides while its items match the fingerprint, and returns when the work moves", () => {
    const items = [{ text: "a", state: "pending" }];
    const cleared = { "job:y": JSON.stringify(items) };
    expect(stillShown(row("job:y", items), { deleted: new Set(), cleared })).toBe(false);
    expect(stillShown(row("job:y", [...items, { text: "b" }]), { deleted: new Set(), cleared })).toBe(true);
  });

  it("works with no dismissal state at all, so neither caller has to construct one", () => {
    expect(stillShown(row("k", [{ text: "a" }]))).toBe(true);
  });

  it("the two kinds of row cannot disagree — the same key answers the same way for both", () => {
    const deleted = new Set(["lane:lane/a"]);
    const lane = row("lane:lane/a", [{ text: "x" }]);
    const list = row("lane:lane/a", [{ text: "x" }]);
    expect(stillShown(lane, { deleted, cleared: {} })).toBe(stillShown(list, { deleted, cleared: {} }));
  });
});
