import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import ContextDrawerSwitch, { readPick, VARIANTS } from "./ContextDrawerSwitch";

// THE CONVERGENCE SWITCH. What is only true HERE: all three variations are handed the SAME two
// layers from one read (three fetchers would be three cadences and three chances to be comparing
// different moments), a CLOSED drawer touches no door at all, and the two ways the loop answer can
// be missing never collapse into each other.
//
// The three variations are stubbed. Rendering the real ones would be testing them a second time and
// would make this suite red for reasons that have nothing to do with the switch.
jest.mock("../ContextDrawerLiteral/ContextDrawerLiteral", () => (p) => (
  <div data-testid="v-literal" data-agent={String(p.agent)} data-loop={p.loop ? p.loop.state : "null"} data-block={p.block ? p.block.text : "null"} data-showrows={String(p.showRows)} data-showclose={String(p.showClose)} />
));
jest.mock("../ContextDrawerComposition/ContextDrawerComposition", () => (p) => (
  <div data-testid="v-composition" data-loop={p.loop ? p.loop.state : "null"} data-block={p.block ? p.block.text : "null"} />
));
jest.mock("../ContextDrawerDiff/ContextDrawerDiff", () => (p) => (
  <div data-testid="v-diff" data-loop={p.loop ? p.loop.state : "null"} data-block={p.block ? p.block.text : "null"} />
));

let mockAgent;
jest.mock("../../utils/hub", () => ({ getAgent: () => mockAgent }));

const FOUND = {
  state: "found",
  block: { text: '<loop-context type="skill" source="skill:planning">\nstanding\n</loop-context>', chars: 70, at: 1798150000000, type: "skill", source: "skill:planning" },
  via: "the CLI transcript",
};

const EVENTS = [
  { kind: "context.injected", moment: "every-turn", text: "the shelf", chars: 9, ts: 5 },
  { kind: "assistant.text", text: "something" },
];

beforeEach(() => {
  window.localStorage.clear();
  mockAgent = { loopBlock: jest.fn().mockResolvedValue(FOUND) };
});

test("ALL THREE VARIATIONS ARE ONE PRESS APART and are labelled by what they DO with the block, never by which agent built them", async () => {
  render(<ContextDrawerSwitch agent="mine" events={EVENTS} open onClose={() => {}} />);
  // AWAITED EVEN THOUGH THIS TEST DOES NOT CARE ABOUT THE ANSWER. The drawer reads on mount, so a
  // test that returns before the read settles leaves a state update landing outside act() — which
  // React only reports as a warning, and a warning is how a real defect hid from me earlier in this
  // same execution (a NaN transform passed 39 green tests and said so only in a warning).
  await waitFor(() => expect(screen.getByTestId("v-literal").dataset.loop).toBe("found"));
  expect(screen.getByRole("button", { name: "Literal" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Composition" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Changes" })).toBeInTheDocument();
  expect(VARIANTS).toHaveLength(3);
  expect(VARIANTS.map(([k]) => k)).toEqual(["literal", "composition", "diff"]);
});

test("ONE READS, ALL THREE RECEIVE — the comparison must be about the surface, so a variation looking better on better data would be measuring the wrong thing", async () => {
  const { rerender } = render(<ContextDrawerSwitch agent="mine" events={EVENTS} open onClose={() => {}} />);
  await waitFor(() => expect(screen.getByTestId("v-literal").dataset.loop).toBe("found"));
  expect(screen.getByTestId("v-literal").dataset.block).toBe("the shelf");
  // the door was asked ONCE, not once per variation
  expect(mockAgent.loopBlock).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole("button", { name: "Changes" }));
  expect(screen.getByTestId("v-diff").dataset.loop).toBe("found");
  expect(screen.getByTestId("v-diff").dataset.block).toBe("the shelf");
  // switching variation is not a reason to re-read — the answer is the switch's, not the view's
  expect(mockAgent.loopBlock).toHaveBeenCalledTimes(1);
  rerender(<ContextDrawerSwitch agent="mine" events={EVENTS} open onClose={() => {}} />);
});

