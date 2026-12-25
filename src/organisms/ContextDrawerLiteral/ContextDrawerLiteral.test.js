import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ContextDrawerLiteral from "./ContextDrawerLiteral";

// WHAT THIS SUITE IS FOR.
//
// The loaded rows prove themselves in their own folder (`LoadedTenancy` — the Ledger and Lifelines
// readings and the switch over them were deleted on 2026-12-25); the rows door is pinned by
// `api/loadedRows.test.js` and the loop-block door by `api/loopBlock.test.js`. None of that is
// retested here — in particular, nothing here asserts anything about HOW the transcript is read.
//
// What is true only of THIS surface is the promise it makes about the two blocks: that what is on
// screen IS the characters the agent received — not reflowed, not parsed, not summarised — that
// each layer is named for what it is, that every way of having nothing is its own distinguishable
// screen (five of them for the loop block, and `loop === null` is a sixth), that `none-in-tail`
// can never be read as "there is no loop context", and that a summoned surface can be put away
// from the keyboard.

// `LoadedTenancy` reaches the hub through `Agent.loadedRows`. Mocked here the way its own suite does
// it, so the drawer can be rendered with the REAL rows component and we can see what it is handed.
let mockAgent;
jest.mock("../../utils/hub", () => ({ getAgent: () => mockAgent }));

const NOW = 1798147076635;

// A shelf block with the shapes a markdown renderer would be tempted by: a heading, a list, a
// fence, a link, emphasis, a table pipe, and indentation that only means something if it survives.
const MARKDOWNY = [
  "## Subscribed notes",
  "",
  "- **held**: `concept:claim` — 3h",
  "  - nested, two spaces in",
  "",
  "```js",
  "const x = 1; // not highlighted, not executed, just characters",
  "```",
  "",
  "| a | b |",
  "| - | - |",
  "",
  "[a link](https://example.com) and *emphasis* and _more_",
].join("\n");

// The loop block as it really arrives — it OPENS WITH A TAG, which is the shape most likely to be
// eaten by a renderer, and the one `transcriptMessages` throws away upstream.
const LOOP_OPEN_TAG = '<loop-context type="skill" source="skill:planning">';
const LOOPTEXT = [
  LOOP_OPEN_TAG,
  "## held",
  "- concept:claim — 3h, run rmy21nfwx08",
  "",
  "## the objective",
  "  ARC-003-O-monitor-surfaces — indented on purpose",
  "</loop-context>",
].join("\n");

const TRANSCRIPT = "/Users/x/.claude/projects/-Users-x-Systemly-systemview/abc.jsonl";
const TAIL = 4 * 1024 * 1024;
const HUGE = 2850000000; // the 2.85 GB transcript the tail bound was measured against

const block = (over = {}) => ({ text: MARKDOWNY, moment: "every-turn", chars: MARKDOWNY.length, ts: NOW, ...over });

const loopFound = (over = {}) => ({
  state: "found",
  block: { text: LOOPTEXT, chars: LOOPTEXT.length, at: NOW, type: "skill", source: "skill:planning", ...(over.block || {}) },
  via: "the CLI transcript, which is where the composed block survives — autobot emits it nowhere (G-120)",
  sources: { transcript: TRANSCRIPT, tailBytes: TAIL, size: HUGE, whole: false },
  ...over,
});

// The door's own `why` wording for each absence, as `api/loopBlock.js` writes it.
const WHY = {
  "none-in-tail": `no loop-context block in the last ${TAIL} bytes of a ${HUGE}-byte transcript — this is NOT a statement that the conversation has none, and an older block is not reachable from a tail`,
  none: "the whole transcript was read and carries no loop-context block — the block rides only while an open run declares the mode, so an agent with no such run receives none",
  "no-session": "no session record names this agent — nothing to read a transcript for",
  "no-transcript": "the session is recorded and its transcript is not on disk",
  unreadable: "the transcript could not be read",
};

