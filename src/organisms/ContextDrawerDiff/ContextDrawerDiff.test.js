import React from "react";
import fs from "fs";
import path from "path";
import { render, screen, fireEvent, within } from "@testing-library/react";
import ContextDrawerDiff from "./ContextDrawerDiff";

// WHAT THIS SURFACE OWES, as distinct from what `diff.js` already proves and what the loaded rows
// prove in their own three suites. Every assertion here is one of the ways THIS drawer could be
// wrong over correct inputs:
//
//   · showing the block as anything but the characters it was handed — reflowed, formatted,
//     truncated, or with the drawer's own gutter smuggled into the text
//   · collapsing the two layers into one, or either layer's several absences into one empty box that
//     reads as "the agent runs on nothing" — the shelf has three such screens and the loop layer has
//     seven, and `none-in-tail` must never render as "there is no loop context"
//   · fabricating a series for the loop layer, which the door answers one block at a time
//   · letting arithmetic this window did appear to be part of what the agent received
//   · showing a comparison and no way back to the unmodified characters
//   · being unclosable from the keyboard, or not being summoned at all
//   · reimplementing the loaded rows instead of mounting the one component, or handing them a
//     different agent than the block belongs to
//   · writing something

let mockAgent;
jest.mock("../../utils/hub", () => ({ getAgent: () => mockAgent }));

// The door is left PENDING on purpose: the rows' own suites cover what they draw from an answer, and
// what matters here is only that the real component is mounted and asked about the right agent.
beforeEach(() => {
  window.localStorage.clear();
  mockAgent = { loadedRows: jest.fn(() => new Promise(() => {})) };
});

const TEXT = ['<injected-context moment="every-turn">', "  one", "  two", "</injected-context>"].join("\n");
const blockOf = (over = {}) => ({ text: TEXT, moment: "every-turn", chars: TEXT.length, ts: 1798150000000, ...over });
const norm = (s) => String(s).replace(/\s+/g, " ").trim();

const mount = (props = {}) =>
  render(<ContextDrawerDiff agent="systemview-test" block={blockOf()} open onClose={() => {}} {...props} />);

// ── it is summoned ───────────────────────────────────────────────────────────────────────────────

test("CLOSED IS NOTHING — the drawer is summoned, so an unopened one puts no pixels on his screen", () => {
  const { container } = mount({ open: false });
  expect(container.firstChild).toBeNull();
});

test("opening takes focus, Escape closes, and the close control is a real button in the tab order", () => {
  const onClose = jest.fn();
  mount({ onClose });
  const panel = screen.getByRole("dialog");
  expect(document.activeElement).toBe(panel);

  fireEvent.keyDown(panel, { key: "Escape" });
  expect(onClose).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalledTimes(2);
});

test("an absent onClose does not make the close control throw — the parent owns the prop, not this file", () => {
  render(<ContextDrawerDiff agent="a" block={blockOf()} open />);
  expect(() => fireEvent.click(screen.getByRole("button", { name: "Close" }))).not.toThrow();
});

// ── the block is verbatim ────────────────────────────────────────────────────────────────────────

test("THE BLOCK IS THE CHARACTERS — the literal pane's text is byte-for-byte what it was handed, newlines and indentation included", () => {
  mount();
  expect(screen.getByTestId("cdd-literal").textContent).toBe(TEXT);
});

test("markdown in the block stays as markdown characters — nothing is rendered as formatted output", () => {
  const md = "# A heading\n\n**bold** and `code`\n\n- a list item";
  const { container } = mount({ block: blockOf({ text: md, chars: md.length }) });
  expect(screen.getByTestId("cdd-literal").textContent).toBe(md);
  expect(container.querySelector("h1")).toBeNull();
  expect(container.querySelector("strong")).toBeNull();
  expect(container.querySelector("li")).toBeNull();
});

test("the line-number gutter is the DRAWER'S, not the block's — the numbers are outside the text and unselectable", () => {
  const plain = "alpha\nbeta\ngamma";
  const { container } = mount({ block: blockOf({ text: plain, chars: plain.length }) });
  // Nothing numeric is in the text, so any digit inside the pre would be the gutter having leaked.
  expect(screen.getByTestId("cdd-literal").textContent).toBe(plain);
  expect(/\d/.test(screen.getByTestId("cdd-literal").textContent)).toBe(false);
  const gutter = container.querySelector(".cdd-lit__gutter");
  expect(gutter.textContent).toBe("123");
  expect(gutter).toHaveAttribute("aria-hidden", "true");
});

