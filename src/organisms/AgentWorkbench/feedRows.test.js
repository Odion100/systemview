import { foldEvents, foldState, pathsWritten, parseVisitorTurn, parseUsageReport, CTX_DUE, CTX_MARK, CTX_WARN, compactionLine } from "./feedRows";

const ev = (kind, rest = {}) => ({ kind, ts: 1, ...rest });

describe("foldEvents", () => {
  it("grows a streamed block and lets the settled event REPLACE it, never duplicate it", () => {
    const rows = foldEvents([
      ev("text-delta", { text: "Hel" }),
      ev("text-delta", { text: "lo" }),
      ev("text", { text: "Hello" }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "say", text: "Hello", settled: true });
  });

  it("keeps thinking and speech in separate rows even when they interleave", () => {
    const rows = foldEvents([
      ev("thinking-delta", { text: "hm" }),
      ev("text-delta", { text: "ok" }),
      ev("thinking-delta", { text: "more" }),
    ]);
    expect(rows.map((r) => r.kind)).toEqual(["think", "say", "think"]);
  });

  it("resolves a tool call in place instead of adding a second line", () => {
    const rows = foldEvents([
      ev("tool-start", { id: "t1", tool: "Edit", input: { file_path: "/a/b/x.js" } }),
      ev("tool-end", { id: "t1", ok: true, output: "done" }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "tool", summary: "edited b/x.js", state: "ok", path: "/a/b/x.js", wrote: true });
  });

  it("still shows a result whose call it never saw (a view that attached mid-turn)", () => {
    const rows = foldEvents([ev("tool-end", { id: "t9", ok: false, output: "boom" })]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "tool", state: "failed" });
  });

  it("marks a failed call failed", () => {
    const rows = foldEvents([
      ev("tool-start", { id: "t1", tool: "Bash", input: { command: "false" } }),
      ev("tool-end", { id: "t1", ok: false }),
    ]);
    expect(rows[0].state).toBe("failed");
  });
});

describe("foldState", () => {
  it("reads working, waiting and ready off the same stream", () => {
    expect(foldState([ev("status", { state: "ready", model: "m" })]).state).toBe("ready");
    expect(foldState([ev("tool-start", { id: "1", tool: "Read", input: {} })]).state).toBe("working");
    expect(foldState([ev("permission-request", { id: "p1" })]).state).toBe("waiting");
  });

  it("accumulates cost and turns across results", () => {
    const s = foldState([ev("result", { ok: true, turns: 2, costUsd: 0.5 }), ev("result", { ok: true, turns: 1, costUsd: 0.25 })]);
    expect(s.turns).toBe(3);
    expect(s.cost).toBeCloseTo(0.75);
  });

  // Lists STACK — the session plan and each run hold their own entry; a run's write must not
  // evict the session's, and completion removes nothing (clearing is the human's, in the view).
  it("stacks the session list and run lists instead of replacing", () => {
    const s = foldState([
      ev("todo.updated", { items: [{ id: "1", text: "my plan", state: "active" }], source: "" }),
      ev("todo.updated", { items: [{ id: "1", text: "step one", state: "active" }], source: "skill:study", run: "r1" }),
      ev("todo.updated", { items: [{ id: "1", text: "step one", state: "done" }], source: "skill:study", run: "r1" }),
    ]);
    expect(s.todoLists).toHaveLength(2);
    expect(s.todoLists[0].key).toBe("session");
    expect(s.todoLists[0].items[0].text).toBe("my plan");
    expect(s.todoLists[1].source).toBe("skill:study");
    expect(s.todoLists[1].items[0].state).toBe("done"); // finished, still here
  });

  // lane events route to their lane, the main feed stays the owner's, and the sourced
  // set call is the join from parent id to lane name.
  it("splits parent-tagged lane events out of the main stream and joins the source", () => {
    const { splitLaneEvents } = require("./feedRows");
    const { main, lanes } = splitLaneEvents([
      ev("tool.call", { id: "a1", name: "Bash", input: { command: "ls" } }),
      ev("tool.call", { id: "s1", name: "mcp__worklist__set", input: { source: "lane:refine/x" }, parent: "task9" }),
      ev("tool.call", { id: "s2", name: "Bash", input: { command: "yarn test" }, parent: "task9" }),
      ev("assistant.text", { text: "owner speaking" }),
    ]);
    expect(main).toHaveLength(2);
    expect(lanes.get("task9").source).toBe("lane:refine/x");
    expect(lanes.get("task9").events).toHaveLength(2);
  });

  // A lane worked across revision ROUNDS is several subagents sourced to one branch — and the
  // first-match lookup showed the first (finished, silent) round while the live agent worked
  // unseen. laneLog merges every round in arrival order; the tail is the live round, and the
  // latest round's brief wins.
  it("laneLog merges every round of a lane, live round at the tail, latest brief shown", () => {
    const { splitLaneEvents, laneLog } = require("./feedRows");
    const { lanes } = splitLaneEvents([
      ev("tool.call", { id: "b1", name: "Agent", input: { prompt: "round one brief" } }),
      ev("tool.call", { id: "s1", name: "mcp__worklist__set", input: { source: "lane:refine/x" }, parent: "b1" }),
      ev("tool.call", { id: "s2", name: "Bash", input: { command: "round one work" }, parent: "b1" }),
      ev("tool.call", { id: "b2", name: "Agent", input: { prompt: "round two brief — the look" } }),
      ev("tool.call", { id: "s3", name: "mcp__worklist__set", input: { source: "lane:refine/x" }, parent: "b2" }),
      ev("tool.call", { id: "s4", name: "Bash", input: { command: "round two work" }, parent: "b2" }),
    ]);
    const { events, brief } = laneLog(lanes, "lane:refine/x");
    expect(events).toHaveLength(4);
    expect(events[events.length - 1].input.command).toBe("round two work");
    expect(brief).toBe("round two brief — the look");
    // a source nobody registered stays null — an empty log, not an invented one
    expect(laneLog(lanes, "lane:nobody").events).toBeNull();
  });

  // The whiteboard is whole-board-every-event, like the list is whole-list — so a panel opened
  // mid-session renders from the one event it catches, and empty text IS the wipe, not a no-op.
  it("holds the whiteboard whole, replaces it whole, and clears on the empty event", () => {
    const held = foldState([ev("whiteboard.updated", { text: "## draft\n- role: owner of X" })]);
    expect(held.whiteboard).toBe("## draft\n- role: owner of X");
    const replaced = foldState([
      ev("whiteboard.updated", { text: "first" }),
      ev("whiteboard.updated", { text: "second — not first appended" }),
    ]);
    expect(replaced.whiteboard).toBe("second — not first appended");
    const wiped = foldState([ev("whiteboard.updated", { text: "held" }), ev("whiteboard.updated", { text: "" })]);
    expect(wiped.whiteboard).toBe("");
  });
});

// His catch, watching his own panel: *"when you send a message, your whole message gets put into
// the cooking message. Cooking messages are really short."* A status announces; it does not recite.
describe("the cooking line is a label, not the payload", () => {
  const long = "Compaction leaves a stale context number in your emitter and here is the whole essay about why, at length, with citations";
  it("names who a message went to instead of quoting the message", () => {
    const s = foldState([
      ev("tool.call", { name: "Bash", input: { command: `systemview message-agent autobot "${long}" --as systemview-test` } }),
    ]);
    expect(s.doing).toBe("messaged → autobot");
  });

  it("keeps a title, because a title is short and is the point", () => {
    const s = foldState([
      ev("tool.call", { name: "Bash", input: { command: 'systemview show autobot --text "Release 2.39.0"' } }),
    ]);
    expect(s.doing).toBe("put on the TV Release 2.39.0");
  });

  it("clamps whatever the host called it, too — same bug, other doorway", () => {
    const s = foldState([ev("tool.call", { name: "SendMessage", summary: long })]);
    expect(s.doing.length).toBeLessThanOrEqual(61);
    expect(s.doing.endsWith("\u2026")).toBe(true);
  });

  it("clamps a settled thinking block, which is the whole reasoning", () => {
    const essay = "I need to work out whether the ceiling belongs at the held value or at preTokens, and the answer turns on which number describes the conversation that just died";
    const s = foldState([ev("assistant.thinking", { text: essay })]);
    expect(s.doing.length).toBeLessThanOrEqual(61);
  });

  // THE STRUCTURAL CLAIM, not a spot-check of the three doorways I happened to find. The status is
  // clamped once on the way out of the fold, so a branch nobody has written yet inherits the bound.
  // If someone later assigns the panel's status from somewhere else, this fails.
  it("bounds the status for EVERY event kind, including ones added later", () => {
    const flood = "x".repeat(500);
    const kinds = [
      "tool.call", "tool-start", "assistant.thinking", "thinking-delta", "assistant.text",
      "text-delta", "user.prompt", "permission.request", "permission-request", "status",
      "compaction", "compacting", "usage", "result", "session.ended", "interrupted",
      "tool.result", "file.changed", "something.nobody.has.written.yet",
    ];
    kinds.forEach((kind) => {
      const s = foldState([
        ev(kind, { summary: flood, text: flood, delta: flood, title: flood, tool: flood, name: flood, input: { command: flood } }),
      ]);
      expect(typeof s.doing === "string" || s.doing === null).toBe(true);
      if (s.doing) expect(s.doing.length).toBeLessThanOrEqual(61);
    });
  });

  it("leaves a short summary exactly as it was", () => {
    const s = foldState([ev("tool.call", { name: "Read", summary: "read AgentChat/AgentChat.js" })]);
    expect(s.doing).toBe("read AgentChat/AgentChat.js");
  });
});

describe("pathsWritten", () => {
  it("lists writes and NEVER a read — a read must not light up the diff", () => {
    const paths = pathsWritten([
      ev("tool-start", { id: "1", tool: "Read", input: { file_path: "/a/read.js" } }),
      ev("tool-start", { id: "2", tool: "Write", input: { file_path: "/a/new.js" } }),
      ev("tool-start", { id: "3", tool: "Edit", input: { file_path: "/a/new.js" } }),
      ev("tool-start", { id: "4", tool: "Bash", input: { command: "ls" } }),
    ]);
    expect(paths).toEqual(["/a/new.js"]);
  });
});

describe("a resumed conversation", () => {
  const ev = (kind, rest = {}) => ({ kind, ts: 1, ...rest });
  it("puts the transcript on screen, his turns and ours, then marks where the past ends", () => {
    const rows = foldEvents([
      ev("user.prompt", { text: "review previous conversation", replay: true }),
      ev("assistant.text", { text: "here is what we did", replay: true }),
      ev("status", { state: "ready" }),
      ev("text", { text: "and here is the new bit" }),
    ]);
    expect(rows.map((r) => r.kind)).toEqual(["mine", "say", "seam", "say"]);
    expect(rows[0].replay).toBe(true);
    expect(rows[2].text).toBe("resumed here");
  });

  it("draws the seam ONCE, not before every live event", () => {
    const rows = foldEvents([
      ev("assistant.text", { text: "old", replay: true }),
      ev("text", { text: "a" }),
      ev("text", { text: "b" }),
    ]);
    expect(rows.filter((r) => r.kind === "seam")).toHaveLength(1);
  });

  it("has no seam when nothing was replayed", () => {
    const rows = foldEvents([ev("text", { text: "fresh" })]);
    expect(rows.some((r) => r.kind === "seam")).toBe(false);
  });
});

describe("two views of one session", () => {
  const ev = (kind, rest = {}) => ({ kind, ts: 1, ...rest });
  it("shows his own turn as HIS, not as the agent's", () => {
    const rows = foldEvents([ev("text", { text: "hello", mine: true, local: true })]);
    expect(rows).toHaveLength(1);
    expect(rows[0].kind).toBe("mine");
  });

  it("replaces the local echo when the host reports the same turn — one sentence, not two", () => {
    const rows = foldEvents([
      ev("text", { text: "hello there", mine: true, local: true }),
      ev("user.prompt", { text: "hello there" }),
    ]);
    expect(rows.filter((r) => r.kind === "mine")).toHaveLength(1);
    expect(rows[0].local).toBeFalsy();
  });

  it("keeps a genuinely different turn typed in the other view", () => {
    const rows = foldEvents([
      ev("text", { text: "from here", mine: true, local: true }),
      ev("user.prompt", { text: "from the browser panel" }),
    ]);
    expect(rows.filter((r) => r.kind === "mine").map((r) => r.text)).toEqual([
      "from here",
      "from the browser panel",
    ]);
  });
});

describe("the host's actual event names", () => {
  const ev = (kind, rest = {}) => ({ kind, ts: 1, ...rest });
  it("renders a bash command and a file read from tool.call, using the host's own summary", () => {
    const rows = foldEvents([
      ev("tool.call", { id: "a", name: "Bash", summary: "run: yarn build", input: { command: "yarn build" } }),
      ev("tool.result", { id: "a", ok: true, output: "done" }),
      ev("tool.call", { id: "b", name: "Read", summary: "reading CodePane.js", input: { file_path: "/x/CodePane.js" } }),
    ]);
    expect(rows.map((r) => r.summary)).toEqual(["run: yarn build", "reading CodePane.js"]);
    expect(rows[0].state).toBe("ok");
    expect(rows[1].state).toBe("running");
  });

  it("still lights the diff only for writes, and takes the watcher's word for a shell write", () => {
    expect(
      pathsWritten([
        ev("tool.call", { name: "Read", input: { file_path: "a.js" } }),
        ev("tool.call", { name: "Edit", input: { file_path: "b.js" } }),
        ev("file.changed", { path: "c.js" }),
      ]),
    ).toEqual(["b.js", "c.js"]);
  });

  it("reads working/waiting/ready off the dotted names too", () => {
    expect(foldState([ev("tool.call", { name: "Bash" })]).state).toBe("working");
    expect(foldState([ev("permission.request", {})]).state).toBe("waiting");
    const s = foldState([ev("session.ended", { turns: 3, costUsd: 0.5 })]);
    expect(s.state).toBe("ready");
    expect(s.cost).toBe(0.5);
  });

  it("shows a compaction as its own receipt instead of a gap", () => {
    const rows = foldEvents([ev("compaction", { preTokens: 620054, postTokens: 40120 })]);
    expect(rows[0]).toMatchObject({ kind: "note", text: "compacted — 620k → 40k" });
  });
});

// His bug, twice reported: *"at the end it always says you're thinking no matter what, even when
// I'm sure you're done."* A status has to die when the state it describes does.
// His ask, twice: *"I need an event to show in the chat that the model is different."* The chip
// says what is true NOW; the receipt says WHERE it changed, which is the question you have when you
// read back and the answers start sounding different.
describe("a model change is a moment in the conversation", () => {
  it("draws a receipt when the model changes", () => {
    const rows = foldEvents([
      ev("session.started", { model: "claude-fable-5" }),
      ev("assistant.text", { text: "hi", done: true }),
      ev("session.started", { model: "claude-opus-5[1m]" }),
    ]);
    const note = rows.find((r) => r.model);
    expect(note).toMatchObject({ kind: "note", text: "model — fable-5 → opus-5[1m]" });
  });

  it("says nothing when the session re-inits on the SAME model", () => {
    const rows = foldEvents([
      ev("session.started", { model: "claude-opus-5" }),
      ev("session.started", { model: "claude-opus-5" }),
    ]);
    expect(rows.some((r) => r.model)).toBe(false);
  });

  it("does not announce the model the conversation opened on", () => {
    const rows = foldEvents([ev("session.started", { model: "claude-opus-5" })]);
    expect(rows.some((r) => r.model)).toBe(false);
  });

  it("keeps the [1m] marker — a long-context variant is a different thing to talk to", () => {
    const rows = foldEvents([
      ev("session.started", { model: "claude-opus-5-20260101" }),
      ev("session.started", { model: "claude-opus-5-20260101[1m]" }),
    ]);
    expect(rows.find((r) => r.model).text).toBe("model — opus-5 → opus-5[1m]");
  });
});

describe("the cooking line does not outlive the turn", () => {
  it("clears `thinking` when the answer finishes", () => {
    const s = foldState([
      ev("user.prompt", { text: "hi" }),
      ev("assistant.thinking", { summary: "weighing two options" }),
      ev("assistant.text", { delta: "here you go", done: true }),
    ]);
    expect(s.doing).toBe(null);
    expect(s.state).toBe("ready");
  });

  it("stays working while the answer streams, and KEEPS naming the last thing — his call: the other panel always shows it", () => {
    const s = foldState([ev("assistant.thinking", {}), ev("assistant.text", { delta: "par" })]);
    expect(s.state).toBe("working");
    expect(s.doing).toBe("thinking");
  });

  it("holds the last command through its result and the writing after it", () => {
    const s = foldState([
      ev("tool.call", { tool: "Bash", summary: "run the tests" }),
      ev("tool.result", { ts: 2 }),
      ev("assistant.text", { delta: "they pass", ts: 3 }),
    ]);
    expect(s.state).toBe("working");
    expect(s.doing).toBe("run the tests");
  });

  it("but the name never outlives the TURN — done clears it", () => {
    const s = foldState([
      ev("tool.call", { tool: "Bash", summary: "run the tests" }),
      ev("tool.result", { ts: 2 }),
      ev("assistant.text", { done: true, text: "they pass", ts: 3 }),
    ]);
    expect(s.state).toBe("ready");
    expect(s.doing).toBe(null);
  });

  it("and his next message starts a clean line — no yesterday's command on a fresh turn", () => {
    const s = foldState([
      ev("tool.call", { tool: "Bash", summary: "run the tests" }),
      ev("user.prompt", { text: "now do the build", ts: 2 }),
    ]);
    expect(s.doing).toBe(null);
    expect(s.state).toBe("working");
  });

  it("says what it is actually thinking about when the host tells it", () => {
    expect(foldState([ev("assistant.thinking", { summary: "reading the scroll effect" })]).doing).toBe(
      "reading the scroll effect",
    );
    // …and falls back to the bare word, which the UI turns into the cycling animation.
    expect(foldState([ev("assistant.thinking", {})]).doing).toBe("thinking");
  });
});

// Visiting, in the new world: another agent reaches into this conversation through the CLI.
// "You can always see who's jumping in whose chat" — so the row has to carry who.
describe("a visiting agent's turn", () => {
  it("keeps the identity on the row instead of passing as the human", () => {
    const rows = foldEvents([{ kind: "text", text: "picking this up", ts: 1, mine: true, local: true, as: "autobot" }]);
    expect(rows).toHaveLength(1);
    expect(rows[0].kind).toBe("mine");
    expect(rows[0].as).toBe("autobot");
  });

  it("leaves his own turns unattributed", () => {
    const rows = foldEvents([{ kind: "text", text: "mine", ts: 1, mine: true, local: true }]);
    expect(rows[0].as).toBe(null);
  });
});

// The compaction bar has to mean something. A room's record count does not describe how full a
// Claude conversation is — the last turn's input tokens do.
describe("context, not records", () => {
  it("takes the NEWEST turn's input rather than summing them", () => {
    const s = foldState([
      ev("usage", { inputTokens: 40000 }),
      ev("usage", { inputTokens: 52000 }),
    ]);
    expect(s.ctx).toBe(52000);
  });

  it("counts cached input as context, because it is", () => {
    const s = foldState([ev("usage", { inputTokens: 1000, cacheReadInputTokens: 90000 })]);
    expect(s.ctx).toBe(91000);
  });

  it("is zero until the host says otherwise", () => {
    expect(foldState([ev("session.started", {})]).ctx).toBe(0);
  });

  // The real shape off the wire: `compactMetadata` carries preTokens and NO postTokens, and the
  // host's snapshot variable is not reset at the boundary — so the next receipt re-emits the
  // pre-compaction number. Left alone the bar reads exactly what it read before compacting.
  it("refuses the pre-compaction number when it arrives after the compaction", () => {
    const s = foldState([
      ev("usage", { contextTokens: 776000 }),
      ev("compaction", { trigger: "manual", preTokens: 783332 }),
      ev("usage", { contextTokens: 776000, turns: 1, ok: true }),
    ]);
    expect(s.ctx).toBe(0);
  });

  it("takes the first honest reading after it and stops refusing", () => {
    const s = foldState([
      ev("compaction", { preTokens: 783332 }),
      ev("usage", { contextTokens: 776000 }), // stale
      ev("usage", { contextTokens: 61000 }), // the real one
      ev("usage", { contextTokens: 84000 }), // growing again — not stale, must land
    ]);
    expect(s.ctx).toBe(84000);
  });

  // Autobot's 81c6213 emits `usage{snapshot:true}` off every parent assistant message so the bar
  // moves during a turn. Two things must NOT come with that: a turn that ends early, and a bill.
  it("moves the bar mid-turn without ending the turn", () => {
    const s = foldState([
      ev("assistant.text", { delta: "still going" }),
      ev("usage", { contextTokens: 61000, snapshot: true }),
    ]);
    expect(s.ctx).toBe(61000);
    expect(s.state).toBe("working");
  });

  it("only the receipt pays — a ruler tick never adds to the ledger", () => {
    const s = foldState([
      ev("usage", { contextTokens: 61000, snapshot: true, costUsd: 0.5 }),
      ev("usage", { contextTokens: 64000, snapshot: true, costUsd: 0.5 }),
      ev("usage", { contextTokens: 66000, costUsd: 0.5, turns: 1, ok: true }),
    ]);
    expect(s.cost).toBe(0.5);
  });

  it("does not defend a boundary that told us where it landed", () => {
    const s = foldState([
      ev("compaction", { preTokens: 783332, postTokens: 52000 }),
      ev("usage", { contextTokens: 790000 }),
    ]);
    expect(s.ctx).toBe(790000);
  });
});

// Stopping and compacting are moments in the conversation, not silences.
describe("interrupt and compaction", () => {
  it("stops working when he stops it, and says so", () => {
    const rows = foldEvents([ev("tool.call", { id: "1", name: "Bash" }), ev("interrupted", {})]);
    expect(rows.some((r) => r.kind === "note" && r.text === "interrupted")).toBe(true);
    const s = foldState([ev("tool.call", { id: "1", name: "Bash" }), ev("interrupted", {})]);
    expect(s.state).toBe("ready");
    expect(s.doing).toBe(null);
  });

  it("names compaction instead of cycling cooking words", () => {
    const s = foldState([ev("compacting", {})]);
    expect(s.doing).toBe("compacting the conversation");
  });

  it("empties the context meter when the host confirms the compaction", () => {
    const s = foldState([ev("usage", { inputTokens: 180000 }), ev("compaction", { preTokens: 180000 })]);
    expect(s.ctx).toBe(0);
    expect(s.state).toBe("ready");
  });

  // His description of what the browser's panel does and what he wants here: *"at the end of the
  // compaction it shows compacted — how much it went from and went to."* Same event, same numbers,
  // so the two windows he watches side by side say the identical sentence.
  it("prints the harness's own before and after numbers", () => {
    const rows = foldEvents([ev("compaction", { trigger: "manual", preTokens: 908318, postTokens: 9200 })]);
    expect(rows[0].text).toBe("compacted — 908k → 9k");
  });

  it("says auto when the harness compacted on its own", () => {
    const rows = foldEvents([ev("compaction", { trigger: "auto", preTokens: 620054, postTokens: 40120 })]);
    expect(rows[0].text).toBe("auto-compacted — 620k → 40k");
  });

  // The SDK usually omits postTokens. Autobot prints "fresh" and leaves it; the honest second number
  // arrives one turn later on the next usage event, so the receipt finishes itself.
  it("fills the second number from the next turn when the harness omits it", () => {
    const rows = foldEvents([
      ev("compaction", { preTokens: 620054 }),
      ev("usage", { contextTokens: 41500 }),
    ]);
    expect(rows[0].text).toBe("compacted — 620k → 42k");
  });

  // The host emits `usage` off EVERY result record, and some turns close with input_tokens 0 and no
  // cache reads — a refused slash command is exactly that shape. A zero is not an answer.
  it("keeps waiting through a zero-token turn rather than finishing at 0k", () => {
    const rows = foldEvents([
      ev("compaction", { preTokens: 620054 }),
      ev("usage", { contextTokens: 0, inputTokens: 0 }),
      ev("usage", { contextTokens: 41500 }),
    ]);
    expect(rows[0].text).toBe("compacted — 620k → 42k");
  });

  it("does not let a zero-token turn empty the meter", () => {
    const s = foldState([ev("usage", { contextTokens: 512000 }), ev("usage", { contextTokens: 0 })]);
    expect(s.ctx).toBe(512000);
  });

  it("stays true while the second number is still missing", () => {
    const rows = foldEvents([ev("compaction", { preTokens: 620054 })]);
    expect(rows[0].text).toBe("compacted — from 620k");
  });

  // A slash command is not a sentence. Left alone it draws a bubble reading "/compact" as though he
  // had said it to the agent.
  it("draws /compact as the compaction starting, not as a message", () => {
    const rows = foldEvents([ev("user.prompt", { text: "/compact" })]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "note", text: "compacting…" });
  });

  it("does not stack a note when the button and the host both report it", () => {
    const rows = foldEvents([ev("compacting", {}), ev("user.prompt", { text: "/compact" })]);
    expect(rows).toHaveLength(1);
  });

  // `/compact` on a short conversation is answered with a sentence and NO boundary event. The line
  // that says a compaction is underway must not outlive the agent saying it isn't.
  it("takes the compacting… line down when the agent answers instead", () => {
    const rows = foldEvents([
      ev("user.prompt", { text: "/compact" }),
      ev("assistant.text", { text: "Not enough messages to compact.", done: true }),
    ]);
    expect(rows.some((r) => r.text === "compacting…")).toBe(false);
    expect(rows[0]).toMatchObject({ kind: "say", text: "Not enough messages to compact." });
  });

  // Announced by autobot, not yet crossing the bridge. Additive: the heuristic beside it works today.
  it("says why a compaction failed instead of dropping it silently", () => {
    const rows = foldEvents([
      ev("compacting", {}),
      ev("status", { compactResult: "failed", compactError: "context still too large" }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "error", text: "compaction failed — context still too large" });
  });

  it("ends the turn on a compaction verdict so the line cannot spin forever", () => {
    const s = foldState([ev("compacting", {}), ev("status", { compactResult: "failed" })]);
    expect(s.state).toBe("ready");
    expect(s.doing).toBe(null);
  });

  it("narrates an auto compaction, which no prompt text could reveal", () => {
    const s = foldState([ev("status", { status: "compacting" })]);
    expect(s.doing).toBe("compacting the conversation");
  });

  it("replaces its own compacting… line rather than stacking a second row", () => {
    const rows = foldEvents([ev("compacting", {}), ev("compaction", { preTokens: 300000, postTokens: 20000 })]);
    expect(rows.filter((r) => r.kind === "note")).toHaveLength(1);
    expect(rows[0].text).toBe("compacted — 300k → 20k");
  });

  // `/compact` goes in as an ordinary user turn and nothing else is heard for a minute or two. The
  // cooking line has to name it, or the whole wait reads as generic stirring.
  it("names the wait when he types the slash command himself", () => {
    const s = foldState([ev("user.prompt", { text: "/compact" })]);
    expect(s.doing).toBe("compacting the conversation");
    expect(s.state).toBe("working");
  });
});

// THE RULER UNDER THE BAR. A hardcoded 200k pinned the meter at 100% on a 1M-window model — his
// session measured 907,478 cached input tokens in a single turn. The rule is autobot's, verbatim,
// because he watches both panels at once and two rulers would disagree on screen.
describe("the context window is measured, not assumed", () => {
  it("gives the 5-family a million", () => {
    expect(foldState([ev("session.started", { model: "claude-opus-5" })]).ctxWindow).toBe(1000000);
  });

  it("keeps the older models at 200k", () => {
    expect(foldState([ev("session.started", { model: "claude-sonnet-4-5" })]).ctxWindow).toBe(200000);
    expect(foldState([ev("session.started", { model: "claude-haiku-4-5" })]).ctxWindow).toBe(200000);
  });

  it("grows past whatever an unknown model has already carried, so the bar never pegs", () => {
    const s = foldState([ev("usage", { contextTokens: 907478 })]);
    expect(s.ctxWindow).toBeGreaterThanOrEqual(907478);
    expect(s.ctx / s.ctxWindow).toBeLessThanOrEqual(1);
  });

  // His report: *"why is the bar at the top red as if I need a compaction?"* Two ways the ruler
  // could shrink underneath a conversation, both of which peg the bar at 100%.
  // He has reported twice that interrupting a turn flips the bar to "compact now". I could not
  // reproduce the trigger, so I closed the one path that can produce a FALSE red: sizing the window
  // from a model name we merely overheard. Guessing SMALL turns an ordinary conversation into an
  // emergency; the costs are not symmetric.
  it("never sizes the window from a model it only overheard on a usage line", () => {
    const s = foldState([
      ev("session.started", {}),
      ev("usage", { contextTokens: 190000, model: "claude-sonnet-4-5" }),
    ]);
    expect(s.ctx / s.ctxWindow).toBeLessThan(0.9); // not an emergency
  });

  it("still trusts the model the session declares about itself", () => {
    const s = foldState([
      ev("session.started", { model: "claude-sonnet-4-5" }),
      ev("usage", { contextTokens: 190000 }),
    ]);
    expect(s.ctxWindow).toBe(200000);
    expect(s.ctx / s.ctxWindow).toBeGreaterThan(0.9); // a real small window, genuinely full
  });

  it("does not let a subagent's model redefine the conversation's window", () => {
    const s = foldState([
      ev("session.started", { model: "claude-opus-5" }),
      ev("usage", { contextTokens: 700000, model: "claude-haiku-4-5" }),
    ]);
    expect(s.model).toBe("claude-opus-5");
    expect(s.ctxWindow).toBe(1000000);
  });

  it("believes what it has WATCHED over what the model table claims", () => {
    const s = foldState([
      ev("session.started", { model: "claude-sonnet-4-5" }),
      ev("usage", { contextTokens: 640000 }),
    ]);
    expect(s.ctxWindow).toBeGreaterThanOrEqual(640000);
    expect(s.ctx / s.ctxWindow).toBeLessThanOrEqual(1);
  });

  it("still reports a genuinely full small window as full", () => {
    const s = foldState([
      ev("session.started", { model: "claude-sonnet-4-5" }),
      ev("usage", { contextTokens: 190000 }),
    ]);
    expect(s.ctxWindow).toBe(200000);
    expect(s.ctx / s.ctxWindow).toBeGreaterThan(0.9);
  });

  // THE BAR THAT COULD NOT ALARM. My unknown-model fallback added 15% headroom over whatever had
  // been seen, so the ratio capped at 1/1.15 = 0.87 while the red line is 0.90 — a gauge
  // structurally incapable of raising its own alarm, which is exactly what made his two panels
  // disagree: autobot's said compaction needed, mine said healthy, about one conversation.
  it("can actually reach its own alarm when the model is unknown", () => {
    const s = foldState([ev("session.started", {}), ev("usage", { contextTokens: 900000 })]);
    expect(s.ctx / s.ctxWindow).toBeGreaterThanOrEqual(CTX_DUE);
  });

  it("still never reads over 100%, however much it has carried", () => {
    const s = foldState([ev("session.started", {}), ev("usage", { contextTokens: 1400000 })]);
    expect(s.ctx / s.ctxWindow).toBeLessThanOrEqual(1);
  });

  it("stays quiet at an ordinary size rather than crying wolf", () => {
    const s = foldState([ev("session.started", {}), ev("usage", { contextTokens: 300000 })]);
    expect(s.ctx / s.ctxWindow).toBeLessThan(CTX_WARN);
  });

  // The whole point of asking autobot for it: a window the host states wins outright, so the two
  // panels divide the same two numbers and cannot disagree.
  it("prefers a window the host states over anything it would infer", () => {
    const s = foldState([
      ev("session.started", { model: "claude-opus-5", contextWindow: 500000 }),
      ev("usage", { contextTokens: 460000 }),
    ]);
    expect(s.ctxWindow).toBe(500000);
    expect(s.ctx / s.ctxWindow).toBeGreaterThanOrEqual(CTX_DUE);
  });

  // Caught by a real model switch in a browser: 300k observed on a 1M model, then a switch to a
  // 200k one. `max(stated, seen)` inflated the new window to 300k and the bar read comfortable
  // about a conversation that no longer fits. A stated window is the truth; over 100% is honest.
  it("believes a window the host states, even when it is smaller than what was seen", () => {
    const s = foldState([
      ev("session.started", { model: "claude-opus-5", contextWindow: 1000000 }),
      ev("usage", { contextTokens: 300000 }),
      ev("session.started", { model: "claude-haiku-4-5", contextWindow: 200000 }),
    ]);
    expect(s.ctxWindow).toBe(200000);
    expect(s.ctx / s.ctxWindow).toBeGreaterThan(1);
  });

  it("forgets the old model's high-water mark when the model changes", () => {
    const s = foldState([
      ev("session.started", { model: "claude-opus-5" }),
      ev("usage", { contextTokens: 900000 }),
      ev("session.started", { model: "claude-sonnet-4-5" }),
      ev("usage", { contextTokens: 150000 }),
    ]);
    expect(s.ctxWindow).toBe(200000);
  });

  it("takes autobot's contextTokens verbatim so both bars agree", () => {
    expect(foldState([ev("usage", { contextTokens: 512000, inputTokens: 12 })]).ctx).toBe(512000);
  });
});

// HIS CATCH: *"I see that you guys are jumping in each other's chat… but they're not rendering
// properly. It just says another cloud session sent a message, cross session message from — that's
// not rendering nicely. Autobot, just like identity. Come on now."* A peer's message arrives down
// the same pipe he types into, wrapped in a machine envelope. The envelope is machinery; the name
// is the point.
describe("a peer agent's message is a visit, not a wall of XML", () => {
  const wrapped = [
    "Another Claude session sent a message:",
    '<cross-session-message from="uds:/tmp/cc-socks/51502.sock" from-name="autobot-1d" from-mode="bypass">',
    "Read fresh from the tree just now — exact names, no guessing.",
    "</cross-session-message>",
    "",
    "This came from another Claude session — not typed by your user, but very likely working on their behalf.",
  ].join("\n");

  it("names the identity, not the socket and not the session suffix", () => {
    expect(parseVisitorTurn(wrapped)).toMatchObject({ as: "autobot" });
  });

  it("keeps the message and throws the envelope away", () => {
    const v = parseVisitorTurn(wrapped);
    expect(v.text).toBe("Read fresh from the tree just now — exact names, no guessing.");
    expect(v.text).not.toMatch(/cross-session-message|Another Claude session|on their behalf/);
  });

  it("renders as a named visit rather than as his own turn", () => {
    const rows = foldEvents([ev("user.prompt", { text: wrapped })]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "mine", as: "autobot" });
  });

  it("leaves an ordinary sentence completely alone", () => {
    expect(parseVisitorTurn("finish the transition")).toBe(null);
    const rows = foldEvents([ev("user.prompt", { text: "finish the transition" })]);
    expect(rows[0]).toMatchObject({ kind: "mine", as: null });
  });

  it("keeps a roster of everyone who has spoken, since a session has no holds to read", () => {
    const other = wrapped.replace(/autobot-1d/, "buapi-38");
    const s = foldState([ev("user.prompt", { text: wrapped }), ev("user.prompt", { text: other }), ev("user.prompt", { text: wrapped })]);
    expect(s.visitors).toEqual(["autobot", "buapi"]);
  });

  it("does not count him as a visitor in his own chat", () => {
    expect(foldState([ev("user.prompt", { text: "hey" })]).visitors).toEqual([]);
  });

  it("falls back to the address when nobody named themselves", () => {
    const bare = '<cross-session-message from="uds:/tmp/x.sock">hi</cross-session-message>';
    expect(parseVisitorTurn(bare)).toMatchObject({ as: "uds:/tmp/x.sock", text: "hi" });
  });
});

