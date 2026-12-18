// WHAT THE HUB SAYS WHEN A PROJECT CODE RESOLVES TO NOTHING — one pure decision, in its own file so
// it can be claimed in a test without standing the hub up (the reasoning `gitNotice.js` states for
// the same reason on the window's side).
//
// IT EXISTS BECAUSE THE SAME MISS SHIPPED TWICE WITH THE SAME CODE. `no folder for this project` is
// true and useless: it names neither the code that was asked for nor any code that exists, so the
// reader's next move is to go and find the registry. Odion hit it on 2026-10-13 with
// `project="systemview"` (the code is `systemview-test`) and the response then was to stop the block
// LYING about it — `gitNotice` no longer says "not a git repository" for a code nothing resolved.
// That was the right fix and it was not enough: on 2026-12-18 I wrote the same wrong code into a
// commit record in his chat, because the handbook's own worked example carried it.
//
// So the refusal names the near miss, exactly as `proofs.js` and `runTests.js` already do for
// connected services (b07aa592). Three rules, and the third is what keeps this from becoming a
// guess engine:
//
//   1. a code that differs only by CASE is named — `buapi` → `buAPI`, the commonest miss, because
//      an agent's own SLOT is lowercase where the project code is not
//   2. otherwise a code that one is a PREFIX of is named, up to three — `systemview` →
//      `systemview-test`, `systemview-logtest`. Two candidates is not a failure to decide; it is
//      the honest answer, and showing both beats picking one
//   3. otherwise NOTHING is suggested. A genuine miss says only what it knows
//
// Exact matching stays, everywhere. Naming a near miss is not accepting one: silently resolving a
// different code would mask a real typo, and two projects differing only by case would then be
// indistinguishable.

const lower = (s) => String(s || "").toLowerCase();

/** The codes worth offering for a code that resolved to nothing — [] when there is no honest one. */
function nearCodes(projectCode, codes) {
  const want = lower(projectCode);
  if (!want) return [];
  // CASE FIRST, and it short-circuits: when a code matches but for its case, the prefix rule would
  // also match it and bury it among longer names. `buapi` must answer `buAPI` and nothing else.
  const cased = (codes || []).filter((c) => c && lower(c) === want && c !== projectCode);
  if (cased.length) return cased.slice(0, 3);
  const all = (codes || []).filter((c) => c && lower(c) !== want);
  const prefix = all.filter((c) => lower(c).startsWith(want) || want.startsWith(lower(c)));
  // SHORTEST FIRST — the nearest miss is the one that adds least. `systemview` offers
  // `systemview-test` before `systemview-logtest`, which is also the order a reader scans.
  return prefix.sort((a, b) => a.length - b.length).slice(0, 3);
}

/**
 * The whole refusal sentence. It NAMES THE CODE IT WAS ASKED FOR — the old wording said "this
 * project", which left the reader unable to tell a typo from a hub fault without going and looking.
 */
function noFolder(projectCode, codes) {
  const asked = String(projectCode || "").trim();
  const head = asked ? `no folder for "${asked}"` : "no folder for this project";
  const near = nearCodes(asked, codes);
  if (!near.length) return head;
  const list = near.map((c) => `"${c}"`);
  const says = list.length === 1 ? list[0] : `${list.slice(0, -1).join(", ")} or ${list[list.length - 1]}`;
  return `${head} — did you mean ${says}? project codes match exactly`;
}

module.exports = { nearCodes, noFolder };