test("wrapping is off by default and is a choice — and the gutter stands down when a wrapped line no longer matches a numbered one", () => {
  const { container } = mount();
  const wrap = screen.getByRole("checkbox");
  expect(wrap).not.toBeChecked();
  expect(container.querySelector(".cdd-lit--wrap")).toBeNull();
  expect(container.querySelector(".cdd-lit__gutter")).not.toBeNull();

  fireEvent.click(wrap);
  expect(container.querySelector(".cdd-lit--wrap")).not.toBeNull();
  expect(container.querySelector(".cdd-lit__gutter")).toBeNull();
  // Still the same characters, wrapped or not.
  expect(screen.getByTestId("cdd-literal").textContent).toBe(TEXT);
});

test("the facts ABOUT the block ride the head — moment and character count — and never the pane", () => {
  mount();
  const head = screen.getByRole("dialog").querySelector(".cdd__head");
  expect(head.textContent).toContain("every-turn");
  expect(head.textContent).toContain(`${TEXT.length} chars`);
  expect(screen.getByTestId("cdd-literal").textContent).not.toContain("chars");
});

test("an event whose own count disagrees with the characters in hand SAYS SO — a verbatim surface cannot quietly hold a short text", () => {
  const { container } = mount({ block: blockOf({ chars: 9999 }) });
  expect(norm(container.textContent)).toContain("record counted 9999");
  expect(container.querySelector(".cdd__fact-warn")).not.toBeNull();
});

test("a matching count is stated once — the disagreement warning is not standing furniture", () => {
  const { container } = mount();
  expect(container.querySelector(".cdd__fact-warn")).toBeNull();
});

// ── the two empty screens ────────────────────────────────────────────────────────────────────────

test("NOT TOLD and NONE COMPOSED are two different screens, and neither of them says the agent runs on nothing", () => {
  const view = render(<ContextDrawerDiff agent="systemview-test" open onClose={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: /every-turn shelf/ }));
  const a = norm(view.container.textContent);
  expect(a).toContain("has not been handed a shelf composition");
  expect(a).toContain("is unread, not empty");
  view.unmount();

  const utils = mount({ block: null });
  const b = norm(utils.container.textContent);
  expect(b).toContain("No every-turn block has been composed in this session yet");
  expect(b).toContain("does not mean the agent runs on nothing");

  expect(a).not.toBe(b);
});

test("a composition that is genuinely EMPTY is its own third statement — not the same screen as no composition", () => {
  const { container } = mount({ block: blockOf({ text: "", chars: 0 }) });
  expect(norm(container.textContent)).toContain("Composed, and empty");
  expect(norm(container.textContent)).not.toContain("has not been handed");
});

test("a delivery whose text is not a string is reported as that, with nothing reconstructed in its place", () => {
  const { container } = mount({ block: { moment: "every-turn", ts: 1, chars: 4 } });
  expect(norm(container.textContent)).toContain("arrived without text");
});

test("a missing agent is named as missing rather than left blank, and the drawer still renders the block", () => {
  const { container } = mount({ agent: "" });
  expect(container.textContent).toContain("no agent named");
  expect(screen.getByTestId("cdd-literal").textContent).toBe(TEXT);
});

// ── now has a history behind it ──────────────────────────────────────────────────────────────────

test("the drawer counts the compositions it WATCHED ARRIVE, and says that is what the count is", () => {
  const { rerender, container } = mount();
  expect(norm(container.textContent)).toContain("1 shelf composition seen since this drawer mounted");

  rerender(
    <ContextDrawerDiff agent="systemview-test" block={blockOf({ text: `${TEXT}\n  three`, ts: 1798150060000 })} open onClose={() => {}} />,
  );
  expect(norm(container.textContent)).toContain("2 shelf compositions seen since this drawer mounted");
});

test("the LITERAL pane follows the current composition — a new delivery replaces what is on screen, it does not stack", () => {
  const { rerender } = mount();
  const next = "a brand new composition";
  rerender(<ContextDrawerDiff agent="systemview-test" block={blockOf({ text: next, chars: next.length, ts: 2 })} open onClose={() => {}} />);
  expect(screen.getByTestId("cdd-literal").textContent).toBe(next);
});

