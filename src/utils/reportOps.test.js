import { listReports, deleteReport } from "./reportOps";
import { hostFiles } from "./hostFiles";

jest.mock("./hostFiles");

// THE INDEX IS A CACHE, THE DISK IS THE TRUTH. Every claim here is about that gap: a report filed
// through this door and then deleted by hand, by git, or by a lane's cleanup leaves an index entry
// behind, and a pointer that is offered while the file is gone opens nothing. His report: *"the TV
// button at the top of the chat opens up to files that don't exist anymore."*
const ix = (rows, hidden = []) =>
  JSON.stringify({ sv: rows, ...(hidden.length ? { __hidden: hidden } : {}) });

const door = ({ index, walk }) =>
  hostFiles.mockReturnValue({
    readFile: async () => ({ content: index }),
    listFiles: async () => {
      if (walk === "fails") throw new Error("no listing door here");
      return { files: walk };
    },
  });

describe("listReports — only a report that is really there is offered", () => {
  it("drops an index entry whose file is gone", async () => {
    door({
      index: ix([
        { name: "alive", path: ".systemview/report.sv.alive.md", ts: 2 },
        { name: "deleted", path: ".systemview/report.sv.deleted.md", ts: 1 },
      ]),
      walk: [{ path: ".systemview/report.sv.alive.md", mtime: 2 }],
    });
    const list = await listReports("sv");
    expect(list.map((r) => r.name)).toEqual(["alive"]);
  });

  it("keeps an index entry whose file is on disk", async () => {
    door({
      index: ix([{ name: "alive", path: ".systemview/report.sv.alive.md", ts: 5 }]),
      walk: [{ path: ".systemview/report.sv.alive.md", mtime: 5 }],
    });
    expect((await listReports("sv")).map((r) => r.name)).toEqual(["alive"]);
  });

  // The one that keeps this from being dangerous: a door that cannot answer must not read as
  // "every report was deleted".
  it("prunes NOTHING when the listing itself fails", async () => {
    door({
      index: ix([
        { name: "one", path: ".systemview/report.sv.one.md", ts: 2 },
        { name: "two", path: ".systemview/report.sv.two.md", ts: 1 },
      ]),
      walk: "fails",
    });
    expect((await listReports("sv")).map((r) => r.name)).toEqual(["one", "two"]);
  });

  it("still lists a report that is on disk but never made the index", async () => {
    door({
      index: ix([]),
      walk: [{ path: ".systemview/report.sv.A-walked-in-report.md", mtime: 9 }],
    });
    expect((await listReports("sv")).map((r) => r.name)).toEqual(["A walked in report"]);
  });

  it("leaves a hidden report hidden, file or no file", async () => {
    door({
      index: ix(
        [{ name: "gone-by-hand", path: ".systemview/report.sv.gone-by-hand.md", ts: 3 }],
        [".systemview/report.sv.gone-by-hand.md"],
      ),
      walk: [{ path: ".systemview/report.sv.gone-by-hand.md", mtime: 3 }],
    });
    expect(await listReports("sv")).toEqual([]);
  });

  it("orders newest first, whichever half of the list it came from", async () => {
    door({
      index: ix([{ name: "indexed", path: ".systemview/report.sv.indexed.md", ts: 10 }]),
      walk: [
        { path: ".systemview/report.sv.indexed.md", mtime: 10 },
        { path: ".systemview/report.sv.walked.md", mtime: 20 },
      ],
    });
    expect((await listReports("sv")).map((r) => r.name)).toEqual(["walked", "indexed"]);
  });
});

// ── G-129 · A DELETE IS ONLY A DELETE IF IT TAKES BOTH HALVES, AND IT HAS TO SAY WHICH IT TOOK.
//
// The index write used to carry no pre-image and sat in a bare `catch {}` returning nothing, so a
// report another window registered in between was dropped from the list by a delete that never
// mentioned it — and a FAILED index write and a successful one were the same fact to every caller.
// These assert the answer, because the answer is the repair: the surface prunes its row off it.
//
// WHY A HELD INDEX WRITE STOPS THE FILE DELETE TOO: the two half-failures are not equally bad.
// Index-only leaves a ghost file nothing points at; file-only leaves a row in the TV picker that
// opens nothing, which is the thing he actually reported.
const delDoor = ({ index, write, del } = {}) => {
  const calls = { write: [], del: [] };
  hostFiles.mockReturnValue({
    readFile: async () => {
      if (index === "unreadable") throw new Error("no index here");
      return { content: index };
    },
    writeFile: async (a) => {
      calls.write.push(a);
      // An ARRAY lets a case answer differently per attempt — which is the only way to tell a retry
      // that worked from one that never happened.
      if (Array.isArray(write)) return write[Math.min(calls.write.length - 1, write.length - 1)];
      return write || { ok: true };
    },
    deleteFile: async (a) => {
      calls.del.push(a);
      if (del === "throws") throw new Error("read-only file system");
      return { ok: true };
    },
  });
  return calls;
};

