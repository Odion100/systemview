import React from "react";
import { render, fireEvent, within } from "@testing-library/react";
import ReportsTile, { bandOf, bandsFrom } from "./ReportsTile";

// F · THE READING QUEUE — what the tile claims, held here.
//
// The argument under test is the ORDER: the clock starts at first read, so an unopened report is
// a debt that never resolves itself and an expiring one is the retention mechanic working. If the
// bands ever come back in countdown order, these go red.

const NOW = Date.now();
const DAY = 86400000;

// THE FIXTURE IS `docs`, NEVER HAND-BUILT BANDS. The tile derives its cards through
// `dashboard()`, so a fixture that skips that step renders an empty tile and every assertion
// fails for a reason that has nothing to do with the thing under test.
const doc = (row, text) => ({ row: { project: "p", at: NOW - DAY, ...row }, text });

const REPORT = (id, { project = "p", retain = "14d", openedAt, as = "account", retired, stale } = {}) =>
  doc(
    {
      id,
      kind: "report",
      project,
      path: `.systemview/report.${project}.${id}.md`,
      openedAt,
      stale,
      state: { retain, subtype: as, retired, parsed: NOW },
    },
    `::report{id=${id} as=${as} retain=${retain}}\n\n# ${id}\n`,
  );

const RFC = doc(
  { id: "RFC-001", kind: "rfc", path: "RFCs/RFC-001.md", state: { verdict: "approved", parsed: NOW } },
  "# RFC-001 — a design\n\n::rfc{id=RFC-001}\n",
);

const data = (docs, over = {}) => ({
  read: true,
  error: "",
  docs,
  allDocs: docs,
  roots: { p: "/p", q: "/q" },
  beat: 0,
  open: jest.fn(),
  only: null,
  setOnly: jest.fn(),
  filtering: false,
  ...over,
});

const mount = (docs, over) => render(<ReportsTile data={data(docs, over)} />).container;
const bandAt = (c, i) => c.querySelectorAll(".dbf-band")[i];
const names = (band) => [...band.querySelectorAll(".dbf-row__name")].map((n) => n.textContent.replace("∗", "").trim());

describe("which band a card belongs to", () => {
  // THE ONE THAT IS ACTUALLY EASY TO GET WRONG. `reportCard` sets `unread` from `windowMs != null
  // && !openedAt`, which is TRUE of a retired report nobody ever opened — reading the flags in
  // declaration order files a dead report in the queue of things waiting to be read.
  it("a retired report nobody ever opened is outside the clock, not waiting to be read", () => {
    expect(bandOf({ retired: true, unread: true })).toBe("outside");
  });

  it("permanent and undeclared are outside it too — neither has a window to run", () => {
    expect(bandOf({ permanent: true })).toBe("outside");
    expect(bandOf({ undeclared: true })).toBe("outside");
  });

  it("a running clock is the running band, an unstarted one is the queue", () => {
    expect(bandOf({ counting: true })).toBe("running");
    expect(bandOf({ unread: true })).toBe("waiting");
  });

  // NOTHING MAY BE DROPPED. A card that matched no band would vanish from the surface, which
  // reads as a report that was never filed.
  it("every card lands in exactly one band", () => {
    const cards = [
      { key: "a", unread: true },
      { key: "b", counting: true, left: 1 },
      { key: "c", permanent: true },
      { key: "d", undeclared: true },
      { key: "e", retired: true, unread: true },
      { key: "f" },
    ];
    const bands = bandsFrom(cards);
    expect(bands.reduce((n, b) => n + b.n, 0)).toBe(cards.length);
    expect(bands.map((b) => b.id)).toEqual(["waiting", "running", "outside"]);
  });
});

describe("the unopened pile leads", () => {
  const MIX = [
    REPORT("r-unread"),
    REPORT("r-running", { openedAt: NOW - DAY }),
    REPORT("r-going", { retain: "4d", openedAt: NOW - 2 * DAY }),
    REPORT("r-kept", { retain: "permanent" }),
  ];

  // THE WHOLE POINT OF VIEW, in one assertion: the first column is the one nothing is happening
  // to, because it is the only one that needs a person.
  it("the first band is the one nobody has opened", () => {
    const c = mount(MIX);
    expect(within(bandAt(c, 0)).getByText("nobody has opened these")).toBeTruthy();
    expect(names(bandAt(c, 0))).toEqual(["r-unread"]);
  });

  it("the running clocks come second and what has no clock at all comes last", () => {
    const c = mount(MIX);
    expect(within(bandAt(c, 1)).getByText("opened, and the window is running")).toBeTruthy();
    expect(within(bandAt(c, 2)).getByText("outside the clock")).toBeTruthy();
    expect(names(bandAt(c, 2))).toEqual(["r-kept"]);
  });

  // *"The reason I know it's an approval is because it says it above."* Each band states what its
  // state MEANS, so three columns of names never have to be inferred from their order.
  it("every band says what it means, under its own heading", () => {
    const c = mount(MIX);
    expect([...c.querySelectorAll(".dbf-band__means")]).toHaveLength(3);
    expect(c.textContent).toContain("their clocks have not started");
  });

  it("and the count of unopened reports is on the head, where it can be read without counting", () => {
    expect(mount(MIX).querySelector(".dbf__count").textContent).toContain("4 filed · 1 nobody has opened");
  });
});