test("with one composition seen, the changes pane explains WHY there is no comparison instead of drawing an empty one", () => {
  const { container } = mount();
  fireEvent.click(screen.getByRole("button", { name: /Changes/ }));
  expect(norm(container.textContent)).toContain("Nothing to compare it against yet");
  expect(norm(container.textContent)).toContain("only knows the deliveries it watched arrive");
});

test("a RECOMPOSITION THAT CAME OUT THE SAME is reported as exactly that — the block is rebuilt every turn and usually does not move", () => {
  const { rerender, container } = mount();
  rerender(<ContextDrawerDiff agent="systemview-test" block={blockOf({ ts: 1798150060000 })} open onClose={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: /Changes/ }));
  expect(norm(container.textContent)).toContain("Character-identical to that composition");
  expect(screen.queryByTestId("cdd-diff-rows")).toBeNull();
});

test("a changed recomposition shows what moved, with the removed and added lines both readable", () => {
  const { rerender } = mount({ block: blockOf({ text: "alpha\nbeta\ngamma", chars: 16, ts: 1 }) });
  rerender(
    <ContextDrawerDiff agent="systemview-test" block={blockOf({ text: "alpha\nBETA\ngamma", chars: 16, ts: 2 })} open onClose={() => {}} />,
  );
  fireEvent.click(screen.getByRole("button", { name: /Changes/ }));
  const rows = screen.getByTestId("cdd-diff-rows");
  expect(within(rows).getByText("beta")).toBeInTheDocument();
  expect(within(rows).getByText("BETA")).toBeInTheDocument();
  expect(rows.querySelector(".cdd-dif__row--add")).not.toBeNull();
  expect(rows.querySelector(".cdd-dif__row--del")).not.toBeNull();
});

test("pressing a tick in the rail re-aims the COMPARISON and never swaps what the literal pane shows", () => {
  const props = (text, ts) => ({ agent: "systemview-test", block: blockOf({ text, chars: text.length, ts }), open: true, onClose: () => {} });
  const { rerender } = render(<ContextDrawerDiff {...props("first", 1)} />);
  rerender(<ContextDrawerDiff {...props("second", 2)} />);
  rerender(<ContextDrawerDiff {...props("third", 3)} />);

  fireEvent.click(screen.getByRole("button", { name: /Changes/ }));
  let rows = screen.getByTestId("cdd-diff-rows");
  expect(within(rows).getByText("second")).toBeInTheDocument();
  expect(within(rows).queryByText("first")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "1" }));
  rows = screen.getByTestId("cdd-diff-rows");
  expect(within(rows).getByText("first")).toBeInTheDocument();
  expect(within(rows).queryByText("second")).toBeNull();

  // and the block itself never moved
  fireEvent.click(screen.getByRole("button", { name: "Literal" }));
  expect(screen.getByTestId("cdd-literal").textContent).toBe("third");
});

test("the current composition is marked `now` in the rail and cannot be chosen as its own baseline", () => {
  const { rerender } = mount();
  rerender(<ContextDrawerDiff agent="systemview-test" block={blockOf({ text: "moved", chars: 5, ts: 9 })} open onClose={() => {}} />);
  expect(screen.getByRole("button", { name: "now" })).toBeDisabled();
});

// ── the arithmetic is visibly the drawer's ───────────────────────────────────────────────────────

