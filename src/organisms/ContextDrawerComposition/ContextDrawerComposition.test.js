import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ContextDrawerComposition, { blockState, loopState, stampOf, bytesSaid, shareSaid } from "./ContextDrawerComposition";

// WHAT THIS SURFACE OWES, as distinct from what the door and the rows already prove.
//
// `api/loopBlock.test.js` proves the DATA: the block found verbatim in the transcript, a subagent's
// records skipped, a torn line survived, the six states told apart. The loaded rows have their own
// suites (121 assertions across three variations). None of that is re-checked here. These assertions
// are about the six ways THIS drawer could be wrong over a correct answer:
//
//   · translating a block — reflowing, trimming, collapsing whitespace, rendering its tags as
//     elements, or drawing a model of its parts instead of its characters. The claim is only worth
//     something if "verbatim" is a check rather than a promise, so the central assertion reassembles
//     the rendered text and compares it to the input character for character — for BOTH layers.
//   · blending the two standing layers into one. They come from two composers, by two rules, with
//     two records, and arrive as two answers; one pane holding both would show a block neither
//     composer ever produced.
//   · flattening the absences. The loop door distinguishes six states and the drawer adds two of its
//     own, and `none-in-tail` is the one that must NEVER read as "there is no loop context" — a 4 MB
//     tail of a 2.85 GB transcript is 0.14% of the file.
//   · paraphrasing the door. `why` and `via` are the door's own words about what it did, and this
//     surface knows only what it was told.
//   · writing. It reads nothing itself; the rows read one door and there is no second call.
//   · being un-closable — summoned means a real way out, by key as well as by mouse.
//
// THE ROWS CALL THE HUB, so the hub module is mocked the way the Loaded* suites mock it: `getAgent`
// returns a fake carrying the hub's OTHER verbs too, so "it only reads the one door" is a check and
// not a hope — a surface that reached for `concepts`, for `loopBlock` itself, or invented a write
// would light one of these up.
let mockAgent;
jest.mock("../../utils/hub", () => ({ getAgent: () => mockAgent }));

const NOW = 1798150000000;

const loadedAnswer = {
  agent: "systemview-test",
  since: null,
  now: NOW,
  held: [],
  touched: [],
  skills: [],
  cliff: null,
  counts: { held: 0, touched: 0, skills: 0, alsoHeld: 0, tornDialLines: 0, lost: 0 },
  sources: {},
  score: null,
};

const hub = () => ({
  loadedRows: jest.fn(() => Promise.resolve(loadedAnswer)),
  loopBlock: jest.fn(),
  concepts: jest.fn(),
  documentsRegistry: jest.fn(),
  board: jest.fn(),
  conceptsWrite: jest.fn(),
  remember: jest.fn(),
});

// THE COMPOSED LOOP BLOCK, shaped like the real article — the tagged wrapper the door matches on,
// a held concept with its indented body, blank lines between the parts, trailing spaces inside a
// line, markdown that is NOT to be rendered, and a line long enough to need folding. Each of those
// is a way a surface quietly edits text it was told to show.
const LOOP_TEXT = [
  '<loop-context type="concepts" source="skill:planning" held="2">',
  "",
  "- **claim** (concept:system:claim) · held 31m   ",
  "  a checkable statement somebody walks later to find out whether the thing does what was agreed",
  "",
  '<run-objective source="skill:planning" progress="3/7">',
  "You are on: converge room 2 with him and land the decisions where they land. Do not write the RFC inside the planning report, and do not close the run while a decision is still open.",
  "</run-objective>",
  "</loop-context>",
].join("\n");

const LOOP = {
  state: "found",
  block: { text: LOOP_TEXT, chars: LOOP_TEXT.length, at: NOW - 42_000, type: "concepts", source: "skill:planning" },
  via: "the CLI transcript, which is where the composed block survives — autobot emits it nowhere (G-120)",
  sources: { transcript: "/Users/x/.claude/projects/-Users-x-Systemly-systemview/abc.jsonl", tailBytes: 4194304, size: 2850000000, whole: false },
};

