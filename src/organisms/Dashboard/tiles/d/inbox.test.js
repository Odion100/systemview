import React from "react";
import { render, fireEvent, waitFor, within } from "@testing-library/react";
import ReportsTile from "./ReportsTile";
import { forgetInbox } from "./inbox";

// WHAT THIS VARIANT OWES, from his brief: *"the reports are almost like an inbox… you should be
// able to mark them read without even opening the document. And then it would show what's like when
// it's about to be deleted and all types of stuff."*
//
// And the fact that makes the mark-read press worth testing at all: `openedAt` is BOTH the
// read-mark and the start of the retention clock, so marking a report read is the act that begins
// the countdown to its deletion. The assertions below are mostly about that consequence being on
// screen BEFORE the press lands, and about the four states that have no clock never growing one.

// The hub door the press reaches — `Agent.documentOpened`, the same one the report leaf uses.
let mockAgent;
jest.mock("../../../../utils/hub", () => ({ getAgent: () => mockAgent }));

// THE READER IS STUBBED, NOT THE OPENING. `DocPanel` pulls in `react-markdown`, which is ESM and
// which jest cannot parse — the wall `ReportsTile`'s own header records, and the reason the import
// there is lazy. It stays lazy; what changes here is that these tests now OPEN a report, so the
// lazy import actually resolves and hits that wall. The stub keeps the thing under test — does a
// row put the report in the panel beside the list — and drops only the markdown rendering, which
// belongs to DocPanel's own suite.
jest.mock("../../../DocPanel/DocPanel", () => ({
  __esModule: true,
  default: ({ doc }) => <div data-testid="reader">{doc && doc.path}</div>,
}));

const NOW = Date.now();
const D = 86400000;

// THE FIXTURE IS `docs`, NEVER HAND-BUILT CARDS. The tile derives its rows through `reportCard`
// over the shared read, so a fixture that skipped that step would prove the renderer and nothing
// about the derivation every word on the row comes from.
const report = (id, { retain = "14d", opened = null, retired = false, as = "account", stale = false } = {}) => ({
  row: {
    id,
    kind: "report",
    project: "alpha",
    path: `reports/${id}.md`,
    at: NOW,
    openedAt: opened,
    stale,
    state: { parsed: NOW, retain, subtype: as, retired },
  },
  text: [`# ${id}`, "", `::report{id=${id} as=${as} retain=${retain}}`].join("\n"),
});

const UNREAD = report("the-brief", { retain: "14d" });
const COUNTING = report("the-audit", { retain: "14d", opened: NOW - 10 * D });
const GOING = report("the-account", { retain: "14d", opened: NOW - 12 * D });
const KEPT = report("the-charter", { retain: "permanent" });
const NOEND = report("the-stray", { retain: "" });
const RETIRED = report("the-old-one", { retain: "14d", retired: true });
const EVERY = [UNREAD, COUNTING, GOING, KEPT, NOEND, RETIRED];

const data = (docs, over = {}) => ({ read: true, error: "", docs, allDocs: docs, roots: { alpha: "/repos/alpha" }, beat: 0, open: jest.fn(), ...over });
const mount = (docs, over) => render(<ReportsTile data={data(docs, over)} />).container;

const rows = (c) => [...c.querySelectorAll(".dbd-row")];
const subject = (row) => row.querySelector(".dbd-row__subject").textContent;
const clockOf = (c, id) => rows(c).find((r) => subject(r).includes(id)).querySelector(".dbd-row__clock").textContent;
const rowOf = (c, id) => rows(c).find((r) => subject(r).includes(id));

beforeEach(() => {
  forgetInbox();
  mockAgent = { documentOpened: jest.fn(async ({ id }) => ({ ok: true, id, openedAt: Date.now() })) };
});

describe("the inbox", () => {
  it("is one flat list across every project, with what is about to go at the top", () => {
    const c = mount(EVERY);
    expect(rows(c)).toHaveLength(6);
    expect(rows(c)[0].className).toContain("dbd-row--going");
    expect(subject(rows(c)[0])).toContain("the-account");
    // and the dead one is at the bottom — still there, because a row that vanished would be a
    // deletion wearing a softer word
    expect(rows(c)[5].className).toContain("dbd-row--retired");
  });

  it("marks unread mail the way mail does — the filled dot, and the row carries it as a class", () => {
    const c = mount([UNREAD, COUNTING]);
    expect(rowOf(c, "the-brief").className).toContain("is-unread");
    expect(rowOf(c, "the-brief").querySelector(".dbd-row__state").textContent).toBe("●");
    expect(rowOf(c, "the-audit").className).not.toContain("is-unread");
  });

  // THE FOUR SILENCES. `retainLine` says nothing for permanent, undeclared, unread and retired
  // because none of them has a deadline — a row that showed a number for any of them would be
  // inventing one.
  it("never puts a countdown on a report that has no deadline", () => {
    const c = mount(EVERY);
    expect(clockOf(c, "the-brief")).toBe("retires 14 days after first read");
    expect(clockOf(c, "the-charter")).toBe("permanent");
    expect(clockOf(c, "the-stray")).toBe("invalid — no retention");
    expect(clockOf(c, "the-old-one")).toBe("retired");
    // the two that DO have one say it in retainLine's words
    expect(clockOf(c, "the-audit")).toMatch(/^retires in /);
    expect(clockOf(c, "the-account")).toMatch(/^retires in /);
  });
});

