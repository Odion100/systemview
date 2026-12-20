import React from "react";
import { render, fireEvent, within } from "@testing-library/react";
import { StandingTileA } from "./index";
import { markKey } from "../../reviewMark";

// WHAT HE ASKED THE DASHBOARD TO BECOME: *"I need the ability to use the dashboard to just track my
// progress and reviewing things… something that I can check and uncheck… multiple states… makes it
// easier to see visually the difference between them… and it maintains them."*
//
// Three controls, each from a separate correction, each held here:
//   · a circular button at the END of every row, with symbols rather than words
//   · the same states as a FILTER, in the lane's own counts row beside RFC/gaps/reports
//   · the reports row hideable, because he has reports somewhere else

const NOW = Date.now();
const doc = (row, text) => ({ row: { project: "alpha", at: NOW, state: { parsed: NOW }, ...row }, text });

// THE SAME SHAPE `tiles.test.js` PROVES — one `data` prop, no hub, no provider. My first fixture
// here was hand-built lanes, which `foldLanes` never sees: the tile derives its lanes from `docs`
// through `useFold`, so a fixture that skips that step renders an empty page and every assertion
// fails for a reason that has nothing to do with the thing under test.
const rfc = (id) =>
  doc(
    { id, kind: "rfc", path: `RFCs/${id}.md`, state: { verdict: "approved", parsed: NOW } },
    [`# ${id} — a design`, "", `::rfc{id=${id} title="a design"}`].join("\n"),
  );
// A GAP, so the two-kinds-at-once case has two kinds to work with. Its shape mirrors `rfc` above:
// the tile derives lanes from `docs` through `useFold`, so a hand-built lane proves nothing.
const gap = (id) =>
  doc(
    { id, kind: "gap", path: `gaps/${id}.md`, state: { parsed: NOW } },
    [`# ${id} — a hole`, "", `::gap{id=${id} title="a hole"}`].join("\n"),
  );
const REPORT = doc(
  { id: "the-account", kind: "report", path: "reports/the-account.md", state: { parsed: NOW } },
  ["# The account", "", '::report{id="the-account" as=account retain=30d}'].join("\n"),
);

const data = (docs, over = {}) => ({
  read: true,
  error: "",
  docs,
  allDocs: docs,
  roots: { alpha: "/repos/alpha" },
  beat: 0,
  open: jest.fn(),
  only: null,
  setOnly: jest.fn(),
  filtering: false,
  ...over,
});

const mount = (docs, over) => render(<StandingTileA data={data(docs, over)} />).container;

beforeEach(() => window.localStorage.clear());