test("LITERAL IS WHERE HE LANDS — the default pane is the unmodified characters, not a comparison", () => {
  mount();
  expect(screen.getByRole("button", { name: "Literal" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByTestId("cdd-literal")).toBeInTheDocument();
});

test("the comparison states that it is this window's and names where the unmodified characters are", () => {
  const { rerender, container } = mount();
  rerender(<ContextDrawerDiff agent="systemview-test" block={blockOf({ text: "changed", chars: 7, ts: 7 })} open onClose={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: /Changes/ }));
  const ribbon = container.querySelector(".cdd-dif__ribbon");
  expect(norm(ribbon.textContent)).toContain("Derived by this window");
  expect(norm(ribbon.textContent)).toContain("under Literal");
  // and getting back to them is one press that is always there
  fireEvent.click(screen.getByRole("button", { name: "Literal" }));
  expect(screen.getByTestId("cdd-literal").textContent).toBe("changed");
});

test("every derived number sits inside a marked element — none of this window's arithmetic is loose in the block's pane", () => {
  const { container } = mount();
  const rail = container.querySelector(".cdd-rail");
  expect(rail.className).toContain("cdd-mine");
  expect(rail.querySelector(".cdd-mine__sigil").textContent).toBe("⟂");
  // the sigil marks every derived region, and the block's own pane carries none of it
  expect(screen.getByTestId("cdd-literal").textContent).not.toContain("⟂");
});

test("the character delta against the compared composition is a stated figure, signed, beside the ticks", () => {
  const { rerender, container } = mount({ block: blockOf({ text: "abc", chars: 3, ts: 1 }) });
  rerender(<ContextDrawerDiff agent="systemview-test" block={blockOf({ text: "abcde", chars: 5, ts: 2 })} open onClose={() => {}} />);
  expect(container.querySelector(".cdd-rail__delta").textContent).toBe("+2 chars vs that one");

  rerender(<ContextDrawerDiff agent="systemview-test" block={blockOf({ text: "a", chars: 1, ts: 3 })} open onClose={() => {}} />);
  expect(container.querySelector(".cdd-rail__delta").textContent).toBe("-4 chars vs that one");
});

// ── the loaded rows are the ONE implementation ──────────────────────────────────────────────────

test("the rows beside the block are the Context view's own component, mounted — not a second implementation", () => {
  const { container } = mount();
  const rows = container.querySelector(".cdd__rows");
  expect(within(rows).getByText("loaded")).toBeInTheDocument();
  // LoadedSwitch's own control, proving the real component is what mounted
  expect(within(rows).getByRole("button", { name: "Ledger" })).toBeInTheDocument();
});

test("THE ROWS ARE FOR THE BLOCK'S AGENT — a drawer showing one session's block beside another's rows would be the worst kind of wrong", () => {
  mount();
  expect(mockAgent.loadedRows).toHaveBeenCalledWith(expect.objectContaining({ agent: "systemview-test" }));
});

// ── THE LOOP-CONTEXT LAYER — the one the claim actually names ───────────────────────────────────
//
// `Agent.loopBlock` recovers the composed block from the CLI transcript, where it survives verbatim.
// The door answers with ONE block and no series, so these assertions are about the two ways this
// drawer could misreport that answer: flattening its five non-found states into one empty box, and
// fabricating a history the door never handed over.

const LOOP_TEXT = '<loop-context type="skill" source="skill:planning">\nheld: claim\n</loop-context>';
const loopFound = (over = {}) => ({
  state: "found",
  block: { text: LOOP_TEXT, chars: LOOP_TEXT.length, at: 1798150000000, type: "skill", source: "skill:planning", ...(over.block || {}) },
  via: "the CLI transcript, which is where the composed block survives — autobot emits it nowhere (G-120)",
  sources: { transcript: "/Users/x/.claude/projects/-Users-x-p/abc.jsonl", tailBytes: 4194304, size: 3060164198, whole: false },
  ...(() => {
    const o = { ...over };
    delete o.block;
    return o;
  })(),
});

const mountLoop = (loop, props = {}) =>
  render(<ContextDrawerDiff agent="systemview-test" block={blockOf()} loop={loop} open onClose={() => {}} {...props} />);

test("THE LOOP BLOCK IS THE CHARACTERS — found, it is what he lands on, verbatim, over a shelf that also has text", () => {
  mountLoop(loopFound());
  expect(screen.getByRole("button", { name: /loop context/ })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByTestId("cdd-literal").textContent).toBe(LOOP_TEXT);
});

test("the block's own opening tag is read as facts beside it — the mode and the run that declared it", () => {
  const { container } = mountLoop(loopFound());
  const head = container.querySelector(".cdd__head");
  expect(head.textContent).toContain("skill");
  expect(head.textContent).toContain("skill:planning");
  // and they are facts ABOUT it, not smuggled into it
  expect(screen.getByTestId("cdd-literal").textContent).toBe(LOOP_TEXT);
});

test("THE PROVENANCE IS ON SCREEN AND IT IS PER LAYER — the transcript for the loop block, autobot's own event for the shelf", () => {
  mountLoop(loopFound());
  expect(screen.getByTestId("cdd-via").textContent).toContain("the CLI transcript");
  fireEvent.click(screen.getByRole("button", { name: /every-turn shelf/ }));
  expect(screen.getByTestId("cdd-via").textContent).toContain("context.injected");
});

test("the door writes the time as `at` and the drawer reads it — a timestamp is not dropped over a key name", () => {
  const { container } = mountLoop(loopFound());
  expect(container.querySelector(".cdd__head").textContent).not.toContain("no timestamp");
});

test("both layers are always reachable, each carrying what it is currently saying without being pressed", () => {
  mountLoop({ state: "none", why: "the whole transcript was read and carries no loop-context block", sources: {} });
  const loopBtn = screen.getByRole("button", { name: /loop context/ });
  const shelfBtn = screen.getByRole("button", { name: /every-turn shelf/ });
  expect(loopBtn.textContent).toContain("none");
  expect(shelfBtn.textContent).toContain(`${TEXT.length} chars`);
  // characters beat an explanation for the opening view, and the loop layer is one press away
  expect(shelfBtn).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(loopBtn);
  expect(norm(document.body.textContent)).toContain("carries no loop-context block");
});

test("FIVE NON-FOUND STATES ARE FIVE SCREENS — each headed differently and each printing the door's own words", () => {
  const cases = [
    ["none", "the whole transcript was read and carries no loop-context block", "read end to end"],
    ["none-in-tail", "no loop-context block in the last 4194304 bytes of a 3060164198-byte transcript", "Not in the part of the transcript that was read"],
    ["no-transcript", "the session is recorded and its transcript is not on disk", "its transcript is not on disk"],
    ["no-session", "no session record names this agent — nothing to read a transcript for", "No session record names this agent"],
    ["unreadable", "the transcript could not be read", "answered with an error"],
  ];
  const seenHeads = new Set();
  for (const [state, why, head] of cases) {
    const utils = mountLoop({ state, block: null, why, sources: { tailBytes: 4194304, size: 3060164198 } });
    fireEvent.click(screen.getByRole("button", { name: /loop context/ }));
    const t = norm(utils.container.textContent);
    expect(t).toContain(head);
    // THE DOOR'S WORDS, PRINTED — not paraphrased. The door knows what it read; this window does not.
    expect(t).toContain(why);
    seenHeads.add(head);
    utils.unmount();
  }
  expect(seenHeads.size).toBe(5);
});

test("NONE-IN-TAIL NEVER READS AS 'THERE IS NO LOOP CONTEXT' — it states the proportion that was unread and says so in words", () => {
  const utils = mountLoop({
    state: "none-in-tail",
    block: null,
    why: "no loop-context block in the last 4194304 bytes of a 3060164198-byte transcript — this is NOT a statement that the conversation has none, and an older block is not reachable from a tail",
    sources: { transcript: "/p/abc.jsonl", tailBytes: 4194304, size: 3060164198, whole: false },
  });
  fireEvent.click(screen.getByRole("button", { name: /loop context/ }));
  const t = norm(utils.container.textContent);
  expect(t).toContain("This is not a statement that the session has no loop context");
  expect(t).toContain("0.14% of the file");
  expect(t).toContain("99.86% is unread, not empty");
  expect(t).toContain("4.0 MB of a 2.85 GB transcript");
});

test("the tail proportion is marked as the DRAWER'S arithmetic, because the door never stated a percentage", () => {
  const utils = mountLoop({
    state: "none-in-tail",
    block: null,
    why: "not in the tail",
    sources: { tailBytes: 4194304, size: 3060164198, whole: false },
  });
  fireEvent.click(screen.getByRole("button", { name: /loop context/ }));
  const mine = utils.container.querySelector(".cdd-say .cdd-mine");
  expect(mine.textContent).toContain("⟂");
  expect(mine.textContent).toContain("% of the file");
});

test("NOT HANDED THE LOOP ANSWER is a different screen from the door answering `none`", () => {
  const unasked = render(<ContextDrawerDiff agent="systemview-test" block={null} loop={null} open onClose={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: /loop context/ }));
  const a = norm(unasked.container.textContent);
  expect(a).toContain("has not been handed the loop answer");
  expect(a).toContain("it is unread, not empty");
  expect(a).toContain("Agent.loopBlock");
  unasked.unmount();

  const asked = mountLoop({ state: "none", block: null, why: "the whole transcript was read and carries no loop-context block", sources: {} });
  fireEvent.click(screen.getByRole("button", { name: /loop context/ }));
  const b = norm(asked.container.textContent);
  expect(a).not.toBe(b);
  expect(b).not.toContain("has not been handed the loop answer");
});