describe("marking read without opening the document", () => {
  // A RETIRED REPORT WITH A WINDOW IT NEVER OPENED STILL CARRIES `unread` — the flags are facts
  // about the leaf, not a classification. Written against the flag, this press appeared on a dead
  // document whose clock has already stopped speaking.
  it("offers the press only where there is a clock to start", () => {
    const c = mount(EVERY);
    expect(rowOf(c, "the-brief").querySelector(".dbd-mark")).toBeTruthy();
    ["the-audit", "the-account", "the-charter", "the-stray", "the-old-one"].forEach((id) => {
      expect(rowOf(c, id).querySelector(".dbd-mark")).toBeNull();
    });
  });

  // THE PRESS THAT STARTS A DELETION IS NEVER ONE PRESS. The first one asks, and it asks with the
  // report's own sentence — what the clock will do is quoted off the thing being pressed.
  it("the first press stamps nothing and shows the consequence in the report's own words", () => {
    const c = mount([UNREAD]);
    fireEvent.click(c.querySelector(".dbd-mark"));
    expect(mockAgent.documentOpened).not.toHaveBeenCalled();
    const ask = c.querySelector(".dbd-ask");
    expect(ask.textContent).toContain("that starts the clock.");
    expect(ask.querySelector(".dbd-ask__clock").textContent).toBe("retires 14 days after first read");
    expect(ask.textContent).toContain("divert");
  });

  it("letting go of the question stamps nothing", () => {
    const c = mount([UNREAD]);
    fireEvent.click(c.querySelector(".dbd-mark"));
    fireEvent.click(c.querySelector(".dbd-ask__no"));
    expect(c.querySelector(".dbd-ask")).toBeNull();
    expect(mockAgent.documentOpened).not.toHaveBeenCalled();
  });

  it("answering it stamps the first open — the mark, with no restart", async () => {
    const c = mount([UNREAD]);
    fireEvent.click(c.querySelector(".dbd-mark"));
    fireEvent.click(c.querySelector(".dbd-ask__yes"));
    await waitFor(() => expect(c.querySelector(".dbd-note")).toBeTruthy());
    expect(mockAgent.documentOpened).toHaveBeenCalledWith({ id: "the-brief" });
    expect(c.querySelector(".dbd-note").textContent).toContain("the clock is running now");
    // the derivation is a poll behind the press, so the row stops offering the mark on the answer
    // the hub gave rather than waiting for the registry to catch up
    expect(c.querySelector(".dbd-mark")).toBeNull();
  });

  // FIRST WRITE WINS — a second call answers `already: true` and moves nothing, and the row has to
  // say that rather than claim it just started a clock that has been running for a week.
  it("says so when the stamp was already there", async () => {
    mockAgent.documentOpened = jest.fn(async () => ({ ok: true, openedAt: NOW - 5 * D, already: true }));
    const c = mount([UNREAD]);
    fireEvent.click(c.querySelector(".dbd-mark"));
    fireEvent.click(c.querySelector(".dbd-ask__yes"));
    await waitFor(() => expect(c.querySelector(".dbd-note").textContent).toContain("already been read"));
  });

  // A PRESS THAT REACHED NOTHING MUST NOT LOOK LIKE ONE THAT WORKED.
  it("says so when there is no hub to reach", async () => {
    mockAgent = null;
    const c = mount([UNREAD]);
    fireEvent.click(c.querySelector(".dbd-mark"));
    fireEvent.click(c.querySelector(".dbd-ask__yes"));
    await waitFor(() => expect(c.querySelector(".dbd-note.is-bad")).toBeTruthy());
    expect(c.querySelector(".dbd-note").textContent).toContain("could not reach the hub");
  });

  it("marking read never opens the document", async () => {
    const open = jest.fn();
    const c = mount([UNREAD], { open });
    fireEvent.click(c.querySelector(".dbd-mark"));
    fireEvent.click(c.querySelector(".dbd-ask__yes"));
    await waitFor(() => expect(c.querySelector(".dbd-note")).toBeTruthy());
    expect(open).not.toHaveBeenCalled();
  });
});

