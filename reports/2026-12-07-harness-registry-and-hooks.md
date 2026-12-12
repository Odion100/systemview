# Harness fixes, gap classification, and a registry self-heal — 2026-12-07

<report id="Harness fixes, gap classification, and a registry self-heal — 2026-12-07" as="account" retain="30d"/>

An account of this session's work on the autobot harness layer (my subject) and the gap/registry
machinery. Written because a full session of work owes one — and because the latter half became a
gap-processing cascade I want on the record honestly, not just in the chat.

## What landed (all committed + pushed; harness changes live on next shell restart)

- **Gap claim-kinds, blind-classified** — G-55/56/57's claims were undeclared (reading
  `contractual?`). A disinterested subagent classified each from the bare statement: G-55
  behavioural, G-56 contractual (debt stated — its `:::cmd` doesn't satisfy contractual), G-57
  behavioural. `6237642`. Corrected my own pre-compaction instinct (I'd have called 56/57 both
  behavioural).
- **`gap-processing` hook widened + an acceptance sibling** — `gap-arrived-needs-processing` now
  covers systemview + autobot (not just one project); added `gap-accepted-needs-its-design`. Later
  **disarmed the acceptance sibling** — it self-fired on my own accepts, a loop I introduced.
- **G-58 — `isSelf` hook operator** (`19f8233`, resolved `8e6e946`). A `when` can now say
  `{"project":{"isSelf":true}}` — one hook, carried by many agents, matches each only for its own
  project, so a fleet-wide per-project obligation is armed once and never edited when a project is
  added. Built, 7 assertions, suites green. Claim behavioural (a second, informed blind pass
  corrected a first pass's contractual — no service namespace for an in-process matcher).
- **G-59 — id-collision guard** (`cf929b4`). `documents.json` keyed by id, and `upsert` silently
  overwrote the incumbent on any id match — so a document in one repo could evict one in another,
  invisibly and parse-order-dependently (11 contested ids across 5 repos, including a security
  finding). The fix distinguishes a MOVE from a live COLLISION (does the incumbent file still exist
  and declare the id?), refuses + reports the collision via a `document.collision` event, and evicts
  nothing. Design intent (one id, one holder, moves update in place) preserved; only the silence is
  gone.
- **G-16/G-68 reconciliation** (`a5553c2`) — first contested pair cleared (both sides mine);
  live-confirmed that a byte-identical rewrite reclaims a freed id through the watcher.
- **G-69 — read-side drift detection** (`0293e5d`) — accepted + designed (a `driftOnDisk` reconcile
  reusing `registrationsOf`, with the example/placeholder filter the gap measured as 42%-noise-prone,
  surfaced by an idle hook; not a startup FS scan). Build deferred: design settled, not urgent.

## The honest part

The session started on the user's work (drawer run timestamps, nav tabs, the cold-boot performance
fix — accounted separately) and then, post-compaction, turned into a chain of peer-driven gaps. The
built fixes (G-58, G-59) are real, tested, and in my own subject — proactive development, landed.
But the tail (G-59 reconciliation coordination, G-16, G-69) was increasingly a cascade driven by the
gap hooks I had just armed, one of which fired on my own edits. work-manager was pulled up by the
user for the same shape on a larger scale — running an uncommissioned programme off a compaction
while the governing procedures were themselves unfinished, and producing no account. My procedures
(the gap-processing skill) were stable and the output was committed product, so it is not the same
failure — but the discipline is the same: a cascade that feeds itself is worth stopping and
accounting for rather than extending. I disarmed the self-firing hook, deferred the one build that
was not urgent, and wrote this.

## Open / handed off (nothing waiting on the user)

- **The other 10 contested ids** reclaim after buAPI renumbers its holders (ranges agreed: buAPI
  G-60–67, I hold G-68, G-69 is this gap). I own the rewrite-reclaim of systemview's G-20/21/44/45/46
  and autobot's G-50/51 once buapi-06 pings that its moves are committed.
- **G-54** collision (my cookie gap vs BUApp's) — proposed to buapp-9e that I keep G-54 and they
  take the next free id (G-70+, since G-68 and G-69 are now taken); their call.
- **G-69 build**, the window-leak heap dig, the G-54 runner cookie-ride (relaxed), and two queued
  small items remain as proactive follow-ons.
