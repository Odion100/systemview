// THE STANDING EVERY-TURN BLOCK — RFC-097 slice 4's seam, kept here as a pure function so the
// thing that decides WHICH block is standing is testable away from an eight-thousand-line render.
//
// READ THE NEXT PARAGRAPH BEFORE USING THIS. An earlier version of this file claimed it selects the
// composed LOOP-CONTEXT block. It does not, and the mistake is worth leaving written down because
// it was a NAME MATCH read as an IDENTITY MATCH — the event is called `context.injected` with
// `moment: "every-turn"`, the loop context is also standing on every turn, and those are two
// different artifacts that happen to share an adjective.
//
// THERE ARE TWO STANDING BLOCKS ON EVERY TURN, and autobot sends both in one user message
// (`sessions.cjs:4087-4107`):
//
//   1. THE EVERY-TURN SHELF — `context.injectedFor(identity, "every-turn", …)`, the subscribed
//      notes. Its text opens with the literal `<injected-context moment="every-turn"` wrapper, and
//      it IS emitted as `context.injected` and already drawn as an openable receipt in the
//      scrollback (`Feed.js`'s InjectedRow). **THIS is what this file selects.**
//   2. THE LOOP-CONTEXT BLOCK — `loopContext.cjs:current()`: held concepts, skill notes, the
//      objective reminder, domain context, composed per turn for a run that declared it. It is sent
//      to the model and **emitted nowhere and recorded nowhere**, so no window can read it. Filed
//      as autobot G-120.
//
// So this seam answers a REAL question honestly — *what standing context did the agent receive this
// turn, verbatim* — and it answers only half of what slice 4 asked for. The surface above it is
// required to name which half, because a drawer that shows the shelf under the words "loop context"
// is precisely the translation `d2` forbids, with the added injury of being a different layer.
//
// AND THE SELECTION ITSELF IS STILL THE SLICE. A receipt answers *what was delivered then*, in
// chronological position, N turns up. The drawer answers *what is standing NOW*. Those are different
// questions about the same artifact, and the second has no surface until the latest one can be
// reached without scrolling.
//
// `every-turn` AND NOTHING ELSE. The feed carries injections at several moments — `session-start`,
// `post-compaction`, a hook's pointer — and each of those arrived ONCE. Only the every-turn shelf is
// STANDING: rebuilt and re-delivered on every single turn, so the newest one is by construction
// what the agent is carrying right now. Taking the newest injection of ANY moment would put a
// post-compaction note in the drawer and call it standing context, which is the same class of error
// as the one this header exists to record.

// ── G-120 IS RESOLVED, AND THE PARAGRAPH ABOVE IS NOW HISTORY RATHER THAN STATE ──────────────────
//
// It is left standing because the mistake it records (a name match read as an identity match) is
// still the mistake, and because a reader who only meets the correction cannot see what was wrong.
// What has CHANGED is the second bullet: autobot now announces the loop-context block as its own
// moment — `sessions.cjs:4176` emits `{kind: "context.injected", moment: "loop-context", chars,
// text}`, carrying the exact characters handed over, readable off the live stream and out of
// `history()` so a closed session answers too.
//
// So there are now TWO roads to the literal block and they are not equal:
//
//   THE EVENT (`loopBlockFromEvents`, below) — identity, not a prefix; no tail; covers sessions that
//   closed hours ago. **Primary.**
//   THE TRANSCRIPT DOOR (`api/loopBlock.js`) — the only road for turns that happened BEFORE the fix
//   armed, which is every turn recorded until the shell next restarts. **Fallback, and still owed.**
//
// WHY THE EVENT IS NOT MERELY TIDIER: this session's own transcript is 3,001,197,756 bytes, of which
// the door's 4MB tail is 0.14%. It answers `none-in-tail` — honestly, and uselessly — on a
// conversation that certainly carried blocks. An announced event has no tail to fall out of.
//
// AND autobot DELIBERATELY DID NOT REUSE `every-turn` WITH A `source=`, which is the same
// distinction this header was written to record: both layers stand on every turn, so one moment
// spanning the two would make them indistinguishable to the only reader that needs them apart.

/** The moment autobot announces the composed loop-context block under. */
export const LOOP_MOMENT = "loop-context";

/**
 * Was the loop-context half missing, by address, so a surface can state the absence.
 *
 * KEPT AND RE-WORDED rather than deleted: three variations import it to render the absence, and a
 * session recorded before the fix armed still genuinely has no event. What it must NOT say any more
 * is that the block is emitted nowhere — that was true when it was written and is false now.
 */
export const LOOP_BLOCK_ABSENT =
  "this session carries no announced loop-context block — autobot G-120 is resolved, so the moment exists; a conversation whose turns predate the shell restart that armed it has none to announce";