test("A CLOSED DRAWER TOUCHES NO DOOR AND RENDERS NOTHING — a summoned surface that keeps reading while shut is an always-on surface wearing a close button", () => {
  render(<ContextDrawerSwitch agent="mine" events={EVENTS} open={false} onClose={() => {}} />);
  expect(screen.queryByTestId("v-literal")).toBeNull();
  expect(screen.queryByRole("button", { name: "Literal" })).toBeNull();
  expect(mockAgent.loopBlock).not.toHaveBeenCalled();
});

test("NO DOOR ON THIS HUB LANDS AS `loop === null`, NEVER AS `state: none` — one means the drawer was not told, the other means it was told and the answer is none", async () => {
  mockAgent = {};
  render(<ContextDrawerSwitch agent="mine" events={EVENTS} open onClose={() => {}} />);
  await waitFor(() => expect(screen.getByTestId("v-literal").dataset.loop).toBe("null"));
});

test("A FAILED CALL IS `unreadable`, in the door's own vocabulary — an error that rendered as `none` would be the switch inventing an answer", async () => {
  mockAgent = { loopBlock: jest.fn().mockRejectedValue(new Error("boom")) };
  render(<ContextDrawerSwitch agent="mine" events={EVENTS} open onClose={() => {}} />);
  await waitFor(() => expect(screen.getByTestId("v-literal").dataset.loop).toBe("unreadable"));
});

test("THE PICK SURVIVES A REMOUNT — the window self-swaps its own bundle, so a pick held only in state would be lost whenever a build lands", async () => {
  const first = render(<ContextDrawerSwitch agent="mine" events={EVENTS} open onClose={() => {}} />);
  await waitFor(() => expect(screen.getByTestId("v-literal").dataset.loop).toBe("found"));
  fireEvent.click(screen.getByRole("button", { name: "Composition" }));
  expect(window.localStorage.getItem("sv-drawer-variant")).toBe("composition");
  first.unmount();

  render(<ContextDrawerSwitch agent="mine" events={EVENTS} open onClose={() => {}} />);
  expect(screen.getByTestId("v-composition")).toBeInTheDocument();
});

test("A STALE STORED PICK FALLS BACK rather than rendering nothing, and storage being off does not break the switch", async () => {
  window.localStorage.setItem("sv-drawer-variant", "a-variation-that-was-deleted");
  expect(readPick()).toBe("literal");

  const getItem = jest.spyOn(window.Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("storage disabled");
  });
  const setItem = jest.spyOn(window.Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("storage disabled");
  });
  try {
    render(<ContextDrawerSwitch agent="mine" events={EVENTS} open onClose={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("v-literal").dataset.loop).toBe("found"));
    fireEvent.click(screen.getByRole("button", { name: "Changes" }));
    expect(screen.getByTestId("v-diff")).toBeInTheDocument();
  } finally {
    getItem.mockRestore();
    setItem.mockRestore();
  }
});

test("THE SELECTED AGENT RIDES THE CALL AND THE VIEW — a drawer showing one agent's standing context under another's name is the worst thing this surface could do", async () => {
  render(<ContextDrawerSwitch agent="systemlynx" events={EVENTS} open onClose={() => {}} />);
  await waitFor(() => expect(mockAgent.loopBlock).toHaveBeenCalledWith({ agent: "systemlynx" }));
  expect(screen.getByTestId("v-literal").dataset.agent).toBe("systemlynx");
});

test("A LATE ANSWER FOR A PREVIOUS AGENT IS DISCARDED — the selection can move while a read is in flight, and the stale resolve would land under the new agent's name", async () => {
  let resolveFirst;
  mockAgent = {
    loopBlock: jest
      .fn()
      .mockImplementationOnce(() => new Promise((res) => { resolveFirst = res; }))
      .mockResolvedValue({ state: "none", block: null, why: "the whole transcript was read" }),
  };
  const { rerender } = render(<ContextDrawerSwitch agent="first" events={EVENTS} open onClose={() => {}} />);
  rerender(<ContextDrawerSwitch agent="second" events={EVENTS} open onClose={() => {}} />);
  await waitFor(() => expect(screen.getByTestId("v-literal").dataset.loop).toBe("none"));
  // the first agent's answer arrives now, after the selection moved
  await act(async () => {
    resolveFirst(FOUND);
  });
  expect(screen.getByTestId("v-literal").dataset.loop).toBe("none");
  expect(screen.getByTestId("v-literal").dataset.agent).toBe("second");
});