const loopAbsent = (state, over = {}) => ({
  state,
  block: null,
  why: WHY[state],
  sources:
    state === "none-in-tail"
      ? { transcript: TRANSCRIPT, tailBytes: TAIL, size: HUGE, whole: false }
      : state === "none"
        ? { transcript: TRANSCRIPT, tailBytes: 1200, size: 1200, whole: true }
        : { transcript: TRANSCRIPT },
  ...over,
});

beforeEach(() => {
  mockAgent = { loadedRows: jest.fn(async () => ({ held: [], touched: [] })) };
  window.localStorage.clear();
});

// ── it is summoned ─────────────────────────────────────────────────────────────────────────────

test("CLOSED IT IS NOTHING — a drawer that is always on screen is not a drawer, and `open` is the whole of that", () => {
  const { container } = render(
    <ContextDrawerLiteral agent="systemview-test" block={block()} loop={loopFound()} open={false} />,
  );
  expect(container).toBeEmptyDOMElement();
  // And nothing was fetched on its behalf either: a closed drawer must not be polling the hub.
  expect(mockAgent.loadedRows).not.toHaveBeenCalled();
});

test("ESCAPE PUTS IT AWAY, and the close control has an accessible name and takes focus on open — it must be reachable without a mouse", () => {
  const onClose = jest.fn();
  render(<ContextDrawerLiteral agent="systemview-test" block={block()} loop={loopFound()} open onClose={onClose} />);

  const close = screen.getByRole("button", { name: /close the standing-context drawer/i });
  expect(close).toHaveFocus();

  fireEvent.keyDown(document, { key: "Escape" });
  expect(onClose).toHaveBeenCalledTimes(1);

  fireEvent.click(close);
  expect(onClose).toHaveBeenCalledTimes(2);
});

test("a CLOSED drawer does not eat Escape — the composer underneath it owns that key when nothing is summoned", () => {
  const onClose = jest.fn();
  const { rerender } = render(<ContextDrawerLiteral agent="a" block={block()} open onClose={onClose} />);
  rerender(<ContextDrawerLiteral agent="a" block={block()} open={false} onClose={onClose} />);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(onClose).not.toHaveBeenCalled();
});

// ── two layers, each named for what it is ──────────────────────────────────────────────────────

test("BOTH STANDING LAYERS ARE ON SCREEN AT ONCE, each named for what it is, neither behind a press", () => {
  const { container } = render(<ContextDrawerLiteral agent="a" block={block()} loop={loopFound()} open />);

  const words = Array.from(container.querySelectorAll(".ctxlit__layer-word")).map((n) =>
    n.textContent.split("—")[0].trim(),
  );
  expect(words[0]).toMatch(/^loop context/);
  expect(words[1]).toMatch(/^injected context/);

  // and both bodies are really there, not one of them collapsed
  expect(screen.getByTestId("ctxlit-loop-text").textContent).toBe(LOOPTEXT);
  expect(screen.getByTestId("ctxlit-text").textContent).toBe(MARKDOWNY);
});

test("THE UMBRELLA WORD NAMES THE PAIR — neither layer's name is borrowed for the whole drawer", () => {
  const { container } = render(<ContextDrawerLiteral agent="a" block={block()} loop={loopFound()} open />);
  expect(container.querySelector(".ctxlit__word").textContent).toBe("standing context");
});

test("the layer with characters takes the room and a layer that is only a message does not — an absence must not read as half the story", () => {
  const { container } = render(<ContextDrawerLiteral agent="a" block={block()} loop={loopAbsent("none-in-tail")} open />);
  const layers = container.querySelectorAll(".ctxlit__layer");
  expect(layers[0].className).toMatch(/--msg/); // the loop block is an absence here
  expect(layers[1].className).toMatch(/--text/); // the shelf has characters
});

// ── the loop block is the characters ───────────────────────────────────────────────────────────

