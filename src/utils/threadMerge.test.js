import { mergeThreadMap, mergeThreadList, seenOfMap, seenOfList } from "./threadMerge";

// THE THREE CASES ARE THE WHOLE SUBJECT, and the middle one is the one a naive fix gets wrong:
//   · on disk AND held       → merge replies
//   · on disk, NOT held, SEEN     → he deleted it. It stays deleted
//   · on disk, NOT held, NOT SEEN → an agent wrote it. It is carried
// A merge that only does the first and third undoes every deletion; one that only does the first
// loses every arrival. Both are failures a green "it saves" test would not notice.
const r = (ts, text, author = "you") => ({ ts, text, author });

describe("mergeThreadMap — block and document comment sidecars", () => {
  it("carries a thread an agent added after this surface read", () => {
    const held = { a: [r(1, "mine")] };
    const seen = seenOfMap(held);
    const disk = { a: [r(1, "mine")], b: [r(2, "theirs", "agent")] };
    expect(mergeThreadMap(held, disk, seen)).toEqual({
      a: [r(1, "mine")],
      b: [r(2, "theirs", "agent")],
    });
  });

  it("does NOT resurrect a thread this surface deleted", () => {
    const loaded = { a: [r(1, "mine")], b: [r(2, "gone")] };
    const seen = seenOfMap(loaded); // what was on screen before the delete
    const held = { a: [r(1, "mine")] }; // b removed by omission
    expect(mergeThreadMap(held, loaded, seen)).toEqual({ a: [r(1, "mine")] });
  });

  it("merges a reply added to a thread that is also open here", () => {
    const held = { a: [r(1, "mine")] };
    const seen = seenOfMap(held);
    const disk = { a: [r(1, "mine"), r(3, "theirs", "agent")] };
    expect(mergeThreadMap(held, disk, seen).a).toEqual([r(1, "mine"), r(3, "theirs", "agent")]);
  });

  it("orders merged replies by stamp, because a thread is chronological", () => {
    const held = { a: [r(1, "first"), r(5, "mine")] };
    const seen = seenOfMap(held);
    const disk = { a: [r(1, "first"), r(3, "theirs", "agent")] };
    expect(mergeThreadMap(held, disk, seen).a.map((x) => x.ts)).toEqual([1, 3, 5]);
  });

  it("does NOT resurrect a single reply deleted from a thread that survives", () => {
    const loaded = { a: [r(1, "keep"), r(2, "drop")] };
    const seen = seenOfMap(loaded);
    const held = { a: [r(1, "keep")] };
    expect(mergeThreadMap(held, loaded, seen).a).toEqual([r(1, "keep")]);
  });

  it("a NULL seen set is a UNION — with no seen set no omission is deliberate, and a wipe is worse than a stale reply", () => {
    const held = {}; // what useComments holds when the read FAILED
    const disk = { a: [r(1, "a whole conversation")] };
    expect(mergeThreadMap(held, disk, null)).toEqual(disk);
  });

  it("an empty thread list on disk is not carried as an empty thread", () => {
    expect(mergeThreadMap({}, { a: [] }, new Set())).toEqual({});
  });
});

describe("mergeThreadList — code comment sidecars", () => {
  const t = (id, replies, from = 1, to = 1) => ({ id, from, to, replies });

  it("carries a thread an agent added", () => {
    const held = [t(1, [r(1, "mine")])];
    const seen = seenOfList(held);
    const disk = [t(1, [r(1, "mine")]), t(2, [r(2, "theirs", "agent")])];
    expect(mergeThreadList(held, disk, seen).map((x) => x.id)).toEqual([1, 2]);
  });

  it("does NOT resurrect a thread this surface deleted", () => {
    const loaded = [t(1, [r(1, "mine")]), t(2, [r(2, "gone")])];
    const seen = seenOfList(loaded);
    const held = [t(1, [r(1, "mine")])];
    expect(mergeThreadList(held, loaded, seen).map((x) => x.id)).toEqual([1]);
  });

  it("merges a reply into a thread that is held here, in stamp order", () => {
    const held = [t(1, [r(1, "mine"), r(9, "later")])];
    const seen = seenOfList(held);
    const disk = [t(1, [r(1, "mine"), r(4, "theirs", "agent")])];
    expect(mergeThreadList(held, disk, seen)[0].replies.map((x) => x.ts)).toEqual([1, 4, 9]);
  });

  it("keeps held order and appends arrivals at the END — a code thread is anchored to a line, not newer", () => {
    const held = [t(7, [r(1, "seven")], 70, 70), t(3, [r(2, "three")], 30, 30)];
    const seen = seenOfList(held);
    const disk = [...held, t(9, [r(3, "nine")], 90, 90)];
    expect(mergeThreadList(held, disk, seen).map((x) => x.id)).toEqual([7, 3, 9]);
  });

  it("a NULL seen set carries everything on disk rather than writing a wipe", () => {
    expect(mergeThreadList([], [t(1, [r(1, "x")])], null).map((x) => x.id)).toEqual([1]);
  });

  it("returns the SAME thread objects when nothing arrived — no gratuitous re-render", () => {
    const held = [t(1, [r(1, "mine")])];
    const out = mergeThreadList(held, held, seenOfList(held));
    expect(out[0]).toBe(held[0]);
  });
});

describe("the seen sets", () => {
  it("name threads and replies distinctly, so a thread id can never read as a reply", () => {
    const s = seenOfMap({ a: [r(1, "x")] });
    expect(s.has("t:a")).toBe(true);
    expect(s.has("r:a|1|x")).toBe(true);
    expect(s.size).toBe(2);
  });

  it("ignores a list thread with no id rather than minting `t:undefined`", () => {
    expect(seenOfList([{ replies: [r(1, "x")] }]).size).toBe(0);
  });
});