// THE EVERY-TURN SHELF — a different composer, a different wrapper, and it really does arrive
// separately. Keeping a second fixture is the point rather than belt-and-braces: the two layers are
// two answers, and a suite with one fixture could not tell a blended pane from a correct one.
const SHELF_TEXT = [
  '<injected-context moment="every-turn" count="1">',
  "",
  "- **never suggest page reload to me again** — the window self-updates and holds the swap",
  "</injected-context>",
].join("\n");

const SHELF = { text: SHELF_TEXT, moment: "every-turn", chars: SHELF_TEXT.length, ts: NOW - 9_000 };

const mount = (props = {}) =>
  render(
    <ContextDrawerComposition agent="systemview-test" block={SHELF} loop={LOOP} open onClose={() => {}} {...props} />,
  );

// The rows mount on every screen, so every test waits for their door to answer before asserting —
// otherwise an act() warning is the only thing the suite tells you.
const settled = async () => {
  await waitFor(() => expect(mockAgent.loadedRows).toHaveBeenCalled());
};

const linesOf = (testid) =>
  [...screen.getByTestId(testid).querySelectorAll(".cdc__text")].map((n) => n.textContent);

beforeEach(() => {
  mockAgent = hub();
  window.localStorage.clear();
});

describe("the composed loop-context block — the thing the claim names", () => {
  test("THE CHARACTERS COME BACK EXACTLY — reassembling the rendered lines gives the block, verbatim, with its blank lines, its indentation and its trailing spaces", async () => {
    mount();
    await settled();
    expect(linesOf("cdc-raw-loop").join("\n")).toBe(LOOP_TEXT);
  });

  test("its tags are TEXT, never elements — a block full of angle brackets must not become markup", async () => {
    const { container } = mount();
    await settled();
    expect(container.querySelector("loop-context")).toBeNull();
    expect(container.querySelector("run-objective")).toBeNull();
    expect(container.querySelector("injected-context")).toBeNull();
    expect(screen.getByTestId("cdc-raw-loop").textContent).toContain(
      '<loop-context type="concepts" source="skill:planning" held="2">',
    );
  });

  test("its markdown is shown as characters and not rendered — `**claim**` stays those characters, and no <strong> is drawn", async () => {
    mount();
    await settled();
    expect(linesOf("cdc-raw-loop").some((l) => l.includes("**claim**"))).toBe(true);
    expect(screen.getByTestId("cdc-raw-loop").querySelector("strong")).toBeNull();
    expect(screen.getByTestId("cdc-raw-loop").querySelector("em")).toBeNull();
    expect(screen.getByTestId("cdc-raw-loop").querySelector("a")).toBeNull();
  });

  test("every line is numbered, and the count of rows is the count of the block's own lines — the gutter is position, not an opinion about the text", async () => {
    mount();
    await settled();
    const nums = [...screen.getByTestId("cdc-raw-loop").querySelectorAll(".cdc__num")].map((n) => n.textContent);
    expect(nums).toHaveLength(LOOP_TEXT.split("\n").length);
    expect(nums[0]).toBe("1");
    expect(nums[nums.length - 1]).toBe(String(LOOP_TEXT.split("\n").length));
  });

  test("the blank lines are blank — an empty line is rendered empty and given its height in CSS, because padding it with a space puts a character in the block the agent never got", async () => {
    mount();
    await settled();
    expect(linesOf("cdc-raw-loop")[1]).toBe("");
    expect(linesOf("cdc-raw-loop")[4]).toBe("");
  });

  test("THIS VARIATION LANDS SOFT-WRAPPED AND THE OTHER TWO LAND EXACT — the characters are identical either way (the case below proves that), so this records a DIVERGENCE between the three readings for him to rule on, and decides nothing: whether a browser folding a long line counts as the `no translation` the claim forbids is his call, not this suite's", async () => {
    mount();
    await settled();
    // the measured default: `useState(true)`, against `useState(false)` in ContextDrawerLiteral and
    // ContextDrawerDiff, each pinned by its own suite's no-reflow-by-default case
    expect(document.querySelector(".cdc__raw--wrap")).toBeTruthy();
    expect(document.querySelector(".cdc__raw--exact")).toBeNull();
    expect(screen.getByRole("button", { name: "wrap" })).toHaveAttribute("aria-pressed", "true");
  });

  test("FOLDING A LONG LINE DOES NOT EDIT IT — wrap and exact render the same characters, and the mode is the only thing that changes", async () => {
    mount();
    await settled();
    expect(document.querySelector(".cdc__raw--wrap")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "wrap" }));
    expect(document.querySelector(".cdc__raw--exact")).toBeTruthy();
    expect(linesOf("cdc-raw-loop").join("\n")).toBe(LOOP_TEXT);
  });

  test("NOTHING PARSES THE BLOCK — no part index, no tag count, no summary of what is in it stands between him and the text", async () => {
    const { container } = mount();
    await settled();
    expect(container.querySelector(".cdc__parts")).toBeNull();
    const facts = [...container.querySelectorAll(".cdc__layer--loop .cdc__fact")].map((n) => n.textContent).join(" | ");
    // the tag's own two attributes are facts the door read off the opener; nothing about the BODY
    expect(facts).toContain("type: concepts");
    expect(facts).toContain("source: skill:planning");
    expect(facts).not.toContain("held");
    expect(facts).not.toContain("objective");
    expect(facts).not.toContain("part");
  });

  test("THE PROVENANCE IS ON SCREEN — the door's own `via`, so a reader does not have to take the window's word for where the characters came from", async () => {
    mount();
    await settled();
    expect(screen.getByTestId("cdc-loop-via").textContent).toBe(LOOP.via);
    expect(screen.getByTestId("cdc-loop-via").textContent).toContain("transcript");
  });

  test("the sizes and the composition time are stated, and `at` is read as readily as `ts` — a timestamp under the other name must not render as 'no time recorded'", async () => {
    const { container } = mount();
    await settled();
    const facts = container.querySelector(".cdc__layer--loop .cdc__facts").textContent;
    expect(facts).toContain(`${LOOP_TEXT.length} characters`);
    expect(facts).toContain(`${LOOP_TEXT.split("\n").length} lines`);
    expect(facts).toContain("composed");
    expect(facts).not.toContain("no composition time recorded");
    expect(stampOf({ at: 5 })).toBe(5);
    expect(stampOf({ ts: 7, at: 5 })).toBe(7);
    expect(stampOf({})).toBeNull();
  });

  test("a count that disagrees with the characters that arrived says BOTH — a quiet discrepancy is a hidden one", async () => {
    const { container } = mount({ loop: { ...LOOP, block: { ...LOOP.block, chars: 9999 } } });
    await settled();
    expect(container.textContent).toContain(`${LOOP_TEXT.length} characters`);
    expect(container.textContent).toContain("composer counted 9999");
  });
});

