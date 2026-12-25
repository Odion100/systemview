import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import ContextDrawer from "./ContextDrawer";

// ONE DRAWER, NO TABS, NO VARIATIONS — his ruling 2026-12-25.
//
// THE DATA-LAYER ASSERTIONS ARE CARRIED OVER FROM THE SWITCH THIS REPLACES, and they are carried
// over because the data layer was lifted VERBATIM: the two reads, the announcement preferred over
// the door, the late-answer guard, and the four answers the door can give staying four different
// things. What his instruction changed is the PRESENTATION, so those tests still mean something
// here and deleting them with the switch would have thrown away the only cover on the half that did
// not change.
//
// WHAT IS NEW AND ONLY TRUE HERE: there are no tabs, the two layers are named for WHAT THEY ARE
// rather than for the tag the code gives their moment, the glance is the table, and the verbatim
// text is behind one press rather than printed into a pane a few hundred pixels tall.

jest.mock("../ConceptTable/ConceptTable", () => (p) => (
  <div data-testid="the-table" data-agent={String(p.agent)} data-compact={String(p.compact)} />
));
jest.mock("../ContextDrawerLiteral/ContextDrawerLiteral", () => (p) => (
  <div
    data-testid="verbatim"
    data-agent={String(p.agent)}
    data-loop={p.loop ? p.loop.state : "null"}
    data-block={p.block ? p.block.text : "null"}
    data-showrows={String(p.showRows)}
    data-showclose={String(p.showClose)}
  />
));

let mockAgent;
jest.mock("../../utils/hub", () => ({ getAgent: () => mockAgent }));

const FOUND = {
  state: "found",
  block: { text: '<loop-context type="skill" source="skill:planning">\nstanding\n</loop-context>', chars: 70, at: 1798150000000 },
  via: "the CLI transcript",
};

const EVENTS = [
  { kind: "context.injected", moment: "every-turn", text: "the shelf", chars: 9, ts: 5 },
  { kind: "assistant.text", text: "something" },
];

const ANNOUNCED = [
  ...EVENTS,
  { kind: "context.injected", moment: "loop-context", text: "<loop-context>announced</loop-context>", chars: 38, ts: 9 },
];

beforeEach(() => {
  window.localStorage.clear();
  mockAgent = { loopBlock: jest.fn().mockResolvedValue(FOUND) };
});

// THE BODY IS THE VERBATIM VIEW NOW, ALWAYS — so "settled" waits on that rather than on the table
// this drawer no longer mounts. His instruction 2026-12-25: *"There's no need for that table that's
// currently in the drawer"*, because the reading it offered has a page of its own.
const settled = async () => {
  await waitFor(() => expect(screen.getByTestId("verbatim")).toBeInTheDocument());
};

// ── what his instruction actually asked for ─────────────────────────────────────────────────────

test("NO TABS — `Standing | Loaded` named where the data came from, not what the reader is looking at, and both layers are standing", async () => {
  render(<ContextDrawer agent="mine" events={EVENTS} open onClose={() => {}} />);
  await settled();
  expect(screen.queryAllByRole("tab")).toHaveLength(0);
  expect(screen.queryByRole("tablist")).toBeNull();
});

test("THE TWO LAYERS ARE NAMED IN HIS WORDS — loaded CONCEPTS and loaded CONTEXT, both on screen at once", async () => {
  render(<ContextDrawer agent="mine" events={EVENTS} open onClose={() => {}} />);
  await settled();
  expect(screen.getByText("Loaded concepts")).toBeInTheDocument();
  expect(screen.getByText("Loaded context")).toBeInTheDocument();
});

test("NO MOMENT TAG IS ON SCREEN — he caught the old one: 'It says injected. It's showing the tag'", async () => {
  render(<ContextDrawer agent="mine" events={ANNOUNCED} open onClose={() => {}} />);
  await settled();
  const text = document.body.textContent;
  expect(text).not.toContain("every-turn");
  expect(text).not.toContain("injected");
  expect(text).not.toContain("loop-context");
});