test("THE LOOP BLOCK IS VERBATIM — every character on screen as one string, its opening TAG included and unparsed", () => {
  render(<ContextDrawerLiteral agent="a" block={null} loop={loopFound()} open />);
  const pre = screen.getByTestId("ctxlit-loop-text");

  expect(pre.textContent).toBe(LOOPTEXT);
  // the tag is the shape most likely to be swallowed — upstream `transcriptMessages` drops any text
  // block starting with `<`, so a surface that renders it as markup would lose the whole block
  expect(pre.textContent).toContain(LOOP_OPEN_TAG);
  expect(pre.textContent).toContain("</loop-context>");
  // ONE NODE, NO CHILDREN: nothing was parsed into elements, so nothing had to be re-joined to read
  expect(pre.children).toHaveLength(0);
});

test("THE MARKDOWN IS NOT RENDERED IN EITHER LAYER — the syntax is on screen as syntax, and no heading, list, link, emphasis or table element came out of it", () => {
  render(<ContextDrawerLiteral agent="a" block={block()} loop={loopFound()} open />);

  for (const id of ["ctxlit-text", "ctxlit-loop-text"]) {
    const pre = screen.getByTestId(id);
    expect(pre.children).toHaveLength(0);
    for (const tag of ["h1", "h2", "h3", "li", "ul", "ol", "a", "em", "strong", "table", "code"]) {
      expect(pre.querySelector(tag)).toBeNull();
    }
  }
  // the characters themselves, not what they would mean
  const shelf = screen.getByTestId("ctxlit-text").textContent;
  expect(shelf).toContain("## Subscribed notes");
  expect(shelf).toContain("[a link](https://example.com) and *emphasis* and _more_");
  expect(shelf).toContain("```js");
  expect(screen.getByTestId("ctxlit-loop-text").textContent).toContain("## held");
});

test("NOTHING IS REFLOWED BY DEFAULT, and the ONE wrap control governs BOTH listings so the pane is never half-wrapped", () => {
  render(<ContextDrawerLiteral agent="a" block={block()} loop={loopFound()} open />);

  expect(screen.getByTestId("ctxlit-listing").className).not.toMatch(/--wrap/);
  expect(screen.getByTestId("ctxlit-loop-listing").className).not.toMatch(/--wrap/);
  expect(screen.getByRole("button", { name: /no wrap/i })).toHaveAttribute("aria-pressed", "false");

  const before = [screen.getByTestId("ctxlit-text").textContent, screen.getByTestId("ctxlit-loop-text").textContent];
  fireEvent.click(screen.getByRole("button", { name: /no wrap/i }));

  expect(screen.getByRole("button", { name: /soft-wrapped/i })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByTestId("ctxlit-listing").className).toMatch(/--wrap/);
  expect(screen.getByTestId("ctxlit-loop-listing").className).toMatch(/--wrap/);
  // and wrapping changed where the BOX breaks a line, not the text
  expect(screen.getByTestId("ctxlit-text").textContent).toBe(before[0]);
  expect(screen.getByTestId("ctxlit-loop-text").textContent).toBe(before[1]);
});

test("each listing's gutter is a COUNT OF THAT BLOCK'S OWN LINES and is kept out of the text", () => {
  const { container } = render(<ContextDrawerLiteral agent="a" block={block()} loop={loopFound()} open />);
  const gutters = container.querySelectorAll(".ctxlit__gutter");
  expect(gutters[0].querySelectorAll(".ctxlit__ln")).toHaveLength(LOOPTEXT.split("\n").length);
  expect(gutters[1].querySelectorAll(".ctxlit__ln")).toHaveLength(MARKDOWNY.split("\n").length);
  expect(gutters[0]).toHaveAttribute("aria-hidden", "true");
  // and the numbers live nowhere inside either text node
  expect(screen.getByTestId("ctxlit-loop-text").textContent).toBe(LOOPTEXT);
  expect(screen.getByTestId("ctxlit-text").textContent).toBe(MARKDOWNY);
});

test("blank lines and a TRAILING NEWLINE survive in both layers — whitespace is content in a block read literally", () => {
  const text = "first\n\n\n   indented\nlast\n";
  render(
    <ContextDrawerLiteral
      agent="a"
      block={block({ text, chars: text.length })}
      loop={loopFound({ block: { text, chars: text.length, at: NOW, type: "skill", source: "skill:planning" } })}
      open
    />,
  );
  expect(screen.getByTestId("ctxlit-text").textContent).toBe(text);
  expect(screen.getByTestId("ctxlit-loop-text").textContent).toBe(text);
});