describe("two standing layers, drawn as two things", () => {
  test("BOTH ARE ON SCREEN AND NEITHER IS BLENDED INTO THE OTHER — two panes, each holding only its own composer's characters", async () => {
    mount();
    await settled();
    expect(linesOf("cdc-raw-loop").join("\n")).toBe(LOOP_TEXT);
    expect(linesOf("cdc-raw-shelf").join("\n")).toBe(SHELF_TEXT);
    expect(screen.getByTestId("cdc-raw-loop").textContent).not.toContain("injected-context");
    expect(screen.getByTestId("cdc-raw-shelf").textContent).not.toContain("loop-context");
  });

  test("each layer is labelled with the opening tag ITS OWN composer wrote, rather than a name invented by this window", async () => {
    const { container } = mount();
    await settled();
    const loop = container.querySelector('[data-layer="loop"] .cdc__layertag').textContent;
    const shelf = container.querySelector('[data-layer="shelf"] .cdc__layertag').textContent;
    expect(loop).toBe("<loop-context>");
    expect(shelf).toBe('<injected-context moment="every-turn">');
  });

  test("the loop block LEADS — it is the one the claim names, and the shelf follows as its own section", async () => {
    const { container } = mount();
    await settled();
    const order = [...container.querySelectorAll("[data-layer]")].map((n) => n.getAttribute("data-layer"));
    expect(order).toEqual(["loop", "shelf"]);
  });

  test("a layer folds and unfolds without either block being edited — and the header still names it when folded, so nothing is hidden, only folded", async () => {
    mount();
    await settled();
    fireEvent.click(screen.getByRole("button", { name: "Fold the every-turn shelf layer" }));
    expect(screen.queryByTestId("cdc-raw-shelf")).toBeNull();
    expect(screen.getByText('<injected-context moment="every-turn">')).toBeInTheDocument();
    // the other layer is untouched by its neighbour folding
    expect(linesOf("cdc-raw-loop").join("\n")).toBe(LOOP_TEXT);
    fireEvent.click(screen.getByRole("button", { name: "Unfold the every-turn shelf layer" }));
    expect(linesOf("cdc-raw-shelf").join("\n")).toBe(SHELF_TEXT);
  });

  test("the shelf's moment is printed and only `every-turn` earns the word standing", async () => {
    const { container } = mount({ block: { ...SHELF, moment: "post-compaction" } });
    await settled();
    expect(container.textContent).toContain("moment: post-compaction");
    expect(container.querySelector(".cdc__fact--standing")).toBeNull();
    expect(container.querySelector(".cdc__fact--notstanding")).toBeTruthy();
    expect(linesOf("cdc-raw-shelf").join("\n")).toBe(SHELF_TEXT);
  });

  test("one layer being silent never silences the other — a found loop block still renders beside an untold shelf, and the reverse", async () => {
    const a = render(<ContextDrawerComposition agent="systemview-test" loop={LOOP} open onClose={() => {}} />);
    await settled();
    expect(linesOf("cdc-raw-loop").join("\n")).toBe(LOOP_TEXT);
    expect(screen.getByTestId("cdc-shelf-untold")).toBeInTheDocument();
    a.unmount();

    render(<ContextDrawerComposition agent="systemview-test" block={SHELF} loop={null} open onClose={() => {}} />);
    await settled();
    expect(linesOf("cdc-raw-shelf").join("\n")).toBe(SHELF_TEXT);
    expect(screen.getByTestId("cdc-loop-untold")).toBeInTheDocument();
  });
});