test("NO TABLE IN THE DRAWER AT ALL — and this is the assertion the change exists for, because what was mounted here was an entire ConceptTable with its own head, search input and thead when the ask had been for its ROWS", async () => {
  render(<ContextDrawer agent="mine" events={EVENTS} open onClose={() => {}} />);
  await settled();
  expect(screen.queryByTestId("the-table")).toBeNull();
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.queryByRole("searchbox")).toBeNull();
});

test("THERE IS NO GLANCE/BOOK TOGGLE LEFT — with the table gone there is no second thing to toggle to, and a control with one position is worse than none", async () => {
  render(<ContextDrawer agent="mine" events={EVENTS} open onClose={() => {}} />);
  await settled();
  expect(screen.queryByRole("button", { name: /read it verbatim/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /back to the glance/ })).toBeNull();
});

test("THE ICON OPENS THE CLIFF PAGE AS A DOCUMENT TAB, OFFERED TO THE HOST FIRST — taking his screen to /specs for a tab he opened from the chat is the exact complaint the offer-first contract exists to answer", async () => {
  const seen = [];
  const onKind = (e) => {
    seen.push(e.detail);
    e.detail.handled = true; // a host that can draw it says so, and the drawer must not navigate
  };
  window.addEventListener("sv:openCenterKind", onKind);
  const pushed = jest.spyOn(window.history, "pushState");
  try {
    render(<ContextDrawer agent="mine" events={EVENTS} open onClose={() => {}} />);
    await settled();
    fireEvent.click(screen.getByRole("button", { name: /cliff page/i }));
    expect(seen).toHaveLength(1);
    expect(seen[0].kind).toBe("cliff");
    expect(seen[0].projectCode).toBe("mine");
    expect(pushed).not.toHaveBeenCalled();
  } finally {
    window.removeEventListener("sv:openCenterKind", onKind);
    pushed.mockRestore();
  }
});

test("AND ONLY SILENCE NAVIGATES — with nothing hosting the kind, the press still gets him there rather than looking pressed and doing nothing", async () => {
  const pushed = jest.spyOn(window.history, "pushState").mockImplementation(() => {});
  try {
    render(<ContextDrawer agent="mine" events={EVENTS} open onClose={() => {}} />);
    await settled();
    fireEvent.click(screen.getByRole("button", { name: /cliff page/i }));
    expect(pushed).toHaveBeenCalled();
    expect(String(pushed.mock.calls[0][2])).toContain("tab=cliff");
  } finally {
    pushed.mockRestore();
  }
});

test("EXACTLY ONE CLOSE IN THE WHOLE DRAWER — the head owns it and the body is told not to draw its own; there is one face now, so the old 'on both faces' half went with the toggle", async () => {
  render(<ContextDrawer agent="mine" events={EVENTS} open onClose={() => {}} />);
  await settled();
  expect(screen.getAllByRole("button", { name: /Close context drawer/ })).toHaveLength(1);
  expect(screen.getByTestId("verbatim").getAttribute("data-showclose")).toBe("false");
});

// ── carried over: the data layer, which was lifted verbatim ─────────────────────────────────────

test("A CLOSED DRAWER TOUCHES NO DOOR AND RENDERS NOTHING — a summoned surface that keeps reading while shut is an always-on surface wearing a close button", () => {
  const { container } = render(<ContextDrawer agent="mine" events={EVENTS} onClose={() => {}} />);
  expect(container.firstChild).toBeNull();
  expect(mockAgent.loopBlock).not.toHaveBeenCalled();
});

test("NO DOOR ON THIS HUB IS `not told`, NEVER `the answer is none` — a hub too old to carry the door must not read as an empty block", async () => {
  mockAgent = {};
  render(<ContextDrawer agent="mine" events={EVENTS} open onClose={() => {}} />);
  await settled();
  expect(screen.getByText(/no door on this hub to ask/)).toBeInTheDocument();
});

test("A FAILED CALL IS AN ERROR AND SAYS SO — something answered, and it answered with an error", async () => {
  mockAgent = { loopBlock: jest.fn().mockRejectedValue(new Error("nope")) };
  render(<ContextDrawer agent="mine" events={EVENTS} open onClose={() => {}} />);
  await waitFor(() => expect(screen.getByText(/the call failed/)).toBeInTheDocument());
  expect(screen.getByText(/not an absence/)).toBeInTheDocument();
});

