import { reportCard, isEnding } from "../../../DashboardA/dashboardA.data";

// ─── THE READING PILE — E'S DERIVATION ─────────────────────────────────────────────────────────
//
// THE ORGANISING FACT IS THE FIRST READ, not the project and not the number of days left.
//
// Every other kind in this system moves because somebody PRESSES it. A report moves because
// somebody READS it: `openedAt` is stamped by the leaf's own render (RFC-076 §4.6), first write
// wins, and until it exists the retention window is not running at all. So a pile of reports has
// exactly one seam in it, and the seam is not a property of the documents — it is a record of
// where the reader's attention has already been. Everything below groups on that seam.
//
// WHAT THE SEAM COSTS is the other half, and it is why the two sides are drawn as two sides of one
// thing rather than as a backlog beside a deadline list. `retainLine` writes "retires 14 days
// after first read" for an unread report and "retires in 3 days" for a read one — the same
// sentence on both sides, once as a price and once as a deadline. Reading is the transaction
// between them, it is irreversible short of a divert press, and nothing moves without it.
//
// NO READ, NO TIMER. One prop in, one fold out, at the surface's own `beat` — three tiles each
// polling on their own clock is the drift the single read exists to stop.

/** The six buckets a card can land in. */
const EMPTY = () => ({ waiting: [], running: [], kept: [], undeclared: [], retired: [], other: [] });

/**
 * WHICH BUCKET A CARD IS IN — and the order of these tests is load-bearing rather than tidy.
 *
 * `retired` is asked FIRST because a retired report keeps its other flags: `reportCard` derives
 * `unread` from "has a window and no `openedAt`", which is true of a report that was retired
 * before anybody ever opened it. Asked in any other order, a dead report sits in the column of
 * things still waiting to be read.
 */
const bucketOf = (c) =>
  c.retired
    ? "retired"
    : c.counting
      ? "running"
      : c.unread
        ? "waiting"
        : c.permanent
          ? "kept"
          : c.undeclared
            ? "undeclared"
            : "other";

// WITHIN EVERY GROUP BUT ONE there is no clock to order by — four of `retainLine`'s answers are
// deliberate silences — so the order is the one a reader can predict: project, then title.
const byTitle = (a, b) => String(a.title || a.id).localeCompare(String(b.title || b.id));
const byProject = (a, b) => String(a.project).localeCompare(String(b.project)) || byTitle(a, b);
// AND ON THE RUNNING SIDE: how little is left, ascending, which puts what is about to be destroyed
// at the top WITHOUT a term for it — `urgent` IS "under three days left" (retainLine), and an
// expired one carries a negative `left`, so one key already orders both. `left` is that key and
// only ever that: the words on a card are `retainLine`'s, so the rendered ORDER is the single
// quantitative claim this tile makes about how much time anything has.
const byLeft = (a, b) => (a.left || 0) - (b.left || 0) || byTitle(a, b);

/**
 * The pile, from the rows the surface already read.
 *
 * Fixtures are left out and COUNTED — `owed.js`'s rule, because `isFixture` is a convention over
 * ids and folders rather than a declaration, so an exclusion nobody can see is an exclusion
 * nobody can argue with. Endings (cancelled, superseded, out of service) leave the way they leave
 * every other list; a `retired=` carrying a PAUSE reason or no recognised reason at all still
 * arrives here, and is drawn as dead rather than dropped on the floor.
 */
export function pileFrom({ docs = [], now = Date.now() } = {}) {
  const rows = (docs || []).filter(
    (d) => d && d.row && d.row.kind === "report" && d.row.id && d.row.path && !isEnding(d.row),
  );
  const cards = rows.map((d) => reportCard(d, now));
  const fixtures = cards.filter((c) => c.fixture).length;
  const groups = EMPTY();
  cards.filter((c) => !c.fixture).forEach((c) => groups[bucketOf(c)].push(c));
  groups.running.sort(byLeft);
  ["waiting", "kept", "undeclared", "retired", "other"].forEach((k) => groups[k].sort(byProject));
  return {
    ...groups,
    fixtures,
    urgent: groups.running.filter((c) => c.urgent).length,
    // WHAT IS OUTSIDE THE CLOCK ALTOGETHER — permanent by declaration, dead, or never given a
    // window. They are not part of the decision the two sides are about, which is the only reason
    // they are allowed to be quiet.
    outside: groups.kept.length + groups.undeclared.length + groups.retired.length + groups.other.length,
    total: cards.length - fixtures,
  };
}

// ONE FOLD PER SET OF ROWS. Two tiles rendering off one `data` object must not fold it twice at
// two different `Date.now()`s — that is how a head saying "2 about to go" ends up over a column
// showing one. Keyed on the identity of what the read handed over, plus `beat`, which the surface
// ticks every minute precisely so clock wording does not go stale between polls.
let slots = [];
export function pileOf(data) {
  if (!data) return null;
  const docs = data.docs || [];
  const beat = data.beat || 0;
  const hit = slots.find((s) => s.docs === docs && s.beat === beat);
  if (hit) return hit.pile;
  const pile = pileFrom({ docs, now: Date.now() });
  slots = [{ docs, beat, pile }, ...slots].slice(0, 2);
  return pile;
}

/** Only for tests that need two mounts not to share one cached answer. */
export const forgetPile = () => {
  slots = [];
};

export default pileFrom;