describe("deleteReport — the index write is guarded and the answer is not swallowed", () => {
  const ONE = ix([{ name: "a", path: ".systemview/report.sv.a.md", ts: 1 }]);

  it("hands the hub the exact bytes it read as the pre-image", async () => {
    const calls = delDoor({ index: ONE });
    await deleteReport("sv", ".systemview/report.sv.a.md");
    expect(calls.write).toHaveLength(1);
    expect(calls.write[0].base).toBe(ONE);
  });

  it("takes both halves and says so when nothing is stale", async () => {
    const calls = delDoor({ index: ONE });
    const res = await deleteReport("sv", ".systemview/report.sv.a.md");
    expect(res).toMatchObject({ ok: true });
    expect(calls.write).toHaveLength(1);
    expect(calls.del).toHaveLength(1);
  });

  it("HOLDS THE WHOLE DELETE on a conflict — the file stays and the answer names it", async () => {
    const calls = delDoor({ index: ONE, write: { ok: false, conflict: true, current: "{}" } });
    const res = await deleteReport("sv", ".systemview/report.sv.a.md");
    expect(res.ok).toBe(false);
    expect(res.conflict).toBe(true);
    expect(res.error).toMatch(/still listed/);
    // THE HALF THAT MATTERS: a refused index write must not take the file with it, or the row that
    // survives points at nothing.
    expect(calls.del).toHaveLength(0);
  });

  it("a project with NO index still gets its file deleted, and that is not a refusal", async () => {
    const calls = delDoor({ index: "unreadable" });
    const res = await deleteReport("sv", ".systemview/report.sv.a.md");
    expect(res).toMatchObject({ ok: true });
    expect(calls.write).toHaveLength(0); // nothing to prune
    expect(calls.del).toHaveLength(1);
  });

  it("a file delete that throws is REPORTED, not swallowed", async () => {
    delDoor({ index: ONE, del: "throws" });
    const res = await deleteReport("sv", ".systemview/report.sv.a.md");
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/read-only file system/);
  });

  it("RETRIES ONCE when the index moved under it, and says so in the answer", async () => {
    const calls = delDoor({
      index: ONE,
      write: [{ ok: false, conflict: true, current: "{}" }, { ok: true }],
    });
    const res = await deleteReport("sv", ".systemview/report.sv.a.md");
    expect(res).toMatchObject({ ok: true, retried: true });
    expect(calls.write).toHaveLength(2); // read-prune-write really ran twice
    expect(calls.del).toHaveLength(1); // and the file half happened after the retry landed
  });

  it("retries ONCE and never loops — a second conflict is real contention and is held", async () => {
    const calls = delDoor({ index: ONE, write: [{ ok: false, conflict: true, current: "{}" }] });
    const res = await deleteReport("sv", ".systemview/report.sv.a.md");
    expect(res).toMatchObject({ ok: false, conflict: true, retried: true });
    expect(res.error).toMatch(/kept changing/);
    expect(calls.write).toHaveLength(2); // twice, not three times, not forever
    expect(calls.del).toHaveLength(0);
  });

  it("does not claim a retry it never made", async () => {
    delDoor({ index: ONE });
    const res = await deleteReport("sv", ".systemview/report.sv.a.md");
    expect(res.retried).toBe(false);
  });

  it("a plain write failure is reported too — ok:false is an answer, not an exception", async () => {
    delDoor({ index: ONE, write: { ok: false, error: "outside the project folder" } });
    const res = await deleteReport("sv", ".systemview/report.sv.a.md");
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/outside the project folder/);
  });
});