// A TERMINAL SLASH COMMAND'S RECEIPT — his ask, off /usage rendering as XML soup in a "mine"
// bubble: "make a nice display for commands like that that return." Two consecutive user records
// (command tags, then the printout) fold into ONE cmdret row; his own prose sharing a record with
// the tags keeps its row; and none of it may flip the panel to "working" — the HOST ran the
// command, the session never worked.
describe("slash-command receipts", () => {
  const nameRec =
    "<command-name>/usage</command-name>\n<command-message>usage</command-message>\n<command-args></command-args>";
  const outRec =
    "<local-command-stdout>Current session: 46% used\nCurrent week (Fable): 80% used</local-command-stdout>";

  it("folds the command record and its printout into one receipt", () => {
    const rows = foldEvents([ev("user.prompt", { text: nameRec }), ev("user.prompt", { text: outRec, ts: 2 })]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "cmdret", name: "/usage" });
    expect(rows[0].out).toMatch(/46% used/);
    expect(rows[0].out).toMatch(/80% used/);
    expect(rows[0].out).not.toMatch(/local-command-stdout/);
  });

  it("keeps the args when the command had them", () => {
    const rows = foldEvents([
      ev("user.prompt", {
        text: "<command-name>/model</command-name>\n<command-message>model</command-message>\n<command-args>claude-fable-5[1m]</command-args>",
      }),
    ]);
    expect(rows[0]).toMatchObject({ kind: "cmdret", name: "/model", args: "claude-fable-5[1m]" });
  });

  it("lets a printout with no command of its own stand alone — a mistyped command answers this way", () => {
    const rows = foldEvents([
      ev("user.prompt", { text: "<local-command-stdout>Unknown command: /usaage. Did you mean /usage?</local-command-stdout>" }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "cmdret", name: "" });
    expect(rows[0].out).toMatch(/Did you mean/);
  });

  it("keeps his prose when it shares a record with the tags — that part is still HIS turn", () => {
    const rows = foldEvents([
      ev("user.prompt", {
        text: `<local-command-caveat>generated by local commands</local-command-caveat>\n${nameRec}\n${outRec}\nso you get me?`,
      }),
    ]);
    const mine = rows.find((r) => r.kind === "mine");
    expect(mine).toBeTruthy();
    expect(mine.text).toBe("so you get me?");
    expect(mine.text).not.toMatch(/command-name|caveat|stdout/);
    expect(rows.find((r) => r.kind === "cmdret").out).toMatch(/46% used/);
  });

  it("does not flip the panel to working — the host ran it, the session did not", () => {
    const s = foldState([
      ev("assistant.text", { text: "done.", done: true }),
      ev("user.prompt", { text: nameRec, ts: 2 }),
      ev("user.prompt", { text: outRec, ts: 3 }),
    ]);
    expect(s.state).toBe("ready");
  });

  it("but prose riding along with a command IS him speaking, and the turn starts", () => {
    const s = foldState([
      ev("assistant.text", { text: "done.", done: true }),
      ev("user.prompt", { text: `${nameRec}\nnow fix the picker`, ts: 2 }),
    ]);
    expect(s.state).toBe("working");
  });
});

