// RFC-097 slice 4's door. The checks are about the ways a reader of somebody else's file format can
// be wrong while still returning something that renders: answering "none" about a file it barely
// opened, handing back a subagent's block as the session's, picking an older composition, or
// collapsing four different absences into one empty box.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const load = () => {
  delete require.cache[require.resolve("./loopBlock")];
  return require("./loopBlock");
};

const CWD = "/Users/x/Systemly/thing";
const SLUG = CWD.replace(/\//g, "-");

// A whole scratch world: a session store and a ~/.claude/projects tree. Pinned by env so the real
// transcript is never read — these files are gigabytes and a test that fell through to one would
// pass or fail on whatever the machine was doing.
const withWorld = ({ sessions, lines, noTranscript }, fn) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "loop-block-"));
  const store = path.join(dir, "sessions.json");
  const projects = path.join(dir, "projects");
  if (sessions !== undefined) fs.writeFileSync(store, typeof sessions === "string" ? sessions : JSON.stringify(sessions));
  fs.mkdirSync(projects);
  if (!noTranscript && lines !== undefined) {
    fs.mkdirSync(path.join(projects, SLUG), { recursive: true });
    fs.writeFileSync(path.join(projects, SLUG, "sess-1.jsonl"), lines);
  }
  const prev = { AUTOBOT_SESSIONS: process.env.AUTOBOT_SESSIONS, CLAUDE_PROJECTS_DIR: process.env.CLAUDE_PROJECTS_DIR };
  process.env.AUTOBOT_SESSIONS = store;
  process.env.CLAUDE_PROJECTS_DIR = projects;
  try {
    return fn(load(), { dir, projects });
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

const SESSIONS = {
  "mine:sess-1": { agentId: "mine", projectCode: "mine", sessionId: "sess-1", sdkSessionId: "sess-1", cwd: CWD, lastActive: 2000 },
};

const userWithLoop = (text, over = {}) =>
  JSON.stringify({
    type: "user",
    timestamp: "2026-12-25T01:00:00.000Z",
    message: { role: "user", content: [{ type: "text", text }, { type: "text", text: "what the human said" }] },
    ...over,
  });

const LOOP_A = '<loop-context type="skill" source="skill:planning">\nolder composition\n</loop-context>';
const LOOP_B = '<loop-context type="job" source="job:work-audit">\nnewer composition\n</loop-context>';

test("THE BLOCK COMES BACK VERBATIM, with the run that put the agent in the mode read off its own opening tag", () => {
  withWorld({ sessions: SESSIONS, lines: userWithLoop(LOOP_B) + "\n" }, (m) => {
    const r = m.loopBlock({ agent: "mine" });
    assert.equal(r.state, "found");
    assert.equal(r.block.text, LOOP_B, "character for character — this is the whole contract");
    assert.equal(r.block.type, "job");
    assert.equal(r.block.source, "job:work-audit");
    assert.equal(r.block.chars, LOOP_B.length);
    assert.equal(r.sources.whole, true, "a small transcript is read END TO END and says so");
  });
});

test("THE NEWEST COMPOSITION WINS — the file is append-ordered, so an earlier block must not be the answer to 'what is standing now'", () => {
  withWorld({ sessions: SESSIONS, lines: [userWithLoop(LOOP_A), userWithLoop(LOOP_B)].join("\n") + "\n" }, (m) => {
    assert.equal(m.loopBlock({ agent: "mine" }).block.text, LOOP_B);
  });
});

test("A SUBAGENT'S BLOCK IS NOT THE SESSION'S — sidechain records live in the same file, and a drawer showing one would be answering about a different agent entirely", () => {
  const lines = [userWithLoop(LOOP_A), userWithLoop(LOOP_B, { isSidechain: true })].join("\n") + "\n";
  withWorld({ sessions: SESSIONS, lines }, (m) => {
    const r = m.loopBlock({ agent: "mine" });
    assert.equal(r.block.text, LOOP_A, "the newest NON-sidechain block");
    assert.equal(r.block.source, "skill:planning");
  });
});

test("THE OPENER MENTIONED IN PROSE OR IN A TOOL RESULT IS NOT A BLOCK — measured on a real transcript, where my own debugging output quoted the tag back into the file", () => {
  const lines = [
    JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: `I will look for ${LOOP_OPENER_TEXT()}` }] } }),
    JSON.stringify({ type: "user", message: { role: "user", content: [{ type: "tool_result", content: `grep found <loop-context type="skill">` }] } }),
  ].join("\n") + "\n";
  withWorld({ sessions: SESSIONS, lines }, (m) => {
    const r = m.loopBlock({ agent: "mine" });
    assert.equal(r.state, "none", "the tag appearing in the file is not the tag being delivered");
    assert.equal(r.block, null);
  });
});
function LOOP_OPENER_TEXT() {
  return '<loop-context type="skill" source="skill:x">';
}