test("THE SHELF COMES FROM THE EVENTS AND THE LOOP BLOCK FROM THE DOOR — two layers, two records, and the switch never reads one under the other's name", async () => {
  render(<ContextDrawerSwitch agent="mine" events={EVENTS} open onClose={() => {}} />);
  await waitFor(() => expect(screen.getByTestId("v-literal").dataset.loop).toBe("found"));
  expect(screen.getByTestId("v-literal").dataset.block).toBe("the shelf");

  // no events at all: the shelf is null and the loop layer is untouched by that
  const { container } = render(<ContextDrawerSwitch agent="mine" events={null} open onClose={() => {}} />);
  await waitFor(() => expect(container.querySelector('[data-testid="v-literal"]').dataset.block).toBe("null"));
  expect(container.querySelector('[data-testid="v-literal"]').dataset.loop).toBe("found");
});

// ── CONSUMING G-120: THE ANNOUNCEMENT BEATS THE DOOR ─────────────────────────────────────────────
//
// autobot now emits the composed block as `context.injected` with `moment: "loop-context"`, carrying
// the exact characters handed over. What is only true HERE is the PREFERENCE and its consequence:
// when the feed already has it, the transcript door is not called at all — and the door is still
// called when the feed does not, because a feed with no announcement and records with no block are
// different facts.
const ANNOUNCED =
  '<loop-context type="concepts" run="skill:rfc-execution" held="1">\n- concept:system:claim\n</loop-context>';

const WITH_ANNOUNCEMENT = [
  { kind: "context.injected", moment: "every-turn", text: "the shelf", chars: 9, ts: 5 },
  { kind: "context.injected", moment: "loop-context", text: ANNOUNCED, chars: ANNOUNCED.length, ts: 7 },
];

test("AN ANNOUNCED BLOCK CLOSES THE DOOR — a transcript read can only agree with the feed or be older than it, so the call is not made at all", async () => {
  render(<ContextDrawerSwitch agent="mine" events={WITH_ANNOUNCEMENT} open onClose={() => {}} />);
  await waitFor(() => expect(screen.getByTestId("v-literal").dataset.loop).toBe("found"));
  expect(mockAgent.loopBlock).not.toHaveBeenCalled();
});

test("THE ANNOUNCEMENT IS WHAT THE VIEWS GET, not the door's answer, when both could speak", async () => {
  mockAgent = { loopBlock: jest.fn().mockResolvedValue({ state: "none", block: null, why: "the whole transcript was read" }) };
  const { container } = render(<ContextDrawerSwitch agent="mine" events={WITH_ANNOUNCEMENT} open onClose={() => {}} />);
  await waitFor(() => expect(container.querySelector('[data-testid="v-literal"]').dataset.loop).toBe("found"));
  // not `none` — which is exactly what the door was ready to say
  expect(mockAgent.loopBlock).not.toHaveBeenCalled();
});

test("NO ANNOUNCEMENT STILL ASKS THE DOOR — a feed with none and records with none are different facts, and the fallback is the only thing that can tell them apart", async () => {
  render(<ContextDrawerSwitch agent="mine" events={EVENTS} open onClose={() => {}} />);
  await waitFor(() => expect(mockAgent.loopBlock).toHaveBeenCalledTimes(1));
  expect(screen.getByTestId("v-literal").dataset.loop).toBe("found");
});

test("THE SHELF AND THE ANNOUNCEMENT SHARE AN EVENT KIND AND ARE NOT THE SAME LAYER — one moment over both is the error G-120's resolution deliberately avoided, and this is the guard for it", async () => {
  render(<ContextDrawerSwitch agent="mine" events={WITH_ANNOUNCEMENT} open onClose={() => {}} />);
  const v = await screen.findByTestId("v-literal");
  await waitFor(() => expect(v.dataset.loop).toBe("found"));
  expect(v.dataset.block).toBe("the shelf", "the every-turn shelf, not the loop block, is still the `block` prop");
});