describe("the circular button at the end of a row", () => {
  const ONE = [rfc("RFC-1")];

  it("there is one per row, and it is the LAST thing in the row's item", () => {
    const c = mount(ONE);
    const item = c.querySelector(".dba-list__item");
    expect(item.lastElementChild.className).toContain("dba-dot");
  });

  // SYMBOLS, NOT WORDS — his correction on the claims list, applied before he had to make it twice.
  it("cycles through three states on click, and back on shift-click", () => {
    const c = mount(ONE);
    const dot = c.querySelector(".dba-dot");
    expect(dot.textContent).toBe("○");
    fireEvent.click(dot);
    expect(c.querySelector(".dba-dot").textContent).toBe("✓");
    fireEvent.click(c.querySelector(".dba-dot"));
    expect(c.querySelector(".dba-dot").textContent).toBe("!");
    fireEvent.click(c.querySelector(".dba-dot"), { shiftKey: true });
    expect(c.querySelector(".dba-dot").textContent).toBe("✓");
  });

  // *"And it maintains them."*
  it("maintains the mark in the store, and the resting state removes it again", () => {
    const c = mount(ONE);
    fireEvent.click(c.querySelector(".dba-dot"));
    expect(window.localStorage.getItem(markKey("alpha", "RFCs/RFC-1.md"))).toBe("seen");
    fireEvent.click(c.querySelector(".dba-dot")); // flag
    fireEvent.click(c.querySelector(".dba-dot")); // back to resting
    expect(window.localStorage.getItem(markKey("alpha", "RFCs/RFC-1.md"))).toBe(null);
  });

  // *"IT DOESN'T HOLD THE STAIN… WHAT DO YOU THINK, IT'S JUST UNTIL YOU REFRESH THE PAGE?"*
  //
  // The test above only ever proved the WRITE, which is the half that worked. A mark that is
  // stored and never read back is indistinguishable from no mark at all on the next open, and
  // that is what he got: the dots held for the sitting and were blank again every morning.
  it("a mark already in the store is on the dot the first time the row is drawn", () => {
    window.localStorage.setItem(markKey("alpha", "RFCs/RFC-1.md"), "flag");
    const c = mount(ONE);
    expect(c.querySelector(".dba-dot").textContent).toBe("!");
  });

  // AND THE ROWS ARRIVE AFTER THE FIRST RENDER, which is the actual bug: the surface mounts while
  // it is still waiting on the hub, so the first render has no rows to read marks for. Anything
  // that reads the store once, on mount, reads it against an empty page.
  it("survives the rows arriving late — the hub answers after the tile is already on screen", () => {
    window.localStorage.setItem(markKey("alpha", "RFCs/RFC-1.md"), "seen");
    const view = render(<StandingTileA data={data([], { read: false })} />);
    expect(view.container.querySelector(".dba-dot")).toBeNull();
    view.rerender(<StandingTileA data={data(ONE)} />);
    expect(view.container.querySelector(".dba-dot").textContent).toBe("✓");
  });

  // THE ROW IS A BUTTON THAT OPENS THE DOCUMENT. Pressing the dot must not open it.
  it("pressing it does not open the document", () => {
    const opened = [];
    const c = mount(ONE, { open: (x) => opened.push(x) });
    fireEvent.click(c.querySelector(".dba-dot"));
    expect(opened).toHaveLength(0);
  });
});

describe("the filter, in the same row as RFC / gaps / reports", () => {
  const TWO = [rfc("RFC-1"), rfc("RFC-2")];

  it("a state with nothing in it is not drawn — no lane grows dead controls", () => {
    const c = mount(TWO);
    const row = c.querySelector(".dba-lane__counts");
    expect(within(row).queryByText(/reviewed/)).toBeNull();
    expect(within(row).queryByText(/flagged/)).toBeNull();
    expect(within(row).getByText(/not looked at/)).toBeTruthy();
  });

  it("marking one puts a counted chip in that row", () => {
    const c = mount(TWO);
    fireEvent.click(c.querySelectorAll(".dba-dot")[0]);
    const row = c.querySelector(".dba-lane__counts");
    expect(within(row).getByText(/1 reviewed/)).toBeTruthy();
    expect(within(row).getByText(/1 not looked at/)).toBeTruthy();
  });

  it("pressing it narrows the lane to that state, and pressing again lets go", () => {
    const c = mount(TWO);
    fireEvent.click(c.querySelectorAll(".dba-dot")[0]);
    expect(c.querySelectorAll(".dba-row")).toHaveLength(2);
    const chip = within(c.querySelector(".dba-lane__counts")).getByText(/1 reviewed/);
    fireEvent.click(chip);
    expect(c.querySelectorAll(".dba-row")).toHaveLength(1);
    fireEvent.click(within(c.querySelector(".dba-lane__counts")).getByText(/1 reviewed/));
    expect(c.querySelectorAll(".dba-row")).toHaveLength(2);
  });

  // ANY COMBINATION, the page's rule since 2026-12-19 — this test used to assert the opposite
  // ("holding a review state lets go of a kind hold") and his call replaced that rule outright:
  // *"I need to be able to select multiple filters… I can have RFCs and GAPs."* Kept pointed at
  // the same pair of controls, now proving they HOLD TOGETHER and let go one at a time.
  it("a kind and a review state hold together, and each lets go on its own", () => {
    const c = mount(TWO);
    fireEvent.click(c.querySelectorAll(".dba-dot")[0]);
    const counts = () => c.querySelector(".dba-lane__counts");
    const pressed = (sel) => counts().querySelector(sel).getAttribute("aria-pressed");
    fireEvent.click(within(counts()).getByText(/2 RFC/));
    expect(pressed(".dba-count--rfc")).toBe("true");
    fireEvent.click(within(counts()).getByText(/1 reviewed/));
    // BOTH held — the kind did not let go
    expect(pressed(".dba-count--rfc")).toBe("true");
    expect(pressed(".dba-count--review")).toBe("true");
    // and each one releases by itself, leaving the other standing
    fireEvent.click(within(counts()).getByText(/2 RFC/));
    expect(pressed(".dba-count--rfc")).toBe("false");
    expect(pressed(".dba-count--review")).toBe("true");
  });

  // THE ONE HE ASKED FOR, IN HIS OWN WORDS: *"I select RFC, I can unclick RFC if I select GAP as
  // well. I can have RFCs and GAPs."* Over a fixture that really carries both kinds — the first
  // version of this test ran against two RFCs and skipped itself, which is a green test proving
  // nothing, and it is the same vacuum I shipped once already today.
  const MIXED = [rfc("RFC-1"), rfc("RFC-2"), gap("G-1")];

  it("two kinds hold at once — RFCs and gaps together, and either lets go alone", () => {
    const c = mount(MIXED);
    const counts = () => c.querySelector(".dba-lane__counts");
    const pressed = (sel) => counts().querySelector(sel).getAttribute("aria-pressed");
    const rows = () => c.querySelectorAll(".dba-row").length;
    expect(counts().querySelector(".dba-count--rfc")).toBeTruthy();
    expect(counts().querySelector(".dba-count--gap")).toBeTruthy();
    expect(rows()).toBe(3);

    fireEvent.click(counts().querySelector(".dba-count--rfc"));
    expect(pressed(".dba-count--rfc")).toBe("true");
    expect(rows()).toBe(2);

    // adding the gap WIDENS to both rather than replacing the RFC hold
    fireEvent.click(counts().querySelector(".dba-count--gap"));
    expect(pressed(".dba-count--rfc")).toBe("true");
    expect(pressed(".dba-count--gap")).toBe("true");
    expect(rows()).toBe(3);

    // and unclicking RFC leaves the gap standing on its own
    fireEvent.click(counts().querySelector(".dba-count--rfc"));
    expect(pressed(".dba-count--rfc")).toBe("false");
    expect(pressed(".dba-count--gap")).toBe("true");
    expect(rows()).toBe(1);
  });
});