// ── THE OPENER IS NOT ONE OPENER, AND A PREFIX PROBE REPORTED A FALSE ABSENCE ────────────────────
//
// `loopContext.cjs:388` composes `[entry.block, notes, held, reminder].filter(Boolean).join("\n")`.
// Three of those open `<loop-context`; `reminder` opens `<run-objective` and sits LAST. So a turn
// where a run reminds and nothing else contributes hands the agent a standing block that never says
// `loop-context` anywhere — and the first version of this door answered `none` for it, which is
// this very file's own lesson (an absence declared from one place) committed in code.
//
// Caught by autobot reading their own composer, not by me. The regression it guards is specific: a
// future simplification back to a single opener goes red here rather than going quiet in production.
const OBJECTIVE_ONLY =
  '<run-objective source="skill:rfc-execution" progress="16/24">\nYou are on: walk the claims\n</run-objective>';

test("A RUN-REMINDER-ONLY TURN IS STILL A STANDING BLOCK — the composer puts `<run-objective>` last and a one-opener probe called that an absence", () => {
  withWorld({ sessions: SESSIONS, lines: userWithLoop(OBJECTIVE_ONLY) + "\n" }, (m) => {
    const r = m.loopBlock({ agent: "mine" });
    assert.equal(r.state, "found", "a block the agent really received is not an absence");
    assert.equal(r.block.text, OBJECTIVE_ONLY, "verbatim, opener and all");
    assert.equal(r.block.source, "skill:rfc-execution", "`source=` is on this tag too, so it still reads");
    assert.equal(r.block.type, null, "`<run-objective>` carries NO type= — read as absent, never invented");
  });
});

test("THE NEWEST WINS ACROSS BOTH OPENERS — a run reminder arriving after a held-concepts block is the newer composition, not a different kind of thing to be ranked below it", () => {
  const lines = [userWithLoop(LOOP_A), userWithLoop(OBJECTIVE_ONLY)].join("\n") + "\n";
  withWorld({ sessions: SESSIONS, lines }, (m) => {
    assert.equal(m.loopBlock({ agent: "mine" }).block.text, OBJECTIVE_ONLY);
  });
});

// ── THE THIRD OPENER (his rename, 2026-12-26) — the held-set and collection blocks say what they ARE ──
//
// "We're not looping the context anymore… it should just say relevant concepts." The composer's
// moment-delivered blocks now open `<relevant-concepts`; the per-turn domain/skill blocks keep
// `<loop-context` because those genuinely still loop. A door that knew only the old pair would
// report the commonest standing block of all as an absence.
const RELEVANT_ONLY =
  '<relevant-concepts run="skill:rfc-authoring" relevant="4">\n- concept:system:rfc — a design argued out before the code\n</relevant-concepts>';

test("A RELEVANT-CONCEPTS BLOCK IS A STANDING BLOCK — the renamed held-set tag is found, verbatim, with run= read off its own opener", () => {
  withWorld({ sessions: SESSIONS, lines: [userWithLoop(LOOP_A), userWithLoop(RELEVANT_ONLY)].join("\n") + "\n" }, (m) => {
    const r = m.loopBlock({ agent: "mine" });
    assert.equal(r.state, "found", "the renamed tag is not an absence");
    assert.equal(r.block.text, RELEVANT_ONLY, "verbatim — the newest composition wins across all three openers");
    assert.equal(r.block.source, "skill:rfc-authoring", "`run=` names the run the same way `source=` does");
  });
});

test("`<run-objective>` MENTIONED IN PROSE IS STILL NOT A BLOCK — widening the openers must not widen what counts as delivery", () => {
  const lines = [
    JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: `I will grep for ${OBJECTIVE_ONLY}` }] } }),
  ].join("\n") + "\n";
  withWorld({ sessions: SESSIONS, lines }, (m) => {
    assert.equal(m.loopBlock({ agent: "mine" }).state, "none");
  });
});

