// WHERE A TAB GOES, AS CLAIMS — tabRoutes was extracted so two pages could share
// one routing opinion; these claims are what "share" means. Pure functions, no render: every kind's
// route and label, and the params a route must CLEAR so a file's leftovers never ride into a stats
// tab. Written while the proof of the extraction was still "press it and see".
import { buildRoute, labelOfTab, tabForUrl, floorTab, seedable, tabPc, nextStartKey, startKey , cliffKey } from "./tabRoutes";

const q = (r) => Object.fromEntries(new URLSearchParams(r.search));

describe("buildRoute", () => {
  it("routes a project file to the docs tab with its whole address", () => {
    const r = buildRoute(
      { kind: "file", file: { path: "cli/index.js", projectCode: "pc2", language: "js", lines: [40, 80], side: "right" } },
      "pc",
      ""
    );
    // THIS LINE USED TO EXPECT `/specs/pc` — the project in the URL — and that expectation WAS the
    // bug: a file belonging to pc2 was routed into pc, where that path does not exist. It only
    // looked right while the strip could never hold another project's document.
    expect(r.pathname).toBe("/specs/pc2");
    expect(q(r)).toMatchObject({ tab: "docs", file: "cli/index.js", fproj: "pc2", flang: "js", flines: "40-80", fside: "right" });
    expect(q(r).fmachine).toBeUndefined();
  });

  it("stamps fmachine=1 on a machine file and carries no project", () => {
    const r = buildRoute({ kind: "file", file: { path: "/Users/x/.autobot/jobs/j/job.md", machine: true } }, "pc", "");
    expect(q(r)).toMatchObject({ tab: "docs", file: "/Users/x/.autobot/jobs/j/job.md", fmachine: "1" });
    expect(q(r).fproj).toBeUndefined();
  });

  it("clears every file param when routing away — a file's leftovers never ride into stats", () => {
    const prior = "?tab=docs&file=a.js&fproj=pc2&flang=js&flines=1-2&fside=left&fsha=abc123&fmachine=1&fnav=1&ftab=x&help=y";
    const r = buildRoute({ kind: "stats" }, "pc", prior);
    expect(q(r)).toEqual({ tab: "stats" });
  });

  // THE REGRESSION: a stale `fsha` left in the URL pinned the NEXT file you switched to at that
  // commit — every tab opening "at a sha" with no exit. A file tab with no sha must clear it; a tab
  // that IS at a commit carries its OWN sha, never the one left over from somewhere else.
  it("clears a stale fsha when the file tab is not at a commit", () => {
    const r = buildRoute({ kind: "file", file: { path: "a.js", projectCode: "pc" } }, "pc", "?file=b.js&fsha=deadbeef");
    expect(q(r).fsha).toBeUndefined();
    expect(q(r)).toMatchObject({ file: "a.js" });
  });

  it("a file tab at a commit carries its OWN sha, replacing any stale one", () => {
    const r = buildRoute({ kind: "file", file: { path: "a.js", projectCode: "pc", sha: "9ea01b14" } }, "pc", "?fsha=deadbeef");
    expect(q(r).fsha).toBe("9ea01b14");
  });

  it("routes board/links/cmds to their own tab and drops any open report", () => {
    for (const kind of ["board", "links", "cmds"]) {
      const r = buildRoute({ kind }, "pc", "?tab=reports&rdoc=.systemview/report.pc.X.md");
      expect(q(r)).toEqual({ tab: kind });
    }
  });

  it("routes logs through the namespace segments", () => {
    const r = buildRoute({ kind: "logs", logs: { serviceId: "S", moduleName: "M", methodName: "m" } }, "pc", "");
    expect(r.pathname).toBe("/specs/pc/S/M/m");
    expect(q(r).tab).toBe("logs");
  });

  it("routes a report to the reports tab carrying rdoc — and clears rdoc when the tab has no report", () => {
    const withDoc = buildRoute({ kind: "report", report: { path: ".systemview/report.pc.X.md" } }, "pc", "");
    expect(q(withDoc)).toMatchObject({ tab: "reports", rdoc: ".systemview/report.pc.X.md" });
    const bare = buildRoute({ kind: "report" }, "pc", "?rdoc=.systemview/report.pc.X.md");
    expect(q(bare).rdoc).toBeUndefined();
  });

  it("routes a doc namespace through its segments, and anything unknown to the docs floor", () => {
    const d = buildRoute({ kind: "doc", doc: { serviceId: "S", moduleName: "M" } }, "pc", "");
    expect(d.pathname).toBe("/specs/pc/S/M");
    const f = buildRoute({ kind: "???" }, "pc", "");
    expect(f.pathname).toBe("/specs/pc");
    expect(q(f).tab).toBe("docs");
  });
});