test("a state the drawer does not recognise is reported as that, rather than rendering as nothing", () => {
  const utils = mountLoop({ state: "something-new", block: null, why: "the door grew a sixth answer" });
  fireEvent.click(screen.getByRole("button", { name: /loop context/ }));
  expect(norm(utils.container.textContent)).toContain("a state this drawer does not recognise: something-new");
  expect(norm(utils.container.textContent)).toContain("the door grew a sixth answer");
});

// ── the rail, per layer ─────────────────────────────────────────────────────────────────────────

test("THE RAIL SAYS WHICH LAYER IT READS, and the loop rail never claims to be the session's series", () => {
  const { rerender, container } = mountLoop(loopFound());
  expect(norm(container.textContent)).toContain("1 loop block observed since this drawer opened");
  expect(norm(container.textContent)).toContain("not the session's series");

  rerender(
    <ContextDrawerDiff
      agent="systemview-test"
      block={blockOf()}
      loop={loopFound({ block: { text: `${LOOP_TEXT}\nmore`, at: 1798150060000 } })}
      open
      onClose={() => {}}
    />,
  );
  expect(norm(container.textContent)).toContain("2 loop blocks observed since this drawer opened");

  // and switching layers switches which history is on the rail
  fireEvent.click(screen.getByRole("button", { name: /every-turn shelf/ }));
  expect(norm(container.textContent)).toContain("1 shelf composition seen since this drawer mounted");
});

