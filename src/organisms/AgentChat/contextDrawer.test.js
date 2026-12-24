import { standingBlock, standingCount, priorStandingBlock, STANDING_MOMENT, LOOP_MOMENT, loopBlockFromEvents } from "./contextDrawer";

// RFC-097 slice 4's seam. The drawer shows the block the agent is running on NOW, and the only way
// that can be wrong while still rendering is by picking the wrong injection: a moment that arrived
// once rather than standing, an older composition because a timestamp tied, or a torn empty row
// reported as "the agent runs on nothing". Each of those is a check here.

const inj = (moment, text, over = {}) => ({ kind: "context.injected", moment, text, chars: text.length, ts: 1000, ...over });

test("THE STANDING BLOCK IS THE NEWEST every-turn INJECTION — the one that is rebuilt and re-delivered on every turn, which is what makes it current by construction", () => {
  const events = [inj("every-turn", "first"), { kind: "assistant.text" }, inj("every-turn", "second")];
  expect(standingBlock(events).text).toBe("second");
  expect(standingBlock(events).moment).toBe(STANDING_MOMENT);
});

test("A MOMENT THAT ARRIVED ONCE IS NOT THE LOOP CONTEXT — a post-compaction note is a different layer wearing the same event shape", () => {
  const events = [inj("every-turn", "the composition"), inj("post-compaction", "a note a past self shelved")];
  // the newest injection of ANY moment is the post-compaction one; the newest STANDING one is not
  expect(standingBlock(events).text).toBe("the composition");
  expect(standingCount(events)).toBe(1);
});

test("session-start is also not standing — it composed once and the drawer must not call it what the agent runs on now", () => {
  const events = [inj("session-start", "presence")];
  expect(standingBlock(events)).toBeNull();
});

test("POSITION DECIDES, NOT `ts` — a compaction boundary and the injection after it land in the same millisecond, so sorting by time can pick the older composition", () => {
  const events = [inj("every-turn", "older", { ts: 5000 }), inj("every-turn", "newer", { ts: 5000 })];
  expect(standingBlock(events).text).toBe("newer");
});

test("NO STANDING INJECTION IS `null`, NEVER AN EMPTY BLOCK — a session composes nothing until its first turn, and `text: \"\"` would read as a composition that exists and says nothing", () => {
  expect(standingBlock([])).toBeNull();
  expect(standingBlock([{ kind: "user.prompt", text: "hello" }])).toBeNull();
  expect(standingBlock(null)).toBeNull();
  expect(standingBlock(undefined)).toBeNull();
});

test("A TORN EMPTY ROW DOES NOT BECOME THE ANSWER — the search keeps going and finds the last composition that really happened", () => {
  const events = [inj("every-turn", "the real one"), inj("every-turn", "")];
  expect(standingBlock(events).text).toBe("the real one");
  // and it is not counted as a composition either
  expect(standingCount(events)).toBe(1);
});

test("`chars` IS THE EMITTER'S COUNT, kept even when it disagrees with the text — the disagreement means something was clipped between the agent and this window, which is a fact worth being able to see", () => {
  const events = [inj("every-turn", "short", { chars: 9999 })];
  expect(standingBlock(events).chars).toBe(9999);
  expect(standingBlock(events).text).toBe("short");
});

test("a missing `chars` falls back to the text's own length rather than reporting zero characters of a block that plainly has some", () => {
  const events = [{ kind: "context.injected", moment: "every-turn", text: "abcd", ts: 1 }];
  expect(standingBlock(events).chars).toBe(4);
});

test("THE PRIOR COMPOSITION IS AVAILABLE, and `null` when there has only ever been one — which is NOT the same as two identical ones", () => {
  const one = [inj("every-turn", "only")];
  expect(priorStandingBlock(one)).toBeNull();

  const two = [inj("every-turn", "older"), inj("every-turn", "newer")];
  expect(priorStandingBlock(two).text).toBe("older");

  const same = [inj("every-turn", "identical"), inj("every-turn", "identical")];
  expect(priorStandingBlock(same).text).toBe("identical");
  expect(standingBlock(same).text).toBe("identical");
  // two identical compositions are two compositions — a reader asking "has it changed" gets an
  // answer, where `null` would have been "there is nothing to compare".
  expect(standingCount(same)).toBe(2);
});