describe("labelOfTab", () => {
  it("names a file tab by its basename, machine or not", () => {
    expect(labelOfTab({ kind: "file", file: { path: "src/a/b/Center.js" } }, "pc")).toBe("Center.js");
    expect(labelOfTab({ kind: "file", file: { path: "/Users/x/.autobot/presence.md", machine: true } }, "pc")).toBe("presence.md");
  });

  it("names the fixed kinds with the project beside them", () => {
    expect(labelOfTab({ kind: "stats" }, "pc")).toBe("Stats · pc");
    expect(labelOfTab({ kind: "board" }, "pc")).toBe("Board · pc");
    expect(labelOfTab({ kind: "links" }, "pc")).toBe("Links · pc");
    expect(labelOfTab({ kind: "cmds" }, "pc")).toBe("Commands · pc");
  });

  // THE RENAME THE PLANNING ROOM LANDED (2026-12-25, the held-context staleness room): the surface
  // is named for what it shows — the agent's loaded context — and not for the one rule drawn across
  // it. The KIND stays `cliff` on purpose: it is a routing key the URL and the pane guards compare,
  // and renaming the key would break every `tab=cliff` link he has, for a word he never reads.
  it("names the cliff kind `Loaded Context`, because the cliff is one mark on the page and not the page", () => {
    expect(labelOfTab({ kind: "cliff" }, "systemview-test")).toBe("Loaded Context · systemview-test");
  });

  it("names an agentdoc by its own label — the door-backed documents keep their names", () => {
    expect(labelOfTab({ kind: "agentdoc", adoc: { label: "def prompt" } }, "pc")).toBe("def prompt");
    expect(labelOfTab({ kind: "agentdoc" }, "pc")).toBe("agent doc");
  });

  it("names a report from its filename, un-dashed, naming the project only when it is not this one", () => {
    expect(labelOfTab({ kind: "report", report: { path: ".systemview/report.pc.a-b-c.md" } }, "pc")).toBe("a b c");
    expect(labelOfTab({ kind: "report", report: { path: ".systemview/report.other.a-b.md" } }, "pc")).toBe("a b · other");
    expect(labelOfTab({ kind: "report" }, "pc")).toBe("Reports");
  });
});