// ── the facts about them, and only facts ───────────────────────────────────────────────────────

test("THE LOOP LAYER'S FACTS ARE FACTS — the mode, the run that declared it, the character and line counts, and when it was composed", () => {
  const { container } = render(<ContextDrawerLiteral agent="a" block={null} loop={loopFound()} open />);
  const facts = container.querySelector(".ctxlit__facts").textContent;
  expect(facts).toContain("skill");
  expect(facts).toContain("skill:planning");
  expect(facts).toContain(`${LOOPTEXT.length} chars`);
  expect(facts).toContain(`${LOOPTEXT.split("\n").length} lines`);
  expect(facts).toMatch(/composed /);
});

test("EACH LAYER IS READ UNDER ITS OWN TIMESTAMP NAME — the door's `at` and the feed's `ts` are two records' conventions, not a mistake, and neither layer is normalised into the other", () => {
  // the loop block as the door really ships it: `at`
  const { container, unmount } = render(
    <ContextDrawerLiteral
      agent="a"
      block={block()}
      loop={loopFound({ block: { text: "x", chars: 1, at: NOW, type: "skill", source: "skill:planning" } })}
      open
    />,
  );
  const bars = container.querySelectorAll(".ctxlit__facts");
  expect(bars[0].textContent).toMatch(/composed /); // loop layer, off `at`
  expect(bars[1].textContent).toMatch(/composed /); // shelf layer, off its own `ts`
  unmount();

  // tolerance for the door, not a merging of the contracts
  const second = render(
    <ContextDrawerLiteral agent="a" block={null} loop={loopFound({ block: { text: "x", chars: 1, ts: NOW } })} open />,
  );
  expect(second.container.querySelector(".ctxlit__facts").textContent).toMatch(/composed /);
});

test("A TIMESTAMP THIS WINDOW CANNOT FIND PRINTS NOTHING — never a 'no composition time' line, because a fact that arrived under a name we did not look up is OUR fault and not the record's absence", () => {
  const { container } = render(
    <ContextDrawerLiteral agent="a" block={null} loop={loopFound({ block: { text: "x", chars: 1, type: "skill" } })} open />,
  );
  const facts = container.querySelector(".ctxlit__facts").textContent;
  expect(facts).not.toMatch(/composed/i);
  // and nowhere on the surface does an absent timestamp get reported as a fault
  expect(container.textContent).not.toMatch(/no composition time|time not recorded|no timestamp/i);
  // the facts that ARE there still print
  expect(facts).toContain("1 chars");
});

test("PROVENANCE IS ON SCREEN for the loop block — the door's own `via` and the file it opened, so he is not taking the window's word for where the characters came from", () => {
  render(<ContextDrawerLiteral agent="a" block={null} loop={loopFound()} open />);
  const via = screen.getByTestId("ctxlit-loop-via").textContent;
  expect(via).toContain("the CLI transcript");
  expect(via).toContain("G-120");
  expect(via).toContain(TRANSCRIPT);
  // a tail-read `found` says so too: the block is verbatim, the SEARCH was partial
  expect(via).toMatch(/read from the last 4\.2 MB of 2\.85 GB/);
});

test("a count the door DECLARED that disagrees with the characters present is shown as a disagreement, not quietly resolved", () => {
  const { container } = render(
    <ContextDrawerLiteral agent="a" block={null} loop={loopFound({ block: { text: LOOPTEXT, chars: 99999, at: NOW } })} open />,
  );
  const facts = container.querySelector(".ctxlit__facts").textContent;
  expect(facts).toContain(`${LOOPTEXT.length} chars`);
  expect(facts).toContain("door declared 99999");
  expect(container.querySelector(".ctxlit__torn")).not.toBeNull();
});