test("the count skips non-standing moments and torn rows, so a variation reading change knows whether there is any history to read", () => {
  const events = [
    inj("every-turn", "a"),
    inj("post-compaction", "note"),
    inj("every-turn", ""),
    inj("every-turn", "b"),
    { kind: "tool.call" },
  ];
  expect(standingCount(events)).toBe(2);
  expect(standingCount([])).toBe(0);
  expect(standingCount(null)).toBe(0);
});

// ── THE SECOND LAYER, ANNOUNCED AT LAST (autobot G-120 resolved) ─────────────────────────────────
//
// The two standing layers share one event KIND and are told apart only by `moment`. That is the
// whole reason this file exists — its header records me reading a name match as an identity match —
// so the checks here are about the two never being mistaken for each other, in either direction.

const LOOP_TEXT = '<loop-context type="skill" source="skill:planning">\nhold the claim\n</loop-context>';

test("THE ANNOUNCED LOOP BLOCK IS SELECTED BY MOMENT, NOT BY SHAPE — and the shelf sitting beside it in the same feed is not a candidate", () => {
  const events = [inj("every-turn", "the shelf"), inj(LOOP_MOMENT, LOOP_TEXT)];
  expect(loopBlockFromEvents(events).block.text).toBe(LOOP_TEXT);
  expect(standingBlock(events).text).toBe("the shelf");
});

test("NEITHER SELECTOR EVER ANSWERS WITH THE OTHER'S LAYER — the failure this file was written to record, now a guard in both directions", () => {
  expect(loopBlockFromEvents([inj("every-turn", "the shelf")])).toBeNull();
  expect(standingBlock([inj(LOOP_MOMENT, LOOP_TEXT)])).toBeNull();
  expect(LOOP_MOMENT).not.toBe(STANDING_MOMENT);
});

test("`type=` AND `source=` ARE READ OFF THE BLOCK'S OWN OPENING TAG, so the event road and the transcript road cannot disagree about what a block says about itself", () => {
  const r = loopBlockFromEvents([inj(LOOP_MOMENT, LOOP_TEXT)]);
  expect(r.block.type).toBe("skill");
  expect(r.block.source).toBe("skill:planning");
  expect(r.state).toBe("found");
});

test("`<run-objective>` CARRIES A source AND NO type, AND THE ASYMMETRY IS REPORTED RATHER THAN SMOOTHED — inventing `type: \"objective\"` would be the surface testifying", () => {
  const objective = '<run-objective source="skill:rfc-execution" progress="16/24">\nYou are on: walk the claims\n</run-objective>';
  const r = loopBlockFromEvents([inj(LOOP_MOMENT, objective)]);
  expect(r.block.source).toBe("skill:rfc-execution");
  expect(r.block.type).toBeNull();
  expect(r.block.text).toBe(objective);
});

test("NEWEST BY POSITION, NOT BY ts — a replayed transcript ties timestamps to the millisecond, and position is the order the agent actually received them in", () => {
  const events = [inj(LOOP_MOMENT, "older", { ts: 9 }), inj(LOOP_MOMENT, "newer", { ts: 9 })];
  expect(loopBlockFromEvents(events).block.text).toBe("newer");
});

test("NO ANNOUNCEMENT RETURNS null, NEVER an empty found — the caller must be able to fall through to the door, and a `state: none` here would stop it", () => {
  expect(loopBlockFromEvents([])).toBeNull();
  expect(loopBlockFromEvents(null)).toBeNull();
  expect(loopBlockFromEvents([inj(LOOP_MOMENT, "")])).toBeNull();
});

test("THE EMITTER'S OWN CHAR COUNT IS PREFERRED, so a disagreement with text.length stays visible as the clipping it would be", () => {
  const r = loopBlockFromEvents([inj(LOOP_MOMENT, LOOP_TEXT, { chars: 99999 })]);
  expect(r.block.chars).toBe(99999);
});