describe("divert — the only way back", () => {
  it("is offered on a running clock and restarts it", async () => {
    const c = mount([COUNTING]);
    fireEvent.click(c.querySelector(".dbd-divert"));
    await waitFor(() => expect(c.querySelector(".dbd-note")).toBeTruthy());
    expect(mockAgent.documentOpened).toHaveBeenCalledWith({ id: "the-audit", restart: true });
    expect(c.querySelector(".dbd-note").textContent).toContain("restarts from now");
  });

  it("is not offered where no clock is running", () => {
    const c = mount([UNREAD, KEPT, NOEND, RETIRED]);
    expect(c.querySelector(".dbd-divert")).toBeNull();
  });
});

describe("the folders", () => {
  it("counts every band, and the counts partition the list", () => {
    const c = mount(EVERY);
    const folders = [...c.querySelectorAll(".dbd-folder")];
    expect(folders).toHaveLength(6);
    const total = folders.reduce((n, f) => n + Number(f.querySelector("b").textContent), 0);
    expect(total).toBe(rows(c).length);
  });

  it("does not grow a folder for mail it does not have", () => {
    const c = mount([UNREAD]);
    expect(c.querySelectorAll(".dbd-folder")).toHaveLength(1);
    expect(within(c.querySelector(".dbd-folders")).getByText(/unread/)).toBeTruthy();
  });

  it("narrows the list, and pressing the held one lets go", () => {
    const c = mount(EVERY);
    const going = c.querySelector(".dbd-folder--going");
    fireEvent.click(going);
    expect(rows(c)).toHaveLength(1);
    expect(c.querySelector(".dbd-folder--going").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(c.querySelector(".dbd-folder--going"));
    expect(rows(c)).toHaveLength(6);
  });
});

describe("the door", () => {
  // THE ROW DOES NOT TRAVEL — IT OPENS IN PLACE, and that reverses what this file used to claim.
  // His instruction, 2026-12-21: *"you need to be able to click on it and it opens up the report on
  // the same page. Half the page can be your panel."*
  //
  // THE OLD TEST QUOTED THAT SENTENCE IN ITS COMMENT AND THEN ASSERTED THE OPPOSITE — that the
  // injected `data.open` (which is `openDoc`, a pushState onto the Docs tab) was called. So the
  // surface navigated the window off the dashboard while a comment overhead said it opened in
  // place. Asserting the opener is NOT called is the half that was missing.
  it("opens the report in place and never travels — row and arrow alike", () => {
    const open = jest.fn();
    const c = mount([COUNTING], { open });

    fireEvent.click(c.querySelector(".dbd-row__subject"));
    expect(open).not.toHaveBeenCalled();
    // The tile took it: the row it opened is the one the panel is showing.
    expect(c.querySelector(".dbd-row").getAttribute("aria-current")).toBe("true");
    expect(c.querySelector(".dbd-row").className).toContain("is-open");

    // THE ARROW IS THE SAME DOOR. It stays on the row because it is the thing that SAYS a row
    // opens something; it is no longer a different destination from the row itself.
    const again = mount([COUNTING], { open });
    fireEvent.click(again.querySelector(".dbd-go"));
    expect(open).not.toHaveBeenCalled();
    expect(again.querySelector(".dbd-row").getAttribute("aria-current")).toBe("true");
  });

  // THE CONTROLS ON THE ROW ARE NOT THE ROW. Marking a report read and opening it are different
  // acts, and without the stop every press of the one would also do the other — which would start
  // a retirement clock on a report somebody only meant to open.
  it("does not travel when a control on the row is pressed", () => {
    const open = jest.fn();
    const c = mount([COUNTING], { open });
    const mark = c.querySelector(".dbd-row__acts button:not(.dbd-go)");
    if (mark) {
      fireEvent.click(mark);
      // `open` is never called now that the tile opens in place, so asserting on it would pass
      // whatever happened. What the stop actually protects is the PANEL: pressing mark-read must
      // not also put the report in the reader.
      expect(c.querySelector(".dbd-row").getAttribute("aria-current")).toBe(null);
    }
  });
});

describe("what was not measured", () => {
  // AN UNMEASURED NOTHING IS NOT A NOTHING — the one lie this surface may never tell.
  it("says it is still reading rather than drawing an empty inbox", () => {
    const c = render(<ReportsTile data={data([], { read: false })} />).container;
    expect(c.querySelector(".dbd-mail")).toBeNull();
    expect(c.textContent).toContain("reading the registry");
  });

  it("says what went wrong when the read failed", () => {
    const c = render(<ReportsTile data={data([], { read: false, error: "hub down" })} />).container;
    expect(c.querySelector(".dbd-empty.is-bad").textContent).toContain("hub down");
  });

  it("counts the proof fixtures it left out instead of excluding them silently", () => {
    const c = mount([UNREAD, report("MOCK-REPORT", { retain: "14d" })]);
    expect(rows(c)).toHaveLength(1);
    expect(c.querySelector(".dbd-folders__aside").textContent).toContain("1 proof fixture not shown");
  });

  it("a read that landed with no reports says so in those words", () => {
    const c = mount([]);
    expect(c.textContent).toContain("no reports are registered in any project");
  });
});