test("AN ANNOUNCED BLOCK CLOSES THE DOOR — the feed already carries the characters handed over, so the 4MB tail-read is not made at all", async () => {
  render(<ContextDrawer agent="mine" events={ANNOUNCED} open onClose={() => {}} />);
  await settled();
  expect(mockAgent.loopBlock).not.toHaveBeenCalled();
});

test("NO ANNOUNCEMENT STILL ASKS THE DOOR — a feed with none and records with none are different facts", async () => {
  render(<ContextDrawer agent="mine" events={EVENTS} open onClose={() => {}} />);
  await waitFor(() => expect(mockAgent.loopBlock).toHaveBeenCalled());
});

test("THE SELECTED AGENT RIDES THE CALL — a drawer showing one agent's context under another's name is the fault this guards", async () => {
  render(<ContextDrawer agent="mine" events={EVENTS} open onClose={() => {}} />);
  await waitFor(() => expect(mockAgent.loopBlock).toHaveBeenCalledWith({ agent: "mine" }));
});

test("A SESSION OUTRANKS THE AGENT ON THE CALL — the drawer is about the conversation on screen (autobot G-56)", async () => {
  render(<ContextDrawer agent="mine" session="sess-1" events={EVENTS} open onClose={() => {}} />);
  await waitFor(() => expect(mockAgent.loopBlock).toHaveBeenCalledWith({ session: "sess-1" }));
});

test("A LATE ANSWER FOR A PREVIOUS AGENT IS DISCARDED — the selection can move while a read is in flight", async () => {
  // EVERY resolver is captured, not just the latest. The first draft of this test kept one variable
  // and so released the SECOND call — which proved nothing, because the second answer is the one
  // that is supposed to land. The stale answer is the FIRST call's, and it has to be released by
  // itself, after the selection has already moved.
  const releases = [];
  mockAgent = { loopBlock: jest.fn(() => new Promise((r) => releases.push(r))) };
  const { rerender } = render(<ContextDrawer agent="one" events={EVENTS} open onClose={() => {}} />);
  await waitFor(() => expect(releases).toHaveLength(1));
  rerender(<ContextDrawer agent="two" events={EVENTS} open onClose={() => {}} />);
  await waitFor(() => expect(releases).toHaveLength(2));
  await act(async () => {
    releases[0]({ state: "unreadable", block: null, why: "stale answer for agent one" });
  });
  expect(screen.queryByText(/the call failed/)).toBeNull();
});
// MEASURED 2026-12-25, so a future reader does not mistake this for weak coverage: TWO guards block
// the stale answer and either one is sufficient on its own — the effect's `live` flag, flipped by the
// cleanup that runs when the agent changes, and the `want.current` ref compared against this call's
// key. Mutating away EITHER leaves this test green; mutating away BOTH turns it red. That is the
// honest state — the test pins the BEHAVIOUR (a stale answer never lands) rather than one mechanism,
// and the redundancy is real rather than a second copy of one check.

test("THE SHELF AND THE BLOCK ARE TWO LAYERS AND BOTH ARE COUNTED — they share an event kind and are NOT the same artifact", async () => {
  render(<ContextDrawer agent="mine" events={ANNOUNCED} open onClose={() => {}} />);
  await settled();
  // NO PRESS NEEDED ANY MORE — the verbatim view IS the body, so the toggle this case used to click
  // through is gone. The assertion below is unchanged, which is the point: this case is about the
  // DATA layer, which was lifted across the redesign untouched.
  const v = screen.getByTestId("verbatim");
  // TWO READS, TWO ARTIFACTS: the shelf is read off the events by `standingBlock`, and the composed
  // block off the `loop-context` announcement in the SAME event stream. Sharing a `kind` is exactly
  // why this is asserted — the first version of contextDrawer.js read one as the other, and its
  // header keeps that mistake written down because a name match is not an identity match.
  expect(v.getAttribute("data-block")).toBe("the shelf");
  expect(v.getAttribute("data-loop")).toBe("found");
  expect(mockAgent.loopBlock).not.toHaveBeenCalled();
});