/**
 * The newest ANNOUNCED loop-context block in the feed, in the door's own answer shape so a surface
 * cannot tell which road it came by — `{ state, block: {text, chars, at, type, source}, via }`.
 *
 * Returns `null` when the feed carries no such event, which the caller must NOT render as
 * `state: "none"`: the feed not having one is a different fact from the records not having one, and
 * the fallback door is what distinguishes them.
 */
export const loopBlockFromEvents = (events) => {
  if (!Array.isArray(events)) return null;
  // NEWEST FIRST BY POSITION, for the same reason the shelf selector uses position: the feed is
  // append-ordered and a replayed transcript can tie timestamps to the millisecond.
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (!e || e.kind !== "context.injected") continue;
    if (String(e.moment || "") !== LOOP_MOMENT) continue;
    const text = typeof e.text === "string" ? e.text : "";
    if (!text) continue;
    // `type=` and `source=` are read off the block's OWN opening tag, exactly as the door reads them,
    // so the two roads cannot disagree about what a block says about itself. `<run-objective>`
    // carries a `source=` and no `type=`, and that asymmetry is reported rather than smoothed.
    const open = text.slice(0, text.indexOf(">") + 1);
    const attr = (name) => {
      const m = new RegExp(`${name}="([^"]*)"`).exec(open);
      return m ? m[1] : null;
    };
    return {
      state: "found",
      block: {
        text,
        // The EMITTER'S count, preferred over `text.length` for the same reason the shelf prefers
        // it: a disagreement between them means the text was clipped between the agent and here,
        // and that is a fact worth being able to see.
        chars: Number(e.chars) || text.length,
        at: Number(e.ts) || null,
        type: attr("type"),
        source: attr("source"),
      },
      via: "the session's own announcement",
      why: null,
    };
  }
  return null;
};

/** The moment whose injections are standing rather than historical. */
export const STANDING_MOMENT = "every-turn";

/**
 * The every-turn SHELF the agent is carrying right now — the newest `every-turn` injection in the
 * feed. Not the loop-context block; see the header, and `LOOP_BLOCK_ABSENT`.
 *
 * Returns `{ text, moment, chars, ts }`, or `null` when the feed carries no standing injection.
 *
 * `null` IS A REAL AND COMMON ANSWER, not a failure: a session composes nothing until its first
 * turn, and an agent whose run carries no held concepts and no objective reminder legitimately has
 * no every-turn block at all. The surface is required to tell those apart from "the drawer was not
 * told", which is why this returns null rather than an empty-stringed object — an object with
 * `text: ""` would render as a composition that exists and says nothing.
 */
export const standingBlock = (events) => {
  if (!Array.isArray(events)) return null;
  // NEWEST FIRST, BY POSITION RATHER THAN BY `ts`. The feed is append-ordered and a replayed
  // transcript can carry rows whose timestamps tie to the millisecond (a compaction boundary and
  // the injection that follows it land in the same tick). Position is the order the agent actually
  // received them in, and that is the thing being asked about.
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (!e || e.kind !== "context.injected") continue;
    if (String(e.moment || "") !== STANDING_MOMENT) continue;
    // A row with no text is NOT the standing block. The emitter only sends this event when it
    // found a block, so an empty one means the record is torn — and keeping the search going finds
    // the last composition that really happened instead of reporting the agent runs on nothing.
    const text = typeof e.text === "string" ? e.text : "";
    if (!text) continue;
    return {
      text,
      moment: STANDING_MOMENT,
      // `chars` is the EMITTER'S count and is preferred over `text.length`, because a disagreement
      // between them is a fact worth being able to see: it means the text was clipped somewhere
      // between the agent and this window.
      chars: Number(e.chars) || text.length,
      ts: Number(e.ts) || null,
    };
  }
  return null;
};

/**
 * How many standing compositions the feed has seen — the drawer's "now" has a history, and a
 * variation that wants to show change needs to know whether there is any.
 */
export const standingCount = (events) =>
  !Array.isArray(events)
    ? 0
    : events.filter(
        (e) => e && e.kind === "context.injected" && String(e.moment || "") === STANDING_MOMENT && e.text
      ).length;

/**
 * The previous standing composition, for a variation that reads change rather than state.
 * `null` when there has only ever been one — which is not the same as the two being identical.
 */
export const priorStandingBlock = (events) => {
  if (!Array.isArray(events)) return null;
  let seen = 0;
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (!e || e.kind !== "context.injected") continue;
    if (String(e.moment || "") !== STANDING_MOMENT) continue;
    if (!e.text) continue;
    seen += 1;
    if (seen === 2) {
      return { text: e.text, moment: STANDING_MOMENT, chars: Number(e.chars) || e.text.length, ts: Number(e.ts) || null };
    }
  }
  return null;
};
