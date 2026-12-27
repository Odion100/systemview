// THE COMPOSED LOOP-CONTEXT BLOCK, READ-ONLY — RFC-097 slice 4's data door, and the fourth reader
// in this folder alongside `conceptRegistry.js`, `documentsRegistry.js` and `loadedRows.js`. Same
// contract as all three: the shell owns the records, the hub only ever ASKS, and nothing here
// writes.
//
// WHAT THIS ANSWERS, and why it is not the thing already on screen. autobot composes TWO standing
// blocks into every user message (`sessions.cjs:4087-4107`):
//
//   1. the every-turn SHELF — subscribed notes, wrapped in `<injected-context moment="every-turn">`.
//      Already emitted as `context.injected` and already drawn as an openable receipt in the chat.
//   2. the LOOP-CONTEXT block — `loopContext.cjs:current()`: held concepts, skill notes, the
//      objective reminder, domain context, composed per turn for a run that declared it. **Emitted
//      nowhere. Recorded in no autobot file.**
//
// RFC-097's `c-the-drawer-is-the-literal-block` is about the SECOND one, and `d2` is explicit that
// he watches the LITERAL block rather than a dashboard rendered beside it. So this door's whole job
// is to find the exact characters the agent received, and the one place they survive is the CLI's
// own transcript.
//
// THIS IS THE SAME FILE THAT ANSWERED G-119, AND THAT IS THE LESSON. Twice in one night a thing
// looked unreachable because the first place I looked did not have it, and twice the transcript
// held it verbatim: the compaction's token counts, and now this. The transcript is the record of
// last resort — everything sent to the model is in it, by construction — so "no record carries
// this" is a claim that cannot be made until it has been read.
//
// RECOMPOSITION IS REFUSED, and not because it is hard. Three of `current()`'s four parts are
// reproducible from files this hub already opens (the held set, the skill notes, the objective
// reminder); the fourth is a 15-second-TTL in-process cache, so a fresh composition answers *what
// the block would say if this turn happened now* rather than *what the agent received*. For a
// surface whose contract is the exact characters, recomposition is ruled out by the requirement
// and not by the difficulty — and a second implementation of one rule is what `d2` forbids.
//
// AND THE SHELL'S OWN READER OF THIS FILE THROWS THE BLOCK AWAY. `transcriptMessages`
// (`sessions.cjs:4515`) drops any text block starting with `<`, which the loop block does by
// construction — so `agent:transcript` cannot be used for this and a door of our own is the honest
// answer rather than a workaround. Filed as autobot G-120 so the first-class path can exist.
//
// ── G-120 CAME BACK RESOLVED, AND THIS DOOR IS NOW THE FALLBACK ──────────────────────────────────
//
// autobot announces it: `sessions.cjs:4176` emits `{kind: "context.injected", moment:
// "loop-context", chars, text}` carrying the exact characters handed over, readable off the live
// stream AND out of `history()`. That is the first-class path this header asked for, and the seam
// above (`src/organisms/AgentChat/contextDrawer.js`) reads it FIRST. What stays here is the half an
// event cannot answer: a session whose turns happened BEFORE the fix armed, which is every session
// recorded until the shell next restarts.
//
// THE EVENT IS ALSO THE STRONGER READ, measured rather than assumed. This session's own transcript
// is 3,001,197,756 bytes — a 4MB tail is 0.14% of it, and the door honestly answers `none-in-tail`
// on a conversation that certainly had blocks. An announced event has no tail.
//
// AND A PREFIX PROBE WAS WRONG HERE, which autobot caught by reading their own composer rather than
// my claim. `current()` returns `[entry.block, notes, held, reminder].filter(Boolean).join("\n")`
// (`loopContext.cjs:388`) — three of those four open `<loop-context`, and `reminder` opens
// `<run-objective` and sits LAST. So on a turn where a run reminds and nothing else contributes,
// the composed block does not start with `<loop-context` at all and a single-opener probe reports a
// FALSE ABSENCE. Both openers are matched below. The lesson is the same one this file already
// carried, turned on itself: an absence declared from one shape is an absence declared from one
// place.
const fs = require("fs");
const path = require("path");
const os = require("os");

const SESSIONS = () =>
  process.env.AUTOBOT_SESSIONS || path.join(os.homedir(), ".autobot", "sessions.json");
// Overridable for tests only, exactly as the sibling doors do it — a test that fell through to the
// real ~/.claude would pass or fail on whatever this machine happened to be saying.
const PROJECTS_DIR = () =>
  process.env.CLAUDE_PROJECTS_DIR || path.join(os.homedir(), ".claude", "projects");

// THE OPENERS autobot's composer writes — BOTH of them, and the second is why this is a list.
// `loopContext.cjs:388` joins four parts and the LAST one (`reminder`) opens `<run-objective`, so a
// turn where only a run reminds composes a standing block that never says `loop-context` anywhere.
// Matched as a PREFIX on the content block's own text rather than by a regex over the whole
// transcript: these characters appear inside quoted prose all over a conversation, and a block is
// identified by what it IS, not by what mentions it.
// `<relevant-concepts` joined them 2026-12-26 (his rename: the held-set and collection blocks are
// moment-delivered relevant concepts, not a looped context — the tag now says what the block IS;
// `domain` and `skill` blocks still loop per turn and keep the old tag).
const LOOP_OPENERS = ["<loop-context", "<relevant-concepts", "<run-objective"];

