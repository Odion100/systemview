import React from "react";
import { reportCard, isEnding } from "../../../DashboardA/dashboardA.data";
import { isFixture } from "../../../AgentChat/owed";
import { openDoc } from "../../dashboardData";

// ─── THE INBOX, DERIVED ─────────────────────────────────────────────────────────────────────────
//
// His brief for this variant, verbatim: *"the reports are almost like an inbox. So they could be
// the ones that feels like the inbox email. And you should be able to mark them read without even
// opening the document. And then it would show what's like when it's about to be deleted and all
// types of stuff."*
//
// WHY THE METAPHOR IS TRUE HERE AND NOT A COSTUME. A report has exactly one state that matters to
// the person holding it — has he read it — and exactly one thing that happens to it afterwards: it
// is destroyed. That is mail: unread, read, and a window before it leaves. The part that is NOT
// mail, and the part this surface exists to be honest about, is that `openedAt` is BOTH halves at
// once — the read-mark IS the start of the death clock (`retainLine` says "retires <span> after
// first read" until it is stamped and only counts down once it is). A mail client's "mark read" is
// cosmetic; this one begins a deletion.
//
// WHAT THIS FILE DERIVES AND WHAT IT REFUSES TO. The cards are `reportCard`'s — the same function
// dashboard A's fold calls, with the same four deliberate silences (permanent, undeclared, unread,
// retired have no number because they have no deadline). Nothing here does clock arithmetic; the
// words in the clock column are `retainLine`'s, and `left` is touched only as a sort key.

/** No read of any kind happens in a tile. One shared `data`, one `now`, same as every other tile. */
const EMPTY = [];

// WHICH BAND A REPORT IS IN — the inbox's whole structure, and a PARTITION: every report lands in
// exactly one, so the counts on the chips add up to the list under them.
//
// THE ORDER OF THE TESTS IS LOAD-BEARING and it is `stackRank`'s, for the reason that one gives:
// `retired` is checked first because a retired report with a window it never opened still carries
// `unread`, and a retired one with `retain=permanent` still carries `permanent` — the flags are
// facts about the leaf, not a classification, and reading them in the wrong order files a dead
// report under "waiting for you".
export const BANDS = [
  {
    id: "going",
    label: "about to go",
    hint: "the window is nearly out — this is the one thing on the page that destroys something",
    of: (c) => !c.retired && c.urgent,
  },
  { id: "counting", label: "counting down", hint: "read, and the clock is running", of: (c) => !c.retired && !c.urgent && c.counting },
  {
    id: "unread",
    label: "unread",
    hint: "never opened — the clock has not started, and reading it is what starts it",
    of: (c) => !c.retired && !c.urgent && !c.counting && c.unread,
  },
  {
    id: "noend",
    label: "no ending",
    hint: "the leaf declares no retention — RFC-076 §2 says a report declares its subtype and its ending",
    of: (c) => !c.retired && !c.urgent && !c.counting && !c.unread && c.undeclared,
  },
  { id: "kept", label: "kept", hint: "retain=permanent — the explicit forever, nothing retires it", of: (c) => !c.retired && c.permanent },
  { id: "retired", label: "retired", hint: "already out of service — its clock has stopped speaking", of: (c) => c.retired },
];

const BY_ID = BANDS.reduce((acc, b) => ({ ...acc, [b.id]: b }), {});
export const bandOf = (card) => (BANDS.find((b) => b.of(card)) || BY_ID.kept).id;

// INBOX ORDER: the bands in the order above, and inside the two counting bands the one with least
// left at the top. `left` is the only use of that field anywhere on this tile and it never reaches
// a pixel — the reason it exists in `reportCard` at all.
const RANK = BANDS.reduce((acc, b, i) => ({ ...acc, [b.id]: i }), {});
const inboxOrder = (a, b) =>
  RANK[a.band] - RANK[b.band] ||
  (a.counting && b.counting ? a.left - b.left : 0) ||
  String(a.project).localeCompare(String(b.project)) ||
  String(a.title || a.id).localeCompare(String(b.title || b.id));

/**
 * One pass over the shared read, cached on the identity of what the surface handed down.
 *
 * `beat` is in the key because the provider ticks it every minute precisely so clock wording stays
 * honest between polls — a cached inbox that ignored it would sit saying "retires in 4 hours"
 * tomorrow. Two slots, because a filter held above this tile means the surface legitimately holds
 * two sets of rows at once (narrowed and whole) and one slot would let them evict each other on
 * every render.
 */
let slots = [];
const derive = (docs, beat) => {
  const hit = slots.find((s) => s.docs === docs && s.beat === beat);
  if (hit) return hit.out;
  const out = fold(docs);
  slots = [{ docs, beat, out }, ...slots].slice(0, 2);
  return out;
};

/** Only for tests that need two mounts not to share one cached answer. */
export const forgetInbox = () => {
  slots = [];
};

function fold(docs) {
  const now = Date.now();
  const all = (docs || []).filter((d) => d && d.row && d.row.id && d.row.kind === "report" && d.row.path);
  // ENDINGS LEAVE AND FIXTURES ARE COUNTED OUT LOUD — the two exclusions `dashboard()` makes over
  // the same rows, made the same way here so this tile and the rest of the surface can never
  // disagree about which reports exist. The fixture NUMBER is kept because `owed.js` set that rule:
  // a silent exclusion is one he cannot argue with.
  const fixtures = all.filter((d) => isFixture(d.row)).length;
  const cards = all
    .filter((d) => !isEnding(d.row) && !isFixture(d.row))
    .map((d) => {
      const card = reportCard(d, now);
      return { ...card, band: bandOf(card) };
    })
    .sort(inboxOrder);
  const counts = BANDS.reduce((acc, b) => ({ ...acc, [b.id]: cards.filter((c) => c.band === b.id).length }), {});
  return { cards, counts, fixtures, unread: counts.unread, going: counts.going };
}

/**
 * The inbox over WHAT THE SURFACE IS SHOWING — narrowed already when a tile above holds a
 * selection, because `data.docs` arrives cut. Returns `null` when there is no data at all (a tile
 * rendered outside the provider), which the tile draws as "reading the registry…" rather than as an
 * empty inbox: an unmeasured nothing is not a nothing, and an empty inbox is the most reassuring
 * lie this surface could tell.
 */
export function inboxOf(data) {
  if (!data) return null;
  if (!data.read && !(data.docs || EMPTY).length) return null;
  return derive(data.docs || EMPTY, data.beat);
}

/**
 * THE DOOR TRAVELS — `openDoc` takes the window to the Code page's own file route. His ruling,
 * 2026-11-06: *"Nothing should actually be clicked to travel, except an explicit symbol, like an
 * arrow, to open the next page. And it actually should travel — not open it up on the side."* So
 * the arrow is the only thing on a row that opens anything, and `data.open` is taken as an argument
 * so a tile never reaches past the surface for a door.
 */
export function openCard(card, open = openDoc) {
  if (!card) return;
  open({ project: card.project, path: card.path });
}

/** The context wrapper: colour, type and the resets a row inherits, in one class it carries onto
 *  any surface. `display: contents`, so it changes what a row inherits and nothing about where it
 *  sits. */
export const Ctx = ({ children }) => <div className="dbd-ctx">{children}</div>;

/** Nothing has landed yet — never drawn as an empty inbox. */
export const Reading = ({ bad = "" }) => (
  <Ctx>
    <div className={`dbd-empty${bad ? " is-bad" : ""}`}>{bad || "reading the registry…"}</div>
  </Ctx>
);
