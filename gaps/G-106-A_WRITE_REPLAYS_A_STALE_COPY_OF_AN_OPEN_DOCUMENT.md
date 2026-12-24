# G-106 — a write replays a stale copy of an open document, and presses made since are silently unmade

<gap id="G-106" by="systemview-test" arc="ARC-003-O-concept-grammar" accepted="2026-12-24"/>

Found on ARC-003 during his review walk, twice, and pinned to a signature on the second loss.

## What happened, measured

Twelve `reviewed="2026-12-24"` stamps — his presses — were removed from
`ARCs/ARC-003-the-system-gets-its-ontology.md` twice in one night. The second loss has the full
measurement:

- At 09:28:19–23Z the file was written three times (tag-usage.jsonl shows the settles that FOLLOW
  writes), and the working tree afterward had `reviewed=` removed from objectives 3–12 and kept on
  objectives 1–2 — **a clean positional prefix/suffix split**, crossing all three owners.
- The settle is exonerated by round-trip proof (autobot, measured): `fencesToTags(tagsToFences(src))`
  is byte-identical with the stamp intact, and the settle writes only when the round-trip differs —
  it is disk→disk and cannot resurrect an older version.
- The split at exactly row two is the signature of a **buffer captured at the instant the first two
  objectives were stamped** — mid-walk, top to bottom — and flushed over the file later. The settle
  has no buffer; the window and the hub's open-document path do.

The loss is silent by construction: nothing reads `reviewed=`, so no count moves and no surface
changes when it dies. autobot is making the deriver read it (their tree), which turns the next loss
into a failing count — this gap is the other half: find and fix the writer that replays.

## Design

Instrument first, then fix: log every writer of a registered document with the byte-length and a
hash of what it writes (the hub's save path, `api/`; the window's DocPanel save path) so the next
prefix/suffix flush names its author in one look. Then the fix is whichever holds a document copy
across presses without re-reading disk — the likely shape is a read-at-open buffer that should be
read-at-write.

<claim id="c-no-write-unmakes-a-press" owner="systemview-test">When a press lands on an open document, every later write of that document still carries it — a copy captured before the press is never what reaches disk</claim>