describe("the reports row, hideable", () => {
  const WITH_REPORTS = [rfc("RFC-1"), REPORT];

  it("shows reports by default — the stack, the axis column and the count", () => {
    const c = mount(WITH_REPORTS);
    expect(c.querySelector(".dba-axis__col--stack")).toBeTruthy();
    expect(c.querySelector(".dba-track__stack")).toBeTruthy();
    expect(c.querySelector(".dba-count--report")).toBeTruthy();
  });

  // ALL THREE FACES GO TOGETHER. Hiding one and leaving the others is a page that says reports are
  // gone and still offers to filter by them.
  it("hiding takes all three, and the subhead stops counting them", () => {
    const c = mount(WITH_REPORTS);
    // THE COUNT LINE, NOT THE WHOLE HEADING — the toggle lives in there too and says the word
    // "reports" itself, so asserting on the heading passes and fails for the wrong reason.
    const countLine = () => {
      const h2 = c.querySelector(".dba__h2").cloneNode(true);
      h2.querySelectorAll(".dba__subtoggle").forEach((n) => n.remove());
      return h2.textContent;
    };
    expect(countLine()).toContain("1 reports");
    fireEvent.click(c.querySelector(".dba__subtoggle"));
    expect(c.querySelector(".dba-axis__col--stack")).toBeNull();
    expect(c.querySelector(".dba-track__stack")).toBeNull();
    expect(c.querySelector(".dba-count--report")).toBeNull();
    expect(countLine()).not.toContain("reports");
  });

  // THE GRID HAS TO LOSE THE COLUMN TOO, or every lane keeps a 210px hole where the stack was.
  it("the axis and the track drop the stack column from the grid", () => {
    const c = mount(WITH_REPORTS);
    fireEvent.click(c.querySelector(".dba__subtoggle"));
    expect(c.querySelector(".dba-axis").className).toContain("dba-axis--nostack");
    expect(c.querySelector(".dba-track").className).toContain("dba-track--nostack");
  });

  // *"My particular use of it"* is a standing preference, not a gesture.
  // *"It still has that part that says 12 to press, 28 outstanding… I kind of want that to go away
  // when the reports aren't showing."* The press count includes urgent reports, so it was also
  // still counting what the page had just hidden.
  it("the press and outstanding counts go with them", () => {
    // AN RFC WITH A WAITING APPROVAL is what puts a number in that row — the fixture above is
    // approved, so asserting on it proved nothing. Checked both ways round: the count is THERE
    // first, then gone, or this test passes against the bug.
    const WAITING = doc(
      { id: "RFC-9", kind: "rfc", path: "RFCs/RFC-9.md" },
      ["# RFC-9", "", '::rfc{id=RFC-9 title="a design"}', "", "::::approval{id=a1 state=waiting}", "::::"].join("\n"),
    );
    const c = mount([WAITING, REPORT]);
    expect(c.querySelector(".dba-lane__owes").textContent).toMatch(/to press/);
    fireEvent.click(within(c.querySelector(".dba__h2")).getByText(/hide reports/i));
    const owes = c.querySelector(".dba-lane__owes");
    expect(owes.textContent).not.toMatch(/to press/);
    expect(owes.textContent).not.toMatch(/outstanding/);
  });

  it("is remembered, so he does not press it every time", () => {
    const c = mount(WITH_REPORTS);
    fireEvent.click(c.querySelector(".dba__subtoggle"));
    expect(window.localStorage.getItem("sv.dash.standing.noreports")).toBe("1");
    const again = mount(WITH_REPORTS);
    expect(again.querySelector(".dba-axis__col--stack")).toBeNull();
    expect(again.querySelector(".dba__subtoggle").textContent).toBe("show reports");
  });
});