test("THE FACTS BAR CARRIES FACTS AND NO SCORE — nothing on this surface is derived, judged, or ranked", () => {
  const { container } = render(<ContextDrawerLiteral agent="a" block={block()} loop={loopFound()} open />);
  const shelfFacts = container.querySelectorAll(".ctxlit__facts")[1].textContent;
  expect(shelfFacts).toContain("every-turn");
  expect(shelfFacts).toContain(`${MARKDOWNY.length} chars`);
  expect(shelfFacts).toContain(`${MARKDOWNY.split("\n").length} lines`);
  // `c-no-score-before-data`'s spirit on this surface: nothing derived, nothing judged.
  expect(container.textContent).not.toMatch(/stale|freshness|score|health/i);
});

test("a shelf block with no moment says the moment is not stated rather than printing an empty chip", () => {
  const { container } = render(<ContextDrawerLiteral agent="a" block={block({ moment: "" })} open />);
  expect(container.querySelector(".ctxlit__moment").textContent).toBe("moment not stated");
});

test("THE FOOTNOTE SAYS WHERE EACH LAYER COMES FROM — the shelf as an event, the loop block out of the CLI transcript because autobot emits it nowhere, and nothing recomposed", () => {
  render(<ContextDrawerLiteral agent="a" block={block()} loop={loopFound()} open />);
  const note = screen.getByTestId("ctxlit-note").textContent;
  expect(note).toMatch(/emitted\s+nowhere/i);
  expect(note).toMatch(/G-120/);
  expect(note).toMatch(/CLI transcript/i);
  expect(note).toMatch(/recomposed/i);
  // it must NOT still be claiming no window can read the loop block — that stopped being true
  expect(note).not.toMatch(/no window can read/i);
});

// ── the loop block's absences: five states, five screens, plus "nobody asked" ──────────────────

test("THE FIVE NON-FOUND STATES ARE FIVE DIFFERENT SCREENS, and each prints the door's own `why` verbatim rather than a paraphrase of it", () => {
  const seen = new Map();
  for (const state of ["none", "none-in-tail", "no-session", "no-transcript", "unreadable"]) {
    const { container, unmount } = render(
      <ContextDrawerLiteral agent="systemview-test" block={null} loop={loopAbsent(state)} open />,
    );
    const el = screen.getByTestId(`ctxlit-loop-${state}`);
    // the door said it in plain words already; the surface prints those words
    expect(el.textContent).toContain(WHY[state]);
    seen.set(state, container.querySelector(".ctxlit__layer").textContent);
    unmount();
  }
  expect(seen.size).toBe(5);
  // no two of them read the same
  expect(new Set(seen.values()).size).toBe(5);
});

test("`none-in-tail` NEVER READS AS 'there is no loop context' — it says what was READ, with the proportion of the file that was opened", () => {
  render(<ContextDrawerLiteral agent="a" block={null} loop={loopAbsent("none-in-tail")} open />);
  const el = screen.getByTestId("ctxlit-loop-none-in-tail");

  expect(el.textContent).toMatch(/not in the part of the transcript that was read/i);
  expect(el.textContent).toContain("4.2 MB");
  expect(el.textContent).toContain("2.85 GB");
  expect(el.textContent).toContain("0.15%"); // 4MiB of 2.85GB — a seventh of one percent
  expect(el.textContent).toMatch(/not.{0,40}has no loop context/i);
  expect(el.textContent).toMatch(/not a fault/i);
  // and it is emphatically not the same screen as a whole-file read finding none
  expect(screen.queryByTestId("ctxlit-loop-none")).toBeNull();
});

test("`none` after a WHOLE-FILE read is the common and correct answer and says so — it must not read as a breakage", () => {
  render(<ContextDrawerLiteral agent="a" block={null} loop={loopAbsent("none")} open />);
  const el = screen.getByTestId("ctxlit-loop-none");
  expect(el.textContent).toMatch(/whole transcript was read/i);
  expect(el.textContent).toMatch(/common and correct/i);
  expect(screen.queryByTestId("ctxlit-loop-none-in-tail")).toBeNull();
});

