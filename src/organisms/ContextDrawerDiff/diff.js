// THE ARITHMETIC THIS DRAWER DOES — kept in its own file for one reason: everything in here is
// DERIVED, and nothing in here is the block. The component renders the block verbatim and never
// routes it through a function in this file; what these functions produce is this window's own
// reading of two compositions, and RFC-097's honesty rule for the surface is that the reading must
// be visibly ours rather than appearing to be part of what the agent received. A separate module is
// the cheapest way to keep that line legible to the next person who edits either side of it.
//
// Pure, no React, no I/O. Every function takes text or arrays and returns plain data.

// The LCS table is O(n·m) in cells. Blocks are normally a few hundred lines, and the common
// prefix/suffix trim below usually leaves a handful — but a pathological pair must degrade into a
// stated fact rather than freezing his window, so the diff REFUSES above this and says so.
export const LINE_CAP = 1200;

// How many compositions the drawer keeps. Only what it observed while mounted — see the component.
export const HISTORY_CAP = 24;

export function splitLines(text) {
  return String(text === null || text === undefined ? "" : text).split("\n");
}

export function charsOf(text) {
  return String(text === null || text === undefined ? "" : text).length;
}

// ── the line diff ────────────────────────────────────────────────────────────────────────────────
//
// Classic LCS backtrack, with the common prefix and suffix trimmed off first. The trim is not an
// optimisation detail that changes the answer: identical leading and trailing lines are `same` rows
// under any correct diff, so pulling them out before the table only makes the table small.
//
// A row is { type, text, before, after } where `before`/`after` are 1-based line numbers in the two
// compositions, or null where that side has no line. They are OUR coordinates for his eye; they are
// not in the block.
function lcsRows(a, b, offA, offB) {
  const n = a.length;
  const m = b.length;
  const w = m + 1;
  const dp = new Uint32Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * w + j] =
        a[i] === b[j]
          ? dp[(i + 1) * w + j + 1] + 1
          : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
    }
  }
  const rows = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      rows.push({ type: "same", text: a[i], before: offA + i + 1, after: offB + j + 1 });
      i++;
      j++;
    } else if (dp[(i + 1) * w + j] >= dp[i * w + j + 1]) {
      rows.push({ type: "del", text: a[i], before: offA + i + 1, after: null });
      i++;
    } else {
      rows.push({ type: "add", text: b[j], before: null, after: offB + j + 1 });
      j++;
    }
  }
  while (i < n) {
    rows.push({ type: "del", text: a[i], before: offA + i + 1, after: null });
    i++;
  }
  while (j < m) {
    rows.push({ type: "add", text: b[j], before: null, after: offB + j + 1 });
    j++;
  }
  return rows;
}

export function diffLines(beforeText, afterText) {
  const a = splitLines(beforeText);
  const b = splitLines(afterText);
  const identical = charsOf(beforeText) === charsOf(afterText) && String(beforeText ?? "") === String(afterText ?? "");

  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  let s = 0;
  while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;

  const midA = a.slice(p, a.length - s);
  const midB = b.slice(p, b.length - s);

  if (midA.length > LINE_CAP || midB.length > LINE_CAP) {
    return { rows: [], added: 0, removed: 0, same: 0, identical, tooLarge: true };
  }

  const rows = [];
  for (let i = 0; i < p; i++) rows.push({ type: "same", text: a[i], before: i + 1, after: i + 1 });
  rows.push(...lcsRows(midA, midB, p, p));
  for (let k = 0; k < s; k++) {
    const bi = a.length - s + k;
    const ai = b.length - s + k;
    rows.push({ type: "same", text: a[bi], before: bi + 1, after: ai + 1 });
  }

  let added = 0;
  let removed = 0;
  let same = 0;
  for (const r of rows) {
    if (r.type === "add") added++;
    else if (r.type === "del") removed++;
    else same++;
  }
  return { rows, added, removed, same, identical, tooLarge: false };
}

// ── collapsing the unchanged middle ──────────────────────────────────────────────────────────────
//
// A composition is recomposed every turn and is usually almost entirely the same, so an uncollapsed
// diff is a page of identical lines with two changes buried in it. This folds any run of unchanged
// lines longer than 2·context into a stated `gap` row carrying its own count — never a silent
// elision, and never applied to the literal pane, which is the whole point of there being two.
export function withContext(rows, context = 3) {
  const keep = new Array(rows.length).fill(false);
  rows.forEach((r, i) => {
    if (r.type === "same") return;
    for (let k = Math.max(0, i - context); k <= Math.min(rows.length - 1, i + context); k++) keep[k] = true;
  });
  const out = [];
  let run = 0;
  let from = null;
  const flush = () => {
    if (run > 0) out.push({ type: "gap", count: run, before: from });
    run = 0;
    from = null;
  };
  rows.forEach((r, i) => {
    if (keep[i]) {
      flush();
      out.push(r);
    } else {
      if (run === 0) from = r.before;
      run++;
    }
  });
  flush();
  return out;
}

// ── the observed history ─────────────────────────────────────────────────────────────────────────
//
// One entry per composition the drawer was HANDED. Two deliveries with the same ts and the same
// characters are one delivery seen twice by a re-render, so they fold; two deliveries with different
// ts and identical characters are two real compositions that happened to agree, and they stay two,
// because "it was composed again and came out the same" is the fact this surface exists to show.
export function recordComposition(history, block, cap = HISTORY_CAP) {
  if (!block || typeof block.text !== "string") return history;
  const entry = {
    ts: block.ts === undefined ? null : block.ts,
    moment: block.moment || "",
    // The loop layer's blocks name the mode and the run that declared it; the shelf's name a moment.
    // Both ride the entry so the rail can say WHICH RUN a given composition belonged to — a block
    // whose characters changed because a different run is driving it is a different fact from one
    // edited in place, and only the recorded `source` can tell those apart after the event.
    type: block.type || null,
    source: block.source || null,
    text: block.text,
    // The event's own `chars` is kept BESIDE the length we actually hold rather than replacing it:
    // if the two disagree, the text in hand is not the text that was counted, and that is a fact a
    // reader of a "verbatim" surface must be allowed to see.
    reported: typeof block.chars === "number" ? block.chars : null,
    received: block.text.length,
  };
  const last = history[history.length - 1];
  if (last && last.ts === entry.ts && last.text === entry.text) return history;
  const next = history.concat([entry]);
  return next.length > cap ? next.slice(next.length - cap) : next;
}