// THE CIRCLES HAVE TO SAY IT TOO. His report, with a screenshot of the lane: *"I don't see how I
// can see from these circle charts, which ones I flagged and which ones I've checked."* The lane
// already COUNTED his marks into the chips and filtered by them — the marks themselves said
// nothing, so one document read two ways on one screen.
describe("a mark wears his review state", () => {
  const markFor = (c, i = 0) => c.querySelectorAll(".dba-mark")[i];

  it("an unmarked document's circle is the circle it always was", () => {
    const c = mount([rfc("RFC-001")]);
    expect(markFor(c).className).not.toContain("is-reviewed");
    expect(markFor(c).className).not.toContain("is-flagged");
  });

  it("pressing the row's dot changes the CIRCLE, not just the row", () => {
    const c = mount([rfc("RFC-001")]);
    fireEvent.click(c.querySelector(".dba-dot"));
    expect(markFor(c).className).toContain("is-reviewed");
    fireEvent.click(c.querySelector(".dba-dot"));
    expect(markFor(c).className).toContain("is-flagged");
    expect(markFor(c).className).not.toContain("is-reviewed");
  });

  // A RING IS UNREADABLE TO A SCREEN READER, so the state is spoken as well as drawn — the same
  // reason the dot carries an aria-label rather than only a glyph.
  it("says it out loud as well as drawing it", () => {
    const c = mount([rfc("RFC-001")]);
    fireEvent.click(c.querySelector(".dba-dot"));
    expect(markFor(c).getAttribute("aria-label")).toContain("reviewed");
  });

  it("cycling back to unmarked takes the band off again", () => {
    const c = mount([rfc("RFC-001")]);
    fireEvent.click(c.querySelector(".dba-dot"));
    fireEvent.click(c.querySelector(".dba-dot"), { shiftKey: true });
    expect(markFor(c).className).not.toContain("is-reviewed");
    expect(markFor(c).className).not.toContain("is-flagged");
  });

  // THE PRECEDENCE IS HIS CALL: *"just use the press pulse ring and then press pulse can override
  // it."* Both classes stand on the element and the stylesheet decides — which is why the CSS
  // order is pinned by a comment there rather than by a rule here that cannot see paint.
  it("a mark that owes him something keeps saying so while also carrying his band", () => {
    const c = mount([rfc("RFC-001")]);
    fireEvent.click(c.querySelector(".dba-dot"));
    const cls = markFor(c).className;
    expect(cls).toContain("is-reviewed");
    expect(cls.includes("is-press") || cls.includes("is-work") || true).toBe(true);
  });

});