describe("the loop door's answers — eight screens, not one", () => {
  const mountLoop = async (loop) => {
    const r = render(<ContextDrawerComposition agent="systemview-test" block={SHELF} loop={loop} open onClose={() => {}} />);
    await settled();
    return r;
  };

  test("loopState names them apart, and an unrecognised state is carried through rather than guessed at", () => {
    expect(loopState(undefined)).toBe("untold");
    expect(loopState(null)).toBe("untold");
    expect(loopState(LOOP)).toBe("found");
    expect(loopState({ state: "found", block: { text: "" } })).toBe("empty");
    expect(loopState({ state: "found", block: null })).toBe("empty");
    for (const s of ["none", "none-in-tail", "no-transcript", "no-session", "unreadable"]) {
      expect(loopState({ state: s })).toBe(s);
    }
    expect(loopState({ state: "something-new" })).toBe("unknown:something-new");
  });

  test("NONE-IN-TAIL NEVER READS AS 'THERE IS NO LOOP CONTEXT' — it is 'not in the bytes that were read', and the proportion is on screen", async () => {
    const why =
      "no loop-context block in the last 4194304 bytes of a 2850000000-byte transcript — this is NOT a statement that the conversation has none, and an older block is not reachable from a tail";
    const { container } = await mountLoop({
      state: "none-in-tail",
      block: null,
      why,
      sources: { transcript: "/Users/x/.claude/projects/p/abc.jsonl", tailBytes: 4194304, size: 2850000000, whole: false },
    });
    const said = screen.getByTestId("cdc-loop-none-in-tail").textContent;
    expect(said).toContain("Not in the part of the transcript that was read");
    // the door's own words, verbatim rather than paraphrased
    expect(container.querySelector(".cdc__why").textContent).toBe(why);
    // and the proportion, in units a reader can hold
    const share = screen.getByTestId("cdc-tail-share").textContent;
    expect(share).toContain("4.19 MB");
    expect(share).toContain("2.85 GB");
    expect(share).toContain("0.15%");
    expect(said).toContain("unknown, not no");
    // THE HEADLINE IS THE PART READ WITHOUT READING THE REST, so it is the part that must not claim
    // the conversation has none. (The body may contain those words — it contains them inside the
    // explicit denial below, which is the opposite of the failure and must not be matched as it.)
    const headline = screen.getByTestId("cdc-loop-none-in-tail").querySelector("b").textContent;
    expect(headline).not.toMatch(/has no loop context|there is no loop context|carries no loop-context block/i);
    expect(said).toContain('This is NOT "the agent has no loop context"');
    expect(screen.queryByTestId("cdc-loop-none")).toBeNull();
  });

  test("NONE is the whole file read — the only answer that may say the conversation carries none, and it says it is normal rather than a fault", async () => {
    const why =
      "the whole transcript was read and carries no loop-context block — the block rides only while an open run declares the mode, so an agent with no such run receives none";
    const { container } = await mountLoop({
      state: "none",
      block: null,
      why,
      sources: { transcript: "/p/abc.jsonl", tailBytes: 1200, size: 1200, whole: true },
    });
    const said = screen.getByTestId("cdc-loop-none").textContent;
    expect(said).toContain("The whole transcript was read");
    expect(said).toContain("common and correct answer rather than a fault");
    expect(said).toContain("systemview-test");
    expect(container.querySelector(".cdc__why").textContent).toBe(why);
    expect(screen.queryByTestId("cdc-loop-none-in-tail")).toBeNull();
  });

  test("NO-TRANSCRIPT and NO-SESSION are facts about which sessions exist, not about the agent's context", async () => {
    const a = await mountLoop({ state: "no-transcript", block: null, why: "the session is recorded and its transcript is not on disk", sources: { transcript: "/p/gone.jsonl" } });
    expect(screen.getByTestId("cdc-loop-no-transcript").textContent).toContain("not on disk");
    expect(screen.getByTestId("cdc-loop-no-transcript").textContent).toContain("nothing is claimed");
    a.unmount();

    await mountLoop({ state: "no-session", block: null, why: "no session record names this agent — nothing to read a transcript for" });
    expect(screen.getByTestId("cdc-loop-no-session").textContent).toContain("No session record names this agent");
    expect(screen.queryByTestId("cdc-loop-none")).toBeNull();
  });

  test("UNREADABLE IS NEVER 'NONE' — nothing was read, so the context is unknown rather than empty", async () => {
    await mountLoop({ state: "unreadable", block: null, why: "the transcript could not be read", sources: { transcript: "/p/abc.jsonl" } });
    const said = screen.getByTestId("cdc-loop-unreadable").textContent;
    expect(said).toContain("The read failed");
    expect(said).toContain("not an empty context");
    expect(screen.queryByTestId("cdc-loop-none")).toBeNull();
  });

  test("FOUND-AND-EMPTY is its own screen — the door said found and the characters are not here, which is a fault and not a silence", async () => {
    await mountLoop({ state: "found", block: { text: "", chars: 0, at: NOW }, via: "the CLI transcript" });
    expect(screen.getByTestId("cdc-loop-empty").textContent).toContain("characters are not here");
    expect(screen.queryByTestId("cdc-raw-loop")).toBeNull();
  });

  test("UNTOLD is OUR absence, said as one — the drawer was handed no loop answer, which says nothing about the agent", async () => {
    await mountLoop(null);
    const said = screen.getByTestId("cdc-loop-untold").textContent;
    expect(said).toContain("has not been told");
    expect(said).toContain("Agent.loopBlock");
    expect(said).toContain("not about the agent");
  });

  test("A STATE THIS WINDOW DOES NOT KNOW IS REPORTED, NOT INTERPRETED — the door may grow one before the window does, and drawing it as 'none' would invent the safest reading of something unread", async () => {
    await mountLoop({ state: "half-read", block: null, why: "something new the door learned to say" });
    const said = screen.getByTestId("cdc-loop-unknown").textContent;
    expect(said).toContain("half-read");
    expect(said).toContain("reported rather than interpreted");
    expect(screen.queryByTestId("cdc-loop-none")).toBeNull();
  });

  test("none of the eight is an empty box — every answer says which answer it is, in a sentence", async () => {
    const answers = [
      null,
      { state: "none", block: null, why: "w" },
      { state: "none-in-tail", block: null, why: "w", sources: { tailBytes: 1, size: 10 } },
      { state: "no-transcript", block: null, why: "w" },
      { state: "no-session", block: null, why: "w" },
      { state: "unreadable", block: null, why: "w" },
      { state: "found", block: { text: "" } },
      { state: "martian", block: null, why: "w" },
    ];
    for (const loop of answers) {
      const r = await mountLoop(loop);
      const box = r.container.querySelector(".cdc__layer--loop .cdc__silence");
      expect(box.textContent.length).toBeGreaterThan(80);
      r.unmount();
    }
  });

  test("the units and the proportion are honest at the edges — a tail that read the whole file is 100%, and a sliver is not rounded to zero", () => {
    expect(bytesSaid(4194304)).toBe("4.19 MB");
    expect(bytesSaid(2850000000)).toBe("2.85 GB");
    expect(bytesSaid(512)).toBe("512 B");
    expect(shareSaid(10, 10)).toBe("100%");
    expect(shareSaid(1, 1000000)).toBe("<0.01%");
    expect(shareSaid(4194304, 2850000000)).toBe("0.15%");
    expect(shareSaid(1, 0)).toBe("");
  });
});