// ──────────────────────────────────────────────────────────────────────────────────────────────
// STANDING AND LOADED ARE TABS — his correction 2026-12-25, after watching it live: *"you should
// just put them in tabs because it's hard… they both need their own space."*
//
// WHAT THESE GUARD THAT THE 184 TESTS BEFORE THEM DID NOT: every one of those passed while the
// drawer was invisible in his window, because they assert that things RENDER and none of them
// asks what the host owns. The split was never a bug a DOM query could see — both panes were
// present and correct, in half the width each. So these assert the EXCLUSION (one layer at a
// time, one close in the whole drawer), which is the only half that can regress silently.
describe("the two layers are tabs, not a split", () => {
  test("STANDING IS THE DEFAULT, and the variation it shows is told NOT to draw the rows — the drawer owns them now", async () => {
    render(<ContextDrawerSwitch agent="mine" events={EVENTS} open onClose={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("v-literal")).toBeInTheDocument());
    expect(screen.getByRole("tab", { name: "Standing" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Loaded" })).toHaveAttribute("aria-selected", "false");
  });

  test("PRESSING LOADED REPLACES THE STANDING VIEW RATHER THAN SITTING BESIDE IT — the whole point of the change", async () => {
    render(<ContextDrawerSwitch agent="mine" events={EVENTS} open onClose={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("v-literal")).toBeInTheDocument());
    await act(async () => {
      fireEvent.click(screen.getByRole("tab", { name: "Loaded" }));
    });
    // THE EXCLUSION IS THE ASSERTION. A split would leave this in the document.
    expect(screen.queryByTestId("v-literal")).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Loaded" })).toHaveAttribute("aria-selected", "true");
  });

  test("THE A|B|C SWITCH IS HIDDEN ON LOADED — a control that cannot change what is on screen is a dead affordance", async () => {
    render(<ContextDrawerSwitch agent="mine" events={EVENTS} open onClose={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("v-literal")).toBeInTheDocument());
    expect(screen.getByRole("group", { name: "Context-drawer variation" })).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("tab", { name: "Loaded" }));
    });
    expect(screen.queryByRole("group", { name: "Context-drawer variation" })).not.toBeInTheDocument();
  });

  test("EXACTLY ONE CLOSE IN THE WHOLE DRAWER, on both tabs — the head owns it, so the variation is told to draw none", async () => {
    const onClose = jest.fn();
    render(<ContextDrawerSwitch agent="mine" events={EVENTS} open onClose={onClose} />);
    await waitFor(() => expect(screen.getByTestId("v-literal")).toBeInTheDocument());
    const closes = screen.getAllByRole("button", { name: /close/i });
    expect(closes).toHaveLength(1);
    fireEvent.click(closes[0]);
    expect(onClose).toHaveBeenCalled();

    // AND ASSERTED AT THE SEAM, NOT BY COUNTING. The variations are stubbed in this suite, so they
    // draw no close of their own and a count here would read 1 whether or not the switch suppressed
    // them — a green that proves nothing, which is the exact shape of the defect G-118 is about.
    // What this suite owns is the INSTRUCTION; that each variation honours it is its own suite's.
    expect(screen.getByTestId("v-literal")).toHaveAttribute("data-showclose", "false");
    expect(screen.getByTestId("v-literal")).toHaveAttribute("data-showrows", "false");

    await act(async () => {
      fireEvent.click(screen.getByRole("tab", { name: "Loaded" }));
    });
    expect(screen.getAllByRole("button", { name: /close/i })).toHaveLength(1);
  });

  test("THE CHOSEN LAYER SURVIVES A REMOUNT, and an unknown stored layer falls back to standing rather than rendering nothing", async () => {
    const { unmount } = render(<ContextDrawerSwitch agent="mine" events={EVENTS} open onClose={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("v-literal")).toBeInTheDocument());
    await act(async () => {
      fireEvent.click(screen.getByRole("tab", { name: "Loaded" }));
    });
    expect(window.localStorage.getItem("sv-drawer-layer")).toBe("loaded");
    unmount();

    window.localStorage.setItem("sv-drawer-layer", "a-layer-that-was-deleted");
    render(<ContextDrawerSwitch agent="mine" events={EVENTS} open onClose={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("v-literal")).toBeInTheDocument());
    expect(screen.getByRole("tab", { name: "Standing" })).toHaveAttribute("aria-selected", "true");
  });
});