test("THE SAME ANSWER POLLED TWICE IS ONE BLOCK — the door hands over the newest each time and a poll is not a composition", () => {
  const { rerender, container } = mountLoop(loopFound());
  rerender(<ContextDrawerDiff agent="systemview-test" block={blockOf()} loop={loopFound()} open onClose={() => {}} />);
  expect(norm(container.textContent)).toContain("1 loop block observed since this drawer opened");
});

test("two loop answers are diffed against each other, and the characters stay one press away", () => {
  const { rerender } = mountLoop(loopFound({ block: { text: "held: claim", at: 1 } }));
  rerender(
    <ContextDrawerDiff agent="systemview-test" block={blockOf()} loop={loopFound({ block: { text: "held: spec", at: 2 } })} open onClose={() => {}} />,
  );
  fireEvent.click(screen.getByRole("button", { name: /Changes/ }));
  const rows = screen.getByTestId("cdd-diff-rows");
  expect(within(rows).getByText("held: claim")).toBeInTheDocument();
  expect(within(rows).getByText("held: spec")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Literal" }));
  expect(screen.getByTestId("cdd-literal").textContent).toBe("held: spec");
});

test("A CHANGED DECLARING RUN IS ITS OWN STATED FINDING — characters moving because a different run drives the block is not the same as an edit", () => {
  const { rerender, container } = mountLoop(loopFound({ block: { text: "a", at: 1, source: "skill:planning" } }));
  rerender(
    <ContextDrawerDiff
      agent="systemview-test"
      block={blockOf()}
      loop={loopFound({ block: { text: "b", at: 2, source: "job:nightly" } })}
      open
      onClose={() => {}}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /Changes/ }));
  const note = container.querySelector(".cdd-dif__note");
  expect(norm(note.textContent)).toContain("The declaring run changed between these two: skill:planning → job:nightly");
  expect(note.className).toContain("cdd-mine");
});

test("with one loop answer observed, the changes pane says WHY — the door hands over no series, so there is nothing to fabricate one from", () => {
  const { container } = mountLoop(loopFound());
  fireEvent.click(screen.getByRole("button", { name: /Changes/ }));
  expect(norm(container.textContent)).toContain("hands over the newest block and no series");
});

// ── it writes nothing ────────────────────────────────────────────────────────────────────────────

test("THE SURFACE IS A READER — the component has no door of its own, so there is no write path to find", () => {
  const src = fs.readFileSync(path.join(__dirname, "ContextDrawerDiff.js"), "utf8");
  expect(src).not.toMatch(/from "\.\.\/\.\.\/utils\/hub"/);
  expect(src).not.toMatch(/\bfetch\s*\(/);
  expect(src).not.toMatch(/localStorage|sessionStorage/);
  const diffSrc = fs.readFileSync(path.join(__dirname, "diff.js"), "utf8");
  expect(diffSrc).not.toMatch(/import .* from/);
});