// TAIL-READ, because these files reach gigabytes. 4MB is what autobot's own transcript reader uses
// and it holds far more turns than any drawer shows. A block older than the tail is reported as
// not-found rather than guessed at.
const TAIL_BYTES = 4 * 1024 * 1024;

/**
 * The session record for an agent SLOT — `{cwd, sdkSessionId}` is the whole address of its
 * transcript, and autobot persists both (`saveStore`, sessions.cjs).
 *
 * The NEWEST record wins when a slot has more than one: `lastActive` is what autobot itself sorts
 * by, and a slot that has been resumed carries both the old key and the new one.
 */
function sessionFor(agent, session) {
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(SESSIONS(), "utf8"));
  } catch (e) {
    return { session: null, reachable: !!(e && e.code === "ENOENT"), absent: !!(e && e.code === "ENOENT") };
  }
  const rows = Object.entries(raw && typeof raw === "object" ? raw : {})
    .map(([key, v]) => ({ key, ...(v && typeof v === "object" ? v : {}) }))
    .filter((r) => r.cwd && r.sdkSessionId)
    // A SESSION SELECTOR IS SHARPER THAN AN AGENT ONE AND IS CHECKED FIRST. The drawer is about the
    // conversation he is talking to, not about the agent in general — and an agent whose slot and
    // projectCode differ is a real case (autobot G-56 is exactly that), so asking by slot from a
    // surface that only holds a session id would quietly answer about the wrong row or none at all.
    // Matched against BOTH ids a session carries, because a resumed conversation's sdkSessionId and
    // sessionId are not always the same string.
    .filter((r) => !session || String(r.sessionId || "") === session || String(r.sdkSessionId || "") === session)
    .filter((r) => !agent || String(r.agentId || "") === agent)
    .sort((a, b) => (Number(b.lastActive) || 0) - (Number(a.lastActive) || 0));
  return { session: rows[0] || null, reachable: true, absent: false };
}

/**
 * The transcript path for a session. autobot's own rule, and it is a SLUG rather than a join: the
 * cwd's slashes become dashes (`sessions.cjs:4487`), which is why this cannot be built with
 * path.join and must not be.
 */