describe("the words on a row are retainLine's", () => {
  // THE COST OF READING, which is the sentence this tile most wants in front of him: pressing the
  // arrow is what starts the clock, and the unread row already says how long that clock will be.
  it("an unopened row carries the after-first-read sentence verbatim", () => {
    const c = mount([REPORT("r-unread", { retain: "30d" })]);
    expect(within(bandAt(c, 0)).getByText("retires 30 days after first read")).toBeTruthy();
  });

  it("a running row carries the countdown, and nothing on the page computes one", () => {
    const c = mount([REPORT("r-running", { retain: "14d", openedAt: NOW - 4 * DAY })]);
    expect(within(bandAt(c, 1)).getByText("retires in 10 days")).toBeTruthy();
  });

  // THE TWO SILENCES THAT GET A STATE NAME INSTEAD. `retainLine` says nothing for either, and
  // what goes in its place is a fact off the card's own flags — never a span.
  // `retain: ""` is what an undeclared window looks like to `parseRetain` — the leaf carried no
  // `retain=` at all. It is spelled as an empty string rather than `undefined` because the helper's
  // own default would swallow that and hand back a 14-day window.
  it("a report with no declared retention says so, and a retired one says it is retired", () => {
    const c = mount([REPORT("r-none", { retain: "" }), REPORT("r-dead", { retired: true })]);
    const outside = bandAt(c, 2);
    expect(within(outside).getByText("no retention declared")).toBeTruthy();
    expect(within(outside).getByText("retired")).toBeTruthy();
  });

  it("a permanent report says permanent", () => {
    const c = mount([REPORT("r-kept", { retain: "permanent" })]);
    expect(within(bandAt(c, 2)).getByText("permanent")).toBeTruthy();
  });

  // A row never prints `left`. It is the sort key and a second opinion about the same deadline.
  it("no row prints a raw millisecond count", () => {
    const c = mount([REPORT("r-running", { openedAt: NOW - DAY })]);
    expect(c.textContent).not.toMatch(/\d{7,}/);
  });
});

describe("the running band is ordered by the clock", () => {
  const RUNNING = [
    REPORT("r-slow", { retain: "30d", openedAt: NOW - DAY }),
    REPORT("r-gone-soon", { retain: "4d", openedAt: NOW - 3.5 * DAY }),
    REPORT("r-middling", { retain: "14d", openedAt: NOW - DAY }),
  ];

  it("the one with least left leads, and it is marked as going", () => {
    const c = mount(RUNNING);
    expect(names(bandAt(c, 1))).toEqual(["r-gone-soon", "r-middling", "r-slow"]);
    expect(bandAt(c, 1).querySelectorAll(".dbf-row.is-urgent")).toHaveLength(1);
    expect(bandAt(c, 1).querySelector(".dbf-row").className).toContain("is-urgent");
  });
});

describe("the arrow is the whole door", () => {
  const ONE = [REPORT("r-unread")];

  it("pressing it travels to the document", () => {
    const opened = [];
    const c = mount(ONE, { open: (x) => opened.push(x) });
    fireEvent.click(c.querySelector(".dbf-row__go"));
    expect(opened).toEqual([{ project: "p", path: ".systemview/report.p.r-unread.md" }]);
  });

  // Travel happens through an explicit symbol, never by clicking a card body.
  it("and pressing the row itself does nothing — there is no other press on a report", () => {
    const opened = [];
    const c = mount(ONE, { open: (x) => opened.push(x) });
    fireEvent.click(c.querySelector(".dbf-row__body"));
    fireEvent.click(c.querySelector(".dbf-row"));
    expect(opened).toHaveLength(0);
  });
});

describe("what the tile refuses to draw", () => {
  // AN UNMEASURED NOTHING IS NOT A NOTHING. "You have no reports" and "nothing came back" are
  // different sentences and only one of them is ever safe to show.
  it("a read that has not landed draws the reading line, never an empty queue", () => {
    const c = mount([], { read: false });
    expect(c.textContent).toContain("reading the registry");
    expect(c.querySelector(".dbf-band")).toBeNull();
  });

  it("a failed read says the registry could not be read, and says why", () => {
    const c = mount([], { read: false, error: "no such door" });
    expect(c.textContent).toContain("no such door");
  });

  it("a measured empty registry says no reports are registered", () => {
    const c = mount([RFC]);
    expect(c.querySelector(".dbf__none").textContent).toContain("no reports are registered");
  });

  // THE EXCLUSION IS ARGUABLE RATHER THAN SILENT, and the number is of REPORTS — `totals.fixtures`
  // counts every kind's, and a reports tile reporting the RFC fixtures as its own omission is a
  // worse answer than no number.
  it("proof fixtures are left out and counted out loud", () => {
    const c = mount([REPORT("r-unread"), REPORT("MOCK-REPORT")]);
    expect(names(bandAt(c, 0))).toEqual(["r-unread"]);
    expect(c.querySelector(".dbf__count").textContent).toContain("1 proof fixture hidden");
  });

  it("nothing on the tile is an RFC, an arc or a gap", () => {
    const c = mount([RFC, REPORT("r-unread")]);
    expect(c.textContent).not.toContain("RFC-001");
  });
});

describe("a long band", () => {
  const MANY = Array.from({ length: 11 }, (_, i) => REPORT(`r-${String(i).padStart(2, "0")}`));

  it("shows the first eight and offers the rest, rather than pushing the other bands off", () => {
    const c = mount(MANY);
    expect(names(bandAt(c, 0))).toHaveLength(8);
    const more = within(bandAt(c, 0)).getByText("3 more");
    fireEvent.click(more);
    expect(names(bandAt(c, 0))).toHaveLength(11);
  });
});

describe("the file moving under a report", () => {
  // The registry row is a cache of the last parse, and `stale` is the lag — the one thing that can
  // make the words beside a name wrong.
  it("is marked on the row", () => {
    const c = mount([REPORT("r-unread", { stale: true })]);
    expect(c.querySelector(".dbf-row__stale")).toBeTruthy();
    expect(c.querySelectorAll(".dbf-row__stale")).toHaveLength(1);
  });
});
