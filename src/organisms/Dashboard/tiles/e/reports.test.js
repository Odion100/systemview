import React from "react";
import { render, fireEvent, within } from "@testing-library/react";
import ReportsTile from "./ReportsTile";
import { pileFrom, forgetPile } from "./pile";

// WHAT E CLAIMS, held to its answers.
//
// The tile is a point of view about ONE mechanic — the retention clock starts at the first read,
// not at filing — so these are the claims that mechanic makes: the seam puts an unread report on
// one side and a running one on the other, `retainLine`'s own sentence appears verbatim on both,
// the thing about to be destroyed leads its column, and the four silences land outside the clock
// rather than being given a deadline they do not have.

const DAY = 86400000;
const NOW = Date.now();

const doc = (row, text) => ({ row: { project: "alpha", at: NOW, ...row }, text });

// THE FIXTURE IS `docs`, NOT CARDS. `reportCard` is the derivation under test — a fixture of
// hand-built cards would skip it and every assertion below would be about the test's own object.
const report = (title, over = {}) => {
  const { project = "alpha", retain = "7d", as = "account", openedAt = null, retired = false, retiredAs = "", path, stale = false } = over;
  const id = title.toLowerCase().replace(/\s+/g, "-");
  const state = { subtype: as, parsed: NOW, retired, retiredAs };
  if (retain) state.retain = retain;
  return doc(
    {
      id,
      kind: "report",
      project,
      openedAt,
      stale,
      path: path || `.systemview/report.${project}.${id}.md`,
      state,
    },
    [`# ${title}`, "", `::report{id="${id}" as=${as}${retain ? ` retain=${retain}` : ""}}`, "", "an account."].join("\n"),
  );
};

const data = (docs, over = {}) => ({ read: true, error: "", docs, allDocs: docs, roots: { alpha: "/repos/alpha" }, beat: 0, open: jest.fn(), ...over });
const mount = (docs, over) => render(<ReportsTile data={data(docs, over)} />).container;
const titles = (scope) => [...scope.querySelectorAll(".dbe-card__title")].map((n) => n.textContent);

// A FRESH FOLD PER MOUNT. `pileOf` keeps a two-slot cache keyed on the identity of `docs`, which is
// the whole point of it — two tiles on one surface must not fold at two different `Date.now()`s —
// and a test that reused a fixture array would be served the previous mount's answer.
beforeEach(() => forgetPile());

describe("the seam — which side of the first read a report is on", () => {
  const UNREAD = report("Never opened");
  const RUNNING = report("Opened a while ago", { retain: "30d", openedAt: NOW - DAY });

  it("puts a report with no first read on the BEFORE side and one with a running clock on the AFTER side", () => {
    const c = mount([UNREAD, RUNNING]);
    expect(titles(c.querySelector(".dbe-side--before"))).toEqual(["Never opened"]);
    expect(titles(c.querySelector(".dbe-side--after"))).toEqual(["Opened a while ago"]);
  });

  // THE SAME SENTENCE, TWICE, AND IT IS `retainLine`'S BOTH TIMES — once as the price of reading
  // and once as the deadline reading bought. Asserted as the exact words because a clock this
  // tile worded itself would be arithmetic nobody checked.
  it("carries the clock's own words on both sides, and computes neither", () => {
    const c = mount([UNREAD, RUNNING]);
    expect(within(c.querySelector(".dbe-side--before")).getByText("retires 7 days after first read")).toBeTruthy();
    expect(within(c.querySelector(".dbe-side--after")).getByText("retires in 29 days")).toBeTruthy();
  });

  it("says how many clocks have not started, and that none of them is expiring", () => {
    const c = mount([UNREAD, RUNNING]);
    const before = c.querySelector(".dbe-side--before .dbe-side__says").textContent;
    expect(before).toContain("1 clock not started");
    expect(before).toContain("nothing here is expiring");
  });
});

describe("the running column", () => {
  // THE ORDER IS THE ONLY QUANTITATIVE CLAIM THIS TILE MAKES. `left` sorts and never renders, so
  // if the leader is wrong there is nothing else on the card to correct it.
  it("leads with what is about to go, then by how little is left", () => {
    const c = mount([
      report("Roomy", { retain: "30d", openedAt: NOW - DAY }),
      report("Going", { retain: "7d", openedAt: NOW - 6 * DAY }),
      report("Middling", { retain: "30d", openedAt: NOW - 20 * DAY }),
    ]);
    expect(titles(c.querySelector(".dbe-side--after"))).toEqual(["Going", "Middling", "Roomy"]);
    expect(c.querySelector(".dbe-side--after .dbe-card").className).toContain("is-going");
    expect(c.querySelector(".dbe-side--after .dbe-side__says").textContent).toContain("1 about to go");
  });

  // THE WINDOW THAT ALREADY CLOSED still counts, and it is the case that proves one sort key is
  // enough: its `left` is negative, so ascending puts it above everything without a term for it.
  it("a window that has already run out leads, and says so in the clock's words", () => {
    const c = mount([
      report("Going", { retain: "7d", openedAt: NOW - 6 * DAY }),
      report("Over", { retain: "1d", openedAt: NOW - 3 * DAY }),
    ]);
    expect(titles(c.querySelector(".dbe-side--after"))).toEqual(["Over", "Going"]);
    expect(within(c.querySelector(".dbe-side--after")).getByText("retiring — the clock ran out")).toBeTruthy();
    expect(c.querySelector(".dbe-side--after .dbe-side__says").textContent).toContain("2 about to go");
  });
});