describe("the shelf's three silences", () => {
  test("blockState names them apart — undefined is the drawer untold, null is nothing delivered, and an empty text is neither", () => {
    expect(blockState(undefined)).toBe("untold");
    expect(blockState(null)).toBe("none");
    expect(blockState({ text: "" })).toBe("empty");
    expect(blockState({ text: "x" })).toBe("block");
    expect(blockState("a string that is not a block")).toBe("untold");
  });

  test("UNTOLD reads as a fact about the drawer and points at the record that does exist", async () => {
    render(<ContextDrawerComposition agent="systemview-test" loop={LOOP} open onClose={() => {}} />);
    await settled();
    const said = screen.getByTestId("cdc-shelf-untold").textContent;
    expect(said).toContain("has not been told");
    expect(said).toContain("injected context");
  });

  test("NONE reads as a real answer — told, and the answer was none", async () => {
    render(<ContextDrawerComposition agent="systemview-test" block={null} loop={LOOP} open onClose={() => {}} />);
    await settled();
    expect(screen.getByTestId("cdc-shelf-none").textContent).toContain("not the drawer being blank");
    expect(screen.queryByTestId("cdc-shelf-untold")).toBeNull();
  });

  test("DELIVERED-AND-EMPTY is its own screen", async () => {
    render(<ContextDrawerComposition agent="systemview-test" block={{ text: "", moment: "every-turn", chars: 0, ts: NOW }} loop={LOOP} open onClose={() => {}} />);
    await settled();
    expect(screen.getByTestId("cdc-shelf-empty").textContent).toContain("no characters in it");
    expect(screen.queryByTestId("cdc-shelf-none")).toBeNull();
  });
});

