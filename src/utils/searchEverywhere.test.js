import { searchEverywhere, projectCodes } from "./searchEverywhere";
import { setHub } from "./hub";

// A SEARCH THAT HAS NOT BEEN TOLD WHICH PROJECT YET — and the thing it must never do is make a
// project that could not be read look like a project with no matches.

const hubWith = ({ roots, perProject, throwsFor = [] }) =>
  setHub({
    SystemView: {
      projectRoots: async () => roots,
      searchFiles: async (code, opts) => {
        if (throwsFor.includes(code)) throw new Error(`${code} is down`);
        return perProject(code, opts);
      },
    },
  });

const hits = (code, n) =>
  Array.from({ length: n }, (_, i) => ({ path: `${code}/f${i}.js`, line: i + 1, text: `hit ${i}` }));

describe("searching every project at once", () => {
  it("asks every project the registry knows and stamps each hit with where it came from", async () => {
    hubWith({
      roots: { alpha: "/a", beta: "/b" },
      perProject: (code) => ({ ok: true, results: hits(code, 2) }),
    });
    const out = await searchEverywhere({ query: "set" });
    expect(out.searched.sort()).toEqual(["alpha", "beta"]);
    expect(out.hits).toHaveLength(4);
    expect(out.hits.every((h) => h.projectCode === "alpha" || h.projectCode === "beta")).toBe(true);
    expect(out.hits.find((h) => h.path.startsWith("beta")).projectCode).toBe("beta");
  });

  it("REPORTS a project it could not search rather than counting it as empty", async () => {
    hubWith({
      roots: { alpha: "/a", beta: "/b" },
      perProject: (code) => ({ ok: true, results: hits(code, 1) }),
      throwsFor: ["beta"],
    });
    const out = await searchEverywhere({ query: "set" });
    expect(out.searched).toEqual(["alpha"]);
    expect(out.failed).toEqual([{ code: "beta", error: "beta is down" }]);
    // the surface can say "one project could not be read" — it is not told a clean zero
    expect(out.hits).toHaveLength(1);
  });

  it("treats an ok:false answer as a failure, not as no matches", async () => {
    hubWith({
      roots: { alpha: "/a" },
      perProject: () => ({ ok: false, error: "no folder for that project" }),
    });
    const out = await searchEverywhere({ query: "set" });
    expect(out.failed).toEqual([{ code: "alpha", error: "no folder for that project" }]);
    expect(out.searched).toEqual([]);
  });

  it("gives EVERY project the whole budget and trims after, so one busy repo cannot be starved", async () => {
    const asked = [];
    hubWith({
      roots: { alpha: "/a", beta: "/b", gamma: "/g" },
      perProject: (code, opts) => {
        asked.push(opts.max);
        return { ok: true, results: hits(code, code === "alpha" ? 30 : 0) };
      },
    });
    const out = await searchEverywhere({ query: "set", max: 20 });
    expect(asked).toEqual([20, 20, 20]); // not 20/3 each
    expect(out.hits).toHaveLength(20);
    expect(out.hits.every((h) => h.projectCode === "alpha")).toBe(true);
  });

  it("says what the ceiling ate, because a silent trim reads as 'that is all of them'", async () => {
    hubWith({ roots: { alpha: "/a" }, perProject: (c) => ({ ok: true, results: hits(c, 25) }) });
    const out = await searchEverywhere({ query: "set", max: 10 });
    expect(out.dropped).toBe(15);
    expect(out.truncated).toBe(true);
  });

  it("forwards the three flags to every project, unchanged", async () => {
    const seen = [];
    hubWith({
      roots: { alpha: "/a", beta: "/b" },
      perProject: (code, opts) => {
        seen.push(opts);
        return { ok: true, results: [] };
      },
    });
    await searchEverywhere({ query: "set", matchCase: true, regex: true, wholeWord: true });
    expect(seen).toHaveLength(2);
    seen.forEach((o) => expect(o).toMatchObject({ matchCase: true, regex: true, wholeWord: true }));
  });

  it("an empty query asks nothing at all", async () => {
    let called = 0;
    hubWith({ roots: { alpha: "/a" }, perProject: () => { called += 1; return { ok: true, results: [] }; } });
    const out = await searchEverywhere({ query: "   " });
    expect(called).toBe(0);
    expect(out.hits).toEqual([]);
  });

  it("distinguishes the LIST failing from a project failing — nothing was searched, not some of it", async () => {
    setHub({ SystemView: { projectRoots: async () => { throw new Error("hub is down"); } } });
    const out = await searchEverywhere({ query: "set" });
    expect(out.error).toBe("hub is down");
    expect(out.searched).toEqual([]);
    expect(out.failed).toEqual([]);
  });
});