test("THE FOUR ABSENCES ARE FOUR ANSWERS — no session, no transcript, none, and unreadable are different facts and a surface that renders them identically lies about at least one", () => {
  // no session record for this slot at all
  withWorld({ sessions: SESSIONS, lines: userWithLoop(LOOP_B) }, (m) => {
    const r = m.loopBlock({ agent: "somebody-else" });
    assert.equal(r.state, "no-session");
    assert.match(r.why, /nothing to read a transcript for/);
    assert.equal(r.session, undefined, "no session means no session to report");
  });
  // the record exists, the file does not
  withWorld({ sessions: SESSIONS, noTranscript: true }, (m) => {
    const r = m.loopBlock({ agent: "mine" });
    assert.equal(r.state, "no-transcript");
    assert.ok(r.sources.transcript.endsWith("sess-1.jsonl"), "it names the file it looked for");
  });
  // the file is there and genuinely carries no block
  withWorld({ sessions: SESSIONS, lines: JSON.stringify({ type: "assistant", message: { content: [] } }) + "\n" }, (m) => {
    const r = m.loopBlock({ agent: "mine" });
    assert.equal(r.state, "none");
    assert.match(r.why, /the whole transcript was read/);
    assert.match(r.why, /an open run declares the mode/, "the common answer says WHY in words, so it is not read as a breakage");
  });
  // no session store at all
  withWorld({ lines: "" }, (m) => {
    const r = m.loopBlock({ agent: "mine" });
    assert.equal(r.state, "no-session");
    assert.match(r.why, /no session store on this machine yet/);
  });
});

test("A STORE THAT CANNOT BE PARSED IS UNREADABLE, NEVER EMPTY — the one absence that means something is broken", () => {
  withWorld({ sessions: "{not json", lines: "" }, (m) => {
    const r = m.loopBlock({ agent: "mine" });
    // A TORN STORE IS `unreadable`, NOT `no-session`. My first version of this assertion expected
    // no-session and the code was right — a store that exists and cannot be parsed means something
    // is BROKEN, while a missing one means nothing has happened yet. Collapsing them would send a
    // reader looking for a session that may well exist.
    assert.equal(r.state, "unreadable");
    assert.match(r.why, /could not be read/);
    assert.equal(r.block, null);
  });

  // and the MISSING store is the other answer, from the same call shape
  withWorld({ lines: "" }, (m) => {
    assert.equal(m.loopBlock({ agent: "mine" }).state, "no-session");
  });
});

test("`none` AND `none-in-tail` ARE DIFFERENT CLAIMS — only a whole read can say a conversation has no block, and measured on a live 2.85GB transcript a 4MB tail is 0.14% of the file", () => {
  const filler = JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "x".repeat(4096) }] } });
  const many = new Array(1200).fill(filler).join("\n") + "\n";
  withWorld({ sessions: SESSIONS, lines: many }, (m) => {
    const size = fs.statSync(path.join(process.env.CLAUDE_PROJECTS_DIR, SLUG, "sess-1.jsonl")).size;
    assert.ok(size > m.TAIL_BYTES, "the fixture must actually exceed the tail or this proves nothing");
    const r = m.loopBlock({ agent: "mine" });
    assert.equal(r.state, "none-in-tail");
    assert.equal(r.sources.whole, false);
    assert.match(r.why, /NOT a statement that the conversation has none/);
    assert.ok(r.sources.size > r.sources.tailBytes, "both numbers ride the answer so a reader can see the proportion");
  });
});

test("A TORN LINE COSTS ONE RECORD, NOT THE READ — and the partial first line of a tail is never parsed as a record", () => {
  const lines = ["{half a record", userWithLoop(LOOP_B), "{torn again"].join("\n") + "\n";
  withWorld({ sessions: SESSIONS, lines }, (m) => {
    assert.equal(m.loopBlock({ agent: "mine" }).block.text, LOOP_B);
  });
});

test("THE NEWEST SESSION RECORD WINS when a slot has been resumed and carries more than one", () => {
  const two = {
    "mine:old": { agentId: "mine", sessionId: "old", sdkSessionId: "old", cwd: CWD, lastActive: 1000 },
    "mine:sess-1": { agentId: "mine", sessionId: "sess-1", sdkSessionId: "sess-1", cwd: CWD, lastActive: 9000 },
  };
  withWorld({ sessions: two, lines: userWithLoop(LOOP_B) + "\n" }, (m) => {
    const r = m.loopBlock({ agent: "mine" });
    assert.equal(r.state, "found");
    assert.equal(r.session.sdkSessionId, "sess-1");
  });
});

test("THE TRANSCRIPT PATH IS A SLUG, NOT A JOIN — the cwd's slashes become dashes, so building it with path.join would look right and resolve to nothing", () => {
  const m = load();
  assert.equal(
    m.transcriptPath("/a/b/c", "sid"),
    path.join(process.env.CLAUDE_PROJECTS_DIR || path.join(os.homedir(), ".claude", "projects"), "-a-b-c", "sid.jsonl")
  );
});