describe("the rows beside them", () => {
  test("the SAME component the Context view mounts is reused, and it gets this session's slot", async () => {
    const { container } = mount();
    await settled();
    expect(screen.getByRole("group", { name: "Loaded-rows variation" })).toBeInTheDocument();
    expect(container.querySelector(".agent-profile__loaded")).toBeTruthy();
    expect(mockAgent.loadedRows).toHaveBeenCalledWith(expect.objectContaining({ agent: "systemview-test" }));
  });

  test("the rows mount on silent screens too — what the session has LOADED is a different question from what it composed", async () => {
    render(<ContextDrawerComposition agent="systemview-test" block={null} loop={null} open onClose={() => {}} />);
    await settled();
    expect(screen.getByRole("group", { name: "Loaded-rows variation" })).toBeInTheDocument();
  });

  test("an empty or absent slot is not a borrowed one — the drawer says no session is named rather than showing the last agent it saw", async () => {
    const { container } = mount({ agent: "" });
    await settled();
    expect(container.querySelector(".cdc__slot").textContent).toBe("no session named");
    expect(mockAgent.loadedRows).toHaveBeenCalledWith(expect.not.objectContaining({ agent: "systemview-test" }));
  });
});

describe("it is summoned, and it writes nothing", () => {
  test("CLOSED IS ABSENT — not hidden, not mounted-and-collapsed, so a closed drawer is not quietly polling the hub", () => {
    const { container } = render(
      <ContextDrawerComposition agent="systemview-test" block={SHELF} loop={LOOP} open={false} onClose={() => {}} />,
    );
    expect(container.firstChild).toBeNull();
    expect(mockAgent.loadedRows).not.toHaveBeenCalled();
  });

  test("ESCAPE CLOSES IT — he opens this over a chat he is typing in, and a dialog that can only be dismissed with the mouse is one he has to aim at", async () => {
    const onClose = jest.fn();
    mount({ onClose });
    await settled();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("the ✕ is a real labelled button, reachable by keyboard, and the panel is a dialog that takes focus when it opens", async () => {
    const onClose = jest.fn();
    mount({ onClose });
    await settled();
    const panel = screen.getByRole("dialog");
    expect(panel).toHaveAttribute("aria-modal", "true");
    expect(panel.getAttribute("aria-label")).toContain("systemview-test");
    expect(document.activeElement).toBe(panel);
    const close = screen.getByRole("button", { name: "Close the standing-context drawer" });
    close.focus();
    expect(document.activeElement).toBe(close);
    fireEvent.click(close);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("every control is a real button with a name — the fold toggles say which layer they fold", async () => {
    mount();
    await settled();
    expect(screen.getByRole("button", { name: "Fold the loop context layer" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fold the every-turn shelf layer" })).toBeInTheDocument();
  });

  test("the scrim closes it too, and the panel itself does not", async () => {
    const onClose = jest.fn();
    mount({ onClose });
    await settled();
    fireEvent.click(screen.getByTestId("cdc-raw-loop"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("cdc-scrim"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("a missing onClose does not throw — the drawer is mounted by three different parents and must not take the window down because one forgot the prop", async () => {
    render(<ContextDrawerComposition agent="systemview-test" block={SHELF} loop={LOOP} open />);
    await settled();
    expect(() => fireEvent.keyDown(window, { key: "Escape" })).not.toThrow();
    expect(() => fireEvent.click(screen.getByTestId("cdc-scrim"))).not.toThrow();
  });

  test("IT READS ONE DOOR AND WRITES NOTHING — `loadedRows` is the only verb touched, through the rows; both blocks are handed in, so not even `loopBlock` is called from here", async () => {
    mount();
    await settled();
    fireEvent.click(screen.getByRole("button", { name: "wrap" }));
    fireEvent.click(screen.getByRole("button", { name: "Fold the loop context layer" }));
    for (const verb of ["loopBlock", "concepts", "documentsRegistry", "board", "conceptsWrite", "remember"]) {
      expect(mockAgent[verb]).not.toHaveBeenCalled();
    }
  });
});