test("`unreadable` says the state is UNKNOWN rather than empty — unreadable is never the same as none", () => {
  render(<ContextDrawerLiteral agent="a" block={null} loop={loopAbsent("unreadable")} open />);
  expect(screen.getByTestId("ctxlit-loop-unreadable").textContent).toMatch(/never the same as none/i);
});

test("`no-session` is a fact about the AGENT, not about its context", () => {
  render(<ContextDrawerLiteral agent="a" block={null} loop={loopAbsent("no-session")} open />);
  const el = screen.getByTestId("ctxlit-loop-no-session");
  expect(el.textContent).toMatch(/no transcript to read/i);
  expect(el.textContent).toMatch(/not.{0,30}running on nothing/i);
});

test("`loop === null` IS NOT `state: 'none'` — nobody asked is a different answer from the door having looked, and the two look different", () => {
  const { container, unmount } = render(<ContextDrawerLiteral agent="a" block={null} loop={null} open />);
  const untold = screen.getByTestId("ctxlit-loop-untold").textContent;
  expect(untold).toMatch(/was not handed a loop-context answer/i);
  expect(untold).toContain("Agent.loopBlock");
  expect(untold).toMatch(/not.{0,40}no block exists/i);
  expect(container.querySelector(".ctxlit__layer").textContent).toContain("loop context");
  unmount();

  render(<ContextDrawerLiteral agent="a" block={null} loop={loopAbsent("none")} open />);
  expect(screen.getByTestId("ctxlit-loop-none").textContent).not.toBe(untold);
});

test("a `found` WITH NO CHARACTERS is named as the contradiction it is — not an absence, and not 'a state we do not know' when the state is known", () => {
  const { unmount } = render(
    <ContextDrawerLiteral agent="a" block={null} loop={{ state: "found", block: { text: "", chars: 0 }, why: "" }} open />,
  );
  expect(screen.queryByTestId("ctxlit-loop-listing")).toBeNull();
  const el = screen.getByTestId("ctxlit-loop-empty");
  expect(el.textContent).toMatch(/reported a block and there are no characters/i);
  expect(el.textContent).toMatch(/contradiction in the answer/i);
  // and it says in words why an empty pane would have been the wrong drawing
  expect(el.textContent).toMatch(/empty pane/i);
  expect(el.textContent).toMatch(/the loop context is nothing/i);
  unmount();

  // a `found` with no block at all lands on the same honest screen rather than crashing
  render(<ContextDrawerLiteral agent="a" block={null} loop={{ state: "found", block: null }} open />);
  expect(screen.getByTestId("ctxlit-loop-empty")).toBeInTheDocument();
});

test("a state this window has never heard of is printed BY NAME rather than folded into one of the five it is not", () => {
  render(<ContextDrawerLiteral agent="a" block={null} loop={{ state: "something-new", block: null, why: "the door grew a state" }} open />);
  const el = screen.getByTestId("ctxlit-loop-unknown");
  expect(el.textContent).toContain("something-new");
  expect(el.textContent).toContain("the door grew a state");
});

// ── the shelf's own absences, kept apart ───────────────────────────────────────────────────────

test("NO SHELF BLOCK AND AN AGENT NAMED: both readings are printed and neither is asserted — and it never reads as 'the agent runs on nothing'", () => {
  render(<ContextDrawerLiteral agent="systemview-test" block={null} open />);
  const body = screen.getByTestId("ctxlit-noblock").textContent;
  expect(body).toContain("systemview-test");
  expect(body).toMatch(/nothing has been composed yet/i);
  expect(body).toMatch(/was not handed it/i);
  expect(body).toMatch(/not.{0,4}.the agent is running on nothing/i);
  expect(screen.queryByTestId("ctxlit-listing")).toBeNull();
});

test("NO AGENT: the drawer blames itself, and it is a DIFFERENT screen from a named agent with no block", () => {
  const { unmount } = render(<ContextDrawerLiteral block={null} open />);
  const untold = screen.getByTestId("ctxlit-untold").textContent;
  expect(untold).toMatch(/has not been told which session/i);
  expect(screen.queryByTestId("ctxlit-noblock")).toBeNull();
  unmount();

  render(<ContextDrawerLiteral agent="systemview-test" block={null} open />);
  expect(screen.getByTestId("ctxlit-noblock").textContent).not.toBe(untold);
});