describe("the reports outside the clock", () => {
  const KEPT = report("Kept", { retain: "permanent", openedAt: NOW - DAY });
  // RETIRED AND NEVER OPENED — the case the bucket order exists for. `reportCard` derives `unread`
  // from "has a window and no openedAt", which is true of this row, so a tile that asks `unread`
  // before `retired` files a dead report under things still waiting to be read.
  const DEAD = report("Shelved", { retain: "7d", retired: true, retiredAs: "shelf" });
  const NO_WINDOW = report("Nobody said how long", { retain: "" });

  it("keeps a retired report out of the waiting column even though it was never opened", () => {
    const pile = pileFrom({ docs: [DEAD], now: NOW });
    expect(pile.retired.map((r) => r.title)).toEqual(["Shelved"]);
    expect(pile.waiting).toEqual([]);
  });

  it("draws permanent, dead and undeclared as rows below, never as a deadline", () => {
    const c = mount([KEPT, DEAD, NO_WINDOW, report("Running", { retain: "30d", openedAt: NOW - DAY })]);
    expect(titles(c.querySelector(".dbe-side--before"))).toEqual([]);
    expect(titles(c.querySelector(".dbe-side--after"))).toEqual(["Running"]);
    const rows = [...c.querySelectorAll(".dbe-row__title")].map((n) => n.textContent);
    expect(rows.sort()).toEqual(["Kept", "Nobody said how long", "Shelved"]);
  });

  // THE DEFECT IS NOT A STATE. A report with no `retain=` has no window for the first read to
  // start, so the mechanism this whole tile is about never runs for it — it is said at the top
  // instead of waiting inside a fold.
  it("says out loud that an undeclared report will never retire, and opens the fold on arrival", () => {
    const c = mount([KEPT, NO_WINDOW]);
    expect(c.querySelector(".dbe-pile__broken").textContent).toContain("will never retire");
    expect(c.querySelector(".dbe-outside").className).toContain("is-open");
  });

  it("folds itself away when everything outside the clock is there on purpose", () => {
    const c = mount([KEPT, DEAD]);
    expect(c.querySelector(".dbe-pile__broken")).toBeNull();
    expect(c.querySelector(".dbe-outside").className).not.toContain("is-open");
    expect(c.querySelector(".dbe-outside__fold").textContent).toContain("2 reports outside the clock");
    fireEvent.click(c.querySelector(".dbe-outside__fold"));
    expect(c.querySelector(".dbe-outside").className).toContain("is-open");
  });
});

describe("the door", () => {
  const ONE = [report("Never opened")];

  it("travels from the arrow, and the arrow is the only thing in a card that can be pressed", () => {
    const open = jest.fn();
    const c = mount(ONE, { open });
    const card = c.querySelector(".dbe-card");
    expect(card.tagName).toBe("ARTICLE");
    expect(card.querySelectorAll("button")).toHaveLength(1);
    fireEvent.click(card);
    expect(open).not.toHaveBeenCalled();
    fireEvent.click(card.querySelector(".dbe-card__go"));
    expect(open).toHaveBeenCalledWith({ project: "alpha", path: ".systemview/report.alpha.never-opened.md" });
  });

  it("is on the rows outside the clock too — a dead report still opens", () => {
    const open = jest.fn();
    const c = mount([report("Kept", { retain: "permanent", openedAt: NOW - DAY })], { open });
    fireEvent.click(c.querySelector(".dbe-outside__fold"));
    fireEvent.click(c.querySelector(".dbe-row__go"));
    expect(open).toHaveBeenCalledWith({ project: "alpha", path: ".systemview/report.alpha.kept.md" });
  });
});

describe("what it refuses to say", () => {
  it("an unmeasured nothing is not a nothing — it says it is still reading", () => {
    const c = render(<ReportsTile data={data([], { read: false })} />).container;
    expect(c.querySelector(".dbe-pile__reading")).toBeTruthy();
    expect(c.querySelector(".dbe-pile__none")).toBeNull();
  });

  it("a measured nothing says so", () => {
    const c = mount([]);
    expect(c.querySelector(".dbe-pile__none").textContent).toContain("no reports are registered");
  });

  it("leaves proof fixtures out and says how many it left out", () => {
    const c = mount([report("Never opened"), report("A mock", { path: "RFCs/proofs/mock-report.md" })]);
    expect(titles(c)).toEqual(["Never opened"]);
    expect(c.querySelector(".dbe-pile__aside").textContent).toContain("1 proof fixture is not counted");
  });

  // Cancelled / superseded / out of service leave every other list on this surface; a PAUSE stays,
  // because a pause that vanished would be a deletion wearing a softer word.
  it("drops an ending and keeps a pause", () => {
    const pile = pileFrom(
      {
        docs: [
          report("Superseded", { retain: "7d", retired: true, retiredAs: "superseded" }),
          report("Shelved", { retain: "7d", retired: true, retiredAs: "shelf" }),
        ],
        now: NOW,
      },
    );
    expect(pile.retired.map((r) => r.title)).toEqual(["Shelved"]);
    expect(pile.total).toBe(1);
  });
});