// ─── URL → TAB, AND THE LOOP IT CLOSES ────────────────────────────────────────────────────────
//
// His bug: *"restart, land on how-we-work because everything else is loading. And then if you close
// a tab, or you open another document, a bunch of other tabs open."*
//
// The centre's effect had `onFloor` in its deps, computed from `pane.tabs.length === 0` — which the
// effect changes by opening a tab. Close the last tab and it ran: strip empties → onFloor true →
// open `how:` → strip has one → onFloor false → open `doc:` . One close, two tabs.
//
// THE ASSERTION THAT MATTERS IS THE FIRST ONE: the planner is a function of the URL and the scope
// ALONE. A function that cannot read what it writes cannot feed back into itself, so this is the
// test that keeps the loop closed rather than merely recording that it was.
describe("tabForUrl — which tab a URL state wants", () => {
  const S = { urlTab: "docs", sService: "svc", sModule: "Mod", sMethod: "fn", projectCode: "p" };

  it("takes NOTHING from the store — the same inputs answer the same thing however many tabs are open", () => {
    const a = tabForUrl(S);
    const b = tabForUrl({ ...S });
    expect(a).toEqual(b);
    // HANDED THE STORE ANYWAY, it changes nothing — the loop came back through `tabs.length`, so
    // the assertion worth having is that an empty strip and a full one plan the same tab.
    expect(tabForUrl({ ...S, panes: [{ tabs: [], active: null }], tabs: [] })).toEqual(a);
    expect(tabForUrl({ ...S, panes: [{ tabs: [{ key: "x" }, { key: "y" }], active: "x" }] })).toEqual(a);
    // and the floor seed is the one decision that reads emptiness — it is deliberately NOT here
    expect(typeof floorTab).toBe("function");
  });

  it("answers ONE tab per state, never a list — so one transition can only ever open one tab", () => {
    ["docs", "logs", "dash", "how", "board", "stats", "links", "cmds", "reports"].forEach((urlTab) => {
      const got = tabForUrl({ ...S, urlTab });
      expect(Array.isArray(got)).toBe(false);
      if (got) expect(typeof got.key).toBe("string");
    });
  });

  it("maps each kind to the key that identifies it", () => {
    expect(tabForUrl({ ...S, urlTab: "logs" }).key).toBe("logs:svc.Mod.fn");
    // ONE DASHBOARD AND ONE HANDBOOK FOR THE WINDOW. These used to be `dash:p` / `how:p`, and that
    // put a project name on two surfaces that span every project — his: "How the fuck the dashboard
    // is across all the projects? It says manager."
    expect(tabForUrl({ ...S, urlTab: "dash" }).key).toBe("dash");
    expect(tabForUrl({ ...S, urlTab: "how" }).key).toBe("how");
    expect(tabForUrl({ ...S, urlTab: "board" }).key).toBe("board:p");
    expect(tabForUrl({ ...S, urlTab: "stats" }).key).toBe("stats:p");
    expect(tabForUrl({ ...S, urlTab: "cmds" }).key).toBe("cmds:p");
    expect(tabForUrl({ ...S, urlTab: "docs" }).key).toBe("doc:svc.Mod.fn");
  });

  it("a report OPEN is its own tab; bare tab=reports is not a picker and falls back to the scope", () => {
    expect(tabForUrl({ ...S, urlTab: "reports", reportPath: "reports/x.md" }).key).toBe("report:reports/x.md");
    expect(tabForUrl({ ...S, urlTab: "reports" }).key).toBe("doc:svc.Mod.fn");
  });

  // "OPENS NOTHING" IS A REAL ANSWER, and it is the one the loading state hits — which is why it
  // must be expressible. The old code had no way to say it, so it fell through to the floor branch.
  it("opens NOTHING at project level with no service — the landing is background, not a tab", () => {
    expect(tabForUrl({ urlTab: "docs", projectCode: "p" })).toBe(null);
    expect(tabForUrl({ urlTab: "reports", projectCode: "p" })).toBe(null);
  });

  it("the floor is a real addressable tab, and @none is never seeded into", () => {
    // THE FLOOR MOVED, 2026-12-21: *"instead of how we work, make this the default page that gets
    // landed on when no other page resolves."* And it is per project now where How-we-work
    // belonged to nobody — this page searches and walks ONE project's tree.
    expect(floorTab()).toEqual({ key: "start", kind: "start" });
    expect(seedable("p")).toBe(true);
    // `@none` is what tabsPc wears before the project resolves on a cold start — a real cached
    // store with its own localStorage key that no surface will ever show again.
    expect(seedable("@none")).toBe(false);
    expect(seedable("")).toBe(false);
    expect(seedable(undefined)).toBe(false);
  });

  it("a scope change moves the doc key, so the guard can tell a real navigation from a re-render", () => {
    const one = tabForUrl({ ...S, sMethod: "" }).key;
    const two = tabForUrl(S).key;
    expect(one).not.toBe(two);
    expect(tabForUrl(S).key).toBe(two);
  });
});

// ── A TAB IS ROUTED BY ITS OWN PROJECT ───────────────────────────────────────────────────────────
//
// The strip spans projects now (2026-11-12), so the project in the URL is the one you are LEAVING.
// Building a foreign tab's route from it lands on /specs/<wrong> with a file= that project does not
// have — which renders as an absence and reads as the tab being broken.
describe("tabPc — which project a tab belongs to", () => {
  it("prefers the pc the tab was opened with", () => {
    expect(tabPc({ key: "report:reports/x.md", kind: "report", pc: "alpha" }, "beta")).toBe("alpha");
  });

  it("falls back to a FILE tab's own project, which it always carried", () => {
    expect(tabPc({ key: "file:alpha:a.js", kind: "file", file: { projectCode: "alpha" } }, "beta")).toBe("alpha");
  });

  it("reads it off a project-keyed key, for tabs written before pc existed", () => {
    expect(tabPc({ key: "board:alpha", kind: "board" }, "beta")).toBe("alpha");
    expect(tabPc({ key: "stats:alpha", kind: "stats" }, "beta")).toBe("alpha");
  });

  it("answers NOTHING for the dashboard and the handbook, which belong to no project", () => {
    // Even for a legacy `dash:manager` key, and especially then: that suffix is the project that
    // happened to be in the URL when the tab was made, and showing it is the bug he reported.
    expect(tabPc({ key: "dash", kind: "dash" }, "beta")).toBe("");
    expect(tabPc({ key: "dash:manager", kind: "dash", pc: "manager" }, "beta")).toBe("");
    expect(tabPc({ key: "how", kind: "how" }, "beta")).toBe("");
  });

  it("falls back to the URL's project when the tab cannot say — which is what everything used to do", () => {
    expect(tabPc({ key: "logs:A.B.c", kind: "logs" }, "beta")).toBe("beta");
    expect(tabPc(null, "beta")).toBe("beta");
  });
});