test("A SHELF BLOCK WHOSE TEXT IS EMPTY is its own screen — the composition ran and produced nothing, which is not the same as no block arriving", () => {
  const { container } = render(<ContextDrawerLiteral agent="a" block={block({ text: "", chars: 0 })} open />);
  expect(screen.getByTestId("ctxlit-emptytext").textContent).toMatch(/delivered and its text is empty/i);
  expect(screen.queryByTestId("ctxlit-noblock")).toBeNull();
  expect(screen.queryByTestId("ctxlit-untold")).toBeNull();
  // the moment it DID arrive at is still a fact worth having
  expect(container.querySelector(".ctxlit__moment").textContent).toBe("every-turn");
  expect(container.querySelector(".ctxlit__facts").textContent).toContain("0 chars");
});

test("a MISSING or junk text field is treated as empty rather than crashing the drawer the one time he opens it", () => {
  render(<ContextDrawerLiteral agent="a" block={{ moment: "every-turn" }} open />);
  expect(screen.getByTestId("ctxlit-emptytext")).toBeInTheDocument();
});

// ── the rows beside it ─────────────────────────────────────────────────────────────────────────

test("THE REAL ROWS MOUNT BESIDE THE BLOCKS and are handed this drawer's agent — one implementation in two places, not a second copy of them", async () => {
  render(<ContextDrawerLiteral agent="systemview-test" block={block()} loop={loopFound()} open />);
  await waitFor(() => expect(mockAgent.loadedRows).toHaveBeenCalled());
  expect(mockAgent.loadedRows.mock.calls[0][0]).toMatchObject({ agent: "systemview-test" });
});

test("IT IS LITERALLY THE CONTEXT VIEW'S OWN ROWS COMPONENT THAT MOUNTS — not a copy of them, and not a shape of its own: the claim says `the same loaded rows beside it`, and a surface growing its own renderer is exactly the drift that forbids", async () => {
  const { container } = render(<ContextDrawerLiteral agent="systemview-test" block={block()} loop={loopFound()} open />);
  await waitFor(() => expect(mockAgent.loadedRows).toHaveBeenCalled());
  // `LoadedTenancy`'s OWN head, in its OWN class namespace — nothing in this folder draws an `lt-*`
  // class, so finding one proves the real component mounted rather than a lookalike built here.
  //
  // IT USED TO ASSERT `LoadedSwitch`'s variation control group by name. That control is deleted, and
  // the behaviour this case exists to pin never was the control — it is that the rows are somebody
  // else's component. Asserting the switch's buttons would now pin a surface that does not exist.
  const head = container.querySelector(".lt-head__loaded");
  expect(head).toBeTruthy();
  expect(container.querySelector(".ctxlit__rows")).toBeTruthy();
});

test("IT WRITES NOTHING — the only door touched while the drawer is open is the rows' read, and nothing on it is pressable into a write", async () => {
  mockAgent = new Proxy(
    { loadedRows: jest.fn(async () => ({ held: [], touched: [] })) },
    {
      get(t, k) {
        if (k in t) return t[k];
        // Anything this folder reaches for that is NOT the read door fails the suite by name.
        if (typeof k === "string") t.__reached = (t.__reached || []).concat(k);
        return undefined;
      },
    },
  );
  const { container } = render(
    <ContextDrawerLiteral agent="systemview-test" block={block()} loop={loopFound()} open />,
  );
  await waitFor(() => expect(mockAgent.loadedRows).toHaveBeenCalled());

  // Press everything THIS FOLDER offers — the head and the block pane. The rows section's own
  // controls belong to `LoadedTenancy`'s suite, and pressing them here would only be re-testing
  // somebody else's component through mine.
  container.querySelectorAll(".ctxlit__head button, .ctxlit__blocks button").forEach((b) => fireEvent.click(b));

  const reached = (mockAgent.__reached || []).filter((k) => !k.startsWith("__") && k !== "then");
  expect(reached).toEqual([]);
});