test("THE DOOR WRITES NOTHING — it is a reader over somebody else's file, and the file is byte-identical afterwards", () => {
  withWorld({ sessions: SESSIONS, lines: userWithLoop(LOOP_B) + "\n" }, (m) => {
    const f = path.join(process.env.CLAUDE_PROJECTS_DIR, SLUG, "sess-1.jsonl");
    const before = fs.readFileSync(f);
    m.loopBlock({ agent: "mine" });
    m.loopBlock({});
    assert.ok(before.equals(fs.readFileSync(f)));
    assert.deepEqual(fs.readdirSync(path.join(process.env.CLAUDE_PROJECTS_DIR, SLUG)), ["sess-1.jsonl"]);
  });
});

test("ASKED WITH NO AGENT it answers for the most recently active session rather than refusing — which is what a surface wants before a selection exists", () => {
  withWorld({ sessions: SESSIONS, lines: userWithLoop(LOOP_B) + "\n" }, (m) => {
    const r = m.loopBlock({});
    assert.equal(r.state, "found");
    assert.equal(r.agent, null, "and it says that it was not asked about anybody in particular");
  });
});

test("THE PROVENANCE RIDES THE ANSWER — a window claiming to show the literal block should be able to say what it read, rather than being taken on its word", () => {
  withWorld({ sessions: SESSIONS, lines: userWithLoop(LOOP_B) + "\n" }, (m) => {
    const r = m.loopBlock({ agent: "mine" });
    assert.match(r.via, /CLI transcript/);
    assert.match(r.via, /G-120/, "and it names the gap asking for a first-class path");
    assert.ok(r.sources.transcript, "and the exact file");
  });
});

test("A SESSION SELECTOR IS SHARPER THAN AN AGENT ONE — the drawer is about one conversation, and an agent whose slot and projectCode differ makes a slot ask answer the wrong row or none", () => {
  const two = {
    "mine:sess-1": { agentId: "mine", projectCode: "not-mine", sessionId: "sess-1", sdkSessionId: "sess-1", cwd: CWD, lastActive: 1000 },
    "mine:sess-2": { agentId: "mine", projectCode: "not-mine", sessionId: "sess-2", sdkSessionId: "sess-2", cwd: CWD, lastActive: 9000 },
  };
  withWorld({ sessions: two, lines: userWithLoop(LOOP_B) + "\n" }, (m) => {
    // Only sess-1 has a transcript on disk in this world, and sess-2 is the NEWER record.
    // Asked by AGENT, the newest session wins — correct behaviour, and precisely not what a drawer
    // watching sess-1 wants: it looks for a file that is not there.
    const byAgent = m.loopBlock({ agent: "mine" });
    assert.equal(byAgent.session.sdkSessionId, "sess-2");
    assert.equal(byAgent.state, "no-transcript");
    assert.ok(byAgent.sources.transcript.endsWith("sess-2.jsonl"));
    // Asked by SESSION, the conversation decides, and it lands on its own file.
    const bySession = m.loopBlock({ session: "sess-1" });
    assert.equal(bySession.state, "found");
    assert.equal(bySession.block.text, LOOP_B);
    assert.ok(bySession.sources.transcript.endsWith("sess-1.jsonl"));
  });
});

test("A SESSION ID THAT NAMES NOTHING SAYS SO IN THE CONVERSATION'S WORDS, not the agent's — the two asks fail differently and a reader should be told which one missed", () => {
  withWorld({ sessions: SESSIONS, lines: userWithLoop(LOOP_B) + "\n" }, (m) => {
    const r = m.loopBlock({ session: "a-conversation-that-does-not-exist" });
    assert.equal(r.state, "no-session");
    assert.match(r.why, /no session record carries this conversation id/);
    assert.equal(r.asked, "a-conversation-that-does-not-exist", "and it echoes what it was asked");
    // while the agent ask fails with its own sentence
    assert.match(m.loopBlock({ agent: "nobody" }).why, /no session record names this agent/);
  });
});

test("BOTH IDS A SESSION CARRIES ARE MATCHED — a resumed conversation's sdkSessionId and sessionId are not always the same string", () => {
  const resumed = {
    "mine:room": { agentId: "mine", sessionId: "room-key", sdkSessionId: "sess-1", cwd: CWD, lastActive: 1 },
  };
  withWorld({ sessions: resumed, lines: userWithLoop(LOOP_B) + "\n" }, (m) => {
    assert.equal(m.loopBlock({ session: "room-key" }).state, "found", "found by the session key");
    assert.equal(m.loopBlock({ session: "sess-1" }).state, "found", "and by the sdk id");
  });
});