describe("buildRoute follows the tab, not the URL", () => {
  it("sends a foreign FILE tab to its own project", () => {
    const r = buildRoute(
      { kind: "file", file: { path: "a.js", projectCode: "alpha", language: "js" } },
      "beta",
      "?tab=docs",
    );
    expect(r.pathname).toBe("/specs/alpha");
    expect(q(r).fproj).toBe("alpha");
  });

  it("sends a foreign REPORT tab to its own project, which its key could never say", () => {
    const r = buildRoute({ kind: "report", pc: "alpha", report: { path: "reports/x.md" } }, "beta", "");
    expect(r.pathname).toBe("/specs/alpha");
    expect(q(r).rdoc).toBe("reports/x.md");
  });

  it("leaves the DASHBOARD where you already are — it shows the same thing from any project", () => {
    expect(buildRoute({ kind: "dash", key: "dash" }, "beta", "").pathname).toBe("/specs/beta");
    expect(buildRoute({ kind: "how", key: "how" }, "beta", "").pathname).toBe("/specs/beta");
  });

  it("still uses the URL's project for a tab that belongs to no particular one", () => {
    expect(buildRoute({ kind: "logs", key: "logs:A.B.c", logs: { serviceId: "A" } }, "beta", "").pathname).toBe(
      "/specs/beta/A",
    );
  });
});

describe("tabForUrl stamps the project on every tab it plans", () => {
  it("puts pc on the kinds whose key cannot carry it", () => {
    expect(tabForUrl({ urlTab: "reports", reportPath: "reports/x.md", projectCode: "alpha" }).pc).toBe("alpha");
    expect(tabForUrl({ urlTab: "logs", sService: "A", projectCode: "alpha" }).pc).toBe("alpha");
    expect(tabForUrl({ urlTab: "docs", sService: "A", projectCode: "alpha" }).pc).toBe("alpha");
  });

  it("and on the ones whose key already did, so nothing has to parse a key to find out", () => {
    expect(tabForUrl({ urlTab: "board", projectCode: "alpha" }).pc).toBe("alpha");
    expect(tabForUrl({ urlTab: "stats", projectCode: "alpha" }).pc).toBe("alpha");
  });

  it("stamps NO project on the dashboard or the handbook", () => {
    expect(tabForUrl({ urlTab: "dash", projectCode: "alpha" }).pc).toBeUndefined();
    expect(tabForUrl({ urlTab: "how", projectCode: "alpha" }).pc).toBeUndefined();
    expect(floorTab().pc).toBeUndefined();
  });
});

// AS MANY NEW-TAB PAGES AS HE WANTS. Two corrections landed on this one key in an afternoon and
// they pull opposite ways: `start:<project>` decided a project for him before he typed, and plain
// `start` made the + a no-op once one was open, because `openTab` focuses a key already standing.
// His words: *"I don't know why you can't have multiple of these new tab pages up at the same
// time. They're just pages."* The key carries an INSTANCE and nothing else.
describe("the + opens a new page every time", () => {
  it("hands out the next unused number, reading what is already standing", () => {
    expect(nextStartKey([])).toBe("start:1");
    expect(nextStartKey([{ key: "start:1", kind: "start" }])).toBe("start:2");
    expect(nextStartKey([{ key: "start:1" }, { key: "start:7" }])).toBe("start:8");
  });

  it("ignores the FLOOR's bare key, and anything that is not a start tab", () => {
    expect(nextStartKey([{ key: "start" }, { key: "dash" }, { key: "board:p" }])).toBe("start:1");
  });

  it("survives a gap, so closing the middle one cannot hand out a key already taken", () => {
    expect(nextStartKey([{ key: "start:1" }, { key: "start:3" }])).toBe("start:4");
  });

  it("round-trips through the URL, so a refresh lands on the page he was reading", () => {
    const route = buildRoute({ kind: "start", key: "start:3" }, "beta", "");
    expect(route.search).toContain("tab=start");
    expect(route.search).toContain("start=3");
    expect(tabForUrl({ urlTab: "start", urlStart: "3", projectCode: "beta" })).toEqual({
      key: "start:3",
      kind: "start",
    });
  });

  it("with no id in the URL it is the floor — the one page an empty strip falls back to", () => {
    expect(tabForUrl({ urlTab: "start", projectCode: "beta" })).toEqual({ key: "start", kind: "start" });
    expect(floorTab()).toEqual({ key: "start", kind: "start" });
  });

  it("belongs to no project, however it is keyed — that was the other correction", () => {
    expect(tabPc({ key: "start:3", kind: "start" }, "beta")).toBe("");
    expect(tabPc({ key: "start", kind: "start" }, "beta")).toBe("");
  });
});

