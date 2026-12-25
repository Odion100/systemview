// THE THREE-WAY MERGE FOR COMMENT SIDECARS — G-129 step 6c.
//
// Two surfaces write a whole sidecar back from a buffer they loaded on mount: `useComments`
// (block/document threads, a map of `threadId → [reply]`) and `useCodeComments` (code threads, a
// list of `{id, from, to, replies}`). Both are surfaces he types into while an agent can be writing
// the same file through the MCP `comments` door, and both DELETE BY OMISSION — `removeReply` drops a
// reply by index and `save([])` takes the file with it. That combination is why neither a refusal nor
// a blind carry-everything is the right repair, which is the lesson Board.js already paid for:
//
//   · REFUSE  → he is mid-reply. A conflict banner on a keystroke is the wrong instrument.
//   · CARRY ALL → a reply he just deleted comes straight back, because omission IS the delete.
//
// So the same three cases the board decides, decided by a SEEN SET rather than guessed:
//   · on disk AND held here       → his, replies merged
//   · on disk, NOT held, SEEN     → deliberately removed. Honour it
//   · on disk, NOT held, NOT SEEN → somebody wrote it after the read. Carry it
//
// THE SET IS FLAT AND STRING-KEYED ON PURPOSE — `t:<threadId>` for a thread and
// `r:<threadId>|<ts>|<text>` for a reply, in one Set. It is serialisable, it makes all three cases a
// membership test, and it does not need the shape of either sidecar. Reply identity is the stamp AND
// the text (the board's key), because two writers can mint the same millisecond and because an
// identical re-reply is the same reply for merging purposes.
const rk = (threadId, r) => `r:${threadId}|${(r && r.ts) || 0}|${(r && r.text) || ""}`;
const tk = (threadId) => `t:${threadId}`;

// WHAT THIS SURFACE HAS SEEN — call it after every successful read and after every write, exactly as
// Board.js refreshes `seenTs`. Skipping the post-write refresh is the bug wearing the fix's clothes:
// the next save re-classifies what he just deleted as an arrival and carries it back, so the deletion
// survives precisely one keystroke.
export const seenOfMap = (threads = {}) => {
  const s = new Set();
  Object.entries(threads || {}).forEach(([id, list]) => {
    s.add(tk(id));
    (Array.isArray(list) ? list : []).forEach((r) => s.add(rk(id, r)));
  });
  return s;
};

export const seenOfList = (threads = []) => {
  const s = new Set();
  (Array.isArray(threads) ? threads : []).forEach((t) => {
    if (!t || t.id == null) return;
    s.add(tk(t.id));
    (Array.isArray(t.replies) ? t.replies : []).forEach((r) => s.add(rk(t.id, r)));
  });
  return s;
};

// ONE THREAD'S REPLIES. Held order is preserved and arrivals are sorted in BY STAMP — unlike the
// board, where new cards are prepended because "order is his". A reply thread is a conversation and
// its order is chronological, not arranged, so sorting it is restoring what it means rather than
// undoing an arrangement.
const mergeReplies = (threadId, held, disk, seen) => {
  const have = new Set((held || []).map((r) => rk(threadId, r)));
  const arrived = (disk || []).filter((r) => {
    const k = rk(threadId, r);
    return !have.has(k) && !(seen && seen.has(k));
  });
  if (!arrived.length) return held || [];
  return [...(held || []), ...arrived].sort((a, b) => ((a && a.ts) || 0) - ((b && b.ts) || 0));
};

// WHY `seen == null` IS A UNION HERE AND AN EMPTY CARRY ON THE BOARD, which looks like two answers to
// one question and is not. With no seen set, NO omission can be read as deliberate — so the only two
// honest options are carry-everything or carry-nothing, and which fails safe depends on where `held`
// came from. The board only ever saves what a successful read produced, so carrying nothing loses at
// most a card that arrived in the gap. `useComments` sets `threads` to `{}` when the read FAILS, so
// carrying nothing there would write `{}` over a sidecar full of conversation. A stale reply
// reappearing is recoverable; a wiped thread is not.
export const mergeThreadMap = (held = {}, disk = {}, seen = null) => {
  const out = { ...(held || {}) };
  Object.entries(disk || {}).forEach(([id, diskList]) => {
    const list = Array.isArray(diskList) ? diskList : [];
    if (Object.prototype.hasOwnProperty.call(out, id)) {
      out[id] = mergeReplies(id, out[id], list, seen);
      return;
    }
    // Not held. Deliberately removed, or never seen?
    if (seen && seen.has(tk(id))) return;
    if (list.length) out[id] = list;
  });
  return out;
};

export const mergeThreadList = (held = [], disk = [], seen = null) => {
  const heldArr = Array.isArray(held) ? held : [];
  const diskArr = Array.isArray(disk) ? disk : [];
  const byId = new Map(heldArr.filter((t) => t && t.id != null).map((t) => [String(t.id), t]));
  const out = heldArr.map((t) => {
    if (!t || t.id == null) return t;
    const d = diskArr.find((x) => x && String(x.id) === String(t.id));
    if (!d) return t;
    const replies = mergeReplies(t.id, t.replies, d.replies, seen);
    return replies === t.replies ? t : { ...t, replies };
  });
  const arrived = diskArr.filter(
    (d) => d && d.id != null && !byId.has(String(d.id)) && !(seen && seen.has(tk(d.id))),
  );
  // Arrivals go at the END for a code sidecar: a thread is anchored to a line range, the panel reads
  // in file order, and a thread somebody added is a new conversation rather than a newer one.
  return arrived.length ? [...out, ...arrived] : out;
};