describe("the name half spans projects by the same route", () => {
  it("passes `names` through, so a search-first page does not have one local half", async () => {
    const seen = [];
    setHub({
      SystemView: {
        projectRoots: async () => ({ alpha: "/a", beta: "/b" }),
        searchFiles: async (code, opts) => { seen.push(opts); return { ok: true, results: [] }; },
      },
    });
    await searchEverywhere({ query: "nav", names: true });
    expect(seen.every((o) => o.names === true)).toBe(true);
  });
});

describe("projectCodes", () => {
  it("is the widest list there is, sorted, and empty rather than thrown when the hub is down", async () => {
    setHub({ SystemView: { projectRoots: async () => ({ zeta: "/z", alpha: "/a" }) } });
    expect(await projectCodes()).toEqual(["alpha", "zeta"]);
    setHub({ SystemView: { projectRoots: async () => { throw new Error("down"); } } });
    expect(await projectCodes()).toEqual([]);
  });
});

// ═══ NAMING A PROJECT NARROWS THE QUESTION ═════════════════════════════════════════════════════
//
// Until this existed, "project search" was a LABEL: the new tab put a project in its band, called
// the card Project search, and then asked every repo on the machine anyway. Two names for one scope
// is worse than one name, because the second is a promise the answer does not keep.
describe("scoping to one project", () => {
  it("asks ONLY the project it was given, and says so in what it searched", async () => {
    const asked = [];
    hubWith({
      roots: { alpha: "/a", beta: "/b", gamma: "/g" },
      perProject: (code) => {
        asked.push(code);
        return { ok: true, results: hits(code, 2) };
      },
    });
    const out = await searchEverywhere({ query: "set", project: "beta" });
    expect(asked).toEqual(["beta"]);
    expect(out.searched).toEqual(["beta"]);
    expect(out.hits.every((h) => h.projectCode === "beta")).toBe(true);
  });

  it("still asks every project when it is given none", async () => {
    const asked = [];
    hubWith({
      roots: { alpha: "/a", beta: "/b" },
      perProject: (code) => {
        asked.push(code);
        return { ok: true, results: [] };
      },
    });
    await searchEverywhere({ query: "set" });
    expect(asked.sort()).toEqual(["alpha", "beta"]);
  });

  // A SILENT WIDENING WOULD ANSWER A QUESTION NOBODY ASKED, and it would look like a working search
  // while doing it — twelve repos' worth of hits under a banner naming a project that is not there.
  it("REFUSES a project the machine does not have, rather than falling back to all of them", async () => {
    const asked = [];
    hubWith({
      roots: { alpha: "/a", beta: "/b" },
      perProject: (code) => {
        asked.push(code);
        return { ok: true, results: hits(code, 3) };
      },
    });
    const out = await searchEverywhere({ query: "set", project: "ghost" });
    expect(asked).toEqual([]);
    expect(out.hits).toEqual([]);
    expect(out.searched).toEqual([]);
    expect(out.failed).toEqual([{ code: "ghost", error: "not a project on this machine" }]);
  });
});