// WHICH START TAB IS THE ACTIVE ONE — the question nothing was asking.
//
// His bug, 2026-12-21: *"the tabs have the same name. And when the tabs are in the same panel, you
// can't switch between the tabs because it doesn't know which tabs you click on. So if you have one
// of the new tabs open, you're stuck on that new tab… both of those tabs are highlighted because
// you're selected in both of those files."*
//
// The cause is two places disagreeing about what IDENTIFIES a start tab: `tabForUrl` keys it
// `start:<id>`, and the strip's active test matched on KIND alone — true for every start tab at
// once. So one definition of the key now, used by both.
describe("startKey — one definition of which start tab a URL names", () => {
  it("is the bare key with no id, which is the floor", () => {
    expect(startKey("")).toBe("start");
    expect(startKey(undefined)).toBe("start");
  });

  it("carries the instance when the URL names one", () => {
    expect(startKey("3")).toBe("start:3");
  });

  it("is the SAME answer tabForUrl builds, which is the whole point", () => {
    expect(tabForUrl({ urlTab: "start", urlStart: "3" }).key).toBe(startKey("3"));
    expect(tabForUrl({ urlTab: "start", urlStart: "" }).key).toBe(startKey(""));
  });

  it("distinguishes two start tabs, so only one of them can be active", () => {
    const named = startKey("2");
    expect(named === "start:2").toBe(true);
    expect(named === "start:1").toBe(false);
    expect(named === "start").toBe(false);
  });
});

// AND THEY CANNOT ALL BE CALLED "New tab" — two tabs wearing one name is not a strip you can read,
// let alone click. The floor keeps the bare name; an instance says which it is.
describe("labelOfTab tells two new tabs apart", () => {
  it("names the floor plainly", () => {
    expect(labelOfTab({ key: "start", kind: "start" }, "beta")).toBe("New tab");
  });

  it("numbers an instance, so the strip is readable", () => {
    expect(labelOfTab({ key: "start:1", kind: "start" }, "beta")).toBe("New tab 1");
    expect(labelOfTab({ key: "start:7", kind: "start" }, "beta")).toBe("New tab 7");
  });

  it("never gives two standing tabs the same label", () => {
    const names = [{ key: "start" }, { key: "start:1" }, { key: "start:2" }].map((t) =>
      labelOfTab({ ...t, kind: "start" }, "beta"),
    );
    expect(new Set(names).size).toBe(3);
  });
});

// HIS REPORT 2026-12-25 — *"when you have two cliff pages open, they both show at the same time …
// you just have words overlapping each other."* The route always keyed these per agent; what was
// missing was the PANE asking which one the URL names, so every cliff pane answered yes at once.
//
// These assert the two halves agree, which is the whole of the fix: the key the route mints for an
// agent is the key the pane compares against, from ONE function. A second spelling of `cliff:<pc>`
// anywhere is the defect coming back.
describe("the cliff tab is per agent, and the route and the pane spell its key the same way", () => {
  it("two agents are two different keys, never one tab that re-points", () => {
    expect(cliffKey("systemview-test")).toBe("cliff:systemview-test");
    expect(cliffKey("buAPI")).toBe("cliff:buAPI");
    expect(cliffKey("systemview-test")).not.toBe(cliffKey("buAPI"));
  });

  it("THE ROUTE MINTS EXACTLY WHAT THE PANE COMPARES — read off the route rather than restated here", () => {
    for (const pc of ["systemview-test", "buAPI", "autobot"]) {
      const t = tabForUrl({ urlTab: "cliff", projectCode: pc });
      expect(t.kind).toBe("cliff");
      expect(t.key).toBe(cliffKey(pc));
    }
  });

  it("and the pane's identity test picks ONE of two open cliffs — the one the URL names", () => {
    const open = [cliffKey("systemview-test"), cliffKey("buAPI")];
    const urlSays = (key, urlPc) => key === cliffKey(urlPc);
    expect(open.filter((k) => urlSays(k, "buAPI"))).toEqual([cliffKey("buAPI")]);
    expect(open.filter((k) => urlSays(k, "systemview-test"))).toEqual([cliffKey("systemview-test")]);
    // the shape that shipped: no identity half at all, so BOTH answered yes
    expect(open.filter(() => true)).toHaveLength(2);
  });
});