// THE STREAM, in the bridge's real shape (read from the emitter, not guessed): chunks are
// {kind:"assistant.text", delta, done:false}, the settle carries full `text` with done:true.
// His catch: "the agent panel is streaming the chat in and yours I don't see it until it fully
// comes in." The row must GROW, and the settle must REPLACE it — never print the answer twice.
describe("streaming assistant.text", () => {
  it("grows ONE row from delta chunks instead of dropping them", () => {
    const rows = foldEvents([
      ev("assistant.text", { delta: "Hel", done: false }),
      ev("assistant.text", { delta: "lo the", done: false, ts: 2 }),
      ev("assistant.text", { delta: "re", done: false, ts: 3 }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "say", text: "Hello there", settled: false });
  });

  it("lets the settled event REPLACE the grown row — one row, never a duplicate", () => {
    const rows = foldEvents([
      ev("assistant.text", { delta: "Hel", done: false }),
      ev("assistant.text", { delta: "lo", done: false, ts: 2 }),
      ev("assistant.text", { delta: "", done: true, text: "Hello", ts: 3 }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "say", text: "Hello", settled: true });
  });

  it("a second message in the same turn starts its own row after the first settles", () => {
    const rows = foldEvents([
      ev("assistant.text", { delta: "one", done: false }),
      ev("assistant.text", { delta: "", done: true, text: "one", ts: 2 }),
      ev("assistant.text", { delta: "two", done: false, ts: 3 }),
      ev("assistant.text", { delta: "", done: true, text: "two", ts: 4 }),
    ]);
    expect(rows.map((r) => r.text)).toEqual(["one", "two"]);
    expect(rows.every((r) => r.settled)).toBe(true);
  });

  it("streams thinking the same way, settled by its own event", () => {
    const rows = foldEvents([
      ev("assistant.thinking", { delta: "hm", done: false }),
      ev("assistant.thinking", { delta: "m", done: false, ts: 2 }),
      ev("assistant.thinking", { delta: "", done: true, text: "hmm", ts: 3 }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "think", text: "hmm", settled: true });
  });

  it("a replayed settled answer with no chunks still lands as before", () => {
    const rows = foldEvents([ev("assistant.text", { replay: true, text: "old answer", done: true })]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "say", text: "old answer", replay: true });
  });

  it("keeps the panel 'working' while chunks flow and 'ready' at the settle", () => {
    expect(foldState([ev("assistant.text", { delta: "Hel", done: false })]).state).toBe("working");
    expect(foldState([
      ev("assistant.text", { delta: "Hel", done: false }),
      ev("assistant.text", { delta: "", done: true, text: "Hello", ts: 2 }),
    ]).state).toBe("ready");
  });
});

// THE SEND IS THE TURN STARTING. The panel's local echo (kind "text", mine) had no foldState
// branch, so his own send left the panel "idle" until the round-trip — a second-plus in which the
// message looked like it hadn't gone through, while the host's panel showed cooking immediately.
describe("instant cooking on his own send", () => {
  it("flips to working the moment the local echo lands", () => {
    const s = foldState([
      ev("assistant.text", { text: "done.", done: true }),
      ev("text", { text: "run the tests", mine: true, local: true, ts: 2 }),
    ]);
    expect(s.state).toBe("working");
  });

  it("leaves an ASSISTANT settle of kind text alone — that still ends a turn, not starts one", () => {
    const s = foldState([ev("text", { text: "the answer" })]);
    expect(s.state).toBe("idle");
  });
});

// THE RECEIPT SAGA, both acts (see the fold's comment). Act one: the bridge's turn-end usage
// carried the SDK result's CUMULATIVE numbers — "2M / 1M · fable" on a 177k conversation — and a
// guard here refused any usage carrying turns/ok. Act two: autobot fixed the emitter (92dff33,
// crediting the find) — the receipt now carries lastCtxSnapshot, the honest per-assistant number,
// and since live sessions emit usage ONLY at turn boundaries, the guard froze this panel's ruler
// while autobot's moved: his catch, "agentci's context used to be aligned, now it's misaligned."
// The contract now: the receipt IS trusted; `contextTokens: null` is the bridge's explicit
// "no snapshot yet" and must not fall back to the cumulative inputTokens beside it.
describe("the turn-end usage receipt", () => {
  it("moves the ruler — it carries the bridge's honest snapshot since their fix", () => {
    const s = foldState([
      ev("usage", { contextTokens: 177000 }),
      ev("usage", { contextTokens: 191000, turns: 12, ok: true, costUsd: 1.5, ts: 2 }),
    ]);
    expect(s.ctx).toBe(191000);
    expect(s.cost).toBe(1.5);
  });

  it("but an explicit null snapshot moves nothing — and NEVER falls back to cumulative inputTokens", () => {
    const s = foldState([
      ev("usage", { contextTokens: 177000 }),
      ev("usage", { contextTokens: null, inputTokens: 2000000, turns: 3, ok: true, ts: 2 }),
    ]);
    expect(s.ctx).toBe(177000);
  });

  it("still believes a plain snapshot with no receipt fields at all", () => {
    expect(foldState([ev("usage", { contextTokens: 177000 })]).ctx).toBe(177000);
  });
});

// INTER-AGENT TRAFFIC IS FOLLOWABLE — his rule, and the app's name: whatever mechanism carries a
// message between agents, the RECORD must read in the chat as conversation you can follow back:
// who we messaged, what we said, and their reply as a named visitor turn. No workarounds, no
// mirror log — the transcript is the one pipeline and these rows are it rendered.
describe("messages to other agents", () => {
  it("folds a SendMessage call into a followable message row — recipient and words, not plumbing", () => {
    const rows = foldEvents([
      ev("tool.call", { id: "m1", name: "SendMessage", summary: "SendMessage",
        input: { to: "autobot-08", summary: "red-bar root cause", message: "your result usage is cumulative" } }),
      ev("tool.result", { id: "m1", ok: true, ts: 2 }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0].xsend).toMatchObject({ to: "autobot-08", msg: "your result usage is cumulative" });
    expect(rows[0].summary).toBe("message → autobot-08 — red-bar root cause");
    expect(rows[0].state).toBe("ok");
  });

  it("leaves every other tool exactly as it was", () => {
    const rows = foldEvents([ev("tool.call", { id: "b", name: "Bash", summary: "run: ls", input: { command: "ls" } })]);
    expect(rows[0].xsend).toBeFalsy();
    expect(rows[0].summary).toBe("run: ls");
  });
});

// THE FOUR-BLOCKS BUG (his catch: "you're getting four blocks, two of each, every time you send a
// message"). A visitor message forwarded into the session goes out as "[identity]: text"; the host
// echoes that turn back wearing the raw prefix, which failed the visitor parse AND the dedupe —
// so it drew as HIS turn with "[systemview-test]:" in the text, beside the local echo. The wrap is
// our own protocol, so reading it back is the other half of it.
describe("the forwarded visitor's round trip", () => {
  it("parses the [identity]: wrap into a named visitor turn — never raw prefix soup", () => {
    expect(parseVisitorTurn("[systemview-test]: the hub is back up")).toMatchObject({
      as: "systemview-test",
      text: "the hub is back up",
    });
  });

  it("replaces the local echo when the host echoes the same forward — one block, attributed", () => {
    const rows = foldEvents([
      ev("text", { text: "the hub is back up", mine: true, local: true, as: "systemview-test" }),
      ev("user.prompt", { text: "[systemview-test]: the hub is back up", ts: 2 }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "mine", as: "systemview-test", text: "the hub is back up" });
    expect(rows[0].local).toBeFalsy();
  });

  it("leaves a plain sentence with no wrap exactly alone", () => {
    expect(parseVisitorTurn("just words [not a prefix] here")).toBe(null);
  });
});

// THE SANCTIONED CHANNEL DRAWS LIKE A MESSAGE TOO — his catch, right after the socket got its row:
// "now that you're using the right mechanism, I don't see a command when you actually sent those
// messages." A `systemview message-agent` was invisible twice over: the sandbox's `export PATH=… &&` prefix
// made the parser cut at the first && and see only the export, and even parsed it drew as a folded
// tool line. Now: leading env setup is skipped (trailing segments must be read-only filters or the
// line renders plain), and a parsed message-agent folds into the same MESSAGE row the socket sends get.
describe("systemview message-agent in the feed", () => {
  const line = 'export PATH="/x/bin:$PATH" && node cli/index.js message-agent autobot "the hub is back" --as systemview-test 2>&1 | tail -1';

  it("sees through the export prefix and the tail filter", () => {
    const rows = foldEvents([ev("tool.call", { name: "Bash", input: { command: line } })]);
    expect(rows[0].xsend).toMatchObject({ to: "autobot", msg: "the hub is back", about: "as systemview-test" });
    expect(rows[0].summary).toMatch(/^message → autobot/);
  });

  it("refuses a friendly row when something other than a filter rides behind the message", () => {
    const rows = foldEvents([
      ev("tool.call", { name: "Bash", input: { command: 'node cli/index.js message-agent autobot "hi" && rm -rf /tmp/x' } }),
    ]);
    expect(rows[0].xsend).toBeFalsy();
  });

  it("leaves every other sv verb rendering exactly as before", () => {
    const rows = foldEvents([
      ev("tool.call", { name: "Bash", input: { command: "export A=1 && systemview nav BUApp Users" } }),
    ]);
    expect(rows[0].xsend).toBeFalsy();
    expect(rows[0].sv).toMatchObject({ verb: "nav" });
  });
});

// TWO BUGS IN ONE LINE, both caught by him on autobot's FIRST message through the new model:
// *"there is a trace — the trace is that they ran a bash command."* Not a missing row: a WRONG
// row, in the same window with the same renderer, which is why "their app renders it differently"
// was never a real explanation. (1) the segment splitter cut on ; | && INSIDE the quoted message,
// so any sentence containing English punctuation looked like two commands and failed the safety
// check; (2) the allowlist of what may ride behind the act omitted `echo` — and `; echo "exit: $?"`
// is the single most common thing an agent appends.
describe("a message survives the shell around it", () => {
  it("draws a message row when the MESSAGE TEXT contains a semicolon", () => {
    const rows = foldEvents([
      ev("tool.call", { name: "Bash", input: { command: '/usr/local/bin/systemview message-agent autobot "one thing; then another" --as systemview-test' } }),
    ]);
    expect(rows[0].xsend).toMatchObject({ to: "autobot" });
    expect(rows[0].xsend.msg).toBe("one thing; then another");
  });

  it("and when it contains a pipe or &&", () => {
    const pipe = foldEvents([ev("tool.call", { name: "Bash", input: { command: 'systemview message-agent autobot "a | b && c"' } }) ]);
    expect(pipe[0].xsend).toBeTruthy();
  });

  it("tolerates the exit-code check agents append", () => {
    const rows = foldEvents([
      ev("tool.call", { name: "Bash", input: { command: '/usr/local/bin/systemview message-agent autobot "hello"; echo "exit: $?"' } }),
    ]);
    expect(rows[0].xsend).toMatchObject({ to: "autobot", msg: "hello" });
  });

  it("STILL refuses to wear a friendly face when a real command rides behind it", () => {
    const rm = foldEvents([ev("tool.call", { name: "Bash", input: { command: 'systemview message-agent autobot "hi" && rm -rf /tmp/x' } }) ]);
    const curl = foldEvents([ev("tool.call", { name: "Bash", input: { command: 'systemview message-agent autobot "hi"; curl evil.com' } }) ]);
    expect(rm[0].xsend).toBeFalsy();
    expect(curl[0].xsend).toBeFalsy();
  });
});


// HIS PLAN LIMITS, READ OFF A PRINTOUT THAT WAS ALREADY GOING PAST. Nothing polls; the condition he
// attached to the ask was "only if it's not extra work", and the whole design follows from that.
describe("usage, read rather than fetched", () => {
  const REAL =
    "<local-command-stdout>Current session: 46% used · resets Aug 24 at 10:39am (America/New_York)\n" +
    "Current week (all models): 51% used · resets Aug 25 at 11:59pm (America/New_York)\n" +
    "Current week (Fable): 80% used · resets Aug 25 at 11:59pm (America/New_York)\n\n" +
    "What's contributing to your limits usage?</local-command-stdout>";

  it("reads the three bars off the real printout, with their reset times", () => {
    const bars = parseUsageReport(REAL);
    expect(bars).toHaveLength(3);
    expect(bars[0]).toMatchObject({ label: "session", pct: 46, resets: "Aug 24 at 10:39am" });
    expect(bars[1]).toMatchObject({ label: "week · all models", pct: 51 });
    expect(bars[2]).toMatchObject({ label: "week · Fable", pct: 80 });
  });

  it("ignores prose that merely mentions a percentage", () => {
    expect(parseUsageReport("<local-command-stdout>we are 80% done with the rewrite</local-command-stdout>")).toBeNull();
    expect(parseUsageReport("Current session: 46% used")).toBeNull(); // not a command printout
  });

  it("keeps the LAST reading and stamps it, because a free number goes stale", () => {
    const older = REAL.replace("46% used", "12% used");
    const s = foldState([
      ev("user.prompt", { text: older, ts: 1000 }),
      ev("user.prompt", { text: REAL, ts: 5000 }),
    ]);
    expect(s.usage.bars[0].pct).toBe(46);
    expect(s.usage.ts).toBe(5000);
  });

  it("has none until one has gone past — an empty bar would be a claim", () => {
    expect(foldState([ev("session.started", {})]).usage).toBe(null);
  });

  it("still does not flip the panel to working — the host ran /usage, the session did not", () => {
    const s = foldState([
      ev("assistant.text", { text: "done.", done: true }),
      ev("user.prompt", { text: `<command-name>/usage</command-name><command-args></command-args>`, ts: 2 }),
      ev("user.prompt", { text: REAL, ts: 3 }),
    ]);
    expect(s.state).toBe("ready");
  });
});


// Autobot's find, run against my own file rather than assumed away: every file-path branch of a
// summariser bounds nothing when the path has no separators, and the row's headline is a LABEL.
describe("a card headline is a label too", () => {
  it("bounds the row summary however long the host's line or the path is", () => {
    const flood = "y".repeat(4000);
    const rows = foldEvents([
      ev("tool.call", { id: "a", name: "Edit", input: { file_path: flood } }),
      ev("tool.call", { id: "b", name: "Bash", summary: flood, input: { command: "ls" } }),
    ]);
    rows.forEach((r) => expect(r.summary.length).toBeLessThanOrEqual(141));
  });

  it("leaves the RECORD whole — the card unfolds the input, and that is the part that must not shrink", () => {
    const flood = "y".repeat(4000);
    const rows = foldEvents([ev("tool.call", { id: "a", name: "Bash", input: { command: flood } })]);
    expect(rows[0].input.command).toHaveLength(4000);
  });
});

// HIS AUDIT ASK — harness MCP calls read as what they are, argument included, because the verb
// alone audits nothing. The parser is the contract; if a summary shape changes, this is the
// conversation to have first.
describe("parseMcp", () => {
  const { parseMcp } = require("./feedRows");

  it("renders a context question with its scope", () => {
    expect(parseMcp("mcp__context__context", { question: "how do file chips work", scope: "system" }).line)
      .toBe('context "how do file chips work" in system');
  });

  it("renders remember with scope and title, and marks a supersede", () => {
    expect(parseMcp("mcp__context__remember", { scope: "system", title: "file chips", text: "…", supersedes: "x1" }).line)
      .toBe('remember [system] "file chips" (supersedes)');
  });

  it("falls back to the note text when remember has no title", () => {
    expect(parseMcp("mcp__context__remember", { text: "two colons embeds the whole file" }).line)
      .toBe('remember "two colons embeds the whole file"');
  });

  it("renders findTool with an optional server aim", () => {
    expect(parseMcp("mcp__discovery__findTool", { question: "grep the codebase" }).line)
      .toBe('findTool "grep the codebase"');
    expect(parseMcp("mcp__discovery__findTool", { question: "grep", server: "wb-repo" }).line)
      .toBe('findTool "grep" on wb-repo');
  });

  it("renders the systemlynx tier: services, loadService, call", () => {
    expect(parseMcp("mcp__systemlynx__services", {}).line).toBe("services");
    expect(parseMcp("mcp__systemlynx__loadService", { name: "workbench" }).line).toBe("loadService workbench");
    expect(parseMcp("mcp__systemlynx__call", { service: "workbench", namespace: "Repo.findRfc" }).line)
      .toBe("call workbench Repo.findRfc");
  });

  it("ignores foreign MCP servers and plain tools — they keep the generic row", () => {
    expect(parseMcp("mcp__wb-repo__Repo_findRfc", {})).toBeNull();
    expect(parseMcp("Bash", { command: "ls" })).toBeNull();
  });

  // The exclusion this replaces was mine and it was wrong: the fold is the live LIST, the row is
  // the RECORD of the call, and `get` carries no items at all — so the one tool an agent reaches
  // for straight after a compaction rendered as a nameless generic row.
  it("claims the worklist — both verbs read as internal calls, the fold is untouched", () => {
    expect(parseMcp("mcp__worklist__get", {})).toMatchObject({ server: "worklist", line: "worklist get" });
    expect(parseMcp("mcp__worklist__set", { items: [{ text: "a" }, { text: "b" }] })).toMatchObject({
      server: "worklist",
      line: "worklist set 2 items",
    });
    expect(parseMcp("mcp__worklist__set", { items: [{ text: "a" }] }).line).toBe("worklist set 1 item");
  });

  it("clamps a long question instead of flooding the line", () => {
    const line = parseMcp("mcp__context__context", { question: "x".repeat(300) }).line;
    expect(line.length).toBeLessThan(100);
  });
});

// the context search table, PINNED (we author both the harness text and this parser).
// The [id] on each hit is the note's address — remember(id=)/forget() take it, so every agent
// (and the human, from the expanded row) can point at the exact block.
describe("parseMcpResult — context hits carry the note id", () => {
  const { parseMcpResult } = require("./feedRows");
  const mcp = { server: "context", verb: "context" };

  it("parses a hit with the id and keeps it on the row", () => {
    const text =
      "2 notes match:\n\n" +
      "• offering a commit — from system conventions, match 0.75 [offering-a-commit-fwkw]\n" +
      "  the agent writes it, the human presses it\n" +
      "  see: systemview-test:agents/markdown.md\n\n" +
      "• bots come from harness defs — from the systemview-test project, match 0.58 [bots-come-50m7]\n" +
      "  enumerated from the harness";
    const out = parseMcpResult(mcp, text);
    expect(out.kind).toBe("context"); // notes AND docs now ride one result, two groups
    expect(out.rows).toHaveLength(2);
    expect(out.rows[0].id).toBe("offering-a-commit-fwkw");
    expect(out.rows[0].pointer).toBe("systemview-test:agents/markdown.md");
    expect(out.rows[1].id).toBe("bots-come-50m7");
  });

  it("still parses hits WITHOUT an id — an older harness stays readable", () => {
    const text = "One note matches:\n\n• old note — from system conventions, match 0.61\n  body text";
    const out = parseMcpResult(mcp, text);
    expect(out.rows).toHaveLength(1);
    expect(out.rows[0].id).toBeNull();
    expect(out.rows[0].score).toBe("0.61");
  });

  // The half the parser used to DROP: documentation sections render as their own group, so the
  // log stops claiming the store answered with notes alone.
  it("parses the documentation half into its own group", () => {
    const text =
      "1 notes match:\n\n" +
      "• a note — from system conventions, match 0.60 [a-note-x1]\n  note body\n\n" +
      "3 documentation section(s) — derived from files; to change one, fix the file and re-index:\n\n" +
      "▸ markdown.md  ›  Interactive markdown › `::branch[name]` — a branch offered for review — systemview-docs [systemview-docs:markdown.md#]\n" +
      "  The delivery block for work done on a branch\n\n" +
      "▸ chat.md  ›  The chat › Pointing — systemview-docs [systemview-docs:chat.md#]\n" +
      "  a reference points at the thing";
    const out = parseMcpResult(mcp, text);
    expect(out.kind).toBe("context");
    expect(out.rows).toHaveLength(1);
    expect(out.docs).toHaveLength(2);
    expect(out.docs[0].where).toBe("markdown.md");
    expect(out.docs[0].corpus).toBe("systemview-docs");
    expect(out.docs[0].title).toContain("::branch[name]");
    expect(out.docs[0].body).toContain("delivery block");
  });
});

describe("a hook's receipt carries what happened, not just what it pointed at", () => {
  // His ask, 2026-10-08: *"when a hook fires I don't see that, and I should — click on the hook and
  // see what the description and stuff was, the parameters, what it was injected."* The row could
  // not show any of it because the fold dropped all of it.
  it("keeps the injected pointer, the condition, the rate and the note", () => {
    const [row] = foldEvents([
      ev("hook.fired", {
        name: "context-maintenance",
        on: "usage",
        to: "skill:context-maintenance",
        note: "past 60%",
        text: "<context-hook>The `context-maintenance` skill applies here.</context-hook>",
        when: { pct: { gte: 60 } },
        rate: "once-per-session",
      }),
    ]);
    expect(row.kind).toBe("hook");
    expect(row.text).toContain("applies here");
    expect(row.cond).toEqual({ pct: { gte: 60 } });
    expect(row.rate).toBe("once-per-session");
    expect(row.note).toBe("past 60%");
  });

  // THE ONE THAT MATTERS. A job refused for a missing input used to be indistinguishable from a job
  // that ran: the row drew `→ job:x` either way, which is a surface testifying instead of reading.
  it("says whether a JOB was given, and names what was missing when it was not", () => {
    const [given] = foldEvents([
      ev("hook.fired", { name: "close-the-month", on: "user.prompt", to: "job:month-close",
        job: "month-close", given: true, inputs: { period: "2026-09" }, runId: "r7" }),
    ]);
    expect(given.job).toBe("month-close");
    expect(given.given).toBe(true);
    expect(given.inputs).toEqual({ period: "2026-09" });
    expect(given.runId).toBe("r7");

    const [refused] = foldEvents([
      ev("hook.fired", { name: "close-the-month", on: "user.prompt", to: "job:month-close",
        job: "month-close", given: false, missing: ["period"] }),
    ]);
    expect(refused.given).toBe(false);
    expect(refused.missing).toEqual(["period"]);
  });

  it("leaves a skill hook with no verdict at all — there is nothing to be given", () => {
    const [row] = foldEvents([ev("hook.fired", { name: "study", on: "session.started", to: "skill:study" })]);
    expect(row.job).toBe("");
    expect(row.given).toBe(null);
  });
});

// RFC-071 — A MEMBERSHIP DELIVERY IS A ROW THAT OPENS. His, 2026-10-19: *"why isn't that thread log
// expandable like most logs so you can see details?"* The landing used to be one `note` line with a
// 140-character preview, which threw away the document, the thread and what was actually said.
describe("a document landing carries what landed, not a sentence about it", () => {
  it("becomes its own openable row with the document, the thread and the whole text", () => {
    const [row] = foldEvents([
      ev("message.landed", {
        from: "you",
        preview: "A thread you are in moved — systemview-test:RFCs/RFC-071.md, thread t1.",
        doc: {
          project: "systemview-test",
          path: "RFCs/RFC-071.md",
          thread: "t1",
          summary: "reply in thread t1: TAS TAS TAS",
          text: "A thread you are in moved — …\n\nRead the file rather than trusting this line",
        },
      }),
    ]);
    expect(row.kind).toBe("landed-doc");
    expect(row.path).toBe("RFCs/RFC-071.md");
    expect(row.project).toBe("systemview-test");
    expect(row.thread).toBe("t1");
    expect(row.summary).toContain("TAS TAS TAS");
    // The full delivered text, not the preview — that is the whole point of opening it.
    expect(row.text).toContain("Read the file rather than trusting this line");
  });

  // Agent↔agent messages keep the quiet one-liner they have always had: there is no document to open.
  it("leaves every other landing as the quiet note line", () => {
    const [row] = foldEvents([ev("message.landed", { from: "buapi", preview: "have a look at the rig" })]);
    expect(row.kind).toBe("note");
    expect(row.text).toContain("✉ message landed from buapi");
  });

  // A landing with no path cannot open anything, so it must not pretend to be openable.
  it("falls back to the note line when the receipt carries no path", () => {
    const [row] = foldEvents([ev("message.landed", { from: "you", doc: { project: "p", thread: "t1" } })]);
    expect(row.kind).toBe("note");
  });

  // A MERGED LANDING GREW; IT DID NOT ARRIVE. The harness folds a delivery into one still sitting
  // unread rather than pushing a second turn, so a log that draws both the same way claims an
  // interruption that was never spent — the overwhelm walking back in through the receipt.
  const landing = (over = {}) =>
    ev("message.landed", {
      from: "you",
      doc: { project: "systemview-test", path: "meetings/m.md", thread: "bugs", summary: "x", text: "y" },
      ...over,
    });

  it("marks a landing the harness merged, from either half of the receipt", () => {
    expect(foldEvents([landing({ merged: true })])[0].merged).toBe(true);
    expect(
      foldEvents([
        landing({ doc: { project: "p", path: "m.md", thread: "bugs", summary: "", text: "", merged: true } }),
      ])[0].merged
    ).toBe(true);
  });

  it("is false — never undefined — on an ordinary landing, so the surface can branch on it", () => {
    expect(foldEvents([landing()])[0].merged).toBe(false);
  });

  // THE WAKE FIX — a delivery that arrives mid-turn is HELD by the harness and pushed at the
  // turn's end, where it starts its own turn. The receipt says so, and the row must repeat it:
  // "landed" while the agent is still working would be the surface testifying to a wake the
  // harness never made.
  it("marks a landing the harness held, from either half of the receipt", () => {
    expect(foldEvents([landing({ held: true })])[0].held).toBe(true);
    expect(
      foldEvents([
        landing({ doc: { project: "p", path: "m.md", thread: "bugs", summary: "", text: "", held: true } }),
      ])[0].held
    ).toBe(true);
  });

  it("held is false — never undefined — on an ordinary landing", () => {
    expect(foldEvents([landing()])[0].held).toBe(false);
  });
});

// HOW MUCH OF ITS THINKING THE SESSION SHOWS — folded like the model: from session.started (the
// agent's default) and from session.thinking (his knob), and the chip reads the state, never the send.
describe("thinking display rides the session state", () => {
  it("starts from the agent's default on session.started and changes on session.thinking", () => {
    const s = foldState([
      ev("session.started", { model: "m", thinking: { display: "summarized", budget: null } }),
      ev("session.thinking", { display: "highlights", budget: 4000 }),
    ]);
    expect(s.thinking).toEqual({ display: "highlights", budget: 4000 });
  });
  it("an older host that says nothing leaves it null — absence is not a mode", () => {
    expect(foldState([ev("session.started", { model: "m" })]).thinking).toBeNull();
  });
  it("null display is a real setting (the raw stream), not a missing one", () => {
    const s = foldState([ev("session.thinking", { display: null, budget: null })]);
    expect(s.thinking).toEqual({ display: null, budget: null });
  });
});

// His question the first time he turned the knob: *"Do I see a log that it switched in a chat? Like
// I do when I switch a model."* Same receipt, same reason: the chip says what is true now, the row
// says where it changed — and it lands when the HOST confirms, never at the press.
describe("a thinking-display change is a moment in the conversation", () => {
  it("draws a receipt when the host confirms a switch", () => {
    const rows = foldEvents([
      ev("session.started", { model: "claude-fable-5", thinking: null }),
      ev("assistant.text", { text: "hi", done: true }),
      ev("session.thinking", { display: "summarized", budget: null }),
    ]);
    expect(rows.find((r) => r.thinking)).toMatchObject({ kind: "note", text: "thinking — full → summary" });
  });

  it("names every position the way the chip does", () => {
    const rows = foldEvents([
      ev("session.started", { thinking: { display: "omitted" } }),
      ev("session.thinking", { display: "highlights" }),
      ev("session.thinking", { display: null }),
    ]);
    expect(rows.filter((r) => r.thinking).map((r) => r.text)).toEqual([
      "thinking — off → highlights",
      "thinking — highlights → full",
    ]);
  });

  it("does not announce the display the conversation opened on", () => {
    const rows = foldEvents([ev("session.started", { thinking: { display: "summarized" } })]);
    expect(rows.some((r) => r.thinking)).toBe(false);
  });

  it("says nothing when the host confirms the display it was already on", () => {
    const rows = foldEvents([
      ev("session.started", { thinking: null }),
      ev("session.thinking", { display: null }),
    ]);
    expect(rows.some((r) => r.thinking)).toBe(false);
  });

  it("a host that never stated a baseline gets no receipt — there is nothing to say it changed FROM", () => {
    // a session.started with no `thinking` field is a shell from before the knob; it cannot emit
    // session.thinking either, so a receipt here would be naming a transition nobody observed.
    const rows = foldEvents([ev("session.started", { model: "x" }), ev("session.thinking", { display: "omitted" })]);
    expect(rows.find((r) => r.thinking)).toBeUndefined();
  });
});

// RFC-075 §3 — THE NUDGE'S RECEIPT: a wake with no row is work running invisibly.
describe("run.nudged — the wake leaves a row", () => {
  const ev = (kind, rest = {}) => ({ kind, ts: 1, ...rest });
  it("folds to a nudged row carrying the run, its progress, the count and the words", () => {
    const [row] = foldEvents([
      ev("run.nudged", { source: "skill:job-authoring", active: "the evals", done: 7, total: 9, count: 1, gaveUp: false, text: "A procedure you opened is unfinished…" }),
    ]);
    expect(row.kind).toBe("nudged");
    expect(row.source).toBe("skill:job-authoring");
    expect(row.done).toBe(7);
    expect(row.total).toBe(9);
    expect(row.count).toBe(1);
    expect(row.text).toContain("unfinished");
  });
  // THE CYCLE'S LAST WORD (his redesign, 2026-10-26: "reaching the end of nudges is not stopping —
  // that's not the rule anymore"). The final notice is a row state, not an ending — and an event
  // from the old shell saying gaveUp folds to the same face, because that is what it was.
  it("the final notice is on the row — from the new field or the old shell's gaveUp", () => {
    expect(foldEvents([ev("run.nudged", { source: "skill:x", count: 3, finalNotice: true })])[0].finalNotice).toBe(true);
    expect(foldEvents([ev("run.nudged", { source: "skill:x", count: 3, gaveUp: true })])[0].finalNotice).toBe(true);
    expect(foldEvents([ev("run.nudged", { source: "skill:x", count: 1 })])[0].finalNotice).toBe(false);
  });
});

// HIS CARD, 2026-10-19: *"we usually try to do context at 60, and at 60 it's still gray… I'm not
// saying 60 needs to be red red red, but it shouldn't still be gray."* The bar had two marks — the
// model's pressure (75) and late (90) — and none at the number WE act on.
describe("the context marks say three different things", () => {
  it("puts our compaction practice below the model's pressure, not on top of it", () => {
    expect(CTX_MARK).toBe(0.6);
    expect(CTX_MARK).toBeLessThan(CTX_WARN);
    expect(CTX_WARN).toBeLessThan(CTX_DUE);
  });

  // The whole complaint in one claim: 60% must not fall into the healthy band any more.
  it("60% is past our mark, and still short of the model's", () => {
    const at = (pct) => (pct >= CTX_DUE ? "due" : pct >= CTX_WARN ? "warn" : pct >= CTX_MARK ? "mark" : "healthy");
    expect(at(0.59)).toBe("healthy");
    expect(at(0.6)).toBe("mark");
    expect(at(0.74)).toBe("mark");
    expect(at(0.75)).toBe("warn");
    expect(at(0.95)).toBe("due");
  });
});

// A FAULT ROW IS NOT A DELIVERY ROW. Every receipt was labelled from the event kind, so an agent
// reporting that its own markdown block was broken appeared in his log as "document updated" —
// which is not what happened. His catch, and the sharp half of it: "I don't care about the
// message it gives to you, I can see that when I expand it." The row is the part that gets read.
describe("a landed receipt that is a fault", () => {
  it("carries the fault off the event, so the row can say what it is", () => {
    const [row] = foldEvents([
      ev("message.landed", {
        from: "the window",
        preview: "Something you wrote is broken — in the systemview-test chat.",
        doc: {
          project: "systemview-test",
          path: ".systemview/chats/systemview-test.main.jsonl",
          summary: 'a ::commit you wrote points at "deadbee1" and it does not resolve',
          text: "Something you wrote is broken — in the systemview-test chat.",
          fault: true,
        },
      }),
    ]);
    expect(row.kind).toBe("landed-doc");
    expect(row.fault).toBe(true);
  });

  it("an ordinary delivery is not a fault, so the label it always had is untouched", () => {
    const [row] = foldEvents([
      ev("message.landed", {
        from: "you",
        preview: "A document you are a member of was updated.",
        doc: { project: "systemview-test", path: "RFCs/RFC-071.md", summary: "approved", text: "x" },
      }),
    ]);
    expect(row.kind).toBe("landed-doc");
    expect(row.fault).toBe(false);
  });
});

// ── THE COMPACTION STATE IS THE HOST'S, NOT A COPY OF OUR PRACTICE ──────────────────────────────
// His ask 2026-12-14: "I need to see the context information in the UI… so I know what's happening
// in real life." Two things were in the way, and both were the panel's own doing:
//
//   1. the only compaction number the window had was `CTX_MARK = 0.6` — OUR PRACTICE, hardcoded —
//      so every agent's meter was drawn at 60 while work-manager actually compacts at 50 and any
//      agent may carry its own override. A meter drawn against a guess lies on exactly the sessions
//      somebody bothered to tune.
//   2. a HOLD was a log line in the host and nothing else. A session sitting at its line waiting on
//      a maintenance pass looked identical to one with room to spare, and the window could not have
//      drawn the difference: the state never left the host.
describe("the compaction state comes off the host", () => {
  const fold = (events) => ({ state: foldState(events.map((e, i) => ({ ts: 1000 + i, ...e }))) });

  it("takes the agent's REAL lines off the usage reading, not our 60% practice", () => {
    const { state } = fold([
      { kind: "usage", snapshot: true, contextTokens: 50000, contextWindow: 100000,
        autoCompactSoftPct: 50, autoCompactHardPct: 60, pctToAutoCompact: -2, pctToForcedCompact: 8 },
    ]);
    expect(state.softPct).toBe(50); // work-manager's line, not ours
    expect(state.hardPct).toBe(60);
    expect(state.toCompact).toBe(-2); // at or past it — a negative distance is real, not a bug
  });

  it("carries the hold REASON, so the line can say what it is waiting for", () => {
    const { state } = fold([{ kind: "compaction.hold", reason: "pass-not-done", pct: 60, softPct: 60, hardPct: 70 }]);
    expect(state.holdReason).toBe("pass-not-done");
    expect(state.softPct).toBe(60);
  });

  // THE HOLD HAS TO BE ABLE TO END. A surface that can only latch on lies the moment the state
  // moves — the host emits the clear for exactly this reason.
  it("clears the hold when the host says it is over", () => {
    const { state } = fold([
      { kind: "compaction.hold", reason: "pass-not-done", pct: 60 },
      { kind: "compaction.hold", reason: "", pct: 61 },
    ]);
    expect(state.holdReason).toBe("");
  });

  it("clears the hold when the window actually empties — whatever it waited for is moot", () => {
    const { state } = fold([
      { kind: "compaction.hold", reason: "pass-not-done", pct: 60 },
      { kind: "compaction.after", trigger: "auto", postTokens: 12000 },
    ]);
    expect(state.holdReason).toBe("");
  });

  // ABSENT IS NOT ZERO. The host OMITS the distances when auto-compaction is off, because
  // `Number(null)` is 0 and a null distance would read as "at the line" on a session that will
  // never compact at all.
  it("reads an absent distance as unknown rather than as zero", () => {
    const { state } = fold([{ kind: "usage", snapshot: true, contextTokens: 9000, contextWindow: 100000 }]);
    expect(state.toCompact).toBeNull();
    expect(state.softPct).toBe(0); // nothing reported yet — the render falls back to CTX_MARK
  });
});

// ── THE STEADY COMPACTION LINE — and the state that used to render as nothing ────────────────────
//
// His ask was a bar that tells the truth about when a session compacts. The hard part was never the
// countdown; it was the states that look identical to health. MEASURED 2026-12-14: the global
// settings file was written `on: false` at 01:29:56, every agent but work-manager (whose def
// override carries `on: true`) silently stopped compacting, and BUApp reached 72% with this line
// drawing NOTHING — the host omits the distance when off, so the window had nothing to show. He had
// to come and ask why his auto-compaction was not working.
describe("compactionLine — off, held, counting, or genuinely nothing", () => {
  const on = { compactOn: true, softPct: 60, hardPct: 70, holdReason: "", toCompact: null };

  test("OFF is said out loud once it matters, and it beats every other state", () => {
    expect(compactionLine({ ...on, compactOn: false, toCompact: -12 }, { pct: 72 })).toEqual({
      text: "auto-compaction OFF",
      tone: "due",
    });
    // even with a hold reason sitting there — a switched-off session is not holding, it is dormant
    expect(compactionLine({ ...on, compactOn: false, holdReason: "pass-not-done" }, { pct: 72 }).text).toBe(
      "auto-compaction OFF",
    );
  });

  test("but off below the line is a preference, not news", () => {
    expect(compactionLine({ ...on, compactOn: false }, { pct: 40 })).toBeNull();
  });

  test("and with no reading at all it still says so — silence is what failed", () => {
    expect(compactionLine({ ...on, compactOn: false }, { pct: null }).text).toBe("auto-compaction OFF");
  });

  test("a host that never sent the field reads as UNKNOWN, never as off", () => {
    // The one misreading worse than silence: telling him compaction is off when nobody said that.
    expect(compactionLine({ ...on, compactOn: null, toCompact: 4 }, { pct: 56 })).toEqual({
      text: "4 points to compaction",
      tone: "mark",
    });
    expect(compactionLine({ ...on, compactOn: null }, { pct: 72 })).toBeNull();
  });

  test("a hold is shown INSTEAD of a distance, in words a person can act on", () => {
    expect(compactionLine({ ...on, holdReason: "pass-not-done", toCompact: -7 }, { pct: 67 })).toEqual({
      text: "waiting on context maintenance",
      tone: "mark",
    });
    expect(compactionLine({ ...on, holdReason: "compacting", toCompact: -7 }, { pct: 67 }).text).toBe("compacting…");
    expect(compactionLine({ ...on, holdReason: "snoozed" }, { pct: 67 }).text).toBe("compaction snoozed");
    // QUEUED IS ITS OWN SENTENCE. A session mid-turn when the valve fires cannot take the push —
    // a busy queue discards it — so the host holds it for the boundary. Saying "compacting…" there
    // is what he sat and watched for three minutes about a /compact that had been thrown away.
    expect(compactionLine({ ...on, holdReason: "queued", toCompact: -17 }, { pct: 77 })).toEqual({
      text: "compaction queued — fires at the turn's end",
      tone: "mark",
    });
    // an unrecognised reason is still the host's word, passed through rather than swallowed
    expect(compactionLine({ ...on, holdReason: "something-new" }, { pct: 67 }).text).toBe(
      "compaction held — something-new",
    );
  });

  test("never-started and in-progress are DIFFERENT news, and the tone says which", () => {
    // Both are "the pass has not closed since fill crossed the line", so both used to render as
    // "waiting on context maintenance" — a session HALFWAY THROUGH the pass looked identical to one
    // that had never been asked, and they want opposite actions. The first is stuck; the second is
    // working, so it gets no mark, exactly like `compacting`.
    expect(compactionLine({ ...on, holdReason: "pass-not-started", toCompact: -7 }, { pct: 67 })).toEqual({
      text: "waiting on context maintenance — not started",
      tone: "mark",
    });
    expect(compactionLine({ ...on, holdReason: "pass-running", toCompact: -7 }, { pct: 67 })).toEqual({
      text: "context maintenance running",
      tone: "",
    });
    // AND THE LEGACY WORD IS UNTOUCHED. Any host that supplies no `passState` still emits
    // `pass-not-done`, and it must keep reading exactly as it did — this is additive, not a rename.
    expect(compactionLine({ ...on, holdReason: "pass-not-done" }, { pct: 67 }).text).toBe(
      "waiting on context maintenance",
    );
  });

  test("the distance only inside ten points, and `<= 0` reads as due", () => {
    expect(compactionLine({ ...on, toCompact: 40 }, { pct: 20 })).toBeNull();
    expect(compactionLine({ ...on, toCompact: 10 }, { pct: 50 }).text).toBe("10 points to compaction");
    expect(compactionLine({ ...on, toCompact: 0 }, { pct: 60 })).toEqual({ text: "compaction due", tone: "due" });
    expect(compactionLine({ ...on, toCompact: -12 }, { pct: 72 }).text).toBe("compaction due");
  });

  // THE BAR ABOVE THE INPUT IS NOT INSIDE THE USAGE LINE'S SCOPE, so it asks with the state alone
  // and the fill is derived here. Without this the surface that actually has to show him the state
  // would have to recompute a percentage to find out whether compaction is coming.
  // HOW EARLY THE BAR SHOWS IS HIS, NOT MINE. It was a literal `<= 10` in this function — my number,
  // hardcoded in the one surface whose job is to tell him the truth about compaction, and exactly
  // what he asked to control: *"maybe I can control when it shows."*
  test("the show-distance follows the host's setting, and 0 is a real value", () => {
    const at = (toCompact, noticeFromPct) => compactionLine({ ...on, toCompact, noticeFromPct });
    expect(at(12, 20).text).toBe("12 points to compaction"); // wider than my old default
    expect(at(12, 5)).toBeNull(); // narrower — quiet until closer
    expect(at(3, 5).text).toBe("3 points to compaction");

    // 0 MEANS "ONLY ONCE IT IS DUE", and it has to survive being falsy. A `|| 10` fallback would
    // read a deliberate 0 as "use the default" and keep showing him the bar he just asked to quiet.
    expect(at(4, 0)).toBeNull();
    expect(at(0, 0).text).toBe("compaction due");
    expect(at(-9, 0).text).toBe("compaction due");

    // AND ABSENT IS NOT ZERO. A shell predating this setting sends no field; falling back to 0 there
    // would silence the notice entirely on every older host, which is the opposite of the fix.
    expect(at(4, null).text).toBe("4 points to compaction");
    expect(compactionLine({ ...on, toCompact: 4 }).text).toBe("4 points to compaction");
  });

  test("derives the fill from the state when the caller does not pass one", () => {
    expect(compactionLine({ ...on, compactOn: false, ctx: 154000, ctxWindow: 200000 })).toEqual({
      text: "auto-compaction OFF",
      tone: "due",
    });
    // 40% of the window is below the 60 line, so an off switch there is still just a preference
    expect(compactionLine({ ...on, compactOn: false, ctx: 80000, ctxWindow: 200000 })).toBeNull();
    // and an explicit pct still wins over the derivation
    expect(compactionLine({ ...on, compactOn: false, ctx: 80000, ctxWindow: 200000 }, { pct: 72 }).text).toBe(
      "auto-compaction OFF",
    );
  });

  test("nothing to say is null, not an empty unit", () => {
    expect(compactionLine({ ...on }, { pct: 20 })).toBeNull();
    expect(compactionLine({}, {})).toBeNull();
    expect(compactionLine()).toBeNull();
  });
});