const transcriptPath = (cwd, sdkSessionId) =>
  path.join(PROJECTS_DIR(), String(cwd).replace(/\//g, "-"), `${sdkSessionId}.jsonl`);

/**
 * The newest loop-context block in a transcript, verbatim.
 *
 * Returns `{ text, at, type, source }` or `null`. `type`/`source` are read off the block's OWN
 * opening tag — `<loop-context type="skill" source="skill:planning">` — because which run put the
 * agent in this mode is part of what a reader came to find out, and parsing two attributes off a
 * line is not a translation of the block's contents.
 */
function newestLoopBlock(file) {
  let fd;
  let size;
  try {
    fd = fs.openSync(file, "r");
    size = fs.fstatSync(fd).size;
  } catch (e) {
    return { block: null, reachable: !!(e && e.code === "ENOENT"), absent: !!(e && e.code === "ENOENT"), bytes: 0 };
  }
  const want = Math.min(size, TAIL_BYTES);
  const buf = Buffer.alloc(want);
  try {
    fs.readSync(fd, buf, 0, want, size - want);
  } finally {
    fs.closeSync(fd);
  }
  let lines = buf.toString("utf8").split("\n");
  // The first line of a tail is a PARTIAL record and parsing it would throw or, worse, half-parse.
  const partial = want < size;
  if (partial) lines = lines.slice(1);

  let found = null;
  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    // Cheap prefilter before the parse: a transcript line is large and most of them are assistant
    // text or tool results, so parsing every one to find the few user messages is real cost.
    if (!LOOP_OPENERS.some((o) => t.indexOf(o) !== -1)) continue;
    let rec;
    try {
      rec = JSON.parse(t);
    } catch {
      continue; // one torn line is not a torn transcript
    }
    // A SUBAGENT'S RECORDS LIVE IN THE SAME FILE and its loop context is not this agent's. autobot
    // skips `isSidechain` for the same reason in its own reader, and the cost of not doing it is a
    // drawer showing a subagent's standing block as the session's.
    if (rec.isSidechain) continue;
    if (rec.type !== "user") continue;
    const content = rec.message && rec.message.content;
    if (!Array.isArray(content)) continue;
    for (const b of content) {
      if (!b || b.type !== "text" || typeof b.text !== "string") continue;
      if (!LOOP_OPENERS.some((o) => b.text.startsWith(o))) continue;
      const open = b.text.slice(0, b.text.indexOf(">") + 1);
      const attr = (name) => {
        const m = new RegExp(`${name}="([^"]*)"`).exec(open);
        return m ? m[1] : null;
      };
      // Keep walking — the newest one wins, and the file is append-ordered so the LAST match is it.
      found = {
        text: b.text,
        chars: b.text.length,
        at: Date.parse(rec.timestamp) || null,
        type: attr("type"),
        // `<relevant-concepts run="skill:x">` names its run with `run=` where the older tags say
        // `source=` — same fact, read off whichever attribute the opener carries. Never invented:
        // a tag with neither stays null.
        source: attr("source") || attr("run"),
      };
    }
  }
  // WHETHER THE WHOLE FILE WAS READ RIDES THE ANSWER, and it is not a detail. Measured on a live
  // transcript 2026-12-25: 2.85 GB, of which a 4MB tail is 0.14% — so "no block in the tail" and
  // "no block in this conversation" are wildly different claims, and reporting the first as the
  // second is the surface testifying about 99.86% of a file it never opened.
  return { block: found, reachable: true, absent: false, bytes: want, whole: !partial, size };
}

/**
 * The loop-context block the given agent is running on — `{ agent }`.
 *
 * EVERY ABSENCE IS ITS OWN ANSWER, because they mean completely different things and a surface that
 * renders them identically is lying about at least one:
 *
 *   `no-session`      — no record in sessions.json for this slot. The hub cannot even find a
 *                       transcript to read, which is a fact about the agent, not about its context.
 *   `no-transcript`   — the record exists and the file does not. A session that never ran.
 *   `none`            — the transcript was READ and holds no loop-context block. This is the common
 *                       and correct answer: the block rides only while an open run DECLARES the
 *                       mode, so an agent with no such run genuinely receives none.
 *   `unreadable`      — something answered with an error. Never the same as `none`.
 *   `found`           — the characters, verbatim.
 *
 * `none` is the one that would otherwise be misread as a fault. It is said in those words.
 */
function loopBlock({ agent, session } = {}) {
  const slot = String(agent || "").trim() || null;
  const sid = String(session || "").trim() || null;
  const s = sessionFor(slot, sid);

  if (!s.reachable) {
    return { agent: slot, session: sid, state: "unreadable", block: null, why: "the session store could not be read", sources: { sessions: SESSIONS() } };
  }
  if (!s.session) {
    return {
      agent: slot,
      asked: sid,
      state: "no-session",
      block: null,
      why: s.absent
        ? "no session store on this machine yet"
        : sid
          ? "no session record carries this conversation id — nothing to read a transcript for"
          : "no session record names this agent — nothing to read a transcript for",
      sources: { sessions: SESSIONS() },
    };
  }

  const file = transcriptPath(s.session.cwd, s.session.sdkSessionId);
  const r = newestLoopBlock(file);
  if (!r.reachable) {
    return { agent: slot, state: "unreadable", block: null, why: "the transcript could not be read", session: s.session, sources: { sessions: SESSIONS(), transcript: file } };
  }
  if (r.absent) {
    return { agent: slot, state: "no-transcript", block: null, why: "the session is recorded and its transcript is not on disk", session: s.session, sources: { sessions: SESSIONS(), transcript: file } };
  }
  if (!r.block) {
    // TWO ANSWERS, NOT ONE. Only a transcript read END TO END can say a conversation carries no
    // loop block; a tail can only say it is not in the tail.
    return {
      agent: slot,
      state: r.whole ? "none" : "none-in-tail",
      block: null,
      why: r.whole
        // SAID IN WORDS, because this is the answer most likely to be read as a breakage. It is not.
        ? "the whole transcript was read and carries no loop-context block — the block rides only while an open run declares the mode, so an agent with no such run receives none"
        : `no loop-context block in the last ${r.bytes} bytes of a ${r.size}-byte transcript — this is NOT a statement that the conversation has none, and an older block is not reachable from a tail`,
      session: s.session,
      sources: { sessions: SESSIONS(), transcript: file, tailBytes: r.bytes, size: r.size, whole: r.whole },
    };
  }

  return {
    agent: slot,
    state: "found",
    block: r.block,
    session: { sessionId: s.session.sessionId, sdkSessionId: s.session.sdkSessionId, cwd: s.session.cwd, projectCode: s.session.projectCode },
    sources: { sessions: SESSIONS(), transcript: file, tailBytes: r.bytes, size: r.size, whole: r.whole },
    // WHERE THESE CHARACTERS CAME FROM, on the answer rather than in a comment — a surface claiming
    // to show the literal block should be able to say what it read, and a reader should not have to
    // take the window's word for the provenance.
    // CORRECTED 2026-12-25, caught by a blind pass over this claim's own marks. This string said
    // "autobot emits it nowhere (G-120)" and it is RENDERED ON SCREEN as the provenance of the
    // layer — under a claim whose note says the provenance is not taken on the window's word. G-120
    // came back resolved; the companion string in the window's seam was corrected and this one was
    // not, so the surface was testifying to an absence that had been closed.
    via: "the CLI transcript — the fallback road. The composed block is now ANNOUNCED as its own event (autobot G-120, resolved), and the window reads that first; this door answers for turns recorded before that armed.",
  };
}

module.exports = { loopBlock, newestLoopBlock, sessionFor, transcriptPath, LOOP_OPENERS, TAIL_BYTES };
